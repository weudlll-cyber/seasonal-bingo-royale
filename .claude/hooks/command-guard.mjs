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
 *                 replace), an Agent/Task call with isolation "worktree", and the EnterWorktree
 *                 tool. A shell started from the command (bash -c, powershell -Command, cmd /c) is
 *                 read the same way, and so is the text of a command substitution, `$(...)` or
 *                 backticks (kit v0.53.0). A command it cannot read reliably (an open quote, a heredoc
 *                 without its end, an encoded command) is refused too: it fails closed.
 *                 Everything else passes. The reading of the text is ./command-scan.mjs.
 * Depends on:     ./command-scan.mjs; node (no packages); Windows and Linux
 * Used by:        .claude/settings.json (hooks, PreToolUse); tested by apps/server/src/commandGuard.test.ts
 * Spec:           CLAUDE.md "Command guard"
 */
import { scan } from './command-scan.mjs';

const WORKTREE = 'Git worktrees are not allowed here: work in this checkout, on a branch.';
const REWRITE = 'Force-push and history rewrites are not allowed: push normally, or fix it with a new branch.';
const AGENT = 'An agent may not use worktree isolation here: start it without isolation.';
const ENCODED = 'An encoded command cannot be checked: pass the command as plain text, one command per call.';

const WRAPPERS = new Set(['env', 'command', 'sudo', 'time', 'exec', 'nohup', 'nice', 'builtin']);
const GIT_OPTION_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace']);
const BASH_SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);
const POWERSHELLS = new Set(['powershell', 'pwsh']);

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

// The text of a command substitution is a command line of its own: a chain, `git worktree` or a
// force-push inside `$(...)` or backticks is refused like outside (nested ones through analyze).
function analyze(command, ps, depth = 0) {
  const { problem, words, subs } = scan(command, ps);
  if (problem) return problem;
  if (depth < 3) {
    for (const sub of subs) {
      const found = analyze(sub, ps, depth + 1);
      if (found) return found;
    }
  }
  return inspect(words, depth);
}

// ---- the hook ---------------------------------------------------------------------------

function decide(input) {
  const tool = input?.tool_name;
  const args = input?.tool_input ?? {};
  if (tool === 'Bash' || tool === 'PowerShell') {
    return typeof args.command === 'string' ? analyze(args.command, tool === 'PowerShell') : null;
  }
  if (tool === 'Agent' || tool === 'Task') return args.isolation === 'worktree' ? AGENT : null;
  if (tool === 'EnterWorktree') return WORKTREE;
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
