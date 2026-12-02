#!/usr/bin/env node

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const BRAINSTORM_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SERVER = path.join(BRAINSTORM_DIR, 'scripts/serve-preview.cjs');
const WORKFLOW = path.join(BRAINSTORM_DIR, 'scripts/workflow.mjs');
const require = createRequire(import.meta.url);
const { compactDesignContext } = require('../lib/workflow-contract.cjs');

const neutralContext = compactDesignContext({
  template: 'fixture.html',
  sourceContent: '<!-- ANDROID CHROME (Presentation-only) --><!-- Account summary --><div class="fixture-page"></div>',
  profileConfig: { pageClass: 'fixture-page', platform: 'fixture-platform' },
  requiredText: [],
  requiredAssets: [],
  screenCount: 1,
});
assert.deepEqual(neutralContext.sections, ['Account summary']);

function run(args, expectedStatus = 0) {
  const result = spawnSync(process.execPath, [WORKFLOW, ...args], {
    cwd: BRAINSTORM_DIR,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  assert.equal(result.status, expectedStatus, result.stderr || result.stdout);
  return JSON.parse(result.stdout || result.stderr);
}

// Width and height of a PNG, read from its IHDR chunk.
function pngSize(file) {
  const header = fs.readFileSync(file).subarray(16, 24);
  return { width: header.readUInt32BE(0), height: header.readUInt32BE(4) };
}

function waitForServer(child) {
  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    const timeout = setTimeout(() => reject(new Error(`server timed out: ${stderr}`)), 10_000);
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
      const newline = stdout.indexOf('\n');
      if (newline < 0) return;
      clearTimeout(timeout);
      try { resolve(JSON.parse(stdout.slice(0, newline))); } catch (error) { reject(error); }
    });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    child.once('exit', (code) => reject(new Error(`server exited ${code}: ${stderr}`)));
  });
}

async function stopServer(child) {
  if (child.exitCode !== null) return;
  const exited = new Promise((resolve) => child.once('exit', resolve));
  try { child.kill('SIGTERM'); } catch {}
  await Promise.race([
    exited,
    new Promise((resolve) => setTimeout(resolve, 4_000)),
  ]);
}

function createFixtureProfile(projectDir) {
  const profileDir = path.join(projectDir, 'wld-design-profile');
  fs.mkdirSync(path.join(profileDir, 'design-system'), { recursive: true });
  fs.mkdirSync(path.join(profileDir, 'quality'), { recursive: true });
  fs.mkdirSync(path.join(profileDir, 'screens'), { recursive: true });
  fs.writeFileSync(path.join(profileDir, 'PROFILE.md'), `---
product: fixture
productName: Workflow Fixture
platform: wechat
pageClass: fixture-page
tokenPrefix: fixture
---

# Workflow fixture profile

| Screen | File |
|---|---|
| Decision | \`decision.html\` |
| Reference | \`reference.html\` |
`);
  fs.writeFileSync(path.join(profileDir, 'design-system/tokens.css'), `:root {
  --fixture-bg: #f5f5f5;
  --fixture-surface: #ffffff;
  --fixture-text: rgba(0, 0, 0, 0.9);
  --fixture-divider: rgba(0, 0, 0, 0.12);
  /* Supporting text uses this token sparingly. */
  --fixture-text-body: 14px;
  --fixture-text-caption: 12px;
  /* Cards use the product spacing rhythm. */
  --fixture-space-card: 16px;
}
`);
  fs.writeFileSync(path.join(profileDir, 'design-system/components.css'), `/* Product component semantics remain authoritative during rework. */
.fixture-page {
  min-height: 100%;
  background: var(--fixture-bg);
  color: var(--fixture-text);
}
.fixture-page-body { display: grid; gap: 12px; padding: 16px; }
.brand-hero, .decision-summary, .performance-evidence, .risk-evidence {
  padding: 16px;
  background: var(--fixture-surface);
  border: 1px solid var(--fixture-divider);
}
`);
  fs.writeFileSync(path.join(profileDir, 'quality/workflow-contracts.json'), `${JSON.stringify({
    version: 4,
    templates: {
      'decision.html': {
        requiredTextPerScreen: ['Required disclosure'],
        requiredAssetsPerScreen: [],
        brandIdentitySelectors: ['.brand-hero'],
        diversitySelectors: ['.decision-summary', '.performance-evidence', '.risk-evidence'],
      },
      'reference.html': {
        requiredTextPerScreen: ['Reference-only account value'],
        requiredAssetsPerScreen: [],
        brandIdentitySelectors: [],
        diversitySelectors: [],
      },
    },
  }, null, 2)}\n`);
  fs.writeFileSync(path.join(profileDir, 'screens/decision.html'), `<div class="fixture-page">
  <preview-chrome variant="inner" title="Decision"></preview-chrome>
  <main class="fixture-page-body">
    <div class="brand-hero">Reference decision</div>
    <div class="decision-summary">Required disclosure</div>
    <div class="performance-evidence">Performance evidence</div>
    <div class="risk-evidence">Risk evidence</div>
  </main>
</div>
<style>
.brand-hero { font-weight: 600; }
</style>
`);
  fs.writeFileSync(path.join(profileDir, 'screens/reference.html'), `<div class="fixture-page">
  <preview-chrome variant="inner" title="Reference"></preview-chrome>
  <main class="fixture-page-body">
    <section class="reference-summary">Reference-only account value</section>
    <section class="reference-actions"><button>Reference-only action</button></section>
  </main>
</div>
<style>
.reference-summary { display: grid; gap: 8px; }
.reference-actions { display: flex; justify-content: flex-end; }
</style>
`);
}

