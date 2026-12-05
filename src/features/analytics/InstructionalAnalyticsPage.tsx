import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useWorkspace } from '../workspaces/useWorkspace';
import { useWorkspaceEntitlement } from '../workspaces/entitlements/useWorkspaceEntitlement';
import {
  AnalyticsRequestError,
  getInstructionalAnalytics,
  exportGradebook,
  resultLink,
  type AnalyticsErrorReason,
} from './instructionalAnalyticsService';
import {
  diagnosticGroups,
  familyLabel,
  instructionalCatalog,
  matchedComparison,
  matrixBuckets,
  summarize,
  trustedSkill,
  type AnalyticsData,
  type Grouping,
  type Mode,
  type ObservedResult,
} from './instructionalMetrics';
import { RemediationDraft } from './RemediationDraft';
import './analytics.css';

const pct = (v: number | null) =>
  v === null ? '—' : `${(100 * v).toFixed(1)}%`;
const isoDay = (offset = 0) =>
  new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
function remediationActivity(family: string) {
  const corresponding = instructionalCatalog.correspondences.find((c) =>
    c.guidedSkills.some((s) => s.startsWith(family + '.')),
  );
  if (corresponding) return corresponding.guidedActivity;
  if (family.startsWith('improper')) return `guided.${family}.v2`;
  const legacy: Record<string, string> = {
    power_rule_polynomials: 'guided.power-rule.v2',
    rewrite_power_rule: 'guided.power-rule.v2',
    basicTrig: 'guided.basic-trig.v2',
    logUSub: 'guided.log-u-substitution.v2',
    definiteIntegral: 'guided.definite.v2',
  };
  return legacy[family] ?? null;
}
export function InstructionalAnalyticsPage() {
  const { workspace } = useWorkspace(),
    {
      entitlement,
      loading: entitlementLoading,
      error: entitlementError,
      retry: retryEntitlement,
    } = useWorkspaceEntitlement();
  const [params, setParams] = useSearchParams(),
    classId = params.get('class') || '',
    assignmentId = params.get('assignment') || '',
    studentId = params.get('student') || '';
  const start = params.get('start') || isoDay(-90),
    end = params.get('end') || isoDay(1);
  const [mode, setMode] = useState<Mode>('guided'),
    [group, setGroup] = useState<Grouping>('family'),
    [search, setSearch] = useState(''),
    [rowPage, setRowPage] = useState(0),
    [colPage, setColPage] = useState(0);
  const [diagnosticPage, setDiagnosticPage] = useState(0);
  const [revision, setRevision] = useState(0),
    [selected, setSelected] = useState<ObservedResult[] | null>(null),
    [draft, setDraft] = useState<{ activity: string; paired?: string } | null>(
      null,
    );
  const [state, setState] = useState<{
      identity: string;
      data: AnalyticsData | null;
      error: string;
      errorReason: AnalyticsErrorReason | null;
    }>({ identity: '', data: null, error: '', errorReason: null }),
    [exportState, setExportState] = useState('');
  const canRead = entitlement?.capabilities.includes('advanced_analytics'),
    canExport = entitlement?.capabilities.includes('result_export'),
    canDraft = entitlement?.capabilities.includes(
      'advanced_assignment_editing',
    );
  const identity = `${workspace?.id}/${classId}/${assignmentId}/${start}/${end}/${revision}/${canRead}`;
  const current = useRef(identity);
  useEffect(() => {
    current.current = identity;
    let active = true;
    if (!workspace || !canRead) return;
    void (async () =>
      getInstructionalAnalytics({
        workspaceId: workspace.id,
        classId: classId || null,
        assignmentId: assignmentId || null,
        start: new Date(start).toISOString(),
        end: new Date(end).toISOString(),
      }))()
      .then((data) => {
        if (active) setState({ identity, data, error: '', errorReason: null });
      })
      .catch((e: unknown) => {
        if (active)
          setState({
            identity,
            data: null,
            error: e instanceof Error ? e.message : 'Analytics unavailable.',
            errorReason:
              e instanceof AnalyticsRequestError ? e.reason : 'transient',
          });
      });
    return () => {
      active = false;
      if (current.current === identity) current.current = '';
    };
  }, [workspace, canRead, classId, assignmentId, start, end, identity]);
  const data = state.identity === identity ? state.data : null;
  const rows = useMemo(
    () =>
      data?.results.filter((r) => !studentId || r.student_id === studentId) ??
      [],
    [data, studentId],
  );
  const students = useMemo(
    () =>
      data?.students.filter(
        (s) =>
          (!studentId || s.id === studentId) &&
          s.name.toLowerCase().includes(search.toLowerCase()),
      ) ?? [],
    [data, studentId, search],
  );
  const buckets = useMemo(
    () => matrixBuckets(rows, mode, group),
    [rows, mode, group],
  );
  const columns = useMemo(
    () =>
      [
        ...new Set(
          rows
            .filter((r) => r.mode === mode && trustedSkill(r))
            .map((r) => r[group]),
        ),
      ].sort(),
    [rows, mode, group],
  );
  const diagnostics = useMemo(() => diagnosticGroups(rows), [rows]);
  const setFilter = (key: string, value: string) => {
    setSelected(null);
    setDraft(null);
    setRowPage(0);
    setColPage(0);
    setDiagnosticPage(0);
    setExportState('');
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === 'class') {
      next.delete('assignment');
      next.delete('student');
    }
    setParams(next);
  };
  const runExport = async () => {
    if (!data || !classId) return;
    const request = identity;
    setExportState('Preparing export…');
    try {
      const ids = assignmentId
        ? [assignmentId]
        : data.assignments
            .filter((a) => a.class_id === classId)
            .map((a) => a.id);
      const csv = await exportGradebook(classId, ids);
      if (current.current !== request) return;
      const url = URL.createObjectURL(
          new Blob([csv], { type: 'text/csv;charset=utf-8' }),
        ),
        a = document.createElement('a');
      a.href = url;
      a.download = 'calcura-gradebook.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportState(
        'Gradebook exported. All-time outcomes for the selected assignments; date filters do not apply.',
      );
    } catch (e) {
      if (current.current === request)
        setExportState(e instanceof Error ? e.message : 'Export unavailable.');
    }
  };
  if (entitlementLoading)
    return (
      <section className="workspace-content">
        <p role="status">Checking workspace access…</p>
      </section>
    );
  if (entitlementError || !entitlement)
    return (
      <section className="workspace-content">
        <h1>Instructional analytics</h1>
        <div className="recoverable-state" role="alert">
          <p>
            Workspace plan could not be verified.{' '}
            {entitlementError?.message ??
              'Check your connection and try again.'}
          </p>
          <div className="form-actions">
            <button
              className="button button-secondary"
              type="button"
              onClick={retryEntitlement}
            >
              Retry
            </button>
            <Link className="button button-quiet" to="/app">
              Back to dashboard
            </Link>
          </div>
        </div>
      </section>
    );
  if (!canRead)
    return (
      <section className="workspace-content">
        <h1>Instructional analytics</h1>
        <p>
          Advanced assigned-work diagnostics are a Pro convenience. Basic class,
          student and assignment results remain available.
        </p>
        <Link to="/app">Back to dashboard</Link>
      </section>
    );
  return (
    <section
      className="workspace-content instructional-analytics"
      aria-labelledby="analytics-title"
    >
      <Link to={classId ? `/app/classes/${classId}` : '/app'}>
        ← {classId ? 'Class' : 'Dashboard'}
      </Link>
      <h1 id="analytics-title">Instructional analytics</h1>
      <p>
        Recorded assigned work only. These descriptive measures are not mastery
        scores or evidence of independent assistance-free work.
      </p>
      <div className="analytics-filters">
        <label>
          Class
          <select
            value={classId}
            onChange={(e) => setFilter('class', e.target.value)}
          >
            <option value="">All active classes</option>
            {data?.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Assignment
          <select
            value={assignmentId}
            onChange={(e) => setFilter('assignment', e.target.value)}
          >
            <option value="">All published and archived assignments</option>
            {data?.assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Student
          <select
            value={studentId}
            onChange={(e) => setFilter('student', e.target.value)}
          >
            <option value="">All enrolled students</option>
            {data?.students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          From (UTC)
          <input
            type="date"
            value={start}
            onChange={(e) =>
              e.target.value && setFilter('start', e.target.value)
            }
          />
        </label>
        <label>
          Before (UTC)
          <input
            type="date"
            value={end}
            onChange={(e) => e.target.value && setFilter('end', e.target.value)}
          />
        </label>
      </div>
      {state.identity !== identity ? (
        <p role="status">Loading assigned evidence…</p>
      ) : state.error ? (
        <div role="alert">
          <p>{state.error}</p>
          <div className="form-actions">
            {state.errorReason === 'scope_unavailable' &&
              (classId || assignmentId) && (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    const next = new URLSearchParams(params);
                    next.delete('class');
                    next.delete('assignment');
                    next.delete('student');
                    setParams(next);
                  }}
                >
                  View all active classes
                </button>
              )}
            <button
              type="button"
              className="button button-quiet"
              onClick={() => setRevision((r) => r + 1)}
            >
              Retry
            </button>
          </div>
        </div>
      ) : !data ? null : (
        <>
          <section
            className="detail-section"
            aria-label="Student by skill performance matrix"
          >
            <h2>Student performance</h2>
            <p>
              Each cell shows correct / recorded terminal results. Missing
              results are not incorrect. Five observations are required for a
              review signal. Skill-level completion is unavailable for
              unobserved randomized slots.
            </p>
            <div className="analytics-filters">
              <label>
                Practice mode
                <select
                  value={mode}
                  onChange={(e) => {
                    setMode(e.target.value as Mode);
                    setColPage(0);
                  }}
                >
                  <option value="guided">Guided</option>
                  <option value="freeplay">Free Play</option>
                </select>
              </label>
              <label>
                Group columns
                <select
                  value={group}
                  onChange={(e) => {
                    setGroup(e.target.value as Grouping);
                    setColPage(0);
                  }}
                >
                  <option value="technique">Technique</option>
                  <option value="family">Family</option>
                  <option value="skill_id">Skill</option>
                </select>
              </label>
              <label>
                Find student
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setRowPage(0);
                  }}
                />
              </label>
            </div>
            {rows.some((r) => !trustedSkill(r)) && (
              <p>
                {rows.filter((r) => !trustedSkill(r)).length} results have
                unmapped taxonomy and are excluded from skill comparisons.
              </p>
            )}
            <div
              className="analytics-table-scroll"
              tabIndex={0}
              role="region"
              aria-label="Scrollable skill matrix"
            >
              <table>
                <caption>
                  {mode === 'guided' ? 'Guided' : 'Free Play'} ·{' '}
                  {students.length} students · {columns.length} observed groups
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Student</th>
                    {columns.slice(colPage * 6, colPage * 6 + 6).map((c) => (
                      <th scope="col" key={c}>
                        {familyLabel(c)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {students.slice(rowPage * 25, rowPage * 25 + 25).map((s) => (
                    <tr key={s.id}>
                      <th scope="row">{s.name}</th>
                      {columns.slice(colPage * 6, colPage * 6 + 6).map((c) => {
                        const evidence = buckets.get(`${s.id}/${c}`) ?? [],
                          m = summarize(evidence);
                        return (
                          <td key={c}>
                            {m.n ? (
                              <button
                                className="analytics-cell"
                                onClick={() => setSelected(evidence)}
                              >
                                <strong>{pct(m.rate)}</strong>
                                <span>
                                  {m.correct}/{m.n} correct · {m.surrendered}{' '}
                                  surrendered
                                </span>
                                <span>
                                  {m.evidence === 'limited'
                                    ? 'Limited evidence'
                                    : m.review
                                      ? 'Review signal'
                                      : 'Observed outcomes'}
                                </span>
                              </button>
                            ) : (
                              <span>No recorded evidence</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!columns.length && (
              <p>No mapped terminal evidence in this mode and date range.</p>
            )}
            <div className="form-actions">
              <button
                className="button button-quiet"
                disabled={!rowPage}
                onClick={() => setRowPage((p) => p - 1)}
              >
                Previous students
              </button>
              <span>
                Students {Math.min(rowPage * 25 + 1, students.length)}–
                {Math.min((rowPage + 1) * 25, students.length)}
              </span>
              <button
                className="button button-quiet"
                disabled={(rowPage + 1) * 25 >= students.length}
                onClick={() => setRowPage((p) => p + 1)}
              >
                Next students
              </button>
              <button
                className="button button-quiet"
                disabled={!colPage}
                onClick={() => setColPage((p) => p - 1)}
              >
                Previous skills
              </button>
              <button
                className="button button-quiet"
                disabled={(colPage + 1) * 6 >= columns.length}
                onClick={() => setColPage((p) => p + 1)}
              >
                Next skills
              </button>
            </div>
          </section>
          {selected && (
            <section
              className="detail-section"
              aria-label="Observed result detail"
            >
              <h2>Observed results</h2>
              <p>
                {summarize(selected).submissions}{' '}
                {selected[0]?.mode === 'guided'
                  ? 'Guided step submissions'
                  : 'Free Play whole-answer submissions'}{' '}
                · {summarize(selected).activeSeconds} recorded active seconds
              </p>
              {summarize(selected).review &&
                canDraft &&
                selected[0] &&
                remediationActivity(selected[0].family) && (
                  <button
                    className="button button-primary"
                    onClick={() =>
                      setDraft({
                        activity: remediationActivity(selected[0]!.family)!,
                      })
                    }
                  >
                    Review follow-up draft
                  </button>
                )}
              <ul>
                {selected.slice(0, 100).map((r) => (
                  <li key={r.id}>
                    <Link to={resultLink(r)}>
                      {
                        data.assignments.find((a) => a.id === r.assignment_id)
                          ?.title
                      }{' '}
                      · problem {r.problem_ordinal}
                    </Link>{' '}
                    · {r.outcome}
                  </li>
                ))}
              </ul>
              {selected.length > 100 && (
                <p>
                  Showing the first 100 result links. Narrow the assignment
                  filter for more detail.
                </p>
              )}
              <button
                className="button button-quiet"
                onClick={() => setSelected(null)}
              >
                Close result detail
              </button>
            </section>
          )}
          <section
            className="detail-section"
            aria-label="Matched Guided and Free Play comparison"
          >
            <h2>Guided and Free Play</h2>
            <p>
              Only the same students with at least five comparable results in
              each mode contribute to rates. Each matched student has equal
              weight. Differences are descriptive, not causal.
            </p>
            {instructionalCatalog.correspondences.map((c) => {
              const m = matchedComparison(
                rows,
                students.map((s) => s.id),
                c.id,
              );
              return (
                <details key={c.id}>
                  <summary>
                    {c.label} · {m.matched.length} matched students
                  </summary>
                  <p>
                    {c.granularity === 'family'
                      ? 'Family-level'
                      : 'Skill-level'}{' '}
                    correspondence. {c.structure}
                  </p>
                  <p>
                    {m.unmatched} without counterpart evidence ·{' '}
                    {m.insufficient} with fewer than five observations in a mode
                  </p>
                  <p>
                    Guided: {m.guided.correct}/{m.guided.n} correct,{' '}
                    {m.guided.surrendered} surrendered · equal-student rate{' '}
                    {pct(m.guidedRate)}
                  </p>
                  <p>
                    Free Play: {m.freeplay.correct}/{m.freeplay.n} correct,{' '}
                    {m.freeplay.surrendered} surrendered · equal-student rate{' '}
                    {pct(m.freeplayRate)}
                  </p>
                  <p>
                    Free Play minus Guided:{' '}
                    {m.difference === null
                      ? 'No qualified comparison'
                      : `${m.difference.toFixed(1)} percentage points`}
                  </p>
                  {canDraft && (
                    <button
                      className="button button-quiet"
                      onClick={() =>
                        setDraft({
                          activity: c.guidedActivity,
                          paired: c.freeplayActivity,
                        })
                      }
                    >
                      {m.review
                        ? 'Review comparable-family follow-up'
                        : 'Draft comparable-family practice'}
                    </button>
                  )}
                </details>
              );
            })}
          </section>
          <section
            className="detail-section"
            aria-label="Guided step diagnostics"
          >
            <h2>Guided step outcomes</h2>
            <p>
              {diagnostics.complete} results with complete diagnostics ·{' '}
              {diagnostics.unavailable} legacy or unavailable.{' '}
              {diagnostics.unmapped} step occurrences retain problem-specific
              identity and are not combined as common roles.
            </p>
            <div
              className="analytics-table-scroll"
              tabIndex={0}
              role="region"
              aria-label="Scrollable Guided diagnostics"
            >
              <table>
                <thead>
                  <tr>
                    <th>Instructional role</th>
                    <th>Observed</th>
                    <th>First submission correct</th>
                    <th>Multiple submissions correct</th>
                    <th>Surrendered</th>
                    <th>Mean submissions</th>
                    <th>Review</th>
                  </tr>
                </thead>
                <tbody>
                  {diagnostics.groups
                    .slice(diagnosticPage * 50, diagnosticPage * 50 + 50)
                    .map((g) => (
                      <tr key={g.id}>
                        <th scope="row">
                          {g.label} · {familyLabel(g.family)}
                          {g.id.startsWith('problem/') && (
                            <span>
                              {' '}
                              ·{' '}
                              {
                                data.assignments.find(
                                  (a) => a.id === g.rows[0]?.assignment_id,
                                )?.title
                              }{' '}
                              · problem {g.rows[0]?.problem_ordinal}
                            </span>
                          )}
                        </th>
                        <td>{g.observed}</td>
                        <td>{g.first}</td>
                        <td>{g.multiple}</td>
                        <td>{g.surrendered}</td>
                        <td>{g.average.toFixed(2)}</td>
                        <td>
                          <button
                            className="text-button"
                            onClick={() => setSelected(g.rows)}
                          >
                            {g.reviewCount}/{g.observed} multiple submissions or
                            surrendered
                          </button>
                          {g.review &&
                            canDraft &&
                            remediationActivity(g.family) && (
                              <button
                                className="text-button"
                                onClick={() =>
                                  setDraft({
                                    activity: remediationActivity(g.family)!,
                                  })
                                }
                              >
                                Review family follow-up
                              </button>
                            )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <div className="form-actions">
              <button
                className="button button-quiet"
                disabled={diagnosticPage === 0}
                onClick={() => setDiagnosticPage((p) => p - 1)}
              >
                Previous diagnostic roles
              </button>
              <span>{diagnostics.groups.length} observed role groups</span>
              <button
                className="button button-quiet"
                disabled={
                  (diagnosticPage + 1) * 50 >= diagnostics.groups.length
                }
                onClick={() => setDiagnosticPage((p) => p + 1)}
              >
                Next diagnostic roles
              </button>
            </div>
            <p>
              One step occurrence counts once. Multiple submissions do not
              establish a misconception. A review signal requires at least five
              aligned occurrences and 40% involving multiple submissions or
              surrender.
            </p>
          </section>
          {draft && (
            <RemediationDraft
              key={`${identity}/${draft.activity}/${draft.paired}`}
              classes={data.classes}
              initialClass={classId}
              activity={draft.activity}
              paired={draft.paired}
              onClose={() => setDraft(null)}
            />
          )}
          {canExport && (
            <section
              className="detail-section"
              aria-label="Gradebook CSV export"
            >
              <h2>Gradebook export</h2>
              <p>
                Choose one assignment, or all assignments in a class (up to 20).
                Export includes all recorded outcomes for these assignments, not
                just the analytics date range. Missing results are not zero
                grades.
              </p>
              <button
                className="button button-quiet"
                disabled={!classId || exportState === 'Preparing export…'}
                onClick={() => void runExport()}
              >
                Export gradebook CSV
              </button>
              {exportState && <p role="status">{exportState}</p>}
            </section>
          )}
        </>
      )}
    </section>
  );
}
