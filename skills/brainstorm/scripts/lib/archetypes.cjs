'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const SCHEMA_VERSION = 1;
const DIVERSITY_MODES = ['ux', 'visual', 'mixed'];
const REGISTERS = ['balanced', 'safer', 'bolder'];
const DEFAULT_SOLUTION_COUNT = 3;

const SAFER_VISUAL_AXES = new Set(['surface', 'spacing']);
const BOLDER_VISUAL_AXES = new Set(['emphasis', 'typography', 'grouping']);
// Axes whose archetypes are attention devices added to the production screen,
// not treatments of one visual lever. A roll takes one only when asked for by
// `preferVisualAxes` or `--archetype`: a device answers a request, it is not a
// style to explore. A set may hold several, since each is a different device.
const DEVICE_VISUAL_AXES = new Set(['signal']);

/** True for a catalog archetype that keeps production and adds one attention device. */
function isAttentionDevice(entry) {
  return Boolean(entry) && entry.mode === 'visual' && DEVICE_VISUAL_AXES.has(entry.visualAxis);
}

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function readCatalogFile(file, label) {
  let payload;
  try {
    payload = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${label} is not readable JSON: ${error.message}`);
  }
  if (payload.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`${label} must use schemaVersion ${SCHEMA_VERSION}`);
  }
  if (!Array.isArray(payload.archetypes)) {
    throw new Error(`${label} must declare an archetypes array`);
  }
  return payload;
}

function assertArchetype(entry, axes, visualAxes, label, { requireVisualAxis = false } = {}) {
  const where = `${label} archetype ${entry && entry.id ? entry.id : '(missing id)'}`;
  if (!entry || typeof entry.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.id)) {
    throw new Error(`${where} must declare a kebab-case id`);
  }
  if (typeof entry.name !== 'string' || !entry.name.trim()) throw new Error(`${where} must declare a name`);
  if (!['ux', 'visual'].includes(entry.mode)) throw new Error(`${where} mode must be ux or visual`);
  if (!entry.axes || typeof entry.axes !== 'object') throw new Error(`${where} must declare axes`);
  for (const axis of Object.keys(axes)) {
    const value = entry.axes[axis];
    if (typeof value !== 'string') throw new Error(`${where} must declare axis ${axis}`);
    if (value === 'inherit') {
      if (entry.mode !== 'visual') throw new Error(`${where} may only inherit ${axis} in visual mode`);
      continue;
    }
    if (!axes[axis].includes(value)) {
      throw new Error(`${where} axis ${axis} value ${value} is not in the declared vocabulary`);
    }
  }
  if (entry.visualAxis !== undefined) {
    if (entry.mode !== 'visual') {
      throw new Error(`${where} may only declare visualAxis in visual mode`);
    }
    if (typeof entry.visualAxis !== 'string' || (visualAxes.length > 0 && !visualAxes.includes(entry.visualAxis))) {
      throw new Error(`${where} visualAxis ${entry.visualAxis} is not in the declared vocabulary`);
    }
  } else if (requireVisualAxis && entry.mode === 'visual' && visualAxes.length > 0) {
    throw new Error(`${where} must declare visualAxis`);
  }
  if (typeof entry.intent !== 'string' || !entry.intent.trim()) throw new Error(`${where} must declare an intent`);
  if (!Array.isArray(entry.moves) || entry.moves.length === 0) throw new Error(`${where} must declare at least one move`);
}

/**
 * Loads the shared catalog and merges an optional profile extension over it.
 * Profile entries win on id collision so a fork can retune a shared archetype
 * without editing shared machinery.
 */
function loadArchetypes({ skillDir, profileDir }) {
  const sharedFile = path.join(skillDir, 'references', 'archetypes.json');
  if (!fs.existsSync(sharedFile)) throw new Error(`shared archetype catalog is missing: ${sharedFile}`);
  const shared = readCatalogFile(sharedFile, 'shared archetype catalog');
  const axes = shared.axes;
  if (!axes || typeof axes !== 'object') throw new Error('shared archetype catalog must declare axes');
  const visualAxes = Array.isArray(shared.visualAxes) ? shared.visualAxes : [];

  const merged = new Map();
  const sources = [sharedFile];
  for (const entry of shared.archetypes) {
    assertArchetype(entry, axes, visualAxes, 'shared archetype catalog', { requireVisualAxis: true });
    merged.set(entry.id, { ...entry, source: 'shared' });
  }

  const profileFile = profileDir ? path.join(profileDir, 'quality', 'archetypes.json') : null;
  if (profileFile && fs.existsSync(profileFile)) {
    const profile = readCatalogFile(profileFile, 'profile archetype catalog');
    if (profile.axes) {
      throw new Error('profile archetype catalog must not redeclare axes; the shared catalog owns the vocabulary');
    }
    if (profile.visualAxes) {
      throw new Error('profile archetype catalog must not redeclare visualAxes; the shared catalog owns the vocabulary');
    }
    for (const entry of profile.archetypes) {
      assertArchetype(entry, axes, visualAxes, 'profile archetype catalog');
      merged.set(entry.id, { ...entry, source: 'profile' });
    }
    sources.push(profileFile);
  }

  return {
    axes,
    visualAxes,
    rules: shared.rules || {},
    archetypes: [...merged.values()],
    sources,
  };
}

function byId(catalog, id) {
  const found = catalog.archetypes.find((entry) => entry.id === id);
  if (!found) throw new Error(`unknown archetype: ${id}`);
  return found;
}

/**
 * Diversity rule:
 * - `focus` must differ for every pair of ux archetypes.
 * - `commitment` needs at least min(2, ux.length) distinct values across ux archetypes.
 * - When multiple visual archetypes appear, each declaring a `visualAxis` must take
 *   a distinct visualAxis so visual exploration spans orthogonal visual levers.
 *   Attention devices are exempt: two of them differ by device, not by lever.
 */
function validateArchetypeSet(set) {
  const findings = [];
  const ids = set.map((entry) => entry.id);
  if (new Set(ids).size !== ids.length) {
    findings.push({ code: 'archetype-repeated', message: `an archetype is assigned more than once: ${ids.join(', ')}` });
  }
  const ux = set.filter((entry) => entry.mode === 'ux');
  if (ux.length > 1) {
    const focus = ux.map((entry) => entry.axes.focus);
    if (new Set(focus).size !== focus.length) {
      findings.push({
        code: 'archetype-focus-collision',
        message: `ux archetypes must each take a distinct focus; found ${focus.join(', ')}`,
      });
    }
    const commitment = ux.map((entry) => entry.axes.commitment);
    const required = Math.min(2, ux.length);
    if (new Set(commitment).size < required) {
      findings.push({
        code: 'archetype-commitment-collision',
        message: `ux archetypes need at least ${required} distinct commitment values; found ${[...new Set(commitment)].join(', ')}`,
      });
    }
  }
  const visual = set.filter((entry) => entry.mode === 'visual');
  if (visual.length > 1) {
    const visualAxes = visual.filter((entry) => !isAttentionDevice(entry)).map((entry) => entry.visualAxis).filter(Boolean);
    if (new Set(visualAxes).size !== visualAxes.length) {
      findings.push({
        code: 'archetype-visual-axis-collision',
        message: `visual archetypes must each take a distinct visualAxis; found ${visualAxes.join(', ')}`,
      });
    }
  }
  return { status: findings.length === 0 ? 'passed' : 'blocked', findings };
}

/**
 * True when an archetype describes the screen the rework already starts from.
 * Assigning it spends an option slot on a direction the user can already see,
 * so default assignment skips it. Visual archetypes inherit their axes and can
 * never match a concrete baseline.
 */
function matchesBaseline(entry, baselineAxes) {
  if (!baselineAxes || entry.mode !== 'ux') return false;
  const axes = Object.keys(baselineAxes);
  if (axes.length === 0) return false;
  return axes.every((axis) => entry.axes[axis] === baselineAxes[axis]);
}

function baselineDistance(entry, baselineAxes) {
  if (!baselineAxes || entry.mode !== 'ux') return null;
  const axes = Object.keys(baselineAxes);
  if (axes.length === 0) return null;
  return axes.filter((axis) => entry.axes[axis] !== baselineAxes[axis]).length;
}

function modeQuota(diversityMode, count) {
  if (diversityMode === 'ux') return { ux: count, visual: 0 };
  if (diversityMode === 'visual') return { ux: 0, visual: count };
  const visual = count >= 2 ? 1 : 0;
  return { ux: count - visual, visual };
}

function rankBySeed(pool, seed) {
  if (!seed) return [...pool];
  return [...pool]
    .map((item) => ({ item, score: sha256Hex(`${seed}:${item.id}`) }))
    .sort((left, right) => {
      if (left.score !== right.score) return right.score.localeCompare(left.score);
      return left.item.id.localeCompare(right.item.id);
    })
    .map(({ item }) => item);
}

function orderByRegister(pool, { mode, register = 'balanced', baselineAxes = null }) {
  if (register === 'balanced') return pool;
  if (mode === 'ux' && baselineAxes) {
    const preferred = [];
    const rest = [];
    for (const entry of pool) {
      const dist = baselineDistance(entry, baselineAxes);
      const isPreferred = register === 'safer' ? dist === 1 : dist >= 2;
      (isPreferred ? preferred : rest).push(entry);
    }
    return [...preferred, ...rest];
  }
  if (mode === 'visual') {
    const targetSet = register === 'safer' ? SAFER_VISUAL_AXES : BOLDER_VISUAL_AXES;
    const preferred = [];
    const rest = [];
    for (const entry of pool) {
      (targetSet.has(entry.visualAxis) ? preferred : rest).push(entry);
    }
    return [...preferred, ...rest];
  }
  return pool;
}

/** Moves the entries on the named visual axes to the front, keeping order otherwise. */
function preferAxes(pool, visualAxes) {
  if (visualAxes.length === 0) return pool;
  const wanted = new Set(visualAxes);
  return [
    ...pool.filter((entry) => wanted.has(entry.visualAxis)),
    ...pool.filter((entry) => !wanted.has(entry.visualAxis)),
  ];
}

function firstValidCombination(pool, size) {
  const chosen = [];
  const walk = (start) => {
    if (chosen.length === size) return validateArchetypeSet(chosen).status === 'passed';
    for (let index = start; index < pool.length; index += 1) {
      chosen.push(pool[index]);
      if (validateArchetypeSet(chosen).status === 'passed' && walk(index + 1)) return true;
      chosen.pop();
    }
    return false;
  };
  return walk(0) ? [...chosen] : null;
}

function selectFromPool(pool, size, { excludeSet }) {
  if (size === 0) return { picks: [], excludedApplied: [], poolExhausted: false };
  const fresh = pool.filter((entry) => !excludeSet.has(entry.id));
  const pickedFresh = firstValidCombination(fresh, size);
  if (pickedFresh) {
    const excludedApplied = pool
      .filter((entry) => excludeSet.has(entry.id))
      .map((entry) => entry.id);
    return { picks: pickedFresh, excludedApplied, poolExhausted: false };
  }
  // Pool too small after exclusions: prioritize fresh items ahead of previously seen items.
  const stale = pool.filter((entry) => excludeSet.has(entry.id));
  const prioritized = [...fresh, ...stale];
  const fallback = firstValidCombination(prioritized, size);
  if (!fallback) return { picks: null, excludedApplied: [], poolExhausted: true };
  return {
    picks: fallback,
    excludedApplied: stale
      .filter((entry) => !fallback.some((picked) => picked.id === entry.id))
      .map((entry) => entry.id),
    poolExhausted: true,
  };
}

/**
 * Resolves the archetype set for a stage. An explicit `requested` list is
 * honoured and validated; otherwise a seeded deterministic roll (or catalog
 * order when `seed` is null/omitted) picks a legal combination after excluding
 * baseline matches and previously shown `excludeIds`.
 */
function assignArchetypes({
  catalog,
  count = DEFAULT_SOLUTION_COUNT,
  diversityMode = 'mixed',
  requested = [],
  baselineAxes = null,
  seed = null,
  register = 'balanced',
  excludeIds = [],
  preferVisualAxes = [],
}) {
  if (!DIVERSITY_MODES.includes(diversityMode)) {
    throw new Error(`--diversity-mode must be one of ${DIVERSITY_MODES.join(', ')}`);
  }
  if (!REGISTERS.includes(register)) {
    throw new Error(`--register must be one of ${REGISTERS.join(', ')}`);
  }
  if (!Number.isInteger(count) || count < 1) throw new Error('archetype assignment requires a positive screen count');

  if (requested.length > 0) {
    if (requested.length !== count) {
      throw new Error(`expected ${count} --archetype values to match the screen count; received ${requested.length}`);
    }
    const set = requested.map((id) => byId(catalog, id));
    const report = validateArchetypeSet(set);
    if (report.status !== 'passed') {
      throw new Error(`archetype set is invalid: ${report.findings.map((finding) => finding.message).join('; ')}`);
    }
    return {
      archetypes: set,
      diversityMode,
      register,
      seed: seed || null,
      assignment: 'explicit',
      baselineAxes,
      baselineOverrides: set.filter((entry) => matchesBaseline(entry, baselineAxes)).map((entry) => entry.id),
    };
  }

  const quota = modeQuota(diversityMode, count);
  const excluded = catalog.archetypes.filter((entry) => matchesBaseline(entry, baselineAxes));
  const baseUxPool = catalog.archetypes
    .filter((entry) => entry.mode === 'ux')
    .filter((entry) => !matchesBaseline(entry, baselineAxes));
  const baseVisualPool = catalog.archetypes
    .filter((entry) => entry.mode === 'visual')
    .filter((entry) => !DEVICE_VISUAL_AXES.has(entry.visualAxis) || preferVisualAxes.includes(entry.visualAxis));

  if (baseUxPool.length < quota.ux) {
    throw new Error(`catalog has ${baseUxPool.length} ux archetypes after excluding the baseline; ${quota.ux} needed`);
  }
  if (baseVisualPool.length < quota.visual) {
    throw new Error(`catalog has ${baseVisualPool.length} visual archetypes; ${quota.visual} needed`);
  }

  const uxPool = orderByRegister(rankBySeed(baseUxPool, seed ? `${seed}:ux` : null), {
    mode: 'ux',
    register,
    baselineAxes,
  });
  const visualPool = preferAxes(orderByRegister(rankBySeed(baseVisualPool, seed ? `${seed}:visual` : null), {
    mode: 'visual',
    register,
    baselineAxes,
  }), preferVisualAxes);

  const excludeSet = new Set(Array.isArray(excludeIds) ? excludeIds.filter(Boolean) : []);
  const uxSelection = selectFromPool(uxPool, quota.ux, { excludeSet });
  if (!uxSelection.picks) {
    throw new Error(`no ${quota.ux} ux archetypes in the catalog satisfy the diversity rule`);
  }
  const visualSelection = selectFromPool(visualPool, quota.visual, { excludeSet });
  if (!visualSelection.picks) {
    throw new Error(`no ${quota.visual} visual archetypes in the catalog satisfy the diversity rule`);
  }

  const set = [...uxSelection.picks, ...visualSelection.picks];
  const report = validateArchetypeSet(set);
  if (report.status !== 'passed') {
    throw new Error(`default archetype assignment is invalid: ${report.findings.map((finding) => finding.message).join('; ')}`);
  }

  return {
    archetypes: set,
    diversityMode,
    register,
    seed: seed || null,
    assignment: seed ? 'seeded' : 'default',
    baselineAxes,
    baselineExcluded: excluded.map((entry) => entry.id),
    rerollExcluded: [...uxSelection.excludedApplied, ...visualSelection.excludedApplied],
    poolExhausted: uxSelection.poolExhausted || visualSelection.poolExhausted,
  };
}

function isInvented(entry) {
  return Boolean(entry.direction);
}

function rollMeta(assignment) {
  return [
    ...(assignment.register && assignment.register !== 'balanced' ? [`register: \`${assignment.register}\``] : []),
    ...(assignment.seed ? [`seed: \`${assignment.seed}\``] : []),
  ];
}

