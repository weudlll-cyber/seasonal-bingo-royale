/**
 * @file   apps/web/src/shell/AppShell.tsx
 * @module web/shell
 * @brief  The player client's frame: the top bar, then the current route's screen.
 *
 * Responsibility: the top bar (./Header: the kit's header with Bingo's links and account) and the
 *                 box under it (`AppFrame`, also the screen bench's); in it the current route's screen (boards and profiles: ../league); in
 *                 maintenance (./useMaintenance, shared as its context) the lobby and create
 *                 form show the maintenance page, the host console a banner (09 §4); "Verify
 *                 this match" after a match (../game/VerifyMatch); in website mode the lobby,
 *                 match and console sit in the website's chat dock (./DockedChat). While the website
 *                 shows the game as "Coming soon" and the session may not test, the kit's notice
 *                 stands in place of the game (K139). The dev-only "Test a match" page (../App)
 *                 loads on demand, out of production builds. The kit's one choice of layout
 *                 (`useDockView`: desktop from 900 px in landscape, else phone) marks itself on the
 *                 root as `data-sk-view` while a component reads it (kit v0.58.0, K164); the shell
 *                 reads it, so the stylesheets switch where the kit does (K155).
 * Depends on:     react, @seasonal/kit/react (TestersOnlyNotice, useDockView), ./Header, ./router, ./session, ./Maintenance, ./useMaintenance,
 *                 ./DockedChat, ../App (lazy, development only), ../admin/AdminArea, ../game/*,
 *                 ../host/*, ../account/*, ../league/*, ./shell.css
 * Used by:        ../main; AppFrame also ../bench/main
 * Spec:           docs/spec/01-game-design.md §10, §13; docs/spec/05-api-design.md §2.1, §2.2, §2.4
 */
import { TestersOnlyNotice, useDockView } from '@seasonal/kit/react';
import { lazy, Suspense, type ReactElement, type ReactNode } from 'react';

import { AdminArea } from '../admin/AdminArea.js';
import { AccountPage } from '../account/AccountPage.js';
import { ForgotPassword, ResetPassword } from '../account/PasswordReset.js';
import { TwoFactorPage } from '../account/TwoFactor.js';
import { SignInPage, useWebsiteResign } from '../account/WebsiteSignIn.js';
import { Lobby } from '../game/Lobby.js';
import { MatchScreen } from '../game/MatchScreen.js';
import { VerifyMatch } from '../game/VerifyMatch.js';
import { StartMatch } from '../host/StartMatch.js';
import { HostConsole } from '../host/HostConsole.js';
import { LeaderboardPage } from '../league/LeaderboardPage.js';
import { ProfilePage } from '../league/ProfilePage.js';
import { DockedChat, useChatPlace } from './DockedChat.js';
import { Header } from './Header.js';
import { useRoute, type QuickTestView, type Route } from './router.js';
import { MaintenanceBanner, MaintenancePage } from './Maintenance.js';
import { useSession } from './session.js';
import { MaintenanceContext, useMaintenance, type MaintenanceState } from './useMaintenance.js';
import './shell.css';

// The "Test a match" page loads on demand. A production build replaces import.meta.env.DEV with false,
// so this import and everything behind it stay out of the bundle (audit B).
const QuickTest = import.meta.env.DEV
  ? lazy(() => import('../App.js').then((m) => ({ default: m.App })))
  : null;

export function AppShell({ dev }: { readonly dev: boolean }): ReactElement {
  const route = useRoute();
  const maintenance = useMaintenance();
  // Website mode: the website's chat docked under the lobby, the match screens and the console.
  const chat = useChatPlace(route);
  // Website mode: an ended game session signs in again through the website (an idle admin).
  useWebsiteResign();
  // "Coming soon" (K139): someone who may not test sees the kit's notice in place of the game.
  const closed = useSession().session?.testRounds?.mayEnter === false;
  const screen = <MaintainedScreen route={route} dev={dev} maintenance={maintenance} />;
  // Reading the kit's view marks `<html data-sk-view>` for the stylesheets (K155, K164).
  useDockView();
  return (
    <MaintenanceContext.Provider value={maintenance}>
      <AppFrame route={route} dev={dev}>
        {closed ? (
          <TestersOnlyNotice />
        ) : chat === null ? (
          screen
        ) : (
          <DockedChat place={chat}>{screen}</DockedChat>
        )}
      </AppFrame>
    </MaintenanceContext.Provider>
  );
}

