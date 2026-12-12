import { AssignmentParameterEditor } from './AssignmentParameterEditor';
import { authorizeAnswerKey } from './assignmentAuthoringService';
import {
  assignmentParameterCatalog,
  type AssignmentConfiguration,
} from '../../contracts/assignmentParameters';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
} from 'react';
import { useReorderMotion } from '../../lib/ui/useReorderMotion';
import {
  resolveCalcuraPreviewTarget,
  isCompatibleCalcuraPreviewReady,
  isCompatibleAuthoringPreviewReady,
} from './calcuraPreviewTarget';
import type { AssignmentItemSummary } from './assignmentService';
import {
  regenerateAssignmentProblemSlot,
  regenerateUnlockedAssignmentProblemSlots,
  reorderAssignmentProblemSlots,
  setAssignmentProblemSlotLocked,
  type AssignmentProblemSlot,
} from './assignmentProblemSlotService';

interface PreviewIntent {
  version: 2 | 3;
  view?: 'student' | 'answer-key';
  type: 'calcura-classroom-problem-preview-request';
  requestId: string;
  problemOrdinal: number;
  item: {
    id: string;
    position: number;
    activity_contract_version: number;
    activity_key: string;
    problem_count: number;
    generation_spec_version: number | null;
    practice_mode?: string | null;
    generation_revision?: string | null;
    required_client_contract?: number | null;
    difficulty_profile: string | null;
    variant_policy: string | null;
    generation_seed: string | null;
    problem_slots?: Array<{
      id: string;
      position: number;
      source_ordinal: number;
      regeneration_seed: string | null;
      locked: boolean;
      slot_spec_version: 1;
      configuration?: AssignmentConfiguration | null;
    }>;
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function previewRequestId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `preview-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function AssignmentProblemSlotEditor({
  item,
  slots,
  onSlotsChange,
  previewOnly = false,
  onPreviewClose,
  allowAnswerKey = false,
  onItemConfigured,
  onBusyChange,
  disabled = false,
  openButtonRef,
}: {
  item: AssignmentItemSummary;
  slots: AssignmentProblemSlot[];
  onSlotsChange: (slots: AssignmentProblemSlot[]) => void;
  previewOnly?: boolean;
  onPreviewClose?: () => void;
  allowAnswerKey?: boolean;
  onItemConfigured?: () => void;
  onBusyChange?: (busy: boolean) => void;
  disabled?: boolean;
  openButtonRef?: Ref<HTMLButtonElement>;
}) {
  const [editingParameters, setEditingParameters] = useState(false);

  const [parameterDraftDirty, setParameterDraftDirty] = useState(false);
  const parameterButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasEditingParameters = useRef(false);
  useEffect(() => {
    if (!editingParameters && wasEditingParameters.current)
      parameterButtonRef.current?.focus({ preventScroll: true });
    wasEditingParameters.current = editingParameters;
  }, [editingParameters]);
  const [previewConfigurationState, setPreviewConfigurationState] = useState<{
    slotId: string;
    configuration: AssignmentConfiguration;
  } | null>(null);
  const selectedSlotIdRef = useRef('');
  const handleParameterDraftChange = useCallback(
    (configuration: AssignmentConfiguration | null) => {
      const slotId = selectedSlotIdRef.current;
      setPreviewConfigurationState((current) => {
        if (!configuration || !slotId) return current === null ? current : null;
        if (
          current &&
          current.slotId === slotId &&
          JSON.stringify(current.configuration) ===
            JSON.stringify(configuration)
        ) {
          return current;
        }
        return { slotId, configuration };
      });
    },
    [],
  );
  const [view, setView] = useState<'student' | 'answer-key'>('student');
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [dialogOpen, setDialogOpen] = useState(previewOnly);
  const [previewNonce, setPreviewNonce] = useState(0);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialogOpen && dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
  }, [dialogOpen]);
  const activeRequestId = useRef('');
  const authorization = useRef(0);
  const [checkingKey, setCheckingKey] = useState(false);
  const [keyError, setKeyError] = useState('');
  useEffect(
    () => () => {
      authorization.current++;
    },
    [],
  );
  const cancelKey = () => {
    authorization.current++;
    setCheckingKey(false);
    setKeyError('');
  };
  const previewTarget = resolveCalcuraPreviewTarget({
    VITE_CALCURA_APP_URL: import.meta.env.VITE_CALCURA_APP_URL,
    VITE_CALCURA_APP_ORIGIN: import.meta.env.VITE_CALCURA_APP_ORIGIN,
  });
  const origin = previewTarget?.origin ?? null;
  const [selectedSlotId, setSelectedSlotId] = useState(slots[0]?.id ?? '');
  const [readyVersion, setReadyVersion] = useState<2 | 3 | null>(null);
  const [previewState, setPreviewState] = useState<
    'idle' | 'connecting' | 'rendering' | 'ready' | 'unavailable' | 'error'
  >(origin ? (previewOnly ? 'connecting' : 'idle') : 'unavailable');
  const [pendingAction, setPendingAction] = useState<{
    slotId: string;
    kind: 'regenerate' | 'lock' | 'move';
  } | null>(null);
  const [bulkPending, setBulkPending] = useState(false);
  const busy = editingParameters || pendingAction !== null || bulkPending;
  const changesBlocked = disabled || busy;
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [feedbackIsError, setFeedbackIsError] = useState(false);
  const sortedSlots = useMemo<AssignmentProblemSlot[]>(
    () =>
      [
        ...(slots.length
          ? slots
          : Array.from({ length: item.problem_count }, (_, i) => ({
              id: `${item.id.slice(0, 24)}${(i + 1).toString(16).padStart(12, '0')}`,
              assignment_item_id: item.id,
              position: i,
              source_ordinal: i + 1,
              regeneration_seed: null,
              locked: false,
              slot_spec_version: 1 as const,
              created_at: '',
              updated_at: '',
            }))),
      ].sort((left, right) => left.position - right.position),
    [slots, item.id, item.problem_count],
  );
  const listRef = useReorderMotion(
    sortedSlots.map((slot) => slot.id).join(','),
  );
  const effectiveSelectedSlotId = sortedSlots.some(
    (slot) => slot.id === selectedSlotId,
  )
    ? selectedSlotId
    : (sortedSlots[0]?.id ?? '');
  useEffect(() => {
    selectedSlotIdRef.current = effectiveSelectedSlotId;
  }, [effectiveSelectedSlotId]);
  const selectedIndex = sortedSlots.findIndex(
    (slot) => slot.id === effectiveSelectedSlotId,
  );
  const selectedSlot = selectedIndex >= 0 ? sortedSlots[selectedIndex] : null;
  const previewConfiguration =
    selectedSlot && previewConfigurationState?.slotId === selectedSlot.id
      ? previewConfigurationState.configuration
      : null;
  const protocolVersion: 2 | 3 =
    item.generation_revision === 'm2.2' ||
    previewConfiguration ||
    view === 'answer-key'
      ? 3
      : 2;
  const previewReady = readyVersion === protocolVersion;
  const previewUrl = previewTarget?.appUrl ?? null;
  const previewIntent = useMemo<PreviewIntent | null>(() => {
    if (!selectedSlot) return null;
    return {
      version: protocolVersion,
      ...(protocolVersion === 3 ? { view } : {}),
      type: 'calcura-classroom-problem-preview-request',
      requestId: previewRequestId(),
      problemOrdinal: selectedSlot.position + 1,
      item: {
        id: item.id,
        position: item.position,
        activity_contract_version: item.activity_contract_version,
        activity_key: item.activity_key,
        problem_count: item.problem_count,
        generation_spec_version: item.generation_spec_version,
        difficulty_profile: item.difficulty_profile,
        variant_policy: item.variant_policy,
        generation_seed: item.generation_seed,
        practice_mode: item.practice_mode,
        generation_revision: previewConfiguration
          ? 'm2.2'
          : item.generation_revision,
        required_client_contract: previewConfiguration
          ? 3
          : item.required_client_contract,
        problem_slots: slots.length
          ? sortedSlots.map((slot) => ({
              id: slot.id,
              position: slot.position,
              source_ordinal: slot.source_ordinal,
              regeneration_seed: slot.regeneration_seed,
              locked: slot.locked,
              slot_spec_version: 1,
              ...(slot.configuration
                ? { configuration: slot.configuration }
                : {}),
              ...(previewConfiguration && slot.id === selectedSlot.id
                ? { configuration: previewConfiguration }
                : {}),
            }))
          : undefined,
      },
    };
  }, [
    item,
    selectedSlot,
    sortedSlots,
    slots.length,
    protocolVersion,
    view,
    previewConfiguration,
  ]);

  // Cover slow frame loads as well as lost handshake and render replies.
  useEffect(() => {
    if (
      !dialogOpen ||
      (previewState !== 'connecting' && previewState !== 'rendering')
    )
      return;
    const timeout = window.setTimeout(() => {
      activeRequestId.current = '';
      setReadyVersion(null);
      setPreviewState('unavailable');
    }, 6000);
    return () => window.clearTimeout(timeout);
  }, [dialogOpen, previewState, previewNonce, previewIntent]);

  const retryPreview = () => {
    cancelKey();
    activeRequestId.current = '';
    setReadyVersion(null);
    setPreviewState('connecting');
    setPreviewNonce((n) => n + 1);
  };

  const requestPreviewContract = useCallback(() => {
    if (!origin) return;
    iframeRef.current?.contentWindow?.postMessage(
      {
        version: protocolVersion,
        type: 'calcura-classroom-problem-preview-hello',
      },
      origin,
    );
  }, [origin, protocolVersion]);

  useEffect(() => {
    const onMessage = (event: MessageEvent<unknown>) => {
      if (
        !dialogOpen ||
        !origin ||
        event.origin !== origin ||
        event.source !== iframeRef.current?.contentWindow ||
        !isRecord(event.data) ||
        typeof event.data.type !== 'string'
      ) {
        return;
      }
      // The frame's load event can precede the React host's message listener.
      // Its initial v1 greeting only asks us to negotiate again. It never
      // authorizes sending a question without matching the full identity.
      if (
        event.data.version === 1 &&
        previewState === 'connecting' &&
        event.data.type === 'calcura-classroom-problem-preview-ready' &&
        Object.keys(event.data).length === 2
      ) {
        requestPreviewContract();
        return;
      }
      if (event.data.version !== protocolVersion) return;
      if (
        protocolVersion === 3
          ? isCompatibleAuthoringPreviewReady(event.data)
          : isCompatibleCalcuraPreviewReady(event.data)
      ) {
        if (previewState !== 'connecting') return;
        setReadyVersion(protocolVersion);
        setPreviewState('rendering');
        return;
      }
      if (!activeRequestId.current) return;
      const replyType = event.data.type;
      const requestId = event.data.requestId;
      if (
        requestId === activeRequestId.current &&
        Object.keys(event.data).length === 3 &&
        replyType === 'calcura-classroom-problem-preview-rendered'
      ) {
        setPreviewState('ready');
      } else if (
        requestId === activeRequestId.current &&
        Object.keys(event.data).length === 3 &&
        replyType === 'calcura-classroom-problem-preview-error'
      ) {
        setPreviewState('error');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [
    dialogOpen,
    origin,
    protocolVersion,
    previewState,
    requestPreviewContract,
  ]);

  useEffect(() => {
    if (!dialogOpen || !previewReady || !previewIntent || !origin) return;
    activeRequestId.current = previewIntent.requestId;
    iframeRef.current?.contentWindow?.postMessage(previewIntent, origin);
  }, [dialogOpen, previewReady, previewIntent, origin]);

  const updateSlot = (updated: AssignmentProblemSlot) => {
    onSlotsChange(
      slots.map((slot) =>
        slot.id === updated.id ? { ...slot, ...updated } : slot,
      ),
    );
  };

  const regenerate = async (slot: AssignmentProblemSlot) => {
    if (changesBlocked || slot.locked || slot.configuration) return;
    setPendingAction({ slotId: slot.id, kind: 'regenerate' });
    setFeedback('');
    setFeedbackIsError(false);
    const result = await regenerateAssignmentProblemSlot(slot.id);
    setPendingAction(null);
    if (!result.ok) {
      setFeedbackIsError(true);
      setFeedback(result.error.message);
      return;
    }
    if (dialogOpen) setPreviewState('rendering');
    updateSlot(result.value);
    setFeedback(`Problem ${slot.position + 1} regenerated.`);
  };

  const toggleLock = async (slot: AssignmentProblemSlot) => {
    if (changesBlocked) return;
    setPendingAction({ slotId: slot.id, kind: 'lock' });
    setFeedback('');
    setFeedbackIsError(false);
    const result = await setAssignmentProblemSlotLocked(slot.id, !slot.locked);
    setPendingAction(null);
    if (!result.ok) {
      setFeedbackIsError(true);
      setFeedback(result.error.message);
      return;
    }
    updateSlot(result.value);
    setFeedback(
      `Problem ${slot.position + 1} ${slot.locked ? 'unlocked' : 'locked'}.`,
    );
  };

  const moveSlot = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= sortedSlots.length || changesBlocked) return;
    const reordered = [...sortedSlots];
    const currentSlot = reordered[index];
    const targetSlot = reordered[target];
    if (!currentSlot || !targetSlot) return;
    reordered[index] = targetSlot;
    reordered[target] = currentSlot;
    setPendingAction({
      slotId: sortedSlots[index]?.id ?? 'reorder',
      kind: 'move',
    });
    setFeedback('');
    setFeedbackIsError(false);
    const result = await reorderAssignmentProblemSlots(
      item.id,
      reordered.map((slot) => slot.id),
    );
    setPendingAction(null);
    if (!result.ok) {
      setFeedbackIsError(true);
      setFeedback(result.error.message);
      return;
    }
    if (dialogOpen) setPreviewState('rendering');
    const byId = new Map(slots.map((slot) => [slot.id, slot]));
    onSlotsChange(
      result.value.map((slot) => ({ ...byId.get(slot.id), ...slot })),
    );
    setFeedback('Problem order updated. Generated problems stay the same.');
  };

  const regenerateUnlocked = async () => {
    if (changesBlocked) return;
    setBulkPending(true);
    setConfirmBulk(false);
    setFeedback('');
    setFeedbackIsError(false);
    const result = await regenerateUnlockedAssignmentProblemSlots(item.id);
    setBulkPending(false);
    if (!result.ok) {
      setFeedbackIsError(true);
      setFeedback(result.error.message);
      return;
    }
    if (dialogOpen) setPreviewState('rendering');
    const seedsById = new Map(result.value.map((slot) => [slot.id, slot]));
    onSlotsChange(slots.map((slot) => seedsById.get(slot.id) ?? slot));
    setFeedback(
      `${result.value.length} unlocked problem${result.value.length === 1 ? '' : 's'} regenerated.`,
    );
  };

  const openPreviewDialog = (nextView: 'student' | 'answer-key') => {
    cancelKey();
    activeRequestId.current = '';
    setView(nextView);
    const nextProtocol =
      item.generation_revision === 'm2.2' ||
      previewConfiguration ||
      nextView === 'answer-key'
        ? 3
        : 2;
    if (!dialogOpen || nextProtocol !== protocolVersion) {
      setReadyVersion(null);
      setPreviewState(origin ? 'connecting' : 'unavailable');
      setDialogOpen(true);
    } else if (previewReady) {
      setPreviewState('rendering');
    }
  };

  const showWorkedAnswers = async () => {
    if (
      !allowAnswerKey ||
      checkingKey ||
      (editingParameters && !previewConfiguration)
    )
      return;
    const request = ++authorization.current;
    setKeyError('');
    setCheckingKey(true);
    const result = await authorizeAnswerKey(item.id);
    if (authorization.current !== request) return;
    setCheckingKey(false);
    if (!result.ok || !result.value) {
      setKeyError(
        result.ok ? 'Worked answers are unavailable.' : result.error.message,
      );
      return;
    }
    openPreviewDialog('answer-key');
  };

  const selectSlot = (nextSlotId: string, resetView = false) => {
    if (nextSlotId === effectiveSelectedSlotId) return;
    if (editingParameters && parameterDraftDirty) {
      setFeedbackIsError(true);
      setFeedback(
        'Save or cancel your edited mathematical parameters before switching problems.',
      );
      return;
    }
    activeRequestId.current = '';
    setFeedback('');
    setFeedbackIsError(false);
    cancelKey();
    setSelectedSlotId(nextSlotId);
    setEditingParameters(false);
    setPreviewConfigurationState(null);
    if (resetView) setView('student');
    if (dialogOpen) {
      setPreviewState(previewReady ? 'rendering' : 'connecting');
    }
  };

  return (
    <section
      className="problem-slot-editor"
      aria-labelledby={`slot-editor-${item.id}`}
    >
      <div className="problem-slot-editor-heading">
        <div>
          <h3 id={`slot-editor-${item.id}`}>Individual problems</h3>
          <p className="muted-copy">
            {previewOnly
              ? 'Work through the student question without recording progress.'
              : 'Select a problem to preview it. Locks protect problems from regeneration.'}
          </p>
        </div>
        {!previewOnly && (
          <button
            className="inline-link"
            type="button"
            onClick={() => setConfirmBulk(true)}
            disabled={
              changesBlocked ||
              !sortedSlots.some((slot) => !slot.locked && !slot.configuration)
            }
          >
            Regenerate unlocked
          </button>
        )}
      </div>

      {confirmBulk ? (
        <div
          className="problem-slot-confirm"
          role="group"
          aria-label="Confirm bulk regeneration"
        >
          <p>
            Regenerate every unlocked problem in this block? Locked problems and
            configured exact questions will stay unchanged.
          </p>
          <button
            className="button button-secondary"
            type="button"
            disabled={changesBlocked}
            onClick={() => void regenerateUnlocked()}
          >
            Confirm regeneration
          </button>
          <button
            className="inline-link"
            type="button"
            onClick={() => setConfirmBulk(false)}
          >
            Cancel
          </button>
        </div>
      ) : null}

      <div className="problem-slot-editor-layout">
        <ol
          ref={listRef}
          className="problem-slot-list"
          aria-label="Assignment problem slots"
        >
          {sortedSlots.map((slot, index) => (
            <li
              key={slot.id}
              className="problem-slot-row"
              data-slot-id={slot.id}
              data-selected={slot.id === effectiveSelectedSlotId}
            >
              <button
                className="problem-slot-select"
                type="button"
                aria-pressed={slot.id === effectiveSelectedSlotId}
                aria-label={`Problem ${index + 1}, ${slot.locked ? 'locked' : 'unlocked'}`}
                onClick={() => selectSlot(slot.id, true)}
              >
                <span>Problem {index + 1}</span>
                <span
                  className="problem-slot-lock-status"
                  data-locked={slot.locked}
                >
                  {previewOnly ? '' : slot.locked ? 'Locked' : 'Unlocked'}
                </span>
              </button>
              {!previewOnly && (
                <div className="problem-slot-actions">
                  <button
                    className="inline-link"
                    type="button"
                    disabled={
                      slot.locked || !!slot.configuration || changesBlocked
                    }
                    onClick={() => void regenerate(slot)}
                  >
                    {pendingAction?.slotId === slot.id &&
                    pendingAction.kind === 'regenerate'
                      ? 'Regenerating…'
                      : 'Regenerate'}
                  </button>
                  <button
                    className="inline-link"
                    type="button"
                    disabled={changesBlocked}
                    onClick={() => void toggleLock(slot)}
                  >
                    {pendingAction?.slotId === slot.id &&
                    pendingAction.kind === 'lock'
                      ? slot.locked
                        ? 'Unlocking…'
                        : 'Locking…'
                      : slot.locked
                        ? 'Unlock'
                        : 'Lock'}
                  </button>
                  <button
                    className="inline-link"
                    type="button"
                    disabled={index === 0 || changesBlocked}
                    onClick={() => void moveSlot(index, -1)}
                  >
                    Move up
                  </button>
                  <button
                    className="inline-link"
                    type="button"
                    disabled={
                      index === sortedSlots.length - 1 || changesBlocked
                    }
                    onClick={() => void moveSlot(index, 1)}
                  >
                    Move down
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>

        <section
          className="problem-slot-preview"
          aria-label="Generated problem preview"
        >
          <h4>Preview · Problem {selectedIndex + 1}</h4>
          {!previewOnly &&
            selectedSlot &&
            assignmentParameterCatalog.variants.some((v) =>
              v.bindings.some(
                (b) =>
                  b.activityKey === item.activity_key &&
                  b.profile === item.difficulty_profile,
              ),
            ) && (
              <button
                type="button"
                className="button button-secondary"
                disabled={selectedSlot.locked || changesBlocked}
                ref={parameterButtonRef}
                onClick={() => {
                  cancelKey();
                  setConfirmBulk(false);
                  setFeedback('');
                  setEditingParameters(true);
                }}
              >
                Edit mathematical parameters
              </button>
            )}
          {editingParameters && selectedSlot && (
            <AssignmentParameterEditor
              key={`${selectedSlot.id}:${selectedSlot.updated_at}`}
              item={item}
              slot={selectedSlot}
              onDirtyChange={setParameterDraftDirty}
              onDraftChange={handleParameterDraftChange}
              onSaved={(updated, reason) => {
                cancelKey();
                updateSlot(updated);
                if (updated.configuration) onItemConfigured?.();
                setEditingParameters(false);
                setPreviewConfigurationState(null);
                setView('student');
                setFeedbackIsError(false);
                setFeedback(
                  reason === 'replaced'
                    ? 'Saved parameters removed. Replaced with a generated question.'
                    : 'Question configuration saved.',
                );
              }}
              onPreview={(configuration) => {
                setPreviewConfigurationState({
                  slotId: selectedSlot.id,
                  configuration,
                });
                openPreviewDialog('student');
              }}
              onCancel={() => {
                cancelKey();
                setEditingParameters(false);
                setPreviewConfigurationState(null);
                setView('student');
              }}
            />
          )}
          {allowAnswerKey && (
            <button
              type="button"
              className="button button-secondary"
              disabled={
                checkingKey || (editingParameters && !previewConfiguration)
              }
              onClick={() => void showWorkedAnswers()}
            >
              View worked answers
            </button>
          )}
          <p className="muted-copy">
            {editingParameters
              ? 'Draft preview. Save the configuration to assign this question.'
              : item.generation_spec_version != null &&
                  (item.variant_policy === 'same_for_all' ||
                    !!selectedSlot?.configuration ||
                    !!previewConfiguration)
                ? 'Exact preview — students receive this problem.'
                : 'Representative preview — students receive individualized variants.'}
          </p>
          {!dialogOpen && keyError && (
            <p role="alert" className="form-error">
              {keyError}
            </p>
          )}
          {!previewUrl ? (
            <p role="alert">
              Set VITE_CALCURA_APP_URL to enable Calcura preview.
            </p>
          ) : (
            <>
              <button
                className="button button-secondary"
                type="button"
                disabled={
                  checkingKey || (editingParameters && !previewConfiguration)
                }
                ref={openButtonRef}
                onClick={() => openPreviewDialog('student')}
              >
                Open student view
              </button>
              <dialog
                ref={dialogRef}
                className="problem-preview-dialog"
                data-preview-view={view}
                aria-label={
                  view === 'answer-key'
                    ? 'Worked answers preview'
                    : 'Student question preview'
                }
                onClose={() => {
                  activeRequestId.current = '';
                  cancelKey();
                  setDialogOpen(false);
                  setReadyVersion(null);
                  setPreviewState(origin ? 'idle' : 'unavailable');
                  if (previewOnly) onPreviewClose?.();
                }}
              >
                <header className="problem-preview-dialog-heading">
                  <div className="problem-preview-dialog-title">
                    <strong>
                      {view === 'answer-key'
                        ? 'Worked answers'
                        : 'Student view'}{' '}
                      · {selectedIndex + 1}/{sortedSlots.length}
                    </strong>
                    <small>
                      {editingParameters
                        ? 'Draft question'
                        : item.generation_spec_version != null &&
                            (item.variant_policy === 'same_for_all' ||
                              !!selectedSlot?.configuration ||
                              !!previewConfiguration)
                          ? 'Exact question'
                          : 'Representative variant'}
                    </small>
                  </div>
                  <div className="problem-preview-dialog-controls">
                    {allowAnswerKey && (
                      <button
                        type="button"
                        className="inline-link"
                        aria-label={
                          view === 'student'
                            ? 'Show worked answers'
                            : 'Show student view'
                        }
                        disabled={
                          checkingKey ||
                          (editingParameters && !previewConfiguration)
                        }
                        onClick={() => {
                          if (view === 'student') void showWorkedAnswers();
                          else openPreviewDialog('student');
                        }}
                      >
                        {view === 'student'
                          ? 'Show worked answers'
                          : 'Show student view'}
                      </button>
                    )}
                    <div className="problem-preview-navigation">
                      <button
                        className="inline-link"
                        type="button"
                        aria-label="Previous preview question"
                        title={
                          editingParameters && parameterDraftDirty
                            ? 'Save or cancel parameter edits before switching problems'
                            : undefined
                        }
                        disabled={
                          selectedIndex <= 0 ||
                          (editingParameters && parameterDraftDirty)
                        }
                        onClick={() =>
                          selectSlot(sortedSlots[selectedIndex - 1]!.id)
                        }
                      >
                        ←
                      </button>
                      <button
                        className="inline-link"
                        type="button"
                        aria-label="Next preview question"
                        title={
                          editingParameters && parameterDraftDirty
                            ? 'Save or cancel parameter edits before switching problems'
                            : undefined
                        }
                        disabled={
                          selectedIndex >= sortedSlots.length - 1 ||
                          (editingParameters && parameterDraftDirty)
                        }
                        onClick={() =>
                          selectSlot(sortedSlots[selectedIndex + 1]!.id)
                        }
                      >
                        →
                      </button>
                    </div>
                    <button
                      className="inline-link"
                      type="button"
                      aria-label={
                        view === 'answer-key'
                          ? 'Close worked answers'
                          : 'Close student view'
                      }
                      onClick={() => dialogRef.current?.close()}
                    >
                      Close
                    </button>
                  </div>
                </header>
                {keyError && (
                  <div className="problem-preview-status is-error" role="alert">
                    {keyError}
                  </div>
                )}
                {dialogOpen &&
                  (previewState === 'connecting' ||
                  previewState === 'rendering' ? (
                    <div className="problem-preview-status" role="status">
                      <span>Connecting to Calcura preview…</span>
                    </div>
                  ) : previewState === 'unavailable' ? (
                    <div
                      className="problem-preview-status is-error"
                      role="alert"
                    >
                      <span>
                        Calcura preview is unavailable. Problem controls remain
                        available.
                      </span>
                      <button
                        type="button"
                        className="inline-link"
                        onClick={retryPreview}
                      >
                        Retry preview
                      </button>
                    </div>
                  ) : previewState === 'error' ? (
                    <div
                      className="problem-preview-status is-error"
                      role="alert"
                    >
                      <span>
                        Calcura could not generate this preview. Try selecting
                        the problem again.
                      </span>
                      <button
                        type="button"
                        className="inline-link"
                        onClick={retryPreview}
                      >
                        Retry preview
                      </button>
                    </div>
                  ) : null)}
                {dialogOpen && (
                  <iframe
                    key={`${protocolVersion}:${previewNonce}`}
                    ref={iframeRef}
                    title={`Calcura preview for problem ${selectedIndex + 1}`}
                    src={previewUrl}
                    onLoad={() => {
                      setReadyVersion(null);
                      setPreviewState('connecting');
                      requestPreviewContract();
                    }}
                    onError={() => {
                      setPreviewState('unavailable');
                    }}
                  />
                )}
              </dialog>
            </>
          )}
        </section>
      </div>
      {feedback ? (
        <p
          className="problem-slot-feedback"
          role={feedbackIsError ? 'alert' : 'status'}
        >
          {feedback}
        </p>
      ) : null}
    </section>
  );
}