/**
 * The heading label for a brief's direction section. In a set with invented
 * directions it describes `entry` (one option's brief) or the whole set, so a
 * catalog roll's register is never printed over an invented direction.
 */
function archetypeMetaLabel(assignment, entry = null) {
  if (!assignment.message) return [`diversity mode: \`${assignment.diversityMode}\``, ...rollMeta(assignment)].join(' · ');
  const conventional = assignment.conventionalCount || 0;
  if (entry ? isInvented(entry) : conventional === 0) return 'invented for this run';
  return entry
    ? ['conventional option, from the catalog', ...rollMeta(assignment)].join(' · ')
    : [`mixed set: ${conventional} conventional from the catalog`, ...rollMeta(assignment), 'the rest invented for this run'].join(' · ');
}

function directionEntryLines(entry, index) {
  return [
    `### Option ${index + 1} — ${entry.name} (\`${entry.id}\`)`,
    '',
    `- The object: ${entry.direction.object}`,
    `- Why this form: ${entry.direction.reason}`,
    `- The habit it breaks, and how far: ${entry.direction.breaks}`,
    '- Moves:',
    ...entry.moves.map((move) => `  - ${move}`),
    ...(entry.avoid ? [`- Avoid: ${entry.avoid}`] : []),
    '',
  ];
}

