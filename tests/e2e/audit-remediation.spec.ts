import { expect, test, type Page } from '@playwright/test';

const workspaceId = 'a7e04ca0-0864-48f2-9990-86df20d74bc2';
const userId = 'b8f15db1-1975-49f3-a291-97e31e8a6cd3';
const classId = '11111111-1111-4111-8111-111111111111';
const assignmentId = '22222222-2222-4222-8222-222222222222';
const assignmentId2 = '22222222-2222-4222-8222-222222222223';
const itemId = '33333333-3333-4333-8333-333333333333';
const studentId = '44444444-4444-4444-8444-444444444444';
const now = '2026-10-15T12:00:00Z';

const corsHeaders = {
  'access-control-allow-origin': 'http://127.0.0.1:4173',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS, HEAD',
  'access-control-expose-headers': 'Content-Range',
};

async function seedTeacherSession(page: Page) {
  await page.addInitScript(
    ({ uid }) => {
      localStorage.setItem(
        'sb-127-auth-token',
        JSON.stringify({
          access_token: 'playwright-audit-remediation-token',
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: 4102444800,
          refresh_token: 'playwright-audit-remediation-refresh',
          user: {
            id: uid,
            aud: 'authenticated',
            role: 'authenticated',
            email: 'teacher@example.test',
            app_metadata: { provider: 'email', providers: ['email'] },
            user_metadata: {},
            identities: [],
            created_at: '2026-10-01T12:00:00Z',
          },
        }),
      );
    },
    { uid: userId },
  );
}

test('AUD-005 real clipboard paste normalizes formatted OTPs and rejects oversized codes', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.route('http://127.0.0.1:54321/auth/v1/**', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }
    await route.fulfill({ status: 200, headers: corsHeaders, json: {} });
  });

  await page.goto('/signin');
  await page.getByLabel('Email address').fill('teacher@example.test');
  await page.getByRole('button', { name: 'Send sign-in code' }).click();
  const codeInput = page.getByLabel('Six-digit code');
  await expect(codeInput).toBeVisible();

  const verifyBtn = page.getByRole('button', { name: 'Verify and continue' });

  for (const sample of [
    { clip: '123456', expected: '123456' },
    { clip: '123 456', expected: '123456' },
    { clip: '123-456', expected: '123456' },
    { clip: '  001 234  ', expected: '001234' },
    { clip: '012\n345', expected: '012345' },
  ]) {
    await codeInput.fill('');
    await page.evaluate(
      (text) => navigator.clipboard.writeText(text),
      sample.clip,
    );
    await codeInput.focus();
    await page.keyboard.press('Control+v');
    await expect(codeInput).toHaveValue(sample.expected);
    await expect(verifyBtn).toBeEnabled();
  }

  // Ambiguous oversized code stays disabled
  await codeInput.fill('');
  await page.evaluate(() => navigator.clipboard.writeText('1234567'));
  await codeInput.focus();
  await page.keyboard.press('Control+v');
  await expect(codeInput).toHaveValue('1234567');
  await expect(verifyBtn).toBeDisabled();
});

