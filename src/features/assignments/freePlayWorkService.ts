import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  failure,
  mapClassroomError,
  type ServiceResult,
} from '../../lib/supabase/serviceResult';
import type { Database } from '../../types/database.generated';

type Client = SupabaseClient<Database>;

export interface FreePlaySubstitutionEntry {
  u: string;
  du: string;
}

export interface FreePlayDiChartRow {
  sign: '+' | '-';
  d: string;
  i: string;
}

export interface FreePlayDiChartEntry {
  rows: FreePlayDiChartRow[];
}

export interface FreePlayPiecewiseRow {
  expr: string;
  condition: string;
}

export interface FreePlayPiecewiseEntry {
  lhs: string;
  rows: FreePlayPiecewiseRow[];
}

export interface FreePlayTriangleEntry {
  theta: string;
  a: string;
  b: string;
  c: string;
}

export interface AssignmentFreePlayWorkSnapshot {
  schemaVersion: 1;
  expressions: string[];
  substitutions: FreePlaySubstitutionEntry[];
  textNotes: string[];
  diCharts: FreePlayDiChartEntry[];
  piecewiseNotes: FreePlayPiecewiseEntry[];
  triangleNotes: FreePlayTriangleEntry[];
}

export type FreePlayWorkAvailability = 'saved' | 'none' | 'unavailable';

export interface StudentFreePlayResultItem {
  resultId: string;
  assignmentItemId: string;
  itemPosition: number;
  activityKey: string;
  problemOrdinal: number;
  outcome: 'correct' | 'surrendered';
  attempts: number;
  surrenders: number;
  timeSeconds: number;
  submittedAt: string;
  workAvailability: FreePlayWorkAvailability;
  work: AssignmentFreePlayWorkSnapshot | null;
}

