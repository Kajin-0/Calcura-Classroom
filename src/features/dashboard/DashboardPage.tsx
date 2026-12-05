import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertIcon,
  BookIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  ClipboardIcon,
  PlusIcon,
  UsersIcon,
} from '../../components/icons';
import { CreateClassForm } from '../classes/CreateClassForm';
import { useWorkspace } from '../workspaces/useWorkspace';
import {
  type DashboardActivity,
  type DashboardAssignment,
  type DashboardClass,
  type WorkspaceDashboard,
} from './dashboardService';
import {
  getDashboardRead,
  courseworkState,
  type DashboardRead,
} from './dashboardReadService';
import { formatDueAt } from '../assignments/assignmentFormatters';
import { useWorkspaceEntitlement } from '../workspaces/entitlements/useWorkspaceEntitlement';
import type { ClassroomErrorCode } from '../../lib/supabase/serviceResult';
import './dashboard.css';

interface LoadState {
  workspaceId: string;
  classId: string | null;
  revision: number;
  dashboard: DashboardRead | null;
  error: boolean;
  errorCode: ClassroomErrorCode | null;
}

const countLabel = (count: number, singular: string, plural = `${singular}s`) =>
  `${count.toLocaleString()} ${count === 1 ? singular : plural}`;
const percent = (ratio: number | null) =>
  ratio === null ? '—' : `${Math.round(ratio * 100)}%`;
const shortDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
      }).format(new Date(value))
    : '—';

function RateTrack({
  rate,
  tone = 'accent',
}: {
  rate: number | null;
  tone?: 'accent' | 'positive';
}) {
  return (
    <span className="dashboard-rate-track" aria-hidden="true">
      <span
        className={`dashboard-rate-fill dashboard-rate-fill-${tone}`}
        style={{ width: `${(rate ?? 0) * 100}%` }}
      />
    </span>
  );
}

function DashboardSkeleton() {
  return (
    <div
      className="dashboard-skeleton"
      role="status"
      aria-label="Loading dashboard"
    >
      <span className="visually-hidden">Loading dashboard…</span>
      <div className="dashboard-kpis">
        {Array.from({ length: 4 }, (_, index) => (
          <div className="dashboard-skeleton-card" key={index}>
            <span className="dashboard-skeleton-line short" />
            <span className="dashboard-skeleton-line value" />
            <span className="dashboard-skeleton-line" />
          </div>
        ))}
      </div>
      <div className="dashboard-primary-grid">
        <div className="dashboard-skeleton-panel" />
        <div className="dashboard-skeleton-panel" />
      </div>
      <div className="dashboard-skeleton-panel lower" />
    </div>
  );
}

function ClassCompletion({ classes }: { classes: DashboardClass[] }) {
  const withAssignments = classes.filter((item) => item.activeAssignments > 0);
  const withoutAssignments = classes.length - withAssignments.length;
  return (
    <section
      className="dashboard-panel dashboard-completion"
      aria-labelledby="class-completion-title"
    >
      <div className="dashboard-panel-heading">
        <div>
          <p className="dashboard-overline">Progress</p>
          <h2 id="class-completion-title">Completion by class</h2>
        </div>
        <span className="dashboard-panel-note">Published assignments</span>
      </div>
      {withAssignments.length === 0 ? (
        <div className="dashboard-panel-empty">
          <p>No completion data yet.</p>
          <span>Publish an assignment to see class progress here.</span>
        </div>
      ) : (
        <>
          <ul
            className="dashboard-chart-list"
            aria-label="Class completion rates"
          >
            {withAssignments.map((item) => (
              <li key={item.classId}>
                <div className="dashboard-chart-line">
                  <Link to={`/app/classes/${item.classId}`}>{item.name}</Link>
                  <strong>{percent(item.completionRate)}</strong>
                </div>
                <RateTrack rate={item.completionRate} />
                <span className="dashboard-chart-caption">
                  {item.studentsCompleted} of{' '}
                  {item.studentAssignmentOpportunities} student-assignment
                  completions
                </span>
              </li>
            ))}
          </ul>
          {withoutAssignments > 0 && (
            <p className="dashboard-completion-note">
              {countLabel(withoutAssignments, 'class')} without published
              assignments
            </p>
          )}
        </>
      )}
    </section>
  );
}

