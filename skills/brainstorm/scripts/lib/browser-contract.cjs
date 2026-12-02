const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

function findChrome(explicit) {
  return [
    explicit,
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean).find((candidate) => fs.existsSync(candidate)) || null;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForDevtools(child, timeoutMs) {
  return new Promise((resolve, reject) => {
    let stderr = '';
    const timeout = setTimeout(() => reject(new Error('Chrome DevTools startup timed out')), timeoutMs);
    const finish = (error, value) => {
      clearTimeout(timeout);
      if (error) reject(error);
      else resolve(value);
    };
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) finish(null, match[1]);
    });
    child.once('exit', (code) => finish(new Error(`Chrome exited before DevTools was ready (${code}): ${stderr}`)));
    child.once('error', (error) => finish(error));
  });
}

async function pageTarget(browserUrl, pageUrl, timeoutMs) {
  const endpoint = new URL(browserUrl);
  const base = `http://${endpoint.host}`;
  const opened = await fetch(`${base}/json/new?${encodeURIComponent(pageUrl)}`, { method: 'PUT' });
  if (!opened.ok) throw new Error(`Chrome could not open preview URL (${opened.status})`);
  const target = await opened.json();
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const list = await fetch(`${base}/json/list`).then((response) => response.json());
    const match = list.find((item) => item.id === target.id || item.url === pageUrl);
    if (match?.webSocketDebuggerUrl) return match;
    await delay(50);
  }
  throw new Error('Chrome page target did not become available');
}

function connectCdp(url) {
  const socket = new WebSocket(url);
  const pending = new Map();
  let nextId = 1;
  let exceptionCount = 0;
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') exceptionCount += 1;
    if (!message.id || !pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  });
  const ready = new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', () => reject(new Error('Chrome DevTools WebSocket failed')), { once: true });
  });
  const send = async (method, params = {}) => {
    await ready;
    const id = nextId++;
    const response = new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
    socket.send(JSON.stringify({ id, method, params }));
    return response;
  };
  return { socket, send, exceptionCount: () => exceptionCount };
}

async function waitForLoad(cdp, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const response = await cdp.send('Runtime.evaluate', {
      expression: 'document.readyState',
      returnByValue: true,
    });
    if (response.result?.value === 'complete') return;
    await delay(50);
  }
  throw new Error('Preview page did not finish loading');
}

const WINDOW_WIDTH = 1600;
const WINDOW_HEIGHT = 1300;
const MAX_CAPTURE_HEIGHT = 5000;

/**
 * The preview frame scrolls inside itself, so a page taller than the window
 * (a gallery that wraps to a second row) would be cut off at the window edge.
 * Grow the viewport until the frame's scroller holds everything.
 */
async function fitViewportToFrame(cdp) {
  const response = await cdp.send('Runtime.evaluate', {
    expression: `(() => {
      const scroller = document.querySelector('.frame-main');
      const needed = scroller ? scroller.getBoundingClientRect().top + scroller.scrollHeight : 0;
      return { width: window.innerWidth, height: window.innerHeight, needed: Math.ceil(needed) };
    })()`,
    returnByValue: true,
  });
  const size = response.result?.value;
  if (!size || size.needed <= size.height) return;
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: size.width,
    height: Math.min(MAX_CAPTURE_HEIGHT, size.needed),
    deviceScaleFactor: 1,
    mobile: false,
  });
}

/** Capture one element, with a margin around it, at the given pixel scale. */
async function captureElementPng(cdp, destination, { selector, scale = 2, margin = 16 }) {
  const response = await cdp.send('Runtime.evaluate', {
    expression: `(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
    })()`,
    returnByValue: true,
  });
  const rect = response.result?.value;
  if (!rect || rect.width < 1 || rect.height < 1) throw new Error(`capture target ${selector} is not rendered`);
  const screenshot = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: {
      x: Math.max(0, rect.x - margin),
      y: Math.max(0, rect.y - margin),
      width: rect.width + margin * 2,
      height: rect.height + margin * 2,
      scale,
    },
  });
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, Buffer.from(screenshot.data, 'base64'));
}

async function capturePng(cdp, destination) {
  const layout = await cdp.send('Page.getLayoutMetrics');
  const size = layout.cssContentSize || layout.contentSize;
  const screenshot = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: {
      x: 0,
      y: 0,
      width: Math.max(1, Math.min(2000, Math.ceil(size.width))),
      height: Math.max(1, Math.min(MAX_CAPTURE_HEIGHT, Math.ceil(size.height))),
      scale: 1,
    },
  });
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, Buffer.from(screenshot.data, 'base64'));
}

