import { getSupabaseClient } from '../../lib/supabase/client';
import {
  failure,
  mapClassroomError,
  type ServiceResult,
} from '../../lib/supabase/serviceResult';
import {
  parseWorkspaceDashboard,
  type WorkspaceDashboard,
} from './dashboardService';
export interface DraftAttention {
  assignmentId: string;
  classId: string;
  title: string;
}
export interface ModeOutcomes {
  mode: 'guided' | 'freeplay';
  results: number;
  attempts: number;
  correct: number;
  surrendered: number;
}
export interface DashboardRead extends WorkspaceDashboard {
  enrollments: number;
  outstandingProblems: number;
  drafts: DraftAttention[];
  modes: ModeOutcomes[];
  filterClasses: { classId: string; name: string }[];
}
export const isUuid = (v: unknown): v is string =>
  typeof v === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    v,
  );
export const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
export const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
export function parseDashboardRead(raw: unknown): DashboardRead | null {
  if (!isRecord(raw) || raw.schema_version !== 2 || !isRecord(raw.summary))
    return null;
  const base = parseWorkspaceDashboard({ ...raw, schema_version: 1 });
  if (
    !base ||
    !isCount(raw.summary.enrollments) ||
    !isCount(raw.summary.outstanding_problems) ||
    !Array.isArray(raw.drafts) ||
    !Array.isArray(raw.modes) ||
    !Array.isArray(raw.filter_classes)
  )
    return null;
  const drafts: DraftAttention[] = [];
  const modes: ModeOutcomes[] = [];
  const filterClasses: DashboardRead['filterClasses'] = [];
  for (const row of raw.drafts) {
    if (
      !isRecord(row) ||
      !isUuid(row.assignment_id) ||
      !isUuid(row.class_id) ||
      typeof row.title !== 'string' ||
      !base.classes.some((c) => c.classId === row.class_id)
    )
      return null;
    drafts.push({
      assignmentId: row.assignment_id,
      classId: row.class_id,
      title: row.title,
    });
  }
  for (const row of raw.modes) {
    if (
      !isRecord(row) ||
      !['guided', 'freeplay'].includes(String(row.practice_mode)) ||
      !isCount(row.results) ||
      !isCount(row.attempts) ||
      !isCount(row.correct) ||
      !isCount(row.surrendered) ||
      row.correct + row.surrendered !== row.results
    )
      return null;
    modes.push({
      mode: row.practice_mode as ModeOutcomes['mode'],
      results: row.results,
      attempts: row.attempts,
      correct: row.correct,
      surrendered: row.surrendered,
    });
  }
  for (const c of raw.filter_classes) {
    if (!isRecord(c) || !isUuid(c.class_id) || typeof c.name !== 'string')
      return null;
    filterClasses.push({ classId: c.class_id, name: c.name });
  }
  if (
    new Set(modes.map((m) => m.mode)).size !== modes.length ||
    modes.reduce((s, m) => s + m.results, 0) !==
      base.summary.problemsCompleted ||
    modes.reduce((s, m) => s + m.correct, 0) !== base.summary.problemsCorrect ||
    new Set(drafts.map((d) => d.assignmentId)).size !== drafts.length
  )
    return null;
  const expectedOutstanding = base.assignments.reduce(
    (s, a) =>
      s + a.totalProblemCount * a.studentsEnrolled - a.problemsCompleted,
    0,
  );
  if (
    raw.summary.enrollments !==
      base.classes.reduce((s, c) => s + c.studentsEnrolled, 0) ||
    raw.summary.enrollments < base.summary.students ||
    raw.summary.outstanding_problems !== expectedOutstanding ||
    new Set(filterClasses.map((c) => c.classId)).size !==
      filterClasses.length ||
    base.classes.some(
      (c) => !filterClasses.some((f) => f.classId === c.classId),
    )
  )
    return null;
  return {
    ...base,
    enrollments: raw.summary.enrollments,
    outstandingProblems: raw.summary.outstanding_problems,
    drafts,
    modes,
    filterClasses,
  };
}
export async function getDashboardRead(
  workspaceId: string,
  classId: string | null,
): Promise<ServiceResult<DashboardRead>> {
  const client = getSupabaseClient();
  if (!isUuid(workspaceId) || (classId !== null && !isUuid(classId)))
    return failure('workspace_not_found');
  if (!client) return failure('not_configured');
  try {
    const { data, error } = await client.rpc('get_workspace_dashboard_v2', {
      p_workspace_id: workspaceId,
      p_class_id: classId ?? undefined,
    });
    if (error) return { ok: false, error: mapClassroomError(error) };
    const value = parseDashboardRead(data);
    return value ? { ok: true, value } : failure('unexpected');
  } catch (error) {
    return { ok: false, error: mapClassroomError(error) };
  }
}
export function courseworkState(
  completed: number,
  total: number,
  dueAt: string | null,
  now = Date.now(),
): string {
  if (total > 0 && completed >= total) return 'Completed';
  const progress =
    completed === 0 ? 'No recorded results' : 'Partially completed';
  if (dueAt && Date.parse(dueAt) < now)
    return `Overdue · ${progress.toLowerCase()}`;
  return `${progress} · ${dueAt ? 'Upcoming' : 'No due date'}`;
}