const RING_RADIUS = 50;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const RING_GAP = 3;

/** Two arcs of one ring: correct results, then surrendered results. */
function OutcomeRing({ correct, total }: { correct: number; total: number }) {
  const surrendered = total - correct;
  const correctLength = (correct / total) * RING_LENGTH;
  const surrenderedLength = RING_LENGTH - correctLength;
  const split = correct > 0 && surrendered > 0;
  const gap = split ? RING_GAP : 0;
  const arc = (length: number, start: number) => ({
    strokeDasharray: `${Math.max(length - gap, 0.01)} ${RING_LENGTH}`,
    strokeDashoffset: -(start + gap / 2),
  });
  return (
    <svg
      className="dashboard-outcome-ring"
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      <circle
        className="dashboard-outcome-ring-track"
        cx="60"
        cy="60"
        r={RING_RADIUS}
      />
      {surrendered > 0 && (
        <circle
          className="dashboard-outcome-arc dashboard-outcome-arc-surrendered"
          cx="60"
          cy="60"
          r={RING_RADIUS}
          style={arc(surrenderedLength, correctLength)}
        />
      )}
      {correct > 0 && (
        <circle
          className="dashboard-outcome-arc dashboard-outcome-arc-correct"
          cx="60"
          cy="60"
          r={RING_RADIUS}
          style={arc(correctLength, 0)}
        />
      )}
    </svg>
  );
}

function OutcomeQuality({ dashboard }: { dashboard: WorkspaceDashboard }) {
  const { problemsCompleted, problemsCorrect, accuracy } = dashboard.summary;
  const surrendered = problemsCompleted - problemsCorrect;
  return (
    <section
      className="dashboard-panel dashboard-outcomes"
      aria-labelledby="outcome-title"
    >
      <div className="dashboard-panel-heading">
        <div>
          <p className="dashboard-overline">Performance</p>
          <h2 id="outcome-title">Outcome quality</h2>
        </div>
      </div>
      {problemsCompleted === 0 ? (
        <div className="dashboard-panel-empty">
          <p>No completed problems yet.</p>
          <span>Accuracy appears after students finish assigned problems.</span>
        </div>
      ) : (
        <>
          <div className="dashboard-outcome-figure">
            <OutcomeRing correct={problemsCorrect} total={problemsCompleted} />
            <div className="dashboard-outcome-center">
              <p className="dashboard-outcome-value">{percent(accuracy)}</p>
              <p className="dashboard-outcome-subtitle">
                correct terminal results
              </p>
            </div>
          </div>
          <dl className="dashboard-outcome-legend">
            <div className="dashboard-outcome-correct">
              <dt>Correct</dt>
              <dd>{problemsCorrect.toLocaleString()}</dd>
            </div>
            <div className="dashboard-outcome-surrendered">
              <dt>Surrendered</dt>
              <dd>{surrendered.toLocaleString()}</dd>
            </div>
          </dl>
          <p className="dashboard-outcome-footnote">
            Surrendered problems count toward completion, not accuracy.
          </p>
        </>
      )}
    </section>
  );
}

