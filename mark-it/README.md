# MarkIt Web App

The main MarkIt application is an Astro 4 site with React, TypeScript, Tailwind CSS, and Firebase. It provides the Item Builder, collection-based item browsing, and QR-linked item pages.

For repository overview and Firebase setup notes, see the [root README](../README.md).

## Development

Run commands from this directory:

```sh
npm install
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local Astro server. |
| `npm run build` | Run `astro check` and build the site. |
| `npm run preview` | Preview the production build. |
| `npm run deploy` | Build and deploy Firebase Hosting. |

Firebase client configuration is in `src/firebase.ts`. Review `firestore.rules` and `storage.rules` before using a Firebase project; the checked-in Firestore rule expired on March 31, 2024.

## Source layout

- `src/pages/` — Astro routes.
- `src/components/` — React UI components.
- `src/ItemBuilderConfiguration.tsx` — maps workflow steps to UI.
- `src/ItemBuilderSteps.ts` and `src/ItemBuilderValidation.ts` — step order and advance requirements.
- `src/StateStore.tsx` — persisted Item Builder and authentication state.
- `firestore.rules`, `storage.rules`, and `firebase.json` — Firebase rules and deployment configuration.
