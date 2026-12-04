import assert from 'node:assert/strict';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import process from 'node:process';
import console from 'node:console';
import { Buffer } from 'node:buffer';
import { performance } from 'node:perf_hooks';
import { fixture, client, sql, unwrap } from './localHarness.mjs';
const out = process.env.CALCURA_M4_EVIDENCE;
if (!out)
  throw Error('Set CALCURA_M4_EVIDENCE to a retained evidence directory.');
const report = { checks: [], timings: [], passed: false };
let f;
const check = (value, label) => {
  assert.ok(value, label);
  report.checks.push(label);
};
const deny = async (r, label) => check(!!(await r).error, label);
try {
  f = await fixture();
  const { clients: c, workspace, classes } = f;
  const assignment = await f.assignment({
    title: '=SUM(1,2), "Unicode α"\ncoursework',
    blocks: [
      {
        activity: 'guided.u-substitution.v2',
        mode: 'guided',
        profile: 'intermediate',
        count: 20,
      },
      {
        activity: 'freeplay.u-sub.v2',
        mode: 'freeplay',
        profile: 'auto',
        count: 1,
      },
    ],
  });
  const base = {
    p_assignment_item_id: assignment.items[0].id,
    p_problem_ordinal: 1,
    p_client_result_id: randomUUID(),
    p_client_timestamp_ms: Date.now(),
    p_outcome: 'correct',
    p_attempts: 1,
    p_surrenders: 0,
    p_time_seconds: 20,
    p_grade_points: 90,
    p_skill_id: 'uSub.standard',
    p_family: 'uSub',
    p_variant: 'standard',
    p_technique: 'uSub',
    p_source_difficulty: 'Intermediate',
    p_tier: 2,
    p_schema_version: 1,
  };
  const evidence = {
    schemaVersion: 1,
    availability: 'complete',
    problemId: 'model-v1:fixture',
    stepCount: 1,
    generatorId: null,
    variationId: null,
    flowRevision: null,
    steps: [
      {
        ordinal: 1,
        submissions: 1,
        disposition: 'correct',
        role: null,
        contract: null,
      },
    ],
  };
  check(
    unwrap(
      await c.learner.rpc('record_assignment_problem_result_v2', {
        ...base,
        p_step_evidence: evidence,
      }),
      'new result',
    ) === 'recorded',
    'Complete diagnostic result recorded atomically',
  );
  check(
    unwrap(
      await c.learner.rpc('record_assignment_problem_result_v2', {
        ...base,
        p_step_evidence: evidence,
      }),
      'duplicate',
    ) === 'duplicate',
    'Identical retry acknowledges without inflation',
  );
  check(
    unwrap(
      await c.learner.rpc('record_assignment_problem_result_v2', {
        ...base,
        p_step_evidence: { ...evidence, problemId: 'different' },
      }),
      'immutable evidence',
    ) === 'diagnostics_unavailable',
    'Duplicate cannot replace accepted diagnostic evidence',
  );
  const bads = [
    { ...evidence, answer: 'forbidden' },
    { ...evidence, rawLatex: 'forbidden' },
    { ...evidence, stepCount: 65 },
    { ...evidence, steps: [{ ...evidence.steps[0], submissions: 0 }] },
    { ...evidence, steps: [{ ...evidence.steps[0], submissions: 2 }] },
    {
      ...evidence,
      steps: [{ ...evidence.steps[0], disposition: 'surrendered' }],
    },
    { ...evidence, steps: [{ ...evidence.steps[0], ordinal: 2 }] },
    { ...evidence, steps: [{ ...evidence.steps[0], disposition: null }] },
    { ...evidence, availability: null },
    { ...evidence, generatorId: 42 },
    { ...evidence, flowRevision: '1' },
    { ...evidence, problemId: 'x'.repeat(17000) },
    { ...evidence, steps: [{ ...evidence.steps[0], text: 'private' }] },
  ];
  for (const [i, bad] of bads.entries()) {
    const response = unwrap(
      await c.learner.rpc('record_assignment_problem_result_v2', {
        ...base,
        p_problem_ordinal: i + 2,
        p_client_result_id: randomUUID(),
        p_step_evidence: bad,
      }),
      'optional evidence refusal',
    );
    check(
      response === 'diagnostics_unavailable',
      `Malformed optional evidence ${i + 1} rejected; educational result retained`,
    );
  }
  check(
    unwrap(
      await c.learner.rpc('record_assignment_problem_result', {
        ...base,
        p_problem_ordinal: 15,
        p_client_result_id: randomUUID(),
      }),
      'legacy V1',
    ) === 'recorded',
    'Legacy endpoint still accepts ordinary results',
  );
  const legacy = { ...evidence, availability: 'legacy_unavailable', steps: [] };
  check(
    unwrap(
      await c.learner.rpc('record_assignment_problem_result_v2', {
        ...base,
        p_problem_ordinal: 16,
        p_client_result_id: randomUUID(),
        p_step_evidence: legacy,
      }),
      'legacy evidence',
    ) === 'recorded',
    'Explicit unavailable history does not fabricate steps',
  );
  const surrender = {
    ...evidence,
    steps: [
      { ...evidence.steps[0], submissions: 3, disposition: 'surrendered' },
    ],
  };
  check(
    unwrap(
      await c.learner.rpc('record_assignment_problem_result_v2', {
        ...base,
        p_problem_ordinal: 17,
        p_client_result_id: randomUUID(),
        p_outcome: 'surrendered',
        p_attempts: 3,
        p_surrenders: 1,
        p_step_evidence: surrender,
      }),
      'surrender',
    ) === 'recorded',
    'Final surrender with three submissions consistent',
  );
  const query = {
    p_workspace_id: workspace,
    p_class_id: classes[0].id,
    p_start: '2026-01-01',
    p_end: '2026-12-31',
  };
  const begin = performance.now(),
    analytics = unwrap(
      await c.pro.rpc('get_instructional_analytics', query),
      'Pro read',
    );
  report.timings.push({
    name: 'small analytics',
    ms: performance.now() - begin,
    bytes: Buffer.byteLength(JSON.stringify(analytics)),
  });
  check(
    analytics.results.length === 17,
    'Independent count: 17 first accepted terminal results',
  );
  check(
    analytics.results.filter((r) => r.outcome === 'correct').length === 16,
    'Independent outcomes: 16 correct / 17 terminal',
  );
  check(
    analytics.results.filter((r) => r.evidence_availability === 'complete')
      .length === 2,
    'Exactly two complete diagnostic records, no inferred history',
  );
  check(
    analytics.results.find((r) => r.problem_ordinal === 1).step_evidence
      .problemId === evidence.problemId,
    'First accepted evidence remains unchanged',
  );
  for (const role of [
    'free',
    'expired',
    'foreign',
    'removed',
    'learner',
    'second',
  ])
    await deny(
      c[role].rpc('get_instructional_analytics', query),
      `${role} advanced direct read denied`,
    );
  await deny(
    client().rpc('get_instructional_analytics', query),
    'Anonymous advanced read denied',
  );
  await deny(
    c.pro.rpc('get_instructional_analytics', {
      ...query,
      p_class_id: f.freeClass.id,
    }),
    'Foreign class filter denied',
  );
  await deny(
    c.pro.rpc('get_instructional_analytics', {
      ...query,
      p_assignment_id: randomUUID(),
    }),
    'Unknown assignment filter denied',
  );
  await deny(
    c.pro.rpc('get_instructional_analytics', {
      ...query,
      p_start: '2024-01-01',
    }),
    'Oversized date range refused',
  );
  await deny(
    c.pro.from('assignment_result_diagnostics').select('*'),
    'Direct diagnostic table read denied, including Pro',
  );
  await deny(
    c.learner.from('assignment_result_diagnostics').insert({
      result_id: analytics.results[0].id,
      availability: 'complete',
      evidence,
    }),
    'Direct diagnostic injection denied',
  );
  const csv = unwrap(
    await c.pro.rpc('export_assignment_gradebook', {
      p_class_id: classes[0].id,
      p_assignment_ids: [assignment.id],
    }),
    'CSV',
  );
  fs.writeFileSync(out + '/representative-sanitized-gradebook.csv', csv);
  check(
    csv.includes('"\'=SUM(1,2), ""Unicode α""\ncoursework"'),
    'Formula-prefix, commas, quotes, Unicode and embedded newline escaped',
  );
  check(
    csv.includes('"\'=Ada, ""α""Learner"'),
    'Display name uses existing sanitized label and formula protection',
  );
  check(
    csv.includes('"21","17","16","1","80.95","94.12"'),
    'Independent CSV completion 17/21 and correctness 16/17',
  );
  check(
    csv.includes('"21","0","0","0","0.00","NULL","NULL","no_recorded_results"'),
    'Missing observations produce null correctness, not zero grade',
  );
  for (const role of ['free', 'expired', 'foreign', 'removed', 'learner'])
    await deny(
      c[role].rpc('export_assignment_gradebook', {
        p_class_id: classes[0].id,
        p_assignment_ids: [assignment.id],
      }),
      `${role} direct export denied`,
    );
  await deny(
    c.pro.rpc('export_assignment_gradebook', {
      p_class_id: classes[0].id,
      p_assignment_ids: [],
    }),
    'Empty export selection refused',
  );
  await deny(
    c.pro.rpc('export_assignment_gradebook', {
      p_class_id: classes[0].id,
      p_assignment_ids: Array.from({ length: 21 }, () => assignment.id),
    }),
    'Oversized export selection refused',
  );
  await deny(
    c.pro.rpc('export_assignment_gradebook', {
      p_class_id: f.freeClass.id,
      p_assignment_ids: [assignment.id],
    }),
    'Foreign export denied',
  );
  const draftArgs = {
    p_class_id: classes[0].id,
    p_title: 'Review substitution',
    p_blocks: [
      {
        activity: 'guided.u-substitution.v2',
        mode: 'guided',
        profile: 'intermediate',
        count: 5,
      },
      {
        activity: 'freeplay.u-sub.v2',
        mode: 'freeplay',
        profile: 'auto',
        count: 5,
      },
    ],
  };
  const draft = unwrap(
    await c.pro.rpc('create_remediation_draft', draftArgs),
    'review draft',
  );
  check(
    unwrap(
      await c.pro.from('assignments').select('status').eq('id', draft).single(),
    ).status === 'draft',
    'Remediation creates draft, never auto-publishes',
  );
  check(
    unwrap(
      await c.pro
        .from('assignment_items')
        .select('id')
        .eq('assignment_id', draft),
    ).length === 2,
    'Both comparable-family blocks present',
  );
  for (const role of ['free', 'expired', 'foreign', 'removed', 'learner'])
    await deny(
      c[role].rpc('create_remediation_draft', draftArgs),
      `${role} advanced draft mutation denied`,
    );
  await deny(
    c.pro.rpc('create_remediation_draft', {
      ...draftArgs,
      p_blocks: [{ ...draftArgs.p_blocks[0], answer: 'forbidden' }],
    }),
    'Unknown remediation field rejected atomically',
  );
  await deny(
    c.pro.rpc('create_remediation_draft', {
      ...draftArgs,
      p_blocks: [{ ...draftArgs.p_blocks[0], activity: 'arbitrary.custom' }],
    }),
    'Unsupported mathematical activity rejected',
  );
  const freeDraft = unwrap(
    await c.free
      .from('assignments')
      .insert({ class_id: f.freeClass.id, title: 'Free ordinary teaching' })
      .select('id')
      .single(),
    'Free creation',
  );
  check(!!freeDraft.id, 'Teacher Free ordinary authoring retained');
  for (const role of ['pro', 'learner', 'free'])
    await deny(
      c[role]
        .schema('classroom_private')
        .from('assignment_runtime_revisions')
        .update({ active: false })
        .eq('revision', 'm4-nonexistent-noop'),
      `${role} cannot mutate runtime readiness`,
    );
  // Downgrade affects advanced reads, not accepted results or continuing students.
  sql(
    `update public.workspace_entitlements set expires_at=now()-interval '1 second' where workspace_id='${workspace}';`,
  );
  await deny(
    c.pro.rpc('get_instructional_analytics', query),
    'Expired Pro advanced read denied immediately',
  );
  check(
    unwrap(
      await c.learner.rpc('record_assignment_problem_result', {
        ...base,
        p_problem_ordinal: 18,
        p_client_result_id: randomUUID(),
      }),
      'post-downgrade student',
    ) === 'recorded',
    'Downgrade preserves student completion',
  );
  check(
    unwrap(
      await c.pro.rpc('get_assignment_analytics', {
        p_assignment_id: assignment.id,
      }),
      'basic results',
    ) !== null,
    'Downgrade preserves ordinary assigned results',
  );
  report.passed = true;
} catch (e) {
  report.error = e.stack;
  process.exitCode = 1;
  console.error(e.stack);
} finally {
  if (f) await f.cleanup();
  report.cleanup = !!f;
  fs.writeFileSync(
    out + '/database-report.json',
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(
    JSON.stringify({
      passed: report.passed,
      checks: report.checks.length,
      cleanup: report.cleanup,
    }),
  );
}
