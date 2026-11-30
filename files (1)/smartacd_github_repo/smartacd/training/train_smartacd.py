#!/usr/bin/env python3
"""
SmartACD: train, evaluate and export the two models used by the web app.

  1. LOCALISER  - grey side-view eye image -> [pupil_x, pupil_y, apex_x] (normalised 0..1,
                  cornea canonicalised to point RIGHT). The app turns these into ACD (mm).
  2. RISK NET   - [ACD, age, hyperopia, family history, sex] -> 4 risk classes
                  (0 Low, 1 Moderate, 2 High, 3 Critical) from clinician labels.

Splits are ALWAYS by patient (never by photo). Test metrics are computed once, on data the
models never saw. Nothing here is synthetic: with no data the script stops.

Usage:
  python train_smartacd.py --init_template data/           # writes data/labels_template.csv
  python train_smartacd.py --data data/ --out runs/v1
  python train_smartacd.py --data data/ --out runs/v1 --holdout_site "Camp B"   # external test
"""
import argparse, json, subprocess, sys
from pathlib import Path
import numpy as np, pandas as pd, tensorflow as tf
from PIL import Image
from sklearn.model_selection import GroupShuffleSplit
from sklearn.metrics import confusion_matrix, roc_auc_score
from sklearn.utils.class_weight import compute_class_weight
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt

L = tf.keras.layers
CLASSES = ["Low", "Moderate", "High", "Critical"]
LUMA = np.array([.299, .587, .114], dtype="float32")   # same weights as the app
COLS = ["image", "patient_id", "site", "eye", "dir", "px", "py", "cx", "img_w", "px_per_mm",
        "acd_ref", "acd_app", "risk_class", "age", "sex", "hyperopic", "family_history"]


# ----------------------------------------------------------------------------- data
def load_gray(path, size):
    """Mirror the app: 320 px wide thumbnail -> luminance -> bilinear resize to size x size."""
    im = Image.open(path).convert("RGB"); w, h = im.size
    im = im.resize((320, max(1, round(320 * h / w))), Image.BILINEAR)
    g = (np.asarray(im, dtype="float32") * LUMA).sum(-1, keepdims=True)
    return tf.image.resize(g, (size, size), method="bilinear", antialias=False).numpy() / 255.0


def split(df, seed, holdout_site):
    if holdout_site:
        test, rest = df[df.site == holdout_site], df[df.site != holdout_site]
        if test.empty: sys.exit(f"No rows for holdout site '{holdout_site}'")
    else:
        ri, ti = next(GroupShuffleSplit(1, test_size=.15, random_state=seed).split(df, groups=df.patient_id))
        rest, test = df.iloc[ri], df.iloc[ti]
    tri, vi = next(GroupShuffleSplit(1, test_size=.18, random_state=seed).split(rest, groups=rest.patient_id))
    tr, va = rest.iloc[tri], rest.iloc[vi]
    for a, b in ((tr, va), (tr, test), (va, test)):
        assert not set(a.patient_id) & set(b.patient_id), "patient leakage between splits"
    return tr, va, test


def augment(x, y):
    x = tf.image.random_brightness(x, .15); x = tf.image.random_contrast(x, .7, 1.3)
    x = x + tf.random.normal(tf.shape(x), stddev=.02)
    return tf.clip_by_value(x, 0., 1.), y


def canon(df, size, root):
    """Images + targets with the cornea flipped to point right (dir=-1 rows are mirrored)."""
    X, Y = [], []
    for r in df.itertuples():
        g = load_gray(root / r.image, size)
        px, py, cx = r.px, r.py, r.cx
        if r.dir < 0: g, px, cx = g[:, ::-1], 1 - px, 1 - cx
        X.append(g); Y.append([px, py, cx])
    return np.stack(X).astype("float32"), np.array(Y, dtype="float32")


# ----------------------------------------------------------------------------- stats
def icc_consistency(a, b):
    a, b = np.asarray(a), np.asarray(b); n = len(a); gm = (a.mean() + b.mean()) / 2
    rm = (a + b) / 2
    ssr = 2 * ((rm - gm) ** 2).sum(); sst = ((a - gm) ** 2).sum() + ((b - gm) ** 2).sum()
    ssc = n * ((a.mean() - gm) ** 2 + (b.mean() - gm) ** 2)
    mse = (sst - ssr - ssc) / (n - 1); msr = ssr / (n - 1)
    return float((msr - mse) / (msr + mse))


