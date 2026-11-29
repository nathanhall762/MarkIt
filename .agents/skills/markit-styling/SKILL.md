---
name: markit-styling
description: Style or refine UI in the MarkIt Astro and React app. Use when a task needs visual design judgment, responsive layout, theme-aware styling, or component-level CSS changes.
---

# Styling MarkIt

Use this skill for visual changes in `mark-it/`. The goal is a coherent, readable interface that fits the specific surface being changed and remains usable across screen sizes and themes. Treat styling as a design decision, not a mechanical class replacement.

## Workflow

1. **Use the design system deliberately.** Read `mark-it/src/index.css` for global styles, theme roles, and Tailwind semantic tokens. Prefer roles such as `bg-page`, `bg-surface`, `bg-surface-subtle`, `text-primary`, `text-secondary`, `border-border`, and `bg-action-primary` over literal colors. Check `mark-it/tailwind.config.mjs` when using legacy utilities or fonts; do not create a parallel palette or assume every old utility is theme-safe. If a genuinely shared role is missing, define it in `index.css` for both `:root` and `.dark` when it needs distinct theme values, and expose it through `@theme inline`.
2. **Put styling at the right level.** Use Tailwind utilities for ordinary layout and component styling. Put global base rules, shared theme values, and reusable selectors in `index.css`; keep component-specific rules beside the component. Preserve established exceptions such as `QrStyles.css` and scoped styles in Astro files when they are appropriate. Use inline styles only for computed or runtime values, not fixed design choices.
3. - For new UI, prefer Tailwind utilities and the semantic tokens such as `bg-page`, `bg-surface`, `text-primary`, `border-border`, and `bg-action-primary`. If a shared color or theme role is missing, define it in `src/index.css` instead of scattering new hard-coded colors.
4. - Keep global resets, theme values, and reusable global selectors in `src/index.css`. Keep genuinely component-specific CSS close to the component. Current exceptions include `components/QrStyles.css` for the QR scanner and scoped `<style>` blocks in Astro pages/layouts.
5. - `tailwind.config.mjs` also contains legacy/custom utility values and font families. Check it when changing those utilities; avoid introducing duplicate or conflicting design tokens there when `index.css` can provide the shared semantic token.
6. - Preserve both light and dark theme behavior when changing shared roles. Add a value to both `:root` and `.dark` when the token should vary by theme; keep brand primitives stable when appropriate.
7. - Avoid inline styles for design values when a utility or shared token can express them. Reserve inline styles for values that are calculated or genuinely dynamic.
8. **Make responsive and interactive states intentional.** Inspect existing breakpoints and container context before adding new ones. Check narrow and wide layouts, including overflow, touch target size, and fixed or absolute elements. Style hover, focus-visible, active, selected, disabled, and expanded states when applicable. Preserve keyboard usability and sufficient text/control contrast in both light and dark themes.
9. **Review the rendered result and scope.** Re-read the changed markup and styles for conflicting utilities, duplicated rules, and accidental layout changes. When the environment allows, inspect the affected page at representative narrow and wide sizes and in both themes. Fix visible issues in the target flow, then summarize the changed surface and any state or viewport you could not inspect. Keep unrelated cleanup out of the patch.

## MarkIt-specific context

- The app is Astro 4 with React, Tailwind CSS 4, and global theme styles in `mark-it/src/index.css`.
- `mark-it/src/pages/colors.astro` is a useful rendered reference for the current color roles and theme behavior.
- `tailwind.config.mjs` has legacy/custom color utilities alongside the newer semantic tokens. Prefer the semantic tokens for new shared UI.
- Public website layouts and the interactive app do not necessarily share the same header, container, or viewport assumptions. Follow the target page's real composition rather than applying one surface's dimensions everywhere.
- QR scanner styling has specialized behavior and lives partly in `mark-it/src/components/QrStyles.css`; avoid changing its geometry or camera overlays as incidental cleanup.

## Styling boundaries

- Keep work in `mark-it/` unless the request explicitly connects the QR label generator.
- A visual edit should not silently alter workflow behavior, item data, or navigation. If markup changes affect these, trace and preserve the underlying behavior.
- Do not convert an entire component or page to the new tokens as part of a focused visual fix unless consistency across that surface is part of the request.
- Do not add a new dependency or broad design system for a local styling need.
