import { useAssignmentChanges } from '../../app/useAssignmentChanges';
import { SaveAssignmentTemplate } from './AssignmentTemplates';
import { LoadingState } from '../../components/LoadingState';
import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AuthSessionContext } from '../auth/AuthSessionContext';
import {
  assignmentActivities,
  getAssignmentActivity,
  assignmentDifficultyLabels,
  isAssignmentActivityKey,
  isSupportedAssignmentDifficulty,
  type AssignmentDifficultyProfile,
  type AssignmentVariantPolicy,
  type AssignmentActivityKey,
} from '../../contracts/assignmentActivities';
import { useWorkspace } from '../workspaces/useWorkspace';
import { getClassById, type ClassSummary } from '../classes/classService';
import {
  addAssignmentItem,
  archiveAssignment,
  deleteAssignment,
  duplicateAssignment,
  getAssignmentDeleteStatus,
  getAssignmentById,
  getAssignmentAnalytics,
  listAssignmentItems,
  publishAssignment,
  reactivateAssignment,
  removeAssignmentItem,
  reorderAssignmentItems,
  updateAssignmentItem,
  updateAssignmentMetadata,
  type AssignmentItemSummary,
  type AssignmentStudentAnalytics,
  type AssignmentStatus,
  type AssignmentAnalytics,
  type AssignmentSummary,
} from './assignmentService';
import { formatDueAt, toDateTimeLocal } from './assignmentFormatters';
import { useWorkspaceEntitlement } from '../workspaces/entitlements/useWorkspaceEntitlement';
import { AssignmentProblemSlotEditor } from './AssignmentProblemSlotEditor';
import {
  groupAssignmentProblemSlots,
  listAssignmentProblemSlots,
  prepareAssignmentProblemSlots,
  type AssignmentProblemSlot,
} from './assignmentProblemSlotService';
import { listAssignmentFreePlayWorkAvailability } from './freePlayWorkService';
import { FreePlayWorkDialog } from './FreePlayWorkDialog';

const EMPTY_PROBLEM_SLOTS: AssignmentProblemSlot[] = [];

function isAssignmentStatus(status: string): status is AssignmentStatus {
  return status === 'draft' || status === 'published' || status === 'archived';
}

