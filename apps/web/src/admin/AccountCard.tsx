/**
 * @file   apps/web/src/admin/AccountCard.tsx
 * @module web/admin
 * @brief  One account in Players and accounts: its facts and the actions on it.
 *
 * Responsibility: the name, e-mail, roles in words, locked or not, whether a second step is set
 *                 up and the last sign-in; the buttons: Organizer on or off, Admin on or off
 *                 (only for the owner, `admins.manage`), lock or unlock, reset the second step
 *                 (when there is one, the owner only: `twofactor.reset`, 2026-11-21) and end the sessions, each handed to the page as an
 *                 action (path, body, words). The server decides what is allowed.
 * Depends on:     react, ./changeText (when)
 * Used by:        ./AdminAccounts
 * Spec:           docs/concepts/admin-area.md §2, §4 (Players and accounts), §9 piece 8
 */
import type { ReactElement } from 'react';

import { when } from './changeText.js';

export interface AccountView {
  readonly id: string;
  readonly displayName: string;
  readonly email: string | null;
  readonly roles: readonly string[];
  readonly status: 'active' | 'suspended';
  readonly secondStep: boolean;
  readonly lastLoginAt: number | null;
}

// The owner's powers (admin-area §2, §8 (t)): give and remove Admin, reset a second step.
export interface OwnerPowers {
  readonly admins: boolean;
  readonly resetSecondStep: boolean;
}

export interface Action {
  readonly accountId: string;
  readonly path: string;
  readonly body: object;
  readonly label: string;
}

const ROLE_NAMES: Readonly<Record<string, string>> = {
  player: 'Player',
  organizer: 'Organizer',
  game_admin: 'Admin',
  super_admin: 'Owner',
};

interface Offer {
  readonly label: string;
  readonly path: string;
  readonly body: object;
  // The words after the action.
  readonly done: string;
  readonly offered: boolean;
}

// The actions this account offers: words on the button, the route, the body, the words after.
function actionsOf(x: AccountView, may: OwnerPowers): Offer[] {
  const has = (role: string) => x.roles.includes(role);
  const organizer = has('organizer');
  const admin = has('game_admin');
  const locked = x.status === 'suspended';
  const offers: Offer[] = [
    {
      label: organizer ? 'Remove Organizer' : 'Make Organizer',
      path: 'role',
      body: { role: 'organizer', on: !organizer },
      done: organizer ? 'Organizer removed' : 'Organizer given',
      offered: true,
    },
    {
      label: admin ? 'Remove Admin' : 'Make Admin',
      path: 'role',
      body: { role: 'game_admin', on: !admin },
      done: admin ? 'Admin removed' : 'Admin given',
      offered: may.admins,
    },
    {
      label: locked ? 'Unlock' : 'Lock',
      path: 'lock',
      body: { locked: !locked },
      done: locked ? 'unlocked' : 'locked',
      offered: true,
    },
    {
      label: 'Reset second step',
      path: 'reset-2fa',
      body: {},
      done: 'second step reset',
      offered: may.resetSecondStep && x.secondStep,
    },
    {
      label: 'End sessions',
      path: 'end-sessions',
      body: {},
      done: 'sessions ended',
      offered: true,
    },
  ];
  return offers.filter((o) => o.offered);
}

export function AccountCard(props: {
  readonly account: AccountView;
  // What only the owner may do (the server checks it too).
  readonly may: OwnerPowers;
  readonly onAct: (a: Action) => void;
}): ReactElement {
  const x = props.account;
  return (
    <li className="admin-match sbr-stack" data-testid={`account-${x.displayName}`}>
      <p>
        <strong>{x.displayName}</strong>
        {x.email === null ? null : <span className="sbr-muted"> · {x.email}</span>}
      </p>
      <p className="sbr-muted admin-match-facts">
        {x.roles.map((r) => ROLE_NAMES[r] ?? r).join(', ')} ·{' '}
        {x.status === 'suspended' ? 'Locked' : 'Active'} ·{' '}
        {x.secondStep ? 'second step set up' : 'no second step'} ·{' '}
        {x.lastLoginAt === null ? 'never signed in' : `last sign-in ${when(x.lastLoginAt)}`}
      </p>
      <div className="admin-actions">
        {actionsOf(x, props.may).map(({ label, path, body, done }) => (
          <button
            key={label}
            type="button"
            className="sk-btn"
            onClick={() => {
              props.onAct({ accountId: x.id, path, body, label: `${done} (${x.displayName})` });
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </li>
  );
}
