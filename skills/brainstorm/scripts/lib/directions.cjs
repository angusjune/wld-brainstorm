'use strict';

/**
 * Invented directions: the option directions the parent writes for one
 * solutions stage of one run, in place of a roll from the archetype catalog.
 *
 * They live with the run and are never stored in the skill or the profile, so
 * every run starts from the screen in front of it and not from a kit of
 * directions already made.
 *
 * A mixed set opens with one or more conventional options rolled from the
 * catalog, so the set also holds something close enough to production to use.
 */

const fs = require('fs');

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TEXT_FIELDS = ['name', 'object', 'reason', 'breaks'];
const MIN_MOVES = 2;
const MAX_MOVES = 6;
const INVENTED_MODE = 'invented';
const MIXED_ASSIGNMENT = 'mixed';

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function assertDirection(entry, index) {
  const where = `direction ${index + 1}${entry && isText(entry.id) ? ` (${entry.id})` : ''}`;
  if (!entry || typeof entry !== 'object') throw new Error(`${where} must be an object`);
  if (!isText(entry.id) || !ID_PATTERN.test(entry.id)) throw new Error(`${where} must declare a kebab-case id`);
  for (const field of TEXT_FIELDS) {
    if (!isText(entry[field])) throw new Error(`${where} must declare ${field}`);
  }
  // A direction with no stated amount is built timidly; the number is what gets built.
  if (!/\d/.test(entry.breaks)) throw new Error(`${where} breaks must say how far in numbers`);
  if (!Array.isArray(entry.moves) || entry.moves.length < MIN_MOVES || entry.moves.length > MAX_MOVES
    || !entry.moves.every(isText)) {
    throw new Error(`${where} must declare ${MIN_MOVES} to ${MAX_MOVES} moves`);
  }
  if (entry.avoid !== undefined && !isText(entry.avoid)) throw new Error(`${where} avoid must be text`);
}

/** Reads and validates a directions file written for one stage. */
function readDirections(file) {
  if (!fs.existsSync(file)) throw new Error(`directions file is missing: ${file}`);
  let payload;
  try {
    payload = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`directions file is not readable JSON: ${error.message}`);
  }
  if (!payload || !isText(payload.message)) throw new Error('directions file must declare the screen\'s one-second message');
  if (!Array.isArray(payload.directions) || payload.directions.length === 0) {
    throw new Error('directions file must declare a directions array');
  }
  payload.directions.forEach(assertDirection);
  const ids = payload.directions.map((entry) => entry.id);
  if (new Set(ids).size !== ids.length) throw new Error(`direction ids must be unique: ${ids.join(', ')}`);
  return { message: payload.message.trim(), directions: payload.directions };
}

/**
 * How many options of a mixed set come from the catalog, read from the
 * `--conventional` value. At least one option must stay invented.
 */
function conventionalCount(value, count) {
  const parsed = /^\d+$/.test(String(value)) ? Number(value) : NaN;
  if (!Number.isInteger(parsed) || parsed < 1 || parsed >= count) {
    throw new Error(`--conventional must be a whole number from 1 to ${count - 1}: at least one of the ${count} options must be invented`);
  }
  return parsed;
}

function inventedEntry(entry, inherited) {
  return {
    id: entry.id,
    name: entry.name.trim(),
    mode: 'visual',
    axes: inherited,
    intent: `${entry.object.trim()} ${entry.reason.trim()}`,
    moves: entry.moves,
    ...(entry.avoid ? { avoid: entry.avoid } : {}),
    source: 'run',
    direction: { object: entry.object.trim(), reason: entry.reason.trim(), breaks: entry.breaks.trim() },
  };
}

/**
 * Turns invented directions into the assignment shape the rest of the workflow
 * uses, one direction per option in file order. `axes` is the catalog's axis
 * vocabulary; an invented direction takes no position on it.
 *
 * `conventional` is a catalog assignment for a mixed set, or null. Its options
 * come first, so the production-near ones open the set and the invented ones
 * follow. `catalogIds` are every archetype id of the catalog: an invented
 * direction may not take one, or it would be mistaken for that archetype in
 * the shown history.
 */
function directionAssignment(payload, { count, axes, excludeIds = [], catalogIds = [], conventional = null }) {
  const catalogEntries = conventional ? conventional.archetypes : [];
  const expected = count - catalogEntries.length;
  if (payload.directions.length !== expected) {
    const basis = catalogEntries.length > 0
      ? `for ${count} options with ${catalogEntries.length} conventional`
      : 'to match the screen count';
    throw new Error(`expected ${expected} directions ${basis}; the file has ${payload.directions.length}`);
  }
  const shown = payload.directions.filter((entry) => excludeIds.includes(entry.id)).map((entry) => entry.id);
  if (shown.length > 0) throw new Error(`these directions were already shown in this project: ${shown.join(', ')}`);
  const reserved = [...catalogIds, ...catalogEntries.map((entry) => entry.id)];
  const clashing = payload.directions.filter((entry) => reserved.includes(entry.id)).map((entry) => entry.id);
  if (clashing.length > 0) throw new Error(`these direction ids belong to catalog archetypes; choose another id: ${clashing.join(', ')}`);
  const inherited = Object.fromEntries(Object.keys(axes).map((axis) => [axis, 'inherit']));
  return {
    archetypes: [...catalogEntries, ...payload.directions.map((entry) => inventedEntry(entry, inherited))],
    diversityMode: INVENTED_MODE,
    register: conventional ? conventional.register : null,
    seed: conventional ? conventional.seed : null,
    assignment: conventional ? MIXED_ASSIGNMENT : INVENTED_MODE,
    baselineAxes: conventional ? conventional.baselineAxes || null : null,
    conventionalCount: catalogEntries.length,
    message: payload.message,
  };
}

module.exports = { INVENTED_MODE, MIXED_ASSIGNMENT, conventionalCount, directionAssignment, readDirections };
