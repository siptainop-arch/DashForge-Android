# DashForge Android Build

DashForge is a Vite + React + TypeScript web game packaged for Android with Capacitor.
The Android project is generated in GitHub Actions, so Android Studio is not required on your PC.

## Build APK on GitHub

1. Upload all project files to the root of your GitHub repository.
2. Make sure the default branch is named `main`.
3. Open **Actions** in the repository.
4. Select **Build DashForge Android APK** and choose **Run workflow**, or push a commit to `main`.
5. Wait for the workflow to finish successfully.
6. Open the completed workflow run and download **DashForge-debug-apk** under **Artifacts**.
7. Extract the downloaded ZIP. The APK is `app-debug.apk`.

## Local web preview

Requires Node.js 22 or newer.

```bash
npm install --legacy-peer-deps
npm run dev
```

## Notes

- The Android app ID is `com.dashforge.game`.
- Capacitor copies the Vite production build from `dist/` into the Android app.
- The GitHub workflow uses `--legacy-peer-deps` because the supplied dependency tree currently has a Vite/esbuild peer-version mismatch. This bypasses npm's peer-dependency resolver; it does not change the game's source code.
- The workflow creates a debug APK. A Play Store release requires a separately signed release build and signing secrets.
