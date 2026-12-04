import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { URL } from 'node:url';

export const fixturePath =
  '/home/User/worktrees/Calcura-Classroom/parity-m1-db';
const raw = execFileSync(
  './node_modules/.bin/supabase',
  ['status', '--workdir', fixturePath, '-o', 'json'],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
);
export const config = JSON.parse(raw);
if (!['127.0.0.1', 'localhost'].includes(new URL(config.API_URL).hostname))
  throw Error('Local backend required');
export const client = (key = config.ANON_KEY) =>
  createClient(config.API_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
export const admin = client(config.SERVICE_ROLE_KEY);
export const sql = (s) =>
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_calcura-parity-m1',
      'psql',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-At',
      '-v',
      'ON_ERROR_STOP=1',
    ],
    { input: s, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
  );
export const unwrap = (r, label = 'operation') => {
  if (r.error) throw Error(`${label}: ${r.error.code} ${r.error.message}`);
  return r.data;
};
export async function fixture() {
  const readiness = JSON.parse(
    sql(
      "select coalesce(json_agg(row_to_json(r)),'[]') from (select revision,active from classroom_private.assignment_runtime_revisions) r;",
    ),
  );
  sql(
    "update classroom_private.assignment_runtime_revisions set active=true where revision in ('m1.1','m2.2');",
  );
  const users = [],
    workspaces = [],
    sessions = {},
    clients = {};
  const suffix = randomBytes(6).toString('hex'),
    password = randomBytes(24).toString('base64url');
  for (const role of [
    'pro',
    'free',
    'learner',
    'second',
    'foreign',
    'removed',
    'expired',
  ]) {
    const email = `m4-${role}-${suffix}@example.test`,
      u = unwrap(
        await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: {
            display_name:
              role === 'learner'
                ? '=Ada, "α"\nLearner'
                : role === 'second'
                  ? 'Noor'
                  : role,
          },
        }),
        'create local user',
      ).user;
    users.push(u.id);
    clients[role] = client();
    sessions[role] = unwrap(
      await clients[role].auth.signInWithPassword({ email, password }),
      'sign in',
    ).session;
    unwrap(
      await clients[role]
        .from('communication_preferences')
        .insert({ user_id: u.id, prompt_completed: true }),
      'existing consent',
    );
  }
  for (const role of ['pro', 'free', 'foreign', 'expired']) {
    const w = unwrap(
      await clients[role].rpc('ensure_personal_workspace'),
      'workspace',
    )[0].workspace_id;
    workspaces.push(w);
  }
  const workspace = workspaces[0];
  sql(
    `insert into public.workspace_entitlements(workspace_id,plan,status,source,effective_at,expires_at) values('${workspace}','pro','active','manual',now()-interval '1 day',null),('${workspaces[3]}','pro','active','manual',now()-interval '2 days',now()-interval '1 day');`,
  );
  const classes = unwrap(
    await clients.pro
      .from('classes')
      .insert([
        { workspace_id: workspace, name: 'M4 Calculus' },
        { workspace_id: workspace, name: 'M4 Applications' },
      ])
      .select('id,name'),
    'classes',
  );
  for (const c of classes) {
    const code = unwrap(
      await clients.pro.rpc('get_class_join_code', { p_class_id: c.id }),
      'join code',
    );
    unwrap(
      await clients.learner.rpc('join_class_by_code', { p_code: code }),
      'enroll',
    );
  }
  const code = unwrap(
    await clients.pro.rpc('get_class_join_code', { p_class_id: classes[0].id }),
    'join code',
  );
  unwrap(
    await clients.second.rpc('join_class_by_code', { p_code: code }),
    'second enrollee',
  );
  const freeClass = unwrap(
    await clients.free
      .from('classes')
      .insert({ workspace_id: workspaces[1], name: 'Free teaching' })
      .select('id')
      .single(),
    'free class',
  );
  const removedId = sessions.removed.user.id;
  sql(
    `insert into public.workspace_members(workspace_id,user_id,role) values('${workspace}','${removedId}','educator'); delete from public.workspace_members where workspace_id='${workspace}' and user_id='${removedId}';`,
  );
  async function assignment({
    title = 'M4 mixed assigned work',
    blocks = [
      {
        activity: 'guided.u-substitution.v2',
        mode: 'guided',
        profile: 'intermediate',
        count: 1,
      },
      {
        activity: 'freeplay.u-sub.v2',
        mode: 'freeplay',
        profile: 'auto',
        count: 1,
      },
    ],
    publish = true,
    classId = classes[0].id,
  } = {}) {
    const a = unwrap(
      await clients.pro
        .from('assignments')
        .insert({ class_id: classId, title })
        .select('id')
        .single(),
      'draft',
    );
    const items = unwrap(
      await clients.pro
        .from('assignment_items')
        .insert(
          blocks.map((b, i) => ({
            assignment_id: a.id,
            position: i,
            activity_contract_version: 2,
            activity_key: b.activity,
            practice_mode: b.mode,
            problem_count: b.count,
            generation_spec_version: 2,
            difficulty_profile: b.profile,
            variant_policy: 'same_for_all',
            generation_revision: 'm1.1',
            required_client_contract: 2,
          })),
        )
        .select('id,position'),
      'blocks',
    );
    if (publish)
      unwrap(
        await clients.pro.rpc('publish_assignment', { p_assignment_id: a.id }),
        'publication',
      );
    return { ...a, items: items.sort((a, b) => a.position - b.position) };
  }
  async function cleanup() {
    for (const session of Object.values(sessions))
      await admin.auth.admin.signOut(session.access_token, 'global');
    for (const id of [...users].reverse())
      unwrap(await admin.auth.admin.deleteUser(id), 'local cleanup');
    const remaining = unwrap(
      await admin.from('workspaces').select('id').in('id', workspaces),
      'cleanup check',
    );
    if (remaining.length) throw Error('Synthetic workspace cleanup incomplete');
    for (const r of readiness)
      sql(
        `update classroom_private.assignment_runtime_revisions set active=${r.active ? 'true' : 'false'} where revision='${r.revision}';`,
      );
  }
  return {
    users,
    workspaces,
    workspace,
    classes,
    freeClass,
    clients,
    sessions,
    assignment,
    cleanup,
  };
}
