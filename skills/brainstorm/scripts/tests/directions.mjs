#!/usr/bin/env node

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import directionsLib from '../lib/directions.cjs';
import shownHistory from '../lib/shown-history.cjs';

const { conventionalCount, directionAssignment, readDirections } = directionsLib;
const { collectRerollState, shownDirections } = shownHistory;

const BRAINSTORM_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const WORKFLOW = path.join(BRAINSTORM_DIR, 'scripts/workflow.mjs');

function run(args, expectedStatus = 0) {
  const result = spawnSync(process.execPath, [WORKFLOW, ...args], { cwd: BRAINSTORM_DIR, encoding: 'utf8' });
  assert.equal(result.status, expectedStatus, result.stderr || result.stdout);
  return JSON.parse(result.stdout || result.stderr);
}

const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'brainstorm-directions-'));
const direction = (id, extra = {}) => ({
  id,
  name: `Direction ${id}`,
  object: `A made object for ${id}.`,
  reason: 'It says the message because the chosen thing is already in place.',
  breaks: 'Two cards become 1 sheet 335px wide.',
  moves: ['Draw one sheet.', 'Fold a 120px corner.'],
  ...extra,
});
const write = (name, payload) => {
  const file = path.join(temporary, name);
  fs.writeFileSync(file, typeof payload === 'string' ? payload : JSON.stringify(payload));
  return file;
};
const rejects = (name, payload, pattern) => assert.throws(() => readDirections(write(name, payload)), pattern);

