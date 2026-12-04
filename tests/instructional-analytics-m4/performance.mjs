import { performance } from 'node:perf_hooks';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import process from 'node:process';
import console from 'node:console';
import { Buffer } from 'node:buffer';
import { fixture, unwrap } from './localHarness.mjs';
const out = process.env.CALCURA_M4_EVIDENCE;
if (!out) throw Error('Evidence directory required');
const f = await fixture(),
  report = {
    scope:
      'Bounded local synthetic transport measurements; not gameplay or capacity certification',
    samples: [],
    passed: false,
  };
try {
  const a = await f.assignment({
    blocks: [
      {
        activity: 'guided.u-substitution.v2',
        mode: 'guided',
        profile: 'intermediate',
        count: 20,
      },
    ],
  });
  const evidence = {
    schemaVersion: 1,
    availability: 'complete',
    problemId: 'model-v1:latency-fixture',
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
  for (let i = 0; i < 10; i++)
    for (const version of [1, 2]) {
      const args = {
        p_assignment_item_id: a.items[0].id,
        p_problem_ordinal: 2 * i + version,
        p_client_result_id: randomUUID(),
        p_client_timestamp_ms: Date.now(),
        p_outcome: 'correct',
        p_attempts: 1,
        p_surrenders: 0,
        p_time_seconds: 1,
        p_grade_points: null,
        p_skill_id: 'uSub.standard',
        p_family: 'uSub',
        p_variant: 'standard',
        p_technique: 'uSub',
        p_source_difficulty: 'Intermediate',
        p_tier: 2,
        p_schema_version: 1,
        ...(version === 2 ? { p_step_evidence: evidence } : {}),
      };
      const t = performance.now();
      unwrap(
        await f.clients.learner.rpc(
          version === 1
            ? 'record_assignment_problem_result'
            : 'record_assignment_problem_result_v2',
          args,
        ),
      );
      report.samples.push({
        name:
          version === 1
            ? 'baseline terminal delivery'
            : 'terminal + diagnostic delivery',
        ms: performance.now() - t,
        bytes: Buffer.byteLength(JSON.stringify(args)),
      });
    }
  for (let i = 0; i < 5; i++) {
    const t = performance.now(),
      csv = unwrap(
        await f.clients.pro.rpc('export_assignment_gradebook', {
          p_class_id: f.classes[0].id,
          p_assignment_ids: [a.id],
        }),
      );
    report.samples.push({
      name: 'small gradebook export (2 enrollees)',
      ms: performance.now() - t,
      bytes: Buffer.byteLength(csv),
    });
  }
  report.passed = true;
} finally {
  await f.cleanup();
  report.cleanup = true;
  fs.writeFileSync(
    out + '/transport-performance.json',
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(
    JSON.stringify({ passed: report.passed, samples: report.samples.length }),
  );
}
