/**
 * @file   .claude/hooks/command-scan.mjs
 * @module claude
 * @brief  The command guard's scanner: the words of a shell command, outside quotes.
 *
 * Responsibility: one pass over the text of a Bash or PowerShell command (`scan`): quotes removed,
 *                 here-strings and heredocs read as data, comments skipped. It stops at the first
 *                 thing that chains commands (&&, ||, ;, |, a lone &, a second command line) or
 *                 that it cannot read reliably (an open quote, a heredoc without its end) and says
 *                 which, as one line that tells what to do instead. In split mode (`scan(cmd, ps,
 *                 true)`) a chain is not a problem: its commands come back as `commands`, one list of
 *                 words each, for the guard to judge (read-only chains pass). The text of every command
 *                 substitution, `$(...)` (outside single quotes, inside double quotes too) and a pair
 *                 of backticks (Bash only), is returned as `subs` for the guard to judge as command
 *                 lines of their own (kit v0.53.0). No decision about what the words mean: that is
 *                 ./command-guard.mjs.
 * Depends on:     node (no packages)
 * Used by:        ./command-guard.mjs; tested through apps/server/src/commandGuard.test.ts
 * Spec:           CLAUDE.md "Command guard"
 */

const UNBALANCED = 'The command has an open quote or heredoc, so it cannot be checked: fix the quoting and run one command.';
const MULTILINE = 'Run one command per tool call: put one command on one line (one heredoc is fine), then call again for the next.';
const UNCLOSED = 'The command has an unclosed command substitution, so it cannot be checked: fix it and run one command.';
const chain = (token) => `Run one command per tool call: no "${token}" outside quotes; call each command on its own.`;

// ---- scanning: one pass over the text, outside quotes -------------------------------------

const flush = (s) => {
  if (s.word !== null) s.words.push(s.word);
  s.word = null;
};
const add = (s, text) => {
  s.word = (s.word ?? '') + text;
};

// Where the "(" of a "$(" at `open` closes: the index of its ")", or -1. Parentheses inside quotes
// do not count; nested substitutions count as the text they are.
function closeParen(cmd, open) {
  let depth = 0;
  let q = null;
  for (let j = open; j < cmd.length; j += 1) {
    const ch = cmd[j];
    if (q) {
      if (ch === '\\' && q === '"') j += 1;
      else if (ch === q) q = null;
    } else if (ch === "'" || ch === '"') q = ch;
    else if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) return j;
    }
  }
  return -1;
}

// A command substitution at the cursor, "$(...)" (Bash and PowerShell) or a pair of backticks (Bash
// only; for PowerShell the backtick is the escape): its text is kept for the guard to judge as a
// command line of its own (kit v0.53.0), the word gets a placeholder and the cursor passes it.
// Returns the index after it, 0 where there is none, -1 where it is not closed.
function substitution(s, at) {
  const { cmd, ps } = s;
  const dollar = cmd[at] === '$' && cmd[at + 1] === '(';
  if (!dollar && !(cmd[at] === '`' && !ps)) return 0;
  const close = dollar ? closeParen(cmd, at + 1) : cmd.indexOf('`', at + 1);
  if (close === -1) return -1;
  s.subs.push(cmd.slice(at + (dollar ? 2 : 1), close));
  s.word = (s.word ?? '') + '$()';
  return close + 1;
}

// A quoted part: appended to the current word, without its quotes. PowerShell doubles a quote
// to write it; in double quotes the escape character takes the next one and a command
// substitution still runs (in single quotes it does not).
function quoted(s, q) {
  const { cmd, ps } = s;
  s.word ??= '';
  let j = s.i + 1;
  while (j < cmd.length) {
    const ch = cmd[j];
    const after = q === '"' && ch !== (ps ? '`' : '\\') ? substitution(s, j) : 0;
    if (after === -1) return UNCLOSED;
    if (after > 0) {
      j = after;
    } else if (ch === q && ps && cmd[j + 1] === q) {
      s.word += q;
      j += 2;
    } else if (ch === q) {
      s.i = j + 1;
      return null;
    } else if (q === '"' && ch === (ps ? '`' : '\\') && j + 1 < cmd.length) {
      s.word += cmd[j + 1];
      j += 2;
    } else {
      s.word += ch;
      j += 1;
    }
  }
  return UNBALANCED;
}

// A PowerShell here-string, @' ... '@ or @" ... "@: its text is data, not commands.
function hereString(s) {
  const q = s.cmd[s.i + 1];
  const start = s.cmd.indexOf('\n', s.i + 2);
  const end = s.cmd.indexOf(`\n${q}@`, s.i + 2);
  if (start === -1 || end === -1) return UNBALANCED;
  add(s, s.cmd.slice(start + 1, end));
  s.i = end + 3;
  return null;
}
const startsHereString = (s) =>
  s.ps && s.cmd[s.i] === '@' && (s.cmd[s.i + 1] === "'" || s.cmd[s.i + 1] === '"') && /^\r?\n/.test(s.cmd.slice(s.i + 2));

// The escape character outside quotes takes the next one; before a newline it joins the lines.
function escape(s) {
  const next = s.cmd[s.i + 1];
  if (next === undefined) {
    s.i += 1;
  } else if (next === '\n') {
    s.i += 2;
  } else if (next === '\r' && s.cmd[s.i + 2] === '\n') {
    s.i += 3;
  } else {
    add(s, next);
    s.i += 2;
  }
  return null;
}

