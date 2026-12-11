import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { Session } from '@supabase/supabase-js';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../src/app/routes';
import { AuthSessionContext } from '../../src/features/auth/AuthSessionContext';
import { getClassById } from '../../src/features/classes/classService';
import { ensurePersonalWorkspace } from '../../src/features/workspaces/workspaceService';
import {
  addAssignmentItem,
  archiveAssignment,
  createAssignment,
  deleteAssignment,
  duplicateAssignment,
  getAssignmentById,
  getAssignmentAnalytics,
  getAssignmentDeleteStatus,
  listAssignmentItems,
  listClassAssignments,
  publishAssignment,
  reactivateAssignment,
  removeAssignmentItem,
  reorderAssignmentItems,
  updateAssignmentItem,
  updateAssignmentMetadata,
} from '../../src/features/assignments/assignmentService';
import {
  countActiveClassEnrollments,
  getClassJoinCode,
  listWorkspaceClasses,
  renameClass,
  setClassStatus,
} from '../../src/features/classes/classService';
import type {
  AssignmentAnalytics,
  AssignmentItemSummary,
  AssignmentSummary,
} from '../../src/features/assignments/assignmentService';
import { useWorkspaceEntitlement } from '../../src/features/workspaces/entitlements/useWorkspaceEntitlement';
import {
  groupAssignmentProblemSlots,
  listAssignmentProblemSlots,
  prepareAssignmentProblemSlots,
} from '../../src/features/assignments/assignmentProblemSlotService';
import type { AssignmentProblemSlot } from '../../src/features/assignments/assignmentProblemSlotService';
import type { WorkspaceEntitlement } from '../../src/features/workspaces/entitlements/entitlementTypes';
import type { ClassSummary } from '../../src/features/classes/classService';

vi.mock('../../src/features/workspaces/workspaceService', () => ({
  ensurePersonalWorkspace: vi.fn(),
}));
vi.mock('../../src/features/classes/classService', () => ({
  countActiveClassEnrollments: vi.fn(),
  getClassById: vi.fn(),
  getClassJoinCode: vi.fn(),
  listWorkspaceClasses: vi.fn(),
  renameClass: vi.fn(),
  setClassStatus: vi.fn(),
}));
vi.mock('../../src/features/assignments/assignmentService', () => ({
  addAssignmentItem: vi.fn(),
  archiveAssignment: vi.fn(),
  createAssignment: vi.fn(),
  deleteAssignment: vi.fn(),
  duplicateAssignment: vi.fn(),
  getAssignmentById: vi.fn(),
  getAssignmentAnalytics: vi.fn(),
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
  groupAssignmentProblemSlots: vi.fn(),
  listAssignmentProblemSlots: vi.fn(),
  prepareAssignmentProblemSlots: vi.fn(),
  regenerateAssignmentProblemSlot: vi.fn(),
  regenerateUnlockedAssignmentProblemSlots: vi.fn(),
  reorderAssignmentProblemSlots: vi.fn(),
  setAssignmentProblemSlotLocked: vi.fn(),
}));

const workspace = {
  id: 'workspace-a',
  workspace_type: 'personal',
  name: 'Personal workspace',
  status: 'active',
};
const classItem: ClassSummary = {
  id: 'class-a',
  workspace_id: workspace.id,
  name: 'Calculus I',
  status: 'active',
  created_at: '2026-09-24T00:00:00Z',
  updated_at: '2026-09-24T00:00:00Z',
};
const draft: AssignmentSummary = {
  id: 'assignment-a',
  class_id: classItem.id,
  title: 'Integration practice',
  due_at: null,
  status: 'draft',
  published_at: null,
  created_at: '2026-09-24T00:00:00Z',
  updated_at: '2026-09-24T00:00:00Z',
};
const item: AssignmentItemSummary = {
  id: 'item-a',
  assignment_id: draft.id,
  position: 0,
  activity_contract_version: 1,
  practice_mode: null,
  generation_revision: null,
  required_client_contract: null,
  activity_key: 'integration.u_substitution.v1',
  problem_count: 5,
  generation_spec_version: 1,
  difficulty_profile: 'auto',
  variant_policy: 'individualized',
  generation_seed: '93000000-0000-4000-8000-000000000001',
  created_at: '2026-09-24T00:00:00Z',
  updated_at: '2026-09-24T00:00:00Z',
};
const itemTen: AssignmentItemSummary = {
  ...item,
  problem_count: 10,
  updated_at: '2026-09-24T00:01:00Z',
};
const session = {
  user: { id: 'teacher-a', email: 'teacher@example.com' },
} as Session;
const proEntitlement: WorkspaceEntitlement = {
  workspaceId: workspace.id,
  plan: 'pro',
  status: 'active',
  source: 'manual',
  effectiveAt: '2026-09-24T00:00:00Z',
  expiresAt: null,
  capabilities: [
    'basic_classroom',
    'basic_assignments',
    'basic_analytics',
    'advanced_analytics',
    'result_export',
    'larger_class_limits',
    'advanced_assignment_editing',
  ],
};
const advancedSlots: AssignmentProblemSlot[] = Array.from(
  { length: item.problem_count },
  (_, index) => ({
    id: `${index + 1}${index + 1}${index + 1}${index + 1}${index + 1}${index + 1}${index + 1}${index + 1}-0000-4000-8000-00000000000${index + 1}`,
    assignment_item_id: item.id,
    position: index,
    source_ordinal: index + 1,
    regeneration_seed: null,
    locked: false,
    slot_spec_version: 1,
    created_at: '2026-09-24T00:00:00Z',
    updated_at: '2026-09-24T00:00:00Z',
  }),
);

const emptyAnalytics: AssignmentAnalytics = {
  summary: {
    studentsEnrolled: 0,
    studentsStarted: 0,
    studentsCompleted: 0,
    completionRate: null,
    totalAssignedProblemSlots: 0,
    problemsCompleted: 0,
    problemsCorrect: 0,
    accuracy: null,
    averageAttempts: null,
    averageTimeSeconds: null,
    surrenders: 0,
    surrenderRate: null,
  },
  activities: [],
  students: [],
};