export interface StudentAssignmentFreePlayWork {
  schemaVersion: 1;
  assignmentId: string;
  studentUserId: string;
  studentName: string;
  results: StudentFreePlayResultItem[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const isSafeString = (value: unknown, maxLen: number): value is string =>
  typeof value === 'string' &&
  value.length <= maxLen &&
  !/^\s*data:image\//i.test(value);

export function decodeFreePlayWorkSnapshot(
  value: unknown,
): AssignmentFreePlayWorkSnapshot | null {
  if (!isRecord(value) || value.schemaVersion !== 1) return null;
  if (
    !Array.isArray(value.expressions) ||
    !Array.isArray(value.substitutions) ||
    !Array.isArray(value.textNotes) ||
    !Array.isArray(value.diCharts) ||
    !Array.isArray(value.piecewiseNotes) ||
    !Array.isArray(value.triangleNotes)
  ) {
    return null;
  }

  const expressions: string[] = [];
  for (const item of value.expressions.slice(0, 25)) {
    if (!isSafeString(item, 500) || !item.trim()) return null;
    expressions.push(item);
  }

  const substitutions: FreePlaySubstitutionEntry[] = [];
  for (const item of value.substitutions.slice(0, 25)) {
    if (
      !isRecord(item) ||
      !isSafeString(item.u, 300) ||
      !item.u.trim() ||
      !isSafeString(item.du, 300)
    ) {
      return null;
    }
    substitutions.push({ u: item.u, du: item.du });
  }

  const textNotes: string[] = [];
  for (const item of value.textNotes.slice(0, 25)) {
    if (!isSafeString(item, 1000) || !item.trim()) return null;
    textNotes.push(item);
  }

  const diCharts: FreePlayDiChartEntry[] = [];
  for (const item of value.diCharts.slice(0, 12)) {
    if (!isRecord(item) || !Array.isArray(item.rows) || item.rows.length < 1) {
      return null;
    }
    const rows: FreePlayDiChartRow[] = [];
    for (const row of item.rows.slice(0, 12)) {
      if (
        !isRecord(row) ||
        (row.sign !== '+' && row.sign !== '-') ||
        !isSafeString(row.d, 300) ||
        !isSafeString(row.i, 300)
      ) {
        return null;
      }
      rows.push({ sign: row.sign, d: row.d, i: row.i });
    }
    diCharts.push({ rows });
  }

  const piecewiseNotes: FreePlayPiecewiseEntry[] = [];
  for (const item of value.piecewiseNotes.slice(0, 12)) {
    if (
      !isRecord(item) ||
      !isSafeString(item.lhs, 200) ||
      !Array.isArray(item.rows) ||
      item.rows.length < 1
    ) {
      return null;
    }
    const rows: FreePlayPiecewiseRow[] = [];
    for (const row of item.rows.slice(0, 12)) {
      if (
        !isRecord(row) ||
        !isSafeString(row.expr, 300) ||
        !isSafeString(row.condition, 300)
      ) {
        return null;
      }
      rows.push({ expr: row.expr, condition: row.condition });
    }
    piecewiseNotes.push({ lhs: item.lhs, rows });
  }

  const triangleNotes: FreePlayTriangleEntry[] = [];
  for (const item of value.triangleNotes.slice(0, 12)) {
    if (
      !isRecord(item) ||
      !isSafeString(item.theta, 200) ||
      !isSafeString(item.a, 200) ||
      !isSafeString(item.b, 200) ||
      !isSafeString(item.c, 200)
    ) {
      return null;
    }
    triangleNotes.push({
      theta: item.theta,
      a: item.a,
      b: item.b,
      c: item.c,
    });
  }

  return {
    schemaVersion: 1,
    expressions,
    substitutions,
    textNotes,
    diCharts,
    piecewiseNotes,
    triangleNotes,
  };
}

function decodeStudentFreePlayWorkPayload(
  value: unknown,
): StudentAssignmentFreePlayWork | null {
  if (
    !isRecord(value) ||
    value.schemaVersion !== 1 ||
    typeof value.assignmentId !== 'string' ||
    typeof value.studentUserId !== 'string' ||
    typeof value.studentName !== 'string' ||
    !Array.isArray(value.results)
  ) {
    return null;
  }

  const results: StudentFreePlayResultItem[] = [];
  for (const row of value.results) {
    if (
      !isRecord(row) ||
      typeof row.resultId !== 'string' ||
      typeof row.assignmentItemId !== 'string' ||
      typeof row.itemPosition !== 'number' ||
      typeof row.activityKey !== 'string' ||
      typeof row.problemOrdinal !== 'number' ||
      (row.outcome !== 'correct' && row.outcome !== 'surrendered') ||
      typeof row.attempts !== 'number' ||
      typeof row.surrenders !== 'number' ||
      typeof row.timeSeconds !== 'number' ||
      typeof row.submittedAt !== 'string' ||
      (row.workAvailability !== 'saved' &&
        row.workAvailability !== 'none' &&
        row.workAvailability !== 'unavailable')
    ) {
      return null;
    }
    let work: AssignmentFreePlayWorkSnapshot | null = null;
    let workAvailability: FreePlayWorkAvailability = row.workAvailability;
    if (workAvailability === 'saved') {
      const decoded = decodeFreePlayWorkSnapshot(row.work);
      if (decoded) {
        work = decoded;
      } else {
        workAvailability = 'unavailable';
      }
    }
    results.push({
      resultId: row.resultId,
      assignmentItemId: row.assignmentItemId,
      itemPosition: row.itemPosition,
      activityKey: row.activityKey,
      problemOrdinal: row.problemOrdinal,
      outcome: row.outcome,
      attempts: row.attempts,
      surrenders: row.surrenders,
      timeSeconds: row.timeSeconds,
      submittedAt: row.submittedAt,
      workAvailability,
      work,
    });
  }

  return {
    schemaVersion: 1,
    assignmentId: value.assignmentId,
    studentUserId: value.studentUserId,
    studentName: value.studentName,
    results,
  };
}

export async function listAssignmentFreePlayWorkAvailability(
  assignmentId: string,
  client: Client | null = getSupabaseClient(),
): Promise<ServiceResult<Record<string, number>>> {
  if (!client) return failure('not_configured');
  try {
    const { data, error } = await client.rpc(
      'list_assignment_freeplay_work_availability',
      { p_assignment_id: assignmentId },
    );
    if (error) return { ok: false, error: mapClassroomError(error) };
    if (!Array.isArray(data)) return failure('unexpected');
    const counts: Record<string, number> = {};
    for (const row of data) {
      if (
        row &&
        typeof row.student_user_id === 'string' &&
        typeof row.saved_work_count === 'number'
      ) {
        counts[row.student_user_id] = row.saved_work_count;
      }
    }
    return { ok: true, value: counts };
  } catch (error) {
    return { ok: false, error: mapClassroomError(error) };
  }
}

export async function getAssignmentStudentFreePlayWork(
  assignmentId: string,
  studentUserId: string,
  client: Client | null = getSupabaseClient(),
): Promise<ServiceResult<StudentAssignmentFreePlayWork>> {
  if (!client) return failure('not_configured');
  try {
    const { data, error } = await client.rpc(
      'get_assignment_student_freeplay_work',
      {
        p_assignment_id: assignmentId,
        p_student_user_id: studentUserId,
      },
    );
    if (error) return { ok: false, error: mapClassroomError(error) };
    const decoded = decodeStudentFreePlayWorkPayload(data);
    return decoded ? { ok: true, value: decoded } : failure('unexpected');
  } catch (error) {
    return { ok: false, error: mapClassroomError(error) };
  }
}
