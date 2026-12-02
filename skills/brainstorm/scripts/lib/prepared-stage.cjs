'use strict';

/** Access to an already prepared workflow stage, shared by every later command. */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const {
  CONTRACT_VERSION,
  readJson,
  resolveRun,
  sha256File,
} = require('./workflow-contract.cjs');

const QA_OUTPUT_LIMIT = 32 * 1024 * 1024;

function loadPrepared(runDir, stage) {
  const resolved = resolveRun(runDir, stage);
  if (!fs.existsSync(resolved.paths.contractFile)) throw new Error('workflow is not prepared');
  const contract = readJson(resolved.paths.contractFile, 'generation contract');
  if (contract.version !== CONTRACT_VERSION) throw new Error('generation contract version is unsupported');
  if (path.resolve(contract.runDir) !== resolved.paths.runDir) throw new Error('generation contract run path drifted');
  if (path.resolve(contract.profile.dir) !== resolved.profileDir) throw new Error('generation contract profile path drifted');
  return { ...resolved, contract };
}

/** Removes everything a stage produced for the set a reroll is about to replace. */
function clearStageOutputs(paths) {
  for (const dir of [paths.fragmentDir, paths.lookDir, paths.renderDir]) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  for (const name of fs.readdirSync(paths.workflowDir)) {
    if (/^worker-brief\.option-\d+\.md$/.test(name)) fs.rmSync(path.join(paths.workflowDir, name), { force: true });
  }
  for (const file of [paths.resultFile, paths.selectionFile, paths.selectionStylesFile, paths.directionsFile]) {
    fs.rmSync(file, { force: true });
  }
}

function assertSources(contract) {
  for (const source of contract.sources) {
    if (!fs.existsSync(source.absolute)) throw new Error(`contract source disappeared: ${source.file}`);
    if (sha256File(source.absolute) !== source.sha256) throw new Error(`contract source changed after prepare: ${source.file}`);
  }
}

function assertImmutableFragments(paths, output) {
  if (!output.immutableBaseStyles) return;
  const baseStyles = path.join(paths.fragmentDir, output.fragments.baseStyles);
  if (sha256File(baseStyles) !== output.baseStylesSha256) {
    throw new Error(`production base styles changed: ${output.fragments.baseStyles}`);
  }
}

/** Runs the QA gate (universal checks plus the profile's optional rule pack). */
function runQa(skillDir, profileDir, files) {
  const result = spawnSync(process.execPath, [
    path.join(skillDir, 'scripts', 'run-qa-gate.mjs'),
    '--json', '--profile', profileDir, ...files,
  ], { encoding: 'utf8', maxBuffer: QA_OUTPUT_LIMIT });
  try {
    return { processExit: result.status, ...JSON.parse(result.stdout) };
  } catch {
    return {
      processExit: result.status,
      errors: 1,
      warnings: 0,
      files: [],
      parserError: result.stderr || result.stdout || 'QA gate returned no JSON',
    };
  }
}

module.exports = {
  assertImmutableFragments,
  assertSources,
  clearStageOutputs,
  loadPrepared,
  runQa,
};
