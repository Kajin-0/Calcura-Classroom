import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthSession } from './useAuthSession';

export function RequireSession() {
  const { session, loading } = useAuthSession();
  const location = useLocation();

  if (loading) {
    return (
      <main className="page-status" aria-live="polite">
        Checking your session…
      </main>
    );
  }
  if (!session) {
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/signin" replace state={{ from: returnTo }} />;
  }
  // Private workspace caches and pending reads belong to one Auth identity.
  // Token refresh keeps the subtree; an account switch starts a fresh one.
  return <Outlet key={session.user.id} />;
}
