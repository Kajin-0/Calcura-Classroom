import catalog from '../../contracts/instructionalAnalyticsCatalog.json';

export type Mode = 'guided' | 'freeplay';
export interface ObservedResult {
  id: string;
  student_id: string;
  assignment_id: string;
  class_id: string;
  item_id: string;
  problem_ordinal: number;
  outcome: 'correct' | 'surrendered';
  attempts: number;
  surrenders: number;
  time_seconds: number;
  skill_id: string;
  family: string;
  variant: string;
  technique: string;
  source_difficulty: string;
  created_at: string;
  mode: Mode;
  activity_key: string;
  difficulty_profile: string | null;
  known_skill: boolean;
  evidence_availability: string;
  step_evidence: StepEvidence | null;
}
export interface StepEvidence {
  schemaVersion: number;
  availability: string;
  problemId: string;
  stepCount: number;
  generatorId: string | null;
  variationId: string | null;
  flowRevision: number | null;
  steps: {
    ordinal: number;
    submissions: number;
    disposition: 'correct' | 'surrendered';
    role: string | null;
    contract: string | null;
  }[];
}
export interface AnalyticsData {
  schemaVersion: 1;
  students: { id: string; name: string }[];
  classes: { id: string; name: string }[];
  assignments: {
    id: string;
    class_id: string;
    title: string;
    due_at: string | null;
    status: string;
  }[];
  results: ObservedResult[];
}
export const MIN_REVIEW_SAMPLE = 5;
export const uniqueResults = (rows: ObservedResult[]) => [
  ...new Map(rows.map((r) => [r.id, r])).values(),
];
export function summarize(rows: ObservedResult[]) {
  const results = uniqueResults(rows),
    n = results.length,
    correct = results.filter((r) => r.outcome === 'correct').length;
  return {
    n,
    correct,
    surrendered: n - correct,
    rate: n ? correct / n : null,
    submissions: results.reduce((s, r) => s + r.attempts, 0),
    activeSeconds: results.reduce((s, r) => s + r.time_seconds, 0),
    evidence:
      n === 0 ? 'none' : n < MIN_REVIEW_SAMPLE ? 'limited' : 'descriptive',
    review:
      n >= MIN_REVIEW_SAMPLE &&
      correct < n &&
      (correct / n < 0.8 || n - correct >= 2),
  };
}
export type Grouping = 'technique' | 'family' | 'skill_id';
const skills = new Map(catalog.skills.map((s) => [s.skillId, s]));
export function trustedSkill(r: ObservedResult) {
  const s = skills.get(r.skill_id);
  return (
    r.known_skill &&
    s?.family === r.family &&
    s.variant === r.variant &&
    s.technique === r.technique
  );
}
export function matrixBuckets(
  rows: ObservedResult[],
  mode: Mode,
  grouping: Grouping,
) {
  const buckets = new Map<string, ObservedResult[]>();
  for (const r of uniqueResults(rows))
    if (r.mode === mode && trustedSkill(r)) {
      const key = `${r.student_id}/${r[grouping]}`;
      const bucket = buckets.get(key) ?? [];
      bucket.push(r);
      buckets.set(key, bucket);
    }
  return buckets;
}
/** Only eligible same-student observations. Equal student weighting is deliberate. */
export function matchedComparison(
  rows: ObservedResult[],
  studentIds: string[],
  id: string,
) {
  const spec = catalog.correspondences.find((c) => c.id === id);
  if (!spec) throw Error('Unsupported correspondence');
  const eligible = uniqueResults(rows).filter(
    (r) =>
      trustedSkill(r) &&
      (r.mode === 'guided'
        ? spec.guidedSkills.includes(r.skill_id) &&
          r.activity_key === spec.guidedActivity &&
          r.difficulty_profile === spec.guidedProfile &&
          r.source_difficulty === spec.guidedDifficulty
        : spec.freeplaySkills.includes(r.skill_id) &&
          r.activity_key === spec.freeplayActivity &&
          r.difficulty_profile === spec.freeplayProfile &&
          r.source_difficulty === spec.freeplayDifficulty),
  );
  let unmatched = 0,
    insufficient = 0;
  const matched: {
    studentId: string;
    guided: ReturnType<typeof summarize>;
    freeplay: ReturnType<typeof summarize>;
  }[] = [];
  for (const studentId of [...new Set(studentIds)]) {
    const guided = summarize(
        eligible.filter(
          (r) => r.student_id === studentId && r.mode === 'guided',
        ),
      ),
      freeplay = summarize(
        eligible.filter(
          (r) => r.student_id === studentId && r.mode === 'freeplay',
        ),
      );
    if (!guided.n || !freeplay.n) {
      unmatched++;
      continue;
    }
    if (guided.n < MIN_REVIEW_SAMPLE || freeplay.n < MIN_REVIEW_SAMPLE) {
      insufficient++;
      continue;
    }
    matched.push({ studentId, guided, freeplay });
  }
  const n = matched.length,
    guidedRate = n ? matched.reduce((s, m) => s + m.guided.rate!, 0) / n : null,
    freeplayRate = n
      ? matched.reduce((s, m) => s + m.freeplay.rate!, 0) / n
      : null;
  const aggregate = (mode: Mode) =>
    summarize(
      eligible.filter(
        (r) =>
          matched.some((m) => m.studentId === r.student_id) && r.mode === mode,
      ),
    );
  return {
    spec,
    matched,
    unmatched,
    insufficient,
    guided: aggregate('guided'),
    freeplay: aggregate('freeplay'),
    guidedRate,
    freeplayRate,
    difference:
      guidedRate === null || freeplayRate === null
        ? null
        : 100 * (freeplayRate - guidedRate),
    review: n > 0 && guidedRate! - freeplayRate! >= 0.2 && freeplayRate! < 1,
  };
}

