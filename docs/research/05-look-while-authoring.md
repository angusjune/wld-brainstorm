# Experiment 05: Taste-Skill Study, Direction Probes, and Look-While-Authoring (Merged)

- **Date:** 2026-11-30
- **Repo Status:** **Merged.** Two changes are in `skills/brainstorm/`: parallel per-option workers that render and look at their own screen, and directions invented per run (`prepare --directions`) as the default for a multi-option solutions stage. Round 7 added the mixed set (`--conventional`), colour and belonging criteria, and the product's goal in the profile. Round 8 made the conventional option the production screen plus one attention device (the catalog's `signal` archetypes) and narrowed the colour rule to one tinted surface with a plain page background. Round 9 changed the tap rule (a tap keeps its production meaning) and ran on the dual-offer screen; its revision pass is incomplete. Rounds 1–5 ran outside the repo; rounds 6 to 9 ran through the merged skill. On 2026-12-02 the user set the default set to three options, two conventional and one invented; that default has not been through a real run yet.
- **Follows:** [04-impeccable-visual-reference-poc.md](./04-impeccable-visual-reference-poc.md)

## Context & Hypothesis

Experiments 01–04 studied `pbakaus/impeccable` and ended at "generic and plain" (03) or "blindly followed the ref" (04). This session studied `Leonxlnx/taste-skill` (v2.5.1, commit `952435f`) for anything new, then tested the ideas on the same prompt and template as before (`优化双offer方案，突出上次选择过的offer`, `个人中心-双offer.html`).

Two questions came out of it:

1. **Variety:** can a direction be made to produce a visually surprising screen that still makes sense for the product?
2. **Craft:** why do the screens read as rough mock-ups, and what removes that?

The second question was not planned. It surfaced in round 4 and turned out to have the clearest answer of the session.

## What taste-skill does, and what transferred

- **"Deal, never choose by taste":** seeded dealers with history files pick the direction, so the model cannot fall back on its default. Brainstorm already does this with seeded archetype rolling.
- **A kit of tested parts:** HTML/CSS parts with `meta.json` (`fits`, `needs`, `avoidWith`). Rejected for Brainstorm by the user: a kit of things already made constrains the skill to things already thought of.
- **A finish gate with presence checks:** rejected by the user for a brainstorm, where speed matters more than a gate.
- **Its own changelog** reports a blind test of 7.7 against 7.8 for no skill at all, and calls v2 "a well-applied kit, not a product with its own face". The kit approach has a ceiling its authors measured.

What did transfer is narrower: a direction that **names the habit it breaks and states numbers** gets built as written. Brainstorm's shared archetypes state neither, which is why `--register bolder` changes which axes are picked but not how far a screen moves.

## Findings in the current code (verified, not fixed unless noted)

- `requires` in `references/archetypes.json` is read by no script.
- In `mixed` mode a UX archetype carries no visual direction and a visual archetype inherits its structure, so neither option is pushed on both.
- `profile/quality/archetypes.json` does not exist, so no direction carries product-specific numbers. `profile/quality/benchmark/` is empty. `components.css` has no offer or coupon component.
- `visual-peer-overlap` is coarse: it flagged a left-aligned and a centred screen as the same layout.
- **Fixed in this session:** the validation screenshot was cut at the window height, so the fourth option of a four-option stage was missing from `renders/*.png` and from the blind capture the reviewer sees.

## Direction probes (isolated copy, not merged)

Each round: four options, `--diversity-mode visual`, pinned directions, one fresh worker building all four blind, no review pass. Authoring took 7–12 minutes per round; `prepare`, `assemble` and `validate` together took about 2 seconds.

| Round | How the directions were made | Screen | Validation | User verdict |
|---|---|---|---|---|
| 1 | Hand-written. Each names one production habit and breaks it by a stated number. | dual offer | passed | A and D "feel like WLD"; D "could be used in production after some tweakings" |
| 2 | Dealt at random from a list of ten production habits, tame. | cashier | passed | "all of the designs don't make any sense" |
| 3 | Same habits, pushed (3× amplitude, do-not-repeat list). | cashier | blocked | no sense |
| 4 | Invented per run from the screen's one-second message, with the round-1 verdicts as input. | dual offer | blocked (`visual-peer-overlap`) | "rough … like mockups doodled by a PM"; picks A if forced |

- Round 1: [05-r1-handwritten-amplitude.png](./assets/05-r1-handwritten-amplitude.png), directions in [05-r1-handwritten-directions.json](./assets/05-r1-handwritten-directions.json)
- Round 2: [05-r2-habit-deal.png](./assets/05-r2-habit-deal.png), habit list in [05-r2-habits.json](./assets/05-r2-habits.json)
- Round 3: [05-r3-habit-deal-pushed.png](./assets/05-r3-habit-deal-pushed.png)
- Round 4: [05-r4-message-led.png](./assets/05-r4-message-led.png), directions in [05-r4-message-led-directions.json](./assets/05-r4-message-led-directions.json)

