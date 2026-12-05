import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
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

  const handleSignOut = async () => {
    const result = await signOut();
    if (!result.ok) setSignOutError(result.error.message);
  };

  return (
    <div className="teacher-app">
      <a className="skip-link" href="#teacher-main">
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
            onClick={() => void handleSignOut()}
          >
            <SignOutIcon size={18} />
            Sign out
          </button>
        </div>
      </header>
      <div className="workspace-body">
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
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
