'use strict';

/**
 * Worker briefs: the complete mechanical contract an authoring worker reads.
 *
 * A stage has one stage brief covering every option. A multi-option solutions
 * stage also gets one brief per option, so each option can be authored by its
 * own worker in parallel, seeing only its own files and its own render.
 */

const path = require('path');
const {
  archetypeBriefLines,
  archetypeOptionBriefLines,
  DEFAULT_SOLUTION_COUNT,
} = require('./archetypes.cjs');
const { optionClass, optionStyleNames } = require('./option-styles.cjs');

const MIN_LOOKS = 3;
const MAX_LOOKS = 5;
const VISUAL_REFERENCE_SUFFIX = 'design-system/visual-reference.png';

function optionLetter(option) {
  return String.fromCharCode(64 + option);
}

function craftFloorLines() {
  return [
    '',
    '## Craft floor (apply during authoring; do not narrate this list)',
    '',
    '- **Hierarchy & numerals**: One unmistakable focal element per screen with clear size/weight separation (>= 1.25x focal-to-body ratio). Align numbers and units cleanly and use `font-variant-numeric: tabular-nums` on monetary, rate, or tabular values.',
    '- **Grouping & rhythm**: Tight spacing inside related clusters, generous breaks between distinct groups, and more space above a heading than below it. Never use the exact same vertical gap between every block; prefer whitespace or hairline dividers over boxing every group.',
    '- **Contrast & surfaces**: Keep body text >= 4.5:1 and large display text >= 3:1 against its actual rendered background. On tinted or colored surfaces, tint secondary text from that surface\'s hue or foreground — never flat muted gray.',
    '- **Craft without bloat**: Express visual polish through form, proportion, and tasteful micro-details — token-composed gradients (`color-mix()`), subtle neutral elevation shadows (`rgba(0,0,0,a)`), crisp hairline dividers, and domain-native touches (e.g., ticket notches, perforated seams, drawn SVG checkmarks/seals) — while staying strictly on-brand and sparse. Never add invented descriptions, extra comparison tables, or redundant status tags to make a direction look richer.',
    '- **Refuse AI defaults**: No nested cards (card inside card), no eyebrow/kicker label stacked above every section heading, no colored vertical side-stripe bar on rounded boxes, no gradient text or zero-offset glowing halos, no decorative pulsing dots, no fake sparklines/progress rings standing in for real data, and no emoji/Unicode pictographs replacing the profile\'s icon set.',
    '- **Touch & states**: Keep primary mobile tap targets >= 44px in both height and width, keep copy concise and realistic without overflow, and style interactive/disabled/empty states coherently.',
  ];
}

function isMultiOption(context) {
  return context.outputs.length === 1 && optionStyleNames(context.outputs[0]).length > 0;
}

function canLook(context) {
  return context.outputs.length === 1 && Boolean(context.look);
}

function headerLines(context, option) {
  const templateLabel = context.template || 'none — compose a profile-grounded new page';
  const count = context.outputs[0]?.screenCount ?? DEFAULT_SOLUTION_COUNT;
  const title = option ? `# Isolated Brainstorm stage — option ${option} of ${count}` : '# Isolated Brainstorm stage';
  const lines = [
    title, '',
    `Stage: \`${context.paths.stage}\` · kind: \`${context.kind}\` · template: \`${templateLabel}\``, '',
    'Treat this file as the complete mechanical contract for this worker. Use the task in the dispatch prompt for design intent.', '',
  ];
  if (option) {
    lines.push(
      `You author option ${option} only. Other workers are building the other options at the same time: never read or edit their files, and never run a command for another option.`, '',
    );
  }
  return lines;
}

