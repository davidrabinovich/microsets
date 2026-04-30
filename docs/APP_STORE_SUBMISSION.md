# MicroSets App Store Submission Pack

Use this as the working copy for App Store Connect.

## Build Commands

- Typecheck: `npm run typecheck`
- Production build: `npm run build:ios:prod`
- Production submit: `npm run submit:ios:prod`

## App Information

- Name: MicroSets
- Subtitle: Tiny workout reminders
- Bundle ID: `com.davidrabinovich.quickrep`
- Category: Health & Fitness
- Content rights: MicroSets uses original app content and local workout descriptions.
- Encryption: No non-exempt encryption. `ITSAppUsesNonExemptEncryption` is set to `false` in `app.json`.

## Promotional Text

Build a bodyweight workout habit with short reminder-driven sets you can fit into normal days.

## Description

MicroSets helps you turn small bodyweight sets into a consistent workout habit.

Set your daily reminder window, choose the exercises you want to track, and log quick sets throughout the day. MicroSets tracks reps, streaks, estimated calories, and progress trends across days, weeks, months, and years.

Features:

- Local workout reminders
- Custom workout groups
- Fast rep logging
- Streak and progress tracking
- Estimated calorie totals
- Local-first data storage
- One-tap reset for local app data

MicroSets is designed for short calisthenics sets and habit building. Calorie values are estimates, and the app is not medical advice.

## Keywords

calisthenics, workout, fitness, habit, pushups, squats, reminders, bodyweight, reps, streaks

## Support URL

App Store Connect requires a public HTTPS support URL. This should be a web page where users can find support contact information.

Recommended content:

- App name: MicroSets
- Support email: `rabinovich.david1@gmail.com`
- Short troubleshooting section
- Link to the privacy policy

Use the text in `docs/SUPPORT.md`, but publish it as a public HTTPS page before submission.

## Privacy Policy URL

App Store Connect requires a public HTTPS privacy policy URL for iOS apps.

Use `docs/privacy.html`, but it must be published on a public web page before submission. A local repository file path is not enough for App Store Connect.

Good options:

- Add a Privacy Policy page to an existing website you control.
- Publish a small static site with GitHub Pages, Netlify, Vercel, or similar.
- If using GitHub Pages for this repository, enable Pages from the `main` branch `/docs` folder and use:
  - Privacy Policy URL: `https://davidrabinovich.github.io/workout/privacy.html`
  - Support URL: `https://davidrabinovich.github.io/workout/support.html`

## App Privacy Answers

Based on the current codebase:

- Data collection: Data not collected
- Tracking: No
- Third-party advertising: No
- Third-party analytics: No
- Data linked to user: No
- Data used for tracking: No

Rationale: MicroSets stores profile, workout, weight, notification, and progress data locally with AsyncStorage. The app does not currently call a backend API and does not include advertising, analytics, tracking, account login, or payment SDKs.

If analytics, accounts, crash reporting, cloud sync, subscriptions, or ads are added later, update these answers before submitting an update.

## Age Rating Notes

Expected low-risk answers:

- No gambling
- No unrestricted web access
- No user-generated content/social networking
- No purchases
- No medical treatment claims
- Fitness content only

Complete the App Store Connect questionnaire from the actual app behavior.

## Review Notes

Suggested review note:

MicroSets does not require login or a demo account. The app stores workout profile data, workout logs, weight entries, reminder preferences, and progress statistics locally on the device. Notifications are local workout reminders scheduled from the user's selected reminder window. Calorie values are estimates and are shown for fitness tracking only; MicroSets is not medical advice.

## Screenshot Checklist

Capture screenshots from a production or TestFlight build:

- Onboarding/setup screen
- Home dashboard with stats
- Log workout screen
- History/progress screen
- Settings/help screen showing reset/contact

Use real but non-sensitive sample data.

## Final QA Checklist

- Fresh install opens onboarding successfully.
- Profile setup saves.
- Notification permission request works.
- Reminder schedule can be enabled/refreshed.
- Workout group create/rename/delete works.
- Rep logging saves and appears in history/stats.
- App relaunch preserves local data.
- Reset all app data clears profile, logs, and reminders.
- Airplane mode/no-network use still works.
- Production build has correct icon, splash screen, name, and version.
