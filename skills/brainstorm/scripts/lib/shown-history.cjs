'use strict';

/**
 * What has already been shown: within a stage and run (so a reroll never
 * repeats a direction), and across every run of the project (so a newly
 * invented direction can be checked against what the user has already seen).
 *
 * A reroll overwrites a stage's contract, so each contract carries
 * `shownHistory`: the directions that stage showed before its current set.
 */

const fs = require('fs');
const path = require('path');

const CONTRACT_NAME = 'generation-contract.json';

function readContract(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function stageContracts(stagesDir) {
  if (!fs.existsSync(stagesDir)) return [];
  return fs.readdirSync(stagesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ stage: entry.name, contract: readContract(path.join(stagesDir, entry.name, CONTRACT_NAME)) }))
    .filter(({ contract }) => contract);
}

function contractIds(contract) {
  return (contract.archetypes || []).map((entry) => entry && entry.id).filter(Boolean);
}

function historyEntry(entry) {
  return { id: entry.id, name: entry.name || entry.id, ...(entry.object ? { object: entry.object } : {}) };
}

/** Everything a stage has shown, oldest first: its recorded history, then its current set. */
function stageHistory(contract) {
  const recorded = (contract.shownHistory || []).filter((entry) => entry && entry.id).map(historyEntry);
  const known = new Set(recorded.map((entry) => entry.id));
  // Contracts written before `shownHistory` existed kept only the ids.
  const legacy = (contract.rerollExcludedHistory || [])
    .filter((id) => id && !known.has(id))
    .map((id) => ({ id, name: id }));
  const current = (contract.archetypes || []).filter((entry) => entry && entry.id).map(historyEntry);
  return [...recorded, ...legacy, ...current];
}

/**
 * For a reroll of this stage: the ids it must not repeat, its ordinal, and the
 * history to carry into the contract that replaces the current one.
 */
function collectRerollState(paths) {
  const existing = fs.existsSync(paths.contractFile) ? readContract(paths.contractFile) : null;
  if (existing) {
    return {
      excludeIds: [...new Set([...(existing.rerollExcludedHistory || []), ...contractIds(existing)])],
      rerollCount: (Number(existing.rerollCount) || 0) + 1,
      shownHistory: stageHistory(existing),
    };
  }
  const siblings = stageContracts(path.dirname(paths.workflowDir));
  return {
    excludeIds: [...new Set(siblings.flatMap(({ contract }) => contractIds(contract)))],
    rerollCount: 1,
    shownHistory: [],
  };
}

/**
 * Every direction shown in any run beside `runDir`, this run included and
 * rerolled-away sets too, oldest run first and one entry per id. `object` is
 * present for invented directions.
 */
function shownDirections(runDir) {
  const runsRoot = path.dirname(path.resolve(runDir));
  if (!fs.existsSync(runsRoot)) return [];
  const seen = new Map();
  const runs = fs.readdirSync(runsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const run of runs) {
    for (const { stage, contract } of stageContracts(path.join(runsRoot, run, 'state', 'workflow', 'stages'))) {
      for (const entry of stageHistory(contract)) {
        if (!seen.has(entry.id)) seen.set(entry.id, { ...entry, run, stage });
      }
    }
  }
  return [...seen.values()];
}

module.exports = { collectRerollState, shownDirections };
