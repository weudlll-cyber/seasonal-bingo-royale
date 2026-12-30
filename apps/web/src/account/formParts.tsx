/**
 * @file   apps/web/src/account/formParts.tsx
 * @module web/account
 * @brief  What the sign-in and register forms share: a labelled field and the submit flow.
 *
 * Responsibility: `AccountField` — label, input, optional hint; `useAccountSubmit` — a form's submit
 *                 through the kit's `useAction` (one call at a time, busy while it runs), the
 *                 refusal as a sentence in the game's words (./accountText), the lobby (or the
 *                 caller's `onDone`) when it worked; `FormError`; `ACCOUNT_FORM`, the classes of an
 *                 account form.
 * Depends on:     react, @seasonal/kit/react, ../shell/refusal, ../shell/router, ../shell/session,
 *                 ./accountText
 * Used by:        ./SignIn, ./Register, ./AccountPage, ./PasswordReset, ./TwoFactor
 * Spec:           docs/spec/05-api-design.md §2.1
 */
import { useAction } from '@seasonal/kit/react';
import { useState, type ReactElement, type SyntheticEvent } from 'react';

import { refusedAs } from '../shell/refusal.js';
import { navigate } from '../shell/router.js';
import { useLimits } from '../shell/session.js';
import { accountError } from './accountText.js';

// An account form: the kit's bare panel (K149), a narrow column (./account.css).
export const ACCOUNT_FORM = 'sk-panel sk-panel--bare account-form';

interface AccountFieldProps {
  readonly label: string;
  readonly type: 'text' | 'email' | 'password';
  readonly autoComplete: string;
  readonly value: string;
  readonly testId: string;
  readonly hint?: string;
  readonly onChange: (value: string) => void;
}

export function AccountField(p: AccountFieldProps): ReactElement {
  return (
    <label className="sk-field">
      <span>{p.label}</span>
      <input
        className="sk-input"
        type={p.type}
        autoComplete={p.autoComplete}
        value={p.value}
        data-testid={p.testId}
        onChange={(e) => {
          p.onChange(e.target.value);
        }}
      />
      {p.hint === undefined ? null : <small className="sbr-muted">{p.hint}</small>}
    </label>
  );
}

interface Submit<T> {
  // A sentence for a form that must not be sent yet, else null.
  readonly check?: () => string | null;
  // What follows an answer: by default the lobby.
  readonly onDone?: (answer: T) => void;
}

const toLobby = (): void => {
  navigate({ name: 'lobby' });
};

export function useAccountSubmit<T = void>(
  action: () => Promise<T>,
  { check = () => null, onDone = toLobby }: Submit<T> = {},
): {
  readonly error: string | null;
  readonly busy: boolean;
  readonly submit: (event: SyntheticEvent) => void;
} {
  const { busy, error, run } = useAction();
  const [problem, setProblem] = useState<string | null>(null);
  const limits = useLimits();
  const submit = (event: SyntheticEvent): void => {
    event.preventDefault();
    const found = check();
    setProblem(found);
    if (found === null) {
      void run(() => refusedAs((e) => accountError(e, limits), action().then(onDone)));
    }
  };
  return { error: problem ?? error, busy, submit };
}

export function FormError({
  text,
  testId,
}: {
  readonly text: string | null;
  readonly testId: string;
}) {
  return text === null ? null : (
    <p className="lobby-error" role="alert" data-testid={testId}>
      {text}
    </p>
  );
}
