/**
 * @file   .claude/hooks/command-guard.mjs
 * @module claude
 * @brief  The command guard: a PreToolUse hook that enforces the command rules of CLAUDE.md.
 *
 * Responsibility: reads the hook's JSON from stdin and refuses (exit code 2, one line on stderr
 *                 that says what to do instead) a Bash or PowerShell command that chains commands
 *                 (&&, ||, ;, |, a lone &, or more than one command line outside quotes; a heredoc
 *                 is one command only when it is the only one), runs `git worktree`, force-pushes
 *                 (--force*, -f, a +refspec), rewrites history (filter-branch, filter-repo,
 *                 replace), and an Agent/Task call with isolation "worktree". A shell started
 *                 from the command (bash -c, powershell -Command, cmd /c) is read the same way.
 *                 A command it cannot read reliably (an open quote, a heredoc without its end,
 *                 an encoded command) is refused too: it fails closed. Everything else passes.
 * Depends on:     node (no packages); Windows and Linux
 * Used by:        .claude/settings.json (hooks, PreToolUse); tested by apps/server/src/commandGuard.test.ts
 * Spec:           CLAUDE.md "Command guard"
 */

const UNBALANCED = 'The command has an open quote or heredoc, so it cannot be checked: fix the quoting and run one command.';
const MULTILINE = 'Run one command per tool call: put one command on one line (one heredoc is fine), then call again for the next.';
const WORKTREE = 'Git worktrees are not allowed here: work in this checkout, on a branch.';
const REWRITE = 'Force-push and history rewrites are not allowed: push normally, or fix it with a new branch.';
const AGENT = 'An agent may not use worktree isolation here: start it without isolation.';
const ENCODED = 'An encoded command cannot be checked: pass the command as plain text, one command per call.';
const chain = (token) => `Run one command per tool call: no "${token}" outside quotes; call each command on its own.`;

const WRAPPERS = new Set(['env', 'command', 'sudo', 'time', 'exec', 'nohup', 'nice', 'builtin']);
const GIT_OPTION_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace']);
const BASH_SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);
const POWERSHELLS = new Set(['powershell', 'pwsh']);

// ---- scanning: one pass over the text, outside quotes -------------------------------------

const flush = (s) => {
  if (s.word !== null) s.words.push(s.word);
  s.word = null;
};
const add = (s, text) => {
  s.word = (s.word ?? '') + text;
};

// A quoted part: appended to the current word, without its quotes. PowerShell doubles a quote
// to write it; in double quotes the escape character takes the next one.
function quoted(s, q) {
  const { cmd, ps } = s;
  s.word ??= '';
  let j = s.i + 1;
  while (j < cmd.length) {
    const ch = cmd[j];
    if (ch === q && ps && cmd[j + 1] === q) {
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

// A newline outside quotes ends the command line: only a heredoc's text and blanks may follow.
function newline(s) {
  flush(s);
  s.i += 1;
  const problem = s.docs.length > 0 ? readDocs(s) : null;
  if (problem) return problem;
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

// A separator that chains commands: ; | || && (a lone & through ampersand).
function operator(s, c) {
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
function scan(cmd, ps) {
  const s = { cmd, ps, i: 0, words: [], word: null, docs: [] };
  while (s.i < cmd.length) {
    const problem = step(s);
    if (problem) return { problem, words: [] };
  }
  flush(s);
  return { problem: null, words: s.words };
}

// ---- reading the words of one command ------------------------------------------------------

const baseName = (word) => word.replace(/^.*[\\/]/, '').replace(/\.exe$/i, '').toLowerCase();

// The first word that is the command: after VAR=value words and wrappers (env, sudo, ...).
function commandIndex(words) {
  let k = 0;
  while (k < words.length) {
    const w = words[k];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w) || WRAPPERS.has(baseName(w)) || (k > 0 && w.startsWith('-'))) k += 1;
    else break;
  }
  return k;
}

function pushProblem(args) {
  const forced = args.some((a) => /^--force/.test(a) || /^-[A-Za-z]*f[A-Za-z]*$/.test(a) || a.startsWith('+'));
  return forced ? REWRITE : null;
}

function gitProblem(args) {
  let j = 0;
  while (j < args.length && args[j].startsWith('-')) j += GIT_OPTION_WITH_VALUE.has(args[j]) ? 2 : 1;
  const sub = args[j];
  if (sub === 'worktree') return WORKTREE;
  if (sub === 'filter-branch' || sub === 'filter-repo' || sub === 'replace') return REWRITE;
  return sub === 'push' ? pushProblem(args.slice(j + 1)) : null;
}

// A shell started from the command: its script is read the same way (one level of depth each).
function shellProblem(name, args, depth) {
  if (BASH_SHELLS.has(name)) {
    const at = args.findIndex((a) => /^-[a-z]*c[a-z]*$/.test(a));
    return at === -1 || at + 1 >= args.length ? null : analyze(args[at + 1], false, depth + 1);
  }
  if (POWERSHELLS.has(name)) {
    const at = args.findIndex((a) => /^-(c|command)$/i.test(a));
    if (args.some((a) => /^-e(nc|ncodedcommand)?$/i.test(a))) return ENCODED;
    return at === -1 ? null : analyze(args.slice(at + 1).join(' '), true, depth + 1);
  }
  if (name === 'cmd') {
    const at = args.findIndex((a) => /^\/[ck]$/i.test(a));
    return at === -1 ? null : analyze(args.slice(at + 1).join(' '), false, depth + 1);
  }
  return null;
}

function inspect(words, depth) {
  const k = commandIndex(words);
  if (k >= words.length) return null;
  const name = baseName(words[k]);
  const args = words.slice(k + 1);
  if (name === 'git') return gitProblem(args);
  if (name === 'git-filter-repo') return REWRITE;
  return depth < 3 ? shellProblem(name, args, depth) : null;
}

function analyze(command, ps, depth = 0) {
  const { problem, words } = scan(command, ps);
  return problem ?? inspect(words, depth);
}

// ---- the hook ---------------------------------------------------------------------------

function decide(input) {
  const tool = input?.tool_name;
  const args = input?.tool_input ?? {};
  if (tool === 'Bash' || tool === 'PowerShell') {
    return typeof args.command === 'string' ? analyze(args.command, tool === 'PowerShell') : null;
  }
  if (tool === 'Agent' || tool === 'Task') return args.isolation === 'worktree' ? AGENT : null;
  return null;
}

function main(text) {
  let reason;
  try {
    reason = decide(JSON.parse(text));
  } catch {
    reason = 'The hook could not read the tool call, so it refuses it: run one command per call.';
  }
  if (reason) {
    process.stderr.write(`${reason}\n`);
    process.exitCode = 2;
  }
}

let text = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  text += chunk;
});
process.stdin.on('end', () => main(text));