![Round 1: hand-written directions with stated numbers](./assets/05-r1-handwritten-amplitude.png)

Round 1's four options, left to right: the chosen offer's numeral at 188px with everything else at 12–15px; gold as a field over 44% of the screen; the home circle grown to 256px as a container; the two offers as stacked sheets with the other showing as a 48px strip. The user approved the first and the last. The two that enlarged gold did not get that verdict.

**What the probes showed**

- **A stated number gets built.** Sixteen screens across four workers followed their numbers.
- **A random habit gives an unmotivated form.** Breaking "labels left, values right" on a cashier has no reason behind it, and the user read it that way. The cashier, a utility flow, was also the wrong screen to test surprise on.
- **Independent invention collapses on dial-like habits.** Three separate inventor runs gave the same answer for "opacity hierarchy" and three different answers for "the action". A do-not-repeat list removed the collapse.
- **Message-led invention is sensible and quiet.** Round 4 made sense and surprised no one.
- **A stored list of finished directions is a pattern kit under another name.** The user's point, and correct: `archetypes.json` filled with round-1 entries would repeat round 1.
- **Text concepts are not the novelty wanted.** The user meant visually new.

After round 4, reliable visual surprise that also makes sense was **not solved**. The one combination not yet tested, a message-led reason together with a stated amplitude, became round 5 below.

## The craft finding

Round 4 drew this from the user: *"the visual is rough, element placements are almost random, visual elements almost none … these are like mockups doodled by a PM, but not crafted but a UI designer."*

Three causes, in order of weight:

1. **Nobody looked at the screens.** The authoring worker is told to run no commands, so it never sees a render. Every worker report in the session said the numbers were computed from the CSS. Placement by arithmetic is what the user was seeing.
2. **Two blind steps in a row.** The invention step also worked in text and fixed positions in pixels that no one had seen.
3. **The directions ordered visual material out** ("white page with 0 cards, 0 shadows").

The first cause is in the skill as shipped, not only in the probes: its only visual feedback was a reviewer's text notes handed to another blind worker.

### Test: the same screens, with a worker that can look

Two screens the user had already picked were handed to one worker each. Nothing changed but this: the worker could render its screen, read its own 2× screenshot, and fix what it saw, three to five times, with the three production screens in `visual-reference.png` as the bar.

| Screen | Time | Looks | Validation |
|---|---|---|---|
| Stacked sheets (round 1, D) | about 12 min | 5 | passed |
| Offer as the button (round 4, A) | about 6 min | 5 | passed |

| Before | After |
|---|---|
| ![Stacked sheets before](./assets/05-craft-sheets-before.png) | ![Stacked sheets after](./assets/05-craft-sheets-after.png) |
| ![Offer as button before](./assets/05-craft-button-before.png) | ![Offer as button after](./assets/05-craft-button-after.png) |

Swapped states: [05-craft-sheets-after-swapped.png](./assets/05-craft-sheets-after-swapped.png), [05-craft-button-after-swapped.png](./assets/05-craft-button-after-swapped.png).

What the workers found by looking, none of it visible from the CSS:

- the amount floating in a void while the stack hugged the footer, read as three unrelated bands;
- a back sheet scaled to 92%, which put its type off the grid;
- "上次已选" reading as a caption under the amount, not as a mark on the offer;
- a tag colliding with a chip in the swapped state;
- a "%" rendering at two sizes in two controls;
- three motion flaws, found by freezing the swap mid-flight.

**User verdict: "they are better now."**

## What was merged

The user chose to give every option a look-enabled worker, in parallel, over crafting only the picked option.

- **One worker per option.** `prepare` writes one brief per option (`worker-brief.option-N.md`) and one style fragment per option (`<output>.option-N.css`). A worker owns its screen and its style file and nothing else. The parent writes captions from the two lines each worker returns.
- **`workflow.mjs look`.** Renders one option alone, captures the phone at 2×, and returns that option's blocking findings and warnings. It reads only that option's fragments and writes only workflow state, served through a new `/look/` route, so parallel workers do not disturb each other or the page the user has open.
- **Briefs tell the worker to work by looking:** three to five looks, never finish on an unseen edit, judge from the picture.
- **Style scoping is enforced.** Every rule in an option's file must sit under `.brainstorm-option-N`, checked in `look` and `validate`, because an unscoped rule would reach the other options.
- **`select` hands off only the chosen option's styles.**
- **The four-option screenshot is captured whole.**

Not changed: the archetype catalog, the blind review, the revision pass, the profile.

## Trial of the merged change

One real run of the merged skill: same prompt and template as experiments 01–04, the default two options, `mixed` mode, `rework`, the bundled profile. `prepare` rolled `status-first` (UX) and `premium-spacious` (visual). One worker per option, dispatched together.

