# MarkIt

MarkIt is a QR-code-based item manager. Create items with photos, descriptions, prices, and an action (store, rent, or sell), organize them into collections, and find them again with QR labels.

## Repository layout

- [`mark-it/`](./mark-it/) — Astro and React web application, Firebase configuration, and deployment files.
- [`qr-code-generator/`](./qr-code-generator/) — standalone script for generating printable sheets of QR labels. Its dependencies and workflow are separate from the web app.

## Run the web app

Requirements: Node.js and npm.

```sh
cd mark-it
npm install
npm run dev
```

Open the local URL printed by Astro (normally <http://localhost:4321>).

Run these commands from `mark-it/`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run build` | Run `astro check` and build the site. |
| `npm run preview` | Preview the production build locally. |
| `npm run deploy` | Build and deploy Firebase Hosting. |

`npm run deploy` requires the Firebase CLI, an authenticated account, and the intended Firebase project selected. It deploys Hosting only; deploy Firestore rules, indexes, and Storage rules separately when they change.

### Firebase setup

The app uses Firebase Authentication, Firestore, and Storage. Configure the Firebase web app in [`mark-it/src/firebase.ts`](./mark-it/src/firebase.ts) before connecting this code to a different Firebase project. Never put service-account credentials in client code.

Review [`mark-it/firestore.rules`](./mark-it/firestore.rules) and [`mark-it/storage.rules`](./mark-it/storage.rules) before running against a real project or deploying. The checked-in Firestore rule expires on March 31, 2024, so requests governed by that rule are denied after that date. Replace it with rules appropriate for your app; do not treat client-side checks as access control.

## Generate printable QR labels

The label generator is an independent Node.js project:

```sh
cd qr-code-generator
npm install
npm run generate
```

This writes `QRCodeSheet.pdf` in `qr-code-generator/`. The sheet layout and QR dimensions are configured in [`qr-code-generator/generateNewQRCodeSheet.js`](./qr-code-generator/generateNewQRCodeSheet.js). Running the command again overwrites the generated PDF.

## Application overview

- `/app` — collection list and Item Builder workflow.
- `/shop` — item browsing.
- `/shop/[id]` and `/qr/[qr]` — item pages.

Astro routes are in `mark-it/src/pages/`; most interactive UI is in `mark-it/src/components/`. Item Builder state, step order, and validation are managed in `mark-it/src/StateStore.tsx`, `mark-it/src/ItemBuilderSteps.ts`, and `mark-it/src/ItemBuilderValidation.ts`. Items are stored in Firestore under `Items/{QRCode}`.

There is no configured automated test suite yet. The app's `build` command includes Astro's type and diagnostics check.