/**
 * @file   apps/server/src/commandGuard.test.ts
 * @module server
 * @brief  The command guard (.claude/hooks/command-guard.mjs) lets one command through and refuses the rest.
 *
 * Responsibility: runs the hook as Claude Code does (the tool call as JSON on stdin) and checks the
 *                 exit code (0 passes, 2 refuses) and that a refusal says one line on stderr:
 *                 chained commands, git worktree, force-push and history rewrites, an agent with
 *                 worktree isolation, the EnterWorktree tool, the text of $(...) and backticks judged
 *                 as a command line of its own (kit v0.53.0), and what it cannot read (open quotes).
 *                 Quoted separators, one heredoc and a chain of read-only commands pass.
 * Depends on:     node:child_process, vitest
 * Used by:        pnpm test (the server's unit project); CLAUDE.md "Command guard"
 * Spec:           CLAUDE.md "Command guard"
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const HOOK = fileURLToPath(new URL('../../../.claude/hooks/command-guard.mjs', import.meta.url));

// The hook's answer to one stdin text: its exit code and what it wrote to stderr.
const runText = (stdin: string): { code: number | null; reason: string } => {
  const r = spawnSync(process.execPath, [HOOK], { input: stdin, encoding: 'utf8' });
  return { code: r.status, reason: r.stderr };
};
const run = (tool: string, toolInput: Record<string, unknown>) =>
  runText(JSON.stringify({ tool_name: tool, tool_input: toolInput }));
const bash = (command: string) => run('Bash', { command });
const powershell = (command: string) => run('PowerShell', { command });

// A hook process takes about 0.7 s on Windows, and several on a busy machine: more than the
// default 5 s for a test with several of them, or for one under load.
const SLOW = 30_000;

const HEREDOC = "git commit -F - <<'EOF'\nsubject\n\nbody with | ; && 'quote and \"double\nEOF\n";

const ALLOWED = [
  'git status',
  'pnpm test:quiet',
  'node script.js 2>&1',
  'git push origin feat/x',
  'git push -u origin feat/x',
  'git push origin --delete feat/x',
  'git log --format=%h',
  'find . -name x -exec echo {} \\;',
  'grep "a|b" file.txt',
  "grep 'a;b' file.txt",
  'echo "x && y || z"',
  'echo "line one\nline two"',
  'echo git worktree add',
  'echo # a comment; with a semicolon',
  HEREDOC,
  HEREDOC.trimEnd(),
  "cat <<-'END'\n\tindented | ; text\n\tEND\n",
  'bash -c "echo hello"',
  'git -C some/dir status',
  'FOO=1 git status',
  'echo $(date)',
  'echo "$(git rev-parse HEAD)"',
  "echo '$(a; b)'",
  'echo `date`',
];

// Chains of read-only commands pass (owner decision of 2026-12-22).
const READ_ONLY_CHAINS = [
  'git status && git log',
  'git status || git log',
  'git status; git log',
  'git log | head',
  'git status\ngit log',
  'git status &',
  'cat <<EOF\nbody\nEOF\nls',
  'echo "a" && echo "b"',
  'bash -c "echo a; echo b"',
  'sh -c "git log | head"',
  'echo $(git status; git log)',
  'echo "$(git log | head)"',
  'echo `git status && git log`',
  'git diff --stat | wc -l',
  'ls 2>&1 | rg x',
  'git branch --list && git branch -a',
];

const CHAINED = [
  'git status && git push',
  'git status; rm x',
  'git log | tee out.txt',
  'ls > out.txt; ls',
  'ls >> out.txt && ls',
  'git diff --output=x; ls',
  'git branch -D x && git status',
  'echo a && git commit -m x',
  'git status\nrm x',
  'sh -c "git log | sh"',
  'echo $(git status; git push origin x)',
  'echo "$(git log | sh)"',
  'echo `git status && rm x`',
  'echo a && git worktree list',
];

const GIT_RULES = [
  'git worktree add ../x',
  'git worktree list',
  'git -C . worktree prune',
  'git push --force',
  'git push origin main --force-with-lease',
  'git push -f origin x',
  'git push -uf origin x',
  'git push origin +main',
  'git push origin +HEAD:main',
  'git filter-branch --tree-filter x',
  'git filter-repo --path x',
  'git replace a b',
  'bash -c "git worktree add x"',
  'sudo git push --force',
  'echo $(git worktree list)',
  'echo "$(git push --force)"',
  'echo $(echo $(git replace a b))',
];

const UNREADABLE = [
  'echo "abc',
  "echo 'abc",
  "cat <<'EOF'\nno end here\n",
  'echo "a\\"',
  'echo $(date',
  'echo `date',
];

describe('the command guard: what passes', { timeout: SLOW }, () => {
  it.each(ALLOWED)('lets %j through', (command) => {
    expect(bash(command)).toEqual({ code: 0, reason: '' });
  });

  it.each(READ_ONLY_CHAINS)('lets the read-only chain %j through', (command) => {
    expect(bash(command)).toEqual({ code: 0, reason: '' });
  });

  it('lets PowerShell quotes and a here-string through', () => {
    expect(powershell('Get-ChildItem -Path "a;b" -Filter \'x|y\'').code).toBe(0);
    expect(powershell("Write-Output @'\na; b | c && d\n'@").code).toBe(0);
    expect(powershell('& git status').code).toBe(0);
    expect(powershell('git commit -m "it`"s; fine"').code).toBe(0);
  });

  it('lets other tools and an agent without isolation through', () => {
    expect(run('Read', { file_path: 'a; b' }).code).toBe(0);
    expect(run('Agent', { prompt: 'x' }).code).toBe(0);
    expect(run('Task', { isolation: 'none' }).code).toBe(0);
  });
});

describe('the command guard: what it refuses', { timeout: SLOW }, () => {
  it.each([...CHAINED, ...GIT_RULES, ...UNREADABLE])('refuses %j with one line', (command) => {
    const answer = bash(command);
    expect(answer.code).toBe(2);
    expect(answer.reason.trimEnd().split('\n')).toHaveLength(1);
  });

  it('says what to do instead', () => {
    expect(bash('git status && git push').reason).toContain('one command per tool call');
    expect(bash('git worktree add x').reason).toContain('worktrees');
    expect(bash('git push -f').reason).toContain('Force-push');
    expect(bash('echo "abc').reason).toContain('open quote');
  });

  it('refuses the same chains in PowerShell', () => {
    expect(powershell('Get-Date; Get-Date').code).toBe(2);
    expect(powershell('Get-Date | Select-Object Year').code).toBe(2);
    expect(powershell('Get-Date && Get-Date').code).toBe(2);
    expect(powershell('powershell -Command "Get-Date; Get-Date"').code).toBe(2);
    expect(powershell('powershell -EncodedCommand AAAA').code).toBe(2);
    expect(powershell('Write-Output "open').code).toBe(2);
    expect(powershell('Write-Output $(Get-Date; Get-Date)').code).toBe(2);
    expect(powershell('Write-Output "$(git push --force)"').code).toBe(2);
    expect(powershell('Write-Output $(Get-Date)').code).toBe(0);
  });

  it('refuses an agent with worktree isolation, as Agent or Task', () => {
    expect(run('Agent', { isolation: 'worktree' }).code).toBe(2);
    expect(run('Task', { isolation: 'worktree' }).code).toBe(2);
  });

  it('refuses the EnterWorktree tool', () => {
    const answer = run('EnterWorktree', { name: 'x' });
    expect(answer.code).toBe(2);
    expect(answer.reason).toMatch(/worktrees are not allowed/i);
  });

  it('refuses what it cannot read at all', () => {
    expect(runText('not json').code).toBe(2);
  });
});
