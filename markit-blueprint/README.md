# MarkIt Blueprint — Editable Tree & Business Plan

This dedicated folder holds living, editable planning documents for **MarkIt Storage** so you can review, mark up, and adjust the **component architecture** and **business plan** without digging through code files.

## Files in This Folder
1. **[01-component-tree.md](./01-component-tree.md)** — Full visual tree (Mermaid + annotated directory tree) of every page, layout, component, state store, engine, and API route in `mark-it/src/`, showing **how the tool works end-to-end** across all 4 roles.
2. **[02-business-plan.md](./02-business-plan.md)** — Editable business model, pricing tiers, worker pay & gross margins, ISO/VAR buy rates, SaaS models (`A–D`), competitor benchmarks, liability/bodycam controls, and a **`My Adjustments & Notes`** scratchpad.

## How MarkIt Works in 60 Seconds
```text
Tenant / Client (/app, /pay, /shop)
  └─ Organizes unit (Unit > Tote > Item) + QR tags
       └─ Pays rent (/pay) OR lists items on /shop (0% fee if settled as Rent Credit)
            └─ Credits flow to Storage Owner (/facility) + lowers past-due delinquency
                 └─ Gate/POS Partners (/reseller) onboard facilities for processing spread + SaaS margin
                      └─ MarkIt HQ (/admin) tracks Full-Stack Portfolio, VAR Rollups & QuickBooks P&L
```

> **Edit freely:** Nothing in this folder affects the running app build — tweak numbers, notes, and priorities right in these Markdown files anytime.
