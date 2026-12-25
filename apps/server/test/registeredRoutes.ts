/**
 * @file   apps/server/test/registeredRoutes.ts
 * @module server/test
 * @brief  The routes a Fastify app has registered, as "METHOD /path" lines.
 *
 * Responsibility: reads the route tree Fastify prints and returns one line per method and path
 *                 (HEAD is Fastify's own copy of GET and is left out), sorted. The authorization
 *                 matrix compares it with its tables; the deployment test takes the development
 *                 routes from it.
 * Depends on:     fastify (types)
 * Used by:        ./authzMatrix.integration.test, ./deployment.integration.test
 * Spec:           docs/spec/12-testing-strategy.md §7
 */
import type { FastifyInstance } from 'fastify';

export function registeredRoutes(app: FastifyInstance): string[] {
  const out: string[] = [];
  const stack: { depth: number; path: string }[] = [];
  for (const line of app.printRoutes({ commonPrefix: false }).split('\n')) {
    const node = treeNode(line);
    if (node === null) continue;
    while ((stack.at(-1)?.depth ?? -1) >= node.depth) stack.pop();
    const path = joinPath(stack.at(-1)?.path ?? '', node.segment);
    stack.push({ depth: node.depth, path });
    for (const method of node.methods) out.push(`${method} ${path}`);
  }
  return out.sort();
}

// One line of the tree: its indent, its path segment and its methods.
function treeNode(line: string): { depth: number; segment: string; methods: string[] } | null {
  const m = /^([\s│├└─]*)(\S+?)(?: \(([A-Z, ]+)\))?$/u.exec(line);
  if (m === null) return null;
  const methods = (m[3] ?? '').split(', ').filter((x) => x !== '' && x !== 'HEAD');
  return { depth: (m[1] ?? '').length, segment: m[2] ?? '', methods };
}

// Children of the root carry no leading slash; deeper ones do.
function joinPath(parent: string, segment: string): string {
  if (parent === '') return segment;
  return parent === '/' ? `/${segment}` : `${parent}${segment}`;
}
