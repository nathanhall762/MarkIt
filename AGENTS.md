# Repository guidance

## Project layout

- `mark-it/` is the MarkIt web application.
- `qr-code-generator/` is a separate system function for creating printable labels. Keep its implementation and Item Builder separate from the app unless a task explicitly connects them.
- Check for a nearer `AGENTS.md` before changing a subproject; more specific instructions apply within their directory.

## Working in `mark-it`

- The app is an Astro 4 site with React components, TypeScript, Tailwind CSS, and Firebase. The Astro project root is `mark-it/`; run its npm scripts from there.
- Routes live in `mark-it/src/pages/`. Shared page shells are in `src/layouts/`; React UI is mainly in `src/components/`.
- The item add flow is configured in `src/ItemBuilderConfiguration.tsx`; its ordered steps and validation are in `src/ItemBuilderSteps.ts` and `src/ItemBuilderValidation.ts`.
- `src/StateStore.tsx` owns persisted auth and Item Builder flow state. Preserve consistency between state, validation, and step transitions when changing the Item Builder.
- Items are stored in Firestore under `Items/{QRCode}`. The shared item shape is in `src/types/item.ts`; submission is in `src/ItemBuilderSubmit.tsx`.
- QR entry points include `src/pages/qr/[qr].astro` and `src/components/MyApp.tsx`. Trace both when changing QR lookup, item viewing, or new-item onboarding; the route behavior and the React app behavior are not identical.
- Firebase client setup is in `src/firebase.ts`; deployment configuration, Firestore indexes, and security rules are in the `mark-it/` root.

### Item Builder changes

- Before changing the Item Builder, trace the affected path across `src/ItemBuilderSteps.ts` (step order and previous/next transitions), `src/ItemBuilderConfiguration.tsx` (step UI), `src/ItemBuilderValidation.ts` (advance requirements), `src/StateStore.tsx` (Item Builder state and reset/persistence), and the navigation controls in `src/components/` (`LNavButton`, `CenterNavButton`, and `RNavButton`).
- Treat `itemBuilderOrder` and its transition helpers as the source of truth for the linear step sequence. Do not add one-off next/previous transitions in navigation controls to work around a step-order or validation mismatch. Model a real conditional branch explicitly and keep its forward/back behavior understandable.
- Check the complete user path affected by the change: entry into the Item Builder, each applicable step, advancing and going back, validation at each transition, and state initialization/reset. For alternate paths, confirm they rejoin the intended Item Builder at the right step.
- When a change touches QR onboarding or item lookup, also trace `src/components/MyApp.tsx` and `src/pages/qr/[qr].astro`; these entry points have different behavior. When it changes item identity, photos, or saving, also trace `src/ItemBuilderSubmit.tsx`, `src/types/item.ts`, and the relevant Firestore or Storage rules.
- Keep step UI, validation, stored state, transitions, and submission requirements consistent. Update or add focused Item Builder tests when the project has an appropriate test setup, especially for changed step order, alternate paths, and validation gates.

## Important implementation constraints

- Treat `src/ItemBuilderExplanation.MD` as product intent/context, not proof of current implementation. Verify behavior in the route and components before relying on it.
- Do not assume client-side checks provide data security. Review Firestore and Storage rules whenever a change affects access to item or user data.
- Avoid putting credentials or private secrets in source. Use the existing configuration conventions and call out exposed or hard-coded secrets when relevant.
- Keep changes scoped to the requested subproject and preserve the existing Astro/React/TypeScript patterns unless the task calls for a broader change.

## Commands

Run from `mark-it/`:

- `npm run dev` starts the Astro development server.
- `npm run build` runs `astro check` and builds the site.
- `npm run preview` previews the production build.
- `npm run deploy` builds and deploys Firebase Hosting; only use it when deployment is explicitly requested.

## Styling guidelines for `mark-it`

- Use `src/index.css` as the source of truth for global base styles, brand/theme variables, and the semantic Tailwind color tokens exposed through `@theme inline`.
- For new UI, prefer Tailwind utilities and the semantic tokens such as `bg-page`, `bg-surface`, `text-primary`, `border-border`, and `bg-action-primary`. If a shared color or theme role is missing, define it in `src/index.css` instead of scattering new hard-coded colors.
- Keep global resets, theme values, and reusable global selectors in `src/index.css`. Keep genuinely component-specific CSS close to the component. Current exceptions include `components/QrStyles.css` for the QR scanner and scoped `<style>` blocks in Astro pages/layouts.
- `tailwind.config.mjs` also contains legacy/custom utility values and font families. Check it when changing those utilities; avoid introducing duplicate or conflicting design tokens there when `index.css` can provide the shared semantic token.
- Preserve both light and dark theme behavior when changing shared roles. Add a value to both `:root` and `.dark` when the token should vary by theme; keep brand primitives stable when appropriate.
- Avoid inline styles for design values when a utility or shared token can express them. Reserve inline styles for values that are calculated or genuinely dynamic.
