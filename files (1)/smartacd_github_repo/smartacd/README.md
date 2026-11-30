# SmartACD: full-stack rebuild

Smartphone side-view eye photo -> automatic Anterior Chamber Depth (ACD) -> glaucoma risk, with
patient/doctor/admin roles, alerts and records. A screening aid for research and demonstration,
not a diagnostic device.

| Part | Technology | Folder |
|---|---|---|
| Mobile app (patient and doctor) | Flutter -> APK | `flutter_app/` |
| Web console | React (Vite), HTML, CSS, JS | `web/` (builds into `backend/public/`) |
| API and image measurement | Node.js, Express, sharp | `backend/` |
| Database | PostgreSQL | `backend/schema.sql` |
| Machine learning | TensorFlow (Keras training) -> TensorFlow.js in the backend | `training/`, `backend/risk.js` |
| Original single-file prototype (all features) | HTML/JS | `prototype/smartacd.html` |

## 1. Run the backend + website (Docker)
```
docker compose up --build        # PostgreSQL + API + website on http://localhost:3000
```
Edit `JWT_SECRET` and `INVITE_CODE` in `docker-compose.yml` first. Without Docker: install PostgreSQL and
Node 20, copy `backend/.env.example` to `backend/.env`, then `cd backend && npm install && npm start`.

Open http://localhost:3000. Register as a patient, or as a doctor/admin using the invite code.
Web development: `cd web && npm install && npm run dev` (proxies /api to port 3000); `npm run build` rebuilds `backend/public`.

## 2. Build the APK
The app talks to your server, so first put the backend somewhere the phone can reach over the internet
(Render, Railway, a VPS; use HTTPS). Then pick one route:

**A. GitHub Actions (no Flutter install needed, recommended)**
1. Create a GitHub repository and push this whole folder to the `main` branch.
2. Repository Settings > Secrets and variables > Actions > Variables > New variable: `API_URL` = your server URL.
3. Actions tab > "Build Android APK" > Run workflow. When it finishes, download `smartacd-apk` from the run page.
4. Copy `app-release.apk` to the phone and install it (allow "install unknown apps").

**B. On your own computer** (Flutter SDK + Android Studio installed)
```
cd flutter_app
flutter create --platforms=android --project-name smartacd_app .
# in android/app/src/main/AndroidManifest.xml add <uses-permission android:name="android.permission.INTERNET"/>
# above <application> and android:usesCleartextTraffic="true" inside it (only if your server is plain http)
flutter build apk --release --dart-define=API_URL=https://your-server
```
Output: `build/app/outputs/flutter-apk/app-release.apk`. The release APK is signed with the debug key;
create a proper signing key before publishing to the Play Store.

## 3. Using your own TensorFlow model
Train with `training/train_smartacd.py` on real data, convert to TensorFlow.js, and put `model.json` and its
`.bin` files in `backend/models/risk/`. The server loads it at start-up ("TensorFlow risk model loaded").
Without it, the risk score uses a documented rule (ACD, age, hyperopia, family history).

## What was tested and what was not
Tested here against a real PostgreSQL 16: sign-up and login, invite-code roles, photo measurement,
scan saving, alert creation, role permissions, admin delete with cascade, analytics, the TensorFlow.js
model loader (with a throwaway model), and the React build.
**Not tested: the Flutter app and the APK build** (no Flutter or Android SDK in the build environment). If the
GitHub Actions build reports an error, send me the log and I will fix it.

## Not yet ported from the prototype
Appointments, doctor notes, printable report and QR code, Tamil/Hindi voice guide, eye cross-section diagram,
referral queue and WhatsApp share, device comparison (ICC / Bland-Altman), billing and settings,
in-app model training and import, draggable markers. They remain in `prototype/smartacd.html`.

## Limits
Measurement is classical image analysis tuned on one reference photo; other eyes, lighting and phones are untested.
Photos without a ruler use an estimated scale. No model ships pre-trained and nothing here is clinically validated.
Images are not stored on the server; only measurements are.
