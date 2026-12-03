import { AssignmentParameterEditor } from './AssignmentParameterEditor';
import { authorizeAnswerKey } from './assignmentAuthoringService';
import {
  assignmentParameterCatalog,
  type AssignmentConfiguration,
} from '../../contracts/assignmentParameters';
import { useEffect, useMemo, useRef, useState } from 'react';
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
}: {
  item: AssignmentItemSummary;
  slots: AssignmentProblemSlot[];
  onSlotsChange: (slots: AssignmentProblemSlot[]) => void;
  previewOnly?: boolean;
  onPreviewClose?: () => void;
  allowAnswerKey?: boolean;
  onItemConfigured?: () => void;
}) {
  const [editingParameters, setEditingParameters] = useState(false);
  const parameterButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasEditingParameters = useRef(false);
  useEffect(() => {
    if (!editingParameters && wasEditingParameters.current)
      parameterButtonRef.current?.focus({ preventScroll: true });
    wasEditingParameters.current = editingParameters;
  }, [editingParameters]);
  const [previewConfiguration, setPreviewConfiguration] =
    useState<AssignmentConfiguration | null>(null);
  const [view, setView] = useState<'student' | 'answer-key'>('student');
  const protocolVersion: 2 | 3 =
    item.generation_revision === 'm2.2' ||
    previewConfiguration ||
    view === 'answer-key'
      ? 3
      : 2;
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [dialogOpen, setDialogOpen] = useState(previewOnly);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialogOpen && dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
  }, [dialogOpen]);
  const activeRequestId = useRef('');
  const previewReadyRef = useRef(false);
  const previewTarget = resolveCalcuraPreviewTarget({
    VITE_CALCURA_APP_URL: import.meta.env.VITE_CALCURA_APP_URL,
    VITE_CALCURA_APP_ORIGIN: import.meta.env.VITE_CALCURA_APP_ORIGIN,
  });
  const origin = previewTarget?.origin ?? null;
  const [selectedSlotId, setSelectedSlotId] = useState(slots[0]?.id ?? '');
  const [previewReady, setPreviewReady] = useState(false);
  const [previewState, setPreviewState] = useState<
    'connecting' | 'rendering' | 'ready' | 'unavailable' | 'error'
  >(origin ? 'connecting' : 'unavailable');
  const [pendingSlotId, setPendingSlotId] = useState<string | null>(null);
  const [bulkPending, setBulkPending] = useState(false);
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
  const selectedIndex = sortedSlots.findIndex(
    (slot) => slot.id === effectiveSelectedSlotId,
  );
  const selectedSlot = selectedIndex >= 0 ? sortedSlots[selectedIndex] : null;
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

  useEffect(() => {
    const onMessage = (event: MessageEvent<unknown>) => {
      if (
        !origin ||
        event.origin !== origin ||
        event.source !== iframeRef.current?.contentWindow ||
        !isRecord(event.data) ||
        event.data.version !== protocolVersion ||
        typeof event.data.type !== 'string'
      ) {
        return;
      }
      if (
        protocolVersion === 3
          ? isCompatibleAuthoringPreviewReady(event.data)
          : isCompatibleCalcuraPreviewReady(event.data)
      ) {
        previewReadyRef.current = true;
        setPreviewReady(true);
        setPreviewState('rendering');
        return;
      }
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
  }, [origin, protocolVersion]);

  useEffect(() => {
    if (!previewReady || !previewIntent || !origin) return;
    activeRequestId.current = previewIntent.requestId;
    iframeRef.current?.contentWindow?.postMessage(previewIntent, origin);
  }, [previewReady, previewIntent, origin]);

  const updateSlot = (updated: AssignmentProblemSlot) => {
    onSlotsChange(
      slots.map((slot) =>
        slot.id === updated.id ? { ...slot, ...updated } : slot,
      ),
    );
  };

  const regenerate = async (slot: AssignmentProblemSlot) => {
    if (pendingSlotId || bulkPending || slot.locked) return;
    setPendingSlotId(slot.id);
    setFeedback('');
    setFeedbackIsError(false);
    const result = await regenerateAssignmentProblemSlot(slot.id);
    setPendingSlotId(null);
    if (!result.ok) {
      setFeedbackIsError(true);
      setFeedback(result.error.message);
      return;
    }
    setPreviewState('rendering');
    updateSlot(result.value);
    setFeedback(`Problem ${slot.position + 1} regenerated.`);
  };

  const toggleLock = async (slot: AssignmentProblemSlot) => {
    if (pendingSlotId || bulkPending) return;
    setPendingSlotId(slot.id);
    setFeedback('');
    setFeedbackIsError(false);
    const result = await setAssignmentProblemSlotLocked(slot.id, !slot.locked);
    setPendingSlotId(null);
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
    if (
      target < 0 ||
      target >= sortedSlots.length ||
      pendingSlotId ||
      bulkPending
    )
      return;
    const reordered = [...sortedSlots];
    const currentSlot = reordered[index];
    const targetSlot = reordered[target];
    if (!currentSlot || !targetSlot) return;
    reordered[index] = targetSlot;
    reordered[target] = currentSlot;
    setPendingSlotId(sortedSlots[index]?.id ?? 'reorder');
    setFeedback('');
    setFeedbackIsError(false);
    const result = await reorderAssignmentProblemSlots(
      item.id,
      reordered.map((slot) => slot.id),
    );
    setPendingSlotId(null);
    if (!result.ok) {
      setFeedbackIsError(true);
      setFeedback(result.error.message);
      return;
    }
    setPreviewState('rendering');
    const byId = new Map(slots.map((slot) => [slot.id, slot]));
    onSlotsChange(
      result.value.map((slot) => ({ ...byId.get(slot.id), ...slot })),
    );
    setFeedback('Problem order updated. Generated problems stay the same.');
  };

  const regenerateUnlocked = async () => {
    if (pendingSlotId || bulkPending) return;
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
    setPreviewState('rendering');
    const seedsById = new Map(result.value.map((slot) => [slot.id, slot]));
    onSlotsChange(slots.map((slot) => seedsById.get(slot.id) ?? slot));
    setFeedback(
      `${result.value.length} unlocked problem${result.value.length === 1 ? '' : 's'} regenerated.`,
    );
  };

  const showWorkedAnswers = async () => {
    const result = await authorizeAnswerKey(item.id);
    if (!result.ok || !result.value) {
      setFeedbackIsError(true);
      setFeedback(
        result.ok ? 'Worked answers are unavailable.' : result.error.message,
      );
      return;
    }
    setFeedbackIsError(false);
    setView('answer-key');
    setDialogOpen(true);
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
              bulkPending ||
              pendingSlotId !== null ||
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
                onClick={() => {
                  setPreviewState('rendering');
                  setSelectedSlotId(slot.id);
                  setEditingParameters(false);
                  setPreviewConfiguration(null);
                  setView('student');
                }}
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
                      slot.locked ||
                      !!slot.configuration ||
                      pendingSlotId !== null ||
                      bulkPending
                    }
                    onClick={() => void regenerate(slot)}
                  >
                    {pendingSlotId === slot.id ? 'Regenerating…' : 'Regenerate'}
                  </button>
                  <button
                    className="inline-link"
                    type="button"
                    disabled={pendingSlotId !== null || bulkPending}
                    onClick={() => void toggleLock(slot)}
                  >
                    {slot.locked ? 'Unlock' : 'Lock'}
                  </button>
                  <button
                    className="inline-link"
                    type="button"
                    disabled={
                      index === 0 || pendingSlotId !== null || bulkPending
                    }
                    onClick={() => void moveSlot(index, -1)}
                  >
                    Move up
                  </button>
                  <button
                    className="inline-link"
                    type="button"
                    disabled={
                      index === sortedSlots.length - 1 ||
                      pendingSlotId !== null ||
                      bulkPending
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
                disabled={
                  selectedSlot.locked || pendingSlotId !== null || bulkPending
                }
                ref={parameterButtonRef}
                onClick={() => setEditingParameters(true)}
              >
                Edit mathematical parameters
              </button>
            )}
          {editingParameters && selectedSlot && (
            <AssignmentParameterEditor
              key={`${selectedSlot.id}:${selectedSlot.updated_at}`}
              item={item}
              slot={selectedSlot}
              onDraftChange={setPreviewConfiguration}
              onSaved={(updated) => {
                updateSlot(updated);
                if (updated.configuration) onItemConfigured?.();
                setEditingParameters(false);
                setPreviewConfiguration(null);
                setView('student');
                setFeedback('Question configuration saved.');
              }}
              onPreview={(configuration) => {
                setPreviewConfiguration(configuration);
                setView('student');
                setDialogOpen(true);
              }}
              onCancel={() => {
                setEditingParameters(false);
                setPreviewConfiguration(null);
                setView('student');
              }}
            />
          )}
          {allowAnswerKey && (
            <button
              type="button"
              className="button button-secondary"
              disabled={editingParameters && !previewConfiguration}
              onClick={() => void showWorkedAnswers()}
            >
              View worked answers
            </button>
          )}
          <p className="muted-copy">
            {item.generation_spec_version != null &&
            (item.variant_policy === 'same_for_all' ||
              !!selectedSlot?.configuration ||
              !!previewConfiguration)
              ? 'Exact preview — students receive this problem.'
              : 'Representative preview — students receive individualized variants.'}
          </p>
          {!previewUrl ? (
            <p role="alert">
              Set VITE_CALCURA_APP_URL to enable Calcura preview.
            </p>
          ) : (
            <>
              <button
                className="button button-secondary"
                type="button"
                disabled={editingParameters && !previewConfiguration}
                onClick={() => {
                  setView('student');
                  setDialogOpen(true);
                }}
              >
                Open student view
              </button>
              <dialog
                ref={dialogRef}
                className="problem-preview-dialog"
                aria-label="Student question preview"
                onClose={() => {
                  setDialogOpen(false);
                  previewReadyRef.current = false;
                  setPreviewReady(false);
                  setPreviewState('connecting');
                  if (previewOnly) onPreviewClose?.();
                }}
              >
                <header className="problem-preview-dialog-heading">
                  <div>
                    <strong>
                      {allowAnswerKey ? (
                        <button
                          type="button"
                          className="inline-link"
                          aria-label={
                            view === 'student'
                              ? 'Show worked answers'
                              : 'Show student view'
                          }
                          disabled={editingParameters && !previewConfiguration}
                          onClick={() => {
                            if (view === 'student') void showWorkedAnswers();
                            else setView('student');
                          }}
                        >
                          {view === 'student'
                            ? 'Worked answers'
                            : 'Student view'}
                        </button>
                      ) : (
                        'Student preview'
                      )}{' '}
                      · {selectedIndex + 1}/{sortedSlots.length}
                    </strong>
                    <br />
                    <small>
                      {item.generation_spec_version != null &&
                      (item.variant_policy === 'same_for_all' ||
                        !!selectedSlot?.configuration ||
                        !!previewConfiguration)
                        ? 'Exact question'
                        : 'Representative variant'}
                    </small>
                  </div>
                  <div className="problem-preview-navigation">
                    <button
                      className="inline-link"
                      type="button"
                      aria-label="Previous preview question"
                      disabled={selectedIndex <= 0}
                      onClick={() => {
                        setPreviewState('rendering');
                        setSelectedSlotId(sortedSlots[selectedIndex - 1]!.id);
                      }}
                    >
                      ←
                    </button>
                    <button
                      className="inline-link"
                      type="button"
                      aria-label="Next preview question"
                      disabled={selectedIndex >= sortedSlots.length - 1}
                      onClick={() => {
                        setPreviewState('rendering');
                        setSelectedSlotId(sortedSlots[selectedIndex + 1]!.id);
                      }}
                    >
                      →
                    </button>
                  </div>
                  <button
                    className="inline-link"
                    type="button"
                    aria-label="Close student view"
                    onClick={() => dialogRef.current?.close()}
                  >
                    Close
                  </button>
                </header>
                {dialogOpen && (
                  <iframe
                    key={protocolVersion}
                    ref={iframeRef}
                    title={`Calcura preview for problem ${selectedIndex + 1}`}
                    src={previewUrl}
                    onLoad={() => {
                      previewReadyRef.current = false;
                      setPreviewReady(false);
                      const targetOrigin = origin;
                      if (!targetOrigin) return;
                      setPreviewState('connecting');
                      iframeRef.current?.contentWindow?.postMessage(
                        {
                          version: protocolVersion,
                          type: 'calcura-classroom-problem-preview-hello',
                        },
                        targetOrigin,
                      );
                      window.setTimeout(() => {
                        if (!previewReadyRef.current)
                          setPreviewState('unavailable');
                      }, 6000);
                    }}
                    onError={() => setPreviewState('unavailable')}
                  />
                )}
              </dialog>
            </>
          )}
          {previewState === 'connecting' || previewState === 'rendering' ? (
            <p role="status">Connecting to Calcura preview…</p>
          ) : previewState === 'unavailable' ? (
            <p role="alert">
              Calcura preview is unavailable. Problem controls remain available.
            </p>
          ) : previewState === 'error' ? (
            <p role="alert">
              Calcura could not generate this preview. Try selecting the problem
              again.
            </p>
          ) : null}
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
