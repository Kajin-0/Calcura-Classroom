import { getSupabaseClient } from '../../lib/supabase/client';
import type {
  AnalyticsData,
  ObservedResult,
  StepEvidence,
} from './instructionalMetrics';

const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const uuid = (v: unknown): v is string =>
  typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(v);
function validEvidence(v: unknown): v is StepEvidence {
  if (
    !object(v) ||
    v.schemaVersion !== 1 ||
    v.availability !== 'complete' ||
    !count(v.stepCount) ||
    v.stepCount > 64 ||
    !Array.isArray(v.steps) ||
    v.steps.length !== v.stepCount
  )
    return false;
  return v.steps.every(
    (s, i) =>
      object(s) &&
      s.ordinal === i + 1 &&
      count(s.submissions) &&
      s.submissions >= 1 &&
      s.submissions <= 3 &&
      (s.disposition === 'correct' || s.disposition === 'surrendered') &&
      (s.disposition !== 'surrendered' || s.submissions === 3) &&
      (s.role === null || typeof s.role === 'string') &&
      (s.contract === null || typeof s.contract === 'string'),
  );
}
export function parseInstructionalData(v: unknown): AnalyticsData {
  if (
    !object(v) ||
    v.schemaVersion !== 1 ||
    !Array.isArray(v.students) ||
    v.students.length > 1000 ||
    !Array.isArray(v.classes) ||
    !Array.isArray(v.assignments) ||
    v.assignments.length > 100 ||
    !Array.isArray(v.results) ||
    v.results.length > 20000
  )
    throw Error('Unsupported analytics response.');
  if (
    !v.students.every(
      (s) => object(s) && uuid(s.id) && typeof s.name === 'string',
    ) ||
    !v.classes.every(
      (c) => object(c) && uuid(c.id) && typeof c.name === 'string',
    ) ||
    !v.assignments.every(
      (a) =>
        object(a) &&
        uuid(a.id) &&
        uuid(a.class_id) &&
        typeof a.title === 'string',
    )
  )
    throw Error('Invalid analytics scope.');
  const studentIds = new Set(v.students.map((s) => s.id)),
    assignments = new Map(v.assignments.map((a) => [a.id, a]));
  if (
    !v.results.every(
      (r) =>
        object(r) &&
        ['id', 'student_id', 'assignment_id', 'class_id', 'item_id'].every(
          (k) => uuid(r[k]),
        ) &&
        studentIds.has(r.student_id) &&
        assignments.get(r.assignment_id)?.class_id === r.class_id &&
        ['problem_ordinal', 'attempts', 'surrenders', 'time_seconds'].every(
          (k) => count(r[k]),
        ) &&
        (r.outcome === 'correct' || r.outcome === 'surrendered') &&
        (r.mode === 'guided' || r.mode === 'freeplay') &&
        [
          'skill_id',
          'family',
          'variant',
          'technique',
          'source_difficulty',
          'created_at',
          'activity_key',
          'evidence_availability',
        ].every((k) => typeof r[k] === 'string') &&
        typeof r.known_skill === 'boolean' &&
        (r.step_evidence === null ||
          r.evidence_availability !== 'complete' ||
          validEvidence(r.step_evidence)),
    )
  )
    throw Error('Invalid analytics evidence.');
  return v as unknown as AnalyticsData;
}
export type AnalyticsErrorReason =
  | 'capability_required'
  | 'scope_unavailable'
  | 'not_authorized'
  | 'invalid_range'
  | 'limit_exceeded'
  | 'transient';

export class AnalyticsRequestError extends Error {
  readonly reason: AnalyticsErrorReason;
  constructor(reason: AnalyticsErrorReason, message: string) {
    super(message);
    this.name = 'AnalyticsRequestError';
    this.reason = reason;
  }
}

export async function getInstructionalAnalytics(input: {
  workspaceId: string;
  classId: string | null;
  assignmentId: string | null;
  start: string;
  end: string;
}) {
  const client = getSupabaseClient();
  if (!client)
    throw new AnalyticsRequestError('transient', 'Classroom is unavailable.');
  const { data, error } = await client.rpc('get_instructional_analytics', {
    p_workspace_id: input.workspaceId,
    ...(input.classId ? { p_class_id: input.classId } : {}),
    ...(input.assignmentId ? { p_assignment_id: input.assignmentId } : {}),
    p_start: input.start,
    p_end: input.end,
  });
  if (error) {
    if (error.code === '42501') {
      if (error.message === 'capability_required') {
        throw new AnalyticsRequestError(
          'capability_required',
          'Advanced analytics requires an authorized Pro workspace.',
        );
      }
      if (
        error.message === 'not_authorized' &&
        (input.classId || input.assignmentId)
      ) {
        throw new AnalyticsRequestError(
          'scope_unavailable',
          'The selected class or assignment is archived or unavailable for active analytics.',
        );
      }
      throw new AnalyticsRequestError(
        'not_authorized',
        'You do not have access to analytics for this workspace.',
      );
    }
    if (error.code === '22023') {
      throw new AnalyticsRequestError('invalid_range', error.message);
    }
    if (error.code === '54000') {
      throw new AnalyticsRequestError('limit_exceeded', error.message);
    }
    throw new AnalyticsRequestError(
      'transient',
      error.message || 'Analytics is temporarily unavailable. Try again.',
    );
  }
  return parseInstructionalData(data);
}
export async function exportGradebook(classId: string, assignments: string[]) {
  const client = getSupabaseClient();
  if (!client)
    throw new AnalyticsRequestError('transient', 'Classroom is unavailable.');
  const { data: raw, error } = await client.rpc('export_assignment_gradebook', {
    p_class_id: classId,
    p_assignment_ids: assignments,
  });
  const data: unknown = raw;
  if (error) {
    if (error.code === '42501') {
      if (error.message === 'capability_required') {
        throw new AnalyticsRequestError(
          'capability_required',
          'Gradebook export requires an authorized Pro workspace.',
        );
      }
      if (error.message === 'not_authorized') {
        throw new AnalyticsRequestError(
          'scope_unavailable',
          'One or more selected assignments are archived or unavailable for export in this class.',
        );
      }
      throw new AnalyticsRequestError(
        'not_authorized',
        'You do not have access to export gradebook results for this class.',
      );
    }
    throw new AnalyticsRequestError(
      'transient',
      error.message || 'Export is temporarily unavailable. Try again.',
    );
  }
  if (typeof data !== 'string' || data.length > 2097152)
    throw Error('Invalid export response.');
  return data;
}
export async function createRemediation(input: {
  classId: string;
  title: string;
  blocks: { activity: string; mode: string; profile: string; count: number }[];
  dueAt: string | null;
}) {
  const client = getSupabaseClient();
  if (!client) throw Error('Classroom is unavailable.');
  const { data, error } = await client.rpc('create_remediation_draft', {
    p_class_id: input.classId,
    p_title: input.title,
    p_blocks: input.blocks,
    ...(input.dueAt ? { p_due_at: input.dueAt } : {}),
  });
  if (error) throw Error(error.message);
  if (!uuid(data)) throw Error('Invalid draft response.');
  return data;
}
export function resultLink(r: ObservedResult) {
  return `/app/classes/${r.class_id}/assignments/${r.assignment_id}#student-${r.student_id}`;
}
