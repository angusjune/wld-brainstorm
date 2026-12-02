# Experiment 01: Impeccable Study & V2.0 Upgrade (Before vs. After Clean-Room)

- **Date:** 2026-11-27
- **Repo Status:** **Merged** into `skills/brainstorm/` (later refined slightly by [03-v2-1-craft-without-bloat.md](./03-v2-1-craft-without-bloat.md))
- **Reference Study:** `https://github.com/pbakaus/impeccable`

## Context & Goal

After studying `pbakaus/impeccable` for how it enforces design quality (deterministic slop/quality detectors, deferred a11y, just-in-time craft floor, unanchored dual-agent critique, fresh-context finish reviewer) and design variety (seeded SHA-256 rolling, challenger weighing, orthogonal visual axes), we identified four high-leverage improvements for `skills/brainstorm` and tested them in a clean-room before/after experiment.

We intentionally did **not** adopt Impeccable's comp-led image generation (`visualize` / `comp-diff` / `plates`), as Impeccable's own blind ratings found image comps underperform code-led builds on `Operate`-mode app/tool surfaces.

## What Was Changed (V1 `git HEAD` -> V2.0)

1. **Fresh-Context Blind Design Reviewer**
   - Updated `skills/brainstorm/scripts/lib/browser-contract.cjs` and `skills/brainstorm/scripts/workflow.mjs` to capture a caption-free blind screenshot (`renders/<output>.blind.png`) alongside `renders/<output>.png` on multi-option outputs.
   - Updated `skills/brainstorm/SKILL.md` and `skills/brainstorm/references/design-review.md` so the design review runs in an isolated, read-only sub-agent with zero inherited history (receiving only `renders/<output>.blind.png`, `PROFILE.md`, and Step 1 goals — no `worker-brief.md`, captions, or QA logs).
   - Required a strict output contract: `disposition: <ship | fix | rework-option-N>`, `blind_reading`, up to 3 `findings`, and binding `keep` lines per option so revision passes do not flatten distinct options into the same screen.
2. **Seeded Archetype Rolling, `--reroll`, `--register`, and Orthogonal `visualAxes`**
   - Expanded `skills/brainstorm/references/archetypes.json` with a top-level `visualAxes` vocabulary (`surface`, `spacing`, `typography`, `emphasis`, `grouping`) and two new visual archetypes (`tonal-contrast`, `grouped-rhythm`) alongside the original three (`quiet-native`, `premium-spacious`, `data-forward`).
   - Replaced fixed catalog-order picking (`firstValidCombination`) in `skills/brainstorm/scripts/lib/archetypes.cjs` with deterministic SHA-256 seeded rolling (`--seed`, defaulting to `<runName>:<stage>`), `--reroll` exclusion of previously shown archetypes, and `--register <balanced|safer|bolder>` steering.
   - Added `archetype-visual-axis-collision` validation and `visual-peer-overlap` layout-signature checking in `skills/brainstorm/scripts/lib/workflow-contract.cjs`.
3. **Computed-Style Craft Checks + Inlined Craft Floor**
   - Added five rendered computed-style checks inside headless Chrome in `skills/brainstorm/scripts/lib/browser-contract.cjs`: `nested-cards`, `low-contrast` / `gray-on-color` (blocking below `2.5:1`), `flat-type-hierarchy` (< `1.25x`), `monotonous-spacing`, and `tap-target-size` (< `44px`).
   - Inlined a compact, product-neutral `## Craft floor` section (and anti-convergence rut-exclusion note for `compose`/`explore`) directly into every `worker-brief.md` via `skills/brainstorm/scripts/workflow.mjs`.
4. **Reduced Default Solution Output from 3 to 2**
   - Set `DEFAULT_SOLUTION_COUNT = 2` in `archetypes.cjs`, defaulted omitted `--output` on `prepare --kind solutions` to `solutions.html:2`, and updated `mixed` quota to `1` visual + `N - 1` UX (`1 UX + 1 visual` at 2 options; `2 UX + 1 visual` at 3 options).
   - Updated `SKILL.md`, `AGENTS.md`, `README.md`, `agents/openai.yaml`, `references/solution-archetypes.md`, and unit/E2E tests.

