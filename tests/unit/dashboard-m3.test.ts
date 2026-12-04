import { describe, expect, it } from 'vitest';
import {
  courseworkState,
  parseDashboardRead,
} from '../../src/features/dashboard/dashboardReadService';
import {
  parseClassCoursework,
  studentTotals,
} from '../../src/features/classes/classCourseworkService';
const a = '11111111-1111-4111-8111-111111111111',
  s = '22222222-2222-4222-8222-222222222222';
describe('Milestone 3 explicit read contracts', () => {
  it('distinguishes no observations, partial, due boundaries and no due date', () => {
    const now = Date.parse('2026-12-04T12:00:00Z');
    expect(courseworkState(0, 2, null, now)).toBe(
      'No recorded results · No due date',
    );
    expect(courseworkState(1, 2, '2026-12-04T12:00:00Z', now)).toBe(
      'Partially completed · Upcoming',
    );
    expect(courseworkState(0, 2, '2026-12-04T11:59:59Z', now)).toBe(
      'Overdue · no recorded results',
    );
    expect(courseworkState(2, 2, '2026-12-01T00:00:00Z', now)).toBe(
      'Completed',
    );
  });
  it('keeps empty-denominator rates null and validates mode and enrollment counts', () => {
    const raw = {
      schema_version: 2,
      summary: {
        active_classes: 0,
        students: 0,
        enrollments: 0,
        outstanding_problems: 0,
        active_assignments: 0,
        student_assignment_opportunities: 0,
        students_completed: 0,
        completion_rate: null,
        problems_completed: 0,
        problems_correct: 0,
        accuracy: null,
      },
      classes: [],
      assignments: [],
      activities: [],
      drafts: [],
      modes: [],
      filter_classes: [],
    };
    expect(parseDashboardRead(raw)?.summary.accuracy).toBeNull();
    expect(
      parseDashboardRead({ ...raw, summary: { ...raw.summary, accuracy: 0 } }),
    ).toBeNull();
    expect(
      parseDashboardRead({
        ...raw,
        modes: [
          {
            practice_mode: 'guided',
            results: 1,
            attempts: 7,
            correct: 1,
            surrendered: 0,
          },
        ],
      }),
    ).toBeNull();
    expect(
      parseDashboardRead({
        ...raw,
        summary: { ...raw.summary, enrollments: -1 },
      }),
    ).toBeNull();
    expect(
      parseDashboardRead({
        ...raw,
        drafts: [{ assignment_id: a, class_id: a, title: 'Foreign' }],
      }),
    ).toBeNull();
  });
  it('validates coursework relationships, duplicates and exact outcome totals', () => {
    const raw = {
      schema_version: 1,
      students: [{ student_user_id: s, name: 'Ada' }],
      work: [
        {
          assignment_id: a,
          student_user_id: s,
          title: 'Practice',
          due_at: null,
          status: 'published',
          total: 3,
          completed: 2,
          correct: 1,
          surrendered: 1,
          last_activity_at: null,
        },
      ],
    };
    const parsed = parseClassCoursework(raw)!;
    expect(studentTotals(parsed.work)).toEqual({
      assignments: 1,
      completed: 0,
      outstanding: 1,
      results: 2,
    });
    expect(
      parseClassCoursework({ ...raw, work: [...raw.work, ...raw.work] }),
    ).toBeNull();
    expect(
      parseClassCoursework({ ...raw, work: [{ ...raw.work[0], correct: 2 }] }),
    ).toBeNull();
    expect(
      parseClassCoursework({
        ...raw,
        work: [{ ...raw.work[0], student_user_id: a }],
      }),
    ).toBeNull();
    expect(studentTotals([{ ...parsed.work[0]!, status: 'archived' }])).toEqual(
      { assignments: 0, completed: 0, outstanding: 0, results: 0 },
    );
  });
});
