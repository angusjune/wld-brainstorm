#!/usr/bin/env node

import assert from 'node:assert/strict';

import optionStyles from '../lib/option-styles.cjs';

const { syntaxProblem, unscopedSelectors } = optionStyles;

assert.deepEqual(unscopedSelectors('', 1), []);

assert.deepEqual(
  unscopedSelectors(`
    /* .leak { color: red; } stays a comment */
    .brainstorm-option-2 .card { padding: 16px; }
    .brainstorm-option-2 .card:is(.a, .b), .brainstorm-option-2 .row { gap: 8px; }
    .brainstorm-option-2 .mark::after { content: "} .leak {"; }
  `, 2),
  [],
  'scoped rules, selector functions with commas, and braces inside strings are accepted',
);

assert.deepEqual(
  unscopedSelectors(`
    .card { padding: 16px; }
    .brainstorm-option-2 .row,
    .row--quiet { gap: 8px; }
  `, 2),
  ['.card', '.row--quiet'],
  'each selector in a list must carry the option root',
);

assert.deepEqual(
  unscopedSelectors('.brainstorm-option-1 .card { padding: 16px; }', 2),
  ['.brainstorm-option-1 .card'],
  'another option\'s root does not scope this option',
);

assert.deepEqual(
  unscopedSelectors('.brainstorm-option-12 .card { padding: 16px; }', 1),
  ['.brainstorm-option-12 .card'],
  'the option root must match as a whole class token',
);

assert.deepEqual(
  unscopedSelectors(`
    @keyframes brainstorm-option-3-rise { from { opacity: 0; } to { opacity: 1; } }
    @property --brainstorm-option-3-angle { syntax: "<angle>"; inherits: false; initial-value: 0deg; }
    @layer base, parts;
    @media (prefers-reduced-motion: reduce) {
      .brainstorm-option-3 .sheet { transition: none; }
      .sheet { transition: none; }
    }
    @supports (backdrop-filter: blur(2px)) {
      @media (min-width: 300px) { .glass { opacity: 1; } }
    }
  `, 3),
  ['.sheet', '.glass'],
  'named at-rules carrying the option name pass, and rule-holding at-rules are searched at any depth',
);

assert.deepEqual(
  unscopedSelectors(`
    @keyframes pulse { from { opacity: 0; } to { opacity: 1; } }
    @property --angle { syntax: "<angle>"; inherits: false; initial-value: 0deg; }
    @import url("other.css");
    @font-face { font-family: Mine; src: url(mine.woff2); }
  `, 1),
  ['@keyframes pulse', '@property --angle', '@import url("")', '@font-face'],
  'page-global names must carry the option name, and @import and @font-face are always global',
);

for (const leak of [
  ':not(.brainstorm-option-1) .card',
  ':is(.brainstorm-option-1, .brainstorm-option-2) .card',
  'body:has(.brainstorm-option-1) .card',
  '.phone-slide:has(.brainstorm-option-1) ~ .phone-slide .card',
  '.card .brainstorm-option-1',
]) {
  assert.deepEqual(
    unscopedSelectors(`${leak} { margin: 0; }`, 1),
    [leak],
    `the option root must lead the selector: ${leak}`,
  );
}

assert.deepEqual(
  unscopedSelectors(`
    .fixture-page.brainstorm-option-1 .card { margin: 0; }
    .brainstorm-option-1:has(.pick:checked) .card { margin: 0; }
    .brainstorm-option-1[data-state="open"] > .card { margin: 0; }
    .brainstorm-option-1 .tag::before { content: "/*"; }
    .brainstorm-option-1 .tag::after { content: "*/"; }
  `, 1),
  [],
  'a compound root, a root with :has(), and comment markers inside strings are accepted',
);

assert.deepEqual(
  unscopedSelectors('.brainstorm-option-1 .a::before { content: "/*"; } .leak { margin: 0; } .brainstorm-option-1 .b::after { content: "*/"; }', 1),
  ['.leak'],
  'a comment marker inside a string cannot hide the rule after it',
);

assert.deepEqual(
  unscopedSelectors(`
    @scope (.brainstorm-option-2) { .card { margin: 0; } :scope { padding: 0; } }
    @scope (.card) { .row { margin: 0; } }
  `, 2),
  ['@scope (.card)'],
  '@scope rooted at the option is scoped; @scope rooted elsewhere is not',
);

assert.equal(syntaxProblem('.brainstorm-option-1 .card { margin: 0; }'), null);
assert.equal(syntaxProblem('.brainstorm-option-1 .tag::after { content: "}"; }'), null);
assert.match(syntaxProblem('.brainstorm-option-1 .card { margin: 0;'), /1 block\(s\) are never closed/);
assert.match(syntaxProblem('.brainstorm-option-1 .card { margin: 0; } }'), /closing brace has no opening brace/);
assert.match(syntaxProblem('.brainstorm-option-1 .card { margin: 0; } /* note'), /comment is never closed/);
assert.match(syntaxProblem('.brainstorm-option-1 .tag::after { content: "x; }'), /string is never closed/);

console.log('test-option-styles: all checks passed');