function localDateTimeToIso(value: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

function PracticeBlock({
  item,
  index,
  total,
  editable,
  pending,
  editing,
  onEdit,
  onMove,
  onRemove,
  canCustomize,
  customized,
  onCustomize,
  onPreview,
  customization,
}: {
  item: AssignmentItemSummary;
  index: number;
  total: number;
  editable: boolean;
  pending: boolean;
  editing: boolean;
  onEdit: (item: AssignmentItemSummary) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onRemove: (item: AssignmentItemSummary) => void;
  canCustomize: boolean;
  customized: boolean;
  onCustomize: (item: AssignmentItemSummary) => void;
  onPreview: (item: AssignmentItemSummary) => void;
  customization: ReactNode;
}) {
  const activity = assignmentActivities.find(
    (candidate) => candidate.key === item.activity_key,
  );

  return (
    <li className="practice-block">
      <div className="practice-block-readonly">
        <div className="practice-block-summary">
          <strong>{activity?.label ?? 'Practice activity'}</strong>
          <span>
            {item.practice_mode === 'freeplay' ? 'Free Play' : 'Guided'}
          </span>
          <span>
            {item.problem_count}{' '}
            {item.problem_count === 1 ? 'problem' : 'problems'}
          </span>
          <span className="practice-block-generation-summary">
            {item.difficulty_profile
              ? assignmentDifficultyLabels[
                  item.difficulty_profile as AssignmentDifficultyProfile
                ]
              : 'Auto'}
            {item.variant_policy === 'same_for_all'
              ? ' · Same for everyone'
              : ''}
          </span>
          {editing ? (
            <span className="practice-block-editing">Editing</span>
          ) : null}
        </div>
        <button
          className="inline-link"
          type="button"
          disabled={pending}
          onClick={() => onPreview(item)}
        >
          Preview questions
        </button>
        {editable ? (
          <div className="practice-block-actions">
            <button
              className="inline-link"
              type="button"
              aria-label={`Edit block ${index + 1}`}
              disabled={pending}
              onClick={() => onEdit(item)}
            >
              Edit
            </button>
            <button
              className="inline-link"
              type="button"
              disabled={pending || index === 0}
              onClick={() => onMove(index, -1)}
            >
              Move up
            </button>
            <button
              className="inline-link"
              type="button"
              disabled={pending || index === total - 1}
              onClick={() => onMove(index, 1)}
            >
              Move down
            </button>
            <button
              className="inline-link danger-link"
              type="button"
              disabled={pending}
              onClick={() => onRemove(item)}
            >
              Remove
            </button>
            {canCustomize ? (
              <button
                className="inline-link"
                type="button"
                disabled={pending}
                aria-expanded={customization !== null}
                onClick={() => onCustomize(item)}
              >
                {customization !== null
                  ? 'Close problem editor'
                  : customized
                    ? 'Edit problems'
                    : 'Customize problems'}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {customization}
    </li>
  );
}

function formatAnalyticsPercent(value: number | null) {
  return value === null
    ? '—'
    : `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value * 100)}%`;
}

function formatAnalyticsAverage(value: number | null) {
  return value === null
    ? '—'
    : new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(
        value,
      );
}

function formatAnalyticsTime(value: number | null) {
  return value === null ? '—' : `${Math.round(value)} s`;
}

function statusLabel(status: AssignmentStudentAnalytics['status']) {
  return status === 'completed'
    ? 'Completed'
    : status === 'in_progress'
      ? 'In progress'
      : 'No recorded results';
}

function AnalyticsSummary({ analytics }: { analytics: AssignmentAnalytics }) {
  const { summary } = analytics;
  const completed = `${summary.problemsCompleted} / ${summary.totalAssignedProblemSlots}`;
  const accuracy =
    summary.accuracy === null
      ? '—'
      : `${formatAnalyticsPercent(summary.accuracy)} (${summary.problemsCorrect}/${summary.problemsCompleted})`;

  return (
    <>
      <p className="muted-copy">
        Guided attempts count step submissions; Free Play attempts count
        complete answers.
      </p>
      <dl className="assignment-analytics-summary">
        <div>
          <dt>Students enrolled</dt>
          <dd>{summary.studentsEnrolled}</dd>
        </div>
        <div>
          <dt>With recorded results</dt>
          <dd>
            {summary.studentsStarted} / {summary.studentsEnrolled}
          </dd>
        </div>
        <div>
          <dt>Completed</dt>
          <dd>
            {summary.studentsCompleted} / {summary.studentsEnrolled}
            {summary.completionRate === null
              ? ''
              : ` · ${formatAnalyticsPercent(summary.completionRate)}`}
          </dd>
        </div>
        <div>
          <dt>Problem slots completed</dt>
          <dd>{completed}</dd>
        </div>
        <div>
          <dt>Accuracy</dt>
          <dd>{accuracy}</dd>
        </div>
        <div>
          <dt>Avg time</dt>
          <dd>{formatAnalyticsTime(summary.averageTimeSeconds)}</dd>
        </div>
        <div>
          <dt>Surrenders</dt>
          <dd>
            {summary.surrenders}
            {summary.surrenderRate === null
              ? ''
              : ` · ${formatAnalyticsPercent(summary.surrenderRate)}`}
          </dd>
        </div>
      </dl>
      <p className="muted-copy assignment-analytics-definition">
        Recorded participation means a terminal result exists; unfinished or
        abandoned work is not tracked. Accuracy uses completed results only.
        Surrendered slots count as complete, not correct. Attempts and time are
        reported by Calcura.
      </p>
    </>
  );
}

function AssignmentAnalyticsSection({
  assignmentId,
  canViewSubmittedWork,
}: {
  assignmentId: string;
  canViewSubmittedWork: boolean;
}) {
  const [analytics, setAnalytics] = useState<AssignmentAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [workCounts, setWorkCounts] = useState<Record<string, number>>({});
  const [workAvailabilityError, setWorkAvailabilityError] = useState(false);
  const [activeWorkStudent, setActiveWorkStudent] = useState<{
    studentUserId: string;
    label: string;
  } | null>(null);
  const workTriggerRef = useRef<HTMLButtonElement | null>(null);

  const load = useCallback(
    () => getAssignmentAnalytics(assignmentId),
    [assignmentId],
  );

  const loadWorkAvailability = useCallback(async () => {
    if (!canViewSubmittedWork) {
      setWorkCounts({});
      setWorkAvailabilityError(false);
      return;
    }
    const result = await listAssignmentFreePlayWorkAvailability(assignmentId);
    if (result.ok) {
      setWorkCounts(result.value);
      setWorkAvailabilityError(false);
    } else {
      setWorkCounts({});
      setWorkAvailabilityError(true);
    }
  }, [assignmentId, canViewSubmittedWork]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(false);
    const result = await load();
    if (result.ok) {
      setAnalytics(result.value);
      const hasFreePlay = result.value.activities.some(
        (activity) =>
          getAssignmentActivity(activity.activityKey)?.practiceMode ===
          'freeplay',
      );
      if (hasFreePlay && canViewSubmittedWork) {
        await loadWorkAvailability();
      } else {
        setWorkCounts({});
        setWorkAvailabilityError(false);
      }
    } else {
      setError(true);
    }
    setLoading(false);
  }, [load, canViewSubmittedWork, loadWorkAvailability]);

  useEffect(() => {
    let current = true;
    void load().then(async (result) => {
      if (!current) return;
      if (result.ok) {
        setAnalytics(result.value);
        const hasFreePlay = result.value.activities.some(
          (activity) =>
            getAssignmentActivity(activity.activityKey)?.practiceMode ===
            'freeplay',
        );
        if (hasFreePlay && canViewSubmittedWork) {
          const workResult =
            await listAssignmentFreePlayWorkAvailability(assignmentId);
          if (!current) return;
          if (workResult.ok) {
            setWorkCounts(workResult.value);
            setWorkAvailabilityError(false);
          } else {
            setWorkCounts({});
            setWorkAvailabilityError(true);
          }
        } else {
          setWorkCounts({});
          setWorkAvailabilityError(false);
        }
      } else {
        setError(true);
      }
      setLoading(false);
    });
    return () => {
      current = false;
    };
  }, [load, assignmentId, canViewSubmittedWork]);

  const showWorkColumn =
    canViewSubmittedWork &&
    Boolean(
      analytics?.activities.some(
        (activity) =>
          getAssignmentActivity(activity.activityKey)?.practiceMode ===
          'freeplay',
      ),
    );

  return (
    <section
      className="assignment-content-section assignment-analytics-section"
      aria-labelledby="assignment-analytics-title"
    >
      <div className="assignment-form-heading">
        <div>
          <h2 id="assignment-analytics-title">Assignment analytics</h2>
          <p className="muted-copy">
            Completion and performance from terminal results for assigned
            problem slots.
          </p>
        </div>
        <button
          className="text-button"
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
        >
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {loading ? (
        <p className="list-status" role="status">
          Loading assignment analytics…
        </p>
      ) : null}
      {error ? (
        <div className="inline-state" role="alert">
          <p>Assignment analytics are unavailable right now.</p>
          <button
            className="text-button"
            type="button"
            onClick={() => void refresh()}
          >
            Retry
          </button>
        </div>
      ) : null}
      {!loading && !error && analytics ? (
        <>
          <AnalyticsSummary analytics={analytics} />
          {analytics.summary.studentsEnrolled === 0 ? (
            <p className="section-empty">
              No active students are enrolled in this class yet.
            </p>
          ) : null}
          {analytics.summary.studentsEnrolled > 0 &&
          analytics.summary.problemsCompleted === 0 ? (
            <p className="section-empty">No completed problems yet.</p>
          ) : null}
          {analytics.activities.length > 0 ? (
            <section
              className="assignment-analytics-subsection"
              aria-labelledby="assignment-activity-analytics-title"
            >
              <h3 id="assignment-activity-analytics-title">Practice blocks</h3>
              <div
                className="assignment-analytics-table-scroll"
                role="region"
                aria-label="Practice block analytics"
                tabIndex={0}
              >
                <table className="assignment-analytics-table">
                  <thead>
                    <tr>
                      <th scope="col">Practice block</th>
                      <th scope="col">Completed slots</th>
                      <th scope="col">Accuracy</th>
                      <th scope="col">Mean submissions</th>
                      <th scope="col">Avg time</th>
                      <th scope="col">Surrenders</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.activities.map((activity) => (
                      <tr key={activity.assignmentItemId}>
                        <th scope="row">
                          <span>{activity.activityLabel}</span>
                          <small>
                            {getAssignmentActivity(activity.activityKey)
                              ?.practiceMode === 'freeplay'
                              ? 'Free Play'
                              : 'Guided'}{' '}
                            · {activity.problemCount} assigned problems
                          </small>
                        </th>
                        <td>
                          {activity.problemsCompleted} /{' '}
                          {activity.assignedProblemSlots}
                        </td>
                        <td>
                          {activity.accuracy === null
                            ? '—'
                            : `${formatAnalyticsPercent(activity.accuracy)} (${activity.problemsCorrect}/${activity.problemsCompleted})`}
                        </td>
                        <td>
                          {formatAnalyticsAverage(activity.averageAttempts)}
                        </td>
                        <td>
                          {formatAnalyticsTime(activity.averageTimeSeconds)}
                        </td>
                        <td>
                          {activity.surrenders}
                          {activity.surrenderRate === null
                            ? ''
                            : ` · ${formatAnalyticsPercent(activity.surrenderRate)}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="assignment-position-breakdown">
                {analytics.activities.map((activity) => (
                  <details key={activity.assignmentItemId}>
                    <summary>
                      {activity.activityLabel}: performance by assignment
                      position
                    </summary>
                    <div
                      className="assignment-analytics-table-scroll"
                      role="region"
                      aria-label={`${activity.activityLabel} position analytics`}
                      tabIndex={0}
                    >
                      <table className="assignment-analytics-table">
                        <thead>
                          <tr>
                            <th scope="col">Assignment position</th>
                            <th scope="col">Completed</th>
                            <th scope="col">Accuracy</th>
                            <th scope="col">Mean submissions</th>
                            <th scope="col">Avg time</th>
                            <th scope="col">Surrenders</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activity.problemPositions.map((position) => (
                            <tr key={position.problemOrdinal}>
                              <th scope="row">
                                Problem {position.problemOrdinal}
                              </th>
                              <td>
                                {position.problemsCompleted} /{' '}
                                {analytics.summary.studentsEnrolled}
                              </td>
                              <td>
                                {position.accuracy === null
                                  ? '—'
                                  : `${formatAnalyticsPercent(position.accuracy)} (${position.problemsCorrect}/${position.problemsCompleted})`}
                              </td>
                              <td>
                                {formatAnalyticsAverage(
                                  position.averageAttempts,
                                )}
                              </td>
                              <td>
                                {formatAnalyticsTime(
                                  position.averageTimeSeconds,
                                )}
                              </td>
                              <td>{position.surrenders}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="muted-copy">
                      Assignment position is not a shared generated problem;
                      Calcura may give students different expressions at the
                      same position.
                    </p>
                  </details>
                ))}
              </div>
            </section>
          ) : null}
          {analytics.students.length > 0 ? (
            <section
              className="assignment-analytics-subsection"
              aria-labelledby="assignment-student-analytics-title"
            >
              <h3 id="assignment-student-analytics-title">Students</h3>
              <div
                className="assignment-analytics-table-scroll"
                role="region"
                aria-label="Enrolled student analytics"
                tabIndex={0}
              >
                <table className="assignment-analytics-table">
                  <thead>
                    <tr>
                      <th scope="col">Student</th>
                      <th scope="col">Progress</th>
                      <th scope="col">Accuracy</th>
                      <th scope="col">Avg time</th>
                      <th scope="col">Surrenders</th>
                      <th scope="col">Status</th>
                      {showWorkColumn ? <th scope="col">Work</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.students.map((student) => (
                      <tr
                        key={student.studentUserId}
                        id={`student-${student.studentUserId}`}
                      >
                        <th scope="row">{student.email || 'Student'}</th>
                        <td>
                          {student.completedProblemCount} /{' '}
                          {student.totalProblemCount}
                          {student.totalProblemCount > 0 ? (
                            <span className="progress-meter" aria-hidden="true">
                              <span
                                style={{
                                  width: `${(student.completedProblemCount / student.totalProblemCount) * 100}%`,
                                }}
                              />
                            </span>
                          ) : null}
                          {student.lastActivityAt ? (
                            <small>
                              Last activity{' '}
                              <time dateTime={student.lastActivityAt}>
                                {new Intl.DateTimeFormat(undefined, {
                                  dateStyle: 'medium',
                                  timeStyle: 'short',
                                }).format(new Date(student.lastActivityAt))}
                              </time>
                            </small>
                          ) : null}
                        </td>
                        <td>
                          {student.accuracy === null
                            ? '—'
                            : `${formatAnalyticsPercent(student.accuracy)} (${student.problemsCorrect}/${student.completedProblemCount})`}
                        </td>
                        <td>
                          {formatAnalyticsTime(student.averageTimeSeconds)}
                        </td>
                        <td>
                          {student.surrenders}
                          {student.surrenderRate === null
                            ? ''
                            : ` · ${formatAnalyticsPercent(student.surrenderRate)}`}
                        </td>
                        <td>
                          <span
                            className="student-status"
                            data-status={student.status}
                          >
                            {statusLabel(student.status)}
                          </span>
                        </td>
                        {showWorkColumn ? (
                          <td>
                            {(workCounts[student.studentUserId] ?? 0) > 0 ||
                            (workAvailabilityError &&
                              student.completedProblemCount > 0) ? (
                              <button
                                type="button"
                                className="inline-link"
                                onClick={(event) => {
                                  workTriggerRef.current = event.currentTarget;
                                  setActiveWorkStudent({
                                    studentUserId: student.studentUserId,
                                    label: student.email || 'Student',
                                  });
                                }}
                              >
                                View work
                              </button>
                            ) : (
                              '—'
                            )}
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
          {activeWorkStudent && canViewSubmittedWork ? (
            <FreePlayWorkDialog
              assignmentId={assignmentId}
              studentUserId={activeWorkStudent.studentUserId}
              studentLabel={activeWorkStudent.label}
              onClose={() => {
                setActiveWorkStudent(null);
                workTriggerRef.current?.focus({ preventScroll: true });
              }}
            />
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function AssignmentBuilder({
  classItem,
  initialAssignment,
  initialItems,
  initialItemsError,
}: {
  classItem: ClassSummary;
  initialAssignment: AssignmentSummary;
  initialItems: AssignmentItemSummary[];
  initialItemsError: boolean;
}) {
  const navigate = useNavigate();
  const entitlementState = useWorkspaceEntitlement();
  const canCustomizeProblems = Boolean(
    entitlementState.entitlement?.capabilities.includes(
      'advanced_assignment_editing',
    ),
  );
  const canViewSubmittedWork = Boolean(
    entitlementState.entitlement?.capabilities.includes('advanced_analytics'),
  );
  const [assignment, setAssignment] = useState(initialAssignment);
  const [items, setItems] = useState<AssignmentItemSummary[]>(initialItems);
  const [title, setTitle] = useState(initialAssignment.title);
  const [dueAt, setDueAt] = useState(toDateTimeLocal(initialAssignment.due_at));
  const [practiceMode, setPracticeMode] = useState<'guided' | 'freeplay'>(
    'guided',
  );
  const [activityKey, setActivityKey] = useState<AssignmentActivityKey>(
    'guided.power-rule.v2',
  );
  const [problemCount, setProblemCount] = useState('5');
  const [difficultyProfile, setDifficultyProfile] =
    useState<AssignmentDifficultyProfile>('beginner');
  const [variantPolicy, setVariantPolicy] =
    useState<AssignmentVariantPolicy>('individualized');
  const [generationOptionsOpen, setGenerationOptionsOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [problemBusy, setProblemBusy] = useState(false);
  const openPreviewRef = useRef<HTMLButtonElement>(null);
  const [previewOnly, setPreviewOnly] = useState(true);
  const [problemEditorItemId, setProblemEditorItemId] = useState<string | null>(
    null,
  );
  const [problemSlotsByItem, setProblemSlotsByItem] = useState<
    Map<string, AssignmentProblemSlot[]>
  >(() => new Map());
  // An empty list is authoritative only after validating this exact set of blocks.
  const [slotSnapshot, setSlotSnapshot] = useState<{
    items: AssignmentItemSummary[];
    status: AssignmentSummary['status'];
    failed: boolean;
  } | null>(null);
  const slotsCurrent =
    slotSnapshot?.items === items && slotSnapshot.status === assignment.status;
  const loadingSlots = items.length > 0 && !slotsCurrent;
  const problemSlotLoadError = slotsCurrent && slotSnapshot.failed;
  const [resetSlotsConfirmationItemId, setResetSlotsConfirmationItemId] =
    useState<string | null>(null);
  const [loadingItems, setLoadingItems] = useState(false);
  const [itemLoadError, setItemLoadError] = useState(initialItemsError);
  const [pending, setPending] = useState(false);
  const [savingDetails, setSavingDetails] = useState(false);
  const blockHeadingRef = useRef<HTMLHeadingElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  const [lifecyclePending, setLifecyclePending] = useState<
    'duplicate' | 'checking-delete' | 'delete' | null
  >(null);
  const [error, setError] = useState('');
  const [deleteProtected, setDeleteProtected] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    'publish' | 'archive' | 'delete' | null
  >(null);

  const updateProblemBusy = useCallback((busy: boolean) => {
    setProblemBusy(busy);
    if (busy) setConfirmAction(null);
  }, []);
  const blocksUnavailable =
    loadingItems || itemLoadError || loadingSlots || problemSlotLoadError;

  useEffect(() => {
    if (!loadingSlots) return;
    let active = true;
    void listAssignmentProblemSlots(items).then((result) => {
      if (!active) return;
      const grouped = result.ok
        ? groupAssignmentProblemSlots(result.value, items)
        : null;
      if (grouped) setProblemSlotsByItem(grouped);
      setSlotSnapshot({ items, status: assignment.status, failed: !grouped });
    });
    return () => {
      active = false;
    };
  }, [assignment.status, items, loadingSlots]);

  const loadItems = useCallback(async () => {
    setLoadingItems(true);
    const result = await listAssignmentItems(initialAssignment.id);
    if (result.ok) {
      setItems(result.value);
      setItemLoadError(false);
    } else {
      setItemLoadError(true);
    }
    setLoadingItems(false);
  }, [initialAssignment.id]);

  useEffect(() => {
    document.title = `${assignment.title} · Calcura Classroom`;
  }, [assignment.title]);

  const editable = assignment.status === 'draft';
  const editingItem = items.find((item) => item.id === editingItemId) ?? null;
  const editingIndex = editingItem
    ? items.findIndex((item) => item.id === editingItem.id)
    : -1;
  const parsedProblemCount = Number(problemCount);
  const editorHasValidCount =
    Number.isInteger(parsedProblemCount) &&
    parsedProblemCount >= 1 &&
    parsedProblemCount <= 20;
  const editorHasValidActivity = assignmentActivities.some(
    (activity) => activity.key === activityKey,
  );
  const editorHasChanges = editingItem
    ? activityKey !== editingItem.activity_key ||
      parsedProblemCount !== editingItem.problem_count ||
      difficultyProfile !== (editingItem.difficulty_profile ?? 'auto') ||
      variantPolicy !== (editingItem.variant_policy ?? 'individualized')
    : activityKey !== 'guided.power-rule.v2' ||
      parsedProblemCount !== 5 ||
      difficultyProfile !== 'beginner' ||
      variantPolicy !== 'individualized';
  const detailsChanged =
    title !== assignment.title || dueAt !== toDateTimeLocal(assignment.due_at);
  const unsaved = detailsChanged || editorHasChanges || problemBusy;
  const publishDisabled =
    pending || unsaved || blocksUnavailable || !items.length;

  useAssignmentChanges(unsaved);

  const focusBlockEditor = () => {
    blockHeadingRef.current?.focus({ preventScroll: true });
    blockHeadingRef.current?.scrollIntoView?.({ block: 'start' });
  };
  useEffect(() => {
    if (editingItemId) focusBlockEditor();
  }, [editingItemId]);
  useEffect(() => {
    if (error) feedbackRef.current?.focus();
  }, [error]);

  const resetEditor = () => {
    setResetSlotsConfirmationItemId(null);
    setEditingItemId(null);
    setActivityKey('guided.power-rule.v2');
    setPracticeMode('guided');
    setProblemCount('5');
    setDifficultyProfile('beginner');
    setVariantPolicy('individualized');
    setGenerationOptionsOpen(false);
  };

  const editBlock = (item: AssignmentItemSummary) => {
    if (editorHasChanges || !isAssignmentActivityKey(item.activity_key)) return;
    if (item.id === editingItemId) focusBlockEditor();
    setEditingItemId(item.id);
    setActivityKey(item.activity_key);
    setPracticeMode(item.practice_mode === 'freeplay' ? 'freeplay' : 'guided');
    setProblemCount(String(item.problem_count));
    setDifficultyProfile(
      item.difficulty_profile === 'beginner' ||
        item.difficulty_profile === 'intermediate' ||
        item.difficulty_profile === 'advanced'
        ? item.difficulty_profile
        : 'auto',
    );
    setVariantPolicy(
      item.variant_policy === 'same_for_all'
        ? 'same_for_all'
        : 'individualized',
    );
    setGenerationOptionsOpen(
      (item.difficulty_profile !== null &&
        item.difficulty_profile !== 'auto') ||
        item.variant_policy === 'same_for_all',
    );
  };

  const customizeProblems = async (item: AssignmentItemSummary) => {
    if (!editable || !canCustomizeProblems || pending || blocksUnavailable)
      return;
    setPreviewOnly(false);
    if (problemEditorItemId === item.id) {
      setProblemEditorItemId(null);
      return;
    }
    setPending(true);
    setError('');
    const prepared = await prepareAssignmentProblemSlots(assignment.id);
    if (!prepared.ok) {
      setSlotSnapshot(null);
      setPending(false);
      setError(prepared.error.message);
      return;
    }
    const refreshedItems = await listAssignmentItems(assignment.id);
    setPending(false);
    if (!refreshedItems.ok) {
      setSlotSnapshot(null);
      setError(refreshedItems.error.message);
      return;
    }
    const grouped = groupAssignmentProblemSlots(
      prepared.value,
      refreshedItems.value,
    );
    if (!grouped || !grouped.has(item.id)) {
      setSlotSnapshot(null);
      setError('The assignment problem list could not be loaded. Retry.');
      return;
    }
    setItems(refreshedItems.value);
    setProblemSlotsByItem(grouped);
    setSlotSnapshot({
      items: refreshedItems.value,
      status: assignment.status,
      failed: false,
    });
    setProblemEditorItemId(item.id);
  };

  const saveMetadata = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const normalizedTitle = title.trim();
    if (!normalizedTitle || normalizedTitle.length > 160) {
      setError('Enter an assignment title between 1 and 160 characters.');
      return;
    }
    const normalizedDueAt = localDateTimeToIso(dueAt);
    if (normalizedDueAt === undefined) {
      setError('Enter a valid due date and time.');
      return;
    }
    setPending(true);
    setError('');
    setSavingDetails(true);
    const result = await updateAssignmentMetadata(assignment.id, {
      title: normalizedTitle,
      dueAt: normalizedDueAt,
    });
    setSavingDetails(false);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setAssignment(result.value);
    setTitle(result.value.title);
    setDueAt(toDateTimeLocal(result.value.due_at));
  };

  const addBlock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editable || pending || blocksUnavailable || problemBusy) return;
    const count = Number(problemCount);
    if (!Number.isInteger(count) || count < 1 || count > 20) {
      setError('Choose between 1 and 20 problems for each block.');
      return;
    }
    setPending(true);
    setError('');
    const result = await addAssignmentItem({
      assignmentId: assignment.id,
      activityKey,
      problemCount: count,
      difficultyProfile,
      variantPolicy,
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setItems((current) =>
      [...current, result.value].sort((a, b) => a.position - b.position),
    );
    resetEditor();
  };

  const saveBlock = async (
    item: AssignmentItemSummary,
    key: AssignmentActivityKey,
    count: number,
    confirmCustomizationReset = false,
  ) => {
    if (!editable || pending || blocksUnavailable || problemBusy) return;
    const generationChanged =
      key !== item.activity_key ||
      count !== item.problem_count ||
      difficultyProfile !== (item.difficulty_profile ?? 'auto') ||
      variantPolicy !== (item.variant_policy ?? 'individualized');
    const hasProblemCustomization =
      (problemSlotsByItem.get(item.id)?.length ?? 0) > 0;
    if (
      generationChanged &&
      hasProblemCustomization &&
      !confirmCustomizationReset
    ) {
      setResetSlotsConfirmationItemId(item.id);
      return;
    }
    setPending(true);
    setError('');
    const result = await updateAssignmentItem(item.id, {
      activityKey: key,
      problemCount: count,
      difficultyProfile,
      variantPolicy,
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setItems((current) =>
      current.map((existing) =>
        existing.id === item.id ? result.value : existing,
      ),
    );
    if (generationChanged) {
      setProblemSlotsByItem((current) => {
        const next = new Map(current);
        next.delete(item.id);
        return next;
      });
      if (problemEditorItemId === item.id) setProblemEditorItemId(null);
    }
    setResetSlotsConfirmationItemId(null);
    resetEditor();
  };

  const moveBlock = async (index: number, direction: -1 | 1) => {
    if (!editable || pending || blocksUnavailable || problemBusy) return;
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const reordered = [...items];
    const currentItem = reordered[index];
    const targetItem = reordered[target];
    if (!currentItem || !targetItem) return;
    reordered[index] = targetItem;
    reordered[target] = currentItem;
    setPending(true);
    setError('');
    const result = await reorderAssignmentItems(
      assignment.id,
      reordered.map((item) => item.id),
    );
    if (!result.ok) {
      setPending(false);
      setError(result.error.message);
      return;
    }
    setItems(reordered.map((item, position) => ({ ...item, position })));
    setPending(false);
  };

  const removeBlock = async (item: AssignmentItemSummary) => {
    if (!editable || pending || blocksUnavailable || problemBusy) return;
    setPending(true);
    setError('');
    const result = await removeAssignmentItem(item.id);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setItems((current) =>
      current.filter((candidate) => candidate.id !== item.id),
    );
    setProblemSlotsByItem((current) => {
      const next = new Map(current);
      next.delete(item.id);
      return next;
    });
    if (problemEditorItemId === item.id) setProblemEditorItemId(null);
    if (editingItemId === item.id) resetEditor();
  };

  const runConfirmation = async () => {
    if (
      !confirmAction ||
      pending ||
      unsaved ||
      (confirmAction === 'publish' && publishDisabled)
    )
      return;
    const action = confirmAction;
    setPending(true);
    if (action === 'delete') setLifecyclePending('delete');
    setError('');
    let message: string | null = null;
    if (action === 'publish') {
      const result = await publishAssignment(assignment.id);
      if (result.ok) {
        setProblemEditorItemId(null);
        setAssignment(result.value);
      } else message = result.error.message;
    } else if (action === 'archive') {
      const result = await archiveAssignment(assignment.id);
      if (result.ok) setAssignment(result.value);
      else message = result.error.message;
    } else {
      const result = await deleteAssignment(assignment.id);
      if (result.ok) {
        setPending(false);
        setLifecyclePending(null);
        setConfirmAction(null);
        navigate(`/app/classes/${classItem.id}`, { replace: true });
        return;
      } else {
        message = result.error.message;
        if (result.error.code === 'assignment_has_results') {
          setDeleteProtected(true);
        }
      }
    }
    setPending(false);
    setLifecyclePending(null);
    setConfirmAction(null);
    if (message) setError(message);
  };

  const reactivate = async () => {
    if (pending || unsaved) return;
    setPending(true);
    setError('');
    const result = await reactivateAssignment(assignment.id);
    setPending(false);
    if (!result.ok) setError(result.error.message);
    else setAssignment(result.value);
  };

  const duplicateCurrent = async () => {
    if (pending || unsaved) return;
    setPending(true);
    setLifecyclePending('duplicate');
    setError('');
    const result = await duplicateAssignment(assignment.id);
    setPending(false);
    setLifecyclePending(null);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    navigate(`/app/classes/${classItem.id}/assignments/${result.value}`);
  };

  const requestDelete = async () => {
    if (pending || unsaved) return;
    setPending(true);
    setLifecyclePending('checking-delete');
    setError('');
    setDeleteProtected(false);
    const result = await getAssignmentDeleteStatus(assignment.id);
    setPending(false);
    setLifecyclePending(null);
    if (!result.ok) {
      setError(result.error.message);
    } else if (result.value) {
      setDeleteProtected(true);
    } else {
      setConfirmAction('delete');
    }
  };

  const totalProblemCount = items.reduce(
    (total, item) => total + item.problem_count,
    0,
  );

  return (
    <section
      className="workspace-content assignment-page"
      aria-labelledby="assignment-page-title"
    >
      <Link className="back-link" to={`/app/classes/${classItem.id}`}>
        ← {classItem.name}
      </Link>
      <div className="assignment-page-heading">
        <p className="eyebrow">
          Assignment ·{' '}
          <span
            key={assignment.status}
            className={`assignment-status assignment-status-${assignment.status}`}
          >
            {assignment.status}
          </span>
        </p>
        <h1 id="assignment-page-title">{assignment.title}</h1>
      </div>

      {error && (
        <p
          className="form-error assignment-feedback"
          role="alert"
          tabIndex={-1}
          ref={feedbackRef}
        >
          {error}
        </p>
      )}

      {canCustomizeProblems && items.length > 0 && (
        <SaveAssignmentTemplate
          assignmentId={assignment.id}
          title={assignment.title}
          disabled={pending || unsaved || blocksUnavailable}
        />
      )}
      <form
        className="assignment-form assignment-metadata-form"
        onChange={() => setConfirmAction(null)}
        onSubmit={(event) => void saveMetadata(event)}
      >
        <div className="assignment-form-heading">
          <h2>Details</h2>
          <span className="muted-copy">
            {assignment.published_at
              ? `Published ${formatDueAt(assignment.published_at)}`
              : 'Draft'}
          </span>
        </div>
        <label htmlFor="edit-assignment-title">Title</label>
        <input
          id="edit-assignment-title"
          ref={titleRef}
          value={title}
          maxLength={160}
          onChange={(event) => setTitle(event.target.value)}
          disabled={pending}
          required
        />
        <label htmlFor="edit-assignment-due">
          Due date and time <span className="optional-label">Optional</span>
        </label>
        <input
          id="edit-assignment-due"
          type="datetime-local"
          value={dueAt}
          onChange={(event) => setDueAt(event.target.value)}
          disabled={pending}
        />
        <p className="field-hint">Due date: {formatDueAt(assignment.due_at)}</p>
        {assignment.status !== 'draft' && (
          <p className="field-hint">
            Only the title and due date can be changed after publication.
            Duplicate this assignment to change its practice blocks.
          </p>
        )}
        <div className="form-actions">
          <button
            className="button button-secondary"
            type="submit"
            disabled={pending || !title.trim() || !detailsChanged}
          >
            {savingDetails ? 'Saving…' : 'Save details'}
          </button>
          {detailsChanged && (
            <button
              className="inline-link"
              type="button"
              disabled={pending}
              onClick={() => {
                setTitle(assignment.title);
                setDueAt(toDateTimeLocal(assignment.due_at));
                titleRef.current?.focus();
              }}
            >
              Discard detail changes
            </button>
          )}
        </div>
      </form>

      <section
        className="assignment-content-section"
        aria-labelledby="practice-content-title"
      >
        <div className="assignment-form-heading">
          <div>
            <h2 id="practice-content-title">Practice blocks</h2>
            <p className="muted-copy">
              Guided and independent practice, generated by Calcura.
            </p>
            <p className="muted-copy" role="status" aria-live="polite">
              {items.length} {items.length === 1 ? 'block' : 'blocks'} ·{' '}
              {totalProblemCount}{' '}
              {totalProblemCount === 1 ? 'problem' : 'problems'} total
              {loadingSlots && <span> · Loading problem settings…</span>}
            </p>
          </div>
          {!editable && (
            <span className="content-locked-label">Content locked</span>
          )}
        </div>
        {editable && !itemLoadError && (
          <form
            className="add-block-form"
            onChange={() => {
              setConfirmAction(null);
              setResetSlotsConfirmationItemId(null);
            }}
            onSubmit={(event) => {
              if (editingItem) {
                event.preventDefault();
                void saveBlock(editingItem, activityKey, parsedProblemCount);
              } else {
                void addBlock(event);
              }
            }}
          >
            <h3 tabIndex={-1} ref={blockHeadingRef}>
              {editingItem
                ? `Edit practice block ${editingIndex + 1}`
                : 'New practice block'}
            </h3>
            <p
              className="muted-copy practice-block-editor-status"
              aria-live="polite"
            >
              {editingItem
                ? editorHasChanges
                  ? 'Unsaved changes'
                  : 'Editing an existing assignment block.'
                : 'New block · not yet part of the assignment.'}
            </p>
            <div className="practice-block-fields">
              <label htmlFor="block-editor-mode">
                Practice mode
                <select
                  id="block-editor-mode"
                  value={practiceMode}
                  disabled={pending || problemBusy}
                  onChange={(event) => {
                    const mode = event.target.value as 'guided' | 'freeplay';
                    setPracticeMode(mode);
                    const first = assignmentActivities.find(
                      (a) => a.contractVersion === 2 && a.practiceMode === mode,
                    )!;
                    setActivityKey(first.key);
                    setDifficultyProfile(first.difficultyProfiles[0]!);
                  }}
                >
                  <option value="guided">Guided</option>
                  <option value="freeplay">Free Play</option>
                </select>
              </label>
              <label htmlFor="block-editor-activity">
                Practice activity
                <select
                  id="block-editor-activity"
                  value={activityKey}
                  onChange={(event) => {
                    const nextKey = event.target.value as AssignmentActivityKey;
                    const activity = assignmentActivities.find(
                      (a) => a.key === nextKey,
                    );
                    if (!activity) return;
                    setActivityKey(nextKey);
                    if (
                      activity.contractVersion !==
                        assignmentActivities.find((a) => a.key === activityKey)
                          ?.contractVersion ||
                      !isSupportedAssignmentDifficulty(
                        nextKey,
                        difficultyProfile,
                      )
                    ) {
                      setDifficultyProfile(
                        assignmentActivities.find((a) => a.key === nextKey)!
                          .difficultyProfiles[0]!,
                      );
                    }
                  }}
                  disabled={pending || problemBusy}
                >
                  {assignmentActivities
                    .filter(
                      (activity) =>
                        activity.key === activityKey ||
                        (activity.contractVersion === 2 &&
                          activity.practiceMode === practiceMode),
                    )
                    .map((activity) => (
                      <option key={activity.key} value={activity.key}>
                        {activity.label}
                      </option>
                    ))}
                  {practiceMode === 'guided' && (
                    <optgroup label="Legacy Guided activities">
                      {assignmentActivities
                        .filter(
                          (a) =>
                            a.contractVersion === 1 && a.key !== activityKey,
                        )
                        .map((a) => (
                          <option key={a.key} value={a.key}>
                            {a.label} (legacy)
                          </option>
                        ))}
                    </optgroup>
                  )}
                </select>
              </label>
              <label htmlFor="block-editor-count">
                Problems
                <input
                  id="block-editor-count"
                  type="number"
                  min={1}
                  max={20}
                  step={1}
                  value={problemCount}
                  onChange={(event) => setProblemCount(event.target.value)}
                  disabled={pending || problemBusy}
                />
              </label>
            </div>
            <details
              className="assignment-generation-options"
              open={generationOptionsOpen}
            >
              <summary
                onClick={(event) => {
                  event.preventDefault();
                  setGenerationOptionsOpen((current) => !current);
                }}
              >
                Generation options
              </summary>
              <div className="assignment-generation-fields">
                <label htmlFor="block-editor-difficulty">
                  Difficulty
                  <select
                    id="block-editor-difficulty"
                    value={difficultyProfile}
                    onChange={(event) =>
                      setDifficultyProfile(
                        event.target.value as AssignmentDifficultyProfile,
                      )
                    }
                    disabled={pending || problemBusy}
                  >
                    {assignmentActivities
                      .find((activity) => activity.key === activityKey)
                      ?.difficultyProfiles.map((profile) => (
                        <option key={profile} value={profile}>
                          {assignmentDifficultyLabels[profile]}
                        </option>
                      ))}
                  </select>
                </label>
                <label htmlFor="block-editor-variants">
                  Variants
                  <select
                    id="block-editor-variants"
                    value={variantPolicy}
                    onChange={(event) =>
                      setVariantPolicy(
                        event.target.value as AssignmentVariantPolicy,
                      )
                    }
                    disabled={pending || problemBusy}
                  >
                    <option value="individualized">Individualized</option>
                    <option value="same_for_all">Same for everyone</option>
                  </select>
                </label>
              </div>
              <p className="field-hint">
                Calcura generates one reproducible{' '}
                {practiceMode === 'freeplay' ? 'Free Play' : 'Guided'} problem
                for each assigned position.
              </p>
            </details>
            <div className="practice-block-actions">
              <button
                className="button button-primary"
                type="submit"
                disabled={
                  pending ||
                  problemBusy ||
                  blocksUnavailable ||
                  !editorHasValidActivity ||
                  !editorHasValidCount ||
                  (editingItem !== null && !editorHasChanges)
                }
              >
                {editingItem ? 'Save changes' : 'Add block to assignment'}
              </button>
              {editingItem || editorHasChanges ? (
                <button
                  className="inline-link"
                  type="button"
                  disabled={pending || problemBusy}
                  onClick={resetEditor}
                >
                  {editingItem ? 'Cancel edit' : 'Discard new block'}
                </button>
              ) : null}
            </div>
            {editingItem && resetSlotsConfirmationItemId === editingItem.id ? (
              <div className="assignment-slot-reset-confirmation" role="alert">
                <p>
                  Changing this block resets its individual problem
                  customizations.
                </p>
                <div className="practice-block-actions">
                  <button
                    className="button button-quiet"
                    type="button"
                    disabled={
                      pending ||
                      problemBusy ||
                      blocksUnavailable ||
                      !editorHasValidCount ||
                      !editorHasChanges
                    }
                    onClick={() =>
                      void saveBlock(
                        editingItem,
                        activityKey,
                        parsedProblemCount,
                        true,
                      )
                    }
                  >
                    Continue and reset problems
                  </button>
                  <button
                    className="inline-link"
                    type="button"
                    disabled={pending || problemBusy}
                    onClick={() => setResetSlotsConfirmationItemId(null)}
                  >
                    Keep customizations
                  </button>
                </div>
              </div>
            ) : null}
          </form>
        )}
        {problemSlotLoadError ? (
          <div className="inline-state" role="alert">
            <p className="form-error">
              {canCustomizeProblems
                ? 'Individual problem settings could not be loaded.'
                : 'Problem preview settings could not be loaded.'}{' '}
              Try again or reload this assignment.
            </p>
            <button
              className="text-button"
              type="button"
              onClick={() => setSlotSnapshot(null)}
            >
              Retry
            </button>
          </div>
        ) : null}
        {loadingItems ? (
          <p className="list-status" role="status">
            Loading practice blocks…
          </p>
        ) : itemLoadError ? (
          <div className="inline-state">
            <p>Practice blocks are unavailable.</p>
            <button
              className="text-button"
              type="button"
              onClick={() => {
                setLoadingItems(true);
                setItemLoadError(false);
                void loadItems();
              }}
            >
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <p className="section-empty">No practice blocks yet.</p>
        ) : (
          <ol className="practice-block-list">
            {items.map((item, index) => (
              <PracticeBlock
                key={item.id}
                item={item}
                index={index}
                total={items.length}
                editable={editable}
                pending={
                  pending ||
                  blocksUnavailable ||
                  editorHasChanges ||
                  problemBusy
                }
                editing={item.id === editingItemId}
                onEdit={editBlock}
                onMove={(current, direction) =>
                  void moveBlock(current, direction)
                }
                onRemove={(target) => void removeBlock(target)}
                canCustomize={editable && canCustomizeProblems}
                customized={(problemSlotsByItem.get(item.id)?.length ?? 0) > 0}
                onCustomize={(target) => void customizeProblems(target)}
                onPreview={(target) => {
                  if (
                    target.id === problemEditorItemId &&
                    openPreviewRef.current
                  ) {
                    openPreviewRef.current.click();
                    return;
                  }
                  setPreviewOnly(true);
                  setProblemEditorItemId(target.id);
                }}
                customization={
                  problemEditorItemId === item.id && !blocksUnavailable ? (
                    <AssignmentProblemSlotEditor
                      key={`${item.id}:${previewOnly ? 'preview' : 'edit'}`}
                      onPreviewClose={() => {
                        if (previewOnly) setProblemEditorItemId(null);
                      }}
                      item={item}
                      allowAnswerKey={canCustomizeProblems}
                      openButtonRef={openPreviewRef}
                      disabled={pending || editorHasChanges}
                      onBusyChange={updateProblemBusy}
                      onItemConfigured={() => {
                        // The save returned the configured slot. Keep the active question and focus.
                        const updatedItems = items.map((row) =>
                          row.id === item.id
                            ? {
                                ...row,
                                generation_revision: 'm2.2',
                                required_client_contract: 3,
                              }
                            : row,
                        );
                        setItems(updatedItems);
                        setSlotSnapshot({
                          items: updatedItems,
                          status: assignment.status,
                          failed: false,
                        });
                      }}
                      previewOnly={
                        previewOnly || !editable || !canCustomizeProblems
                      }
                      slots={
                        problemSlotsByItem.get(item.id) ?? EMPTY_PROBLEM_SLOTS
                      }
                      onSlotsChange={(updated) =>
                        setProblemSlotsByItem((current) => {
                          const next = new Map(current);
                          next.set(item.id, updated);
                          return next;
                        })
                      }
                    />
                  ) : null
                }
              />
            ))}
          </ol>
        )}
      </section>

      {assignment.status !== 'draft' ? (
        <AssignmentAnalyticsSection
          assignmentId={assignment.id}
          canViewSubmittedWork={canViewSubmittedWork}
        />
      ) : null}

      <section
        className="assignment-lifecycle-section"
        aria-labelledby="assignment-lifecycle-title"
      >
        <h2 id="assignment-lifecycle-title">Assignment status</h2>
        {unsaved && (
          <p aria-live="polite" id="assignment-unsaved">
            {detailsChanged
              ? 'Save or discard your assignment details first.'
              : problemBusy
                ? 'Finish editing individual problems first.'
                : editingItem
                  ? 'Save or cancel your block changes first.'
                  : 'Add the new block or discard it first.'}{' '}
            <button
              className="inline-link"
              type="button"
              onClick={() =>
                detailsChanged
                  ? titleRef.current?.focus()
                  : problemBusy
                    ? openPreviewRef.current?.focus()
                    : focusBlockEditor()
              }
            >
              {detailsChanged
                ? 'Review details'
                : problemBusy
                  ? 'Review problem'
                  : 'Review block'}
            </button>
          </p>
        )}
        {assignment.status === 'draft' ? (
          <div className="lifecycle-actions">
            <p className="muted-copy">
              Publishing freezes the practice blocks. Students enrolled in this
              class can open published assignments in Calcura.
            </p>
            <button
              className="button button-primary"
              type="button"
              disabled={publishDisabled}
              aria-describedby={unsaved ? 'assignment-unsaved' : undefined}
              onClick={() => setConfirmAction('publish')}
            >
              Publish assignment
            </button>
            <button
              className="button button-quiet"
              type="button"
              disabled={pending || unsaved}
              onClick={() => void duplicateCurrent()}
            >
              {lifecyclePending === 'duplicate'
                ? 'Duplicating…'
                : 'Duplicate assignment'}
            </button>
            <button
              className="button button-quiet danger-text-button"
              type="button"
              disabled={pending || unsaved}
              onClick={() => void requestDelete()}
            >
              {lifecyclePending === 'checking-delete'
                ? 'Checking…'
                : 'Delete assignment'}
            </button>
          </div>
        ) : assignment.status === 'published' ? (
          <div className="lifecycle-actions">
            <p className="muted-copy">
              This assignment is published. Its practice blocks cannot be
              changed.
            </p>
            <button
              className="button button-quiet"
              type="button"
              disabled={pending || unsaved}
              onClick={() => setConfirmAction('archive')}
            >
              Archive assignment
            </button>
            <button
              className="button button-quiet"
              type="button"
              disabled={pending || unsaved}
              onClick={() => void duplicateCurrent()}
            >
              {lifecyclePending === 'duplicate'
                ? 'Duplicating…'
                : 'Duplicate assignment'}
            </button>
            <button
              className="button button-quiet danger-text-button"
              type="button"
              disabled={pending || unsaved}
              onClick={() => void requestDelete()}
            >
              {lifecyclePending === 'checking-delete'
                ? 'Checking…'
                : 'Delete assignment'}
            </button>
          </div>
        ) : (
          <div className="lifecycle-actions">
            <p className="muted-copy">
              This assignment is archived. Its practice content is preserved.
            </p>
            <button
              className="button button-primary"
              type="button"
              disabled={pending || unsaved}
              onClick={() => void reactivate()}
            >
              Reactivate assignment
            </button>
            <button
              className="button button-quiet"
              type="button"
              disabled={pending || unsaved}
              onClick={() => void duplicateCurrent()}
            >
              {lifecyclePending === 'duplicate'
                ? 'Duplicating…'
                : 'Duplicate assignment'}
            </button>
            <button
              className="button button-quiet danger-text-button"
              type="button"
              disabled={pending || unsaved}
              onClick={() => void requestDelete()}
            >
              {lifecyclePending === 'checking-delete'
                ? 'Checking…'
                : 'Delete assignment'}
            </button>
          </div>
        )}
        {deleteProtected && (
          <p className="muted-copy" role="status">
            This assignment has student results and cannot be deleted. Duplicate
            it to make changes.
          </p>
        )}
        {confirmAction && !unsaved && (
          <div
            className="archive-confirmation assignment-confirmation"
            role="group"
            aria-labelledby="assignment-confirm-title"
          >
            <h3 id="assignment-confirm-title">
              {confirmAction === 'publish'
                ? 'Publish this assignment?'
                : confirmAction === 'archive'
                  ? 'Archive this assignment?'
                  : 'Delete assignment?'}
            </h3>
            <p>
              {confirmAction === 'publish'
                ? 'Publishing permanently locks the practice blocks. You can still edit the title and due date.'
                : confirmAction === 'archive'
                  ? 'This preserves the assignment and its locked practice content.'
                  : `“${assignment.title}” will be permanently deleted.`}
            </p>
            <div className="form-actions">
              <button
                className={
                  confirmAction === 'delete'
                    ? 'button button-danger'
                    : 'button button-primary'
                }
                type="button"
                disabled={
                  pending || (confirmAction === 'publish' && publishDisabled)
                }
                onClick={() => void runConfirmation()}
              >
                {lifecyclePending === 'delete'
                  ? 'Deleting…'
                  : pending
                    ? 'Working…'
                    : confirmAction === 'publish'
                      ? 'Publish assignment'
                      : confirmAction === 'archive'
                        ? 'Archive assignment'
                        : 'Delete assignment'}
              </button>
              <button
                className="button button-quiet"
                type="button"
                disabled={pending}
                onClick={() => setConfirmAction(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>
    </section>
  );
}

export function AssignmentBuilderPage() {
  const { classId = '', assignmentId = '' } = useParams();
  const { workspace } = useWorkspace();
  const authContext = useContext(AuthSessionContext);
  const routeKey = `${authContext?.session?.user.id ?? ''}:${workspace?.id ?? ''}:${classId}:${assignmentId}`;
  return (
    <AssignmentBuilderLoader
      key={routeKey}
      classId={classId}
      assignmentId={assignmentId}
    />
  );
}

function AssignmentBuilderLoader({
  classId,
  assignmentId,
}: {
  classId: string;
  assignmentId: string;
}) {
  const { workspace } = useWorkspace();
  const [classItem, setClassItem] = useState<ClassSummary | null>(null);
  const [assignment, setAssignment] = useState<AssignmentSummary | null>(null);
  const [initialItems, setInitialItems] = useState<AssignmentItemSummary[]>([]);
  const [initialItemsError, setInitialItemsError] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!workspace) return undefined;
    let active = true;
    void Promise.all([
      getClassById(classId),
      getAssignmentById(assignmentId),
    ]).then(async ([classResult, assignmentResult]) => {
      if (!active) return;
      if (
        !classResult.ok ||
        !assignmentResult.ok ||
        classResult.value.workspace_id !== workspace.id ||
        assignmentResult.value.class_id !== classId ||
        !isAssignmentStatus(assignmentResult.value.status)
      ) {
        setClassItem(null);
        setAssignment(null);
        setInitialItems([]);
        setInitialItemsError(false);
        setUnavailable(true);
      } else {
        const itemsResult = await listAssignmentItems(assignmentId);
        if (!active) return;
        setClassItem(classResult.value);
        setAssignment(assignmentResult.value);
        setInitialItems(itemsResult.ok ? itemsResult.value : []);
        setInitialItemsError(!itemsResult.ok);
        setUnavailable(false);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [assignmentId, classId, revision, workspace]);

  if (loading)
    return (
      <section className="workspace-content">
        <LoadingState label="Loading assignment…" />
      </section>
    );
  if (unavailable || !classItem || !assignment) {
    return (
      <section className="workspace-content unavailable-state">
        <h1>This assignment is unavailable.</h1>
        <Link className="back-link" to="/app/classes">
          Back to classes
        </Link>
        <button
          className="text-button"
          type="button"
          onClick={() => {
            setLoading(true);
            setUnavailable(false);
            setRevision((value) => value + 1);
          }}
        >
          Retry
        </button>
      </section>
    );
  }
  return (
    <AssignmentBuilder
      key={assignment.id}
      classItem={classItem}
      initialAssignment={assignment}
      initialItems={initialItems}
      initialItemsError={initialItemsError}
    />
  );
}
