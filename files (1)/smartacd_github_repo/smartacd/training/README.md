# SmartACD: training and evaluation (Keras to TensorFlow.js)

`train_smartacd.py` trains the two models the web app uses, evaluates them on patients the
models never saw, and converts them to TensorFlow.js. It contains **no synthetic data**; with an
empty or missing dataset it stops.

## 1. Set up (Python 3.10 or 3.11)
```
pip install -r requirements.txt        # training tools (TF 2.15)
# Converting to TensorFlow.js: see requirements_convert.txt. On Windows use Google Colab (steps below).
python train_smartacd.py --init_template data/
```
If the converter is not installed, the script still trains and keeps `runs/v1/localiser/model.h5` and
`runs/v1/risk/model.h5`. Convert them on Google Colab: upload the .h5, run `!pip install tensorflowjs==4.17.0`
then `!tensorflowjs_converter --input_format=keras model.h5 out_folder`, and download `out_folder`.

## 2. Dataset layout
```
data/images/*.jpg|png     one side-view photo per eye (your 3D-mount photos, no annotations drawn on them)
data/labels.csv           one row per image
```
| column | needed for | meaning |
|---|---|---|
| image, patient_id | all | file path relative to `data/`; **same patient = same ID** (splits are by patient) |
| site | external test | clinic / camp name (use `--holdout_site` to test on a whole unseen site) |
| eye, dir | localiser | OD/OS; `dir` = 1 if cornea points right in the photo, -1 if left |
| px, py, cx | localiser | pupil-centre x,y and corneal-apex x, **normalised 0..1** by image width/height (what the app saves as `k`) |
| img_w, px_per_mm | ACD error in mm | image width in px; pixels per mm from the ruler |
| acd_ref | ACD error, risk net | reference ACD in mm (IOLMaster or AS-OCT; pick one and say which) |
| acd_app | risk net (optional) | the app's own ACD for that photo. Best choice: the net then trains and tests on realistic noise |
| risk_class | risk net | clinician label 0 Low, 1 Moderate, 2 High, 3 Critical, from gonioscopy/AS-OCT, **not** from the app |
| age, sex, hyperopic, family_history | risk net | age in years, F/M, 0/1, 0/1 |

## 3. Train, evaluate, export
```
python train_smartacd.py --data data/ --out runs/v1
python train_smartacd.py --data data/ --out runs/v2 --holdout_site "Camp B"    # external-site test
```
Outputs in `runs/v1/`: `metrics.json`, `REPORT.md`, `bland_altman.png`, `confusion_matrix.png`,
`localiser_tfjs/` and `risk_tfjs/` (each: `model.json` + `*.bin`).

Minimums enforced: 30 patients with marker labels (localiser), 50 patients with risk labels (risk net).
Real clinical use needs far more (hundreds of eyes; 100+ referable cases). Treat the minimums as "it runs".

## 4. Load into the app
Doctor role > **AI model** > "Import a Python-trained model": choose *Localiser CNN* or *Risk network*,
select `model.json` **and** its `.bin` file(s) together, press Import. The model is stored in the browser.

## 5. What to report (and what not to)
* Quote **test-set** numbers only, never validation. Use `--holdout_site` for external validity.
* Localiser: ACD mean error (mm), bias, 95% limits of agreement, ICC, % within 0.25 mm.
* Risk net: sensitivity and specificity for referable (High or Critical) with 95% CIs (patient-level bootstrap), AUC. Do not
  quote plain accuracy; with few positives it is misleading.
* `REPORT.md` repeats this: single-run research metrics, not clinical validation.

## 6. Have annotated photos (yellow arrow + 5 cm ruler)?
`annotations_to_labels.py` converts them into a clean training set automatically:
```
python annotations_to_labels.py annotated_photos/ data/ --values values.csv --site "Clinic A"
```
`values.csv` has columns `image,acd_cm` with the number printed on each annotation. The script finds the ruler scale (tilted rulers are fine),
reads the two arrowhead tips as the pupil centre and corneal point, paints the annotation out of the photo, and writes `data/images/` and
`data/labels.csv`. Then fill in `patient_id`, `eye`, `risk_class`, `age`, `sex`, `hyperopic`, `family_history` and run the training command above.
Marker positions are accurate to about 5 px, so spot-check a few images.
