# Personal library setup

Google Authentication and Firestore must be configured before account sync can be tested.

1. Open the Firebase console and inspect the existing tcave-721983 project and its billing plan. A billing-linked Google Cloud project uses Blaze. For a strict no-billing setup, use a Spark project without a linked billing account. Confirm the project choice before provisioning.
2. Register a Web app. Copy firebase.env.example to .env.local and fill in the four values from the Web app configuration.
3. Enable Authentication > Sign-in method > Google and select the support email. Add desuharitha.github.io and localhost to Authentication > Settings > Authorized domains.
4. Create a Standard edition Cloud Firestore default database, choose the permanent region, and start in production mode. Publish the repository firestore.rules file in its Rules tab before testing.
5. Restart Vite. Open the library test, sign in, create a playlist, add a track and favorite another track. Open the same account in another browser and verify both changes appear. Sign out and sign in with a second account to verify isolation. Verify the first account's records cannot be read with the second account's credentials using the Firestore Rules simulator.
6. For GitHub Pages, set repository Actions variables with the four VITE_FIREBASE_* names. The deployment workflow injects them during build. Publish only after account and rule tests pass.

Firebase browser configuration is visible in the generated JavaScript. User isolation depends on Authentication and Firestore rules. Never supply a service-account key, OAuth secret or R2 secret.

## Behavior

- Guest playlists, favorites and recent history use the existing browser storage key. Signing in starts the account's own library. Guest data is not automatically imported.
- Each account uses users/{uid}/library/main. The document contains track IDs, playlist details and a revision, with a live listener for other devices.
- Mutations run in ordered transactions against the latest server data to avoid overwriting another device's additions. Pending changes stay in memory while this tab is open. Errors offer retry and pending writes block the app's sign-out button.
- Transactions require connectivity. A failed write displays an error and pending edits can be lost if the tab is closed. The browser receives a before-unload warning.
- Playlist titles save on blur or Enter to avoid a write for every keystroke.
- The initial design uses one library document per user, subject to Firestore's document size limit. It suits the initial collection, and large personal libraries may require separate playlist documents.

## Current verification limits

Build and existing batch tests can run without Firebase settings. Real Google sign-in, account isolation rules, live syncing and mobile popup behavior require the configured project and two test accounts.

Official references

- https://firebase.google.com/docs/auth/web/google-signin
- https://firebase.google.com/docs/rules/rules-and-auth
- https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
- https://firebase.google.com/docs/firestore/quotas
