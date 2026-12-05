import catalog from '../../contracts/instructionalAnalyticsCatalog.json';
import { assignmentCurriculumV2 } from '../../contracts/assignmentCurriculumCatalog';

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

export function familyLabel(family: string): string {
  const names: Record<string, string> = {
    // Techniques
    uSub: 'U-substitution',
    byParts: 'Integration by parts',
    partialFractions: 'Partial fractions',
    fundamentals: 'Fundamentals',
    trigIdentities: 'Trigonometric identities',
    trigSub: 'Trigonometric substitution',
    hyperbolic: 'Hyperbolic integration',
    improper: 'Improper integrals',
    applications: 'Integral applications',
    other: 'Other techniques',
    // Families across instructionalAnalyticsCatalog.json
    absoluteValue: 'Absolute-value integration',
    arctanLogTrig: 'Trigonometric logarithms and arctangents',
    areaBetweenCurves: 'Area between curves',
    averageValue: 'Average value',
    basicHyperbolic: 'Basic hyperbolic integration',
    basicTrig: 'Basic trigonometric integration',
    binomial_expansion_power_rule: 'Binomial expansion (power rule)',
    cubicRational: 'Cubic rational functions',
    definiteIntegral: 'Definite integration',
    exponentialUSub: 'Exponential u-substitution',
    geometricArea: 'Geometric area',
    graphicalCalculus: 'Graphical calculus',
    guidedHyperbolicByParts: 'Hyperbolic integration by parts',
    guidedTrigSub: 'Trigonometric substitution',
    improperByParts: 'Improper integration by parts',
    improperDirectComparison: 'Improper direct comparison',
    improperDoubleInfinite: 'Doubly infinite improper integrals',
    improperEndpoint: 'Endpoint singularities',
    improperExponential: 'Exponential tails',
    improperInfinitePower: 'Infinite-bound power integrals',
    improperInterior: 'Interior singularities',
    improperLimitComparison: 'Improper limit comparison',
    improperRational: 'Improper rational functions',
    integralProperties: 'Integral properties',
    inverseTrig: 'Inverse-trigonometric forms',
    inverseTrigByParts: 'Inverse-trigonometric integration by parts',
    inverseTrigSub: 'Inverse-trigonometric substitution',
    linearRadicalRatio: 'Linear radical ratios',
    logPowerExpansion: 'Logarithms of powers',
    logRadicalSum: 'Logarithmic radical sums',
    logSqrtFraction: 'Logarithms of radical quotients',
    logUSub: 'Logarithmic u-substitution',
    mixedIntegration: 'Mixed integration techniques',
    perfect_square_power_rule: 'Perfect square (power rule)',
    piecewiseDefinite: 'Piecewise definite integrals',
    polynomialLog: 'Polynomial logarithms',
    powerLog: 'Powers and logarithms',
    power_rule_polynomials: 'Power rule (polynomials)',
    productToSum: 'Products of trigonometric functions',
    rationalSqrtRatio: 'Rational radical ratios',
    rewrite_power_rule: 'Rewrite for power rule',
    riemannLimit: 'Riemann sums',
    secCscSquared: 'Secant and cosecant powers',
    semicircle: 'Semicircle integrals',
    simple_substitution: 'Simple u-substitution',
    solidVolume: 'Volume of revolution',
    sqrtPolynomial: 'Polynomial square roots',
    trigCosDoubleAngle: 'Double-angle integration',
    trigIdentity: 'Trigonometric identities',
    trigLogarithmic: 'Trigonometric logarithmic forms',
    trigRational: 'Trigonometric rational identities',
    trigSimplification: 'Trigonometric simplification',
    trigSqrt: 'Trigonometric square roots',
    xSquaredRadical: 'Quadratic radicals',
  };
  if (names[family]) return names[family];
  if (family.includes('.')) {
    const [fam, ...rest] = family.split('.');
    const base = fam ? (names[fam] ?? familyLabel(fam)) : family;
    const variant = rest
      .join(' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replaceAll('_', ' ');
    return variant ? `${base} · ${variant}` : base;
  }
  const formatted = family
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replaceAll('_', ' ')
    .trim();
  return formatted
    ? formatted.charAt(0).toUpperCase() + formatted.slice(1)
    : family;
}

const DATE_PARAM_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function parseAnalyticsDateParam(
  raw: string | null,
  fallback: string,
): { value: string; invalid: boolean } {
  if (!raw) return { value: fallback, invalid: false };
  if (!DATE_PARAM_PATTERN.test(raw)) return { value: fallback, invalid: true };
  const parsed = new Date(`${raw}T00:00:00Z`);
  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== raw
  ) {
    return { value: fallback, invalid: true };
  }
  return { value: raw, invalid: false };
}