function sourceLines(context) {
  const lines = [];
  if (context.primary) {
    lines.push(
      context.primaryRole === 'content-authority'
        ? 'Primary production source — its task facts, actions, required content, and legal meaning are authoritative:'
        : 'Closest production analogue — use it as the strongest design reference, not as task content authority:',
      '',
      `- \`${context.primary.absolute}\``,
      '',
    );
  }
  lines.push('Authoritative product and design-system sources:', '');
  for (const entry of context.authorities) lines.push(`- \`${entry.absolute}\``);
  lines.push(
    '',
    'Read-only app screen corpus — use it freely as a library of proven composition, hierarchy, spacing, interaction, and component patterns:',
    '',
  );
  for (const entry of context.references) lines.push(`- \`${entry.absolute}\``);
  lines.push(
    '',
    'Reference screens are precedent, not mandatory ingredients. Borrow, combine, or adapt whichever patterns improve this task. Their business values, legal copy, assets, and actions become requirements only when the user intent or an authoritative source independently requires them.',
  );
  return lines;
}

function archetypeLines(context, option) {
  if (!context.archetypeAssignment) return [];
  return option
    ? archetypeOptionBriefLines(context.archetypeAssignment, option - 1)
    : archetypeBriefLines(context.archetypeAssignment);
}

/** A catalog option beside invented ones: the set's production-near option. */
function isConventionalOption(context, option) {
  const assignment = context.archetypeAssignment;
  return Boolean(option && assignment && assignment.message && !assignment.archetypes[option - 1].direction);
}

function antiConvergenceLines(context, option) {
  if (context.kind !== 'solutions' || !(context.approach === 'compose' || context.brandMode === 'explore')) return [];
  // The conventional option is meant to sit near the production default.
  if (isConventionalOption(context, option)) return [];
  return [
    '',
    'Anti-convergence (rut exclusion): before writing markup, identify the category\'s generic default template (e.g., uniform card stack with an icon+heading+text grid or generic hero metric box) and ensure no option settles into that rut.',
  ];
}

function editableLines(context, option) {
  const { fragmentDir } = context.paths;
  const file = (name) => `- \`${path.join(fragmentDir, name)}\``;
  if (option) {
    const output = context.outputs[0];
    return [
      '', 'Edit exactly these prepared files:', '',
      file(output.fragments.screens[option - 1]),
      file(optionStyleNames(output)[option - 1]),
      '',
      'Read-only for you — the parent owns them:', '',
      file(output.fragments.baseStyles),
      file(output.fragments.styles),
      file(output.fragments.captions),
    ];
  }
  const lines = ['', 'Edit exactly these prepared files:', ''];
  for (const output of context.outputs) {
    for (const name of output.fragments.screens) lines.push(file(name));
    lines.push(file(output.fragments.captions));
    lines.push(file(output.fragments.styles));
    for (const name of optionStyleNames(output)) lines.push(file(name));
  }
  return lines;
}

function scopeRule(context, option) {
  if (option) {
    return `Put all of your CSS in your own option style file, and scope every rule under \`.${optionClass(option)}\` (the class on your page root; keep it there): start every selector with it, and put \`${optionClass(option)}\` in the name of any \`@keyframes\` or \`@property\` you declare. Your file is joined with the other options' files, so anything unscoped or unclosed would reach them. The shared style file applies to every option and is not yours to change.`;
  }
  if (isMultiOption(context)) {
    return `Put each option's CSS in its own \`.option-N.css\` file, every rule scoped under that option's \`.${optionClass('N')}\` root class (keep the class on each page root): start every selector with it, and put \`${optionClass('N')}\` in the name of any \`@keyframes\` or \`@property\`. The shared \`.styles.css\` applies to every option.`;
  }
  return null;
}