function archetypeEntryLines(entry, index) {
  if (entry.direction) return directionEntryLines(entry, index);
  const axisLine = entry.visualAxis
    ? `- focus: \`${entry.axes.focus}\` · commitment: \`${entry.axes.commitment}\` · visualAxis: \`${entry.visualAxis}\``
    : `- focus: \`${entry.axes.focus}\` · commitment: \`${entry.axes.commitment}\``;
  return [
    `### Option ${index + 1} — ${entry.name} (\`${entry.id}\`)`,
    '',
    `- Mode: \`${entry.mode}\``,
    axisLine,
    `- Intent: ${entry.intent}`,
    '- Moves:',
    ...entry.moves.map((move) => `  - ${move}`),
    ...(entry.avoid ? [`- Avoid: ${entry.avoid}`] : []),
    '',
  ];
}

const PROFILE_PRECEDENCE_LINE = 'A profile principle that says it may be broken with a strong reason may be broken to serve an archetype; name that reason in the option\'s caption. A profile law stating no such allowance, and any contract-enforced identity anchor, outranks an archetype\'s `avoid`. An identity anchor is satisfied by keeping the class present at its source count — its colour, size and shape are yours to change.';
const INVENTED_DIRECTION_LINE = 'These directions were invented for this screen and this run. Build the object a direction names, at the numbers it states: a half-measure reads as clutter, so push its one break all the way and leave everything else at production size. A direction states size, proportion, count, and relationship, never position; decide placement by looking at the render. The object may restructure the screen; required content, actions, and identity anchors stay. Build this one screen. Every row and control keeps the tap it has in production: one that leads to another page still leads there, so give it no effect on this screen and build no sheet or page for it. The object says the message at rest, with nothing required hidden behind a tap; build a second state only where the direction names one.';

