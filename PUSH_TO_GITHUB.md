# Put SmartACD live with GitHub

You get three things from this repository:
1. **Live demo website** (GitHub Pages, free): the single-file prototype in `prototype/`, with every feature, data stored in each visitor's browser.
2. **Live full app with database** (Render, free tier): API + website + PostgreSQL from `render.yaml`.
3. **Android APK** (GitHub Actions): built from `flutter_app/`, pointing at your Render server.

## A. Push the code to GitHub (once)
1. Create a free account at github.com, then click **New repository**. Name it `smartacd`, leave it empty (no README), click **Create**.
2. Open a terminal in this folder (the one containing `README.md`) and run, replacing YOUR-USERNAME:
```
git init
git add .
git commit -m "SmartACD full-stack project"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/smartacd.git
git push -u origin main
```
(If you do not have git: GitHub's website also lets you drag and drop the unzipped files onto the repository page, but a folder starting with a dot, `.github`, may need the git method.)

## B. Live demo website (GitHub Pages)
1. In the repository: **Settings > Pages > Build and deployment > Source: GitHub Actions**.
2. **Actions** tab > "Deploy demo site (GitHub Pages)" > **Run workflow**.
3. After a minute your site is at `https://YOUR-USERNAME.github.io/smartacd/`.

## C. Live full app with database (Render)
1. Create a free account at render.com and connect your GitHub account.
2. **New > Blueprint**, choose the `smartacd` repository. Render reads `render.yaml`.
3. When asked for `INVITE_CODE`, type a secret word. You will need it to register doctor/admin accounts.
4. Click **Apply**. After the build, open the address Render shows (for example `https://smartacd.onrender.com`).
Notes: free services sleep when idle and the first load can take about a minute. Free databases on
Render have time limits, so check Render's current free-tier terms before relying on it for real data.

## D. Android APK
1. Repository **Settings > Secrets and variables > Actions > Variables > New repository variable**:
   name `API_URL`, value your Render address from step C (no trailing slash).
2. **Actions > Build Android APK > Run workflow** (5 to 10 minutes).
3. Open the finished run, download `smartacd-apk`, unzip, and send `app-release.apk` to your phone.
   Allow "Install unknown apps" when Android asks.

## Before sharing publicly
- Never commit a `.env` file or real patient data. `.gitignore` already excludes `.env`.
- The demo and apps are research prototypes, not medical devices.
