# Unitop Project Intelligence — frontend demo

Conceptual prototype prepared by TechSentinals LLP for Unitop Aquacare Limited, built from `demo_specifications`.

## Run it

- **Presenting:** double-click `dist/index.html` (Edge or Chrome). It is self-contained and works offline.
- **Developing:** `npm install`, then `npm run dev`.
- **Rebuilding:** `npm run build`.

## Presenting (10–15 minutes)

1. On the sign-in screen choose **Start the 12-step guided demonstration**. The card at the bottom right gives the talking point for each step, switches to the right persona and opens the screen.
2. Reset before every presentation: user menu (top right) → **Reset demo data**.
3. A locked button means the current persona lacks authority. Click it to show the refusal, then pick an authorised persona from the same dialog. To show a hard refusal instead, turn off *Presenter assist* under Audit & Settings.

### Strongest moments

| Show | Where | What happens |
|---|---|---|
| What-if on the late pump | Purchase order PO-DEMO-0412, pick 18 Dec | Every downstream date recalculates before saving |
| Blocked fabrication | WO-026-02 → Start | Refused until drawing UA026-GA-201 Rev C is approved |
| Customer approves the drawing | Persona Ravi Krishnan → Customer Portal → Actions for me | The work order unblocks |
| Certificate verification | MTC-DEMO-117 | Lot leaves quarantine, dossier updates |
| Release gate | SHP-DEMO-026 → Authorise release | Lists the exact open requirements |
| Full lifecycle | Complete operations → inspections → release → dispatch → commissioning acceptance | Equipment passports and warranty are created |

## What is real and what is simulated

| Works for real in the browser | Simulated |
|---|---|
| Schedule dependencies, risk and readiness calculations | Sign-in and personas |
| Role permissions and approval preconditions | Email, notifications to outside parties |
| Forms, search, filters, audit trail, saved changes (browser local storage) | AI features: rule-based retrieval and text matching, no language model |
| Parameter extraction from `.txt` / `.csv` laboratory reports | Reading PDF or image documents; purchase order clause extraction (generated from the offer) |
| CSV export, print-to-PDF reports, QR codes | Plant telemetry; ERP, accounting and plant integrations |

Client-side permissions demonstrate the workflow only; a production system must enforce them on a server.

## Before showing it to Unitop

- Customers, people, vendors, orders and equipment are fictional. The demo date is fixed at **30 November 2026** (`src/engine/core.ts`).
- The sign-in screen quotes facts from unitopaquacare.com (since 1974, 600+ evaporation plants, 22 countries, ISO 9001 / 14001 / 45001). Factory names also come from the site, which is inconsistent about how many facilities there are. Confirm both.
- The logo in `src/assets` was taken from the public website (background removed). Replace it with an official file if Unitop supplies one.

## Code map

`src/data` records and seed scenario · `src/engine` calculations, product intake forms, assistant · `src/store` actions, permissions, automation rules · `src/pages` screens · `src/shell` navigation, sign-in, guided demo
