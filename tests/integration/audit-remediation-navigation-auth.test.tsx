import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  createMemoryRouter,
  MemoryRouter,
  Route,
  RouterProvider,
  Routes,
} from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthSessionContext } from '../../src/features/auth/AuthSessionContext';
import { SignInPage } from '../../src/features/auth/SignInPage';
import {
  sendEmailOtp,
  verifyEmailOtp,
} from '../../src/features/auth/authService';
import { ClassDetailPage } from '../../src/features/classes/ClassDetailPage';
import {
  countActiveClassEnrollments,
  getClassById,
  getClassJoinCode,
  type ClassSummary,
} from '../../src/features/classes/classService';
import { getClassCoursework } from '../../src/features/classes/classCourseworkService';
import {
  getAssignmentById,
  listAssignmentItems,
  listClassAssignments,
  type AssignmentSummary,
} from '../../src/features/assignments/assignmentService';
import { AssignmentBuilderPage } from '../../src/features/assignments/AssignmentPages';
import { NewAssignmentPage } from '../../src/features/assignments/NewAssignmentPage';
import { WorkspaceContext } from '../../src/features/workspaces/WorkspaceContext';
import {
  AnalyticsRequestError,
  getInstructionalAnalytics,
} from '../../src/features/analytics/instructionalAnalyticsService';
import { getSupabaseClient } from '../../src/lib/supabase/client';
import { useWorkspaceEntitlement } from '../../src/features/workspaces/entitlements/useWorkspaceEntitlement';

vi.mock('../../src/lib/supabase/config', () => ({
  readSupabaseConfig: () => ({
    configured: true,
    url: 'https://example.supabase.co',
    publishableKey: 'pk_test',
  }),
  supabaseConfigMessage: () => '',
}));

vi.mock('../../src/lib/supabase/client', () => ({
  getSupabaseClient: vi.fn(),
}));

vi.mock('../../src/features/auth/authService', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../src/features/auth/authService')
    >();
  return {
    ...actual,
    sendEmailOtp: vi.fn(),
    verifyEmailOtp: vi.fn(),
  };
});

vi.mock('../../src/features/classes/classService', () => ({
  countActiveClassEnrollments: vi.fn(),
  getClassById: vi.fn(),
  getClassJoinCode: vi.fn(),
  renameClass: vi.fn(),
  setClassStatus: vi.fn(),
}));

vi.mock('../../src/features/classes/classCourseworkService', () => ({
  getClassCoursework: vi.fn(),
  studentTotals: () => ({
    assignments: 0,
    completed: 0,
    outstanding: 0,
    results: 0,
  }),
}));

vi.mock('../../src/features/assignments/assignmentService', () => ({
  addAssignmentItem: vi.fn(),
  archiveAssignment: vi.fn(),
  createAssignment: vi.fn(),
  deleteAssignment: vi.fn(),
  duplicateAssignment: vi.fn(),
  getAssignmentAnalytics: vi.fn(),
  getAssignmentById: vi.fn(),
  getAssignmentDeleteStatus: vi.fn(),
  listAssignmentItems: vi.fn(),
  listClassAssignments: vi.fn(),
  publishAssignment: vi.fn(),
  reactivateAssignment: vi.fn(),
  removeAssignmentItem: vi.fn(),
  reorderAssignmentItems: vi.fn(),
  updateAssignmentItem: vi.fn(),
  updateAssignmentMetadata: vi.fn(),
}));

vi.mock(
  '../../src/features/workspaces/entitlements/useWorkspaceEntitlement',
  () => ({
    useWorkspaceEntitlement: vi.fn(),
  }),
);

vi.mock('../../src/features/assignments/assignmentProblemSlotService', () => ({
  groupAssignmentProblemSlots: () => new Map(),
  listAssignmentProblemSlots: vi
    .fn()
    .mockResolvedValue({ ok: true, value: [] }),
  prepareAssignmentProblemSlots: vi.fn(),
  regenerateAssignmentProblemSlot: vi.fn(),
  regenerateUnlockedAssignmentProblemSlots: vi.fn(),
  reorderAssignmentProblemSlots: vi.fn(),
  setAssignmentProblemSlotLocked: vi.fn(),
}));

const workspaceA = {
  id: 'workspace-a',
  workspace_type: 'personal' as const,
  name: 'Personal workspace',
  status: 'active' as const,
};

const activeClass: ClassSummary = {
  id: '11111111-1111-4111-8111-111111111111',
  workspace_id: workspaceA.id,
  name: 'Calculus I',
  status: 'active',
  created_at: '2026-10-01T00:00:00Z',
  updated_at: '2026-10-01T00:00:00Z',
};

const archivedClass: ClassSummary = {
  ...activeClass,
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Fall Archive',
  status: 'archived',
};