const CONVENTIONAL_OPTION_LINE = 'A direction that comes from the catalog is a conventional option of this set: one that could ship after small changes. It still has to say the one-second message, and it says it the way the production team would: the production screen keeps its structure, components and treatment wherever the direction does not name a change, and the direction\'s one addition or change points at what the message is about. A restyle that leaves the message unsaid — a new background, a size nudge, a card turned into rows — is not an answer. Spend the effort on the placement and finish of that one change. Where another option also comes from the catalog, it adds a different device: add only your own, so the two can be compared. The invented options are the experiments, so do not borrow their boldness.';

/** The closing guidance for the kinds of direction among `entries`. */
function closingLines(assignment, entries) {
  const catalogEntries = entries.filter((entry) => !isInvented(entry));
  return [
    ...(entries.some(isInvented) ? [INVENTED_DIRECTION_LINE, ''] : []),
    ...(catalogEntries.length > 0 && assignment.message ? [CONVENTIONAL_OPTION_LINE, ''] : []),
    ...(catalogEntries.length > 0 ? [VISUAL_ARCHETYPE_LINE, ''] : []),
  ];
}

function stageIntroLine(assignment) {
  if (!assignment.message) {
    return 'One archetype is assigned to each option below. The assignment already satisfies the diversity rule — every ux archetype takes a distinct `focus` (and multi-ux sets carry at least two distinct `commitment` values), and multiple visual archetypes each take a distinct `visualAxis`. Do not swap, merge, or reinterpret the assignment; author each option to its own archetype.';
  }
  const conventional = assignment.conventionalCount || 0;
  return conventional > 0
    ? `One direction is assigned to each option below: the first ${conventional} from the catalog as the conventional option${conventional > 1 ? 's' : ''}, the rest invented for this run. Do not swap, merge, or reinterpret the assignment; author each option to its own direction.`
    : 'One invented direction is assigned to each option below. Do not swap, merge, or reinterpret the assignment; author each option to its own direction.';
}

