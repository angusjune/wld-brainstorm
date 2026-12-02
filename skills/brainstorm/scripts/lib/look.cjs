'use strict';

/**
 * `look`: render one screen of a stage alone and capture it at 2x.
 *
 * An authoring worker cannot judge placement, weight, or finish from CSS. This
 * gives it the picture, plus the mechanical findings for that one screen, as
 * often as it needs while it works. It reads only that screen's fragments and
 * writes only workflow state, so several workers can look at the same time.
 */

const fs = require('fs');
const path = require('path');
const browser = require('./browser-contract.cjs');
const { appendSessionEvent, EVENTS } = require('./session-telemetry.cjs');
const {
  assembleDocument,
  assertScreenFragment,
  extractTemplateParts,
  presentationContent,
  solutionQualityReport,
  unresolvedCssVariables,
  validateDocument,
} = require('./workflow-contract.cjs');
const {
  composedStyles,
  optionScopeFindings,
  optionStyleNames,
  variantStyles,
} = require('./option-styles.cjs');
const { assertSources, loadPrepared, runQa } = require('./prepared-stage.cjs');

const CAPTURE_TARGET = '.phone-mockup';
const CAPTURE_SCALE = 2;
const SERVER_PROBE_TIMEOUT_MS = 5_000;

function resolveOption(output, requested) {
  if (requested === undefined) {
    if (output.screenCount > 1) throw new Error(`look requires --option from 1 to ${output.screenCount}`);
    return 1;
  }
  if (!Number.isInteger(requested) || requested < 1 || requested > output.screenCount) {
    throw new Error(`--option must be an integer from 1 to ${output.screenCount}`);
  }
  return requested;
}

/** Findings are computed on a one-screen page; name the option the worker owns. */
function forOption(findings, option) {
  return findings.map(({ code, message }) => ({
    code,
    message: String(message).replace(/\bscreen 1\b/g, `option ${option}`),
  }));
}

function staticFindings({ contract, profileDir, paths, output, option, screen, html, lookName }) {
  const document = validateDocument({
    text: html,
    expectedText: html,
    output: { file: lookName, screenCount: 1 },
    pageClass: contract.profile.pageClass,
    requiredText: contract.requiredTextPerScreen,
  });
  const assets = (contract.requiredAssetsPerScreen || [])
    .filter((asset) => !screen.includes(asset))
    .map((asset) => ({ code: 'required-asset', message: `screen 1 is missing ${asset}` }));
  const ownStyles = variantStyles(paths.fragmentDir, output, optionStyleNames(output).length ? option : null);
  const rework = contract.kind === 'solutions' && contract.approach === 'rework';
  const quality = rework
    ? solutionQualityReport({
      sourceContent: extractTemplateParts(
        fs.readFileSync(path.join(profileDir, 'screens', contract.template), 'utf8'),
      ).content,
      screens: [screen],
      styles: ownStyles,
      brandMode: contract.brandMode || 'preserve',
      brandIdentitySelectors: contract.brandIdentitySelectors || [],
      diversitySelectors: [],
      knownCssVariables: contract.knownCssVariables || [],
    }).findings
    : unresolvedCssVariables(
      composedStyles(paths.fragmentDir, output, optionStyleNames(output).length ? option : null),
      contract.knownCssVariables || [],
    ).map((variable) => ({
      code: 'unresolved-css-variable',
      message: `styles reference undefined ${variable} without a fallback`,
    }));
  return [
    ...document.findings,
    ...assets,
    ...quality,
    ...optionScopeFindings(paths.fragmentDir, output, option),
  ];
}

function qaFindings(qa) {
  if (qa.parserError) return { blocking: [{ code: 'qa-gate', message: qa.parserError }], warnings: [] };
  const all = (qa.files || []).flatMap((file) => file.findings || []);
  const pick = (severity) => all
    .filter((finding) => finding.severity === severity)
    .map((finding) => ({ code: finding.code || 'qa-gate', message: finding.message }));
  return { blocking: pick('error'), warnings: pick('warning') };
}

async function previewReachable(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(SERVER_PROBE_TIMEOUT_MS) });
    return response.ok;
  } catch {
    return false;
  }
}