const draftA: AssignmentSummary = {
  id: 'aaaa1111-1111-4111-8111-111111111111',
  class_id: activeClass.id,
  title: 'Week 1 Draft',
  due_at: null,
  status: 'draft',
  published_at: null,
  created_at: '2026-10-01T00:00:00Z',
  updated_at: '2026-10-01T00:00:00Z',
};

const draftB: AssignmentSummary = {
  ...draftA,
  id: 'bbbb2222-2222-4222-8222-222222222222',
  title: 'Week 2 Draft',
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useWorkspaceEntitlement).mockReturnValue({
    workspaceId: workspaceA.id,
    loading: false,
    entitlement: {
      workspaceId: workspaceA.id,
      plan: 'pro',
      status: 'active',
      source: 'stripe',
      capabilities: [
        'advanced_analytics',
        'result_export',
        'advanced_assignment_editing',
      ],
      effectiveAt: '2026-10-01T00:00:00Z',
      expiresAt: null,
    },
    error: null,
    retry: vi.fn(),
  });
  vi.mocked(getClassJoinCode).mockResolvedValue({ ok: true, value: 'CALC26' });
  vi.mocked(countActiveClassEnrollments).mockResolvedValue({
    ok: true,
    value: 2,
  });
  vi.mocked(listClassAssignments).mockResolvedValue({ ok: true, value: [] });
  vi.mocked(getClassCoursework).mockResolvedValue({
    ok: true,
    value: { students: [], work: [] },
  });
  vi.mocked(listAssignmentItems).mockResolvedValue({ ok: true, value: [] });
});

describe('AUD-005 OTP normalization and auth mode state isolation', () => {
  it('accepts formatted six-digit codes without truncating and rejects oversized codes', async () => {
    vi.mocked(sendEmailOtp).mockResolvedValue({
      ok: true,
      value: { email: 'teacher@example.edu' },
    });
    vi.mocked(verifyEmailOtp).mockResolvedValue({
      ok: false,
      error: { code: 'incorrect_code', message: 'Invalid code' },
    });

    render(
      <AuthSessionContext.Provider
        value={{
          session: null,
          loading: false,
          initializationError: null,
          signOut: vi.fn(),
        }}
      >
        <MemoryRouter initialEntries={['/signin']}>
          <Routes>
            <Route path="/signin" element={<SignInPage mode="signin" />} />
            <Route path="/signup" element={<SignInPage mode="signup" />} />
          </Routes>
        </MemoryRouter>
      </AuthSessionContext.Provider>,
    );

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'teacher@example.edu' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send sign-in code' }));
    const codeInput = (await screen.findByLabelText(
      'Six-digit code',
    )) as HTMLInputElement;
    expect(codeInput.maxLength).toBe(-1);

    for (const sample of [
      { raw: '123456', expected: '123456' },
      { raw: '123 456', expected: '123456' },
      { raw: '123-456', expected: '123456' },
      { raw: '  001 234 \n', expected: '001234' },
      { raw: '012\n345', expected: '012345' },
    ]) {
      fireEvent.change(codeInput, { target: { value: sample.raw } });
      expect(codeInput.value).toBe(sample.expected);
      expect(
        screen.getByRole('button', { name: 'Verify and continue' }),
      ).toBeEnabled();
    }

    // Oversized ambiguous code must NOT be silently truncated to 6 digits
    fireEvent.change(codeInput, { target: { value: '1234567' } });
    expect(codeInput.value).toBe('1234567');
    expect(
      screen.getByRole('button', { name: 'Verify and continue' }),
    ).toBeDisabled();
    expect(screen.getByText(/without extra digits/i)).toBeVisible();

    // Switching /signin -> /signup clears prior auth state
    fireEvent.click(
      screen.getByRole('link', { name: /Create a free teacher/i }),
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Create your free teacher account',
      }),
    ).toBeVisible();
    expect(
      (screen.getByLabelText('Email address') as HTMLInputElement).value,
    ).toBe('');
    expect(document.title).toContain('Create teacher account');
  });
});