def boot_ci(fn, y, s, groups, n=1000, seed=0):
    """95% CI by resampling PATIENTS."""
    rng = np.random.default_rng(seed); g = np.asarray(groups); ug = np.unique(g)
    idx = {k: np.where(g == k)[0] for k in ug}; out = []
    for _ in range(n):
        ii = np.concatenate([idx[k] for k in rng.choice(ug, len(ug))])
        try: out.append(fn(y[ii], s[ii]))
        except Exception: pass
    return [float(np.percentile(out, 2.5)), float(np.percentile(out, 97.5))] if out else [None, None]


# ----------------------------------------------------------------------------- localiser
def build_loc(size):
    assert size % 16 == 0, "--img must be divisible by 16"
    i = tf.keras.Input((size, size, 1)); x = i
    for f in (16, 32, 64, 96):
        x = L.Conv2D(f, 3, padding="same", activation="relu")(x)
        x = L.BatchNormalization()(x); x = L.MaxPooling2D()(x)
    x = L.Dense(128, activation="relu")(L.Dropout(.4)(L.Flatten()(x)))
    m = tf.keras.Model(i, L.Dense(3, activation="sigmoid")(x), name="gb_localiser")
    m.compile(tf.keras.optimizers.Adam(1e-3), loss=tf.keras.losses.Huber(.02), metrics=["mae"])
    return m


def run_localiser(df, args, root, out, report):
    need = ["image", "px", "py", "cx", "dir"]
    d = df.dropna(subset=need).reset_index(drop=True)
    if d.patient_id.nunique() < 30: sys.exit("Localiser needs >= 30 patients with marker labels")
    tr, va, te = split(d, args.seed, args.holdout_site)
    (Xtr, Ytr), (Xva, Yva), (Xte, Yte) = [canon(s, args.img, root) for s in (tr, va, te)]
    m = build_loc(args.img)
    ds = tf.data.Dataset.from_tensor_slices((Xtr, Ytr)).shuffle(len(Xtr)).map(augment).batch(args.batch)
    m.fit(ds, validation_data=(Xva, Yva), epochs=args.epochs, verbose=2, callbacks=[
        tf.keras.callbacks.EarlyStopping(patience=15, restore_best_weights=True),
        tf.keras.callbacks.ReduceLROnPlateau(patience=6, factor=.5)])
    P = m.predict(Xte, verbose=0)
    res = {"n_train_eyes": len(tr), "n_val_eyes": len(va), "n_test_eyes": len(te),
           "n_test_patients": int(te.patient_id.nunique()),
           "test_marker_MAE_normalised": [float(v) for v in np.abs(P - Yte).mean(0)]}
    if {"img_w", "px_per_mm", "acd_ref"} <= set(te.columns) and te[["img_w", "px_per_mm", "acd_ref"]].notna().all().all():
        pred = np.abs(P[:, 0] - P[:, 2]) * te.img_w.values / te.px_per_mm.values
        ref = te.acd_ref.values; diff = pred - ref
        res.update(acd_MAE_mm=float(np.abs(diff).mean()), acd_bias_mm=float(diff.mean()),
                   acd_LoA_mm=[float(diff.mean() - 1.96 * diff.std(ddof=1)), float(diff.mean() + 1.96 * diff.std(ddof=1))],
                   acd_pearson_r=float(np.corrcoef(pred, ref)[0, 1]), acd_ICC_consistency=icc_consistency(pred, ref),
                   acd_within_0p25mm=float((np.abs(diff) <= .25).mean()), acd_residual_sd_mm=float(diff.std(ddof=1)))
        fig, ax = plt.subplots(figsize=(5, 4)); mn = (pred + ref) / 2
        ax.scatter(mn, diff, s=12); ax.axhline(diff.mean()); [ax.axhline(diff.mean() + k * 1.96 * diff.std(ddof=1), ls="--") for k in (-1, 1)]
        ax.set(xlabel="mean ACD (mm)", ylabel="app - reference (mm)", title="Bland-Altman (test set)")
        fig.tight_layout(); fig.savefig(out / "bland_altman.png", dpi=140); plt.close(fig)
    else:
        report.append("Localiser: add img_w, px_per_mm and acd_ref columns to get ACD error in mm.")
    export(m, out / "localiser", "localiser_tfjs")
    return res