| Metric | V2.1 baseline (experiment 03) | This run |
|---|---|---|
| Options | 2 | 2 |
| Authoring | one worker, blind, one pass | two workers in parallel, 3 looks each |
| Dispatch to both options finished | not recorded separately | `5m 48s` (`348s`); workers took `255s` and `318s` |
| Dispatch to validated page | `19m 07s` including blind review and one revision | `5m 50s`, with no blind review or profile pass run |
| First validation | — | passed, `0` findings, `0` craft warnings |
| Tokens | not recorded | about 121k and 125k per worker |

The two totals are not like for like: the baseline's 19 minutes include the blind review and a revision pass, which this run did not do. What the run does show is that two look-enabled workers finish in under six minutes and hand over a page that validates on the first try.

![Trial: two options, each built by a worker that looked](./assets/05-trial-parallel-look.png)

2× captures as the workers saw them: [05-trial-option-a-2x.png](./assets/05-trial-option-a-2x.png), [05-trial-option-b-2x.png](./assets/05-trial-option-b-2x.png).

- **Option A (`status-first`):** a small checked "上次选择" mark, then `前 30 天 / 0 利息` at 64px as the status, the amount as one quiet line, the gold 借钱 circle beneath, and the other offer as a 44px "换成 优惠年利率 7.2%" pill that swaps the headline in place.
- **Option B (`premium-spacious`):** the two offer cards merged into one surface with a grey tonal foot; the chosen offer carries a corner tab, the widest spacing and the only gold button; the other offer keeps its own one-tap 借钱 in the foot.

**What the run showed**

- **Mechanical problems are fixed inside the loop.** Option B's first look returned 1 blocking finding and 6 warnings; its second returned none and 1. Earlier rounds found these only at validation and needed a repair pass.
- **Parallel workers did not interfere.** Six looks interleaved across the two options with no failed render.
- **Variety is unchanged.** Both options centre the same `0 利息` numeral. The archetype catalog was not touched, so this is expected, and it is the open problem above.

**Limits:** one run; the blind review, the revision pass and the profile's Fix Details pass were not run; option A makes the other offer two taps from borrowing where production needs one.

**User verdict on the trial:**

- Option A: "a lot of visual clutter, the ui elements stack together like a christmas tree, just too many rows without proper visual hierachy or grouping"; "the extra large '0' make the screen look messier"; the "新用户优惠 2 选 1" heading "reads like a title, but there's only one 优惠 under it, which confuses the user".
- Option B: "better. a card creates clear boundary and repersent visual hierachy properly. but the '0' creates clutter"; "not as good as the stack card layout one, both on visual and creativity".

So the look loop fixes finish, not the idea: a stock archetype built by a worker that looks is still a stock archetype. The user also decided to keep the blind review, and declined writing a gold-size rule into the profile.

## Round 5: a reason and an amplitude together (not merged)

The untested combination. One inventor run wrote four directions as a workspace `quality/archetypes.json` (`mode: visual`), which `prepare` accepted through the existing profile seam with `--archetype`; no skill code changed for this round. The four were then built through the merged skill: one look-enabled worker per option in parallel, validation, the blind review, and one revision worker per affected option.

**What the inventor was given:** the production screen, the profile, the two earlier screenshots with the user's verdicts quoted, and a do-not-repeat list of all ten directions already shown. **What it had to produce for each direction:**

- the screen's one-second message first, then a form that says it ("It says the message because …");
- exactly one production habit broken, with at least four checkable numbers;
- a named physical object with a boundary, edge or depth, not loose rows;
- size, proportion and relationship only, no positions (the builder places by looking);
- one thing pushed all the way or left at production size.

Directions: [05-r5-reason-amplitude-directions.json](./assets/05-r5-reason-amplitude-directions.json).

| | Object | The reason it gave |
|---|---|---|
| A `resting-wheel` | both offers on one picker drum, the chosen line flat in the band with the one gold 借钱 | a wheel rests on the value you last set |
| B `docked-circle` | two production cards, one 84px gold circle seated in a bay cut into the chosen card, the other bay empty | the only borrow button is already sitting in your offer |
| C `pulled-drawers` | two equal bars from the screen edge, one pulled out 319px, one showing 96px | the drawer you opened last time is still open |
| D `turned-corner` | one sheet, chosen offer face up, a 120px corner folded to show the other on the reverse | a card lies with the side you chose facing up |

![Round 5 after the blind review and one revision](./assets/05-r5-reason-amplitude.png)

Before the review: [05-r5-reason-amplitude-before-review.png](./assets/05-r5-reason-amplitude-before-review.png).

