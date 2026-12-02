# Experiment 04: Impeccable Visual-Reference POC (Rejected / Not Merged)

- **Date:** 2026-11-27
- **Repo Status:** **Isolated POC only — NOT merged into `skills/brainstorm/`**
- **Follows:** [03-v2-1-craft-without-bloat.md](./03-v2-1-craft-without-bloat.md)

## Context & Hypothesis

Inspecting `pbakaus/impeccable` showed that its primary visual quality lever is **pixel-level visual references**, not text prompts:
1. Every world in Impeccable's catalog ships **QUALITY BAR reference images** (`board` + `hero`) that both the builder and finish reviewer inspect (even on code-led builds), with the reviewer auditing unused craft devices against the board.
2. On established brands, Impeccable uses screenshots of the brand's own pages (*"prose paraphrases of a design system drift, pixel references do not"*).

Before curating custom WLD visual references, we ran a fast POC testing whether feeding **Impeccable's own public QUALITY BAR boards** into `wld-brainstorm` — paired with a strict **light-mode WLD brand + zero copy bloat** translation contract — could lift visual craft while staying on-brand.

## What Was Prototyped (in an Isolated Copy of V2.1)

1. **Pulled Two Real Impeccable QUALITY BAR Boards** via `https://impeccable.style/api/roll` (with telemetry disabled):
   - **Option 1 Board — Jet-Age Airline Ticket Wallet:** `https://impeccable.style/worlds/cards/vernacular-ephemera-jet-age-ticket-wallet.webp` (intended takeaway: folder tab, notched perforated coupon stub, circular seal geometry).
   - **Option 2 Board — International Airport Sign System:** `https://impeccable.style/worlds/cards/wayfinding-cartography-signage-terminal-yellow-wayfinding.webp` (intended takeaway: bold yellow-and-black framed focal panel, pictogram tile, sharp sign-tag hierarchy).
2. **Wired Boards into Both Authoring Brief & Blind Reviewer**
   - Injected both board paths into `worker-brief.md` with explicit instructions to open both images before authoring, borrow only geometry/framing/craft devices, and lock palette strictly to WLD light-mode tokens (`--wld-*`) with zero invented copy.
   - Added a **QUALITY BAR Craft Ceiling** check to `design-review.md` so the blind reviewer compared `solutions.html.blind.png` directly against both reference boards while enforcing WLD brand fidelity and copy restraint.
   - Left `archetypes.json` untouched at V2.1 (standard utility archetypes).

## Clean-Room Experiment Setup & Quantitative Results

Same prompt (`"优化双offer方案，突出上次选择过的offer"`), same template (`个人中心-双offer.html`), same settled Step 1 scenario, isolated port `3350`.

| Metric | V2.1 Baseline | Visual-Reference POC |
|---|---|---|
| **Total Wall-Clock Time** | `19m 07s` (`1147s`) | `25m 29s` (`1529s`) |
| **Options** | 2 | 2 |
| **Archetypes Rolled** | `ledger-first`, `data-forward` | `task-first`, `grouped-rhythm` |
| **Visual References** | WLD utility `visual-reference.png` only | WLD `visual-reference.png` + 2 Impeccable QUALITY BAR boards |
| **Final Validation** | Passed (`0` err, `0` craftWarnings) | Passed (`0` err, `1` inner-span tap-target warning on 48px button) |

## Rendered Outputs

- Initial render before blind review: [poc-visref-initial.png](./assets/poc-visref-initial.png)

![Visual-Reference POC Final Render](./assets/poc-visref-final.png)

- **Option A (`task-first` + Ticket Wallet Board):** Folder-tabbed top-left `✓ 上次已选` tab, warm champagne upper pass with `54px` `0 利息` and circular dashed-ring gold seal, CSS `mask-image` semicircular side punch-outs, matte coupon-stock `7.2%` lower stub with `切换 ○`, `预估可借 ¥60000` below, sticky WLD gold `继续借钱` CTA.
- **Option B (`grouped-rhythm` + Airport Sign System Board):** Centered `预估可借 ¥60000` hero on white above a crisp black-bordered `#FFD143` gold wayfinding panel with a black square checkmark pictogram tile, black `上次已选` sign tag, and black-bordered white `继续借钱 →` button over a quiet neutral `7.2%` card.

## Human Evaluation & Outcome (Rejected)

- **Verdict:** **"It blindly followed the ref."**
- **What Happened:** Even with explicit WLD brand-translation rules, the LLM took both foreign reference boards **literally**:
  - Option 2 became an airport wayfinding sign wearing微粒贷 copy (harsh black borders, black square icon tiles, black sticker tag) — completely off-brand for WLD's calm WeChat native aesthetic.
  - Option 1 copied the retro airline folder-tab cutout literally rather than feeling like a native WeChat/WLD voucher.
- **What Was Proven:**
  - **Pixel visual references are dramatically stronger than prose** (even standard utility archetypes `task-first` + `grouped-rhythm` immediately adopted bespoke geometry, `mask-image` punch-outs, seals, and pictogram framing when given pixel boards).
  - **Foreign graphic worlds do not transfer to an established product brand:** Impeccable's catalog boards work for *greenfield* brand creation (where the board *is* the brand). On an established brand, Impeccable itself never deals foreign worlds — it uses only the brand's own screens as visual references.

## Concrete Guidance for Future Agents

1. **Current Repo Baseline (`skills/brainstorm/`):** Stays cleanly at **V2.1** (2-option default, seeded rolling + `--reroll` + `--register`, 5 `visualAxes`, blind fresh-context reviewer with `keep` constraints and silhouette/bloat checks, computed-style craft checks with tab-bar filtering, and neutral-alpha/`color-mix()` support).
2. **Do NOT retry:**
   - Adding a heavy `persuade` mode with dark themes, calculators, or multi-row receipt archetypes (causes copy bloat and off-brand AI slop — see [02-persuade-mode-prototype.md](./02-persuade-mode-prototype.md)).
   - Feeding foreign/out-of-family visual reference boards (models copy their literal motifs as a costume — this report).
   - Expecting prose-only craft bullets in `worker-brief.md` to produce decorative visual craft against stark utility references (see [03-v2-1-craft-without-bloat.md](./03-v2-1-craft-without-bloat.md)).
3. **Recommended Next Path (When Visual References Are Provided):**
   - Because the LLM follows pixel references closely, the highest-leverage path to 8–9/10 craft on offer/coupon screens is curating **in-family visual references** (actual high-craft WLD offer/activity Figma exports, or curated WeChat Pay / Apple Wallet screenshots that share WLD's light-mode calm aesthetic) into `profile/design-system/` and exposing them to both the authoring worker and blind reviewer.
