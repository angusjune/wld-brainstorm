# Experiment 03: V2.1 Craft-Without-Bloat Refinements (Merged & Tested)

- **Date:** 2026-11-27
- **Repo Status:** **Merged** (current state of `skills/brainstorm/`)
- **Follows:** [02-persuade-mode-prototype.md](./02-persuade-mode-prototype.md)

## Hypothesis

Instead of adding a heavy `persuade` mode or content-expanding archetypes, keep V2.0's clean, light-mode architecture and apply four targeted refinements: unlock neutral-alpha shadows and `color-mix()` in `preserve` mode, silence production tab-bar craft-warning noise, instruct authoring workers to pursue tactile craft without adding copy bloat, and add a 1-second silhouette + clutter check to the blind reviewer.

## Exact Changes Made (V2.0 -> V2.1)

| Area | Change Applied | File |
|---|---|---|
| **Neutral alpha + `color-mix()` in `preserve` mode** | Allowed neutral black/white alpha (`rgba(0,0,0,a)` / `rgba(255,255,255,a)`) for shadows/hairlines plus `color-mix()` with profile tokens while still rejecting off-palette chromatic literals. | `skills/brainstorm/scripts/lib/workflow-contract.cjs`, `skills/brainstorm/scripts/tests/solution-quality.mjs` |
| **Tab-bar craft-warning filter** | Excluded bottom tab-bar chrome (`[class*="tabbar"]`, `[role="tablist"]`) from `tap-target-size` and inactive-tab (`el.closest('[class*="inactive"]')`) contrast warnings. | `skills/brainstorm/scripts/lib/browser-contract.cjs` |
| **Craft-without-bloat floor rule** | Added a concise rule inside `## Craft floor` in `worker-brief.md` encouraging tasteful geometry/micro-details (notches, perforated seams, drawn SVG checkmarks, subtle elevation) while forbidding invented descriptions, extra tables, or redundant status tags. | `skills/brainstorm/scripts/workflow.mjs` |
| **Blind reviewer silhouette & restraint check** | Updated `design-review.md` to check 1-second silhouettes, penalize copy bloat / busy full-height stacks / off-brand dark shifts, and reward clean tactile details without clutter. | `skills/brainstorm/references/design-review.md` |

All validation and tests passed: `bun run validate` (0 errors), `bun run test` (71/71 passed), repo root + site `npm test` (7/7 + 9/9 passed).

## Clean-Room Experiment Setup & Quantitative Results

Same prompt (`"优化双offer方案，突出上次选择过的offer"`), same template (`个人中心-双offer.html`), same settled Step 1 scenario, isolated port `3340`.

| Metric | V1 Before | V2.0 After | V2.1 Craft-Without-Bloat |
|---|---|---|---|
| **Total Wall-Clock Time** | `14m 42s` (`882s`) | `17m 01s` (`1021s`) | `19m 07s` (`1147s`) |
| **Options** | 3 | 2 | 2 |
| **Archetypes Rolled** | `object-first`, `guardrail-first`, `quiet-native` | `status-first`, `grouped-rhythm` | `ledger-first`, `data-forward` |
| **Validate Time** | `1856ms` | `1296ms` | `1471ms` |
| **Final Validation** | Passed (`0` err) | Passed (`0` err, `0` craftWarnings) | Passed (`0` err, `0` craftWarnings) |
| **Output HTML Size** | `37.1 KB` | `26.8 KB` | `28.5 KB` |

## Rendered Outputs

- Initial render before blind review (choppy top white/grey bands, redundant helper footnotes, misaligned `7.2%` baseline, disabled-looking grey secondary button): [v2-1-initial.png](./assets/v2-1-initial.png)

![V2.1 Final Render](./assets/v2-1-final.png)

- **Option A (`ledger-first`, UX):** Quiet `#F5F5F5` canvas with compact `预估可借 ¥60000` top strip and one unified white two-row offer card; top row tinted with borderless `✓ 上次已选` pill and sole gold `继续借钱` CTA (`46px`), second row with neutral-outline `选此借钱`.
- **Option B (`data-forward`, Visual — `visualAxis: typography`):** Open `#FFFFFF` canvas with left-aligned `¥60000` hero aligned to `0 利息` along one left numeric axis, cardless hairline-divided columns with matched `0 利息` / `7.2%` baseline, sole gold CTA and crisp outline secondary CTA.

## Human Evaluation & Outcome

- **Verdict:** **"It went back to the generic and plain style."**
- **What Succeeded Mechanically:**
  - Zero copy bloat (blind reviewer stripped `已保留上次选择` and both redundant helper footnotes).
  - Zero tab-bar `craftWarnings` noise (`craftWarnings: []`).
  - Seeded rolling genuinely varied runs (`ledger-first` + `data-forward` vs V2.0's `status-first` + `grouped-rhythm`) with crisp, shippable WeChat utility polish.
- **Why It Failed to Raise Visual Ambition:**
  1. **Prose bullets in `craft-floor` cannot override austere archetypes:** When assigned `ledger-first` and `data-forward`, the model faithfully builds a clean ledger and a clean typographic grid — it ignores optional hints about ticket notches or seals.
  2. **Pixel anchoring dominates:** Every worker opens 13 stark production templates plus `profile/design-system/visual-reference.png` (`个人中心`, `输入金额`, `收银台`) — all austere utility screens with zero decorative craft. Text instructions cannot overpower pixel references.
