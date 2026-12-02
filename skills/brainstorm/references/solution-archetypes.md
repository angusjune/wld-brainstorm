# Brainstorm Solution Archetypes

The machine-readable catalog is `references/archetypes.json`. This document explains how it
works; the JSON is the source of truth, and `workflow.mjs prepare` reads it directly.

The catalog supplies the conventional options, not the experiments. A multi-option solutions stage normally gets directions invented for that run and passed with `--directions` (see `references/direction-invention.md`); `prepare` rolls this catalog for the conventional options of a mixed set (`--conventional <n>`, always production-near: a `signal` archetype first, then the `safer` visual ones, with no reroll exclusion so they never drift bold) and for every option when no directions file is given. An invented direction takes no position on the axes below and is recorded with `source: run`.

## What an archetype is

A UX archetype is a named design direction defined by two axes:

- **`focus`** — what dominates the screen: `single-object`, `choice-set`, `record-list`,
  `form`, `narrative`, `hub`
- **`commitment`** — where the primary action sits: `focal`, `inline`, `pinned`, `deferred`

A visual archetype holds the baseline structure (`focus: "inherit"`, `commitment: "inherit"`) and
differentiates along an orthogonal **`visualAxis`**:

- **`surface`** (`quiet-native`) — collapse enclosures to a continuous surface with hairlines
- **`spacing`** (`premium-spacious`) — disproportionate breathing room around the focal element
- **`typography`** (`data-forward`) — numeric/label scale contrast and tabular alignment
- **`emphasis`** (`tonal-contrast`) — one focal tonal surface band while secondary rows recede
- **`grouping`** (`grouped-rhythm`) — tight internal group spacing paired with generous section breaks
- **`signal`** (`callout`, `status-tag`, `notice-strip`) — the production screen unchanged, plus one
  familiar attention device pointing at what the request is about. Rolled only for the
  conventional options of a mixed set, or when named with `--archetype`

Each archetype also carries `intent` (the hypothesis it tests), `moves` (the structural or visual
edits that produce it), `avoid` (what collapses it into a neighbour), and `requires` (the data
preconditions that make it legal for a given screen).

## The diversity rule

`prepare` assigns one archetype per option and enforces this before any authoring starts:

- **`focus` must differ for every pair** of `ux` archetypes in the set.
- **`commitment` needs at least `min(2, uxCount)` distinct values** across the UX options, so a
  2-UX set differs on both axes while a 3-UX set keeps slack on one option.
- **`visualAxis` must differ for every pair** of `visual` archetypes in the set, so pure visual
  exploration never deals two presets targeting the same visual lever. `signal` archetypes are
  exempt: two of them are two different devices, so the conventional options of a mixed set may
  both be `signal`.

Because a `visual` archetype inherits both UX axes, `validate` also measures each rendered
screen's layout signature — focal type size and band, primary action band, surface count, block
count — and blocks a visual option matching a ux option (`visual-archetype-overlap`) or another
visual option (`visual-peer-overlap`) on every field. Two `signal` options are not compared: both
keep the production layout on purpose. When either option of the pair is a
direction invented for the run, the finding is a `craftWarnings` entry for the design review
and not a block: the signature cannot see a drawn object or a colour.

## Default count and quotas

Solutions default to **3 options** (`solutions.html:3`); pass `--output solutions.html:2` or
`solutions.html:4` when the user explicitly wants fewer or more. The default set is mixed with
invented directions — `--conventional 2` and one invented direction — as
`references/direction-invention.md` describes. When every option is rolled from the catalog:

- `mixed` (default): 1 `visual` option + remaining options `ux` (for 3 options: 2 UX + 1 visual;
  for 2 options: 1 UX + 1 visual).
- `ux`: all options `ux`.
- `visual`: all options `visual` (each with a distinct `visualAxis`).

## Seeded rolling, registers, and re-roll

To prevent every run from converging on the same first entries in catalog order, `workflow.mjs
prepare` ranks eligible pools deterministically using SHA-256 over a seed (`--seed <value>`, or
derived from `<runName>:<stage>` and recorded in `generation-contract.json` so any run reproduces).

- **Baseline exclusion:** In `rework`, `prepare` excludes any UX archetype whose axes match the
  template's `baselineAxes` in `workflow-contracts.json`. An explicit `--archetype` may override
  this and is recorded under `baselineOverrides`.
- **Steering register (`--register`):** `balanced` (default, pure seeded roll), `safer` (prefers
  UX options sharing one axis with the baseline and quieter `surface`/`spacing` visual axes), or
  `bolder` (prefers UX options differing on both axes and higher-contrast `emphasis`/`typography`/
  `grouping` visual axes).
- **Re-roll (`--reroll`):** Re-prepares the stage with a fresh seed while eliminating previously
  shown archetype IDs from the pool (falling back to prioritizing unseen items only after the
  catalog is exhausted).

Pass `--archetype <id>` once per option to choose explicitly; the diversity rule is enforced
either way and a violation fails `prepare` rather than surfacing later.

The assignment is written into the generation contract, rendered into `worker-brief.md`, and
seeded into the caption fragment. Each option is authored by its own worker from its own brief
(`worker-brief.option-N.md`), which carries that option's archetype in full and one line per peer,
so an option stays distinct from directions its worker never sees built. Each caption must declare
the `archetype` id it was assigned; `assemble` and `validate` reject a set whose captions drift
from the assignment.

## Product archetypes

A profile may extend the catalog with `profileDir/quality/archetypes.json` using the same
schema. Entries merge by id and the profile wins on collision, so a fork can retune a shared
archetype or add product-specific ones without editing shared machinery. A profile must not
redeclare `axes` or `visualAxes` — the shared catalog owns both vocabularies.

Numeric bands are deliberately absent from the shared catalog. A type-scale ratio or a spacing
band only means something against a product's design system, so those belong in a profile.

## Caption Format

UX archetype:

```text
方案 A: Amount-first
Hypothesis: fastest path to borrowing
Tradeoff: less explanation upfront
```

Visual archetype:

```text
方案 B: Tonal / focal band
Visual hypothesis: anchor the focal number on one tonal surface while unboxing secondary rows
What changes: elevated focal band, unboxed base rows, tinted secondary labels
```

Every caption carries its assigned `archetype` id alongside the text, and exactly one caption
in a solutions set carries `recommended: true`.