| Step | Time |
|---|---|
| Inventing the four directions | `20m 23s` (one agent, almost all thinking) |
| Four options built in parallel, to a validated page | `10m 36s`; 18 looks; first validation passed |
| Blind review | `1m 28s`, disposition `fix` for options A, B, C |
| Three revisions in parallel, to a validated page | `6m 38s`; 15 more looks |
| Dispatch to final validated page | `19m 24s` |

**What the run showed**

- **The four silhouettes are distinct.** The blind reviewer, with no captions or directions, wrote "no option collapses into a peer". Rounds 1–4 and the trial each had at least one near-duplicate pair or a `visual-peer-overlap` block.
- **The blind review found what looking alone did not.** It read the wheel as a stack of sheets and its rolled line as "a rendering glitch"; it read the empty seat in B as "a button that lost its label". Each author had looked 4–5 times and accepted these. A worker that knows the idea sees the idea; a reader who does not is a different check.
- **A reviewer's `keep` line can pull an option toward a form already shown.** For A it asked to keep "the stacked-sheet metaphor". The parent overrode it and told the revision worker to make the wheel read as a wheel.
- **Invention is the slow step.** At 20 minutes it is longer than building all four screens.

**User verdict:** "i like the creativity and the visual (espcially B and D, not just regular rectangles and text any more), although all of them are too unconventional for production use, but we are brainstorming here, this is the right direction." The user agreed D is the most finished of the four.

## Round 6: invented directions merged, on a second screen

After the round 5 verdict the recipe was built into the skill and tried on a screen it had not seen.

**What was merged**

- **`references/direction-invention.md`:** the recipe (message, a named object, the reason, one habit broken with numbers, no positions, nothing already shown), written for the parent to follow inline in a few minutes.
- **`prepare --directions <file>`:** takes that run's directions in place of the catalog roll. The file is copied into the stage and never into the skill or the profile, so nothing invented can become a kit. `prepare` checks the shape, one direction per option, that each `breaks` states a number, and that no id is already on the shown list.
- **`workflow.mjs shown`:** lists every direction any run of the project has shown, including sets a reroll replaced, so an invention can avoid repeats.
- **`SKILL.md`:** invention is the default for a multi-option solutions stage; the catalog roll remains for conventional or production-near requests.

**The trial.** Template `个人中心-有借款.html`, task "一眼看清本期要还多少、哪天还，同时还能继续借钱", four options, bundled profile. A fresh agent stood in for the parent and followed the recipe. Directions: [05-r6-invented-directions.json](./assets/05-r6-invented-directions.json).

| | Object | The reason it gave |
|---|---|---|
| A `calendar-leaf` | a tear-off calendar leaf, "16" at 144px, the amount due printed on it | the date is the shape itself |
| B `rim-docked-disc` | a 280px disc holding the repayment, the gold 借钱 circle docked on its rim | one centre for what is due; borrowing attached but apart |
| C `tabbed-folders` | two tabbed folders, repayment in front, credit behind | the folder in front is what you are dealing with now |
| D `cut-out-piece` | a slab for the limit with a piece cut out and lifted, carrying what is due | what is owed came out of the same limit |

![Round 6 after the blind review and one revision](./assets/05-r6-invented-directions.png)

Before the review: [05-r6-invented-directions-before-review.png](./assets/05-r6-invented-directions-before-review.png).

| Step | Round 5 | Round 6 |
|---|---|---|
| Inventing four directions | `20m 23s` | `1m 54s` |
| Four options built in parallel, to a validated page | `10m 36s`, 18 looks | `13m 38s`, 18 looks, `0` warnings |
| Blind review | `1m 28s`, `fix` for 3 options | about `1m 30s`, `fix` for 3 options |
| Revisions in parallel, to a validated page | `6m 38s` | `5m 44s` |
| Build dispatch to final validated page | `19m 24s` | `21m 45s` |

**What the run showed**

- **Invention is no longer the slow step.** A shorter output schema and an instruction not to polish cut it from 20 minutes to under 2, with directions of the same kind. Building is now the whole cost, and it is bounded by the slowest worker (one took 13 minutes).
- **The recipe carried to a second screen.** The blind reviewer again described each option as "the only" one of its kind.
- **The reviewer again caught a misread object.** It read D as "bento-like" tiles, with the borrow figure winning the eye over the amount due, the reverse of the task.
- **A tap written as navigation gets over-built.** Three workers turned "tapping it opens 本期应还" into a full bottom sheet with invented content. Fixed in the recipe and the brief: a tap line may only describe a change on this screen, and a worker never builds a destination.

**User verdict on round 6** (2026-12-01)

