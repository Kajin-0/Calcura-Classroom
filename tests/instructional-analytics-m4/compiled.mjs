// Actual compiled applications + isolated backend. Fixture results and genuine UI
// completions are reported separately. Never executes against a hosted project.
/* global window, document, localStorage, sessionStorage, location, DataTransfer, ClipboardEvent, MessageEvent, innerWidth, queueMicrotask, fetch, URL, BroadcastChannel */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { Buffer } from 'node:buffer';
import { performance } from 'node:perf_hooks';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fixture, config, sql, unwrap } from './localHarness.mjs';
import { chromium, expect } from '@playwright/test';
const require = createRequire('/home/User/Calcura/package.json'),
  { require: load } = require('tsx/cjs/api');
const {
  construct,
} = require('/home/User/Calcura/tests/improper-integration/keyboard.cjs');
const { KEYBOARD_LAYOUTS, resolveKey } = load(
  '/home/User/Calcura/components/keyboard/keyboardLayouts.ts',
  import.meta.url,
);
const { getIndependentVariableSpec, differentialLatexForIndependent } = load(
  '/home/User/Calcura/services/math/independentVariable.ts',
  import.meta.url,
);
const out = process.env.CALCURA_M4_EVIDENCE;
if (!out) throw Error('Evidence required');
const run = fs.mkdtempSync(path.join(out, 'compiled-run-')),
  report = {
    passed: false,
    checks: [],
    uiCompletions: [],
    screenshots: [],
    timings: [],
    errors: [],
    mobileInputs: [],
  };
const teacherUrl = 'http://127.0.0.1:48375',
  studentUrl = 'http://127.0.0.1:48376',
  servers = [],
  scaleUsers = [];
