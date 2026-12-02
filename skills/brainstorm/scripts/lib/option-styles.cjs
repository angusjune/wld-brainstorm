'use strict';

/**
 * Per-option styles for a multi-option solutions stage.
 *
 * Each option owns one style fragment so its authoring worker can build and
 * render it alone, in parallel with its peers. That only holds if an option's
 * rules cannot reach another option, so every rule in an option fragment must
 * be scoped under that option's root class.
 */

const fs = require('fs');
const path = require('path');

const OPTION_CLASS_PREFIX = 'brainstorm-option-';
const MAX_REPORTED_SELECTORS = 5;
// At-rules whose block holds ordinary style rules.
const RULE_CONTAINER_AT_RULE = /^@(?:media|supports|container|layer|starting-style)\b/i;
// At-rules that declare a page-global name, and ones that are global outright.
const NAMED_GLOBAL_AT_RULE = /^@(?:(?:-webkit-)?keyframes|property|counter-style)\b/i;
const GLOBAL_AT_RULE = /^@(?:import|font-face)\b/i;

function optionClass(option) {
  return `${OPTION_CLASS_PREFIX}${option}`;
}

function optionStyleNames(output) {
  return output.fragments.optionStyles || [];
}

function readStyle(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : '';
}

/** Editable CSS: the shared fragment plus every option fragment, or one option's. */
function variantStyles(fragmentDir, output, option = null) {
  const names = optionStyleNames(output);
  const selected = option === null ? names : names.filter((_, index) => index === option - 1);
  return [output.fragments.styles, ...selected]
    .map((name) => readStyle(path.join(fragmentDir, name)))
    .filter(Boolean)
    .join('\n\n');
}

/** Everything a page needs: read-only base styles, then the editable CSS. */
function composedStyles(fragmentDir, output, option = null) {
  return [
    readStyle(path.join(fragmentDir, output.fragments.baseStyles)),
    variantStyles(fragmentDir, output, option),
  ].filter(Boolean).join('\n\n');
}

// Strings and comments are removed in one pass, in source order, so a comment
// marker inside a string (or a quote inside a comment) is never misread.
const STRING_OR_COMMENT = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\*[\s\S]*?\*\//g;

function stripCommentsAndStrings(css) {
  return css.replace(STRING_OR_COMMENT, (match) => (match.startsWith('/*') ? ' ' : '""'));
}

/**
 * Why a fragment cannot be safely joined to the next one, or null. Fragments
 * are concatenated, so an unclosed block, comment, or string in one option
 * would swallow the rules of the option after it.
 */