function messageLines(assignment) {
  return assignment.message
    ? [`The screen's one-second message, which every option must say before anything is read: ${assignment.message}`, '']
    : [];
}

const VISUAL_ARCHETYPE_LINE = 'An archetype whose axes read `inherit` is a visual archetype: hold the baseline structure and vary treatment along its assigned `visualAxis` so it reads visibly distinct from every peer option.';

function archetypeBriefLines(assignment) {
  return [
    '',
    `## Solution archetypes (${archetypeMetaLabel(assignment)})`,
    '',
    stageIntroLine(assignment),
    '',
    ...messageLines(assignment),
    ...assignment.archetypes.flatMap((entry, index) => archetypeEntryLines(entry, index)),
    PROFILE_PRECEDENCE_LINE,
    '',
    'Record the archetype you followed in each caption as an `archetype` field holding the id exactly as written above. A caption whose archetype does not match its assigned option is a validation failure.',
    '',
    ...closingLines(assignment, assignment.archetypes),
  ];
}

/**
 * The archetype section for the worker that authors one option alone: its own
 * archetype in full, and one line per peer so it stays visibly distinct from
 * directions it never sees built.
 */
function archetypeOptionBriefLines(assignment, optionIndex) {
  const entry = assignment.archetypes[optionIndex];
  if (!entry) throw new Error(`no archetype is assigned to option ${optionIndex + 1}`);
  const peers = assignment.archetypes
    .map((peer, index) => ({ peer, index }))
    .filter(({ index }) => index !== optionIndex)
    .map(({ peer, index }) => `- Option ${index + 1} — ${peer.name} (\`${peer.mode}\`): ${peer.intent}`);
  return [
    '',
    `## Your direction (${archetypeMetaLabel(assignment, entry)})`,
    '',
    'This direction is assigned to your option. Do not swap or reinterpret it.',
    '',
    ...messageLines(assignment),
    ...archetypeEntryLines(entry, optionIndex),
    'The other options, each built by another worker. They are listed so yours stays visibly distinct from them, not as material to borrow:',
    '',
    ...peers,
    '',
    PROFILE_PRECEDENCE_LINE,
    '',
    ...closingLines(assignment, [entry]),
  ];
}

module.exports = {
  SCHEMA_VERSION,
  DIVERSITY_MODES,
  REGISTERS,
  DEFAULT_SOLUTION_COUNT,
  archetypeBriefLines,
  archetypeOptionBriefLines,
  assignArchetypes,
  isAttentionDevice,
  loadArchetypes,
  matchesBaseline,
  rankBySeed,
  validateArchetypeSet,
};