## Clean-Room Experiment Setup

- **Prompt:** `"优化双offer方案，突出上次选择过的offer"`
- **Target Template:** `个人中心-双offer.html` (`rework`, `brand-mode: preserve`, `diversity-mode: mixed`)
- **Settled Step 1 Scenario:** Returning new user who previously selected `"前 30 天 0 利息"` (not yet borrowed); highlight the previously selected offer for effortless continuation while allowing comparison/switching to `"优惠年利率 7.2%"`; preserve all real template values (`¥60000`, rate bar, legal disclosures, tab bar, brand anchors).
- **Isolation:** Two separate clean-room project directories, parallel fresh sub-agent runners on the same model, isolated preview ports (`3310` vs `3320`), each following its own `SKILL.md` defaults.

## Quantitative Results

| Metric | V1 Before (`git HEAD`) | V2.0 After |
|---|---|---|
| **Total Wall-Clock Time** | `14m 42s` (`882.3s`) | `17m 01s` (`1021.1s`) |
| **Default Option Count** | 3 (`solutions.html:3`) | 2 (`solutions.html:2`) |
| **Archetypes Assigned** | `object-first`, `guardrail-first`, `quiet-native` *(fixed catalog order)* | `status-first`, `grouped-rhythm` *(seeded roll)* |
| **Engine Timings (`prepare` / `assemble` / `validate`)** | `15ms` / `13ms` / `1856ms` | `27ms` / `8ms` / `1296ms` (-30% validate) |
| **Design Review Method** | Parent inline review | Fresh read-only blind reviewer sub-agent (`solutions.html.blind.png`) |
| **Revision Pass Ran** | Yes (1 pass) | Yes (1 pass, constrained by `keep` lines) |
| **Initial Craft Warnings** | N/A | 6 *(all inherited from production `.wld-tabbar`: 43px height & 3.95:1 inactive text)* |
| **Final Validation** | Passed (`0` errors, `1` base-CSS QA warning) | Passed (`0` errors, `0` craftWarnings, `1` base-CSS QA warning) |
| **Output HTML Size** | `37.1 KB` | `26.8 KB` |

## Rendered Outputs

### V1 Before (`object-first`, `guardrail-first`, `quiet-native`)

![V1 Before Final Render](./assets/v1-before-final.png)

### V2.0 After (`status-first`, `grouped-rhythm`)

- Initial render before blind review: [v2-after-initial.png](./assets/v2-after-initial.png)
- Caption-free blind capture: [v2-after-blind.png](./assets/v2-after-blind.png)

![V2.0 After Final Render](./assets/v2-after-final.png)

## Human Evaluation & Outcome

- **Visual Design Quality:** V1 rated **5/10**, V2.0 rated **6/10**. Both remained plain and generic — acceptable for utility flows (like filling forms), but too uninspiring for an offer/coupon page.
- **Variety:** V1 rated **5/10**, V2.0 rated **5.5/10**. V1's Option 2 (`guardrail-first`) felt more structurally surprising (though less usable), whereas V2.0's two options were closer to shippable usability but predictable ("not something I didn't think of").
- **What Worked:**
  - Seeded rolling broke the catalog-order rut and paired an offer-first layout (`status-first`) with an amount-first layout (`grouped-rhythm`).
  - The blind fresh-context reviewer caught real polish issues (upper-canvas void, 4-layer yellow stacking, redundant `已定位上次选择` header copy, undersized ~36px in-card buttons) without flattening Option A and Option B together.
- **Bottlenecks Identified:**
  1. WLD's `PROFILE.md` enforces a single austere utility posture across all screens, even promotional/offer surfaces.
  2. `variant-color-literal` in `workflow-contract.cjs` blocked *every* `rgba()` literal (including subtle elevation shadows and hairlines).
  3. In 2-option `mixed` mode, spending 1 of 2 slots on a structure-locked `visual` archetype capped structural invention; all 7 UX archetypes were utility/form skeletons.
  4. Computed-style checks produced 6 false-positive warnings on the inherited production bottom tab bar (`188x43px` and inactive `我的` label at `3.95:1`).