describe('AUD-004 archived class links and analytics error distinction', () => {
  it('links archived classes back to /app/classes and omits active-only analytics deep link', async () => {
    vi.mocked(getClassById).mockResolvedValue({
      ok: true,
      value: archivedClass,
    });

    render(
      <WorkspaceContext.Provider
        value={{
          workspace: workspaceA,
          loading: false,
          error: null,
          retry: vi.fn(),
        }}
      >
        <MemoryRouter initialEntries={[`/app/classes/${archivedClass.id}`]}>
          <Routes>
            <Route path="/app/classes/:classId" element={<ClassDetailPage />} />
          </Routes>
        </MemoryRouter>
      </WorkspaceContext.Provider>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Fall Archive' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: '← Classes' })).toHaveAttribute(
      'href',
      '/app/classes',
    );
    expect(
      screen.queryByRole('link', { name: 'Instructional analytics' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/unavailable for archived classes/i)).toBeVisible();
  });

  it('distinguishes archived/unavailable class scope from missing Pro capability', async () => {
    const rpc = vi.fn();
    vi.mocked(getSupabaseClient).mockReturnValue({ rpc } as never);

    rpc.mockResolvedValueOnce({
      data: null,
      error: { code: '42501', message: 'not_authorized' },
    });
    await expect(
      getInstructionalAnalytics({
        workspaceId: workspaceA.id,
        classId: archivedClass.id,
        assignmentId: null,
        start: '2026-09-01T00:00:00Z',
        end: '2026-12-01T00:00:00Z',
      }),
    ).rejects.toMatchObject({
      reason: 'scope_unavailable',
      message: expect.stringMatching(/archived or unavailable/i),
    });

    rpc.mockResolvedValueOnce({
      data: null,
      error: { code: '42501', message: 'capability_required' },
    });
    await expect(
      getInstructionalAnalytics({
        workspaceId: workspaceA.id,
        classId: activeClass.id,
        assignmentId: null,
        start: '2026-09-01T00:00:00Z',
        end: '2026-12-01T00:00:00Z',
      }),
    ).rejects.toBeInstanceOf(AnalyticsRequestError);
  });
});

describe('AUD-006 route recovery on AssignmentBuilderPage and NewAssignmentPage', () => {
  it('recovers cleanly on Browser Back after visiting a missing assignment and ignores stale responses', async () => {
    let resolveSlowA:
      ((res: { ok: true; value: AssignmentSummary }) => void) | undefined;

    vi.mocked(getClassById).mockResolvedValue({ ok: true, value: activeClass });
    vi.mocked(getAssignmentById).mockImplementation((id) => {
      if (id === draftA.id) return Promise.resolve({ ok: true, value: draftA });
      if (id === draftB.id) return Promise.resolve({ ok: true, value: draftB });
      if (id === 'slow-a') {
        return new Promise((resolve) => {
          resolveSlowA = resolve;
        });
      }
      return Promise.resolve({
        ok: false,
        error: { code: 'assignment_not_found', message: 'Not found' },
      });
    });

    const router = createMemoryRouter(
      [
        {
          path: '/app/classes/:classId/assignments/:assignmentId',
          element: <AssignmentBuilderPage />,
        },
        {
          path: '/app/classes/:classId/assignments/new',
          element: <NewAssignmentPage />,
        },
      ],
      {
        initialEntries: [
          `/app/classes/${activeClass.id}/assignments/${draftA.id}`,
        ],
      },
    );

    render(
      <WorkspaceContext.Provider
        value={{
          workspace: workspaceA,
          loading: false,
          error: null,
          retry: vi.fn(),
        }}
      >
        <RouterProvider router={router} />
      </WorkspaceContext.Provider>,
    );

    expect(await screen.findByDisplayValue('Week 1 Draft')).toBeVisible();

    await router.navigate(
      `/app/classes/${activeClass.id}/assignments/missing-id`,
    );
    expect(
      await screen.findByRole('heading', {
        name: 'This assignment is unavailable.',
      }),
    ).toBeVisible();

    // Browser Back returns to valid draft without sticky unavailable state
    await router.navigate(-1);
    expect(await screen.findByDisplayValue('Week 1 Draft')).toBeVisible();

    // Rapid navigation: obsolete slow-a resolution cannot overwrite draftB
    await router.navigate(`/app/classes/${activeClass.id}/assignments/slow-a`);
    await router.navigate(
      `/app/classes/${activeClass.id}/assignments/${draftB.id}`,
    );
    expect(await screen.findByDisplayValue('Week 2 Draft')).toBeVisible();
    resolveSlowA?.({ ok: true, value: draftA });
    await waitFor(() =>
      expect(screen.getByDisplayValue('Week 2 Draft')).toBeVisible(),
    );

    // NewAssignmentPage recovery from archived class to active class
    vi.mocked(getClassById).mockResolvedValueOnce({
      ok: true,
      value: archivedClass,
    });
    await router.navigate(`/app/classes/${archivedClass.id}/assignments/new`);
    expect(
      await screen.findByRole('heading', {
        name: 'This class is unavailable.',
      }),
    ).toBeVisible();

    vi.mocked(getClassById).mockResolvedValueOnce({
      ok: true,
      value: activeClass,
    });
    await router.navigate(`/app/classes/${activeClass.id}/assignments/new`);
    expect(
      await screen.findByRole('button', { name: 'Create draft' }),
    ).toBeVisible();
  });
});
