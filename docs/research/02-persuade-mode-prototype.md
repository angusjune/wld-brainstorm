# Experiment 02: Persuade-Mode Prototype (V3 — Rejected / Not Merged)

- **Date:** 2026-11-27
- **Repo Status:** **Isolated prototype only — NOT merged into `skills/brainstorm/`**
- **Follows:** [01-impeccable-v2-clean-room.md](./01-impeccable-v2-clean-room.md)

## Hypothesis

Based on the V1 vs. V2.0 diagnosis (6/10 visual quality, 5.5/10 variety), we hypothesized that an explicit per-surface `--surface-mode persuade` (borrowed from Impeccable's `Operate` vs. `Persuade` split) would lift offer/coupon screens to 8–9/10 by unlocking WLD's full token palette (including `--wld-header-bg: #071724`), conceptual offer archetypes, and an ambition-focused blind reviewer.

## What Was Prototyped (in an Isolated Copy of V2.0)

1. **Per-Surface `--surface-mode <operate|persuade>` Flag**
   - Added `--surface-mode` to `workflow.mjs` and `archetypes.cjs`.
   - Added 5 conceptual Persuade archetypes to `archetypes.json`: `artifact-first` (physical voucher), `proof-first` (interactive savings calculator), `editorial-spotlight` (dark/high-contrast tonal hero stage), `spatial-deck` (asymmetric swappable deck), and `ritual-summary` (reserved activation pass/receipt).
   - Changed `mixed` quota under `surfaceMode: persuade` to deal two full conceptual archetypes instead of locking one slot to a structure-only `visual` preset.
2. **Unlocked Full Expressive Palette in `PROFILE.md` & `workflow-contract.cjs`**
   - Updated prototype `PROFILE.md` to authorize `--wld-header-bg` (`#071724` dark navy), champagne gradients (`color-mix()`), `--wld-promo-500` / `--wld-emphasis-500`, physical voucher geometry, and interactive value proof on Persuade surfaces.
   - Relaxed `variant-color-literal` in `workflow-contract.cjs` for neutral black/white `rgba()` alpha literals (`rgba(0,0,0,a)` / `rgba(255,255,255,a)`).
   - Added an **Ambition & Memory Test** to `design-review.md` instructing the blind reviewer to flag plain white utility cards as defects and never sand boldness back down into austerity.
3. **Tab-Bar Craft Warning Filter (Partial)**
   - Attempted to exclude `.wld-tabbar` from `tap-target-size` and inactive-tab contrast warnings (note: the inactive-tab selector checked only the immediate `[class]` ancestor on `<span class="wld-tabbar-label">`, leaving 2 `我的` inactive warnings; fixed properly in V2.1).

## Clean-Room Experiment Setup & Quantitative Results

Same prompt (`"优化双offer方案，突出上次选择过的offer"`), same template (`个人中心-双offer.html`), same settled Step 1 scenario, isolated port `3330`.

| Metric | V2.0 Baseline | V3 Persuade Prototype |
|---|---|---|
| **Total Wall-Clock Time** | `17m 01s` (`1021s`) | `37m 01s` (`2222s`) |
| **Options** | 2 | 2 |
| **Archetypes Rolled** | `status-first`, `grouped-rhythm` | `proof-first`, `ritual-summary` |
| **Validate Time** | `1296ms` | `1451ms` |
| **Calc Pass (`calc.mjs`)** | Rate check only | Full 30d / 3m / 12m savings schedule verification |
| **Final Validation** | Passed (`0` err, `0` craftWarnings) | Passed (`0` err, `2` inactive-tab warnings) |
| **Output HTML Size** | `26.8 KB` | `47.8 KB` *(JS calculator + SVG seal + ticket notches)* |

## Rendered Outputs

- Initial render before blind review (Option 1 clipped bottom tab bar; Option 2 had `opacity: 0` initial fade and cramped switch card): [v3-persuade-initial.png](./assets/v3-persuade-initial.png)

![V3 Persuade Prototype Final Render](./assets/v3-persuade-final.png)

- **Option A (`proof-first` — 省息实证试算台):** Dark-navy (`#071724`) interactive term calculator (`用30天` / `分3期` / `分12期`) with comparison bars above an inline radio switcher and full-width bottom CTA.
- **Option B (`ritual-summary` — 已预留专属权益券):** Warm champagne-gold notched reservation voucher with dashed `已预留` circular seal, 4-row entitlement table, embedded CTA, and a secondary `7.2%` switch card below.

## Human Evaluation & Outcome (Rejected)

- **Overall Verdict:** **Worse than V2.0 in general** — **do NOT merge `--surface-mode persuade`.**
- **Visual Design Quality:** Rated **4.5/10** (down from V2.0's 6/10).
  - **Regressions:** Obvious AI tells and off-brand feel — dark `#071724` palette in Option 1 did not belong to WLD's home screen, excessive descriptive text, lengthy wordings, busy full-height density.
  - **One Positive Signal:** Option 2 finally introduced tasteful decorative details (circular checkmark seal and coupon-style notched card).
- **Variety:** Rated **5/10** (down from V2.0's 5.5/10). Both options were noisy and packed the full 812px viewport with dense vertical stacks, so at a first glance they looked similar despite having different underlying concepts.
- **Latency Regression:** Wall-clock time more than doubled (`37m 01s` vs `17m 01s`) due to heavy JS/SVG authoring and multi-term `calc.mjs` verification.

## Key Lesson for Future Agents

Equating "higher visual quality & variety" with **dark contrast, extra widgets, calculators, or explanatory tables** immediately breaks WLD's brand and creates noisy AI slop. For WLD, **sparseness and light-mode calm are non-negotiable**; decorative craft must be achieved through geometry, proportion, and micro-details rather than extra copy or dark themes.
