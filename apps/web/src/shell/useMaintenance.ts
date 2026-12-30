/**
 * @file   apps/web/src/shell/useMaintenance.ts
 * @module web/shell
 * @brief  Whether the server is in maintenance (`sbr maintenance on`), and the reason given.
 *
 * Responsibility: ask GET /api/v1/maintenance when the client starts and then every `maintenancePollMs` ("Screens and texts",
 *                 admin-area §8 (i); 30 seconds unless changed), so the maintenance page and the host's banner appear and go without a
 *                 reload. Null until the first answer (and after a failed one): nothing is
 *                 blocked on a guess. ./AppShell shares the answer as `MaintenanceContext`;
 *                 screens read it with `useMaintenanceState`.
 * Depends on:     react, ./http, ./session (useScreens)
 * Used by:        ./AppShell, ./Maintenance, ../host/HostLobby, ../quicktest/TestMatch
 * Spec:           docs/spec/09-deployment-architecture.md §4; docs/spec/01-game-design.md §13
 */
import { createContext, useContext, useEffect, useState } from 'react';

import { api } from './http.js';
import { useScreens } from './session.js';

export interface MaintenanceState {
  readonly on: boolean;
  readonly reason: string | null;
}

// The state ./AppShell asks for once, handed to the screens below it that need it (the
// host's Start match, the test page) without asking the server again.
export const MaintenanceContext = createContext<MaintenanceState | null>(null);

export function useMaintenanceState(): MaintenanceState | null {
  return useContext(MaintenanceContext);
}

export function useMaintenance(): MaintenanceState | null {
  const [state, setState] = useState<MaintenanceState | null>(null);
  // How often to ask ("Screens and texts", admin-area §8 (i)).
  const everyMs = useScreens().maintenancePollMs;
  useEffect(() => {
    let live = true;
    const ask = (): void => {
      api<MaintenanceState>('/maintenance').then(
        (next) => {
          if (live) setState(next);
        },
        () => {
          if (live) setState(null);
        },
      );
    };
    ask();
    const id = window.setInterval(ask, everyMs);
    return () => {
      live = false;
      window.clearInterval(id);
    };
  }, [everyMs]);
  return state;
}