test('AUD-014, AUD-016, AUD-017, AUD-018, AUD-023 visual geometry, typography, and icon fixes', async ({
  page,
}) => {
  await seedTeacherSession(page);
  let upgraded = false;

  await page.route('http://127.0.0.1:54321/**', async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }
    const path = new URL(req.url()).pathname;

    if (path.endsWith('/rpc/ensure_personal_workspace')) {
      await route.fulfill({
        status: 200,
        headers: corsHeaders,
        json: [
          {
            workspace_id: workspaceId,
            workspace_type: 'personal',
            name: 'Calculus workspace',
            status: 'active',
          },
        ],
      });
      return;
    }
    if (path.endsWith('/rpc/get_workspace_entitlement')) {
      await route.fulfill({
        status: 200,
        headers: corsHeaders,
        json: [
          {
            workspace_id: workspaceId,
            plan: upgraded ? 'pro' : 'teacher_free',
            status: 'active',
            source: upgraded ? 'stripe' : 'default',
            effective_at: now,
            expires_at: null,
            capabilities: upgraded
              ? [
                  'basic_classroom',
                  'basic_assignments',
                  'basic_analytics',
                  'advanced_analytics',
                  'result_export',
                  'advanced_assignment_editing',
                ]
              : ['basic_classroom', 'basic_assignments', 'basic_analytics'],
          },
        ],
      });
      return;
    }
    if (path.endsWith('/functions/v1/billing-summary')) {
      await route.fulfill({
        status: 200,
        headers: corsHeaders,
        json: {
          billing_interval: upgraded ? 'annual' : null,
          subscription_status: upgraded ? 'active' : null,
          current_period_end: null,
          cancel_at_period_end: false,
          can_manage_billing: true,
        },
      });
      return;
    }
    if (path.endsWith('/functions/v1/billing-reconcile')) {
      upgraded = true;
      await route.fulfill({
        status: 200,
        headers: corsHeaders,
        json: { result: 'processed' },
      });
      return;
    }
    if (path.endsWith('/rpc/get_workspace_dashboard_v2')) {
      await route.fulfill({
        status: 200,
        headers: corsHeaders,
        json: {
          schema_version: 2,
          summary: {
            active_classes: 0,
            students: 0,
            enrollments: 0,
            active_assignments: 0,
            student_assignment_opportunities: 0,
            students_completed: 0,
            problems_completed: 0,
            problems_correct: 0,
            completion_rate: null,
            accuracy: null,
            outstanding_problems: 0,
          },
          classes: [],
          assignments: [],
          filter_classes: [],
          activities: [],
          drafts: [],
          modes: [],
        },
      });
      return;
    }
    if (path.endsWith('/classes')) {
      await route.fulfill({
        status: 200,
        headers: corsHeaders,
        json: {
          id: classId,
          workspace_id: workspaceId,
          name: 'Calculus II',
          status: 'active',
          created_at: now,
          updated_at: now,
        },
      });
      return;
    }
    if (path.endsWith('/assignments')) {
      await route.fulfill({
        status: 200,
        headers: corsHeaders,
        json: {
          id: assignmentId,
          class_id: classId,
          title: 'Week 4 Practice',
          due_at: null,
          status: 'draft',
          published_at: null,
          created_at: now,
          updated_at: now,
        },
      });
      return;
    }
    if (path.endsWith('/assignment_items')) {
      await route.fulfill({
        status: 200,
        headers: corsHeaders,
        json: [
          {
            id: itemId,
            assignment_id: assignmentId,
            position: 0,
            activity_contract_version: 2,
            practice_mode: 'guided',
            generation_revision: 'm1.1',
            required_client_contract: 2,
            activity_key: 'guided.by-parts.v2',
            problem_count: 2,
            generation_spec_version: 2,
            difficulty_profile: 'advanced',
            variant_policy: 'same_for_all',
            generation_seed: '55555555-5555-4555-8555-555555555555',
            created_at: now,
            updated_at: now,
          },
        ],
      });
      return;
    }
    if (path.endsWith('/assignment_problem_slots')) {
      await route.fulfill({
        status: 200,
        headers: { ...corsHeaders, 'content-range': '*/0' },
        json: [],
      });
      return;
    }
    if (path.endsWith('/rpc/get_instructional_analytics')) {
      const body = req.postDataJSON() as { p_assignment_id?: string } | null;
      const assignments = [
        {
          id: assignmentId,
          class_id: classId,
          title: 'Week 4 Practice',
          due_at: null,
          status: 'published',
        },
        {
          id: assignmentId2,
          class_id: classId,
          title: 'Week 5 Practice',
          due_at: null,
          status: 'published',
        },
      ].filter((a) => !body?.p_assignment_id || a.id === body.p_assignment_id);
      await route.fulfill({
        status: 200,
        headers: corsHeaders,
        json: {
          schemaVersion: 1,
          students: [{ id: studentId, name: 'Ada Lovelace' }],
          classes: [{ id: classId, name: 'Calculus II' }],
          assignments,
          results: [],
        },
      });
      return;
    }
    await route.fulfill({ status: 200, headers: corsHeaders, json: [] });
  });

  // 1. Dashboard empty state + chevron + vertical gap + distinct nav icons
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/app');
  const firstClassCta = page.getByRole('button', {
    name: 'Create your first class',
  });
  await expect(firstClassCta).toBeVisible();
  const ctaBox = (await firstClassCta.boundingBox())!;
  expect(ctaBox.y).toBeLessThan(420);

  const selectStyles = await page.getByLabel('View class').evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundImage, appearance: s.appearance };
  });
  expect(selectStyles.bg).toContain('data:image/svg+xml');

  const dashGap = await page.locator('.dashboard-loaded').evaluate((el) => {
    const s = getComputedStyle(el);
    return { display: s.display, rowGap: parseFloat(s.rowGap) };
  });
  expect(dashGap.display).toBe('grid');
  expect(dashGap.rowGap).toBeGreaterThanOrEqual(16);

  const navIcons = await page
    .locator('.workspace-nav a svg')
    .evaluateAll((svgs) => svgs.map((svg) => svg.innerHTML));
  expect(navIcons[0]).not.toBe(navIcons[2]); // Dashboard vs Analytics icons distinct

  // Landscape chrome height reduced at 844x390
  await page.setViewportSize({ width: 844, height: 390 });
  const chromeH = await page.evaluate(() => {
    const header = document
      .querySelector('.workspace-header')!
      .getBoundingClientRect().height;
    const nav = document
      .querySelector('.workspace-nav')!
      .getBoundingClientRect().height;
    return header + nav;
  });
  expect(chromeH).toBeLessThanOrEqual(105);

  // 2. Assignment builder grid proportions & Free Play helper text
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/app/classes/${classId}/assignments/${assignmentId}`);
  await expect(page.locator('#block-editor-activity')).toBeVisible();
  const widths = await page.evaluate(() => ({
    mode: document.querySelector('#block-editor-mode')!.getBoundingClientRect()
      .width,
    activity: document
      .querySelector('#block-editor-activity')!
      .getBoundingClientRect().width,
    count: document
      .querySelector('#block-editor-count')!
      .getBoundingClientRect().width,
  }));
  expect(widths.activity).toBeGreaterThan(widths.mode);
  expect(widths.activity).toBeGreaterThan(widths.count);

  await page.locator('#block-editor-mode').selectOption('freeplay');
  await page.getByText('Generation options').click();
  await expect(
    page.getByText(
      'Calcura generates one reproducible Free Play problem for each assigned position.',
    ),
  ).toBeVisible();

  // 3. Billing savings typography & shared header plan sync after reconcile
  await page.goto('/app/billing?checkout=success');
  const savingsStyle = await page
    .getByText(/Save \$79 a year/)
    .evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        fontSize: parseFloat(s.fontSize),
        fontWeight: Number(s.fontWeight),
      };
    });
  expect(savingsStyle.fontSize).toBeLessThanOrEqual(15);
  expect(savingsStyle.fontWeight).toBeLessThanOrEqual(500);

  await expect(page.locator('.workspace-plan-label')).toHaveText(
    'Plan · Teacher Free',
  );
  await page.getByRole('button', { name: 'Check plan status' }).click();
  await expect(
    page.getByText('Pro is active for this workspace.'),
  ).toBeVisible();
  await expect(page.locator('.workspace-plan-label')).toHaveText('Plan · Pro');

  // 4. Analytics filter control heights >= 40px & single-assignment CSV enabled
  await page.goto('/app/analytics');
  const filterHeights = await page
    .locator('.analytics-filters :is(select, input)')
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  expect(filterHeights.length).toBeGreaterThanOrEqual(5);
  for (const h of filterHeights) {
    expect(h).toBeGreaterThanOrEqual(40);
  }
  await page.getByLabel('Assignment').selectOption(assignmentId);
  await expect(
    page.getByRole('button', { name: 'Export gradebook CSV' }),
  ).toBeEnabled();
});
