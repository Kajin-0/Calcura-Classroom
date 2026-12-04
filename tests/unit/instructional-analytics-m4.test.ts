import { describe, it, expect } from 'vitest';
import {
  matrixBuckets,
  matchedComparison,
  summarize,
  diagnosticGroups,
  instructionalCatalog,
  type ObservedResult,
} from '../../src/features/analytics/instructionalMetrics';
import { parseInstructionalData } from '../../src/features/analytics/instructionalAnalyticsService';

const id = (n: number) =>
  `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;
function row(
  n: number,
  student = 1,
  mode: 'guided' | 'freeplay' = 'guided',
  correct = true,
): ObservedResult {
  return {
    id: id(n),
    student_id: id(student),
    assignment_id: id(90),
    class_id: id(80),
    item_id: id(70),
    problem_ordinal: 1,
    outcome: correct ? 'correct' : 'surrendered',
    attempts: correct ? 1 : 3,
    surrenders: correct ? 0 : 1,
    time_seconds: 10,
    skill_id: 'uSub.standard',
    family: 'uSub',
    variant: 'standard',
    technique: 'uSub',
    source_difficulty: 'Intermediate',
    created_at: '2026-12-04T00:00:00Z',
    mode,
    activity_key:
      mode === 'guided' ? 'guided.u-substitution.v2' : 'freeplay.u-sub.v2',
    difficulty_profile: mode === 'guided' ? 'intermediate' : 'auto',
    known_skill: true,
    evidence_availability: 'legacy_unavailable',
    step_evidence: null,
  };
}
describe('M4 observed evidence semantics', () => {
  it('distinguishes absent observations, limited observations and successful buckets', () => {
    expect(summarize([])).toMatchObject({
      n: 0,
      rate: null,
      evidence: 'none',
      review: false,
    });
    expect(summarize([row(1)])).toMatchObject({
      rate: 1,
      evidence: 'limited',
      review: false,
    });
    expect(
      summarize(Array.from({ length: 5 }, (_, i) => row(i + 1))),
    ).toMatchObject({ n: 5, rate: 1, review: false });
  });
  it('deduplicates terminal delivery and excludes malformed or unmapped taxonomy', () => {
    const a = row(1);
    expect(summarize([a, a, row(2, 1, 'guided', false)])).toMatchObject({
      n: 2,
      correct: 1,
      surrendered: 1,
      rate: 0.5,
      submissions: 4,
      activeSeconds: 20,
    });
    const rows = [
      a,
      row(2, 2, 'freeplay'),
      { ...row(3), family: 'unknown' },
      { ...row(4), known_skill: false },
    ];
    expect(matrixBuckets(rows, 'guided', 'family').size).toBe(1);
    expect(
      matrixBuckets(rows, 'freeplay', 'skill_id').get(`${id(2)}/uSub.standard`),
    ).toHaveLength(1);
  });
  it('weights matched students equally instead of pooling disproportionate samples', () => {
    const rows: ObservedResult[] = [];
    let n = 1;
    // Student 1: Guided 5/5, Free Play 0/5. Student 2: Guided 50/100, Free Play 5/5.
    for (let i = 0; i < 5; i++)
      rows.push(
        row(n++, 1, 'guided'),
        row(n++, 1, 'freeplay', false),
        row(n++, 2, 'freeplay'),
      );
    for (let i = 0; i < 100; i++) rows.push(row(n++, 2, 'guided', i < 50));
    rows.push(
      row(n++, 3, 'guided'),
      row(n++, 3, 'freeplay'),
      row(n, 4, 'guided'),
    );
    const result = matchedComparison(
      rows,
      [id(1), id(2), id(3), id(4), id(1)],
      'polynomial-substitution',
    );
    expect(result.matched).toHaveLength(2);
    expect(result.insufficient).toBe(1);
    expect(result.unmatched).toBe(1);
    expect(result.guided.n).toBe(105);
    expect(result.guided.correct).toBe(55);
    expect(result.freeplay.n).toBe(10);
    expect(result.guidedRate).toBe(0.75);
    expect(result.freeplayRate).toBe(0.5);
    expect(result.difference).toBe(-25);
    expect(result.review).toBe(true);
    expect(
      matchedComparison(
        rows.map((r) => ({
          ...r,
          activity_key: 'integration.u_substitution.v1',
        })),
        [id(1), id(2)],
        'polynomial-substitution',
      ).matched,
    ).toHaveLength(0);
    expect(
      matchedComparison(
        rows.map((r) => ({ ...r, source_difficulty: 'Advanced' })),
        [id(1)],
        'polynomial-substitution',
      ).matched,
    ).toHaveLength(0);
  });
  it('does not infer step histories and aligns only catalog-proven roles', () => {
    const spec = instructionalCatalog.roles[0]!;
    const base = {
      ...row(1),
      family: spec.family,
      variant: spec.variant,
      skill_id: `${spec.family}.${spec.variant}`,
      technique: 'fundamentals',
      source_difficulty: spec.sourceDifficulty,
      evidence_availability: 'complete',
      step_evidence: {
        schemaVersion: 1,
        availability: 'complete',
        problemId: 'fixture',
        stepCount: 1,
        generatorId: spec.generatorId,
        variationId: spec.variationId,
        flowRevision: spec.flowRevision,
        steps: [
          {
            ordinal: spec.ordinal,
            submissions: 3,
            disposition: 'surrendered' as const,
            role: spec.role,
            contract: spec.contract,
          },
        ],
      },
    };
    const rows = Array.from({ length: 5 }, (_, i) => ({
      ...base,
      id: id(i + 1),
      step_evidence: {
        ...base.step_evidence,
        steps: [
          {
            ...base.step_evidence.steps[0]!,
            submissions: i < 2 ? 1 : 3,
            disposition:
              i === 4 ? ('surrendered' as const) : ('correct' as const),
          },
        ],
      },
    }));
    const d = diagnosticGroups([...rows, row(99)]);
    expect(d.unavailable).toBe(1);
    expect(d.groups).toHaveLength(1);
    expect(d.groups[0]).toMatchObject({
      observed: 5,
      first: 2,
      multiple: 2,
      surrendered: 1,
      reviewCount: 3,
      reviewRate: 0.6,
      average: 2.2,
      review: true,
    });
    const unknown = diagnosticGroups([
      {
        ...base,
        step_evidence: {
          ...base.step_evidence,
          generatorId: 'untrusted-student-label',
        },
      },
    ]);
    expect(unknown.unmapped).toBe(1);
    expect(unknown.groups[0]?.id).toContain('problem/');
    expect(unknown.groups[0]?.review).toBe(false);
    expect(
      diagnosticGroups([{ ...base, skill_id: 'invalid.taxonomy' }]).groups[0]
        ?.id,
    ).toContain('problem/');
    expect(
      diagnosticGroups([{ ...base, source_difficulty: 'Unsupported' }])
        .groups[0]?.id,
    ).toContain('problem/');
  });
  it('rejects invalid server envelopes and foreign result scopes', () => {
    const v = {
      schemaVersion: 1,
      students: [{ id: id(1), name: 'Learner' }],
      classes: [{ id: id(80), name: 'A' }],
      assignments: [
        {
          id: id(90),
          class_id: id(80),
          title: 'Practice',
          due_at: null,
          status: 'published',
        },
      ],
      results: [row(1)],
    };
    expect(parseInstructionalData(v).results).toHaveLength(1);
    for (const bad of [
      { ...v, schemaVersion: 2 },
      { ...v, results: [{ ...row(1), student_id: id(2) }] },
      { ...v, results: [{ ...row(1), attempts: -1 }] },
    ])
      expect(() => parseInstructionalData(bad)).toThrow();
  });
});