- **Overall:** "in general, they are all too unconventional to actually use. so i am in for mixed set."
- **Too literal:** "why would a loan app put repayment in prominent state? the business goal should be guiding the user to lend more money. the skill took the prompt too literally." The user rated this a small issue that a mixed set might fix.
- **The bigger issue, colour:** "all the colors used a just greys and yellow, feels like a mockup instead of a finished ui … other colors can be use in small area or subtly, making the ui less dull." The user pointed at `profile/design-system/visual-reference.png`.
- **The review made A worse:** "i prefer Option A's before review version, black calendar header creates more contrast."
- **A (calendar leaf), liked most:** "has visual details, and plausible ui logic". Wanted: 预估可借 grouped into a card, its amount at the label's size, a pill 借钱 button, the 提前还清借款 row grouped into the calendar (it was "floating on nowhere"), and smaller text in the calendar.
- **B (disc):** the 借钱 button's placement makes it read as the action for the repayment; the large grey circle makes the screen "feel like a mockup". The user would tint it blue, near `#F6F8FA`, as a gradient.
- **C (folders):** "maybe the most plausible in terms of ui logic". Wanted: balance and repayment amount at the same size, and 预估可借 above the balance amount.
- **D (cut-out):** the same large grey area as B, and 提前还清借款 grouped with borrowing "is not correct".

**Where each complaint came from**

- **Grey and gold only:** three texts said so. `PROFILE.md` described the palette as white, grey and "a single gold accent"; the recipe said "keep the profile's palette" and its directions asked for "one surface step from the page"; the worker brief said "preserve the production palette".
- **The black header was removed by the review:** `design-review.md` listed "dark blocks on a light-mode brand" as an off-brand palette shift, so the reviewer called the navy band "outside the palette". The colour is the profile token `--wld-header-bg`.
- **Wrong grouping:** two of the errors were written into the directions themselves (the 借钱 circle docked on the repayment disc; 提前还清借款 "attached to the slab"), and neither the worker's look list nor the review asked what each control belongs to.
- **Too literal:** the recipe built the one-second message from the request alone, and the profile stated no business goal.

## Round 7: a mixed set, colour, belonging, and the product's goal

Changes made from the round 6 verdict, then tried on the same screen and the same request.

**What changed in the skill**

- **Mixed set (default):** `prepare --directions <file> --conventional <n>` takes the first `n` options from the catalog and the rest from the directions file. The conventional options are always production-near (a `visual` archetype at the `safer` register, no reroll exclusion) and their brief says to stay close to production and spend the effort on finish. New module `scripts/lib/stage-assignment.cjs`.
- **Colour:** the worker's look list, the recipe and the blind review now say that a screen in only neutrals and one accent reads as a wireframe, that large surfaces take a tint or soft gradient, and that the profile's secondary colours belong in small areas. The review no longer treats a dark profile colour as off-palette. `PROFILE.md` now describes the palette the production screens really use.
- **Belonging:** the look list, the recipe and the review ask what each row and control belongs to: no row between groups, a secondary action with its own subject, a button away from another subject, a label beside its value, equal-rank values at equal size.
- **The product's goal:** `PROFILE.md` states that borrowing stays the easiest thing to find on the home screen; the recipe builds the one-second message from the product's goal first and the request second.
- **Overlap check:** when one of a pair is an invented direction, `visual-peer-overlap` is a warning for the review and no longer blocks. The layout signature cannot see a drawn object or a colour, and it blocked this round's ring against the conventional option.

**The trial.** Same template and request as round 6, four options, `--conventional 1`. A fresh agent invented three directions: [05-r7-mixed-set-directions.json](./assets/05-r7-mixed-set-directions.json). Its message was "You can still borrow ¥55000 and 借钱 is right here; beside it, ¥537.20 is due on 9月16日." The agent also read the user's saved taste notes, so the invention was not from the skill text alone.

| | Source | Object |
|---|---|---|
| A `quiet-native` | catalog, conventional | production structure; the loan card becomes full-bleed hairline rows on a faint cool band |
| B `limit-ring` | invented | a 280px ring that is the credit limit: a gold arc still available, a blue arc borrowed, the loan hanging from the blue arc |
| C `printed-slip` | invented | a narrow receipt slip fed from a navy slot, a tear line, a peach corner |
| D `tabbar-ledge` | invented | a ledge grown out of the tab bar carrying the loan; the stage keeps only the credit and 借钱 |

![Round 7 after the blind review and one revision](./assets/05-r7-mixed-set.png)

Before the review: [05-r7-mixed-set-before-review.png](./assets/05-r7-mixed-set-before-review.png).

| Step | Round 6 | Round 7 |
|---|---|---|
| Inventing the directions | `1m 54s` (4) | `4m 14s` (3) |
| Options built in parallel, to a validated page | `13m 38s`, 18 looks | `6m 29s`, 13 looks |
| Blind review | about `1m 30s`, `fix` for 3 | `1m 13s`, `fix` for 3 |
| Revisions in parallel, to a validated page | `5m 44s` | `5m 44s`, 9 looks |
| Build dispatch to final validated page | `21m 45s` | `14m 43s` |

**What the run showed**

