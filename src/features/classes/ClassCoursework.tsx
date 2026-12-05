import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useWorkspace } from '../workspaces/useWorkspace';
import { getClassById } from './classService';
import {
  getClassCoursework,
  studentTotals,
  type ClassCoursework as Coursework,
} from './classCourseworkService';
import { courseworkState } from '../dashboard/dashboardReadService';
import { formatDueAt } from '../assignments/assignmentFormatters';

const countLabel = (count: number, singular: string, plural = `${singular}s`) =>
  `${count} ${count === 1 ? singular : plural}`;

export function ClassCourseworkPanel({
  classId,
  studentId,
}: {
  classId: string;
  studentId?: string;
}) {
  const { workspace } = useWorkspace();
  const identity = `${workspace?.id ?? ''}/${classId}`;
  const [state, setState] = useState<{
    identity: string;
    data: Coursework | null;
    error: boolean;
  }>({ identity: '', data: null, error: false });
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('name');
  useEffect(() => {
    let active = true;
    if (!workspace) return;
    void (async () => {
      const c = await getClassById(classId);
      if (!c.ok || c.value.workspace_id !== workspace.id) {
        if (active) setState({ identity, data: null, error: true });
        return;
      }
      const r = await getClassCoursework(classId);
      if (active)
        setState({ identity, data: r.ok ? r.value : null, error: !r.ok });
    })();
    return () => {
      active = false;
    };
  }, [identity, workspace, classId, revision]);
  const data = state.identity === identity ? state.data : null;
  const students = useMemo(
    () =>
      data?.students
        .filter((s) => s.name.toLowerCase().includes(search.toLowerCase()))
        .map((s) => ({
          ...s,
          ...studentTotals(data.work.filter((w) => w.studentId === s.id)),
        }))
        .sort(
          (a, b) =>
            (sort === 'completion'
              ? b.completed - a.completed
              : sort === 'outstanding'
                ? b.outstanding - a.outstanding
                : 0) ||
            a.name.localeCompare(b.name) ||
            a.id.localeCompare(b.id),
        ) ?? [],
    [data, search, sort],
  );
  if (state.identity !== identity)
    return <p role="status">Loading coursework…</p>;
  if (state.error || !data)
    return (
      <div role="alert">
        <p>Coursework unavailable.</p>
        <button
          className="button button-quiet"
          onClick={() => {
            setState({ identity: '', data: null, error: false });
            setRevision((r) => r + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  if (studentId) {
    const student = data.students.find((s) => s.id === studentId);
    if (!student) return <p>This student is unavailable in this class.</p>;
    const work = data.work.filter((w) => w.studentId === studentId);
    return (
      <section className="detail-section" aria-label="Student coursework">
        <h1>{student.name}</h1>
        <Link
          className="inline-link"
          to={`/app/analytics?class=${classId}&student=${studentId}`}
        >
          Assigned-work diagnostics
        </Link>
        <p className="muted-copy">
          Assigned coursework in this class only. Personal practice is private.
        </p>
        <p>
          Due dates display in your local timezone (
          {Intl.DateTimeFormat().resolvedOptions().timeZone}).
        </p>
        {work.length === 0 ? (
          <p>No assigned coursework.</p>
        ) : (
          <ul className="dashboard-attention-list">
            {work.map((w) => (
              <li key={w.assignmentId}>
                <Link
                  to={`/app/classes/${classId}/assignments/${w.assignmentId}#student-${studentId}`}
                >
                  <strong>{w.title}</strong>
                </Link>
                <span>
                  {w.status === 'archived' ? 'Archived · ' : ''}
                  {courseworkState(w.completed, w.total, w.dueAt)} ·{' '}
                  {formatDueAt(w.dueAt)}
                </span>
                <span>
                  {w.completed} / {w.total} problems complete ·{' '}
                  {w.total - w.completed} outstanding · {w.correct} correct ·{' '}
                  {w.surrendered} surrendered
                </span>
                <span>
                  Last recorded result:{' '}
                  {w.lastActivityAt ? formatDueAt(w.lastActivityAt) : 'None'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }
  return (
    <section className="detail-section" aria-labelledby="roster-title">
      <h2 id="roster-title">Student roster</h2>
      <div className="form-actions">
        <label>
          Find student
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          Sort students
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="name">Name</option>
            <option value="completion">Recorded completion</option>
            <option value="outstanding">Outstanding problems</option>
          </select>
        </label>
      </div>
      <p className="muted-copy">
        Current published coursework. A missing result does not indicate whether
        a student has begun.
      </p>
      {students.length === 0 ? (
        <p>No matching enrolled students.</p>
      ) : (
        <ul className="dashboard-attention-list">
          {students.map((s) => (
            <li key={s.id}>
              <Link to={`/app/classes/${classId}/students/${s.id}`}>
                <strong>{s.name}</strong>
              </Link>
              <span>
                {s.completed} /{' '}
                {countLabel(s.assignments, 'student assignment')} complete ·{' '}
                {countLabel(s.outstanding, 'outstanding problem')} ·{' '}
                {s.results === 0
                  ? 'No recorded results'
                  : countLabel(s.results, 'recorded result')}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
export function ClassStudentPage() {
  const { classId = '', studentId = '' } = useParams();
  const { workspace } = useWorkspace();
  useEffect(() => {
    document.title = 'Student coursework · Calcura Classroom';
  }, []);
  return (
    <section className="workspace-content">
      <Link className="back-link" to={`/app/classes/${classId}`}>
        ← Class
      </Link>
      <ClassCourseworkPanel
        key={`${workspace?.id}/${classId}/${studentId}`}
        classId={classId}
        studentId={studentId}
      />
    </section>
  );
}
