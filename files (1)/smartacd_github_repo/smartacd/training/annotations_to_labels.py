#!/usr/bin/env python3
"""
Turn annotated eye photos (yellow arrow + yellow/black 5 cm ruler drawn by a measuring app) into a clean
training set for train_smartacd.py.

  python annotations_to_labels.py annotated_folder/ data/ [--values values.csv] [--ruler_cm 5] [--site "Clinic A"]

For every image it:
  * finds the ruler (3 yellow segments = 5 cm) and computes pixels per mm, even if the ruler is tilted;
  * finds the arrow and takes its two arrowhead tips as the pupil centre (left tip) and corneal point (right tip);
  * paints the yellow annotation out of the photo (so the model never sees the answer);
  * writes data/images/<name>.png and one row in data/labels.csv (px, py, cx, dir, img_w, px_per_mm, ...).
values.csv (optional, columns: image,acd_cm) supplies the number printed on each annotation (use it as acd_ref).
Without it acd_ref is computed from the arrow tips and the ruler, which can differ by 10-20% from the printed value.
Fill in patient_id (default: file name), eye, risk_class, age, sex, hyperopic, family_history yourself before training.
Tip positions are approximate (about +-5 px); check a few images by eye.
"""
import argparse, csv, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

def ymask(a, strict):
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    return ((R > 200) & (G > 185) & (B < 95)) if strict else ((R > 185) & (G > 165) & (B < 115) & (R - B > 100))

def analyse(a, ruler_cm):
    ys, yl = ymask(a, True), ymask(a, False)
    lab, _ = ndi.label(ys); pts = []
    for i, o in enumerate(ndi.find_objects(lab)):
        m = lab[o] == i + 1
        if m.sum() > 1200:
            yy, xx = np.nonzero(m); pts += list(zip(xx + o[1].start, yy + o[0].start))
    if len(pts) < 500: raise ValueError("ruler not found")
    P = np.array(pts, float); c = P.mean(0); d = np.linalg.svd(P - c, full_matrices=False)[2][0]
    t = (P - c) @ d; ppmm = (t.max() - t.min()) / (ruler_cm * 10)
    rm = np.zeros(ys.shape, bool)
    for x, y in pts: rm[int(y), int(x)] = True
    yl2 = yl & ~ndi.binary_dilation(rm, iterations=6)
    lab2, _ = ndi.label(ndi.binary_dilation(yl2, iterations=1)); best = None
    for o in ndi.find_objects(lab2):
        bw, bh = o[1].stop - o[1].start, o[0].stop - o[0].start
        if 40 < bw < 420 and bh < 50 and (best is None or bw / bh > best[0]): best = (bw / bh, o)
    if not best: raise ValueError("arrow not found")
    o = best[1]; band = yl2[o[0], o[1]]; cols = band.sum(0); thick = np.percentile(cols[cols > 0], 12)
    k = int(np.nonzero(cols > 0)[0][0])
    while k < len(cols) and cols[k] > thick + 3: k += 1
    A = k + o[1].start
    while k < len(cols) and cols[k] <= thick + 3: k += 1
    B = k + o[1].start
    rows = np.nonzero(band.sum(1) >= band.sum(1).max() * 0.6)[0]
    return ppmm, A + 5, B - 5, int(o[0].start + rows.mean()), yl

def paint_out(a, yl):
    m = ndi.binary_dilation(yl, iterations=4)
    idx = ndi.distance_transform_edt(m, return_distances=False, return_indices=True)
    out = a.copy()
    for k in range(3): out[..., k] = a[..., k][idx[0], idx[1]]
    return out.astype("uint8")

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("src", type=Path); ap.add_argument("dst", type=Path); ap.add_argument("--values", type=Path)
    ap.add_argument("--ruler_cm", type=float, default=5.0); ap.add_argument("--site", default="site1")
    a = ap.parse_args()
    vals = {}
    if a.values:
        for r in csv.DictReader(open(a.values)): vals[r["image"]] = float(r["acd_cm"])
    (a.dst / "images").mkdir(parents=True, exist_ok=True)
    cols = ["image", "patient_id", "site", "eye", "dir", "px", "py", "cx", "img_w", "px_per_mm", "acd_ref", "acd_app", "risk_class", "age", "sex", "hyperopic", "family_history"]
    rows, skipped = [], []
    for f in sorted(a.src.iterdir()):
        if f.suffix.lower() not in (".jpg", ".jpeg", ".png"): continue
        arr = np.asarray(Image.open(f).convert("RGB")).astype(int); h, w = arr.shape[:2]
        try: ppmm, A, B, y, yl = analyse(arr, a.ruler_cm)
        except Exception as e: skipped.append((f.name, str(e))); continue
        out = f"images/{f.stem}.png"; Image.fromarray(paint_out(arr, yl)).save(a.dst / out)
        acd = vals.get(f.name, vals.get(f.stem, None)); acd_mm = acd * 10 if acd is not None else abs(B - A) / ppmm
        rows.append({"image": out, "patient_id": f.stem, "site": a.site, "eye": "", "dir": 1 if B > A else -1, "px": round(A / w, 5), "py": round(y / h, 5),
                     "cx": round(B / w, 5), "img_w": w, "px_per_mm": round(ppmm, 3), "acd_ref": round(acd_mm, 2)})
    with open(a.dst / "labels.csv", "w", newline="") as fh:
        wr = csv.DictWriter(fh, fieldnames=cols); wr.writeheader(); wr.writerows(rows)
    print(f"wrote {len(rows)} rows to {a.dst/'labels.csv'}")
    for n, e in skipped: print("skipped", n, "->", e)
if __name__ == "__main__": main()