const VALID_CURRICULUM_KEYS = new Map<
  string,
  (typeof assignmentCurriculumV2.activities)[number]
>(assignmentCurriculumV2.activities.map((a) => [a.key, a]));

export function remediationActivity(
  family: string,
  preferredMode: Mode = 'guided',
): string | null {
  const verify = (key: string | null, requiredMode?: Mode): string | null => {
    if (!key) return null;
    const entry = VALID_CURRICULUM_KEYS.get(key);
    if (!entry) return null;
    if (requiredMode && entry.practiceMode !== requiredMode) return null;
    return entry.key;
  };

  const corresponding = catalog.correspondences.find((c) =>
    c.guidedSkills.some((s) => s.startsWith(family + '.')),
  );
  if (corresponding) return verify(corresponding.guidedActivity, 'guided');

  const exactGuidedImproper = verify(`guided.${family}.v2`, 'guided');
  if (exactGuidedImproper) return exactGuidedImproper;

  const guidedMap: Record<string, string> = {
    power_rule_polynomials: 'guided.power-rule.v2',
    rewrite_power_rule: 'guided.power-rule.v2',
    perfect_square_power_rule: 'guided.power-rule.v2',
    binomial_expansion_power_rule: 'guided.power-rule.v2',
    simple_substitution: 'guided.u-substitution.v2',
    basicTrig: 'guided.basic-trig.v2',
    logUSub: 'guided.log-u-substitution.v2',
    definiteIntegral: 'guided.definite.v2',
    trigIdentity: 'guided.trig-identity.v2',
    guidedTrigSub: 'guided.trig-substitution.v2',
    basicHyperbolic: 'guided.hyperbolic.v2',
    hyperbolic: 'guided.hyperbolic.v2',
    graphicalCalculus: 'guided.graphical.v2',
    guidedHyperbolicByParts: 'guided.hyperbolic-by-parts.v2',
    inverseTrigByParts: 'guided.inverse-trig-by-parts.v2',
    inverseTrigSub: 'guided.inverse-trig-substitution.v2',
    integralProperties: 'guided.integral-properties.v2',
    averageValue: 'guided.average-value.v2',
    geometricArea: 'guided.geometric-area.v2',
    areaBetweenCurves: 'guided.area-between-curves.v2',
    piecewiseDefinite: 'guided.piecewise-definite.v2',
    solidVolume: 'guided.solid-volume.v2',
    riemannLimit: 'guided.riemann-limit.v2',
    mixedIntegration: 'guided.mixed.v2',
  };
  if (guidedMap[family]) return verify(guidedMap[family], 'guided');

  if (preferredMode === 'freeplay') {
    const freeplayMap: Record<string, string> = {
      improperRational: 'freeplay.improper-rational.v2',
      absoluteValue: 'freeplay.absolute-value.v2',
      arctanLogTrig: 'freeplay.arctan-log-trig.v2',
      cubicRational: 'freeplay.cubic-one-plus-x3.v2',
      exponentialUSub: 'freeplay.exponential-u-sub.v2',
      inverseTrig: 'freeplay.inverse-trig.v2',
      linearRadicalRatio: 'freeplay.linear-radical-ratio.v2',
      logPowerExpansion: 'freeplay.log-power-expansion.v2',
      logRadicalSum: 'freeplay.log-radical-sum.v2',
      logSqrtFraction: 'freeplay.log-sqrt-fraction.v2',
      polynomialLog: 'freeplay.polynomial-log.v2',
      powerLog: 'freeplay.power-log.v2',
      productToSum: 'freeplay.product-to-sum-trig.v2',
      rationalSqrtRatio: 'freeplay.rational-sqrt-ratio.v2',
      secCscSquared: 'freeplay.sec-csc-squared.v2',
      semicircle: 'freeplay.semicircle-integral.v2',
      sqrtPolynomial: 'freeplay.sqrt-polynomial.v2',
      trigCosDoubleAngle: 'freeplay.trig-cos-double-angle.v2',
      trigLogarithmic: 'freeplay.trig-logarithmic.v2',
      trigRational: 'freeplay.trig-rational-identity.v2',
      trigSimplification: 'freeplay.trig-simplification.v2',
      trigSqrt: 'freeplay.trig-sqrt.v2',
      xSquaredRadical: 'freeplay.x-squared-radical.v2',
    };
    return verify(freeplayMap[family] ?? null, 'freeplay');
  }
  return null;
}

export { catalog as instructionalCatalog };
