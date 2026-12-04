import { useEffect, useState } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { RequireSession } from '../../src/features/auth/RequireSession';
const auth = vi.hoisted(() => ({ id: 'account-a', loading: false }));
vi.mock('../../src/features/auth/useAuthSession', () => ({
  useAuthSession: () => ({
    session: { user: { id: auth.id } },
    loading: auth.loading,
  }),
}));
const disposed = vi.fn();
function PrivateWorkspace() {
  const [owner] = useState(auth.id);
  useEffect(() => () => disposed(owner), [owner]);
  return <p>Workspace for {owner}</p>;
}
const tree = () => (
  <MemoryRouter>
    <Routes>
      <Route element={<RequireSession />}>
        <Route path="/" element={<PrivateWorkspace />} />
      </Route>
    </Routes>
  </MemoryRouter>
);
beforeEach(() => {
  auth.id = 'account-a';
  disposed.mockReset();
});
it('replaces private workspace state across authenticated identity changes', () => {
  const view = render(tree());
  expect(screen.getByText('Workspace for account-a')).toBeVisible();
  auth.id = 'account-b';
  view.rerender(tree());
  expect(screen.queryByText('Workspace for account-a')).not.toBeInTheDocument();
  expect(screen.getByText('Workspace for account-b')).toBeVisible();
  expect(disposed).toHaveBeenCalledWith('account-a');
});
it('preserves private draft state during token refresh for the same identity', () => {
  const view = render(tree());
  view.rerender(tree());
  expect(screen.getByText('Workspace for account-a')).toBeVisible();
  expect(disposed).not.toHaveBeenCalled();
});