try {
  const valid = readDirections(write('valid.json', { message: ' Still set. ', directions: [direction('a'), direction('b')] }));
  assert.equal(valid.message, 'Still set.');
  assert.throws(() => readDirections(path.join(temporary, 'absent.json')), /directions file is missing/);
  rejects('broken.json', '{', /not readable JSON/);
  rejects('no-message.json', { directions: [direction('a')] }, /one-second message/);
  rejects('no-list.json', { message: 'm', directions: [] }, /directions array/);
  rejects('bad-id.json', { message: 'm', directions: [direction('Not Kebab')] }, /kebab-case id/);
  rejects('no-object.json', { message: 'm', directions: [direction('a', { object: ' ' })] }, /must declare object/);
  rejects('vague.json', { message: 'm', directions: [direction('a', { breaks: 'Makes the card bigger.' })] }, /how far in numbers/);
  rejects('one-move.json', { message: 'm', directions: [direction('a', { moves: ['Only one.'] })] }, /2 to 6 moves/);
  rejects('bad-avoid.json', { message: 'm', directions: [direction('a', { avoid: 3 })] }, /avoid must be text/);
  rejects('twice.json', { message: 'm', directions: [direction('a'), direction('a')] }, /ids must be unique/);

  const axes = { focus: ['hub'], commitment: ['focal'] };
  const assignment = directionAssignment(valid, { count: 2, axes });
  assert.equal(assignment.diversityMode, 'invented');
  assert.equal(assignment.message, 'Still set.');
  assert.deepEqual(assignment.archetypes.map((entry) => entry.id), ['a', 'b']);
  assert.deepEqual(assignment.archetypes[0].axes, { focus: 'inherit', commitment: 'inherit' });
  assert.equal(assignment.archetypes[0].source, 'run');
  assert.equal(assignment.archetypes[0].direction.breaks, 'Two cards become 1 sheet 335px wide.');
  assert.throws(() => directionAssignment(valid, { count: 3, axes }), /expected 3 directions/);
  assert.throws(() => directionAssignment(valid, { count: 2, axes, excludeIds: ['b'] }), /already shown in this project: b/);

  // Shown history spans runs and survives rerolls, including contracts that kept only ids.
  const runsRoot = path.join(temporary, 'runs');
  const contractFile = (run, stage) => path.join(runsRoot, run, 'state/workflow/stages', stage, 'generation-contract.json');
  const writeContract = (run, stage, contract) => {
    fs.mkdirSync(path.dirname(contractFile(run, stage)), { recursive: true });
    fs.writeFileSync(contractFile(run, stage), JSON.stringify(contract));
  };
  writeContract('20260101-000000-first', 'solutions', {
    rerollCount: 1,
    rerollExcludedHistory: ['old-id', 'one'],
    shownHistory: [{ id: 'one', name: 'One', object: 'The first object.' }],
    archetypes: [{ id: 'two', name: 'Two', object: 'The second object.' }, { id: 'quiet-native', name: 'Quiet / native' }],
  });
  writeContract('20260102-000000-second', 'solutions', { archetypes: [{ id: 'two', name: 'Two again' }, { id: 'three', name: 'Three' }] });
  fs.mkdirSync(path.join(runsRoot, '20260103-000000-empty'), { recursive: true });
  fs.writeFileSync(path.join(runsRoot, 'stray-file.txt'), '');
  const shown = shownDirections(path.join(runsRoot, '20260103-000000-empty'));
  assert.deepEqual(shown.map((entry) => entry.id), ['one', 'old-id', 'two', 'quiet-native', 'three']);
  assert.deepEqual(shown[0], { id: 'one', name: 'One', object: 'The first object.', run: '20260101-000000-first', stage: 'solutions' });
  assert.equal(shown[1].name, 'old-id');
  assert.equal(shown[2].name, 'Two', 'the earliest run owns a repeated id');
  assert.deepEqual(shownDirections(path.join(temporary, 'nowhere', 'run')), []);

  const firstStage = path.dirname(contractFile('20260101-000000-first', 'solutions'));
  const reroll = collectRerollState({ contractFile: contractFile('20260101-000000-first', 'solutions'), workflowDir: firstStage });
  assert.equal(reroll.rerollCount, 2);
  assert.deepEqual(reroll.excludeIds, ['old-id', 'one', 'two', 'quiet-native']);
  assert.deepEqual(reroll.shownHistory.map((entry) => entry.id), ['one', 'old-id', 'two', 'quiet-native']);
  const newStage = path.join(path.dirname(firstStage), 'details');
  const firstRoll = collectRerollState({ contractFile: path.join(newStage, 'generation-contract.json'), workflowDir: newStage });
  assert.deepEqual(firstRoll, { excludeIds: ['two', 'quiet-native'], rerollCount: 1, shownHistory: [] });

  // The workflow CLI: directions invented for a run replace the catalog roll and stay with the run.
  const runDir = path.join(temporary, 'project-runs', '20260201-000000-invented');
  const stageDir = path.join(runDir, 'state/workflow/stages/invented');
  fs.mkdirSync(path.join(runDir, 'state'), { recursive: true });
  fs.writeFileSync(path.join(runDir, 'state/server-info.json'), JSON.stringify({
    runDir,
    runName: '20260201-000000-invented',
    profileDir: path.join(BRAINSTORM_DIR, 'profile'),
    profileSource: 'bundled',
    url: null,
  }));
  const prepare = ['prepare', '--run-dir', runDir, '--stage', 'invented', '--kind', 'solutions', '--approach', 'compose'];
  const two = ['--output', 'invented.html:2'];
  const first = write('first.json', { message: 'Your choice is still set.', directions: [direction('folded-sheet'), direction('docked-plug')] });
  assert.match(run([...prepare, '--output', 'invented.html:3', '--directions', first], 2).message, /expected 3 directions/);
  assert.match(run([...prepare, ...two, '--directions', first, '--register', 'bolder'], 2).message, /replaces the catalog roll/);
  assert.match(run([...prepare, ...two, '--directions', ''], 2).message, /requires the path/);
  assert.match(run([...prepare, ...two, '--directions'], 2).message, /requires the path/);
  assert.match(run(['shown'], 2).message, /shown requires --run-dir/);

  const prepared = run([...prepare, ...two, '--directions', first]);
  assert.deepEqual(prepared.archetypes, ['folded-sheet', 'docked-plug']);
  const contract = JSON.parse(fs.readFileSync(path.join(stageDir, 'generation-contract.json'), 'utf8'));
  assert.equal(contract.diversityMode, 'invented');
  assert.equal(contract.directionMessage, 'Your choice is still set.');
  assert.equal(contract.archetypes[0].object, 'A made object for folded-sheet.');
  const brief = fs.readFileSync(prepared.optionBriefFiles[1], 'utf8');
  assert.match(brief, /one-second message.*Your choice is still set\./);
  assert.match(brief, /- The object: A made object for docked-plug\./);
  assert.match(brief, /- The habit it breaks, and how far: Two cards become 1 sheet 335px wide\./);
  assert.match(brief, /Option 1 — Direction folded-sheet/);
  assert.match(brief, /never position; decide placement by looking/);
  assert.match(brief, /Every row and control keeps the tap it has in production/);
  assert.match(brief, /build no sheet or page for it/);
  assert.doesNotMatch(brief, /visualAxis/);

  // A reroll refuses a direction already shown, and survives its file sitting inside the stage it clears.
  const repeated = write('repeated.json', { message: 'm', directions: [direction('folded-sheet'), direction('pulled-drawer')] });
  assert.match(
    run([...prepare, ...two, '--reroll', '--directions', repeated], 2).message,
    /already shown in this project: folded-sheet/,
  );
  const fresh = path.join(stageDir, 'fragments', 'fresh.json');
  fs.writeFileSync(fresh, JSON.stringify({ message: 'Still set.', directions: [direction('resting-wheel'), direction('pulled-drawer')] }));
  assert.deepEqual(run([...prepare, ...two, '--reroll', '--directions', fresh]).archetypes, ['resting-wheel', 'pulled-drawer']);
  assert.equal(JSON.parse(fs.readFileSync(path.join(stageDir, 'directions.json'), 'utf8')).message, 'Still set.');
  // The next invention sees everything shown, including the set the reroll replaced.
  const listed = run(['shown', '--run-dir', runDir]).shown;
  assert.deepEqual(listed.map((entry) => entry.id), ['folded-sheet', 'docked-plug', 'resting-wheel', 'pulled-drawer']);
  assert.equal(listed[1].object, 'A made object for docked-plug.');
  // A catalog reroll of the same stage leaves no directions file behind and keeps the history.
  const rolled = run([...prepare, ...two, '--reroll']);
  assert.ok(!fs.existsSync(path.join(stageDir, 'directions.json')));
  assert.deepEqual(
    run(['shown', '--run-dir', runDir]).shown.map((entry) => entry.id),
    ['folded-sheet', 'docked-plug', 'resting-wheel', 'pulled-drawer', ...rolled.archetypes],
  );

  // A mixed set: the first options come from the catalog, the rest from the file.
  assert.equal(conventionalCount('1', 3), 1);
  for (const bad of ['', '0', '3', '1.5', 'one', '0x1', '-1']) {
    assert.throws(() => conventionalCount(bad, 3), /whole number from 1 to 2/, `--conventional ${JSON.stringify(bad)}`);
  }
  const catalogEntry = { id: 'quiet-native', name: 'Quiet native', mode: 'visual', axes: {}, visualAxis: 'surface', intent: 'i', moves: [] };
  const conventional = { archetypes: [catalogEntry], register: 'safer', seed: 's', baselineAxes: null };
  const mixed = directionAssignment(valid, { count: 3, axes, conventional });
  assert.deepEqual(mixed.archetypes.map((entry) => entry.id), ['quiet-native', 'a', 'b']);
  assert.equal(mixed.assignment, 'mixed');
  assert.equal(mixed.conventionalCount, 1);
  assert.equal(mixed.register, 'safer');
  assert.equal(directionAssignment(valid, { count: 2, axes }).conventionalCount, 0);
  assert.throws(
    () => directionAssignment(valid, { count: 4, axes, conventional }),
    /expected 3 directions for 4 options with 1 conventional; the file has 2/,
  );
  const clash = readDirections(write('clash.json', { message: 'm', directions: [direction('quiet-native'), direction('b')] }));
  assert.throws(() => directionAssignment(clash, { count: 3, axes, conventional }), /belong to catalog archetypes; choose another id: quiet-native/);
  // An invented id may not take any catalog archetype's id, rolled into this set or not.
  assert.throws(
    () => directionAssignment(clash, { count: 2, axes, catalogIds: ['premium-spacious', 'quiet-native'] }),
    /belong to catalog archetypes; choose another id: quiet-native/,
  );

  const mixedRun = path.join(temporary, 'project-runs', '20260202-000000-mixed');
  fs.mkdirSync(path.join(mixedRun, 'state'), { recursive: true });
  fs.writeFileSync(path.join(mixedRun, 'state/server-info.json'), JSON.stringify({
    runDir: mixedRun,
    runName: '20260202-000000-mixed',
    profileDir: path.join(BRAINSTORM_DIR, 'profile'),
    profileSource: 'bundled',
    url: null,
  }));
  const prepareMixed = ['prepare', '--run-dir', mixedRun, '--stage', 'mixed', '--kind', 'solutions', '--approach', 'compose', '--output', 'mixed.html:3'];
  const pair = write('pair.json', { message: 'Still set.', directions: [direction('hinged-lid'), direction('nested-tray')] });
  assert.match(run([...prepareMixed, '--conventional', '1'], 2).message, /only valid with --directions/);
  assert.match(run([...prepareMixed, '--directions', pair, '--conventional', '3'], 2).message, /whole number from 1 to 2/);
  assert.match(run([...prepareMixed, '--directions', pair, '--conventional'], 2).message, /whole number from 1 to 2/);
  assert.match(run([...prepareMixed, '--directions', pair, '--conventional', '2'], 2).message, /expected 1 directions for 3 options with 2 conventional/);
  assert.match(run([...prepareMixed, '--directions', pair, '--conventional', '1', '--register', 'bolder'], 2).message, /--diversity-mode and --register do not apply/);
  assert.match(run([...prepareMixed, '--directions', pair, '--conventional', '1', '--diversity-mode', 'ux'], 2).message, /--diversity-mode and --register do not apply/);
  assert.match(
    run([...prepareMixed, '--directions', pair, '--conventional', '1', '--archetype', 'quiet-native', '--archetype', 'data-forward'], 2).message,
    /expected 1 --archetype values for the 1 conventional option/,
  );
  const taken = write('taken.json', { message: 'm', directions: [direction('data-forward'), direction('nested-tray')] });
  assert.match(run([...prepareMixed, '--directions', taken, '--conventional', '1'], 2).message, /belong to catalog archetypes; choose another id: data-forward/);
  const mixedPrepared = run([...prepareMixed, '--directions', pair, '--conventional', '1']);
  assert.deepEqual(mixedPrepared.archetypes.slice(1), ['hinged-lid', 'nested-tray']);
  const mixedContract = JSON.parse(fs.readFileSync(path.join(mixedRun, 'state/workflow/stages/mixed/generation-contract.json'), 'utf8'));
  assert.equal(mixedContract.conventionalCount, 1);
  assert.equal(mixedContract.archetypeAssignment, 'mixed');
  assert.equal(mixedContract.register, 'safer');
  assert.deepEqual(mixedContract.archetypes.map((entry) => entry.source === 'run'), [false, true, true]);
  assert.equal(mixedContract.archetypes[0].visualAxis, 'signal', 'the conventional option adds an attention device to the production screen');
  const conventionalBrief = fs.readFileSync(mixedPrepared.optionBriefFiles[0], 'utf8');
  assert.match(conventionalBrief, /conventional option of this set/);
  assert.match(conventionalBrief, /A restyle that leaves the message unsaid/);
  assert.match(conventionalBrief, /## Your direction \(conventional option, from the catalog · register: `safer`/);
  assert.doesNotMatch(conventionalBrief, /Anti-convergence/);
  assert.match(conventionalBrief, /one-second message.*Still set\./);
  assert.match(conventionalBrief, /visualAxis/);
  assert.doesNotMatch(conventionalBrief, /never position; decide placement by looking/);
  const inventedBrief = fs.readFileSync(mixedPrepared.optionBriefFiles[1], 'utf8');
  assert.match(inventedBrief, /never position; decide placement by looking/);
  assert.doesNotMatch(inventedBrief, /conventional option of this set/);
  assert.match(inventedBrief, /## Your direction \(invented for this run\)/);
  assert.match(inventedBrief, /Anti-convergence/);
  const stageBriefText = fs.readFileSync(path.join(mixedRun, 'state/workflow/stages/mixed/worker-brief.md'), 'utf8');
  assert.match(stageBriefText, /the first 1 from the catalog as the conventional option, the rest invented/);
  // However often the set is rerolled, the conventional option stays an attention device.
  const invented = ['sliding-cover', 'split-ticket', 'paired-hooks', 'rolled-scroll', 'open-clasp', 'tilted-shelf', 'woven-band', 'drop-leaf'];
  for (let round = 0; round < 4; round += 1) {
    const file = write(`round-${round}.json`, { message: 'Still set.', directions: invented.slice(round * 2, round * 2 + 2).map((id) => direction(id)) });
    const again = run([...prepareMixed, '--reroll', '--directions', file, '--conventional', '1']);
    assert.ok(['callout', 'status-tag', 'notice-strip'].includes(again.archetypes[0]), `reroll ${round + 1} rolled ${again.archetypes[0]}`);
  }
  // --archetype names the conventional option outright.
  const named = write('named.json', { message: 'Still set.', directions: [direction('hung-banner'), direction('ridged-dial')] });
  const explicit = run([...prepareMixed, '--reroll', '--directions', named, '--conventional', '1', '--archetype', 'tonal-contrast']);
  assert.deepEqual(explicit.archetypes, ['tonal-contrast', 'hung-banner', 'ridged-dial']);
  // The default set: three options, two conventional devices and one invented direction.
  const lone = write('lone.json', { message: 'Still set.', directions: [direction('lone-latch')] });
  const trio = run([...prepareMixed, '--reroll', '--directions', lone, '--conventional', '2']);
  assert.equal(trio.archetypes[2], 'lone-latch');
  assert.notEqual(trio.archetypes[0], trio.archetypes[1]);
  for (const id of trio.archetypes.slice(0, 2)) assert.ok(['callout', 'status-tag', 'notice-strip'].includes(id), `rolled ${id}`);
  const trioBrief = fs.readFileSync(trio.optionBriefFiles[0], 'utf8');
  assert.match(trioBrief, /a conventional option of this set/);
  assert.match(trioBrief, /it adds a different device: add only your own/);
  const trioStageBrief = fs.readFileSync(path.join(mixedRun, 'state/workflow/stages/mixed/worker-brief.md'), 'utf8');
  assert.match(trioStageBrief, /the first 2 from the catalog as the conventional options, the rest invented/);
  // --archetype names both devices.
  const lonePair = write('lone-pair.json', { message: 'Still set.', directions: [direction('lone-clasp')] });
  const namedPair = run([...prepareMixed, '--reroll', '--directions', lonePair, '--conventional', '2', '--archetype', 'status-tag', '--archetype', 'callout']);
  assert.deepEqual(namedPair.archetypes, ['status-tag', 'callout', 'lone-clasp']);
  // Two options: one conventional, one invented.
  const single = write('single.json', { message: 'Still set.', directions: [direction('single-hinge')] });
  const duo = run([...prepareMixed.slice(0, -1), 'mixed.html:2', '--reroll', '--directions', single, '--conventional', '1']);
  assert.equal(duo.archetypes.length, 2);
  assert.equal(duo.archetypes[1], 'single-hinge');

  console.log('test-directions: all checks passed');
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
