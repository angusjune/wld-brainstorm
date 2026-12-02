'use strict';

/**
 * The option assignment for a multi-option solutions stage. One of:
 *
 * - every option rolled from the archetype catalog;
 * - every option invented for this run (`--directions`);
 * - a mixed set (`--directions` with `--conventional <n>`): the first `n`
 *   options from the catalog — the production screen plus one attention
 *   device — and the rest invented.
 */

const { assignArchetypes } = require('./archetypes.cjs');
const { conventionalCount, directionAssignment } = require('./directions.cjs');

const CATALOG_ROLL = Object.freeze({ diversityMode: 'mixed', register: 'balanced' });
// The conventional options of a mixed set keep the production screen and add
// one familiar attention device (the `signal` axis), so they could ship and
// still answer the request; past those, the roll falls back to the restyles
// nearest production. The roll is fixed: a flag that moved it away from
// production would contradict what the option is for.
const CONVENTIONAL_ROLL = Object.freeze({ diversityMode: 'visual', register: 'safer', preferVisualAxes: Object.freeze(['signal']) });

/** Rejects flag combinations that have no meaning, before anything is read. */
function assertAssignmentFlags(options) {
  const { directions, conventional } = options;
  if (directions === '') throw new Error('--directions requires the path of a directions file');
  if (conventional !== undefined && !directions) {
    throw new Error('--conventional is only valid with --directions: it sets how many options of an invented set come from the catalog');
  }
  if (!directions) return;
  if (conventional === undefined && (options.archetypes || options.diversityMode || options.register || options.seed)) {
    throw new Error('--directions replaces the catalog roll; --archetype and --seed apply only to the options that --conventional takes from the catalog');
  }
  if (options.diversityMode || options.register) {
    throw new Error('--conventional rolls production-near options; --diversity-mode and --register do not apply to it. Name a catalog option with --archetype instead');
  }
}

function conventionalAssignment({ catalog, count, options, seed, baselineAxes }) {
  const requested = options.archetypes || [];
  if (requested.length > 0 && requested.length !== count) {
    throw new Error(`expected ${count} --archetype values for the ${count} conventional option(s); received ${requested.length}`);
  }
  // No reroll exclusion: the catalog holds few production-near archetypes, and
  // a conventional option that repeats is better than one that drifts bold.
  // The seed changes with each reroll, so the device still varies.
  return assignArchetypes({ catalog, count, ...CONVENTIONAL_ROLL, seed, requested, baselineAxes });
}

/**
 * @param {object} input
 * @param {object} input.catalog the loaded archetype catalog
 * @param {number} input.count options in the stage
 * @param {object} input.options parsed `prepare` flags
 * @param {object|null} input.directions the directions file payload, or null
 * @param {string} input.seed the catalog roll's seed
 * @param {object|null} input.baselineAxes the template's baseline axes, or null
 * @param {string[]} input.rerollExcludeIds archetypes this stage already showed
 * @param {string[]} input.shownIds every direction id any run of the project showed
 */
function assignStage({ catalog, count, options, directions, seed, baselineAxes, rerollExcludeIds, shownIds }) {
  if (!directions) {
    return assignArchetypes({
      catalog,
      count,
      diversityMode: options.diversityMode || CATALOG_ROLL.diversityMode,
      register: options.register || CATALOG_ROLL.register,
      seed,
      excludeIds: rerollExcludeIds,
      requested: options.archetypes || [],
      baselineAxes,
    });
  }
  const conventional = options.conventional === undefined ? null : conventionalAssignment({
    catalog,
    count: conventionalCount(options.conventional, count),
    options,
    seed,
    baselineAxes,
  });
  return directionAssignment(directions, {
    count,
    axes: catalog.axes,
    excludeIds: shownIds,
    catalogIds: catalog.archetypes.map((entry) => entry.id),
    conventional,
  });
}

module.exports = { CONVENTIONAL_ROLL, assertAssignmentFlags, assignStage };