# ----------------------------------------------------------------------------- risk net
def feats(d, acd):
    return np.stack([acd - 2.5, d.age.values / 100., d.hyperopic.values, d.family_history.values,
                     (d.sex.astype(str).str.upper().str[0] == "F").astype(float).values], 1).astype("float32")


def run_risk(df, args, out, noise_sd, report):
    need = ["patient_id", "acd_ref", "risk_class", "age", "sex", "hyperopic", "family_history"]
    d = df.dropna(subset=need).reset_index(drop=True); d["risk_class"] = d.risk_class.astype(int)
    if d.patient_id.nunique() < 50: sys.exit("Risk net needs >= 50 patients with risk_class labels")
    tr, va, te = split(d, args.seed, args.holdout_site)
    rng = np.random.default_rng(args.seed)

    def acd_for(s, train):     # prefer the app's own measurement; otherwise simulate its error
        if "acd_app" in s and s.acd_app.notna().all(): return s.acd_app.values
        return s.acd_ref.values + rng.normal(0, noise_sd, len(s))
    Xtr, Xva, Xte = feats(tr, acd_for(tr, 1)), feats(va, acd_for(va, 0)), feats(te, acd_for(te, 0))
    ytr, yva, yte = tr.risk_class.values, va.risk_class.values, te.risk_class.values
    cls = np.unique(ytr); w = dict(zip(cls, compute_class_weight("balanced", classes=cls, y=ytr)))
    i = tf.keras.Input((5,)); x = L.Dense(32, activation="relu")(i); x = L.Dense(16, activation="relu")(x)
    m = tf.keras.Model(i, L.Dense(4, activation="softmax")(x), name="gb_risk")
    m.compile(tf.keras.optimizers.Adam(3e-3), "sparse_categorical_crossentropy", metrics=["accuracy"])
    m.fit(Xtr, ytr, validation_data=(Xva, yva), epochs=args.epochs, batch_size=32, class_weight=w, verbose=2,
          callbacks=[tf.keras.callbacks.EarlyStopping(patience=20, restore_best_weights=True)])
    P = m.predict(Xte, verbose=0); pred = P.argmax(1)
    cm = confusion_matrix(yte, pred, labels=range(4))
    per = {}
    for k in range(4):
        tp = cm[k, k]; fn = cm[k].sum() - tp; fp = cm[:, k].sum() - tp; tn = cm.sum() - tp - fn - fp
        per[CLASSES[k]] = {"n": int(cm[k].sum()), "sensitivity": float(tp / (tp + fn)) if tp + fn else None,
                           "specificity": float(tn / (tn + fp)) if tn + fp else None}
    yb, sb = (yte >= 2).astype(int), P[:, 2:].sum(1)          # referable = High or Critical
    tp = int(((sb >= .5) & (yb == 1)).sum()); fn = int(((sb < .5) & (yb == 1)).sum())
    tn = int(((sb < .5) & (yb == 0)).sum()); fp = int(((sb >= .5) & (yb == 0)).sum())
    ref = {"n_positive": int(yb.sum()), "n_negative": int((1 - yb).sum()),
           "sensitivity": tp / (tp + fn) if tp + fn else None, "specificity": tn / (tn + fp) if tn + fp else None}
    if 0 < yb.sum() < len(yb):
        ref["AUC"] = float(roc_auc_score(yb, sb)); ref["AUC_95CI"] = boot_ci(roc_auc_score, yb, sb, te.patient_id.values)
        sens = lambda y, s: ((s >= .5) & (y == 1)).sum() / (y == 1).sum()
        spec = lambda y, s: ((s < .5) & (y == 0)).sum() / (y == 0).sum()
        ref["sensitivity_95CI"] = boot_ci(sens, yb, sb, te.patient_id.values)
        ref["specificity_95CI"] = boot_ci(spec, yb, sb, te.patient_id.values)
    if ref["n_positive"] < 30: report.append(f"WARNING: only {ref['n_positive']} referable cases in the test set; CIs will be very wide.")
    fig, ax = plt.subplots(figsize=(4.5, 4)); ax.imshow(cm, cmap="Blues")
    ax.set(xticks=range(4), yticks=range(4), xticklabels=CLASSES, yticklabels=CLASSES, xlabel="predicted", ylabel="clinician label")
    [ax.text(b, a, cm[a, b], ha="center", va="center") for a in range(4) for b in range(4)]
    fig.tight_layout(); fig.savefig(out / "confusion_matrix.png", dpi=140); plt.close(fig)
    export(m, out / "risk", "risk_tfjs")
    return {"n_train_eyes": len(tr), "n_test_eyes": len(te), "n_test_patients": int(te.patient_id.nunique()),
            "confusion_matrix": cm.tolist(), "per_class": per, "referable_High_or_Critical": ref,
            "acd_noise_sd_mm_used": None if "acd_app" in te and te.acd_app.notna().all() else noise_sd}