- **No large grey surface in any option,** and each invented option carries a second colour in a small area (a blue arc, a navy slot and a peach corner, a blue badge). The reviewer asked for the navy slot's mass to be reduced and for the colour to stay.
- **Borrowing stayed the hero in all four,** which follows the product's goal. The cost is variety: every option keeps the same credit figure and 借钱 circle at production size, so the four differ in where and how the loan is carried, not in the screen's silhouette.
- **No grouping error of the round 6 kind.** The two loan rows stay together and attached to their own object in every option, and the 借钱 button touches nothing but its own group.
- **The reviewer's belonging check produced findings:** the tag colliding with the ring's blue arc, the blue arc having no stated meaning, the ledge reading as navigation chrome.
- **A mistake in this run:** a reference file that the stage was prepared against was edited while the revision workers ran, and `look` refused to render for about two minutes. One worker finished an edit unseen and was resumed to look. Do not edit `references/` or the profile while a run is live.

**User verdict on round 7**

- On colour: "they took the instructions too literal, all of a sudden, they are adding #F6F8FA gradient to almost everything."
- On the conventional option: "it is basically identical to the production one. and adding gradient background, highlighting '借钱须知', slightly increase the size the the repay amount font and turning a card into full bleed rows doesn't meet" the request. "if i were to design a conventional one, i would use a tag or popover to direct user's attention to 本期应还."
- On the invented options: "i like the visual details, the ring, the receipt, etc. but not the dots on the background, they are too fragmented, adding clutter to the ui."

**Where each complaint came from**

- **The tint everywhere was my wording, not the workers' judgement.** In round 6 the user proposed a blue tint near `#F6F8FA` for one grey circle. I wrote it into four places as a rule for all large surfaces: the profile ("Large quiet surfaces take a faint tint or soft gradient"), the worker's look list ("Give every large surface a tint"), the recipe, and the review (which flagged flat grey and named a tint as the fix). The inventing agent then wrote "Tint the page a cool blue-white" into two of three directions. Four sources agreeing on "every" left a worker no room to do otherwise.
- **The dots came from one clause.** The profile's colour note listed "首页背景的点阵纹理" among the things to notice in the reference image, and a direction repeated it ("the home dot-matrix texture"). The production template for this screen draws no dots.
- **The conventional option could not answer the request by construction.** It was rolled from the `visual` archetypes, which are defined as holding structure and varying treatment. A treatment change says nothing about what is due and when.

## Round 8: a conventional option that answers the request, and colour at the scope it was asked for

Changes made from the round 7 verdict, then tried on the same screen and request.

**What changed in the skill**

- **The conventional option is the production screen plus one attention device.** The catalog gains a sixth visual axis, `signal`, with three archetypes: `callout` (a bubble with a pointer), `status-tag`, and `notice-strip`. Each leaves the production structure, components and surfaces unchanged and adds one thing that points at what the request is about. `--conventional` now rolls a `signal` archetype first and falls back to the `safer` restyles only for a second conventional option. A plain catalog roll never takes one (they answer a request; they are not a style), but `--archetype` can name one. The conventional line in the brief now says that a restyle which leaves the message unsaid is not an answer.
- **Colour is back at the scope the user gave it.** The profile, the look list, the recipe and the review no longer say that large surfaces take a tint. They say: secondary colours in a few small places that mean something; the page background stays as production has it, with no added tint, gradient or pattern; a tint is for one surface at most, the direction's own object, and only when it would otherwise read as a grey block. The literal `#F6F8FA` is gone from the profile. The review now flags both failures, the wireframe and the decorated screen.
- **Detail belongs to an object.** The look list says nothing is scattered over the empty page (no dots, grids or texture), and the recipe forbids a move that tints or textures the page. The profile's colour note no longer mentions the dot texture.

**The trial.** Four options, `--conventional 1 --archetype callout` (named because the user had said "a tag or popover"). A fresh agent invented three directions from the recipe, the profile, the screen, the reference image and a digest of the user's stated taste: [05-r8-device-conventional-directions.json](./assets/05-r8-device-conventional-directions.json). Two of the three directions name "the one tinted surface"; none tints the page.

| | Source | Object |
|---|---|---|
| A `callout` | catalog, conventional | the production screen unchanged, plus one peach bubble 「本期应还」 whose pointer rests on the ¥537.20 row |
| B `day-ruler` | invented | the due row becomes a 30-tick month ruler; one navy flag on the 16th carries the date and amount |
| C `sliding-puck` | invented | one blue-white track holding borrowing and the loan side by side (62:38); a raised white puck sits on borrowing and slides on a tap |
| D `hinged-leaves` | invented | a white upright leaf with the credit and 借钱, hinged to a blue-white leaf lying in front that holds the loan |

![Round 8 after the blind review and one revision](./assets/05-r8-device-conventional.png)

Before the review: [05-r8-device-conventional-before-review.png](./assets/05-r8-device-conventional-before-review.png).

