/**
 * @file   apps/web/src/account/AccountPage.tsx
 * @module web/account
 * @brief  The signed-in player's account: profile link, "Download my data", "Delete my account".
 *
 * Responsibility: link to the own public profile; download everything the server keeps about
 *                 the account as a JSON file (GET /me/export, 03 §19); delete the account only
 *                 after a second step that asks for the password (DELETE /me { password }, 05
 *                 §2.2) or, in website mode, for the display name typed (D42), saying what goes and what stays (match results under an anonymous
 *                 name); afterwards the session is gone and the page says the account was
 *                 deleted. Without a signed-in account it points to sign-in.
 * Depends on:     @seasonal/kit/react, react, @seasonal/kit/react, ../shell/http, ../shell/refusal, ../shell/router,
 *                 ../shell/session, ../game/socket, ./accountText, ./formParts, ./account.css
 * Used by:        ../shell/AppShell
 * Spec:           docs/spec/05-api-design.md §2.2; docs/spec/03-security-architecture.md §19
 */
import { ActionButton, ActionMessage, useAction } from '@seasonal/kit/react';
import { useState, type ReactElement, type SyntheticEvent } from 'react';

import { resetSocket } from '../game/socket.js';
import { api, SLOW_CALL_MS } from '../shell/http.js';
import { refusedAs } from '../shell/refusal.js';
import { hrefOf } from '../shell/router.js';
import { useSession } from '../shell/session.js';
import { accountError } from './accountText.js';
import { AccountField } from './formParts.js';
import { useSignInToPlay } from './WebsiteSignIn.js';
import './account.css';

const EXPORT_FILE = 'seasonal-bingo-royale-data.json';

export function AccountPage(): ReactElement {
  const { session } = useSession();
  const websiteSignIn = useSignInToPlay();
  const [deleted, setDeleted] = useState(false);
  const name = session?.account?.displayName ?? null;
  if (deleted) {
    return (
      <section
        className="sk-panel sk-panel--bare sbr-stack account-page"
        data-testid="account-deleted"
      >
        <h1>Account deleted</h1>
        <p>Your account and your personal data have been deleted. Thank you for playing.</p>
        <a className="sk-btn" href={hrefOf({ name: 'lobby' })}>
          To the lobby
        </a>
      </section>
    );
  }
  if (name === null) {
    return (
      <section
        className="sk-panel sk-panel--bare sbr-stack account-page"
        data-testid="account-page"
      >
        <h1>Your account</h1>
        <p>Sign in to see your account.</p>
        <a className="sk-btn sk-btn--primary" href={websiteSignIn ?? hrefOf({ name: 'signIn' })}>
          Sign in
        </a>
      </section>
    );
  }
  return (
    <section className="sk-panel sk-panel--bare sbr-stack account-page" data-testid="account-page">
      <h1>Your account</h1>
      <p>
        Signed in as <strong>{name}</strong> ·{' '}
        <a href={hrefOf({ name: 'player', displayName: name })}>your public profile</a>
      </p>
      <DownloadData />
      <DeleteAccount
        onDeleted={() => {
          setDeleted(true);
        }}
      />
    </section>
  );
}

const NOT_DOWNLOADED = (): string => 'Your data could not be downloaded. Please try again.';

// The whole answer as one file the browser saves.
function saveAsFile(data: unknown): void {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = EXPORT_FILE;
  link.click();
  URL.revokeObjectURL(url);
}

function DownloadData(): ReactElement {
  return (
    <div className="account-part sbr-stack">
      <h2>Your data</h2>
      <p className="sbr-muted">
        One file (JSON) with your account, the matches you played, your league points and badges.
      </p>
      <ActionButton
        action={() =>
          refusedAs(
            NOT_DOWNLOADED,
            api<unknown>('/me/export', { timeoutMs: SLOW_CALL_MS }).then(saveAsFile),
          )
        }
      >
        Download my data
      </ActionButton>
    </div>
  );
}

function DeleteAccount({ onDeleted }: { readonly onDeleted: () => void }): ReactElement {
  const [asked, setAsked] = useState(false);
  return (
    <div className="account-part sbr-stack">
      <h2>Delete my account</h2>
      <p className="sbr-muted">
        Deletes your account, your sign-ins, league points and badges for good. Results of matches
        you played stay, under an anonymous name, so other players' places stay right.
      </p>
      {asked ? (
        <DeleteForm
          onDeleted={onDeleted}
          onCancel={() => {
            setAsked(false);
          }}
        />
      ) : (
        <button
          type="button"
          className="sk-btn sk-btn--danger"
          data-testid="delete-account"
          onClick={() => {
            setAsked(true);
          }}
        >
          Delete my account
        </button>
      )}
    </div>
  );
}

// The second step: the password (local mode) or the display name typed (website mode, whose
// accounts have no password; D42), then DELETE /me; the session ends with the account.
function DeleteForm(props: {
  readonly onDeleted: () => void;
  readonly onCancel: () => void;
}): ReactElement {
  const { session, refresh } = useSession();
  const byName = session?.authMode === 'website';
  const [value, setValue] = useState('');
  const { busy, error, run } = useAction();
  const confirm = (event: SyntheticEvent): void => {
    event.preventDefault();
    void run(() =>
      refusedAs(
        accountError,
        api('/me', {
          method: 'DELETE',
          body: byName ? { displayName: value } : { password: value },
        }).then(async () => {
          resetSocket();
          props.onDeleted();
          await refresh();
        }),
      ),
    );
  };
  return (
    <form className="account-form account-delete" onSubmit={confirm}>
      <ConfirmField
        name={byName ? (session.account?.displayName ?? '') : null}
        value={value}
        onChange={setValue}
      />
      {error === null ? null : <ActionMessage tone="error">{error}</ActionMessage>}
      <div className="sbr-row">
        <button
          type="submit"
          className="sk-btn sk-btn--danger"
          data-testid="delete-confirm"
          disabled={busy || value === ''}
        >
          Delete for good
        </button>
        <button type="button" className="sk-btn" onClick={props.onCancel}>
          Keep my account
        </button>
      </div>
    </form>
  );
}

// The password field, or with a display name the field to type it into.
function ConfirmField(p: {
  readonly name: string | null;
  readonly value: string;
  readonly onChange: (value: string) => void;
}): ReactElement {
  if (p.name === null) {
    return (
      <AccountField
        label="Your password, to confirm"
        type="password"
        autoComplete="current-password"
        value={p.value}
        testId="delete-password"
        onChange={p.onChange}
      />
    );
  }
  return (
    <AccountField
      label={`Type your name, ${p.name}, to confirm`}
      type="text"
      autoComplete="off"
      value={p.value}
      testId="delete-name"
      onChange={p.onChange}
    />
  );
}