function syntaxProblem(css) {
  const stripped = stripCommentsAndStrings(css);
  if (stripped.includes('/*')) return 'a comment is never closed';
  if (/["']/.test(stripped.replaceAll('""', ''))) return 'a string is never closed';
  let depth = 0;
  for (const char of stripped) {
    if (char === '{') depth += 1;
    else if (char === '}') depth -= 1;
    if (depth < 0) return 'a closing brace has no opening brace';
  }
  return depth === 0 ? null : `${depth} block(s) are never closed`;
}

function topLevelRules(css) {
  const rules = [];
  let depth = 0;
  let statementStart = 0;
  let prelude = '';
  let bodyStart = 0;
  for (let index = 0; index < css.length; index += 1) {
    const char = css[index];
    if (char === '{') {
      if (depth === 0) {
        prelude = css.slice(statementStart, index).trim();
        bodyStart = index + 1;
      }
      depth += 1;
    } else if (char === '}') {
      depth = Math.max(0, depth - 1);
      if (depth === 0) {
        rules.push({ prelude, body: css.slice(bodyStart, index) });
        statementStart = index + 1;
      }
    } else if (char === ';' && depth === 0) {
      const statement = css.slice(statementStart, index).trim();
      if (statement) rules.push({ prelude: statement, body: null });
      statementStart = index + 1;
    }
  }
  return rules;
}

function splitSelectorList(prelude) {
  const selectors = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < prelude.length; index += 1) {
    const char = prelude[index];
    if (char === '(' || char === '[') depth += 1;
    else if (char === ')' || char === ']') depth = Math.max(0, depth - 1);
    else if (char === ',' && depth === 0) {
      selectors.push(prelude.slice(start, index));
      start = index + 1;
    }
  }
  selectors.push(prelude.slice(start));
  return selectors.map((selector) => selector.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

/** The leftmost compound selector, with everything inside parentheses removed. */
function leadingCompound(selector) {
  let depth = 0;
  let compound = '';
  for (const char of selector) {
    if (char === '(' || char === '[') depth += 1;
    else if (char === ')' || char === ']') depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      if (/[\s>+~]/.test(char)) break;
      compound += char;
    }
  }
  return compound;
}

/**
 * Selectors and global at-rules in `css` that could reach beyond the given
 * option. A selector is scoped only when its leftmost compound carries the
 * option's root class: the class inside `:not()`, `:is()` or `:has()`, or
 * further right in the selector, still matches other options. Names declared
 * by `@keyframes`, `@property` and `@counter-style` are page-global, so they
 * must carry the option's class name; `@import` and `@font-face` always are.
 */
function unscopedSelectors(css, option) {
  const name = optionClass(option);
  const rootClass = new RegExp(`\\.${name}(?![\\w-])`);
  const collect = (text) => topLevelRules(text).flatMap((rule) => {
    const { prelude } = rule;
    if (!prelude.startsWith('@')) {
      if (rule.body === null) return [];
      return splitSelectorList(prelude).filter((selector) => !rootClass.test(leadingCompound(selector)));
    }
    if (/^@scope\b/i.test(prelude)) {
      const scopeStart = prelude.match(/^@scope\s*\(([^)]*)\)/i)?.[1] || '';
      const starts = splitSelectorList(scopeStart);
      const scoped = starts.length > 0 && starts.every((selector) => rootClass.test(leadingCompound(selector)));
      return scoped ? [] : [prelude];
    }
    if (RULE_CONTAINER_AT_RULE.test(prelude)) return rule.body === null ? [] : collect(rule.body);
    if (NAMED_GLOBAL_AT_RULE.test(prelude)) return prelude.includes(name) ? [] : [prelude];
    if (GLOBAL_AT_RULE.test(prelude)) return [prelude.replace(/\s+/g, ' ')];
    return [];
  });
  return [...new Set(collect(stripCommentsAndStrings(css)))];
}

function listed(values) {
  const shown = values.slice(0, MAX_REPORTED_SELECTORS).join(' | ');
  return values.length > MAX_REPORTED_SELECTORS
    ? `${shown} (+${values.length - MAX_REPORTED_SELECTORS} more)`
    : shown;
}

/** Findings for each option fragment that could affect another option. */
function optionScopeFindings(fragmentDir, output, onlyOption = null) {
  return optionStyleNames(output)
    .map((name, index) => ({ name, option: index + 1 }))
    .filter(({ option }) => onlyOption === null || option === onlyOption)
    .flatMap(({ name, option }) => {
      const css = readStyle(path.join(fragmentDir, name));
      const problem = syntaxProblem(css);
      if (problem) {
        return [{
          code: 'option-style-syntax',
          screen: option,
          message: `${name} is not complete CSS (${problem}); it would break the styles of the option after it`,
        }];
      }
      const offenders = unscopedSelectors(css, option);
      if (offenders.length === 0) return [];
      return [{
        code: 'option-style-scope',
        screen: option,
        message: `${name} must start every selector with .${optionClass(option)} and put ${optionClass(option)} in every @keyframes or @property name; unscoped: ${listed(offenders)}`,
      }];
    });
}

module.exports = {
  OPTION_CLASS_PREFIX,
  composedStyles,
  optionClass,
  optionScopeFindings,
  optionStyleNames,
  syntaxProblem,
  unscopedSelectors,
  variantStyles,
};