function approachLines(context, option) {
  const lines = [];
  const count = context.outputs[0]?.screenCount ?? DEFAULT_SOLUTION_COUNT;
  const scope = scopeRule(context, option);
  if (context.approach === 'rework') {
    const { brandMode, brandIdentitySelectors, diversitySelectors } = context;
    lines.push('',
      option
        ? 'Your screen file is an editable copy of production markup; the prepared `.base.css` is read-only. Reorder, regroup, merge, or introduce components when that serves your direction.'
        : `The ${count} screen files are editable copies of production markup; the prepared \`.base.css\` is read-only. Reorder, regroup, merge, or introduce components when that creates a meaningfully different decision model. Use additive CSS scoped under each prepared \`.${optionClass('N')}\` root.`,
      ...(scope ? [scope] : []),
      `Brand mode: \`${brandMode}\`.`,
      `Brand identity anchors: ${brandIdentitySelectors.length ? brandIdentitySelectors.join(', ') : 'none declared'}. Keep each anchor present, including required assets and content, while freely changing its layout, typography, spacing, shape, modifier classes, and scoped styling.`,
      `Composition landmarks: ${diversitySelectors.length ? diversitySelectors.join(', ') : 'none declared'}. Their DOM order is diagnostic only. Judge variety by the rendered composition and decision model; regroup or replace these containers as useful.`,
      brandMode === 'explore'
        ? 'Explore the requested brand direction while preserving identity anchors, required assets/content, real values, required actions, and legal copy. New colors are allowed; visual screenshot review decides brand coherence and contrast.'
        : 'Stay inside the profile\'s palette — every colour token the profile defines, not only the few this screen already uses — and preserve identity anchors, real values, required actions, assets, and legal copy. Use profile CSS variables for colors; every var() reference must resolve or include a fallback. Follow the profile to distinguish product requirements from adaptable production styling.',
    );
  } else if (scope) {
    lines.push('', scope);
  }
  return lines;
}

function requirementLines(context) {
  const { requiredText, requiredAssets, authorities } = context;
  const lines = ['', `Every screen must retain: ${requiredText.length ? requiredText.map((value) => JSON.stringify(value)).join(', ') : 'no additional required text'}.`];
  if (requiredAssets.length) lines.push(`Every screen must retain these assets: ${requiredAssets.join(', ')}.`);
  if (authorities.some((entry) => entry.file.endsWith('design-system/tokens.css'))
    && authorities.some((entry) => entry.file.endsWith('design-system/components.css'))) {
    lines.push(
      '',
      'Treat the supplied tokens.css and components.css as authoritative sources for existing design values and patterns. Read PROFILE.md for their intent and permitted adaptations. Reuse this vocabulary while composing a coherent screen; scoped styling may adapt production defaults to the selected direction.',
    );
  }
  return lines;
}

function lookCommand(context, option) {
  const manyScreens = context.outputs[0].screenCount > 1;
  const optionArg = option ? ` --option ${option}` : (manyScreens ? ' --option <N>' : '');
  return `node "${context.look.script}" look --run-dir "${context.paths.runDir}" --stage "${context.paths.stage}"${optionArg}`;
}

