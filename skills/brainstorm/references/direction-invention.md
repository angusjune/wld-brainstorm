# Inventing directions for a solutions stage

A brainstorm is worth running when it shows forms the user would not have drawn themselves. A catalog of directions cannot do that: whatever is stored has already been thought of. So for a multi-option solutions stage the parent **invents the directions for this screen, in this run**, writes them to a file, and passes it to `prepare --directions`. Nothing invented is ever saved into the skill or the profile.

This is a few minutes of thinking by the parent, inline, with no sub-agent. Do not draft, polish, or deliberate over wording: the workers build by looking and will find the placement. Write the file and move on.

## Before inventing

List what earlier runs of this project already showed, so nothing is repeated or lightly varied:

```bash
node "<skill-dir>/scripts/workflow.mjs" shown --run-dir "<runDir>"
```

Have in view: the primary production screen for the task, the profile's design language, and the profile's visual reference image when it has one.

## The recipe

1. **Write the one-second message.** One sentence: what the user of this screen should get before reading anything. Every direction is a form that says this sentence. Start from what the product wants from this screen, as the profile states it, and fit the request inside that: a request to make one thing clearer is not a request to make it the loudest thing on the screen, and the product's main action must stay at least as easy to find as it is in production.
2. **Give each option a physical object.** A made thing with a boundary, an edge, depth, or a material behaviour — something that stacks, folds, docks, slides, nests, covers, or reveals. Name it. A page of loose rows is not a direction, and neither is a restyled rectangle. Say what the object itself is made of in the profile's colours: which colour marks its edge, bands its header, or draws its track. A large object described only as "one surface step from the page" gets built as a flat grey block, so give that one object a tint.
3. **State the reason without mentioning style.** Finish "this form says the message because …". If the sentence cannot be finished, drop the direction. A form with no reason reads as arbitrary.
4. **Break exactly one habit of the production screen, and go far.** Name the habit and say how far in numbers a builder can check: sizes, ratios, counts, how much of the frame something takes. Push that one thing all the way and leave everything else at production size; a half-measure reads as clutter.
5. **State size, proportion, count, and relationship. Never position.** No coordinates and no "at the top". The builder renders the screen and decides placement by looking.
6. **Make the options look nothing alike at a glance:** a different silhouette, a different object, a different place where the eye lands. Check each against the others and against the `shown` list.
7. **Stay inside the product, and use all of it.** Keep the profile's tone, required content, and laws. Its palette is every colour token it defines, not only the neutrals and the main accent: a set drawn in grey and one accent reads as wireframes. Colour goes on the object, in small areas. Never write a move that tints, grades or textures the page background: the page stays as production has it, and a builder told to tint once tints everything. No costume borrowed from another kind of product, and no new copy beyond a marker of a few characters.
8. **Check what belongs to what.** Every row and action in the moves must live with the thing it acts on. A button reads as acting on whatever it touches, so an object that docks the product's main action onto a different subject makes it read as that subject's button. A secondary action stays in its own subject's group. Values of equal rank take the same size, and only the one broken habit changes scale.
9. **Leave every tap meaning what it means in production.** A row, button or link that leads to another page still leads there, and a direction never gives it a second job: someone who taps a row with a chevron expects the next page, not the object changing shape. The screen says its message at rest, with nothing to tap first and nothing required hidden behind a tap. Write a tap that changes this screen only when the task itself is a choice made on this screen (selecting, switching, expanding), and put it on the thing being chosen. Do not write navigation to another page as a move either: a worker told that a tap "opens" a page will build that page as a sheet and invent its content.

Unconventional is the point of an invented direction; production-readiness is not its bar. The conventional options of a mixed set cover that. Honour anything the user has said about taste earlier in the conversation.

## The file

Write it at the top of the run directory (not inside a stage's folder), one direction per option, in option order:

```json
{
  "message": "<the one-second message>",
  "directions": [
    {
      "id": "<kebab-case, unique, not on the shown list>",
      "name": "<two to four words>",
      "object": "<the object, in one sentence>",
      "reason": "<It says the message because …>",
      "breaks": "<the one production habit it breaks, and how far, in numbers>",
      "moves": ["<two to six concrete instructions to the builder, with a number wherever one applies>"],
      "avoid": "<the half-measure or neighbouring form this must not collapse into>"
    }
  ]
}
```

Then prepare the stage with it. This is the stage's one `prepare` call; do not prepare first and add directions afterwards.

```bash
node "<skill-dir>/scripts/workflow.mjs" prepare --run-dir "<runDir>" --stage "<stage>" --kind solutions \
  --approach <rework|compose> --template "<screen.html>" --output "<file.html>:<count>" \
  --directions "<file.json>" --conventional 2
```

**The mixed set (default): two conventional options and one invented.** `--conventional <n>` takes the first `n` options from the archetype catalog and the rest from the file, so write `count - n` directions: one, for the default three options with `--conventional 2`. The catalog options are the ones the user could ship after small changes: the production screen as it is, plus one familiar attention device that points at what the request is about (`callout`, `status-tag`, or `notice-strip`, the catalog's `signal` archetypes). A restyle alone does not answer a request, so the roll takes `signal` archetypes first, a different device for each conventional option; `--diversity-mode` and `--register` are not accepted beside `--conventional`. `--archetype <id>` names a catalog option outright, one per conventional option — use it when the user has said which device they would reach for — and `--seed` fixes the roll. Use `2` for three options and `1` for two; with four, add an invented direction unless the user asks for more usable options. Leave `--conventional` out only when the user asks for experiments alone. and then no catalog flag may be given.

`prepare` checks the file's shape, that there is one direction per invented option, that each `breaks` states a number, and that no id is on the `shown` list or belongs to a catalog archetype. Each option's brief then carries the message, its own direction in full, and one line per peer.

To show a fresh set, invent new directions and prepare again with `--reroll --directions <new file>` (and the same `--conventional` count). The conventional options are rolled again among the same three devices, so a fresh set repeats at least one an earlier set used. An id already on the `shown` list, from this run or any earlier one, is refused.

## When to roll the catalog instead

Omit `--directions` and let `prepare` roll every option from the archetype catalog when the user asks for conventional or production-near options only, asks for different task structures rather than different forms (`--diversity-mode ux`), or names an archetype.