/** Trusted catalog alignment includes variant, flow revision, role and ordinal. */
export function diagnosticGroups(rows: ObservedResult[]) {
  const groups = new Map<
    string,
    {
      id: string;
      label: string;
      family: string;
      rows: ObservedResult[];
      observed: number;
      first: number;
      multiple: number;
      surrendered: number;
      submissions: number;
    }
  >();
  let unavailable = 0,
    unmapped = 0,
    complete = 0;
  for (const r of uniqueResults(rows).filter((r) => r.mode === 'guided')) {
    const e = r.step_evidence;
    if (
      !e ||
      e.schemaVersion !== 1 ||
      e.availability !== 'complete' ||
      r.evidence_availability !== 'complete'
    ) {
      unavailable++;
      continue;
    }
    complete++;
    for (const step of e.steps) {
      const spec = trustedSkill(r)
        ? catalog.roles.find(
            (s) =>
              s.family === r.family &&
              s.variant === r.variant &&
              s.sourceDifficulty === r.source_difficulty &&
              s.generatorId === e.generatorId &&
              s.variationId === e.variationId &&
              s.flowRevision === e.flowRevision &&
              s.role === step.role &&
              s.ordinal === step.ordinal &&
              s.contract === step.contract,
          )
        : undefined;
      const id = spec?.id ?? `problem/${r.id}/${step.ordinal}`;
      if (!spec) unmapped++;
      const bucket = groups.get(id) ?? {
        id,
        label: spec?.label ?? `Problem-specific step ${step.ordinal}`,
        family: r.family,
        rows: [],
        observed: 0,
        first: 0,
        multiple: 0,
        surrendered: 0,
        submissions: 0,
      };
      bucket.rows.push(r);
      bucket.observed++;
      bucket.submissions += step.submissions;
      if (step.disposition === 'surrendered') bucket.surrendered++;
      else if (step.submissions === 1) bucket.first++;
      else bucket.multiple++;
      groups.set(id, bucket);
    }
  }
  return {
    unavailable,
    unmapped,
    complete,
    groups: [...groups.values()].map((g) => ({
      ...g,
      reviewCount: g.multiple + g.surrendered,
      reviewRate: (g.multiple + g.surrendered) / g.observed,
      review:
        !g.id.startsWith('problem/') &&
        g.observed >= 5 &&
        (g.multiple + g.surrendered) / g.observed >= 0.4,
      average: g.submissions / g.observed,
    })),
  };
}

export function familyLabel(family: string) {
  const names: Record<string, string> = {
    uSub: 'U-substitution',
    byParts: 'Integration by parts',
    partialFractions: 'Partial fractions',
    fundamentals: 'Fundamentals',
    trigIdentities: 'Trigonometric identities',
    other: 'Other techniques',
  };
  return (
    names[family] ??
    family.replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('_', ' ')
  );
}
export { catalog as instructionalCatalog };