async function inspectPage({
  url,
  pageClass,
  expectedScreens,
  chromePath,
  screenshotPath,
  blindScreenshotPath,
  elementCapture = null,
  timeoutMs = 20_000,
}) {
  const executable = findChrome(chromePath);
  if (!executable) {
    return { status: 'unavailable', reason: 'Chrome/Chromium was not found', findings: [], craftFindings: [] };
  }
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brainstorm-browser-contract-'));
  const child = spawn(executable, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    `--window-size=${WINDOW_WIDTH},${WINDOW_HEIGHT}`,
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    const browserUrl = await waitForDevtools(child, timeoutMs);
    const target = await pageTarget(browserUrl, url, timeoutMs);
    const cdp = connectCdp(target.webSocketDebuggerUrl);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url });
    await waitForLoad(cdp, timeoutMs);
    const expression = `(() => {
      const exactClass = (token) => [...document.querySelectorAll('[class]')]
        .filter((element) => element.classList.contains(token));
      const visible = (element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
      };
      const inChrome = (element) => Boolean(element.closest('[data-bs-chrome]'));
      const inTabbar = (element) => Boolean(element.closest('[class*="tabbar"], [role="tablist"]'));
      const parseColor = (value) => {
        if (!value || value === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
        const m = value.match(/rgba?\\(\\s*(\\d+(?:\\.\\d+)?)\\s*,\\s*(\\d+(?:\\.\\d+)?)\\s*,\\s*(\\d+(?:\\.\\d+)?)(?:\\s*,\\s*(\\d+(?:\\.\\d+)?))?\\s*\\)/i);
        if (!m) return null;
        return {
          r: Number(m[1]),
          g: Number(m[2]),
          b: Number(m[3]),
          a: m[4] === undefined ? 1 : Number(m[4]),
        };
      };
      const compositeOver = (fg, bg) => {
        const a = fg.a;
        return {
          r: fg.r * a + bg.r * (1 - a),
          g: fg.g * a + bg.g * (1 - a),
          b: fg.b * a + bg.b * (1 - a),
          a: 1,
        };
      };
      const relLuminance = ({ r, g, b }) => {
        const lin = (c) => {
          const s = c / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      };
      const contrastRatio = (c1, c2) => {
        const l1 = relLuminance(c1);
        const l2 = relLuminance(c2);
        const hi = Math.max(l1, l2);
        const lo = Math.min(l1, l2);
        return (hi + 0.05) / (lo + 0.05);
      };
      const effectiveBg = (element, root) => {
        const chain = [];
        let cur = element;
        while (cur && cur.nodeType === 1) {
          chain.push(cur);
          if (cur === root) break;
          cur = cur.parentElement;
        }
        chain.reverse();
        let bg = { r: 255, g: 255, b: 255, a: 1 };
        for (const node of chain) {
          const parsed = parseColor(getComputedStyle(node).backgroundColor);
          if (parsed && parsed.a > 0) bg = compositeOver(parsed, bg);
        }
        return bg;
      };
      const effectiveOpacity = (element, root) => {
        let opacity = 1;
        let cur = element;
        while (cur && cur.nodeType === 1) {
          const o = parseFloat(getComputedStyle(cur).opacity);
          if (!Number.isNaN(o)) opacity *= o;
          if (cur === root) break;
          cur = cur.parentElement;
        }
        return opacity;
      };
      const hasGradientBg = (element, root) => {
        let cur = element;
        while (cur && cur.nodeType === 1) {
          const bgImg = getComputedStyle(cur).backgroundImage;
          if (bgImg && bgImg !== 'none') return true;
          if (cur === root) break;
          cur = cur.parentElement;
        }
        return false;
      };
      const colorDiff = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);

      const phones = exactClass('phone-mockup');
      const phoneScreens = exactClass('phone-screen');
      const pages = exactClass(${JSON.stringify(pageClass)});

      // Coarse "how does this screen read at a glance" signature, measured in
      // the first viewport of each phone. Two options that match on every field
      // present the same layout even when their markup differs.
      const band = (value) => Math.round(value / 60);
      const signature = (root) => {
        const rect = root.getBoundingClientRect();
        const inFirstViewport = (element) => {
          const box = element.getBoundingClientRect();
          return box.top - rect.top < rect.height && box.width > 0 && box.height > 0;
        };
        let focalPx = 0;
        let focalTop = 0;
        let actionTop = -1;
        let actionArea = 0;
        let surfaces = 0;
        for (const element of root.querySelectorAll('*')) {
          const style = getComputedStyle(element);
          if (style.display === 'none' || style.visibility === 'hidden') continue;
          if (!inFirstViewport(element)) continue;
          const box = element.getBoundingClientRect();
          const ownText = [...element.childNodes]
            .filter((node) => node.nodeType === 3)
            .map((node) => node.textContent.trim())
            .join('');
          if (ownText) {
            const size = parseFloat(style.fontSize) || 0;
            if (size > focalPx) {
              focalPx = size;
              focalTop = box.top - rect.top;
            }
          }
          const parentStyle = element.parentElement ? getComputedStyle(element.parentElement) : null;
          if (parentStyle && style.backgroundColor !== parentStyle.backgroundColor
            && style.backgroundColor !== 'rgba(0, 0, 0, 0)') {
            surfaces += 1;
          }
          const isAction = element.tagName === 'BUTTON'
            || style.cursor === 'pointer'
            || /(^|\\s)[\\w-]*btn[\\w-]*(\\s|$)/.test(element.className || '');
          if (isAction && box.width * box.height > actionArea) {
            actionArea = box.width * box.height;
            actionTop = box.top - rect.top;
          }
        }
        return {
          focalPx: Math.round(focalPx / 2) * 2,
          focalBand: band(focalTop),
          actionBand: actionTop < 0 ? -1 : band(actionTop),
          surfaces,
          blocks: root.children.length,
        };
      };

      // Computed-style craft checks per rendered screen.
      const inspectCraft = (root, screenIndex) => {
        const findings = [];
        const screen = screenIndex + 1;
        const elements = [...root.querySelectorAll('*')].filter((el) => !inChrome(el) && visible(el));

        // 1. Nested cards: enclosed box-like surface inside another enclosed box-like surface.
        const isCardLike = (el) => {
          if (el === root) return false;
          if (['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'SVG', 'IMG', 'LABEL', 'SPAN'].includes(el.tagName)) {
            return false;
          }
          if (el.getAttribute('role') === 'button') return false;
          const cls = typeof el.className === 'string' ? el.className : '';
          if (/(^|\\s)[\\w-]*(?:btn|badge|tag|pill|chip|tab|nav|bar|header|footer)[\\w-]*(\\s|$)/i.test(cls)) {
            return false;
          }
          const box = el.getBoundingClientRect();
          if (box.width < 140 || box.height < 48) return false;
          const style = getComputedStyle(el);
          const bg = parseColor(style.backgroundColor);
          const parentBg = el.parentElement ? effectiveBg(el.parentElement, root) : { r: 255, g: 255, b: 255, a: 1 };
          const selfBg = bg && bg.a > 0 ? compositeOver(bg, parentBg) : parentBg;
          const distinctBg = Boolean(bg && bg.a >= 0.2 && colorDiff(selfBg, parentBg) >= 12);
          const bTop = parseFloat(style.borderTopWidth) || 0;
          const bRight = parseFloat(style.borderRightWidth) || 0;
          const bBottom = parseFloat(style.borderBottomWidth) || 0;
          const bLeft = parseFloat(style.borderLeftWidth) || 0;
          const borderColor = parseColor(style.borderTopColor);
          const hasFullBorder = bTop >= 1 && bRight >= 1 && bBottom >= 1 && bLeft >= 1
            && Boolean(borderColor && borderColor.a >= 0.08);
          const hasShadow = style.boxShadow && style.boxShadow !== 'none';
          const radius = parseFloat(style.borderTopLeftRadius) || 0;
          const pad = Math.min(
            parseFloat(style.paddingTop) || 0,
            parseFloat(style.paddingLeft) || 0,
          );
          return (distinctBg || hasFullBorder || hasShadow) && (radius >= 4 || pad >= 10);
        };
        const cardSet = new Set(elements.filter(isCardLike));
        let nestedCardCount = 0;
        for (const el of cardSet) {
          let ancestor = el.parentElement;
          while (ancestor && ancestor !== root) {
            if (cardSet.has(ancestor)) {
              nestedCardCount += 1;
              break;
            }
            ancestor = ancestor.parentElement;
          }
        }
        if (nestedCardCount > 0) {
          findings.push({
            code: 'nested-cards',
            severity: 'warning',
            screen,
            message: \`screen \${screen}: detected \${nestedCardCount} nested card container(s) inside another card surface; flatten hierarchy with spacing or hairline dividers\`,
          });
        }

        // 2. Low contrast & gray-on-color on visible text nodes (skipping gradient/image backgrounds).
        let lowContrastHits = 0;
        let grayOnColorHits = 0;
        const fontSizes = [];
        for (const el of elements) {
          const ownText = [...el.childNodes]
            .filter((node) => node.nodeType === 3)
            .map((node) => node.textContent.trim())
            .join('');
          if (!ownText) continue;
          const style = getComputedStyle(el);
          const size = parseFloat(style.fontSize) || 0;
          if (size >= 8) fontSizes.push(size);
          if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
          if (inTabbar(el) && Boolean(el.closest('[class*="inactive"]'))) continue;
          const opacity = effectiveOpacity(el, root);
          if (opacity < 0.05) continue;
          if (hasGradientBg(el, root)) continue;
          const fgParsed = parseColor(style.color);
          if (!fgParsed) continue;
          const bg = effectiveBg(el, root);
          const fg = compositeOver({ ...fgParsed, a: fgParsed.a * opacity }, bg);
          const ratio = contrastRatio(fg, bg);
          const weight = parseInt(style.fontWeight, 10) || 400;
          const isLarge = size >= 24 || (size >= 18.66 && weight >= 600);
          const minRatio = isLarge ? 3.0 : 4.5;
          const bgChroma = Math.max(bg.r, bg.g, bg.b) - Math.min(bg.r, bg.g, bg.b);
          const fgChroma = Math.max(fg.r, fg.g, fg.b) - Math.min(fg.r, fg.g, fg.b);
          const fgMidGray = fgChroma <= 12 && fg.r >= 70 && fg.r <= 200;
          const snippet = ownText.slice(0, 24);
          if (bgChroma >= 24 && fgMidGray && ratio < 4.5 && grayOnColorHits < 2) {
            grayOnColorHits += 1;
            findings.push({
              code: 'gray-on-color',
              severity: 'warning',
              screen,
              message: \`screen \${screen}: muted gray text "\${snippet}" on colored surface (contrast \${ratio.toFixed(2)}:1); tint from surface hue or foreground\`,
            });
          } else if (ratio < minRatio && lowContrastHits < 3) {
            lowContrastHits += 1;
            findings.push({
              code: 'low-contrast',
              severity: ratio < 2.5 ? 'error' : 'warning',
              screen,
              message: \`screen \${screen}: low contrast text "\${snippet}" (\${ratio.toFixed(2)}:1, target >= \${minRatio}:1)\`,
            });
          }
        }

        // 3. Flat type hierarchy: focal text vs median body text < 1.25x.
        if (fontSizes.length >= 3) {
          const sorted = [...fontSizes].sort((a, b) => a - b);
          const median = sorted[Math.floor(sorted.length / 2)];
          const max = sorted[sorted.length - 1];
          if (median > 0 && max / median < 1.25) {
            findings.push({
              code: 'flat-type-hierarchy',
              severity: 'warning',
              screen,
              message: \`screen \${screen}: flat type hierarchy (max \${Math.round(max)}px vs median \${Math.round(median)}px, ratio \${(max / median).toFixed(2)}x < 1.25x)\`,
            });
          }
        }

        // 4. Monotonous spacing: >= 4 sibling blocks with identical vertical gaps.
        const flowCandidates = [root, ...root.children].filter((node) => node && !inChrome(node) && visible(node));
        for (const container of flowCandidates) {
          const kids = [...container.children].filter((child) => {
            if (inChrome(child) || !visible(child)) return false;
            const pos = getComputedStyle(child).position;
            return pos !== 'fixed' && pos !== 'absolute';
          });
          if (kids.length < 5) continue;
          const gaps = [];
          for (let i = 1; i < kids.length; i += 1) {
            const gap = Math.round(kids[i].getBoundingClientRect().top - kids[i - 1].getBoundingClientRect().bottom);
            if (gap >= 2) gaps.push(gap);
          }
          if (gaps.length >= 4 && Math.max(...gaps) - Math.min(...gaps) <= 1) {
            findings.push({
              code: 'monotonous-spacing',
              severity: 'warning',
              screen,
              message: \`screen \${screen}: \${gaps.length} consecutive block gaps are all ~\${gaps[0]}px; vary tight group spacing vs generous section breaks\`,
            });
            break;
          }
        }

        // 5. Tap target size: primary/button controls under 44px on mobile (skipping inherited bottom tabbar chrome).
        let smallTapHits = 0;
        for (const el of elements) {
          if (inTabbar(el)) continue;
          const style = getComputedStyle(el);
          const cls = typeof el.className === 'string' ? el.className : '';
          const isButtonLike = el.tagName === 'BUTTON'
            || el.getAttribute('role') === 'button'
            || /(^|\\s)[\\w-]*btn[\\w-]*(\\s|$)/i.test(cls);
          if (!isButtonLike) continue;
          const box = el.getBoundingClientRect();
          if ((box.width < 44 || box.height < 44) && smallTapHits < 2) {
            smallTapHits += 1;
            const label = (el.textContent || '').trim().slice(0, 20) || el.tagName.toLowerCase();
            findings.push({
              code: 'tap-target-size',
              severity: 'warning',
              screen,
              message: \`screen \${screen}: tap target "\${label}" is \${Math.round(box.width)}x\${Math.round(box.height)}px (mobile target >= 44px)\`,
            });
          }
        }

        return findings;
      };

      const craftFindings = pages.flatMap((page, index) => inspectCraft(page, index));

      return {
        screenSignatures: pages.map(signature),
        craftFindings,
        characterSet: document.characterSet,
        title: document.title,
        phones: phones.map((element) => {
          const rect = element.getBoundingClientRect();
          return { width: rect.width, height: rect.height, visible: visible(element) };
        }),
        phoneScreens: phoneScreens.map((element) => ({
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
          visible: visible(element),
        })),
        pages: pages.length,
        expandedChrome: document.querySelectorAll('[data-bs-chrome]').length,
        previewChrome: document.querySelectorAll('preview-chrome').length,
        replacementCharacters: (document.body.innerText.match(/\uFFFD/g) || []).length,
      };
    })()`;
    const response = await cdp.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    const metrics = response.result?.value;
    if (!metrics) throw new Error('Chrome did not return preview metrics');
    if (screenshotPath && elementCapture) {
      await captureElementPng(cdp, screenshotPath, elementCapture);
    } else if (screenshotPath) {
      await fitViewportToFrame(cdp);
      await capturePng(cdp, screenshotPath);
    }
    if (blindScreenshotPath) {
      await cdp.send('Runtime.evaluate', {
        expression: `(() => {
          const style = document.createElement('style');
          style.id = '__bs-blind-capture';
          style.textContent = '.phone-caption { display: none !important; }';
          document.head.appendChild(style);
        })()`,
      });
      await capturePng(cdp, blindScreenshotPath);
      await cdp.send('Runtime.evaluate', {
        expression: `document.getElementById('__bs-blind-capture')?.remove()`,
      });
    }
    const findings = [];
    if (String(metrics.characterSet).toUpperCase() !== 'UTF-8') findings.push(`document charset is ${metrics.characterSet}`);
    if (metrics.phones.length !== expectedScreens) findings.push(`expected ${expectedScreens} rendered phones, found ${metrics.phones.length}`);
    if (metrics.phoneScreens.length !== expectedScreens) findings.push(`expected ${expectedScreens} rendered phone screens, found ${metrics.phoneScreens.length}`);
    if (metrics.pages !== expectedScreens) findings.push(`expected ${expectedScreens} rendered page roots, found ${metrics.pages}`);
    if (metrics.expandedChrome < expectedScreens || metrics.previewChrome !== 0) findings.push('preview chrome did not expand for every screen');
    if (metrics.phones.some((phone) => !phone.visible || phone.width < 250 || phone.height < 500)) findings.push('one or more phone frames have invalid rendered dimensions');
    if (metrics.phoneScreens.some((screen) => !screen.visible || screen.scrollWidth > screen.clientWidth + 2)) findings.push('one or more phone screens overflow horizontally');
    if (metrics.replacementCharacters > 0) findings.push('rendered text contains Unicode replacement characters');
    if (cdp.exceptionCount() > 0) findings.push(`preview raised ${cdp.exceptionCount()} runtime exception(s)`);
    const craftFindings = Array.isArray(metrics.craftFindings) ? metrics.craftFindings : [];
    for (const item of craftFindings) {
      if (item.severity === 'error') findings.push(item.message);
    }
    cdp.socket.close();
    return {
      status: findings.length === 0 ? 'passed' : 'failed',
      findings,
      craftFindings,
      metrics,
      screenshot: screenshotPath || null,
      blindScreenshot: blindScreenshotPath || null,
    };
  } catch (error) {
    return { status: 'failed', findings: [error.message], craftFindings: [], metrics: null };
  } finally {
    try { child.kill('SIGTERM'); } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

module.exports = { findChrome, inspectPage };
