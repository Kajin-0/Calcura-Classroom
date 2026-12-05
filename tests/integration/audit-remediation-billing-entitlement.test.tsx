import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceProvider } from '../../src/features/workspaces/WorkspaceProvider';
import { WorkspacePlanLabel } from '../../src/features/workspaces/entitlements/WorkspacePlanLabel';
import { BillingPage } from '../../src/features/billing/BillingPage';
import { InstructionalAnalyticsPage } from '../../src/features/analytics/InstructionalAnalyticsPage';
import {
  ensurePersonalWorkspace,
  type WorkspaceSummary,
} from '../../src/features/workspaces/workspaceService';
import { getWorkspaceEntitlement } from '../../src/features/workspaces/entitlements/entitlementService';
import {
  getWorkspaceBillingSummary,
  reconcileWorkspaceBilling,
} from '../../src/features/billing/billingService';
import type { WorkspaceEntitlement } from '../../src/features/workspaces/entitlements/entitlementTypes';
import type { ServiceResult } from '../../src/lib/supabase/serviceResult';

vi.mock('../../src/features/workspaces/workspaceService', () => ({
  ensurePersonalWorkspace: vi.fn(),
}));

vi.mock(
  '../../src/features/workspaces/entitlements/entitlementService',
  () => ({
    getWorkspaceEntitlement: vi.fn(),
  }),
);

vi.mock('../../src/features/billing/billingService', () => ({
  createBillingPortalSession: vi.fn(),
  createCheckoutSession: vi.fn(),
  getWorkspaceBillingSummary: vi.fn(),
  reconcileWorkspaceBilling: vi.fn(),
}));

const ws: WorkspaceSummary = {
  id: '11111111-1111-4111-8111-111111111111',
  workspace_type: 'personal',
  name: 'Calculus Workspace',
  status: 'active',
};

const freeEntitlement: WorkspaceEntitlement = {
  workspaceId: ws.id,
  plan: 'teacher_free',
  status: 'active',
  source: 'default',
  effectiveAt: '2026-10-01T00:00:00Z',
  expiresAt: null,
  capabilities: ['basic_classroom', 'basic_assignments', 'basic_analytics'],
};

const proEntitlement: WorkspaceEntitlement = {
  workspaceId: ws.id,
  plan: 'pro',
  status: 'active',
  source: 'stripe',
  effectiveAt: '2026-10-01T00:00:00Z',
  expiresAt: null,
  capabilities: [
    'basic_classroom',
    'basic_assignments',
    'basic_analytics',
    'advanced_analytics',
    'result_export',
    'advanced_assignment_editing',
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('AUD-016 shared workspace entitlement state and error recovery', () => {
  it('shows Plan loading while workspace resolves and syncs sidebar Plan label after Billing reconciliation', async () => {
    let resolveWorkspace!: (res: ServiceResult<WorkspaceSummary>) => void;
    vi.mocked(ensurePersonalWorkspace).mockReturnValue(
      new Promise((resolve) => {
        resolveWorkspace = resolve;
      }),
    );

    let upgraded = false;
    vi.mocked(getWorkspaceEntitlement).mockImplementation(async () => ({
      ok: true,
      value: upgraded ? proEntitlement : freeEntitlement,
    }));
    vi.mocked(getWorkspaceBillingSummary).mockImplementation(async () => ({
      ok: true,
      value: {
        billingInterval: upgraded ? 'annual' : null,
        subscriptionStatus: upgraded ? 'active' : null,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        canManageBilling: true,
      },
    }));
    vi.mocked(reconcileWorkspaceBilling).mockImplementation(async () => {
      upgraded = true;
      return { ok: true, value: 'processed' };
    });

    render(
      <MemoryRouter initialEntries={['/app/billing?checkout=success']}>
        <Routes>
          <Route element={<WorkspaceProvider />}>
            <Route
              path="/app/billing"
              element={
                <>
                  <WorkspacePlanLabel />
                  <BillingPage />
                </>
              }
            />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    // Must show "Plan loading", never flash "Plan unavailable" while workspace loads
    expect(screen.getByText('Plan loading')).toBeVisible();
    expect(screen.queryByText('Plan unavailable')).not.toBeInTheDocument();

    resolveWorkspace({ ok: true, value: ws });
    expect(await screen.findByText('Plan · Teacher Free')).toBeVisible();
    expect(document.title).toBe('Billing · Calcura Classroom');

    // Reconcile billing -> both BillingPage and sidebar WorkspacePlanLabel update to Pro
    fireEvent.click(screen.getByRole('button', { name: 'Check plan status' }));
    expect(
      await screen.findByText('Pro is active for this workspace.'),
    ).toBeVisible();
    expect(await screen.findByText('Plan · Pro')).toBeVisible();
  });

  it('offers Retry on entitlement failures in Billing and Analytics without rendering a false Free paywall', async () => {
    vi.mocked(ensurePersonalWorkspace).mockResolvedValue({
      ok: true,
      value: ws,
    });
    let fail = true;
    vi.mocked(getWorkspaceEntitlement).mockImplementation(async () =>
      fail
        ? {
            ok: false,
            error: {
              code: 'unexpected',
              message: 'We could not complete that request. Try again.',
            },
          }
        : { ok: true, value: freeEntitlement },
    );
    vi.mocked(getWorkspaceBillingSummary).mockResolvedValue({
      ok: true,
      value: {
        billingInterval: null,
        subscriptionStatus: null,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        canManageBilling: true,
      },
    });

    const billingView = render(
      <MemoryRouter initialEntries={['/app/billing']}>
        <Routes>
          <Route element={<WorkspaceProvider />}>
            <Route path="/app/billing" element={<BillingPage />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /could not complete/i,
    );
    const billingRetry = screen.getByRole('button', { name: 'Retry' });
    fail = false;
    fireEvent.click(billingRetry);
    expect(
      await screen.findByRole('heading', { name: 'Teacher Free' }),
    ).toBeVisible();
    billingView.unmount();

    // Now test Analytics on entitlement failure: must NOT show Free paywall
    fail = true;
    render(
      <MemoryRouter initialEntries={['/app/analytics']}>
        <Routes>
          <Route element={<WorkspaceProvider />}>
            <Route
              path="/app/analytics"
              element={<InstructionalAnalyticsPage />}
            />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Workspace plan could not be verified/i,
    );
    expect(screen.queryByText(/Pro convenience/i)).not.toBeInTheDocument();

    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/Pro convenience/i)).toBeVisible();
  });
});