| Step | Round 7 | Round 8 |
|---|---|---|
| Inventing the directions | `4m 14s` | `3m 43s` |
| Options built in parallel, to a validated page | `6m 29s`, 13 looks | `7m 30s`, 16 looks |
| Blind review | `1m 13s`, `fix` for 3 | `1m 44s`, `fix` for 3 |
| Revisions in parallel, to a validated page | `5m 44s`, 9 looks | `7m 35s`, 11 looks |
| Build dispatch to final validated page | `14m 43s` | `17m 07s` |

**What the run showed**

- **No page tint, gradient or dots in any option.** The only tinted surfaces are C's track and D's flat leaf, one each, as their directions state. B's navy flag and A's peach bubble are the only other colour beyond gold.
- **The conventional option is the production screen with one addition.** Its worker took 5 looks, mostly on where the bubble sits. The blind reviewer, who is not told which option is conventional, called it "the shippable one" and asked that it gain nothing further.
- **The bubble holds a name, not a value.** The archetype asks for "one short line built from values already on the screen" and also forbids repeating the target word for word; the worker found every value-based line did one or the other and wrote 「本期应还」. The reviewer noted it overlaps the row's 「9月16日应还」. The bubble's copy is the weak point of this option.
- **The review caught what the look loop did not, again:** D's perspective skewing the text and making the due row smaller than the row under it; C's due amount being the smallest text on the screen with 提前还清借款 hidden until a tap; B's flag having lost its tap target. One reviewer suggestion was not passed on: a "today" marker on B's ruler, because the screen's data states no current date.
- **Slower than round 7 by about two and a half minutes,** all of it in C: its revision took 5 looks and over 7 minutes for a two-state object in a 121px-wide well.
- **Still open from round 7:** B keeps the production column and changes one row, so the set's silhouettes differ less than round 5's did. C and D do reshape the credit group, each by boxing it.

**User verdict on round 8**

- A: "most likely to be chosen to use. though weak, but it is a common pattern and most likely to be accepted by users and stakeholders."
- B: "visually acceptable and creative."
- C: "ux doesn't make sense, when tap on 9月16日应还, the user expect it goes to the next page instead of changing side."
- D: "visually creative, but the interaction is counter intuitive the same reason as C."

**Where the interaction complaint came from.** Recipe step 9 told the inventor to "say what a tap changes on this screen where the object has a natural one (it swaps, turns, slides, or opens)". It was written after round 5 to stop workers building the page a tap navigates to. On a screen where every row already leads to another page, the only things left to tap were those rows, so two of three directions hung a slide or a swap on the due row. The rule fixed one failure by asking for another.

**Fix.** Step 9 is now "Leave every tap meaning what it means in production": a row or control that leads to another page still leads there and gets no second job; the screen says its message at rest with nothing required hidden behind a tap; an on-screen change is written only when the task itself is a choice made on this screen, and it goes on the thing being chosen. The invented-direction line in the brief and the interaction paragraph in `SKILL.md` say the same.

## Round 9: the tap rule on a second screen (revision pass incomplete)

The first run since round 5 on a different screen: `个人中心-双offer.html` with the original request, 「优化双offer方案，突出上次选择过的offer」. It tests the round 8 tap rule where one kind of tap is legitimate (choosing an offer) and another must navigate (借钱), and whether the round 8 colour and conventional-option changes hold away from the active-loan screen.

A fresh agent invented three directions in `3m 32s`: [05-r9-dual-offer-taps-directions.json](./assets/05-r9-dual-offer-taps-directions.json). None names a tap, and none tints the page. The conventional option was left to the roll, which gave `callout` again.

| | Source | Object |
|---|---|---|
| A `callout` | catalog, conventional | the production screen unchanged, plus one bubble 「上次选的优惠」 whose pointer touches the 前 30 天 0 利息 card |
| B `tied-hang-tag` | invented | the 84px 借钱 circle beside the amount, with the chosen offer hanging from it as a paper tag on an orange cord; the other offer is the same tag untied, with its own small 借钱 |
| C `wrapped-band` | invented | one card holding ¥60000, bound by a peach paper band that carries the chosen offer and the filled 借钱; the other offer is a loose band below with an outline button |
| D `opened-envelope` | invented | two envelopes: the chosen one open with its card risen out, 1.6 times the height of the closed one, which carries a small blue seal |

![Round 9 before the blind review](./assets/05-r9-dual-offer-taps-before-review.png)

**What the run showed, from the first validated page**