# ----------------------------------------------------------------------------- export
def export(model, h5_dir, name):
    """Save Keras .h5 and convert to a TensorFlow.js layers model for the app."""
    h5_dir.mkdir(parents=True, exist_ok=True); h5 = h5_dir / "model.h5"; model.save(h5)
    dest = h5_dir.parent / name; dest.mkdir(exist_ok=True)
    try:
        import tensorflowjs as tfjs; tfjs.converters.save_keras_model(model, str(dest))
    except Exception as e:
        print(f"[export] python API failed ({e}); trying the CLI converter")
        try:
            subprocess.run(["tensorflowjs_converter", "--input_format=keras", str(h5), str(dest)], check=True)
        except (FileNotFoundError, subprocess.CalledProcessError) as e2:
            print(f"[export] CONVERSION FAILED ({e2}). The Keras model is saved at {h5}.\n"
                  f"         Install requirements.txt (Python 3.10/3.11) and run:\n"
                  f"         tensorflowjs_converter --input_format=keras {h5} {dest}")
            return
    print(f"[export] TF.js model written to {dest}  (import model.json + *.bin in the app)")


# ----------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", type=Path); ap.add_argument("--out", type=Path, default=Path("runs/latest"))
    ap.add_argument("--img", type=int, default=96); ap.add_argument("--epochs", type=int, default=150)
    ap.add_argument("--batch", type=int, default=16); ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--holdout_site", default=None, help="site held out entirely as the external test set")
    ap.add_argument("--acd_noise", type=float, default=.15, help="mm; used only if acd_app column is absent and the localiser can't estimate it")
    ap.add_argument("--skip_loc", action="store_true"); ap.add_argument("--skip_risk", action="store_true")
    ap.add_argument("--init_template", type=Path, help="write an empty labels_template.csv in this folder and exit")
    a = ap.parse_args()
    if a.init_template:
        a.init_template.mkdir(parents=True, exist_ok=True)
        pd.DataFrame(columns=COLS).to_csv(a.init_template / "labels_template.csv", index=False); print("template written"); return
    if not a.data: ap.error("--data is required")
    tf.keras.utils.set_random_seed(a.seed); a.out.mkdir(parents=True, exist_ok=True)
    df = pd.read_csv(a.data / "labels.csv")
    for c in ("patient_id", "image"):
        if c not in df: sys.exit(f"labels.csv needs a '{c}' column")
    if "site" not in df: df["site"] = "site1"
    if len(df) == 0: sys.exit("labels.csv is empty. Collect real data first (see README.md).")
    report, results = [], {"n_rows": len(df), "n_patients": int(df.patient_id.nunique()), "seed": a.seed}
    noise = a.acd_noise
    if not a.skip_loc:
        results["localiser"] = run_localiser(df, a, a.data, a.out, report)
        noise = results["localiser"].get("acd_residual_sd_mm", noise)
    if not a.skip_risk: results["risk"] = run_risk(df, a, a.out, noise, report)
    (a.out / "metrics.json").write_text(json.dumps(results, indent=2))
    (a.out / "REPORT.md").write_text("# SmartACD run\n\n```json\n" + json.dumps(results, indent=2) + "\n```\n\n"
        + "\n".join(report) + "\n\nSingle-run research metrics. Not clinical validation: confirm on an external site "
        "and a prospective sample before any clinical claim.\n")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