function ClassOverview({ classes }: { classes: DashboardClass[] }) {
  return (
    <section
      className="dashboard-panel dashboard-class-overview"
      aria-labelledby="class-overview-title"
    >
      <div className="dashboard-panel-heading">
        <div>
          <p className="dashboard-overline">Your teaching space</p>
          <h2 id="class-overview-title">Classes</h2>
        </div>
        <Link className="dashboard-section-link" to="/app/classes">
          All classes →
        </Link>
      </div>
      <div className="dashboard-columns dashboard-class-columns" aria-hidden>
        <span>Class</span>
        <span>Students</span>
        <span>Assignments</span>
        <span>Completion</span>
        <span>Accuracy</span>
      </div>
      <ul className="dashboard-class-list">
        {classes.map((item) => (
          <li key={item.classId}>
            <Link
              className="dashboard-class-row"
              to={`/app/classes/${item.classId}`}
            >
              <span className="dashboard-class-name">
                <strong>{item.name}</strong>
                <small>Last result {shortDate(item.lastActivityAt)}</small>
              </span>
              <span className="dashboard-class-cell">
                <small>Students</small>
                <strong>{item.studentsEnrolled}</strong>
              </span>
              <span className="dashboard-class-cell">
                <small>Assignments</small>
                <strong>{item.activeAssignments}</strong>
              </span>
              <span className="dashboard-class-cell">
                <small>Completion</small>
                <strong>{percent(item.completionRate)}</strong>
              </span>
              <span className="dashboard-class-cell">
                <small>Accuracy</small>
                <strong>{percent(item.accuracy)}</strong>
              </span>
              <ChevronRightIcon className="dashboard-row-chevron" size={18} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ActivityPerformance({
  activities,
}: {
  activities: DashboardActivity[];
}) {
  const sorted = [...activities].sort((left, right) => {
    if (left.accuracy === null)
      return right.accuracy === null
        ? left.label.localeCompare(right.label)
        : 1;
    if (right.accuracy === null) return -1;
    return (
      left.accuracy - right.accuracy || left.label.localeCompare(right.label)
    );
  });
  return (
    <section
      className="dashboard-panel dashboard-activities"
      aria-labelledby="activity-performance-title"
    >
      <div className="dashboard-panel-heading">
        <div>
          <p className="dashboard-overline">Practice families</p>
          <h2 id="activity-performance-title">Technique performance</h2>
        </div>
        <span className="dashboard-panel-note">Lowest accuracy first</span>
      </div>
      {sorted.length === 0 ? (
        <div className="dashboard-panel-empty compact">
          <p>No practice blocks published yet.</p>
        </div>
      ) : (
        <ul
          className="dashboard-activity-list"
          aria-label="Accuracy by practice family"
        >
          {sorted.map((item) => (
            <li key={item.activityKey}>
              <div className="dashboard-chart-line">
                <span>{item.label}</span>
                <strong>{percent(item.accuracy)}</strong>
              </div>
              <RateTrack rate={item.accuracy} tone="positive" />
              <span className="dashboard-chart-caption">
                {countLabel(item.problemsCompleted, 'result')} ·{' '}
                {item.surrenders} surrendered
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AssignmentPerformance({
  assignments,
  classes,
}: {
  assignments: DashboardAssignment[];
  classes: DashboardClass[];
}) {
  const [visibleCount, setVisibleCount] = useState(8);
  const classNames = useMemo(
    () => new Map(classes.map((item) => [item.classId, item.name])),
    [classes],
  );
  const filtered = assignments;
  const shown = filtered.slice(0, visibleCount);

  return (
    <section
      className="dashboard-panel dashboard-assignments"
      aria-labelledby="assignment-performance-title"
    >
      <div className="dashboard-panel-heading dashboard-assignment-heading">
        <div>
          <p className="dashboard-overline">Published work</p>
          <h2 id="assignment-performance-title">Assignment performance</h2>
        </div>
      </div>
      {filtered.length === 0 ? (
        <div className="dashboard-panel-empty compact">
          <p>
            No published assignments
            {' in this view.'}
          </p>
          <span>Open a class to create and publish an assignment.</span>
        </div>
      ) : (
        <>
          <div
            className="dashboard-columns dashboard-assignment-columns"
            aria-hidden
          >
            <span>Assignment</span>
            <span>Completion</span>
            <span>Accuracy</span>

            <span>Due (local time)</span>
          </div>
          <ul className="dashboard-assignment-list">
            {shown.map((item) => (
              <li key={item.assignmentId}>
                <Link
                  className="dashboard-assignment-row"
                  to={`/app/classes/${item.classId}/assignments/${item.assignmentId}`}
                >
                  <span className="dashboard-assignment-name">
                    <strong>{item.title}</strong>
                    <small>
                      {classNames.get(item.classId)} · {item.totalProblemCount}{' '}
                      problems · Published {shortDate(item.publishedAt)}
                    </small>
                  </span>
                  <span className="dashboard-assignment-progress">
                    <span>
                      <small>Completed</small>
                      <strong>
                        {item.studentsCompleted} / {item.studentsEnrolled}
                      </strong>
                    </span>
                    <RateTrack rate={item.completionRate} />
                  </span>
                  <span className="dashboard-assignment-cell">
                    <small>Accuracy</small>
                    <strong>{percent(item.accuracy)}</strong>
                  </span>
                  <span className="dashboard-assignment-cell">
                    <small>Due</small>
                    <strong>{formatDueAt(item.dueAt)}</strong>
                  </span>
                  <ChevronRightIcon
                    className="dashboard-row-chevron"
                    size={18}
                  />
                </Link>
              </li>
            ))}
          </ul>
          {visibleCount < filtered.length && (
            <button
              className="dashboard-more"
              type="button"
              onClick={() => setVisibleCount((count) => count + 8)}
            >
              Show more assignments
            </button>
          )}
        </>
      )}
    </section>
  );
}

export function DashboardPage() {
  const { workspace } = useWorkspace();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const classId = searchParams.get('class');
  const { entitlement } = useWorkspaceEntitlement();
  const workspaceId = workspace?.id ?? null;
  const [revision, setRevision] = useState(0);
  const [loadState, setLoadState] = useState<LoadState>({
    workspaceId: '',
    classId: null,
    revision: -1,
    dashboard: null,
    error: false,
    errorCode: null,
  });
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    document.title = 'Dashboard · Calcura Classroom';
  }, []);
  useEffect(() => {
    if (!workspaceId) return;
    let current = true;
    void getDashboardRead(workspaceId, classId).then((result) => {
      if (!current) return;
      setLoadState({
        workspaceId,
        classId,
        revision,
        dashboard: result.ok ? result.value : null,
        error: !result.ok,
        errorCode: result.ok ? null : result.error.code,
      });
    });
    return () => {
      current = false;
    };
  }, [workspaceId, classId, revision]);

  const current =
    workspaceId === loadState.workspaceId &&
    classId === loadState.classId &&
    revision === loadState.revision;
  const loading = Boolean(workspaceId) && !current;
  const dashboard = current ? loadState.dashboard : null;
  const summary = dashboard?.summary;

  return (
    <section className="dashboard-page" aria-labelledby="dashboard-title">
      <header className="dashboard-head">
        <div>
          <p className="dashboard-overline">Workspace overview</p>
          <h1 id="dashboard-title">Dashboard</h1>
          <p className="dashboard-workspace-name">{workspace?.name}</p>
        </div>
        {!formOpen && (
          <button
            className="button button-primary"
            type="button"
            onClick={() => setFormOpen(true)}
          >
            <PlusIcon size={18} />
            New class
          </button>
        )}
      </header>
      {formOpen && (
        <div className="dashboard-create-form">
          <CreateClassForm
            workspaceId={workspaceId ?? ''}
            onCreated={(classId) => navigate(`/app/classes/${classId}`)}
            onCancel={() => setFormOpen(false)}
          />
        </div>
      )}
      {loading ? (
        <DashboardSkeleton />
      ) : loadState.error || !dashboard || !summary ? (
        <div className="dashboard-error recoverable-state" role="alert">
          <span className="dashboard-state-icon is-danger" aria-hidden="true">
            <AlertIcon size={24} />
          </span>
          <div>
            {classId &&
            (loadState.errorCode === 'not_authorized' ||
              loadState.errorCode === 'class_not_found' ||
              loadState.errorCode === 'workspace_not_found') ? (
              <>
                <h2>Class unavailable on active dashboard</h2>
                <p>
                  This class may be archived or unavailable in this workspace.
                  Archived coursework remains viewable under Classes.
                </p>
                <div className="form-actions">
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() => setSearchParams({})}
                  >
                    View all classes
                  </button>
                  <Link className="button button-quiet" to="/app/classes">
                    Open Classes
                  </Link>
                </div>
              </>
            ) : (
              <>
                <h2>Dashboard unavailable</h2>
                <p>
                  We couldn’t load your workspace overview. Your classes and
                  assignments are unchanged.
                </p>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => setRevision((value) => value + 1)}
                >
                  Retry
                </button>
                {classId && (
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={() => setSearchParams({})}
                  >
                    View all classes
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="dashboard-loaded">
          {summary.activeClasses === 0 && !classId && (
            <div className="dashboard-first-class">
              <span className="dashboard-state-icon" aria-hidden="true">
                <BookIcon size={26} />
              </span>
              <div>
                <p className="dashboard-overline">Getting started</p>
                <h2>No classes yet</h2>
                <p>
                  Create a class to invite students and begin assigning Calcura
                  practice.
                </p>
              </div>
              {!formOpen && (
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => setFormOpen(true)}
                >
                  Create your first class
                </button>
              )}
            </div>
          )}
          <label className="dashboard-filter">
            View class
            <select
              aria-label="View class"
              value={classId ?? ''}
              onChange={(e) =>
                setSearchParams(e.target.value ? { class: e.target.value } : {})
              }
            >
              <option value="">All classes</option>
              {dashboard.filterClasses.map((c) => (
                <option key={c.classId} value={c.classId}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <dl className="dashboard-kpis" aria-label="Workspace summary">
            <div className="dashboard-kpi">
              <dt>
                <span className="dashboard-kpi-icon" aria-hidden="true">
                  <BookIcon size={18} />
                </span>
                Active classes
              </dt>
              <dd>
                <strong className="dashboard-kpi-value">
                  {summary.activeClasses}
                </strong>
                <span className="dashboard-kpi-note">Currently teaching</span>
              </dd>
            </div>
            <div className="dashboard-kpi">
              <dt>
                <span className="dashboard-kpi-icon" aria-hidden="true">
                  <UsersIcon size={18} />
                </span>
                Unique students
              </dt>
              <dd>
                <strong className="dashboard-kpi-value">
                  {summary.students}
                </strong>
                <span className="dashboard-kpi-note">
                  Unique active enrollees
                </span>
              </dd>
            </div>
            <div className="dashboard-kpi">
              <dt>
                <span className="dashboard-kpi-icon" aria-hidden="true">
                  <ClipboardIcon size={18} />
                </span>
                Assignments
              </dt>
              <dd>
                <strong className="dashboard-kpi-value">
                  {summary.activeAssignments}
                </strong>
                <span className="dashboard-kpi-note">
                  Published in active classes
                </span>
              </dd>
            </div>
            <div className="dashboard-kpi dashboard-kpi-featured">
              <dt>
                <span className="dashboard-kpi-icon" aria-hidden="true">
                  <CheckCircleIcon size={18} />
                </span>
                Completion
              </dt>
              <dd>
                <strong className="dashboard-kpi-value">
                  {percent(summary.completionRate)}
                </strong>
                <span className="dashboard-kpi-note">
                  {summary.studentsCompleted} of{' '}
                  {countLabel(
                    summary.studentAssignmentOpportunities,
                    'student assignment',
                  )}
                </span>
              </dd>
            </div>
          </dl>
          <section
            className="dashboard-panel"
            aria-labelledby="attention-title"
          >
            <h2 id="attention-title">Needs attention</h2>
            <p className="muted-copy">
              Due dates display in your local timezone (
              {Intl.DateTimeFormat().resolvedOptions().timeZone}). No recorded
              results does not mean work has not begun.
            </p>
            <ul className="dashboard-attention-list">
              {dashboard.assignments
                .filter((a) => a.studentsCompleted < a.studentsEnrolled)
                .sort(
                  (a, b) =>
                    (a.dueAt ? Date.parse(a.dueAt) : Infinity) -
                    (b.dueAt ? Date.parse(b.dueAt) : Infinity),
                )
                .map((a) => (
                  <li key={a.assignmentId}>
                    <Link
                      to={`/app/classes/${a.classId}/assignments/${a.assignmentId}?fromClass=${a.classId}`}
                    >
                      <strong>{a.title}</strong>
                    </Link>
                    <span>
                      {courseworkState(
                        a.problemsCompleted,
                        a.totalProblemCount * a.studentsEnrolled,
                        a.dueAt,
                      )}{' '}
                      ·{' '}
                      {countLabel(
                        a.studentsEnrolled - a.studentsCompleted,
                        'incomplete student assignment',
                      )}{' '}
                      · {formatDueAt(a.dueAt)}
                    </span>
                  </li>
                ))}
              {dashboard.drafts.map((a) => (
                <li key={a.assignmentId}>
                  <Link
                    to={`/app/classes/${a.classId}/assignments/${a.assignmentId}`}
                  >
                    <strong>{a.title}</strong>
                  </Link>
                  <span>Draft · Awaiting publication</span>
                </li>
              ))}
            </ul>
            {dashboard.drafts.length === 0 &&
              dashboard.assignments.every(
                (a) => a.studentsCompleted === a.studentsEnrolled,
              ) && <p>No outstanding coursework or drafts.</p>}
          </section>
          <p className="muted-copy">
            {countLabel(dashboard.enrollments, 'active enrollment')} ·{' '}
            {countLabel(
              dashboard.outstandingProblems,
              'outstanding assigned problem',
            )}
          </p>
          <section
            className="dashboard-panel"
            aria-label="Results by practice mode"
          >
            <h2>Terminal outcomes</h2>
            {dashboard.modes.length === 0 ? (
              <p>No recorded results yet.</p>
            ) : (
              dashboard.modes.map((m) => (
                <p key={m.mode}>
                  <strong>
                    {m.mode === 'guided' ? 'Guided' : 'Free Play'}
                  </strong>{' '}
                  · {m.correct} correct + {m.surrendered} surrendered /{' '}
                  {countLabel(m.results, 'terminal result')} ·{' '}
                  {(m.attempts / m.results).toFixed(1)}{' '}
                  {m.mode === 'guided'
                    ? 'step submissions'
                    : 'whole-answer submissions'}{' '}
                  per terminal result
                </p>
              ))
            )}
          </section>
          {entitlement?.capabilities.includes(
            'advanced_assignment_editing',
          ) && (
            <section
              className="dashboard-panel"
              aria-label="Pro authoring shortcuts"
            >
              <h2>Prepare your next lesson</h2>
              <p>
                Open a class to use templates, or a draft to configure
                questions, arrange problems and inspect worked answers.
              </p>
              <div className="form-actions">
                {dashboard.classes.map((c) => (
                  <Link
                    key={c.classId}
                    className="button button-secondary"
                    to={`/app/classes/${c.classId}#assignment-templates`}
                  >
                    {c.name} templates &amp; assignments
                  </Link>
                ))}
              </div>
            </section>
          )}
          {summary.activeClasses === 0 ? null : (
            <>
              <ClassOverview classes={dashboard.classes} />
              <details className="dashboard-panel">
                <summary>Additional class and technique reports</summary>
                <div className="dashboard-primary-grid">
                  <ClassCompletion classes={dashboard.classes} />
                  <OutcomeQuality dashboard={dashboard} />
                </div>
                {!classId && (
                  <ActivityPerformance activities={dashboard.activities} />
                )}
              </details>
              <AssignmentPerformance
                assignments={dashboard.assignments}
                classes={dashboard.classes}
              />
              <p className="dashboard-definition">
                Completion is the share of active student-assignment pairs with
                every slot finished. Accuracy is correct results divided by
                completed problems; surrendered problems count as complete, not
                correct.
              </p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