const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'brainstorm-workflow-test-'));
createFixtureProfile(temporary);
const port = 4600 + Math.floor(Math.random() * 200);
const server = spawn(process.execPath, [
  SERVER,
  '--project-dir', temporary,
  '--run-label', 'workflow-contract-test',
  '--port', String(port),
], { cwd: BRAINSTORM_DIR, stdio: ['ignore', 'pipe', 'pipe'] });

try {
  const info = await waitForServer(server);
  const common = ['--run-dir', info.runDir, '--stage', 'solutions'];
  const workflowDir = path.join(info.stateDir, 'workflow', 'stages', 'solutions');
  const prepared = run([
    'prepare', ...common,
    '--kind', 'solutions',
    '--approach', 'rework',
    '--brand-mode', 'preserve',
    '--template', 'decision.html',
    '--output', 'solutions.html:3',
  ]);
  assert.equal(prepared.status, 'prepared');
  assert.equal(prepared.outputs.length, 1);
  assert.ok(prepared.contextBytes > 0);
  assert.ok(prepared.contextSources.every((source) => !source.absolute.includes('SKILL.md')));
  assert.equal(prepared.contextSources[0].role, 'instructions');
  assert.equal(fs.realpathSync(prepared.contextSources[0].absolute), fs.realpathSync(path.join(workflowDir, 'worker-brief.md')));
  const primaryContext = prepared.contextSources.find((source) => source.primary);
  assert.ok(primaryContext.absolute.endsWith('/screens/decision.html'));
  assert.equal(primaryContext.role, 'content-authority');
  const referenceContext = prepared.contextSources.find((source) => source.absolute.endsWith('/screens/reference.html'));
  assert.equal(referenceContext.role, 'design-reference');
  const tokensContext = prepared.contextSources.find((source) => source.absolute.endsWith('/design-system/tokens.css'))?.absolute;
  const componentsContext = prepared.contextSources.find((source) => source.absolute.endsWith('/design-system/components.css'))?.absolute;
  assert.ok(tokensContext, 'rework context must include the authoritative token source');
  assert.ok(componentsContext, 'rework context must include the authoritative component source');
  for (const suffix of ['/PROFILE.md', '/references/solution-archetypes.md']) {
    assert.ok(prepared.contextSources.some((source) => source.absolute.endsWith(suffix)),
      `rework worker must receive design guidance: ${suffix}`);
  }
  assert.match(fs.readFileSync(tokensContext, 'utf8'), /Supporting text uses this token sparingly/);
  assert.match(fs.readFileSync(tokensContext, 'utf8'), /Cards use the product spacing rhythm/);
  assert.match(fs.readFileSync(componentsContext, 'utf8'), /Product component semantics remain authoritative/);

  const fragments = path.join(workflowDir, 'fragments');
  const sourceTemplate = fs.readFileSync(path.join(temporary, 'wld-design-profile/screens/decision.html'), 'utf8');
  const sourceParts = (await import('../lib/workflow-contract.cjs')).default.extractTemplateParts(sourceTemplate);
  for (const [index, name] of ['solutions.screen-1.html', 'solutions.screen-2.html', 'solutions.screen-3.html'].entries()) {
    const file = path.join(fragments, name);
    const seeded = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(seeded, /WORKFLOW_SCREEN_/);
    assert.match(seeded, new RegExp(`brainstorm-option-${index + 1}`));
    assert.match(seeded, /Required disclosure/);
  }
  const brief = fs.readFileSync(path.join(workflowDir, 'worker-brief.md'), 'utf8');
  assert.doesNotMatch(brief, /workflow\.mjs" validate|workflow\.mjs" report/);
  assert.match(brief, /Edit exactly[^]*solutions\.screen-1\.html/);
  assert.match(brief, /brand identity anchors/i);
  assert.match(brief, /Brand mode: `preserve`/);
  assert.match(brief, /## Craft floor/);
  assert.match(brief, /Treat the supplied tokens\.css and components\.css as authoritative/);
  assert.match(brief, /Read-only app screen corpus/);
  assert.match(brief, /Borrow, combine, or adapt whichever patterns improve this task/);
  assert.match(brief, /screens\/reference\.html/);
  assert.doesNotMatch(brief, /Every screen must retain:[^\n]*Reference-only account value/);
  assert.match(brief, /## Work by looking/);
  assert.match(brief, /workflow\.mjs" look --run-dir [^\n]* --option <N>/);
  assert.match(brief, /solutions\.option-3\.css/);

  // Every option gets its own brief, so each can be authored by its own worker.
  assert.equal(prepared.optionBriefFiles.length, 3);
  for (const [index, file] of prepared.optionBriefFiles.entries()) {
    const option = index + 1;
    const other = option === 1 ? 2 : 1;
    assert.equal(path.basename(file), `worker-brief.option-${option}.md`);
    const optionBrief = fs.readFileSync(file, 'utf8');
    const editable = optionBrief.slice(
      optionBrief.indexOf('Edit exactly these prepared files'),
      optionBrief.indexOf('Read-only for you'),
    );
    assert.match(editable, new RegExp(`solutions\\.screen-${option}\\.html`));
    assert.match(editable, new RegExp(`solutions\\.option-${option}\\.css`));
    assert.doesNotMatch(editable, new RegExp(`solutions\\.screen-${other}\\.html|solutions\\.option-${other}\\.css|captions`));
    assert.match(optionBrief, new RegExp(`workflow\\.mjs" look --run-dir [^\\n]* --option ${option}\\n`));
    assert.match(optionBrief, new RegExp(`scope every rule under \`\\.brainstorm-option-${option}\``));
    assert.match(optionBrief, /## Your direction/);
    assert.match(optionBrief, /## Craft floor/);
    assert.match(optionBrief, /CAPTION_TITLE: 方案 [ABC]: /);
    assert.match(optionBrief, /Every screen must retain: "Required disclosure"/);
    assert.doesNotMatch(optionBrief, /workflow\.mjs" validate|workflow\.mjs" assemble/);
    assert.equal(fs.readFileSync(path.join(fragments, `solutions.option-${option}.css`), 'utf8').trim(), '');
  }
  const preparedContract = JSON.parse(fs.readFileSync(path.join(workflowDir, 'generation-contract.json'), 'utf8'));
  assert.equal(preparedContract.version, 4);
  assert.equal(preparedContract.primarySourceRole, 'content-authority');
  assert.deepEqual(preparedContract.referenceTemplates, ['screens/reference.html']);
  assert.ok(fs.existsSync(path.join(fragments, 'solutions.base.css')));
  const captionsFile = path.join(fragments, 'solutions.captions.json');
  const captions = JSON.parse(fs.readFileSync(captionsFile, 'utf8'))
    .map((caption, index) => ({
      title: caption.title.replace('待命名', '证据优先'),
      subtitle: caption.subtitle.replaceAll('待填写', '保留真实数据并强化风险决策'),
      recommended: index === 1,
      archetype: caption.archetype,
    }));
  assert.deepEqual(
    captions.map((caption) => caption.archetype),
    preparedContract.archetypes.map((entry) => entry.id),
    'prepare must seed each caption with its assigned archetype',
  );
  fs.writeFileSync(captionsFile, `${JSON.stringify(captions, null, 2)}\n`);
  const optionStyles = (option) => path.join(fragments, `solutions.option-${option}.css`);
  fs.writeFileSync(optionStyles(1), '.brainstorm-option-1 .decision-summary { border: 1px solid var(--fixture-divider); }\n');
  fs.writeFileSync(optionStyles(2), '.brainstorm-option-2 .performance-evidence { border: 1px solid var(--fixture-divider); }\n');
  fs.writeFileSync(optionStyles(3), `
.brainstorm-option-3 .risk-evidence { box-shadow: 0 0 0 2px var(--fixture-divider); }
.brainstorm-option-3 .decision-summary,
.brainstorm-option-3 .performance-evidence,
.brainstorm-option-3 .risk-evidence { background: transparent; }
`);

  const topLevelBodyChild = (text, classToken) => {
    const body = text.match(/<main class="fixture-page-body"[^>]*>/);
    assert.ok(body, 'missing page body');
    const tags = [...text.slice(body.index + body[0].length).matchAll(/<\/?div\b[^>]*>/g)];
    let depth = 0;
    let start = null;
    for (const tag of tags) {
      const absolute = body.index + body[0].length + tag.index;
      if (!tag[0].startsWith('</')) {
        if (depth === 0) start = absolute;
        depth += 1;
      } else {
        depth -= 1;
        if (depth === 0 && start !== null) {
          const end = absolute + tag[0].length;
          const child = text.slice(start, end);
          if (new RegExp(`class="[^"]*\\b${classToken}\\b`).test(child)) return { start, end, child };
          start = null;
        }
      }
    }
    throw new Error(`missing top-level child containing ${classToken}`);
  };
  const moveAnchorBefore = (file, anchor, before) => {
    const text = fs.readFileSync(file, 'utf8');
    const moving = topLevelBodyChild(text, anchor);
    const target = topLevelBodyChild(text, before);
    assert.ok(moving.start > target.start, `${anchor} must start after ${before} in the fixture`);
    const without = `${text.slice(0, moving.start)}${text.slice(moving.end)}`;
    fs.writeFileSync(file, `${without.slice(0, target.start)}${moving.child}\n\n    ${without.slice(target.start)}`);
  };
  moveAnchorBefore(path.join(fragments, 'solutions.screen-2.html'), 'performance-evidence', 'decision-summary');
  moveAnchorBefore(path.join(fragments, 'solutions.screen-3.html'), 'risk-evidence', 'decision-summary');

  const referenceFile = path.join(temporary, 'wld-design-profile/screens/reference.html');
  const referenceTemplate = fs.readFileSync(referenceFile, 'utf8');
  fs.appendFileSync(referenceFile, '\n<!-- reference drift -->\n');
  const driftedReference = run(['assemble', ...common], 2);
  assert.equal(driftedReference.status, 'error');
  assert.match(driftedReference.message, /contract source changed after prepare: screens\/reference\.html/);
  fs.writeFileSync(referenceFile, referenceTemplate);

  const assembled = run(['assemble', ...common]);
  assert.equal(assembled.status, 'assembled');
  assert.equal(assembled.artifacts.length, 1);
  const solutionFile = path.join(info.screenDir, 'solutions.html');
  const canonical = fs.readFileSync(solutionFile, 'utf8');
  assert.match(canonical, /^<!DOCTYPE html>/);
  assert.match(canonical, /<meta charset="UTF-8">/);

  const finalScreen = path.join(fragments, 'solutions.screen-3.html');
  const validFinalScreen = fs.readFileSync(finalScreen, 'utf8');
  fs.writeFileSync(finalScreen, '<div class="fixture-page"></div>\n<div class="fixture-page"></div>\n');
  const invalidBoundary = run(['assemble', ...common], 2);
  assert.equal(invalidBoundary.status, 'error');
  assert.match(invalidBoundary.message, /exactly one \.fixture-page root/);
  assert.equal(fs.readFileSync(solutionFile, 'utf8'), canonical, 'transactional assembly must preserve all outputs');
  fs.writeFileSync(finalScreen, validFinalScreen);
  run(['assemble', ...common]);

  fs.appendFileSync(solutionFile, '\n<!-- direct screen edit -->\n');
  const drifted = run(['validate', ...common, '--allow-browser-unavailable'], 1);
  assert.equal(drifted.status, 'blocked');
  assert.ok(drifted.findings.some((finding) => finding.code === 'assembled-drift'));

  run(['assemble', ...common]);
  const contentFile = path.join(fragments, 'solutions.screen-1.html');
  const completeContent = fs.readFileSync(contentFile, 'utf8');
  fs.writeFileSync(contentFile, completeContent.replace('Required disclosure', 'Optional note'));
  run(['assemble', ...common]);
  const missingRequired = run(['validate', ...common, '--allow-browser-unavailable'], 1);
  assert.equal(missingRequired.status, 'blocked');
  assert.ok(missingRequired.findings.some((finding) => finding.code === 'required-text'));
  // The authoring worker sees the same finding from its own look, named for its option.
  const lookedMissing = run(['look', ...common, '--option', '1']);
  assert.ok(lookedMissing.blocking.some((finding) => (
    finding.code === 'required-text' && /option 1 is missing "Required disclosure"/.test(finding.message)
  )));
  fs.writeFileSync(contentFile, completeContent);
  run(['assemble', ...common]);
  const passed = run(['validate', ...common]);
  assert.equal(passed.status, 'passed');
  assert.ok(passed.browser.every((item) => item.status === 'passed'));
  assert.ok(passed.browser.every((item) => fs.existsSync(item.screenshot)));
  assert.ok(passed.browser.every((item) => fs.existsSync(item.blindScreenshot)));
  assert.ok(Array.isArray(passed.craftWarnings));

  // look renders one option alone at 2x, from its own fragments only.
  const looked = run(['look', ...common, '--option', '2']);
  assert.equal(looked.status, 'looked');
  assert.equal(looked.option, 2);
  assert.deepEqual(looked.blocking, []);
  assert.equal(looked.screenshot, path.join(fs.realpathSync(workflowDir), 'renders', 'solutions.option-2.look.png'));
  const lookSize = pngSize(looked.screenshot);
  assert.ok(lookSize.width >= 2 * 375 && lookSize.width < 2 * 520, `look width ${lookSize.width} should frame one phone at 2x`);
  assert.ok(lookSize.height >= 2 * 812, `look height ${lookSize.height} should hold the whole phone at 2x`);
  const lookPage = fs.readFileSync(path.join(workflowDir, 'looks', 'solutions.option-2.html'), 'utf8');
  assert.match(lookPage, /\.brainstorm-option-2 \.performance-evidence/);
  assert.doesNotMatch(lookPage, /\.brainstorm-option-1 |\.brainstorm-option-3 /);
  assert.match(lookPage, /\.brand-hero \{ font-weight: 600; \}/, 'a look includes the read-only base styles');
  assert.deepEqual(fs.readdirSync(info.screenDir), ['solutions.html'], 'a look never writes into the screen directory');
  const served = await fetch(`${info.url}/look/solutions/solutions.option-2.html`);
  assert.equal(served.status, 200);
  const servedPage = await served.text();
  assert.match(servedPage, /data-bs-frame/);
  assert.doesNotMatch(servedPage, /<preview-chrome\b/);
  assert.doesNotMatch(servedPage, /annotate\.js|live-reload\.js/);
  assert.equal((await fetch(`${info.url}/look/solutions/missing.html`)).status, 404);
  // The look route takes two plain names; anything else is not a look and is refused elsewhere.
  for (const escaping of [
    '/look/solutions/..%2F..%2F..%2Fserver-info.json',
    '/look/..%2Fsolutions/solutions.option-2.html',
    '/look/solutions/looks%2Fsolutions.option-2.html',
    '/look/Solutions/solutions.option-2.html',
    '/look/solutions/solutions.option-2.json',
  ]) {
    const status = (await fetch(`${info.url}${escaping}`)).status;
    assert.ok([403, 404].includes(status), `${escaping} must not be served (got ${status})`);
  }
  // A browser that cannot render is "unavailable", not a finding for the worker to fix,
  // and it leaves no earlier screenshot behind to be mistaken for this look.
  const noBrowser = run(['look', ...common, '--option', '2', '--chrome', '/usr/bin/true'], 1);
  assert.equal(noBrowser.status, 'unavailable');
  assert.equal(noBrowser.screenshot, null);
  assert.match(noBrowser.reason, /browser could not render this look/);
  assert.ok(!fs.existsSync(looked.screenshot));
  const lookWithoutOption = run(['look', ...common], 2);
  assert.match(lookWithoutOption.message, /look requires --option from 1 to 3/);
  const lookOutOfRange = run(['look', ...common, '--option', '4'], 2);
  assert.match(lookOutOfRange.message, /--option must be an integer from 1 to 3/);

  // An option's rules must stay under its own root, or they would reach its peers.
  const scopedStyles = fs.readFileSync(optionStyles(1), 'utf8');
  fs.appendFileSync(optionStyles(1), '\n.decision-summary { margin: 0; }\n');
  const leakedLook = run(['look', ...common, '--option', '1']);
  assert.ok(leakedLook.blocking.some((finding) => (
    finding.code === 'option-style-scope' && /unscoped: \.decision-summary/.test(finding.message)
  )));
  assert.deepEqual(run(['look', ...common, '--option', '2']).blocking, [], 'a peer\'s leak is not this option\'s finding');
  // An unclosed rule would swallow the next option's styles once the fragments are joined.
  fs.writeFileSync(optionStyles(1), `${scopedStyles}\n.brainstorm-option-1 .risk-evidence { margin: 0;\n`);
  assert.ok(run(['look', ...common, '--option', '1']).blocking.some((finding) => finding.code === 'option-style-syntax'));
  run(['assemble', ...common]);
  const unclosed = run(['validate', ...common, '--allow-browser-unavailable'], 1);
  assert.ok(unclosed.findings.some((finding) => finding.code === 'option-style-syntax' && finding.screen === 1));
  fs.writeFileSync(optionStyles(1), `${scopedStyles}\n.decision-summary { margin: 0; }\n`);
  run(['assemble', ...common]);
  const leaked = run(['validate', ...common, '--allow-browser-unavailable'], 1);
  assert.ok(leaked.findings.some((finding) => finding.code === 'option-style-scope' && finding.screen === 1));
  fs.writeFileSync(optionStyles(1), scopedStyles);
  run(['assemble', ...common]);

  const unresolvedStyles = path.join(fragments, 'solutions.styles.css');
  const validStyles = fs.readFileSync(unresolvedStyles, 'utf8');
  fs.appendFileSync(unresolvedStyles, '\n.brainstorm-option-1 .decision-summary { background: var(--missing-surface); }\n');
  run(['assemble', ...common]);
  const unresolvedToken = run(['validate', ...common, '--allow-browser-unavailable'], 1);
  assert.equal(unresolvedToken.status, 'blocked');
  assert.ok(unresolvedToken.findings.some((finding) => finding.code === 'unresolved-css-variable'));
  fs.writeFileSync(unresolvedStyles, validStyles);
  run(['assemble', ...common]);
  const repassed = run(['validate', ...common]);
  assert.equal(repassed.status, 'passed');

  const exploreCommon = ['--run-dir', info.runDir, '--stage', 'brand-exploration'];
  const explored = run([
    'prepare', ...exploreCommon,
    '--kind', 'solutions',
    '--approach', 'rework',
    '--brand-mode', 'explore',
    '--template', 'decision.html',
    '--output', 'brand-exploration.html:3',
  ]);
  assert.equal(explored.status, 'prepared');
  const exploreDir = path.join(info.stateDir, 'workflow/stages/brand-exploration');
  const exploreContract = JSON.parse(fs.readFileSync(path.join(exploreDir, 'generation-contract.json'), 'utf8'));
  assert.equal(exploreContract.brandMode, 'explore');
  const exploreBrief = fs.readFileSync(path.join(exploreDir, 'worker-brief.md'), 'utf8');
  assert.match(exploreBrief, /Brand mode: `explore`/);
  assert.match(exploreBrief, /Anti-convergence \(rut exclusion\)/);

  // Reroll re-prepares the same stage with fresh non-repeating archetypes.
  const firstExploreArchetypes = exploreContract.archetypes.map((entry) => entry.id);
  const rerolled = run([
    'prepare', ...exploreCommon,
    '--kind', 'solutions',
    '--approach', 'rework',
    '--brand-mode', 'explore',
    '--reroll',
    '--template', 'decision.html',
    '--output', 'brand-exploration.html:2',
  ]);
  assert.equal(rerolled.status, 'prepared');
  assert.equal(rerolled.outputs[0].screenCount, 2);
  assert.equal(rerolled.rerollCount, 1);
  assert.equal(rerolled.archetypes.length, 2);
  assert.equal(rerolled.optionBriefFiles.length, 2);
  for (const stale of ['fragments/brand-exploration.option-3.css', 'fragments/brand-exploration.screen-3.html', 'worker-brief.option-3.md']) {
    assert.ok(!fs.existsSync(path.join(exploreDir, stale)), `reroll must clear ${stale}`);
  }
  for (const id of firstExploreArchetypes) {
    assert.ok(!rerolled.archetypes.includes(id), `reroll repeated ${id}`);
  }

  const selected = run(['select', ...common, '--choice', '2']);
  assert.equal(selected.status, 'selected');
  assert.equal(selected.choice, 2);
  const selection = JSON.parse(fs.readFileSync(path.join(workflowDir, 'selection.json'), 'utf8'));
  const selectedStyles = fs.readFileSync(selection.styles.absolute, 'utf8');
  assert.match(selectedStyles, /\.brand-hero/);
  assert.match(selectedStyles, /\.brainstorm-option-2/);
  assert.doesNotMatch(selectedStyles, /\.brainstorm-option-1|\.brainstorm-option-3/, 'the handoff carries only the chosen option');

  const composeCommon = ['--run-dir', info.runDir, '--stage', 'new-screen-solutions'];
  const composed = run([
    'prepare', ...composeCommon,
    '--kind', 'solutions',
    '--approach', 'compose',
    '--template', 'decision.html',
    '--output', 'new-screen-solutions.html:3',
  ]);
  const composeFragments = path.join(
    info.stateDir,
    'workflow/stages/new-screen-solutions/fragments',
  );
  const composedPrimary = composed.contextSources.find((source) => source.primary);
  assert.ok(composedPrimary.absolute.endsWith('/screens/decision.html'));
  assert.equal(composedPrimary.role, 'design-reference');
  assert.ok(composed.contextSources.some((source) => (
    source.absolute.endsWith('/screens/reference.html') && source.role === 'design-reference'
  )));
  assert.match(
    fs.readFileSync(path.join(composeFragments, 'new-screen-solutions.screen-1.html'), 'utf8'),
    /class="fixture-page brainstorm-option-1">\s*<!-- WORKFLOW_SCREEN_1/,
  );
  assert.match(
    fs.readFileSync(path.join(composeFragments, 'new-screen-solutions.styles.css'), 'utf8'),
    /\.brand-hero/,
    'the analogue\'s styles stay in the fragment every option shares',
  );
  assert.equal(composed.optionBriefFiles.length, 3);
  assert.match(fs.readFileSync(composed.optionBriefFiles[1], 'utf8'), /new-screen-solutions\.option-2\.css/);

  const blankComposeCommon = ['--run-dir', info.runDir, '--stage', 'blank-page-solutions'];
  const blankComposed = run([
    'prepare', ...blankComposeCommon,
    '--kind', 'solutions',
    '--approach', 'compose',
    '--output', 'blank-page-solutions.html:3',
  ]);
  const blankComposeDir = path.join(
    info.stateDir,
    'workflow/stages/blank-page-solutions',
  );
  const blankComposeFragments = path.join(blankComposeDir, 'fragments');
  const blankContract = JSON.parse(fs.readFileSync(path.join(blankComposeDir, 'generation-contract.json'), 'utf8'));
  assert.equal(blankContract.template, null);
  assert.equal(blankContract.templateSha256, null);
  assert.equal(blankComposed.contextSources.some((source) => source.primary), false);
  assert.ok(blankComposed.contextSources.some((source) => (
    fs.realpathSync(source.absolute) === fs.realpathSync(path.join(temporary, 'wld-design-profile/PROFILE.md'))
  )));
  assert.equal(blankComposed.contextSources.filter((source) => source.role === 'design-reference').length, 2);
  for (const [index, name] of [
    'blank-page-solutions.screen-1.html',
    'blank-page-solutions.screen-2.html',
    'blank-page-solutions.screen-3.html',
  ].entries()) {
    const file = path.join(blankComposeFragments, name);
    assert.match(fs.readFileSync(file, 'utf8'), new RegExp(`WORKFLOW_SCREEN_${index + 1}`));
    // Three intentional alternatives, not three copies: the compose path is
    // meant to produce distinct layouts, and the visual-overlap check reads
    // the rendered signature rather than the markup.
    const composed = [
      '<section class="decision-summary" style="font-size: 32px">新页面方案 1</section>',
      '<section class="decision-summary">新页面方案 2</section><section class="risk-evidence">补充</section>',
      '<section style="background: transparent">新页面方案 3</section>',
    ][index];
    fs.writeFileSync(file, `<div class="fixture-page">
  <preview-chrome variant="inner" title="新页面"></preview-chrome>
  <main class="fixture-page-body">${composed}</main>
</div>\n`);
  }
  const blankCaptionsFile = path.join(blankComposeFragments, 'blank-page-solutions.captions.json');
  const blankArchetypes = JSON.parse(fs.readFileSync(blankCaptionsFile, 'utf8'))
    .map((caption) => caption.archetype);
  fs.writeFileSync(
    blankCaptionsFile,
    `${JSON.stringify([
      { title: '方案 A', subtitle: '全新页面方向 A', recommended: false, archetype: blankArchetypes[0] },
      { title: '方案 B', subtitle: '全新页面方向 B', recommended: true, archetype: blankArchetypes[1] },
      { title: '方案 C', subtitle: '全新页面方向 C', recommended: false, archetype: blankArchetypes[2] },
    ], null, 2)}\n`,
  );
  run(['assemble', ...blankComposeCommon]);
  const blankValidation = run(['validate', ...blankComposeCommon]);
  assert.equal(blankValidation.status, 'passed');
  run(['select', ...blankComposeCommon, '--choice', '2']);

  // Default solution output count is 2 when --output is omitted (verified in a fresh run),
  // and computed-style craft checks catch nested cards, low contrast, flat hierarchy,
  // monotonous spacing, and tiny tap targets in real Chrome.
  const craftCommon = ['--run-dir', info.runDir, '--stage', 'craft-checks'];
  const craftPrepared = run([
    'prepare', ...craftCommon,
    '--kind', 'solutions',
    '--approach', 'compose',
    '--diversity-mode', 'ux',
    '--output', 'craft-checks.html:2',
  ]);
  assert.equal(craftPrepared.outputs[0].screenCount, 2);
  const craftFragments = path.join(info.stateDir, 'workflow/stages/craft-checks/fragments');
  const craftCaptionsFile = path.join(craftFragments, 'craft-checks.captions.json');
  const craftArchetypes = JSON.parse(fs.readFileSync(craftCaptionsFile, 'utf8')).map((c) => c.archetype);
  fs.writeFileSync(craftCaptionsFile, `${JSON.stringify([
    { title: '方案 A', subtitle: '工艺告警测试', recommended: true, archetype: craftArchetypes[0] },
    { title: '方案 B', subtitle: '严重低对比阻断测试', recommended: false, archetype: craftArchetypes[1] },
  ], null, 2)}\n`);
  fs.writeFileSync(path.join(craftFragments, 'craft-checks.screen-1.html'), `<div class="fixture-page">
  <preview-chrome variant="inner" title="Craft"></preview-chrome>
  <main class="fixture-page-body" style="display:flex;flex-direction:column;gap:12px;">
    <div style="background:#ffffff;border:1px solid rgba(0,0,0,0.12);border-radius:12px;padding:12px;">
      <div style="background:#f5f5f5;border:1px solid rgba(0,0,0,0.12);border-radius:8px;padding:12px;min-height:60px;">Nested card</div>
    </div>
    <div style="font-size:14px;">Block 2</div>
    <div style="font-size:14px;">Block 3</div>
    <div style="font-size:14px;">Block 4</div>
    <div style="font-size:14px;"><button style="width:28px;height:24px;padding:0;">Tiny</button></div>
  </main>
</div>\n`);
  fs.writeFileSync(path.join(craftFragments, 'craft-checks.screen-2.html'), `<div class="fixture-page">
  <preview-chrome variant="inner" title="Contrast"></preview-chrome>
  <main class="fixture-page-body">
    <div style="background:#ffffff;color:#e5e5e5;font-size:14px;">Unreadable faint text</div>
  </main>
</div>\n`);
  run(['assemble', ...craftCommon]);
  const craftValidated = run(['validate', ...craftCommon], 1);
  assert.equal(craftValidated.status, 'blocked');
  const warningCodes = new Set(craftValidated.craftWarnings.map((w) => w.code));
  assert.ok(warningCodes.has('nested-cards'), `expected nested-cards in ${[...warningCodes]}`);
  assert.ok(warningCodes.has('flat-type-hierarchy'), `expected flat-type-hierarchy in ${[...warningCodes]}`);
  assert.ok(warningCodes.has('monotonous-spacing'), `expected monotonous-spacing in ${[...warningCodes]}`);
  assert.ok(warningCodes.has('tap-target-size'), `expected tap-target-size in ${[...warningCodes]}`);
  assert.ok(
    craftValidated.findings.some((f) => f.code === 'browser-contract' && /low contrast text/.test(f.message)),
    'severe contrast (< 2.5:1) must block validation',
  );

  const previewCommon = ['--run-dir', info.runDir, '--stage', 'profile-preview'];
  const visualReference = path.join(temporary, 'wld-design-profile/design-system/visual-reference.png');
  fs.copyFileSync(path.join(BRAINSTORM_DIR, 'profile/design-system/visual-reference.png'), visualReference);
  const preview = run([
    'prepare', ...previewCommon,
    '--kind', 'screen', '--template', 'decision.html', '--output', 'preview.html:1',
  ]);
  assert.equal(preview.status, 'prepared');
  assert.equal(preview.outputs[0].screenCount, 1);
  assert.equal(preview.optionBriefFiles, null);
  assert.equal(preview.outputs[0].fragments.optionStyles, undefined);
  const previewBrief = fs.readFileSync(preview.workerBriefFile, 'utf8');
  assert.match(previewBrief, /workflow\.mjs" look --run-dir [^\n]* --stage "profile-preview"\n/);
  const previewLook = run(['look', ...previewCommon]);
  assert.equal(previewLook.status, 'looked');
  assert.equal(previewLook.option, 1);
  assert.ok(preview.contextSources.some((source) => source.absolute === fs.realpathSync(visualReference) && source.role === 'design-reference'));
  run(['assemble', ...previewCommon]);
  const previewValidation = run(['validate', ...previewCommon]);
  assert.equal(previewValidation.status, 'passed');

  const obsoleteFlow = run([
    'prepare', '--run-dir', info.runDir, '--stage', 'obsolete-flow',
    '--kind', 'flow', '--output', 'flow.html:2',
  ], 2);
  assert.match(obsoleteFlow.message, /--kind must be solutions or screen/);

  const obsoletePromotion = run([
    'prepare', '--run-dir', info.runDir, '--stage', 'obsolete-promotion',
    '--kind', 'screen', '--template', 'decision.html', '--output', 'decision-detail.html:1',
    '--from-stage', 'solutions',
  ], 2);
  assert.match(obsoletePromotion.message, /unknown argument: --from-stage/);

  // A gallery that wraps to a second row must be captured whole, not cut at the window edge.
  const wideCommon = ['--run-dir', info.runDir, '--stage', 'four-up'];
  run([
    'prepare', ...wideCommon,
    '--kind', 'solutions', '--approach', 'compose', '--diversity-mode', 'ux',
    '--output', 'four-up.html:4',
  ]);
  const wideFragments = path.join(info.stateDir, 'workflow/stages/four-up/fragments');
  const wideCaptionsFile = path.join(wideFragments, 'four-up.captions.json');
  fs.writeFileSync(wideCaptionsFile, `${JSON.stringify(
    JSON.parse(fs.readFileSync(wideCaptionsFile, 'utf8')).map((caption, index) => ({
      title: `方案 ${index + 1}`, subtitle: '四方案截图测试', recommended: index === 0, archetype: caption.archetype,
    })),
    null, 2,
  )}\n`);
  for (const option of [1, 2, 3, 4]) {
    fs.writeFileSync(path.join(wideFragments, `four-up.screen-${option}.html`), `<div class="fixture-page brainstorm-option-${option}">
  <preview-chrome variant="inner" title="四方案"></preview-chrome>
  <main class="fixture-page-body"><section class="decision-summary">方案 ${option}</section></main>
</div>\n`);
  }
  run(['assemble', ...wideCommon]);
  const wide = run(['validate', ...wideCommon]);
  const wideCapture = pngSize(wide.browser[0].screenshot);
  assert.ok(wideCapture.height > 2 * 812, `four options wrap to two rows; capture height was ${wideCapture.height}`);
  assert.ok(pngSize(wide.browser[0].blindScreenshot).height > 2 * 812);

  const interactive = run(['report', ...common]);
  assert.equal(interactive.executionMode, 'interactive');
  assert.equal(interactive.looks.byOption['2'], 2, 'a look that could not render is not counted');
  assert.equal(interactive.looks.total, 5);
  assert.equal(interactive.context.byRole['design-reference'].files, 1);
  assert.equal(interactive.context.byRole['content-authority'].files, 1);
  assert.equal(interactive.tokens.totalTokens, null);

  const eventsFile = path.join(temporary, 'codex.events.jsonl');
  fs.writeFileSync(eventsFile, `${JSON.stringify({
    type: 'turn.completed',
    usage: {
      input_tokens: 100,
      cached_input_tokens: 80,
      output_tokens: 20,
      reasoning_output_tokens: 5,
    },
  })}\n`);
  const metered = run(['report', ...common, '--codex-events', eventsFile]);
  assert.equal(metered.executionMode, 'codex-exec');
  assert.equal(metered.tokens.totalTokens, 120);
  assert.equal(metered.tokens.uncachedInputTokens, 20);
  assert.equal(metered.tokens.cacheHitRate, 0.8);

  const defaultRunDir = path.join(temporary, 'default-count-run');
  fs.mkdirSync(path.join(defaultRunDir, 'state'), { recursive: true });
  fs.writeFileSync(path.join(defaultRunDir, 'state/server-info.json'), `${JSON.stringify({
    runDir: defaultRunDir,
    runName: '20261127-105000-default-count',
    profileDir: path.join(temporary, 'wld-design-profile'),
    profileSource: 'workspace',
    url: null,
  }, null, 2)}\n`);
  const defaultPrepared = run([
    'prepare', '--run-dir', defaultRunDir, '--stage', 'solutions',
    '--kind', 'solutions', '--approach', 'compose',
  ]);
  assert.equal(defaultPrepared.status, 'prepared');
  assert.equal(defaultPrepared.outputs.length, 1);
  assert.equal(defaultPrepared.outputs[0].file, 'solutions.html');
  assert.equal(defaultPrepared.outputs[0].screenCount, 3);
  assert.equal(defaultPrepared.archetypes.length, 3);
  // With no preview server, a look still reports what it can check and says it saw nothing.
  const serverless = run(['look', '--run-dir', defaultRunDir, '--stage', 'solutions', '--option', '1'], 1);
  assert.equal(serverless.status, 'unavailable');
  assert.match(serverless.reason, /preview server is not serving this run/);
  assert.ok(serverless.blocking.some((finding) => finding.code === 'unresolved-placeholder'));

  console.log('test-workflow: all checks passed');
} finally {
  await stopServer(server);
  fs.rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
}
