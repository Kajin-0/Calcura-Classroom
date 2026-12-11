import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useBlocker } from 'react-router-dom';
import { useAuthSession } from '../features/auth/useAuthSession';
import { useWorkspace } from '../features/workspaces/useWorkspace';
import { WorkspacePlanLabel } from '../features/workspaces/entitlements/WorkspacePlanLabel';
import { CalcuraIntegralMark } from '../components/CalcuraMark';
import { LoadingState } from '../components/LoadingState';
import {
  AnalyticsIcon,
  BookIcon,
  CardIcon,
  DashboardIcon,
  SignOutIcon,
} from '../components/icons';

export function TeacherLayout() {
  const { session, signOut } = useAuthSession();
  const { workspace, loading, error, retry } = useWorkspace();
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const email = session?.user.email ?? null;
  const assignmentChanges = useRef(false);
  const setAssignmentChanges = useCallback((unsaved: boolean) => {
    assignmentChanges.current = unsaved;
  }, []);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      assignmentChanges.current &&
      currentLocation.pathname !== nextLocation.pathname,
  );
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  const blocked = blocker.state === 'blocked' || confirmSignOut;
  useEffect(() => {
    if (!blocked) return;
    const previous = document.activeElement;
    keepEditingRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [blocked]);
  const keepEditing = () => {
    if (blocker.state === 'blocked') blocker.reset();
    setConfirmSignOut(false);
  };

  const handleSignOut = async () => {
    const result = await signOut();
    if (!result.ok) setSignOutError(result.error.message);
  };

  return (
    <div className="teacher-app">
      <a
        className="skip-link"
        href="#teacher-main"
        onClick={(event) => {
          if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey)
            return;
          const main = document.getElementById('teacher-main');
          if (!main) return;
          // Native hash navigation drops the router index. Back from a dirty
          // draft would then bypass the assignment blocker.
          event.preventDefault();
          main.focus({ preventScroll: true });
          main.scrollIntoView({ block: 'start' });
        }}
      >
        Skip to content
      </a>
      <header className="workspace-header">
        <Link className="wordmark" to="/app" aria-label="Calcura Classroom">
          <span className="workspace-brand-mark" aria-hidden="true">
            <CalcuraIntegralMark weight={28} />
          </span>
          <span className="workspace-brand-name" aria-hidden="true">
            calcura<span>Classroom</span>
          </span>
        </Link>
        <nav className="workspace-nav" aria-label="Teacher navigation">
          <NavLink to="/app" end>
            <DashboardIcon />
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/app/classes">
            <BookIcon />
            <span>Classes</span>
          </NavLink>
          <NavLink to="/app/analytics">
            <AnalyticsIcon />
            <span>Analytics</span>
          </NavLink>
          <NavLink to="/app/billing">
            <CardIcon />
            <span>Billing</span>
          </NavLink>
        </nav>
        <div className="account-actions">
          {email && (
            <div className="account-identity">
              <span className="account-avatar" aria-hidden="true">
                {email.charAt(0).toUpperCase()}
              </span>
              <span className="account-email">{email}</span>
            </div>
          )}
          <WorkspacePlanLabel />
          <button
            className="button button-quiet account-sign-out"
            type="button"
            onClick={() => {
              if (assignmentChanges.current) {
                if (blocker.state === 'blocked') blocker.reset();
                setConfirmSignOut(true);
              } else void handleSignOut();
            }}
          >
            <SignOutIcon size={18} />
            Sign out
          </button>
        </div>
      </header>
      <div className="workspace-body">
        {blocked && (
          <div
            className="notice shell-notice"
            role="group"
            aria-labelledby="discard-assignment-changes"
            onKeyDown={(event) => {
              if (event.key === 'Escape') keepEditing();
            }}
          >
            <strong id="discard-assignment-changes">
              Discard unsaved assignment changes?
            </strong>
            <div className="form-actions">
              <button
                ref={keepEditingRef}
                className="button button-secondary"
                type="button"
                onClick={keepEditing}
              >
                Keep editing
              </button>
              <button
                type="button"
                className="inline-link danger-link"
                onClick={() => {
                  setConfirmSignOut(false);
                  if (blocker.state === 'blocked') blocker.proceed();
                  else void handleSignOut();
                }}
              >
                {blocker.state === 'blocked'
                  ? 'Discard and leave'
                  : 'Discard and sign out'}
              </button>
            </div>
          </div>
        )}
        {signOutError && (
          <p className="notice shell-notice" role="alert">
            {signOutError}
          </p>
        )}
        <main className="teacher-main" id="teacher-main" tabIndex={-1}>
          {loading ? (
            <section className="workspace-content">
              <LoadingState label="Loading your classroom workspace…" />
            </section>
          ) : error || !workspace ? (
            <section className="workspace-content recoverable-state">
              <h1>We couldn’t load your classroom workspace.</h1>
              <p className="muted-copy">
                Check your connection and try again. Your classes have not been
                changed.
              </p>
              <button
                className="button button-primary"
                type="button"
                onClick={retry}
              >
                Retry
              </button>
            </section>
          ) : (
            <Outlet context={setAssignmentChanges} />
          )}
        </main>
      </div>
    </div>
  );
}
