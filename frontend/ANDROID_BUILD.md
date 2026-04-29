# Android App Build Guide

This frontend is configured as a Capacitor Android app.

## Backend URL

The Android app must call a reachable backend URL. Create `frontend/.env` before building:

```env
VITE_API_BASE=http://YOUR_COMPUTER_IP:5000/api
```

For example, if your computer IP is `192.168.1.10`:

```env
VITE_API_BASE=http://192.168.1.10:5000/api
```

Start the backend on the same network:

```bash
cd ../backend
node server.js
```

## Build Steps

Install Android Studio once, then open it and install the Android SDK when prompted.

After Android Studio/SDK is installed:

```bash
npm run android:sync
npm run android:build
```

The debug APK will be created at:

```text
frontend/android/app/build/outputs/apk/debug/app-debug.apk
```

You can also open the native project:

```bash
npm run android:open
```

## Notes

The Android manifest allows HTTP traffic for local-network backend testing. For production, host the backend on HTTPS and update `VITE_API_BASE`.