// The top bar and the box a screen stands in: the live app and the screen bench (../bench) draw the same.
export function AppFrame({
  route,
  dev,
  children,
}: {
  readonly route: Route;
  readonly dev: boolean;
  readonly children: ReactNode;
}): ReactElement {
  return (
    <>
      <Header route={route} dev={dev} />
      <main className="shell-main">{children}</main>
    </>
  );
}

interface ScreenProps {
  readonly route: Route;
  readonly dev: boolean;
  readonly maintenance: MaintenanceState | null;
}

// Maintenance (09 §4): the lobby and the create form give way to the maintenance page;
// running matches and their screens go on, the host console with a banner.
function MaintainedScreen({ route, dev, maintenance }: ScreenProps): ReactElement {
  if (maintenance?.on !== true) return <Screen route={route} dev={dev} />;
  if (route.name === 'lobby' || route.name === 'hostNew') {
    return <MaintenancePage state={maintenance} />;
  }
  return (
    <>
      {route.name === 'host' ? <MaintenanceBanner state={maintenance} /> : null}
      <Screen route={route} dev={dev} />
    </>
  );
}

// The match screens are keyed by match code and account: a new match, or a sign-in as someone
// else, mounts the screen fresh, so nothing of the previous match or session survives
// (fresh-state rule).
function Screen({ route, dev }: { readonly route: Route; readonly dev: boolean }): ReactElement {
  const session = useSession().session;
  const who = session?.account?.id ?? 'guest';
  // A local admin's second sign-in step comes before every screen (D60).
  if (session?.twoFactor) return <TwoFactorPage step={session.twoFactor} />;
  switch (route.name) {
    case 'lobby':
      return <Lobby />;
    case 'match':
      return <MatchScreen key={`${route.code}-${who}`} code={route.code} />;
    case 'hostNew':
      return <StartMatch />;
    case 'host':
      return <HostConsole key={`${route.code}-${who}`} code={route.code} />;
    case 'verify':
      return <VerifyMatch key={route.code} code={route.code} />;
    case 'quicktest':
      return <QuickTestScreen dev={dev} view={route.view} />;
    default:
      return <AccountScreen route={route} />;
  }
}

type AccountRoute = Extract<
  Route,
  {
    readonly name:
      | 'signIn'
      | 'register'
      | 'forgotPassword'
      | 'resetPassword'
      | 'account'
      | 'leaderboard'
      | 'player'
      | 'admin';
  }
>;

// The screens around the player: sign-in, register, account, leaderboard and profiles; the
// admin area's Overview.
function AccountScreen({ route }: { readonly route: AccountRoute }): ReactElement {
  switch (route.name) {
    case 'signIn':
      return <SignInPage register={false} />;
    case 'register':
      return <SignInPage register />;
    case 'forgotPassword':
      return <ForgotPassword />;
    case 'resetPassword':
      return <ResetPassword />;
    case 'account':
      return <AccountPage />;
    case 'leaderboard':
      return <LeaderboardPage periodId={route.periodId} />;
    case 'player':
      return <ProfilePage key={route.displayName} displayName={route.displayName} />;
    case 'admin':
      return <AdminArea section={route.section} />;
  }
}

// The "Test a match" page calls a development-only server route; production shows the lobby.
function QuickTestScreen({
  dev,
  view,
}: {
  readonly dev: boolean;
  readonly view: QuickTestView | undefined;
}): ReactElement {
  if (!dev || QuickTest === null) return <Lobby />;
  return (
    <Suspense fallback={null}>
      <QuickTest view={view} />
    </Suspense>
  );
}
