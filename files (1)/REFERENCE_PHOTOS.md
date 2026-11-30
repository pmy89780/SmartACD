# Reference photos and how SmartACD matches them

Source: `ACD_picture_capture_with_cardboard_model.pdf` (24 annotated photos) plus 8 earlier annotated photos.

## Capture constraints used by the software
- Phone held in the cardboard model, camera looking at the eye from the side (temporal view).
- A transparent ruler stands upright beside the eye and stays inside the frame.
- The yellow and black scale bar (from the annotation app) is in the photo. It is read automatically, including when tilted.
  The bar looks the same for 4 cm and 5 cm, so the app asks which one it is (pages 1, 2, 17, 19 and 24 use 4 cm).
- Values are shown in cm, as in the reference annotations.

## Two measurement styles
| Style | What is drawn | Reference pages |
|---|---|---|
| Side profile | A vertical line at the iris plane (blue dots = its ends, the "vertical chord") and a horizontal arrow from that line to the corneal apex (the "apex height") | 3 to 23 |
| Front view | One horizontal arrow from the pupil centre to the corneal point | 1, 2, 24 and the earlier 8 photos |

## Measured agreement (automatic placement only, before any manual dragging)
| Style | Result against your printed values |
|---|---|
| Side profile apex height | 12 of 19 pages within 0.05 cm (mean error 0.06 cm); 2 pages give no result |
| Side profile vertical chord | about 10 of 19 pages within 15% |
| Front view (earlier 8 photos) | pupil centre within about 8 px; value within 0.7 mm on 3 of 8 |
| Front view on pages 1, 2, 24 | does not work (read 0.75 cm against 0.24 cm printed on page 1); use manual dragging |

Settings were tuned on these same photos, which come from only a few people and sessions, so expect lower accuracy on new photos.
Drag the dots to correct a result; the printed cm values update live.

## Risk
A side-profile apex height (typically 1 to 3 mm) is not the same quantity as clinical ACD (typically 2.5 to 3.5 mm). The app therefore shows
"Uncalibrated" and raises no alerts for side-profile scans until a calibration offset against IOLMaster is set.

## Scale bar and camera (single-file app)
- The app draws its own vertical yellow and black scale bar on the picture, in the style of the reference photos (labels 0 to 5 cm, or 0 to 4 cm in 0.8 steps).
- **Live camera + scale** opens the camera with the bar over the live view. Drag the blue ends onto the ruler's 0 and 5 cm marks, then capture. The bar position is kept for the next photos, which suits the cardboard model (fixed distance).
- A photo that already contains a yellow bar (from the annotation app) is read automatically, and the old annotation is painted out so only SmartACD's lines are shown.
- Measurement runs automatically after every capture or upload: pupil centre to the corneal surface. Drag any dot or the bar to correct it.
- **Download image** saves the picture exactly as shown, like the reference pages. Saved scans keep this annotated picture for the report.
- The camera view could not be tested in the build environment (it needs a real camera and browser permission). Capture and Upload work without it.
- The web console and phone app do not draw the scale bar yet; they read a bar that is already in the photo.

## Ellipse centre and "Tap the eye"
Seen from the side, the iris and cornea form an ellipse: its vertical axis keeps the real size and its horizontal axis shrinks with the viewing angle. SmartACD uses the
centre of that ellipse as the pupil centre. When the automatic search misses the eye (or the dots look wrong), press **Tap the eye** and tap the pupil or iris once. The tap only
chooses which dark shape to fit, so it does not need to be precise; the fitted ellipse gives the exact centre, and the corneal surface is then found on the row through it.

Measured on the 21 side-profile pages (heights within 0.05 cm of your printed value):
| Method | Result |
|---|---|
| Automatic only | 12 of 21 pages |
| Tap on the eye, ellipse centre (taps simulated with about 1.2 mm error, 6 per page) | 44% of attempts; rescues pages 7, 8 and 9, where automatic finds nothing or a wrong eye |
| Automatic first, tap when it fails | about 15 of 21 pages |
| Tap directly on the pupil centre, no ellipse | 76% if placed exactly, 48% if 0.6 mm off, 19% if 1.2 mm off |

Why placement is so sensitive: the heights are only about 1 to 3 mm, and 0.5 mm is about 7 pixels at this photo size (720 x 1280). Closer, sharper photos (the eye filling more of the frame) will help more than any
change of method. Six pages (3, 4, 5, 20, 22, 23) still fail by both methods and need the dots dragged by hand.