async function look({ runDir, stage, option: requestedOption, chromePath, skillDir, pageTemplateFile }) {
  const started = performance.now();
  if (!runDir || !stage) throw new Error('look requires --run-dir and --stage');
  const { paths, info, profileDir, contract } = loadPrepared(runDir, stage);
  assertSources(contract);
  if (contract.outputs.length !== 1) throw new Error('look requires a stage with exactly one output');
  const output = contract.outputs[0];
  const option = resolveOption(output, requestedOption);
  const stem = output.file.slice(0, -'.html'.length);
  const lookName = `${stem}.option-${option}.html`;
  const screenshot = path.join(paths.renderDir, `${stem}.option-${option}.look.png`);
  // Whatever happens next, an earlier look must not be read as this one.
  fs.rmSync(screenshot, { force: true });
  const screenFile = path.join(paths.fragmentDir, output.fragments.screens[option - 1]);
  if (!fs.existsSync(screenFile)) throw new Error(`screen fragment is missing: ${output.fragments.screens[option - 1]}`);
  const screen = fs.readFileSync(screenFile, 'utf8');
  assertScreenFragment(screen, contract.profile.pageClass);
  const html = assembleDocument(
    fs.readFileSync(pageTemplateFile, 'utf8'),
    presentationContent([screen], [{ title: `Option ${option}`, subtitle: 'look' }]),
    composedStyles(paths.fragmentDir, output, optionStyleNames(output).length ? option : null),
  );
  const lookFile = path.join(paths.lookDir, lookName);
  fs.mkdirSync(paths.lookDir, { recursive: true });
  fs.writeFileSync(lookFile, html);

  const qa = qaFindings(runQa(skillDir, profileDir, [lookFile]));
  const fixed = staticFindings({ contract, profileDir, paths, output, option, screen, html, lookName });
  const url = info.url ? new URL(`look/${paths.stage}/${lookName}`, `${info.url}/`).href : null;
  const finish = (result) => {
    const durationMs = Math.round(performance.now() - started);
    appendSessionEvent(paths.stateDir, EVENTS.WORKFLOW_LOOKED, {
      stage: paths.stage,
      option,
      status: result.status,
      blocking: result.blocking.length,
      warnings: result.warnings.length,
      durationMs,
    });
    return { ...result, stage: paths.stage, option, durationMs };
  };
  // Nothing was rendered: report what could be checked without a browser, and
  // say why, so the worker is not asked to fix a failure that is not its own.
  const unavailable = (reason) => finish({
    status: 'unavailable',
    reason,
    screenshot: null,
    blocking: forOption([...fixed, ...qa.blocking], option),
    warnings: forOption(qa.warnings, option),
  });
  if (!url || !(await previewReachable(url))) {
    return unavailable('the preview server is not serving this run; the parent must resume it before a look can render');
  }
  const check = await browser.inspectPage({
    url,
    pageClass: contract.profile.pageClass,
    expectedScreens: 1,
    chromePath,
    screenshotPath: screenshot,
    elementCapture: { selector: CAPTURE_TARGET, scale: CAPTURE_SCALE },
  });
  if (check.status === 'unavailable') return unavailable(check.reason);
  if (!fs.existsSync(screenshot)) {
    return unavailable(`the browser could not render this look: ${(check.findings || []).join('; ') || 'no screenshot was captured'}`);
  }
  const rendered = (check.findings || []).map((message) => ({ code: 'browser-contract', message }));
  const craft = (check.craftFindings || [])
    .filter((finding) => finding.severity === 'warning')
    .map(({ code, message }) => ({ code, message }));
  return finish({
    status: 'looked',
    screenshot,
    blocking: forOption([...fixed, ...qa.blocking, ...rendered], option),
    warnings: forOption([...qa.warnings, ...craft], option),
  });
}

/** How many times each option was rendered for its authoring worker since the stage was last prepared. */
function lookCounts(events, stage) {
  const lastPrepared = events.findLastIndex((event) => (
    event.event === EVENTS.WORKFLOW_PREPARED && event.stage === stage
  ));
  const looks = events.slice(lastPrepared + 1).filter((event) => (
    event.event === EVENTS.WORKFLOW_LOOKED && event.stage === stage && event.status === 'looked'
  ));
  const byOption = looks.reduce((counts, event) => ({
    ...counts,
    [event.option]: (counts[event.option] || 0) + 1,
  }), {});
  return { total: looks.length, byOption };
}

module.exports = { look, lookCounts };
