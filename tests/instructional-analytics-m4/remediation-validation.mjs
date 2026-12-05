import assert from 'node:assert/strict';
import fs from 'node:fs';
import process from 'node:process';
import console from 'node:console';
import { randomBytes } from 'node:crypto';
import { client, admin, sql, unwrap } from './localHarness.mjs';
const out = process.env.CALCURA_M4_CORRECTION_EVIDENCE;
if (!out) throw Error('Evidence directory required');
const baseline = process.argv.includes('--baseline'),
  users = [],
  sessions = [],
  workspaces = [];
const report = { baseline, checks: [], passed: false },
  password = randomBytes(24).toString('base64url'),
  suffix = randomBytes(6).toString('hex');
const checks = (v, label) => {
  assert.ok(v, label);
  report.checks.push(label);
};
try {
  const clients = {},
    ids = {};
  for (const role of ['pro', 'free', 'foreign', 'student', 'removed']) {
    const email = `m4-correction-${role}-${suffix}@example.test`,
      u = unwrap(
        await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
        }),
      ).user;
    users.push(u.id);
    ids[role] = u.id;
    clients[role] = client();
    sessions.push(
      unwrap(await clients[role].auth.signInWithPassword({ email, password }))
        .session,
    );
  }
  for (const role of ['pro', 'free', 'foreign']) {
    const w = unwrap(await clients[role].rpc('ensure_personal_workspace'))[0]
      .workspace_id;
    workspaces.push(w);
  }
  const workspace = workspaces[0];
  sql(
    `insert into public.workspace_entitlements(workspace_id,plan,status,source,effective_at) values('${workspace}','pro','active','manual',now()-interval '1 day');`,
  );
  const classroom = unwrap(
    await clients.pro
      .from('classes')
      .insert({ workspace_id: workspace, name: 'M4 correction validation' })
      .select('id')
      .single(),
  );
  const code = unwrap(
    await clients.pro.rpc('get_class_join_code', { p_class_id: classroom.id }),
  );
  unwrap(await clients.student.rpc('join_class_by_code', { p_code: code }));
  sql(
    `insert into public.workspace_members(workspace_id,user_id,role) values('${workspace}','${ids.removed}','educator');delete from public.workspace_members where workspace_id='${workspace}' and user_id='${ids.removed}';`,
  );
  const count = async () =>
    unwrap(
      await clients.pro
        .from('assignments')
        .select('id')
        .eq('class_id', classroom.id),
    ).length;
  const args = {
    p_class_id: classroom.id,
    p_title: 'Validation witness',
    p_blocks: null,
  };
  if (baseline) {
    const before = await count(),
      r = await clients.pro.rpc('create_remediation_draft', args),
      after = await count();
    report.sqlNull = {
      error: r.error?.code ?? null,
      createdId: r.data,
      persistedDrafts: after - before,
    };
    checks(
      !r.error && after - before === 1,
      'Original direct RPC accepts SQL NULL and persists a zero-block draft',
    );
  } else {
    const good = {
      activity: 'guided.u-substitution.v2',
      mode: 'guided',
      profile: 'intermediate',
      count: 5,
    };
    const bads = [
      null,
      [],
      {},
      'blocks',
      1,
      true,
      [null],
      [1],
      [{}],
      [{ ...good, answer: 'forbidden' }],
      [{ ...good, count: null }],
      [{ ...good, count: '5' }],
      [{ ...good, count: 0 }],
      [{ ...good, count: 21 }],
      [{ ...good, count: 1.5 }],
      [{ ...good, activity: 'unsupported' }],
      [{ ...good, mode: 'freeplay' }],
      [
        {
          ...good,
          profile: 'beginner',
          activity: 'guided.improperInfinitePower.v2',
        },
      ],
      [{ ...good, mode: null }],
      [good, good, good],
      [good, { ...good, profile: 'unsupported' }],
    ];
    for (const [i, blocks] of bads.entries()) {
      const before = await count(),
        r = await clients.pro.rpc('create_remediation_draft', {
          ...args,
          p_blocks: blocks,
        });
      checks(!!r.error, `Invalid request ${i + 1} refused`);
      checks(
        (await count()) === before,
        `Invalid request ${i + 1} persists zero drafts`,
      );
    }
    // PostgREST null exercises SQL NULL. Exercise a literal JSON null separately
    // through the same authorized function in a rollback-only SQL transaction.
    const result = sql(
      `begin;select set_config('request.jwt.claim.sub','${ids.pro}',true);do $$ declare n integer; begin select count(*) into n from public.assignments where class_id='${classroom.id}';begin perform public.create_remediation_draft('${classroom.id}','JSON-null witness','null'::jsonb);raise exception 'JSON null unexpectedly accepted';exception when invalid_parameter_value then null;end;if (select count(*) from public.assignments where class_id='${classroom.id}')<>n then raise exception 'Invalid request persisted a draft';end if;end $$;rollback;`,
    );
    checks(
      result.includes('ROLLBACK'),
      'Literal JSON null rejected without persistent draft',
    );
    for (const role of ['free', 'foreign', 'student', 'removed']) {
      const r = await clients[role].rpc('create_remediation_draft', {
        ...args,
        p_blocks: [good],
      });
      checks(r.error?.code === '42501', `${role} direct mutation denied`);
    }
    checks(
      !!(
        await client().rpc('create_remediation_draft', {
          ...args,
          p_blocks: [good],
        })
      ).error,
      'Anonymous direct mutation denied',
    );
    for (const blocks of [
      [good],
      [
        good,
        {
          activity: 'freeplay.u-sub.v2',
          mode: 'freeplay',
          profile: 'auto',
          count: 2,
        },
      ],
    ]) {
      const id = unwrap(
        await clients.pro.rpc('create_remediation_draft', {
          ...args,
          p_blocks: blocks,
        }),
      );
      checks(
        unwrap(
          await clients.pro
            .from('assignments')
            .select('status')
            .eq('id', id)
            .single(),
        ).status === 'draft',
        'Valid request remains a draft',
      );
      checks(
        unwrap(
          await clients.pro
            .from('assignment_items')
            .select('id')
            .eq('assignment_id', id),
        ).length === blocks.length,
        'One/two-block count preserved',
      );
    }
    sql(
      `update public.workspace_entitlements set expires_at=now()-interval '1 second' where workspace_id='${workspace}';`,
    );
    checks(
      (
        await clients.pro.rpc('create_remediation_draft', {
          ...args,
          p_blocks: [good],
        })
      ).error?.code === '42501',
      'Expired Pro mutation denied',
    );
    checks(
      (await count()) === 2,
      'Only the two intentionally valid drafts exist',
    );
  }
  report.passed = true;
} catch (e) {
  report.error = e.stack;
  process.exitCode = 1;
  console.error(e.stack);
} finally {
  for (const s of sessions)
    await admin.auth.admin.signOut(s.access_token, 'global');
  for (const id of users.reverse())
    unwrap(await admin.auth.admin.deleteUser(id));
  report.cleanup = workspaces.length
    ? unwrap(await admin.from('workspaces').select('id').in('id', workspaces))
        .length === 0
    : true;
  fs.writeFileSync(
    out + `/remediation-${baseline ? 'original' : 'corrected'}.json`,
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