const assignmentAnalytics: AssignmentAnalytics = {
  summary: {
    studentsEnrolled: 3,
    studentsStarted: 2,
    studentsCompleted: 1,
    completionRate: 1 / 3,
    totalAssignedProblemSlots: 15,
    problemsCompleted: 7,
    problemsCorrect: 5,
    accuracy: 5 / 7,
    averageAttempts: 2,
    averageTimeSeconds: 48,
    surrenders: 2,
    surrenderRate: 2 / 7,
  },
  activities: [
    {
      assignmentItemId: 'item-a',
      position: 0,
      activityContractVersion: 1,
      activityKey: 'integration.u_substitution.v1',
      activityLabel: 'U-substitution',
      problemCount: 5,
      assignedProblemSlots: 15,
      problemsCompleted: 7,
      problemsCorrect: 5,
      accuracy: 5 / 7,
      averageAttempts: 2,
      averageTimeSeconds: 48,
      surrenders: 2,
      surrenderRate: 2 / 7,
      problemPositions: [
        {
          problemOrdinal: 1,
          problemsCompleted: 2,
          problemsCorrect: 1,
          accuracy: 0.5,
          averageAttempts: 1.5,
          averageTimeSeconds: 45,
          surrenders: 1,
        },
        {
          problemOrdinal: 2,
          problemsCompleted: 2,
          problemsCorrect: 2,
          accuracy: 1,
          averageAttempts: 2,
          averageTimeSeconds: 50,
          surrenders: 0,
        },
        {
          problemOrdinal: 3,
          problemsCompleted: 1,
          problemsCorrect: 1,
          accuracy: 1,
          averageAttempts: 2,
          averageTimeSeconds: 45,
          surrenders: 0,
        },
        {
          problemOrdinal: 4,
          problemsCompleted: 1,
          problemsCorrect: 0,
          accuracy: 0,
          averageAttempts: 3,
          averageTimeSeconds: 60,
          surrenders: 1,
        },
        {
          problemOrdinal: 5,
          problemsCompleted: 1,
          problemsCorrect: 1,
          accuracy: 1,
          averageAttempts: 1,
          averageTimeSeconds: 40,
          surrenders: 0,
        },
      ],
    },
  ],
  students: [
    {
      studentUserId: 'student-a',
      email: 'student-a@example.test',
      completedProblemCount: 0,
      totalProblemCount: 5,
      status: 'not_started',
      lastActivityAt: null,
      problemsCorrect: 0,
      accuracy: null,
      averageAttempts: null,
      averageTimeSeconds: null,
      surrenders: 0,
      surrenderRate: null,
    },
    {
      studentUserId: 'student-b',
      email: 'student-b@example.test',
      completedProblemCount: 2,
      totalProblemCount: 5,
      status: 'in_progress',
      lastActivityAt: '2026-09-24T12:00:00Z',
      problemsCorrect: 1,
      accuracy: 0.5,
      averageAttempts: 1.5,
      averageTimeSeconds: 35,
      surrenders: 1,
      surrenderRate: 0.5,
    },
    {
      studentUserId: 'student-c',
      email: 'student-c@example.test',
      completedProblemCount: 5,
      totalProblemCount: 5,
      status: 'completed',
      lastActivityAt: '2026-09-24T12:30:00Z',
      problemsCorrect: 4,
      accuracy: 0.8,
      averageAttempts: 2.2,
      averageTimeSeconds: 55,
      surrenders: 1,
      surrenderRate: 0.2,
    },
  ],
};

function renderApp(path: string) {
  return render(
    <AuthSessionContext.Provider
      value={{
        session,
        loading: false,
        initializationError: null,
        signOut: async () => ({ ok: true, value: undefined }),
      }}
    >
      <RouterProvider
        router={createMemoryRouter([{ path: '*', element: <AppRoutes /> }], {
          initialEntries: [path],
        })}
      />
    </AuthSessionContext.Provider>,
  );
}

