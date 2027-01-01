/**
 * @file   apps/web/src/bench/shown.ts
 * @module web/bench
 * @brief  What the page offers the played match's recorder: the screen it shows now, by name (K319).
 *
 * Responsibility: `useShownScreen(name, props, names)` is called by a screen while it is mounted; the page
 *                 then answers `window.__game.read(name)` with the props the screen was given (plain
 *                 JSON, copied at the reading, ids cut short) and, as `state`, what a part of it holds that it
 *                 was not given (`useShownState`: the recap card on show, which turns by a timer);
 *                 `window.__game.names()` answers with the real names of the
 *                 people it shows, in a fixed order. Nothing is sent anywhere and nothing runs on a timer:
 *                 the kit's `playMatch` asks at the lobby and at every change of phase
 *                 (e2e/playScreens.ts). The screens are the ones ./mounts draws from a recording.
 * Depends on:     react
 * Used by:        ../game/MatchBody, ../game/Interlude, e2e/playScreens.ts (the page's side of `window.__game`)
 * Spec:           docs/concepts/played-match.md "The screens it records"; kit HANDBOOK "The screen bench"
 */
import { useEffect } from 'react';

interface Shown {
  readonly props: object;
  readonly names: readonly string[];
}

// The screens that are mounted now, by name.
const shown = new Map<string, Shown>();
// What a mounted part of a screen holds that the screen was not given (the recap card on show), by key: a
// recording's `state`, read with whichever screen is asked for.
const held = new Map<string, unknown>();

declare global {
  interface Window {
    __game?: {
      readonly read: (
        screen: string,
      ) => { readonly props: unknown; readonly state: unknown } | undefined;
      readonly names: () => readonly string[];
    };
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Plain JSON, as a file would hold it: nothing the page's objects carry beyond it travels. A row's id (the match's,
// an event's `matchId`) is cut to its first eight characters: no screen reads one (nothing in this client does), and
// the kit's recording refuses a string that long, which is how it keeps a key or a session id out of a file.
const plain = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value), (_key, item: unknown) =>
    typeof item === 'string' && UUID.test(item) ? item.slice(0, 8) : item,
  );

function offer(): void {
  window.__game ??= {
    read: (screen) => {
      const one = shown.get(screen);
      return one === undefined
        ? undefined
        : { props: plain(one.props), state: plain(Object.fromEntries(held)) };
    },
    names: () => [...new Set([...shown.values()].flatMap((one) => one.names))],
  };
}

// A part of a screen holds `value` under `key` while the caller is mounted (the recording's `state`).
export function useShownState(key: string, value: unknown): void {
  useEffect(() => {
    offer();
    held.set(key, value);
    return () => {
      held.delete(key);
    };
  });
}

// The screen `name` (null: none the recorder knows) is shown with `props` while the caller is mounted.
export function useShownScreen(name: string | null, props: object, names: readonly string[]): void {
  useEffect(() => {
    if (name === null) return undefined;
    offer();
    shown.set(name, { props, names });
    return () => {
      shown.delete(name);
    };
  });
}
