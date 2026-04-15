# iPhone Testing Setup

Use two loops:

1. Fast loop for daily work:
   - Build a development client once:
     - `npm run build:ios:dev`
   - Start the dev server:
     - `npm run start:tunnel`
   - Open the installed development build on your iPhone and connect to the project.

2. Slower beta loop for TestFlight:
   - Manual TestFlight build:
     - `npm run build:ios:testflight`
   - Manual EAS workflow:
     - `npm run workflow:testflight`
   - Automatic workflow:
     - Push to `main`
     - `.eas/workflows/testflight-main.yml` builds and uploads to TestFlight

One-time account setup still required:

- Install `TestFlight` on your iPhone.
- Create or log in to your Expo account:
  - `npx eas-cli@latest login`
- Configure EAS Build for this project:
  - `npx eas-cli@latest build:configure`
- In Expo dashboard, connect this GitHub repo to the Expo project.
- In App Store Connect:
  - create the app record if prompted
  - create an internal TestFlight group
  - enable automatic distribution for that internal group
  - add your own Apple ID as the tester

Important:

- TestFlight is not instant. Every push-to-TestFlight run still needs cloud build time plus Apple processing time.
- For the fastest phone testing, use the development build, not TestFlight.
- If you later want JavaScript-only changes to ship even faster to installed builds, run:
  - `npx eas-cli@latest update:configure`
  - then use EAS Update on the `preview` channel.