describe('teacher assignment workflow', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(useWorkspaceEntitlement).mockReturnValue({
      workspaceId: workspace.id,
      loading: false,
      entitlement: null,
      error: null,
      retry: vi.fn(),
    });
    vi.mocked(listAssignmentProblemSlots).mockResolvedValue({
      ok: true,
      value: [],
    });
    vi.mocked(prepareAssignmentProblemSlots).mockResolvedValue({
      ok: true,
      value: advancedSlots,
    });
    vi.mocked(groupAssignmentProblemSlots).mockImplementation((rows, items) =>
      rows.length > 0 && items.some((candidate) => candidate.id === item.id)
        ? new Map([[item.id, rows]])
        : new Map(),
    );
    vi.mocked(ensurePersonalWorkspace).mockResolvedValue({
      ok: true,
      value: workspace,
    });
    vi.mocked(getClassById).mockResolvedValue({ ok: true, value: classItem });
    vi.mocked(listWorkspaceClasses).mockResolvedValue({ ok: true, value: [] });
    vi.mocked(countActiveClassEnrollments).mockResolvedValue({
      ok: true,
      value: 2,
    });
    vi.mocked(getClassJoinCode).mockResolvedValue({
      ok: true,
      value: 'ABCDEFGHJK',
    });
    vi.mocked(renameClass).mockResolvedValue({ ok: true, value: classItem });
    vi.mocked(setClassStatus).mockResolvedValue({ ok: true, value: classItem });
    vi.mocked(listClassAssignments).mockResolvedValue({ ok: true, value: [] });
    vi.mocked(createAssignment).mockResolvedValue({ ok: true, value: draft });
    vi.mocked(getAssignmentById).mockResolvedValue({ ok: true, value: draft });
    vi.mocked(getAssignmentAnalytics).mockResolvedValue({
      ok: true,
      value: emptyAnalytics,
    });
    vi.mocked(listAssignmentItems).mockResolvedValue({ ok: true, value: [] });
    vi.mocked(addAssignmentItem).mockResolvedValue({ ok: true, value: item });
    vi.mocked(updateAssignmentItem).mockResolvedValue({
      ok: true,
      value: item,
    });
    vi.mocked(removeAssignmentItem).mockResolvedValue({
      ok: true,
      value: undefined,
    });
    vi.mocked(reorderAssignmentItems).mockResolvedValue({
      ok: true,
      value: undefined,
    });
    vi.mocked(updateAssignmentMetadata).mockResolvedValue({
      ok: true,
      value: draft,
    });
    vi.mocked(publishAssignment).mockResolvedValue({
      ok: true,
      value: {
        ...draft,
        status: 'published',
        published_at: '2026-09-24T12:00:00Z',
      },
    });
    vi.mocked(archiveAssignment).mockResolvedValue({
      ok: true,
      value: {
        ...draft,
        status: 'archived',
        published_at: '2026-09-24T12:00:00Z',
      },
    });
    vi.mocked(reactivateAssignment).mockResolvedValue({
      ok: true,
      value: {
        ...draft,
        status: 'published',
        published_at: '2026-09-24T12:00:00Z',
      },
    });
    vi.mocked(getAssignmentDeleteStatus).mockResolvedValue({
      ok: true,
      value: false,
    });
    vi.mocked(duplicateAssignment).mockResolvedValue({
      ok: true,
      value: '11111111-1111-4111-8111-111111111111',
    });
    vi.mocked(deleteAssignment).mockResolvedValue({
      ok: true,
      value: undefined,
    });
  });

  it('creates a trimmed draft with an optional due date and opens its builder', async () => {
    renderApp('/app/classes/class-a/assignments/new');
    fireEvent.change(await screen.findByLabelText('Title'), {
      target: { value: '  Integration practice  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    expect(createAssignment).toHaveBeenCalledWith({
      classId: 'class-a',
      title: 'Integration practice',
      dueAt: null,
    });
    expect(
      await screen.findByRole('heading', { name: 'Integration practice' }),
    ).toBeVisible();
  });

  it('requires at least one block, adds a practice block, then confirms publication and locks content', async () => {
    vi.mocked(addAssignmentItem).mockResolvedValue({
      ok: true,
      value: { ...item, problem_count: 6 },
    });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    expect(
      await screen.findByRole('button', { name: 'Publish assignment' }),
    ).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: 'Customize problems' }),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Practice activity'), {
      target: { value: 'integration.by_parts.v1' },
    });
    fireEvent.change(screen.getByLabelText('Problems'), {
      target: { value: '6' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Add block to assignment' }),
    );
    await waitFor(() =>
      expect(addAssignmentItem).toHaveBeenCalledWith({
        assignmentId: draft.id,
        activityKey: 'integration.by_parts.v1',
        problemCount: 6,
        difficultyProfile: 'auto',
        variantPolicy: 'individualized',
      }),
    );
    expect(
      within(screen.getAllByRole('listitem')[0]!).getByText('6 problems'),
    ).toBeVisible();

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Publish assignment' }),
      ).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Publish assignment' }));
    const confirmation = screen.getByRole('group', {
      name: 'Publish this assignment?',
    });
    expect(
      within(confirmation).getByText(/permanently locks the practice blocks/i),
    ).toBeVisible();
    expect(publishAssignment).not.toHaveBeenCalled();
    fireEvent.click(
      within(confirmation).getByRole('button', { name: 'Publish assignment' }),
    );
    await waitFor(() =>
      expect(publishAssignment).toHaveBeenCalledWith(draft.id),
    );
    expect(await screen.findByText('Content locked')).toBeVisible();
    expect(
      screen.queryByLabelText('Practice activity'),
    ).not.toBeInTheDocument();
  });

  it('keeps quick authoring compact and persists advanced Guided generation controls', async () => {
    vi.mocked(addAssignmentItem).mockResolvedValue({
      ok: true,
      value: {
        ...item,
        problem_count: 6,
        difficulty_profile: 'beginner',
        variant_policy: 'same_for_all',
      },
    });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    const options = await screen.findByText('Generation options');
    expect(screen.getByLabelText('Difficulty')).not.toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Add block to assignment' }),
    ).toBeVisible();

    fireEvent.change(screen.getByLabelText('Practice activity'), {
      target: { value: 'integration.u_substitution.v1' },
    });
    fireEvent.click(options);
    fireEvent.change(screen.getByLabelText('Difficulty'), {
      target: { value: 'beginner' },
    });
    fireEvent.change(screen.getByLabelText('Variants'), {
      target: { value: 'same_for_all' },
    });
    fireEvent.change(screen.getByLabelText('Problems'), {
      target: { value: '6' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Add block to assignment' }),
    );

    await waitFor(() =>
      expect(addAssignmentItem).toHaveBeenCalledWith({
        assignmentId: draft.id,
        activityKey: 'integration.u_substitution.v1',
        problemCount: 6,
        difficultyProfile: 'beginner',
        variantPolicy: 'same_for_all',
      }),
    );
    expect(
      within(screen.getByRole('region', { name: 'Practice blocks' })).getByRole(
        'status',
      ),
    ).toHaveTextContent('1 block · 6 problems total');
    const block = screen.getByRole('listitem');
    expect(
      within(block).getByText(/Beginner · Same for everyone/),
    ).toBeVisible();
    expect(screen.getByLabelText('Difficulty')).not.toBeVisible();
  });

  it('keeps unsaved fields through cancelled navigation and manual sign out, then allows a deliberate exit', async () => {
    renderApp('/app/classes/class-a/assignments/assignment-a');
    const title = await screen.findByLabelText('Title');
    fireEvent.change(title, { target: { value: 'My unsaved quiz' } });
    for (const trigger of [
      screen.getByRole('link', { name: 'Classes' }),
      screen.getByRole('button', { name: 'Sign out' }),
    ]) {
      fireEvent.click(trigger);
      const keep = await screen.findByRole('button', { name: 'Keep editing' });
      expect(keep).toHaveFocus();
      fireEvent.click(keep);
      expect(title).toHaveValue('My unsaved quiz');
      expect(title).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole('link', { name: 'Classes' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Discard and leave' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Classes' }),
    ).toBeVisible();
    expect(updateAssignmentMetadata).not.toHaveBeenCalled();
  });

  it('warns before leaving the new assignment form but does not interrupt successful creation', async () => {
    renderApp('/app/classes/class-a/assignments/new');
    const title = await screen.findByLabelText('Title');
    fireEvent.change(title, { target: { value: draft.title } });
    fireEvent.click(screen.getByRole('link', { name: 'Classes' }));
    const keep = await screen.findByRole('button', { name: 'Keep editing' });
    fireEvent.keyDown(keep, { key: 'Escape' });
    expect(keep).not.toBeInTheDocument();
    expect(title).toHaveValue(draft.title);
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    expect(
      await screen.findByRole('heading', { name: draft.title }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Keep editing' }),
    ).not.toBeInTheDocument();
  });

  it('withdraws confirmation and guards drafts until details and the edited block are saved', async () => {
    vi.mocked(listAssignmentItems).mockResolvedValue({
      ok: true,
      value: [item],
    });
    vi.mocked(updateAssignmentItem).mockResolvedValue({
      ok: true,
      value: itemTen,
    });
    vi.mocked(updateAssignmentMetadata).mockResolvedValue({
      ok: true,
      value: { ...draft, title: 'Quiz' },
    });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    const publish = await screen.findByRole('button', {
      name: 'Publish assignment',
    });
    await waitFor(() => expect(publish).toBeEnabled());
    fireEvent.click(publish);
    expect(
      screen.getByRole('group', { name: 'Publish this assignment?' }),
    ).toBeVisible();
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Quiz' },
    });
    expect(
      screen.queryByRole('group', { name: 'Publish this assignment?' }),
    ).not.toBeInTheDocument();
    expect(publish).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Edit block 1' }));
    expect(
      screen.getByRole('heading', { name: 'Edit practice block 1' }),
    ).toHaveFocus();
    fireEvent.change(screen.getByLabelText('Problems'), {
      target: { value: '10' },
    });
    for (const name of [
      'Edit block 1',
      'Remove',
      'Duplicate assignment',
      'Delete assignment',
    ]) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
    expect(
      window.dispatchEvent(new Event('beforeunload', { cancelable: true })),
    ).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
    await screen.findByRole('heading', { name: 'Quiz' });
    expect(publish).toBeDisabled();
    expect(screen.getByLabelText('Problems')).toHaveValue(10);
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(publish).toBeEnabled());
    expect(
      window.dispatchEvent(new Event('beforeunload', { cancelable: true })),
    ).toBe(true);
    expect(publishAssignment).not.toHaveBeenCalled();
    expect(screen.getByText('1 block · 10 problems total')).toBeVisible();
  });

  it('requires an explicit choice for a new block and restores saved details on discard', async () => {
    vi.mocked(listAssignmentItems).mockResolvedValue({
      ok: true,
      value: [item],
    });
    vi.mocked(useWorkspaceEntitlement).mockReturnValue({
      workspaceId: workspace.id,
      loading: false,
      entitlement: proEntitlement,
      error: null,
      retry: vi.fn(),
    });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    const publish = await screen.findByRole('button', {
      name: 'Publish assignment',
    });
    await waitFor(() => expect(publish).toBeEnabled());
    fireEvent.change(screen.getByLabelText(/Due date and time/), {
      target: { value: '2026-12-20T15:00' },
    });
    expect(publish).toBeDisabled();
    fireEvent.click(
      screen.getByRole('button', { name: 'Discard detail changes' }),
    );
    expect(screen.getByLabelText(/Due date and time/)).toHaveValue('');
    expect(publish).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Problems'), {
      target: { value: '12' },
    });
    expect(publish).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Save template' }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Discard new block' }));
    expect(publish).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Save template' })).toBeEnabled();
    expect(addAssignmentItem).not.toHaveBeenCalled();
  });

  it('keeps templates secondary and follows the saved title until a custom name is entered', async () => {
    vi.mocked(useWorkspaceEntitlement).mockReturnValue({
      workspaceId: workspace.id,
      loading: false,
      entitlement: proEntitlement,
      error: null,
      retry: vi.fn(),
    });
    vi.mocked(listAssignmentItems).mockResolvedValue({
      ok: true,
      value: [item],
    });
    vi.mocked(updateAssignmentMetadata)
      .mockResolvedValueOnce({ ok: true, value: { ...draft, title: 'Quiz' } })
      .mockResolvedValueOnce({
        ok: true,
        value: { ...draft, title: 'Quiz 2' },
      });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    const title = await screen.findByLabelText('Title');
    const name = screen.getByLabelText('Template name');
    expect(
      title.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.change(title, { target: { value: 'Quiz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
    await waitFor(() => expect(name).toHaveValue('Quiz'));
    fireEvent.change(name, { target: { value: 'Reusable' } });
    fireEvent.change(title, { target: { value: 'Quiz 2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
    await screen.findByRole('heading', { name: 'Quiz 2' });
    expect(name).toHaveValue('Reusable');
  });

  it('waits for validated problem settings and requires reset confirmation after a retry', async () => {
    vi.mocked(listAssignmentItems).mockResolvedValue({
      ok: true,
      value: [item],
    });
    let fail!: () => void;
    vi.mocked(listAssignmentProblemSlots)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            fail = () =>
              resolve({
                ok: false,
                error: { code: 'unexpected', message: 'Unavailable' },
              });
          }),
      )
      .mockResolvedValue({ ok: true, value: advancedSlots });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    const preview = await screen.findByRole('button', {
      name: 'Preview questions',
    });
    const publish = screen.getByRole('button', { name: 'Publish assignment' });
    expect(preview).toBeDisabled();
    expect(publish).toBeDisabled();
    fail();
    await screen.findByText(/Problem preview settings could not be loaded/);
    expect(preview).toBeDisabled();
    expect(publish).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Edit block 1' })).toBeDisabled();
    expect(updateAssignmentItem).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(preview).toBeEnabled());
    expect(listAssignmentProblemSlots).toHaveBeenCalledTimes(2);
    expect(publish).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Edit block 1' }));
    fireEvent.change(screen.getByLabelText('Problems'), {
      target: { value: '8' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(
      screen.getByRole('button', { name: 'Continue and reset problems' }),
    ).toBeEnabled();
    expect(updateAssignmentItem).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit block 1' }));
    expect(
      screen.queryByRole('button', { name: 'Continue and reset problems' }),
    ).not.toBeInTheDocument();
  });

  it('fails closed when the problem list cannot be matched to the current blocks', async () => {
    vi.mocked(listAssignmentItems).mockResolvedValue({
      ok: true,
      value: [item],
    });
    vi.mocked(groupAssignmentProblemSlots).mockReturnValue(null);
    renderApp('/app/classes/class-a/assignments/assignment-a');
    await screen.findByText(/Problem preview settings could not be loaded/);
    for (const name of [
      'Preview questions',
      'Edit block 1',
      'Remove',
      'Publish assignment',
    ]) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
  });

  it('shows Pro-only problem customization and lazily materializes slots when opened', async () => {
    vi.mocked(useWorkspaceEntitlement).mockReturnValue({
      workspaceId: workspace.id,
      loading: false,
      entitlement: proEntitlement,
      error: null,
      retry: vi.fn(),
    });
    vi.mocked(listAssignmentItems).mockResolvedValue({
      ok: true,
      value: [item],
    });

    renderApp('/app/classes/class-a/assignments/assignment-a');
    const customize = await screen.findByRole('button', {
      name: 'Customize problems',
    });
    expect(customize).toBeVisible();
    await waitFor(() => expect(customize).toBeEnabled());
    fireEvent.click(customize);

    await screen.findByRole('heading', { name: 'Individual problems' });
    expect(prepareAssignmentProblemSlots).toHaveBeenCalledWith(draft.id);
    expect(screen.getByText(/Representative preview/)).toBeVisible();
    expect(screen.getByText('Problem 1')).toBeVisible();
  });

  it.each(['published', 'archived'] as const)(
    'keeps Pro problem controls unavailable on a %s assignment',
    async (status) => {
      vi.mocked(useWorkspaceEntitlement).mockReturnValue({
        workspaceId: workspace.id,
        loading: false,
        entitlement: proEntitlement,
        error: null,
        retry: vi.fn(),
      });
      vi.mocked(getAssignmentById).mockResolvedValue({
        ok: true,
        value: { ...draft, status, published_at: '2026-09-24T12:00:00Z' },
      });
      vi.mocked(listAssignmentItems).mockResolvedValue({
        ok: true,
        value: [item],
      });
      renderApp('/app/classes/class-a/assignments/assignment-a');
      await screen.findByText('Content locked');
      expect(
        screen.queryByRole('button', { name: 'Customize problems' }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Regenerate unlocked' }),
      ).not.toBeInTheDocument();
      expect(prepareAssignmentProblemSlots).not.toHaveBeenCalled();
      expect(
        screen.getByRole('button', { name: 'Save details' }),
      ).toBeVisible();
    },
  );

  it('retains four uniquely identified blocks through add, edit, reorder, and reload', async () => {
    const persistedItems: AssignmentItemSummary[] = [];
    const activityKeys: AssignmentItemSummary['activity_key'][] = [
      'integration.u_substitution.v1',
      'integration.u_substitution.v1',
      'integration.by_parts.v1',
      'integration.log_u_substitution.v1',
    ];
    const countsAfterEachAdd = [5, 10, 15, 20];

    vi.mocked(listAssignmentItems).mockImplementation(async () => ({
      ok: true,
      value: [...persistedItems].sort((a, b) => a.position - b.position),
    }));
    vi.mocked(addAssignmentItem).mockImplementation(async (input) => {
      const next: AssignmentItemSummary = {
        ...item,
        id: `item-${persistedItems.length + 1}`,
        position: persistedItems.length,
        activity_key: input.activityKey,
        problem_count: input.problemCount,
        generation_spec_version: 1,
        difficulty_profile: input.difficultyProfile ?? 'auto',
        variant_policy: input.variantPolicy ?? 'individualized',
        generation_seed: `93000000-0000-4000-8000-${String(persistedItems.length + 10).padStart(12, '0')}`,
      };
      persistedItems.push(next);
      return { ok: true, value: next };
    });
    vi.mocked(updateAssignmentItem).mockImplementation(
      async (itemId, changes) => {
        const index = persistedItems.findIndex(
          (candidate) => candidate.id === itemId,
        );
        const existing = persistedItems[index];
        if (!existing) throw new Error(`Unknown assignment item: ${itemId}`);
        const updated: AssignmentItemSummary = {
          ...existing,
          activity_key: changes.activityKey ?? existing.activity_key,
          problem_count: changes.problemCount ?? existing.problem_count,
          generation_spec_version:
            changes.difficultyProfile !== undefined ||
            changes.variantPolicy !== undefined
              ? 1
              : existing.generation_spec_version,
          difficulty_profile:
            changes.difficultyProfile ?? existing.difficulty_profile,
          variant_policy: changes.variantPolicy ?? existing.variant_policy,
          updated_at: '2026-09-24T00:02:00Z',
        };
        persistedItems[index] = updated;
        return { ok: true, value: updated };
      },
    );
    vi.mocked(reorderAssignmentItems).mockImplementation(
      async (_assignmentId, itemIds) => {
        const reordered = itemIds.map((id) => {
          const existing = persistedItems.find(
            (candidate) => candidate.id === id,
          );
          if (!existing) throw new Error(`Unknown assignment item: ${id}`);
          return existing;
        });
        persistedItems.splice(
          0,
          persistedItems.length,
          ...reordered.map((candidate, position) => ({
            ...candidate,
            position,
          })),
        );
        return { ok: true, value: undefined };
      },
    );

    const view = renderApp('/app/classes/class-a/assignments/assignment-a');
    const addActivity = await screen.findByLabelText('Practice activity');
    const addCount = screen.getByLabelText('Problems');
    expect(
      screen.getByRole('heading', { name: 'New practice block' }),
    ).toBeVisible();
    expect(
      screen.getByText('New block · not yet part of the assignment.'),
    ).toBeVisible();
    expect(
      await screen.findByText('0 blocks · 0 problems total'),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Add block to assignment' }),
    ).toBeVisible();

    for (let index = 0; index < activityKeys.length; index += 1) {
      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: 'Add block to assignment' }),
        ).toBeEnabled(),
      );
      fireEvent.change(addActivity, {
        target: { value: activityKeys[index] },
      });
      fireEvent.change(addCount, { target: { value: '5' } });
      fireEvent.click(
        screen.getByRole('button', { name: 'Add block to assignment' }),
      );
      await waitFor(() => {
        expect(persistedItems).toHaveLength(index + 1);
        expect(screen.getAllByRole('listitem')).toHaveLength(index + 1);
      });
      expect(
        await screen.findByText(
          `${index + 1} ${index === 0 ? 'block' : 'blocks'} · ${countsAfterEachAdd[index]} problems total`,
        ),
      ).toBeVisible();
      expect(
        new Set(persistedItems.map((candidate) => candidate.id)).size,
      ).toBe(index + 1);
      expect(persistedItems[index]).toMatchObject({
        position: index,
        activity_key: activityKeys[index],
        problem_count: 5,
      });
    }

    expect(addAssignmentItem).toHaveBeenNthCalledWith(1, {
      assignmentId: draft.id,
      activityKey: activityKeys[0],
      problemCount: 5,
      difficultyProfile: 'auto',
      variantPolicy: 'individualized',
    });
    expect(addAssignmentItem).toHaveBeenNthCalledWith(2, {
      assignmentId: draft.id,
      activityKey: activityKeys[1],
      problemCount: 5,
      difficultyProfile: 'auto',
      variantPolicy: 'individualized',
    });
    expect(addAssignmentItem).toHaveBeenNthCalledWith(3, {
      assignmentId: draft.id,
      activityKey: activityKeys[2],
      problemCount: 5,
      difficultyProfile: 'auto',
      variantPolicy: 'individualized',
    });
    expect(addAssignmentItem).toHaveBeenNthCalledWith(4, {
      assignmentId: draft.id,
      activityKey: activityKeys[3],
      problemCount: 5,
      difficultyProfile: 'auto',
      variantPolicy: 'individualized',
    });

    let blocks = screen.getAllByRole('listitem');
    await waitFor(() =>
      expect(
        within(blocks[1]!).getByRole('button', { name: 'Edit block 2' }),
      ).toBeEnabled(),
    );
    fireEvent.click(
      within(blocks[1]!).getByRole('button', { name: 'Edit block 2' }),
    );
    expect(
      screen.getByRole('heading', { name: 'Edit practice block 2' }),
    ).toBeVisible();
    fireEvent.change(screen.getByLabelText('Problems'), {
      target: { value: '7' },
    });
    expect(screen.getByText('Unsaved changes')).toBeVisible();
    expect(screen.getByText('4 blocks · 20 problems total')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(persistedItems[1]?.problem_count).toBe(7));
    expect(
      await screen.findByText('4 blocks · 22 problems total'),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'New practice block' }),
    ).toBeVisible();

    blocks = screen.getAllByRole('listitem');
    await waitFor(() =>
      expect(
        within(blocks[1]!).getByRole('button', { name: 'Move down' }),
      ).toBeEnabled(),
    );
    fireEvent.click(
      within(blocks[1]!).getByRole('button', { name: 'Move down' }),
    );
    await waitFor(() =>
      expect(reorderAssignmentItems).toHaveBeenCalledWith(
        draft.id,
        expect.any(Array),
      ),
    );
    expect(
      screen.getAllByRole('listitem').map((block) =>
        within(block)
          .getByText(/problems$/)
          .textContent?.trim(),
      ),
    ).toEqual(['5 problems', '5 problems', '7 problems', '5 problems']);

    view.unmount();
    renderApp('/app/classes/class-a/assignments/assignment-a');
    await screen.findByRole('heading', { name: 'Integration practice' });
    expect(
      await screen.findByText('4 blocks · 22 problems total'),
    ).toBeVisible();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(
      screen.getAllByRole('listitem').map((block) =>
        within(block)
          .getByText(/problems$/)
          .textContent?.trim(),
      ),
    ).toEqual(['5 problems', '5 problems', '7 problems', '5 problems']);
    expect(new Set(persistedItems.map((candidate) => candidate.id)).size).toBe(
      4,
    );
  });

  it('creates and reloads a ten-problem block without truncation', async () => {
    vi.mocked(addAssignmentItem).mockResolvedValue({
      ok: true,
      value: itemTen,
    });
    const view = renderApp('/app/classes/class-a/assignments/assignment-a');
    await screen.findByRole('button', { name: 'Add block to assignment' });
    fireEvent.change(screen.getByLabelText('Practice activity'), {
      target: { value: 'integration.u_substitution.v1' },
    });
    fireEvent.change(screen.getByLabelText('Problems'), {
      target: { value: '10' },
    });
    expect(screen.getByText('0 blocks · 0 problems total')).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: 'Add block to assignment' }),
    );
    await waitFor(() =>
      expect(addAssignmentItem).toHaveBeenCalledWith({
        assignmentId: draft.id,
        activityKey: 'integration.u_substitution.v1',
        problemCount: 10,
        difficultyProfile: 'auto',
        variantPolicy: 'individualized',
      }),
    );
    expect(
      within(screen.getAllByRole('listitem')[0]!).getByText('10 problems'),
    ).toBeVisible();
    expect(screen.getByText('1 block · 10 problems total')).toBeVisible();

    view.unmount();
    vi.mocked(listAssignmentItems).mockResolvedValue({
      ok: true,
      value: [itemTen],
    });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    await waitFor(() =>
      expect(
        within(screen.getAllByRole('listitem')[0]!).getByText('10 problems'),
      ).toBeVisible(),
    );
  });

  it('makes unsaved count edits explicit and persists 5 to 10 across reload', async () => {
    vi.mocked(listAssignmentItems).mockResolvedValue({
      ok: true,
      value: [item],
    });
    vi.mocked(updateAssignmentItem).mockResolvedValue({
      ok: true,
      value: itemTen,
    });
    const view = renderApp('/app/classes/class-a/assignments/assignment-a');
    const block = (await screen.findAllByRole('listitem'))[0]!;
    await waitFor(() =>
      expect(
        within(block).getByRole('button', { name: 'Edit block 1' }),
      ).toBeEnabled(),
    );
    fireEvent.click(
      within(block).getByRole('button', { name: 'Edit block 1' }),
    );
    expect(
      screen.getByRole('heading', { name: 'Edit practice block 1' }),
    ).toBeVisible();
    fireEvent.change(screen.getByLabelText('Problems'), {
      target: { value: '10' },
    });
    expect(screen.getByText('Unsaved changes')).toBeVisible();
    expect(screen.getByText('1 block · 5 problems total')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(updateAssignmentItem).toHaveBeenCalledWith(item.id, {
        activityKey: item.activity_key,
        problemCount: 10,
        difficultyProfile: 'auto',
        variantPolicy: 'individualized',
      }),
    );
    await waitFor(() =>
      expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument(),
    );

    view.unmount();
    vi.mocked(listAssignmentItems).mockResolvedValue({
      ok: true,
      value: [itemTen],
    });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    await waitFor(() =>
      expect(
        within(screen.getAllByRole('listitem')[0]!).getByText('10 problems'),
      ).toBeVisible(),
    );
  });

  it('cancels existing-block edits without changing the assignment', async () => {
    vi.mocked(listAssignmentItems).mockResolvedValue({
      ok: true,
      value: [item],
    });
    const view = renderApp('/app/classes/class-a/assignments/assignment-a');
    const block = (await screen.findAllByRole('listitem'))[0]!;
    await waitFor(() =>
      expect(
        within(block).getByRole('button', { name: 'Edit block 1' }),
      ).toBeEnabled(),
    );
    fireEvent.click(
      within(block).getByRole('button', { name: 'Edit block 1' }),
    );
    fireEvent.change(screen.getByLabelText('Problems'), {
      target: { value: '7' },
    });
    expect(screen.getByText('Unsaved changes')).toBeVisible();
    expect(screen.getByText('1 block · 5 problems total')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel edit' }));
    expect(
      screen.getByRole('heading', { name: 'New practice block' }),
    ).toBeVisible();
    expect(screen.getByLabelText('Problems')).toHaveValue(5);
    expect(screen.getByText('1 block · 5 problems total')).toBeVisible();
    expect(updateAssignmentItem).not.toHaveBeenCalled();
    expect(screen.getByText('5 problems')).toBeVisible();
    view.unmount();
  });

  it('reorders and removes draft practice blocks through the builder', async () => {
    const secondItem = {
      ...item,
      id: 'item-b',
      position: 1,
      activity_key: 'integration.by_parts.v1',
    } as const;
    vi.mocked(listAssignmentItems).mockResolvedValue({
      ok: true,
      value: [item, secondItem],
    });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    const blocks = await screen.findAllByRole('listitem');
    await waitFor(() =>
      expect(
        within(blocks[1]!).getByRole('button', { name: 'Move up' }),
      ).toBeEnabled(),
    );
    fireEvent.click(
      within(blocks[1]!).getByRole('button', { name: 'Move up' }),
    );
    await waitFor(() =>
      expect(reorderAssignmentItems).toHaveBeenCalledWith(draft.id, [
        secondItem.id,
        item.id,
      ]),
    );
    const refreshedBlocks = screen.getAllByRole('listitem');
    await waitFor(() =>
      expect(
        within(refreshedBlocks[0]!).getByRole('button', { name: 'Remove' }),
      ).toBeEnabled(),
    );
    fireEvent.click(
      within(refreshedBlocks[0]!).getByRole('button', { name: 'Remove' }),
    );
    await waitFor(() =>
      expect(removeAssignmentItem).toHaveBeenCalledWith(secondItem.id),
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('confirms archive and supports reactivation without losing the assignment', async () => {
    vi.mocked(getAssignmentById).mockResolvedValueOnce({
      ok: true,
      value: {
        ...draft,
        status: 'published',
        published_at: '2026-09-24T12:00:00Z',
      },
    });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Archive assignment' }),
    );
    const confirmation = screen.getByRole('group', {
      name: 'Archive this assignment?',
    });
    expect(archiveAssignment).not.toHaveBeenCalled();
    fireEvent.click(
      within(confirmation).getByRole('button', { name: 'Archive assignment' }),
    );
    await waitFor(() =>
      expect(archiveAssignment).toHaveBeenCalledWith(draft.id),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Reactivate assignment' }),
    );
    await waitFor(() =>
      expect(reactivateAssignment).toHaveBeenCalledWith(draft.id),
    );
    expect(await screen.findByText('Content locked')).toBeVisible();
  });

  it('shows authorized aggregate, activity, position, and student analytics', async () => {
    vi.mocked(getAssignmentById).mockResolvedValueOnce({
      ok: true,
      value: {
        ...draft,
        status: 'published',
        published_at: '2026-09-24T12:00:00Z',
      },
    });
    vi.mocked(listAssignmentItems).mockResolvedValueOnce({
      ok: true,
      value: [item],
    });
    vi.mocked(getAssignmentAnalytics).mockResolvedValueOnce({
      ok: true,
      value: assignmentAnalytics,
    });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    const section = await screen.findByRole('region', {
      name: 'Assignment analytics',
    });
    expect(
      await within(section).findByText('student-a@example.test'),
    ).toBeVisible();
    expect(within(section).getByText('0 / 5')).toBeVisible();
    expect(within(section).getByText('No recorded results')).toBeVisible();
    expect(within(section).getByText('2 / 5')).toBeVisible();
    expect(within(section).getByText('In progress')).toBeVisible();
    expect(within(section).getAllByText('Completed')).toHaveLength(3);
    expect(within(section).getByText('U-substitution')).toBeVisible();
    expect(within(section).getAllByText('7 / 15')).toHaveLength(2);
    expect(within(section).getAllByText('71.4% (5/7)')).toHaveLength(2);
    expect(
      within(section).getByText(
        'U-substitution: performance by assignment position',
      ),
    ).toBeVisible();
    fireEvent.click(
      within(section).getByText(
        'U-substitution: performance by assignment position',
      ),
    );
    expect(within(section).getByText('Problem 1')).toBeVisible();
    const positionTable = within(
      within(section).getByRole('region', {
        name: 'U-substitution position analytics',
      }),
    ).getByRole('table');
    expect(within(positionTable).getAllByText('2 / 3')).toHaveLength(2);
  });

  it('shows a clean no-enrollment state', async () => {
    vi.mocked(getAssignmentById).mockResolvedValueOnce({
      ok: true,
      value: {
        ...draft,
        status: 'published',
        published_at: '2026-09-24T12:00:00Z',
      },
    });
    vi.mocked(getAssignmentAnalytics).mockResolvedValueOnce({
      ok: true,
      value: emptyAnalytics,
    });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    const section = await screen.findByRole('region', {
      name: 'Assignment analytics',
    });
    expect(
      await within(section).findByText(
        'No active students are enrolled in this class yet.',
      ),
    ).toBeVisible();
  });

  it('offers retry when teacher progress cannot be loaded', async () => {
    vi.mocked(getAssignmentById).mockResolvedValueOnce({
      ok: true,
      value: {
        ...draft,
        status: 'published',
        published_at: '2026-09-24T12:00:00Z',
      },
    });
    vi.mocked(getAssignmentAnalytics)
      .mockResolvedValueOnce({
        ok: false,
        error: { code: 'unexpected', message: 'safe' },
      })
      .mockResolvedValueOnce({ ok: true, value: emptyAnalytics });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    const section = await screen.findByRole('region', {
      name: 'Assignment analytics',
    });
    expect(
      await within(section).findByText(
        'Assignment analytics are unavailable right now.',
      ),
    ).toBeVisible();
    fireEvent.click(within(section).getByRole('button', { name: 'Retry' }));
    expect(
      await within(section).findByText(
        'No active students are enrolled in this class yet.',
      ),
    ).toBeVisible();
  });

  it('checks delete eligibility and requires explicit confirmation for a draft', async () => {
    renderApp('/app/classes/class-a/assignments/assignment-a');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Delete assignment' }),
    );
    await waitFor(() =>
      expect(getAssignmentDeleteStatus).toHaveBeenCalledWith(draft.id),
    );
    const confirmation = screen.getByRole('group', {
      name: 'Delete assignment?',
    });
    expect(deleteAssignment).not.toHaveBeenCalled();
    fireEvent.click(
      within(confirmation).getByRole('button', { name: 'Cancel' }),
    );
    expect(
      screen.queryByRole('group', { name: 'Delete assignment?' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete assignment' }));
    const secondConfirmation = await screen.findByRole('group', {
      name: 'Delete assignment?',
    });
    fireEvent.click(
      within(secondConfirmation).getByRole('button', {
        name: 'Delete assignment',
      }),
    );
    await waitFor(() =>
      expect(deleteAssignment).toHaveBeenCalledWith(draft.id),
    );
    expect(
      await screen.findByRole('heading', { name: 'Assignments' }),
    ).toBeVisible();
  });

  it('blocks the confirmation when result history protects a published assignment', async () => {
    vi.mocked(getAssignmentById).mockResolvedValueOnce({
      ok: true,
      value: {
        ...draft,
        status: 'published',
        published_at: '2026-09-24T12:00:00Z',
      },
    });
    vi.mocked(getAssignmentDeleteStatus).mockResolvedValueOnce({
      ok: true,
      value: true,
    });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Delete assignment' }),
    );
    expect(
      await screen.findByText(
        'This assignment has student results and cannot be deleted. Duplicate it to make changes.',
      ),
    ).toBeVisible();
    expect(
      screen.queryByRole('group', { name: 'Delete assignment?' }),
    ).not.toBeInTheDocument();
    expect(deleteAssignment).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Duplicate assignment' }),
    ).toBeVisible();
  });

  it('routes to a fresh draft after duplicating from assignment detail', async () => {
    const copyId = '11111111-1111-4111-8111-111111111111';
    vi.mocked(duplicateAssignment).mockResolvedValueOnce({
      ok: true,
      value: copyId,
    });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Duplicate assignment' }),
    );
    await waitFor(() =>
      expect(duplicateAssignment).toHaveBeenCalledWith(draft.id),
    );
    await waitFor(() => expect(getAssignmentById).toHaveBeenCalledWith(copyId));
    expect(
      await screen.findByRole('heading', { name: 'Assignment status' }),
    ).toBeVisible();
  });

  it('prevents duplicate double submission while the lifecycle RPC is pending', async () => {
    const copyId = '22222222-2222-4222-8222-222222222222';
    let resolveDuplicate:
      | ((value: Awaited<ReturnType<typeof duplicateAssignment>>) => void)
      | undefined;
    vi.mocked(duplicateAssignment).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveDuplicate = resolve;
      }),
    );
    renderApp('/app/classes/class-a/assignments/assignment-a');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Duplicate assignment' }),
    );
    const pendingButton = await screen.findByRole('button', {
      name: 'Duplicating…',
    });
    expect(pendingButton).toBeDisabled();
    fireEvent.click(pendingButton);
    expect(duplicateAssignment).toHaveBeenCalledTimes(1);
    resolveDuplicate?.({ ok: true, value: copyId });
    await waitFor(() => expect(getAssignmentById).toHaveBeenCalledWith(copyId));
  });

  it('shows safe unavailable content when assignment belongs to a different class', async () => {
    vi.mocked(getAssignmentById).mockResolvedValueOnce({
      ok: true,
      value: { ...draft, class_id: 'foreign-class' },
    });
    renderApp('/app/classes/class-a/assignments/assignment-a');
    expect(
      await screen.findByRole('heading', {
        name: 'This assignment is unavailable.',
      }),
    ).toBeVisible();
    expect(screen.queryByText('Integration practice')).not.toBeInTheDocument();
  });

  it('groups real assignments into published, draft, and archived sections', async () => {
    vi.mocked(listClassAssignments).mockResolvedValue({
      ok: true,
      value: [
        { ...draft, status: 'published', published_at: '2026-09-24T00:00:00Z' },
        draft,
        {
          ...draft,
          id: 'assignment-old',
          title: 'Past practice',
          status: 'archived',
          published_at: '2026-09-20T00:00:00Z',
        },
      ],
    });
    renderApp('/app/classes/class-a');
    const published = await screen.findByRole('region', { name: 'Published' });
    const drafts = screen.getByRole('region', { name: 'Drafts' });
    const archived = screen.getByRole('region', { name: 'Archived' });
    expect(within(published).getByText('Integration practice')).toBeVisible();
    expect(within(drafts).getByText('Integration practice')).toBeVisible();
    expect(within(archived).getByText('Past practice')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'New assignment' }),
    ).toHaveAttribute('href', '/app/classes/class-a/assignments/new');
  });

  it('offers duplicate from the list and keeps result-bearing deletion protected', async () => {
    const published = {
      ...draft,
      status: 'published',
      published_at: '2026-09-24T12:00:00Z',
    } as AssignmentSummary;
    vi.mocked(listClassAssignments).mockResolvedValue({
      ok: true,
      value: [published],
    });
    vi.mocked(getAssignmentDeleteStatus).mockResolvedValueOnce({
      ok: true,
      value: true,
    });
    renderApp('/app/classes/class-a');

    const publishedSection = await screen.findByRole('region', {
      name: 'Published',
    });
    fireEvent.click(
      within(publishedSection).getByRole('button', { name: 'Delete' }),
    );
    expect(
      await within(publishedSection).findByText(
        'This assignment has student results and cannot be deleted. Duplicate it to make changes.',
      ),
    ).toBeVisible();
    expect(
      within(publishedSection).queryByRole('group', {
        name: 'Delete Integration practice?',
      }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      within(publishedSection).getByRole('button', { name: 'Duplicate' }),
    );
    await waitFor(() =>
      expect(duplicateAssignment).toHaveBeenCalledWith(published.id),
    );
    expect(
      await screen.findByRole('heading', { name: 'Assignment status' }),
    ).toBeVisible();
    expect(getAssignmentById).toHaveBeenCalledWith(
      '11111111-1111-4111-8111-111111111111',
    );
  });
});