let f, browser;
const note = (s) => {
  report.checks.push(s);
  console.log(s);
};
async function serve(name, cwd, port) {
  const fd = fs.openSync(path.join(run, `${name}-server.log`), 'w');
  const child = spawn(
    process.execPath,
    [
      cwd + '/node_modules/vite/bin/vite.js',
      'preview',
      '--outDir',
      path.join(out, `compiled-${name}`),
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      '--strictPort',
    ],
    { cwd, stdio: ['ignore', fd, fd] },
  );
  servers.push(child);
  fs.closeSync(fd);
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}`)).ok) return;
    } catch {
      /* Wait for the owned preview server to become ready. */
    }
    await delay(100);
  }
  throw Error('Server unavailable');
}
async function context(role) {
  const c = await browser.newContext({
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
    locale: 'en-US',
    timezoneId: 'UTC',
  });
  await c.addInitScript((session) => {
    if (location.protocol !== 'http:') return;
    if (!sessionStorage.getItem('m4-auth')) {
      localStorage.setItem('sb-127-auth-token', JSON.stringify(session));
      sessionStorage.setItem('m4-auth', '1');
    }
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(...args) {
        super(...args);
        this.addEventListener('message', ({ data }) => {
          if (data?.problem) (window.__models ??= []).push(data.problem);
        });
      }
      postMessage(data, ...rest) {
        if (data?.request && window.__failNextCheck) {
          window.__failNextCheck = false;
          queueMicrotask(() =>
            this.dispatchEvent(
              new MessageEvent('message', {
                data: {
                  id: data.id,
                  ok: false,
                  error: 'Controlled diagnostic test transport failure',
                },
              }),
            ),
          );
          return;
        }
        super.postMessage(data, ...rest);
      }
    };
  }, f.sessions[role]);
  c.on('page', (p) => p.on('pageerror', (e) => report.errors.push(e.message)));
  await c.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (
      [teacherUrl, studentUrl, config.API_URL].includes(u.origin) ||
      ['blob:', 'data:'].includes(u.protocol)
    )
      return r.continue();
    return r.abort();
  });
  return c;
}
const snapshot = (p, id) =>
  p.evaluate(
    (id) => JSON.parse(localStorage.getItem(`calcura.activeSession.v2.${id}`)),
    id,
  );
async function input(p, problem, step, index, answer) {
  const independent =
    getIndependentVariableSpec(problem.independentVariable ?? 'x')?.latex ??
    'x';
  const context =
    problem.difficulty === 'FreePlay'
      ? {
          independent,
          dependent: null,
          secondary: 'u',
          secondary2: null,
          differential: 'du',
          differential2: differentialLatexForIndependent(independent),
          needsDu: true,
          needsDv: false,
        }
      : undefined;
  const keyboardStep = {
    ...step,
    correctExpression: (answer ?? step.correctExpression).replace(
      /\^\{(-?\d+)\/(\d+)\}/g,
      (_, a, b) => `^{\\frac{${a}}{${b}}}`,
    ),
  };
  const built = construct(problem, keyboardStep, index, independent, context);
  const bindings = KEYBOARD_LAYOUTS.flatMap((layout) =>
    layout.rows.flat().map((key, index) => ({
      layout: layout.label,
      index,
      ...resolveKey(key, built.context),
    })),
  );
  for (const action of built.plan) {
    if (action.action === 'right') {
      await p
        .getByRole('button', { name: 'Cursor right', exact: true })
        .click();
      continue;
    }
    const binding = bindings.find((b) => b.token === action.key);
    assert(binding, `Existing primary token ${action.key}`);
    await p.getByRole('tab', { name: binding.layout, exact: true }).click();
    await p
      .getByRole('group', { name: `${binding.layout} keys`, exact: true })
      .getByRole('button')
      .nth(binding.index)
      .click();
  }
  const actual = await p
    .getByRole('textbox', {
      name:
        problem.difficulty === 'FreePlay'
          ? 'Final answer'
          : 'Guided step answer',
      exact: true,
    })
    .evaluate((el) => {
      const data = new DataTransfer();
      el.dispatchEvent(
        new ClipboardEvent('copy', {
          bubbles: true,
          cancelable: true,
          clipboardData: data,
        }),
      );
      return data.getData('text/plain');
    });
  report.mobileInputs.push({
    index,
    serialized: built.serialized,
    actual,
    expected: step.correctExpression,
    wrong: answer !== undefined,
  });
  assert.equal(
    actual,
    built.serialized,
    'Actual mobile serialization must match command construction',
  );
  await p.getByRole('button', { name: 'Submit answer', exact: true }).click();
}
async function clear(p) {
  await p
    .getByRole('button', { name: 'Clear all', exact: true })
    .click({ delay: 350 });
  await delay(50);
}
async function continueStep(p) {
  await p
    .getByRole('button', { name: 'Continue', exact: true })
    .waitFor({ state: 'visible', timeout: 30000 });
  await p.getByRole('button', { name: 'Continue', exact: true }).click();
}
async function openAssignment(p, title) {
  await p.goto(studentUrl);
  const prompt = p.getByRole('button', { name: 'Not now', exact: true });
  if (await prompt.isVisible()) await prompt.click();
  await p
    .getByRole('button', { name: 'Classroom assignments', exact: true })
    .click();
  await p.getByRole('button', { name: new RegExp(title) }).click();
  await p
    .getByRole('button', { name: /^(Start|Continue) assignment$/ })
    .click();
  await expect(
    p.getByRole('button', { name: 'Submit answer', exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await expect
    .poll(async () => (await snapshot(p, f.sessions.learner.user.id))?.problem)
    .toBeTruthy();
  return (await snapshot(p, f.sessions.learner.user.id)).problem;
}
async function geometry(p, name) {
  await p.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [360, 740],
    [844, 390],
    [768, 1024],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height });
    await delay(150);
    await expect
      .poll(() =>
        p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      )
      .toBe(true);
    const file = `${name}-${width}x${height}.png`;
    await p.screenshot({ path: path.join(run, file) });
    report.screenshots.push(file);
  }
}
const ownResults = () =>
  f.clients.learner
    .from('assignment_problem_results')
    .select('*')
    .then((r) => unwrap(r, 'own results'));
async function diagnosticLifecycle() {
  const a = await f.assignment({
    title: 'M4 diagnostic lifecycle',
    publish: false,
    blocks: [
      {
        activity: 'guided.u-substitution.v2',
        mode: 'guided',
        profile: 'intermediate',
        count: 3,
      },
      {
        activity: 'guided.improperInfinitePower.v2',
        mode: 'guided',
        profile: 'intermediate',
        count: 1,
      },
    ],
  });
  const parameterCatalog = JSON.parse(
    fs.readFileSync(
      '/home/User/Calcura/services/classroom/assignmentParameterCatalog.json',
      'utf8',
    ),
  );
  const spec = parameterCatalog.variants.find(
    (v) => v.id === 'improperInfinitePower',
  );
  const tuple = spec.tuples.find((t) => {
    const p = Object.fromEntries(
      spec.fields.map((field, i) => [field.key, t[i]]),
    );
    return (
      p.k === 1 &&
      p.denominator === 1 &&
      p.shift === 1 &&
      p.power === 2 &&
      p.powerDenominator === 1
    );
  });
  assert(tuple);
  const slots = unwrap(
    await f.clients.pro.rpc('prepare_assignment_authoring_slots', {
      p_assignment_id: a.id,
    }),
  );
  for (const slot of slots)
    unwrap(
      await f.clients.pro.rpc('configure_assignment_question', {
        p_slot_id: slot.id,
        p_expected_updated_at: slot.updated_at,
        p_configuration: {
          schemaVersion: 1,
          constructorRevision: 'm2.2',
          variant:
            slot.assignment_item_id === a.items[0].id
              ? 'polynomial-u-sub.different_coeff'
              : spec.id,
          parameters:
            slot.assignment_item_id === a.items[0].id
              ? { k: 1, c: 2, n: 3 }
              : Object.fromEntries(
                  spec.fields.map((field, i) => [field.key, tuple[i]]),
                ),
        },
      }),
    );
  unwrap(
    await f.clients.pro.rpc('publish_assignment', { p_assignment_id: a.id }),
  );
  const c = await context('learner'),
    p = await c.newPage();
  p.setDefaultTimeout(20000);
  let model = await openAssignment(p, 'M4 diagnostic lifecycle');
  await p.evaluate(() => {
    window.__failNextCheck = true;
  });
  await input(p, model, model.steps[0], 0);
  await expect(
    p.getByText('Checking failed. Try again.', { exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await expect
    .poll(
      async () =>
        (await snapshot(p, f.sessions.learner.user.id))?.guided?.attempts,
    )
    .toBe(0);
  assert.equal(await p.evaluate(() => window.__failNextCheck), false);
  await p.getByRole('button', { name: 'Submit answer', exact: true }).click();
  await continueStep(p);
  await expect
    .poll(
      async () =>
        (await snapshot(p, f.sessions.learner.user.id))?.guided
          ?.assignmentStepOutcomes?.length,
    )
    .toBe(1);
  assert.equal((await ownResults()).length, 0);
  note(
    'Controlled real worker failure is uncharged; accepted retry records one step, no premature terminal result',
  );
  await p.goto(studentUrl);
  assert.equal((await ownResults()).length, 0);
  // Explicit old-client session fixture: preserve all mathematical state and
  // remove only the field absent in old releases. This is not a UI event claim.
  await p.evaluate((id) => {
    const key = `calcura.activeSession.v2.${id}`,
      s = JSON.parse(localStorage.getItem(key));
    delete s.guided.assignmentStepOutcomes;
    localStorage.setItem(key, JSON.stringify(s));
  }, f.sessions.learner.user.id);
  await p.reload();
  await p
    .getByRole('button', { name: 'Continue problem', exact: true })
    .click();
  for (let i = 1; i < model.steps.length; i++) {
    await input(p, model, model.steps[i], i);
    await continueStep(p);
  }
  await expect.poll(async () => (await ownResults()).length).toBe(1);
  let data = unwrap(
    await f.clients.pro.rpc('get_instructional_analytics', {
      p_workspace_id: f.workspace,
      p_assignment_id: a.id,
    }),
  );
  assert.equal(data.results[0].evidence_availability, 'legacy_unavailable');
  assert.deepEqual(data.results[0].step_evidence.steps, []);
  note(
    'Actual restored legacy-session completion remains valid with explicitly unavailable historical step dispositions',
  );
  await p
    .getByRole('button', { name: 'Next assigned problem', exact: true })
    .click();
  await expect(
    p.getByRole('button', { name: 'Submit answer', exact: true }),
  ).toBeVisible();
  await expect
    .poll(async () => {
      const s = await snapshot(p, f.sessions.learner.user.id);
      return (
        !s?.assignmentRun?.pendingNextProblem &&
        s?.assignmentRun?.problemOrdinal
      );
    })
    .toBe(2);
  model = (await snapshot(p, f.sessions.learner.user.id)).problem;
  for (let i = 0; i < model.steps.length - 1; i++) {
    await input(p, model, model.steps[i], i);
    await continueStep(p);
  }
  for (let i = 0; i < 3; i++) {
    await clear(p);
    await input(p, model, model.steps.at(-1), model.steps.length - 1, '0');
    if (i < 2)
      await expect(p.getByText('Not quite', { exact: true })).toBeVisible();
  }
  await continueStep(p);
  await expect.poll(async () => (await ownResults()).length).toBe(2);
  data = unwrap(
    await f.clients.pro.rpc('get_instructional_analytics', {
      p_workspace_id: f.workspace,
      p_assignment_id: a.id,
    }),
  );
  const surrendered = data.results.find((r) => r.problem_ordinal === 2);
  assert.equal(surrendered.attempts, 7);
  assert.equal(surrendered.surrenders, 1);
  assert.equal(
    surrendered.step_evidence.steps.at(-1).disposition,
    'surrendered',
  );
  assert.equal(surrendered.step_evidence.steps.at(-1).submissions, 3);
  report.uiCompletions.push({
    mode: 'guided',
    case: 'final-step surrender',
    evidence: surrendered.step_evidence,
  });
  note(
    'Final-step surrender records exactly three final submissions, seven total and one surrendered occurrence',
  );
  await p
    .getByRole('button', { name: 'Next assigned problem', exact: true })
    .click();
  await expect(
    p.getByRole('button', { name: 'Submit answer', exact: true }),
  ).toBeVisible();
  await expect
    .poll(async () => {
      const s = await snapshot(p, f.sessions.learner.user.id);
      return (
        !s?.assignmentRun?.pendingNextProblem &&
        s?.assignmentRun?.problemOrdinal
      );
    })
    .toBe(3);
  model = (await snapshot(p, f.sessions.learner.user.id)).problem;
  await input(p, model, model.steps[0], 0);
  await continueStep(p);
  await expect
    .poll(
      async () =>
        (await snapshot(p, f.sessions.learner.user.id))?.guided
          ?.assignmentStepOutcomes?.length,
    )
    .toBe(1);
  // Real SDK account broadcast. The saved partial evidence stays with its owner;
  // a different account receives no previous owner's terminal result or outbox.
  await p.evaluate((session) => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify(session));
    const channel = new BroadcastChannel('sb-127-auth-token');
    channel.postMessage({ event: 'SIGNED_IN', session });
    channel.close();
  }, f.sessions.second);
  await delay(700);
  assert.equal(
    unwrap(
      await f.clients.second.from('assignment_problem_results').select('id'),
    ).length,
    0,
  );
  const outbox = await p.evaluate(
    (id) =>
      Object.keys(localStorage).filter((k) =>
        k.startsWith(`calcura.classroomResult.v1.${id}.`),
      ),
    f.sessions.second.user.id,
  );
  assert.equal(outbox.length, 0);
  await p.evaluate((session) => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify(session));
    const channel = new BroadcastChannel('sb-127-auth-token');
    channel.postMessage({ event: 'SIGNED_IN', session });
    channel.close();
  }, f.sessions.learner);
  await p.goto(studentUrl);
  await p
    .getByRole('button', { name: 'Continue problem', exact: true })
    .click();
  for (let i = 1; i < model.steps.length; i++) {
    await input(p, model, model.steps[i], i);
    await continueStep(p);
  }
  await expect.poll(async () => (await ownResults()).length).toBe(3);
  note(
    'Account transition retains owner-scoped partial evidence and creates no foreign result',
  );
  await p
    .getByRole('button', { name: 'Next assigned problem', exact: true })
    .click();
  await expect(
    p.getByRole('button', { name: 'Submit answer', exact: true }),
  ).toBeVisible();
  await expect
    .poll(async () => {
      const s = await snapshot(p, f.sessions.learner.user.id);
      return (
        !s?.assignmentRun?.pendingNextProblem &&
        s?.problem?.improperIntegral &&
        s?.assignmentRun?.itemId
      );
    })
    .toBe(a.items[1].id);
  model = (await snapshot(p, f.sessions.learner.user.id)).problem;
  for (let i = 0; i < model.steps.length; i++) {
    const s = model.steps[i];
    if (s.classification) {
      const option = s.classification.options.find(
        (o) => o.id === s.correctExpression,
      );
      assert(option);
      await p.getByRole('button', { name: option.label, exact: true }).click();
    } else await input(p, model, s, i);
    await continueStep(p);
  }
  await expect.poll(async () => (await ownResults()).length).toBe(4);
  data = unwrap(
    await f.clients.pro.rpc('get_instructional_analytics', {
      p_workspace_id: f.workspace,
      p_assignment_id: a.id,
    }),
  );
  const improper = data.results.find((r) => r.item_id === a.items[1].id);
  assert.equal(improper.evidence_availability, 'complete');
  assert(improper.step_evidence.steps.every((s) => s.role));
  report.uiCompletions.push({
    mode: 'guided',
    case: 'aligned authored improper roles',
    evidence: improper.step_evidence,
  });
  const tc = await context('pro'),
    tp = await tc.newPage();
  await tp.goto(
    `${teacherUrl}/app/analytics?assignment=${a.id}&class=${f.classes[0].id}`,
  );
  await expect(
    tp.getByRole('rowheader', { name: /Antiderivative/ }).first(),
  ).toBeVisible();
  await geometry(tp, 'teacher-aligned-diagnostics');
  note(
    'Actual improper flow produces trusted aligned roles, rendered by Pro diagnostics',
  );
  await p.goto(studentUrl);
  await p.getByRole('button', { name: 'My Calcura', exact: true }).click();
  await p.getByRole('button', { name: 'Curriculum', exact: true }).click();
  await p.getByLabel('Find a technique').fill('Basic trigonometric');
  await p
    .getByRole('button', { name: 'Practice Beginner', exact: true })
    .click();
  await expect
    .poll(async () => (await snapshot(p, f.sessions.learner.user.id))?.problem)
    .toBeTruthy();
  model = (await snapshot(p, f.sessions.learner.user.id)).problem;
  assert(!(await snapshot(p, f.sessions.learner.user.id)).assignmentRun);
  for (let i = 0; i < model.steps.length; i++) {
    await input(p, model, model.steps[i], i);
    await continueStep(p);
  }
  assert.equal((await ownResults()).length, 4);
  note(
    'Actual personal Guided completion creates no assignment result or diagnostic evidence',
  );
}
async function finalControls() {
  const a = await f.assignment({ title: 'M4 final control verification' });
  const c = await context('pro'),
    p = await c.newPage();
  p.setDefaultTimeout(20000);
  await p.goto(
    `${teacherUrl}/app/analytics?class=${f.classes[0].id}&assignment=${a.id}`,
  );
  await expect(
    p.getByRole('heading', { name: 'Student performance' }),
  ).toBeVisible();
  await p
    .getByRole('combobox', { name: /^Student/ })
    .selectOption(f.sessions.learner.user.id);
  await expect(p).toHaveURL(
    new RegExp('student=' + f.sessions.learner.user.id),
  );
  await expect(p.getByText(/Guided · 1 students/)).toBeVisible();
  await p
    .getByRole('combobox', { name: /^Class/ })
    .selectOption(f.classes[1].id);
  await expect
    .poll(() => new URL(p.url()).searchParams.has('student'))
    .toBe(false);
  await expect
    .poll(() => new URL(p.url()).searchParams.has('assignment'))
    .toBe(false);
  await p
    .getByRole('combobox', { name: /^Class/ })
    .selectOption(f.classes[0].id);
  await p
    .getByText('Polynomial substitution · 0 matched students', { exact: true })
    .click();
  const trigger = p
    .getByRole('button', {
      name: 'Draft comparable-family practice',
      exact: true,
    })
    .first();
  await trigger.click();
  await expect(
    p.getByRole('heading', { name: 'Review follow-up practice' }),
  ).toBeFocused();
  await p.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(trigger).toBeFocused();
  note(
    'Final compiled class/student filters clear dependent scope; remediation focus and cancellation restore the initiating action',
  );
  const records = unwrap(
    await f.clients.pro
      .from('assignments')
      .select('id')
      .eq('class_id', f.classes[0].id),
  );
  assert.equal(records.length, 1);
  await p.goto(
    `${teacherUrl}/app/analytics?class=${f.classes[0].id}&start=invalid`,
  );
  await expect(p.getByRole('alert')).toBeVisible();
  assert.deepEqual(report.errors, []);
  note(
    'Invalid date scope gives a recoverable error; canceled remediation creates no draft',
  );
  await p.goto(`${teacherUrl}/app/analytics?class=${f.classes[0].id}`);
  await expect(
    p.getByRole('heading', { name: 'Student performance' }),
  ).toBeVisible();
  await geometry(p, 'final-pro-analytics');
  const fc = await context('free'),
    fp = await fc.newPage();
  await fp.goto(`${teacherUrl}/app/analytics`);
  await expect(
    fp.getByText(
      /Basic class, student and assignment results remain available/,
    ),
  ).toBeVisible();
  note(
    'Final compiled Free capability boundary remains explicit and non-blocking',
  );
}
try {
  f = await fixture();
  browser = await chromium.launch();
  await serve('student', '/home/User/Calcura', 48376);
  await serve('classroom', '/home/User/Calcura-Classroom', 48375);
  if (process.env.CALCURA_M4_SCENARIO === 'controls') {
    await finalControls();
  } else if (process.env.CALCURA_M4_SCENARIO === 'lifecycle') {
    await diagnosticLifecycle();
  } else {
    const a = await f.assignment({
      title: 'M4 actual mixed coursework',
      publish: false,
    });
    const slots = unwrap(
      await f.clients.pro.rpc('prepare_assignment_authoring_slots', {
        p_assignment_id: a.id,
      }),
      'prepare configured slot',
    );
    const slot = slots.find((s) => s.assignment_item_id === a.items[0].id);
    unwrap(
      await f.clients.pro.rpc('configure_assignment_question', {
        p_slot_id: slot.id,
        p_expected_updated_at: slot.updated_at,
        p_configuration: {
          schemaVersion: 1,
          constructorRevision: 'm2.2',
          variant: 'polynomial-u-sub.different_coeff',
          parameters: { k: 1, c: 2, n: 3 },
        },
      }),
      'configure',
    );
    const tc = await context('pro'),
      tp = await tc.newPage();
    tp.setDefaultTimeout(20000);
    await tp.goto(
      `${teacherUrl}/app/classes/${f.classes[0].id}/assignments/${a.id}`,
    );
    await tp
      .getByRole('button', { name: 'Preview questions', exact: true })
      .first()
      .click();
    await expect(tp.locator('iframe')).toBeVisible();
    const frame = tp.frameLocator('iframe').first();
    await expect(
      frame.getByRole('button', { name: 'Submit answer', exact: true }),
    ).toBeVisible({ timeout: 30000 });
    const model = await tp
      .locator('iframe')
      .evaluate((el) => el.contentWindow.__models?.at(-1))
      .catch(() => null);
    // Read-only worker observation is used only to build the known mobile response;
    // all answer construction and submission still use actual keyboard controls.
    const previewFrame = tp
      .frames()
      .find((fr) => fr.url().startsWith(studentUrl));
    const previewModel =
      model ?? (await previewFrame.evaluate(() => window.__models?.at(-1)));
    assert(previewModel);
    await input(previewFrame, previewModel, previewModel.steps[0], 0);
    await continueStep(previewFrame);
    assert.equal((await ownResults()).length, 0);
    note(
      'Interactive preview grades normally and creates no assignment results',
    );
    await tp
      .getByRole('button', { name: 'Close student view', exact: true })
      .click();
    await tp
      .getByRole('button', { name: 'Publish assignment', exact: true })
      .click();
    await tp
      .getByRole('group', { name: 'Publish this assignment?', exact: true })
      .getByRole('button', { name: 'Publish assignment', exact: true })
      .click();
    await expect(tp.getByText(/Content.*locked/)).toBeVisible();
    note(
      'Instructor publishes configured Guided and ordinary Free Play through actual UI',
    );
    const sc = await context('learner'),
      sp = await sc.newPage();
    sp.setDefaultTimeout(20000);
    let problem = await openAssignment(sp, 'M4 actual mixed coursework');
    assert.equal(problem.steps.length, 5);
    // First-submission success; then one charged wrong answer followed by success.
    await input(sp, problem, problem.steps[0], 0);
    await continueStep(sp);
    await input(sp, problem, problem.steps[1], 1, '0');
    await expect(sp.getByText('Not quite', { exact: true })).toBeVisible();
    await clear(sp);
    await input(sp, problem, problem.steps[1], 1);
    await continueStep(sp);
    await expect
      .poll(
        async () =>
          (await snapshot(sp, f.sessions.learner.user.id))?.guided
            ?.assignmentStepOutcomes?.length,
      )
      .toBe(2);
    await sp.reload();
    await sp
      .getByRole('button', { name: 'Continue problem', exact: true })
      .click();
    await expect(
      sp.getByRole('button', { name: 'Submit answer', exact: true }),
    ).toBeVisible();
    for (let i = 0; i < 3; i++) {
      await clear(sp);
      await input(sp, problem, problem.steps[2], 2, '0');
      if (i < 2)
        await expect(sp.getByText('Not quite', { exact: true })).toBeVisible();
    }
    await continueStep(sp);
    await input(sp, problem, problem.steps[3], 3);
    await continueStep(sp);
    await sc.setOffline(true);
    await input(sp, problem, problem.steps[4], 4);
    await continueStep(sp);
    await expect(sp.locator('[data-screen="completion"]')).toBeVisible();
    const pending = await sp.evaluate(() =>
      Object.keys(localStorage)
        .filter((k) => k.startsWith('calcura.classroomResult.v1.'))
        .map((k) => JSON.parse(localStorage.getItem(k))),
    );
    assert.equal(pending.length, 1);
    assert.deepEqual(
      pending[0].record.stepEvidence.steps.map((s) => [
        s.submissions,
        s.disposition,
      ]),
      [
        [1, 'correct'],
        [2, 'correct'],
        [3, 'surrendered'],
        [1, 'correct'],
        [1, 'correct'],
      ],
    );
    assert.equal(pending[0].record.attempts, 8);
    assert.equal(pending[0].record.surrenders, 1);
    assert.equal((await ownResults()).length, 0);
    report.uiCompletions.push({
      mode: 'guided',
      attempts: 8,
      surrenders: 1,
      evidence: pending[0].record.stepEvidence,
    });
    note(
      'Actual first/retry/surrender/final-step accounting, reload restoration and offline terminal capture match observed actions',
    );
    await sc.setOffline(false);
    await expect.poll(async () => (await ownResults()).length).toBe(1);
    await sp
      .getByRole('button', { name: 'Next assigned problem', exact: true })
      .click();
    await expect(
      sp.getByRole('button', { name: 'Submit answer', exact: true }),
    ).toBeVisible();
    await expect
      .poll(async () => (await snapshot(sp, f.sessions.learner.user.id))?.mode)
      .toBe('freeplay');
    problem = (await snapshot(sp, f.sessions.learner.user.id)).problem;
    await input(sp, problem, { correctExpression: problem.correctAnswer }, 0);
    await continueStep(sp);
    await expect.poll(async () => (await ownResults()).length).toBe(2);
    report.uiCompletions.push({
      mode: 'freeplay',
      attempts: 1,
      diagnostics: false,
    });
    note(
      'Mixed-mode progression and independent solution use normal mobile input; Free Play creates no step evidence',
    );
    // Replay exactly the accepted terminal transport: first accepted evidence remains.
    const rec = pending[0].record;
    const replay = {
      p_assignment_item_id: rec.assignmentItemId,
      p_problem_ordinal: rec.problemOrdinal,
      p_client_result_id: rec.clientResultId,
      p_client_timestamp_ms: rec.clientTimestampMs,
      p_outcome: rec.outcome,
      p_attempts: rec.attempts,
      p_surrenders: rec.surrenders,
      p_time_seconds: rec.timeSeconds,
      p_grade_points: rec.gradePoints,
      p_skill_id: rec.skillId,
      p_family: rec.family,
      p_variant: rec.variant,
      p_technique: rec.technique,
      p_source_difficulty: rec.sourceDifficulty,
      p_tier: rec.tier,
      p_schema_version: 1,
      p_step_evidence: rec.stepEvidence,
    };
    assert.equal(
      unwrap(
        await f.clients.learner.rpc(
          'record_assignment_problem_result_v2',
          replay,
        ),
      ),
      'duplicate',
    );
    await tp.goto(`${teacherUrl}/app/analytics?class=${f.classes[0].id}`);
    await expect(
      tp.getByRole('heading', { name: 'Student performance' }),
    ).toBeVisible();
    await expect(
      tp.getByText(/1 results with complete diagnostics/),
    ).toBeVisible();
    await tp
      .getByRole('button', { name: /100.0%|0.0%/ })
      .first()
      .click();
    await expect(tp.getByLabel('Observed result detail')).toBeVisible();
    await geometry(tp, 'teacher-pro-diagnostics');
    note(
      'Pro matrix, problem-specific diagnostic drill-down and instructor results reflect genuine UI completions without duplicate inflation',
    );
    await tp
      .getByText('Polynomial substitution · 0 matched students', {
        exact: true,
      })
      .click();
    await tp
      .getByRole('button', {
        name: 'Draft comparable-family practice',
        exact: true,
      })
      .first()
      .click();
    await expect(tp.getByLabel('Review remediation draft')).toBeVisible();
    await tp
      .getByLabel('Assignment title', { exact: true })
      .fill('M4 instructor-reviewed follow-up');
    await tp
      .getByRole('button', { name: 'Create follow-up draft', exact: true })
      .click();
    await expect(
      tp.getByText('M4 instructor-reviewed follow-up', { exact: true }).first(),
    ).toBeVisible();
    assert.equal(
      unwrap(
        await f.clients.pro
          .from('assignments')
          .select('status')
          .eq('title', 'M4 instructor-reviewed follow-up')
          .single(),
      ).status,
      'draft',
    );
    note(
      'Actual instructor remediation workflow creates editable class draft and never auto-publishes',
    );
    await tp.goto(
      `${teacherUrl}/app/analytics?class=${f.classes[0].id}&assignment=${a.id}`,
    );
    await expect(
      tp.getByRole('button', { name: 'Export gradebook CSV', exact: true }),
    ).toBeEnabled();
    const download = tp.waitForEvent('download');
    await tp
      .getByRole('button', { name: 'Export gradebook CSV', exact: true })
      .click();
    const d = await download;
    await d.saveAs(path.join(run, 'ui-gradebook.csv'));
    const csv = fs.readFileSync(path.join(run, 'ui-gradebook.csv'), 'utf8');
    assert(csv.includes('"2","2","1","1","100.00","50.00"'));
    note(
      'Actual authorized CSV download agrees with independent 2/2 completion and 1/2 terminal correctness',
    );
    const fc = await context('free'),
      fp = await fc.newPage();
    await fp.goto(`${teacherUrl}/app/analytics`);
    await expect(
      fp.getByText(
        /Basic class, student and assignment results remain available/,
      ),
    ).toBeVisible();
    await fp.goto(teacherUrl + '/app');
    await expect(
      fp.getByRole('heading', { name: 'Dashboard', exact: true }),
    ).toBeVisible();
    await geometry(fp, 'teacher-free');
    note(
      'Teacher Free ordinary dashboard remains available and advanced access shows distinct capability state',
    );
    // Bounded larger-cohort fixture; these are explicitly seeded, not UI completions.
    const scaleClass = unwrap(
      await f.clients.pro
        .from('classes')
        .insert({ workspace_id: f.workspace, name: 'M4 200-learner benchmark' })
        .select('id')
        .single(),
    );
    const scale = await f.assignment({
      classId: scaleClass.id,
      title: 'M4 benchmark fixture',
      blocks: [
        {
          activity: 'guided.u-substitution.v2',
          mode: 'guided',
          profile: 'intermediate',
          count: 10,
        },
        {
          activity: 'freeplay.u-sub.v2',
          mode: 'freeplay',
          profile: 'auto',
          count: 10,
        },
      ],
    });
    for (let i = 0; i < 200; i++) scaleUsers.push(randomUUID());
    sql(`insert into auth.users(id,email,raw_user_meta_data) values ${scaleUsers.map((id, i) => `('${id}','m4-scale-${id}@example.test','{"display_name":"Learner ${i + 1}"}')`).join(',')}; insert into public.class_enrollments(class_id,student_user_id) values ${scaleUsers.map((id) => `('${scaleClass.id}','${id}')`).join(',')};
 insert into public.assignment_problem_results(assignment_item_id,student_user_id,problem_ordinal,client_result_id,client_timestamp_ms,outcome,attempts,surrenders,time_seconds,skill_id,family,variant,technique,source_difficulty,tier)
 select i.id,e.student_user_id,n,'m4-scale-'||i.id||e.student_user_id||n,1,case when n<=5 then 'correct' else 'surrendered' end,case when n<=5 then 1 else 3 end,case when n<=5 then 0 else 1 end,10,'uSub.standard','uSub','standard','uSub','Intermediate',2
 from public.assignment_items i join public.class_enrollments e on e.class_id='${scaleClass.id}' cross join generate_series(1,10)n where i.assignment_id='${scale.id}'; analyze public.assignment_problem_results;`);
    const args = { p_workspace_id: f.workspace, p_class_id: scaleClass.id };
    for (let i = 0; i < 5; i++) {
      const t = performance.now();
      const data = unwrap(
        await f.clients.pro.rpc('get_instructional_analytics', args),
      );
      report.timings.push({
        name: '200 learner / 4000 results RPC',
        ms: performance.now() - t,
        bytes: Buffer.byteLength(JSON.stringify(data)),
      });
      assert.equal(data.students.length, 200);
      assert.equal(data.results.length, 4000);
    }
    const begin = performance.now();
    await tp.goto(`${teacherUrl}/app/analytics?class=${scaleClass.id}`);
    await expect(
      tp.getByText(/Guided · 200 students · 1 observed groups/),
    ).toBeVisible();
    report.timings.push({
      name: '200-learner matrix initial render',
      ms: performance.now() - begin,
    });
    await expect(tp.getByText('50.0%', { exact: true })).toHaveCount(25);
    await tp
      .getByRole('button', { name: 'Next students', exact: true })
      .click();
    await expect(tp.getByText(/Students 26–50/)).toBeVisible();
    await geometry(tp, 'teacher-large-matrix');
    note(
      'Actual 200-learner / 4000-result matrix renders bounded 25-row pages, with independently expected 50% cells',
    );
  }
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (e) {
  report.error = e.stack;
  process.exitCode = 1;
  console.error(e.stack);
  for (const [i, p] of (
    browser?.contexts().flatMap((c) => c.pages()) ?? []
  ).entries()) {
    await p
      .screenshot({ path: path.join(run, `failure-${i}.png`), fullPage: true })
      .catch(() => {});
    fs.writeFileSync(
      path.join(run, `failure-${i}.html`),
      await p.content().catch(() => ''),
    );
  }
} finally {
  await browser?.close();
  for (const s of servers) s.kill();
  if (scaleUsers.length)
    sql(
      `delete from auth.users where id in (${scaleUsers.map((id) => `'${id}'`).join(',')});`,
    );
  if (f) await f.cleanup();
  report.cleanup = true;
  report.peakRssKiB = process.resourceUsage().maxRSS;
  fs.writeFileSync(
    path.join(run, 'report.json'),
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(
    JSON.stringify({
      passed: report.passed,
      run,
      checks: report.checks.length,
    }),
  );
}