function lookLines(context, option) {
  const reference = context.references.find((entry) => entry.file.endsWith(VISUAL_REFERENCE_SUFFIX));
  const subject = option || context.outputs[0].screenCount === 1 ? 'your screen' : 'one screen';
  const lines = [
    '',
    '## Work by looking',
    '',
    'You can see your work, and you must. A screen built from CSS arithmetic alone reads as a rough mock-up: placement, visual weight, and finish only show in the render.',
    '',
    `Render ${subject} alone and capture it at 2x:`,
    '',
    '```bash',
    lookCommand(context, option),
    '```',
    '',
    'It prints `blocking` and `warnings` findings for that screen and a `screenshot` path. Open the PNG with your image-reading tool and study it. This is the only command you run.',
    '',
    '1. Build the direction, then take your first look. Before editing again, list for yourself what a senior designer of this product would mark up, most damaging first.',
    `2. Fix the top problems and look again. Take at least ${MIN_LOOKS} looks and at most ${MAX_LOOKS}.`,
    '3. Never finish on an edit you have not looked at, and clear every `blocking` finding before finishing.',
    '4. To check another state (a toggled choice, an opened sheet), set that state in the markup, look, then restore the default state and look once more.',
    '5. If `look` reports `unavailable`, stop looking, finish the edit carefully, and say in your reply that the result was not seen.',
    '',
    'Judge from the picture, not from the CSS:',
    '',
    '- **Composition**: where the visual mass sits in the frame, how the focal element relates to the action, and whether empty space is doing a job or is left over. Placement should look decided.',
    '- **The object itself**: each surface and control should read as one well-made thing — proportion, radius, edge, shadow softness, inner padding, and how parts meet.',
    '- **Typography**: sizes and weights, numerals and their units on one baseline, optical alignment of text with its container\'s edges, and small markers finished as details rather than stray labels.',
    '- **Rhythm**: related things tight, unrelated things clearly apart, and no spacing that looks accidental.',
    '- **Belonging**: every element sits inside a visible group, and a row left between two groups belongs to neither. A secondary action lives with the thing it acts on. A button reads as acting on whatever it touches or sits nearest, so keep each action with its own subject and away from another\'s. A label stays beside its value. Values of equal rank take the same size; a size jump needs a reason.',
    '- **Colour**: a screen in only neutrals and the one accent reads as a wireframe, and a screen tinted all over reads as decorated. Spend the profile\'s secondary colours in a few small places where they mean something — a tag, a key figure, an icon, a track. Leave the page background exactly as production has it: add no tint, gradient or pattern to it. A tint or soft gradient is for one surface at most, your direction\'s own object, and only when that object is large enough to read as a grey block without it.',
    '- **Visual material**: a designer draws where a mock-up only types. Add detail that carries no words — a fine edge, a quiet tonal step, a drawn mark, an icon from the profile\'s assets — and earn each one. Detail belongs to an object: its edge, its join, its mark. Nothing is scattered over the empty page — no dots, grids or texture behind the content.',
  ];
  if (reference) {
    lines.push(`- **Craft bar**: \`${reference.absolute}\` shows production screens. Your screen should sit beside them and look like the same team made it, on a good day. Notice how little of each screen is coloured beyond the accent, and where; match that amount, not more.`);
  }
  return lines;
}

function captionSubtitleFormat(entry) {
  return entry.mode === 'visual'
    ? 'Visual hypothesis: <one clause> · What changes: <one clause>'
    : 'Hypothesis: <one clause> · Tradeoff: <one clause>';
}

function completionLines(context, option) {
  const looking = canLook(context);
  const working = looking
    ? 'Write no progress narration. Run no command other than `look`; the parent owns assembly, final validation, repair, and usage reporting.'
    : 'Make one coherent edit pass. Write no progress narration and run no commands; the parent owns assembly, QA, browser validation, repair, and usage reporting.';
  const boundary = 'stop without reading the parent skill, other stages, assembled output, or undeclared files outside the listed app screen corpus.';
  if (option) {
    const entry = context.archetypeAssignment.archetypes[option - 1];
    return [
      '', working, '',
      `Completion criterion: both editable files are complete and your last look shows no \`blocking\` finding; ${boundary}`, '',
      'End your reply with exactly these two lines so the parent can caption your option (plain text, no angle brackets):', '',
      '```text',
      `CAPTION_TITLE: 方案 ${optionLetter(option)}: <direction name>`,
      `CAPTION_SUBTITLE: ${captionSubtitleFormat(entry)}`,
      '```', '',
    ];
  }
  return [
    '', working, '',
    `Completion criterion: every editable file is complete${context.kind === 'solutions' ? ' and exactly one caption has `"recommended": true`' : ''}; ${boundary}`, '',
  ];
}

function briefLines(context, option) {
  return [
    ...headerLines(context, option),
    ...sourceLines(context),
    ...archetypeLines(context, option),
    ...antiConvergenceLines(context, option),
    ...craftFloorLines(),
    ...editableLines(context, option),
    ...approachLines(context, option),
    ...requirementLines(context),
    ...(canLook(context) ? lookLines(context, option) : []),
    ...completionLines(context, option),
  ];
}

/** The brief covering every option of a stage. */
function stageBrief(context) {
  return briefLines(context, null).join('\n');
}

/** The brief for the worker that authors one option (1-based) alone. */
function optionBrief(context, option) {
  if (!isMultiOption(context) || !context.archetypeAssignment) {
    throw new Error('option briefs require a multi-option solutions stage');
  }
  return briefLines(context, option).join('\n');
}

module.exports = { optionBrief, stageBrief };
