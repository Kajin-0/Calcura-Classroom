import { getSupabaseClient } from '../../lib/supabase/client';
import {
  failure,
  mapClassroomError,
  type ServiceResult,
} from '../../lib/supabase/serviceResult';
import { isCount, isRecord, isUuid } from '../dashboard/dashboardReadService';
export interface CourseworkStudent {
  id: string;
  name: string;
}
export interface StudentCoursework {
  assignmentId: string;
  studentId: string;
  title: string;
  dueAt: string | null;
  status: 'published' | 'archived';
  total: number;
  completed: number;
  correct: number;
  surrendered: number;
  lastActivityAt: string | null;
}
export interface ClassCoursework {
  students: CourseworkStudent[];
  work: StudentCoursework[];
}
const dateOrNull = (v: unknown): v is string | null =>
  v === null || (typeof v === 'string' && Number.isFinite(Date.parse(v)));
export function parseClassCoursework(raw: unknown): ClassCoursework | null {
  if (
    !isRecord(raw) ||
    raw.schema_version !== 1 ||
    !Array.isArray(raw.students) ||
    !Array.isArray(raw.work)
  )
    return null;
  const students: CourseworkStudent[] = [],
    work: StudentCoursework[] = [];
  for (const s of raw.students) {
    if (
      !isRecord(s) ||
      !isUuid(s.student_user_id) ||
      typeof s.name !== 'string' ||
      !s.name.trim() ||
      Array.from(s.name).length > 60
    )
      return null;
    students.push({
      id: s.student_user_id,
      name:
        s.name.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, '') || 'Student',
    });
  }
  if (new Set(students.map((s) => s.id)).size !== students.length) return null;
  for (const w of raw.work) {
    if (
      !isRecord(w) ||
      !isUuid(w.assignment_id) ||
      !students.some((s) => s.id === w.student_user_id) ||
      typeof w.title !== 'string' ||
      !dateOrNull(w.due_at) ||
      !dateOrNull(w.last_activity_at) ||
      !['published', 'archived'].includes(String(w.status)) ||
      !isCount(w.total) ||
      !isCount(w.completed) ||
      !isCount(w.correct) ||
      !isCount(w.surrendered) ||
      w.correct + w.surrendered !== w.completed ||
      w.completed > w.total
    )
      return null;
    work.push({
      assignmentId: w.assignment_id,
      studentId: w.student_user_id as string,
      title: w.title,
      dueAt: w.due_at,
      status: w.status as StudentCoursework['status'],
      total: w.total,
      completed: w.completed,
      correct: w.correct,
      surrendered: w.surrendered,
      lastActivityAt: w.last_activity_at,
    });
  }
  if (
    new Set(work.map((w) => `${w.studentId}/${w.assignmentId}`)).size !==
    work.length
  )
    return null;
  return { students, work };
}
export async function getClassCoursework(
  classId: string,
): Promise<ServiceResult<ClassCoursework>> {
  if (!isUuid(classId)) return failure('class_not_found');
  const client = getSupabaseClient();
  if (!client) return failure('not_configured');
  try {
    const { data, error } = await client.rpc('get_class_coursework', {
      p_class_id: classId,
    });
    if (error) return { ok: false, error: mapClassroomError(error) };
    const value = parseClassCoursework(data);
    return value ? { ok: true, value } : failure('unexpected');
  } catch (error) {
    return { ok: false, error: mapClassroomError(error) };
  }
}
export function studentTotals(work: StudentCoursework[]) {
  const current = work.filter((w) => w.status === 'published');
  return {
    assignments: current.length,
    completed: current.filter((w) => w.total > 0 && w.completed >= w.total)
      .length,
    outstanding: current.reduce((s, w) => s + w.total - w.completed, 0),
    results: current.reduce((s, w) => s + w.completed, 0),
  };
}
