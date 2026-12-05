import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InstructionalAnalyticsPage } from '../../src/features/analytics/InstructionalAnalyticsPage';
import { RemediationDraft } from '../../src/features/analytics/RemediationDraft';
import {
  familyLabel,
  instructionalCatalog,
  parseAnalyticsDateParam,
  remediationActivity,
  type AnalyticsData,
} from '../../src/features/analytics/instructionalMetrics';
import { assignmentCurriculumV2 } from '../../src/contracts/assignmentCurriculumCatalog';
import {
  createRemediation,
  exportGradebook,
  getInstructionalAnalytics,
} from '../../src/features/analytics/instructionalAnalyticsService';
import { WorkspaceContext } from '../../src/features/workspaces/WorkspaceContext';
import { useWorkspaceEntitlement } from '../../src/features/workspaces/entitlements/useWorkspaceEntitlement';

vi.mock(
  '../../src/features/analytics/instructionalAnalyticsService',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../src/features/analytics/instructionalAnalyticsService')
      >();
    return {
      ...actual,
      getInstructionalAnalytics: vi.fn(),
      exportGradebook: vi.fn(),
      createRemediation: vi.fn(),
    };
  },
);

vi.mock(
  '../../src/features/workspaces/entitlements/useWorkspaceEntitlement',
  () => ({
    useWorkspaceEntitlement: vi.fn(),
  }),
);

const ws = {
  id: '11111111-1111-4111-8111-111111111111',
  workspace_type: 'personal' as const,
  name: 'Calc Workspace',
  status: 'active' as const,
};

const classA = '22222222-2222-4222-8222-222222222222';
const assign1 = '33333333-3333-4333-8333-333333333331';
const assign2 = '33333333-3333-4333-8333-333333333332';
const student1 = '44444444-4444-4444-8444-444444444441';

const sampleData = (selectedAssignmentId: string | null): AnalyticsData => ({
  schemaVersion: 1,
  students: [{ id: student1, name: 'Ada Lovelace' }],
  classes: [{ id: classA, name: 'Calculus II' }],
  assignments: [
    {
      id: assign1,
      class_id: classA,
      title: 'Assignment 1',
      due_at: null,
      status: 'published',
    },
    {
      id: assign2,
      class_id: classA,
      title: 'Assignment 2',
      due_at: null,
      status: 'published',
    },
  ].filter((a) => !selectedAssignmentId || a.id === selectedAssignmentId),
  results: [
    {
      id: '55555555-5555-4555-8555-555555555551',
      student_id: student1,
      assignment_id: assign1,
      class_id: classA,
      item_id: '66666666-6666-4666-8666-666666666661',
      problem_ordinal: 1,
      outcome: 'correct',
      attempts: 1,
      surrenders: 0,
      time_seconds: 30,
      skill_id: 'exponentialUSub.basic',
      family: 'exponentialUSub',
      variant: 'basic',
      technique: 'uSub',
      source_difficulty: 'Intermediate',
      created_at: '2026-11-01T12:00:00Z',
      mode: 'freeplay',
      activity_key: 'freeplay.exponential-u-sub.v2',
      difficulty_profile: 'auto',
      known_skill: true,
      evidence_availability: 'legacy_unavailable',
      step_evidence: null,
    },
  ],
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useWorkspaceEntitlement).mockReturnValue({
    workspaceId: ws.id,
    loading: false,
    entitlement: {
      workspaceId: ws.id,
      plan: 'pro',
      status: 'active',
      source: 'stripe',
      effectiveAt: '2026-10-01T00:00:00Z',
      expiresAt: null,
      capabilities: [
        'advanced_analytics',
        'result_export',
        'advanced_assignment_editing',
      ],
    },
    error: null,
    retry: vi.fn(),
  });
});