- **No option added a tap.** All four workers reported that both 借钱 buttons keep their production destination and that the direction named no second state. None wired an offer-selection tap either, although that one would have been legitimate: the screen says which offer was chosen at rest, so nothing needed it.
- **Colour held on a second screen.** Every page background is production white; the tinted areas are B's chosen tag, C's band and D's flap lining, one per option; no dots.
- **The conventional option is again the production screen plus one bubble,** built in 3 looks, and again the one the blind reviewer called shippable. Its copy is better than round 8's: 「上次选的优惠」 says something the card does not.
- **The review asked for a fix on B, C and D:** B's gold circle reads as the amount's button and its 「上次选择」 chip sits in a button's slot; C's band has an empty stub and its curled strip reads as a rendering glitch; D's open envelope leaves a void between the offer and its button.

**State of the run.** The build was interrupted once by a usage limit and resumed. The revision pass was then cut off by a second limit: B's revision made no edit, and C's and D's stopped partway. The page still validates, but the partly revised C and D have not been looked at by their workers or reviewed: [05-r9-dual-offer-taps-partial-revision.png](./assets/05-r9-dual-offer-taps-partial-revision.png). Timings for this round are not comparable with earlier rounds.

**User verdict on round 9:** none on the screens. The user chose to leave the revision pass unfinished ("leave them for now") and changed the default set instead; see the next section.

## Default set: two conventional options and one invented (2026-12-02, not yet run)

The user's instruction after round 9: "adjust generation count: 2 conventional and 1 unconventional by default". It follows the round 8 verdict, where the conventional option was "most likely to be chosen to use" and the invented ones were liked as ideas but not as things to ship.

**What changed.**

- `DEFAULT_SOLUTION_COUNT` is 3 (it was 2), and the documented default call is `--output solutions.html:3 --directions <file> --conventional 2` with one invented direction. `--conventional` is still passed explicitly; leaving it out still means experiments only.
- Two conventional options are now two different attention devices. Before this, the catalog's rule that visual archetypes take distinct `visualAxis` values allowed only one `signal` archetype per set, so a second conventional option fell back to a restyle (`surface` or `spacing`), which the round 7 verdict had already rejected as not answering the request. `signal` archetypes are now exempt from that rule.
- `validate` no longer compares two `signal` options by layout signature. Both keep the production layout on purpose, so `visual-peer-overlap` would have blocked every default set.
- The conventional brief tells each worker that a conventional peer adds a different device and to add only its own.

**Not verified.** Tests cover the roll, the brief and the validator (76 pass), but no real run has used this default. The risk to look for in the first one: two devices pointing at the same element (a bubble and a tag on one row) may read as near-duplicates, and with three devices in the catalog a reroll always repeats at least one.

## Concrete Guidance for Future Agents

1. **Do not remove the look loop to save time.** Building blind is the measured cause of the rough, PM-mock-up look. If speed is needed, reduce the number of options or looks, not the looking.
2. **Never store an invented direction** in `references/archetypes.json` or a profile. The recipe is what is kept; its outputs belong to one run.
3. **Do NOT retry:**
   - A random dealer over production habits (rounds 2 and 3): the forms have no reason.
   - A stored list of finished directions as the source of novelty: it is a pattern kit.
   - Text concepts as a first step: the user wants visual novelty.
   - Testing visual surprise on a utility flow such as the cashier.
4. **Open, in order of promise:**
   - The default set (two devices, one invented) has not been run. Check whether the two conventional options read as different answers or as the same screen twice.
   - What the conventional bubble or tag should say. In round 8 the callout named its target (「本期应还」) because a line of on-screen values would have repeated the row.
   - Variety under the product's goal. In rounds 7 and 8 most options kept the same credit figure and 借钱 circle, so they differ mainly in how the loan is carried. A direction may need permission to reshape the main action's group while keeping it the easiest thing to find.
   - Build time. Round 8 took 7.5 minutes to a first page and 17 with the review and one revision. A two-state object in a narrow space is the slowest thing to build and revise.
   - Product numbers in `profile/quality/archetypes.json`, so a direction can say how far to move against this design system.
5. **Keep the blind review.** The user decided this, and round 5 showed it catches misreadings the look loop does not.
6. **Do not edit `references/` or the profile while a run is live.** A stage is prepared against those files, and `look` and `validate` refuse to run once one changes.
7. **A set is mixed by default** (decided by the user after round 6), and the default is three options: two conventional and one invented (decided 2026-12-02). A conventional option is the production screen plus one attention device (round 7 verdict); a restyle does not answer a request, so two conventional options are two different devices.
8. **A tap keeps the meaning it has in production** (round 8 verdict). Do not ask a direction to invent an on-screen tap: on a screen whose rows all navigate, it will be hung on a row that navigates.
9. **Write the user's fix at the scope it was given.** A correction for one element ("tint this grey circle") written into the skill as "every" was applied to everything in round 7. State the limit ("one surface at most"), leave the literal value out, and do not repeat one rule in four files.
10. **The user's recorded taste, from round 1:** type scale and layering can be pushed far; enlarging the brand gold into a field or a large shape did not read as on-brand. The second half is an inference from two rejected options, not a stated rule, and has not been written into the profile.