// The end word of a heredoc from position j: quotes and backslashes are dropped; it ends at a
// space or an operator. `open` is true when a quote was never closed.
function endWord(cmd, start) {
  let j = start;
  let delim = '';
  let q = null;
  for (; j < cmd.length; j += 1) {
    const ch = cmd[j];
    if (q) {
      if (ch === q) q = null;
      else delim += ch;
    } else if (ch === "'" || ch === '"') q = ch;
    else if (ch === '\\') continue;
    else if (/[\s;|&<>()]/.test(ch)) break;
    else delim += ch;
  }
  return { delim, j, open: q !== null };
}

// <<WORD, <<-WORD, <<'WORD': remember the end word; the text up to it is read at the next newline.
function heredoc(s) {
  const { cmd } = s;
  let j = s.i + 2;
  const strip = cmd[j] === '-';
  if (strip) j += 1;
  while (cmd[j] === ' ' || cmd[j] === '\t') j += 1;
  const word = endWord(cmd, j);
  if (word.open || word.delim === '') return UNBALANCED;
  s.docs.push({ delim: word.delim, strip });
  flush(s);
  s.i = word.j;
  return null;
}
const startsHeredoc = (s) => !s.ps && s.cmd.startsWith('<<', s.i) && s.cmd[s.i + 2] !== '<';

// The text of each pending heredoc, up to its end word. Not found: fail closed.
function readDocs(s) {
  for (const { delim, strip } of s.docs) {
    let found = false;
    while (!found && s.i < s.cmd.length) {
      const nl = s.cmd.indexOf('\n', s.i);
      const line = s.cmd.slice(s.i, nl === -1 ? s.cmd.length : nl).replace(/\r$/, '');
      s.i = nl === -1 ? s.cmd.length : nl + 1;
      found = (strip ? line.replace(/^\t+/, '') : line) === delim;
    }
    if (!found) return UNBALANCED;
  }
  s.docs = [];
  return null;
}

// The end of one command of a chain (split mode): its words are kept, the next command starts empty.
function endCommand(s) {
  flush(s);
  if (s.words.length > 0) s.commands.push(s.words);
  s.words = [];
}

// A newline outside quotes ends the command line: only a heredoc's text and blanks may follow
// (in split mode the next line is the next command).
function newline(s) {
  flush(s);
  s.i += 1;
  const problem = s.docs.length > 0 ? readDocs(s) : null;
  if (problem) return problem;
  if (s.split) {
    endCommand(s);
    return null;
  }
  if (/\S/.test(s.cmd.slice(s.i))) return MULTILINE;
  s.i = s.cmd.length;
  return null;
}

// A lone & chains (background) unless it is part of a redirection (2>&1, &>f) or, in PowerShell,
// the call operator at the start (& git ...).
function ampersand(s) {
  const { cmd, i } = s;
  if (cmd[i + 1] === '&') return chain('&&');
  if (cmd[i - 1] === '>' || cmd[i - 1] === '<' || cmd[i + 1] === '>') {
    add(s, '&');
    s.i += 1;
    return null;
  }
  if (s.ps && s.words.length === 0 && s.word === null) {
    s.i += 1;
    return null;
  }
  return chain('&');
}

// A lone & that is not a separator: part of a redirection, or PowerShell's call operator at the start.
const keepsAmpersand = (s, c) =>
  c === '&' &&
  (s.cmd[s.i - 1] === '>' || s.cmd[s.i - 1] === '<' || s.cmd[s.i + 1] === '>' || (s.ps && s.words.length === 0 && s.word === null));

// A separator that chains commands: ; | || && (a lone & through ampersand). In split mode it ends
// the command and the next one starts.
function operator(s, c) {
  if (s.split && !keepsAmpersand(s, c)) {
    endCommand(s);
    s.i += c !== ';' && s.cmd[s.i + 1] === c ? 2 : 1;
    return null;
  }
  if (c === ';') return chain(';');
  if (c === '|') return chain(s.cmd[s.i + 1] === '|' ? '||' : '|');
  return ampersand(s);
}

function step(s) {
  const c = s.cmd[s.i];
  if (c === '\n') return newline(s);
  if (c === ' ' || c === '\t' || c === '\r') {
    flush(s);
    s.i += 1;
    return null;
  }
  if (c === '#' && s.word === null) {
    const nl = s.cmd.indexOf('\n', s.i);
    s.i = nl === -1 ? s.cmd.length : nl;
    return null;
  }
  return stepText(s, c);
}

function stepText(s, c) {
  const after = substitution(s, s.i);
  if (after === -1) return UNCLOSED;
  if (after > 0) {
    s.i = after;
    return null;
  }
  if (c === "'" || c === '"') return quoted(s, c);
  if (c === (s.ps ? '`' : '\\')) return escape(s);
  if (startsHereString(s)) return hereString(s);
  if (startsHeredoc(s)) return heredoc(s);
  if (c === ';' || c === '|' || c === '&') return operator(s, c);
  add(s, c);
  s.i += 1;
  return null;
}

// The words of the command, quotes removed, or the reason it cannot go on.
export function scan(cmd, ps, split = false) {
  const s = { cmd, ps, split, i: 0, words: [], word: null, docs: [], subs: [], commands: [] };
  while (s.i < cmd.length) {
    const problem = step(s);
    if (problem) return { problem, words: [], commands: [], subs: [] };
  }
  endCommand(s);
  const words = s.commands[0] ?? [];
  return { problem: null, words, commands: s.commands, subs: s.subs };
}