describe('AUD-017 Instructional Analytics fixes', () => {
  it('validates invalid URL dates cleanly and formats all catalog families without raw camelCase', () => {
    expect(parseAnalyticsDateParam('invalid', '2026-09-01')).toEqual({
      value: '2026-09-01',
      invalid: true,
    });
    expect(parseAnalyticsDateParam('2026-02-31', '2026-09-01')).toEqual({
      value: '2026-09-01',
      invalid: true,
    });
    expect(parseAnalyticsDateParam('2026-10-15', '2026-09-01')).toEqual({
      value: '2026-10-15',
      invalid: false,
    });

    expect(familyLabel('improperRational')).toBe('Improper rational functions');
    expect(familyLabel('exponentialUSub')).toBe('Exponential u-substitution');

    // Every catalog family maps to a clean human label with no raw camelCase word joins
    const allFamilies = new Set(
      instructionalCatalog.skills.map((s) => s.family),
    );
    for (const fam of allFamilies) {
      const label = familyLabel(fam);
      expect(label).not.toMatch(/[a-z][A-Z]/);
      expect(label).not.toContain('_');
    }

    // Remediation mapping only returns valid catalog activities; improperRational never maps to guided.improperRational.v2
    const validKeys = new Set<string>(
      assignmentCurriculumV2.activities.map((a) => a.key),
    );
    expect(remediationActivity('improperRational', 'guided')).toBeNull();
    expect(remediationActivity('improperRational', 'freeplay')).toBe(
      'freeplay.improper-rational.v2',
    );
    for (const fam of allFamilies) {
      for (const m of ['guided', 'freeplay'] as const) {
        const mapped = remediationActivity(fam, m);
        if (mapped !== null) {
          expect(validKeys.has(mapped)).toBe(true);
        }
      }
    }
  });

  it('preserves assignment options after selection, enables CSV for a single assignment under All classes, adds table scope, and handles invalid ?start=', async () => {
    vi.mocked(getInstructionalAnalytics).mockImplementation(async (input) =>
      sampleData(input.assignmentId),
    );
    vi.mocked(exportGradebook).mockResolvedValue('student_name\r\nAda');
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    render(
      <WorkspaceContext.Provider
        value={{ workspace: ws, loading: false, error: null, retry: vi.fn() }}
      >
        <MemoryRouter initialEntries={['/app/analytics?start=invalid']}>
          <Routes>
            <Route
              path="/app/analytics"
              element={<InstructionalAnalyticsPage />}
            />
          </Routes>
        </MemoryRouter>
      </WorkspaceContext.Provider>,
    );

    expect(
      await screen.findByText(/Invalid date filter in URL/i),
    ).toBeVisible();
    expect(document.title).toBe('Instructional analytics · Calcura Classroom');

    // Verify all 7 Guided step outcomes <th> headers have scope="col"
    const diagnosticsTable = screen
      .getByRole('region', { name: 'Scrollable Guided diagnostics' })
      .querySelector('table')!;
    const ths = Array.from(diagnosticsTable.querySelectorAll('thead th'));
    expect(ths).toHaveLength(7);
    for (const th of ths) {
      expect(th.getAttribute('scope')).toBe('col');
    }

    // Singular caption check ("1 student", not "1 students")
    expect(screen.getByText(/1 student · 0 observed groups/)).toBeVisible();

    // Select Assignment 1 under "All active classes" -> Assignment 2 remains selectable & CSV enables!
    const assignmentSelect = screen.getByLabelText(
      'Assignment',
    ) as HTMLSelectElement;
    fireEvent.change(assignmentSelect, { target: { value: assign1 } });

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Export gradebook CSV' }),
      ).toBeEnabled(),
    );
    const optionValues = Array.from(assignmentSelect.options).map(
      (o) => o.value,
    );
    expect(optionValues).toContain(assign1);
    expect(optionValues).toContain(assign2);

    fireEvent.click(
      screen.getByRole('button', { name: 'Export gradebook CSV' }),
    );
    await waitFor(() =>
      expect(exportGradebook).toHaveBeenCalledWith(classA, [assign1]),
    );
  });

  it('allows blank-number editing in RemediationDraft and reports unmapped activities clearly', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <RemediationDraft
          classes={[{ id: classA, name: 'Calculus II' }]}
          initialClass={classA}
          activity="guided.by-parts.v2"
          onClose={onClose}
        />
      </MemoryRouter>,
    );

    const problemsInput = screen.getByLabelText('Problems') as HTMLInputElement;
    fireEvent.change(problemsInput, { target: { value: '' } });
    expect(problemsInput.value).toBe('');
    expect(
      screen.getByRole('button', { name: 'Create follow-up draft' }),
    ).toBeDisabled();

    fireEvent.change(problemsInput, { target: { value: '8' } });
    expect(problemsInput.value).toBe('8');
    expect(
      screen.getByRole('button', { name: 'Create follow-up draft' }),
    ).toBeEnabled();

    // Unmapped activity key renders informative message instead of broken empty form
    rerender(
      <MemoryRouter>
        <RemediationDraft
          key="unmapped"
          classes={[{ id: classA, name: 'Calculus II' }]}
          initialClass={classA}
          activity="guided.nonexistent.v2"
          onClose={onClose}
        />
      </MemoryRouter>,
    );
    expect(
      screen.getByText(/No direct remediation activity is mapped/i),
    ).toBeVisible();
    expect(createRemediation).not.toHaveBeenCalled();
  });
});
