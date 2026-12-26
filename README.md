# Aqua Chat

A React and Vite web client with an Express API, Firebase Auth, Firestore, Realtime Database, FCM and Cloudinary. [Aqua Chat Android](https://github.com/MohitKumar-9090/Aqua-chat-app) shares this backend. This branch is under test. See [rollout and migration notes](ROLLOUT.md).

## Development and checks

Use Node 24.12 or later, Java 21 and firebase-tools 15.1.0. Run from the repository root.

```sh
npm ci
npm run lint
npm test
npm run test:rules
npx playwright install chromium firefox
npm run test:ui
npm audit --audit-level=high
npm run build
```

The rules suite uses a demo project and the Firestore and RTDB emulators. The UI test uses a local Vite server, an isolated browser and simulated GitHub release metadata. CI runs Chromium and Firefox. Locally the default is installed Chrome. CI=true selects both Playwright engines. No test sends mail to real users.

Copy the client and server .env.example files into their respective ignored .env files. Use an isolated Firebase project for development. Enable email/password and Google sign-in, add authorized domains and supply the FCM web push key. Run `npm run dev:server` and `npm run dev` in separate terminals. The Vite dev proxy sends /api requests to localhost port 5000. Keep server credentials out of VITE variables.

## Production

Vercel serves client/dist. Set the project root to client, install workspace dependencies from the root and use the client build script. The client/vercel.json rewrite targets the Render Express API. Render uses render.yaml. Configure the exact HTTPS frontend origin, a Firebase service account through the deployment secret store, a verified Resend sender and Cloudinary server credentials. Set TRUST_PROXY_HOPS=1 only for a single trusted proxy that replaces forwarded addresses. Without that, requests may share an IP rate limit. Multi-instance deployments need a shared limiter. TURN_CREDENTIALS_URL is a server-only HTTPS endpoint returning short-lived ICE server entries. Configure any provider-side quotas before enabling it.

The Android download panel checks the [mobile repository](https://github.com/MohitKumar-9090/Aqua-chat-app/releases) on demand. A stable vX.Y.Z release must contain an uploaded, nonempty AquaChat.apk. Only then does the panel display the fixed latest download link and locally rendered QR. No APK is bundled with the website. Service worker caching and notification registration remain separate. A usable production build requires real public Firebase client settings. A successful compilation by itself does not verify login or cloud services.
