import { useEffect, useState } from 'react';
import {
  assignmentParameterCatalog,
  validateAssignmentConfiguration,
  type AssignmentConfiguration,
} from '../../contracts/assignmentParameters';
import type { AssignmentItemSummary } from './assignmentService';
import type { AssignmentProblemSlot } from './assignmentProblemSlotService';
import {
  configureAssignmentQuestion,
  replaceConfiguredQuestion,
} from './assignmentAuthoringService';

export function AssignmentParameterEditor({
  item,
  slot,
  onSaved,
  onPreview,
  onCancel,
  onDraftChange,
  onDirtyChange,
}: {
  item: AssignmentItemSummary;
  slot: AssignmentProblemSlot;
  onSaved: (
    slot: AssignmentProblemSlot,
    reason?: 'configured' | 'replaced',
  ) => void;
  onPreview: (configuration: AssignmentConfiguration) => void;
  onCancel: () => void;
  onDraftChange: (configuration: AssignmentConfiguration | null) => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const variants = assignmentParameterCatalog.variants.filter((v) =>
    v.bindings.some(
      (b) =>
        b.activityKey === item.activity_key &&
        b.profile === item.difficulty_profile,
    ),
  );
  const initial =
    slot.configuration ??
    (variants[0]
      ? {
          schemaVersion: 1 as const,
          constructorRevision: 'm2.2' as const,
          variant: variants[0].id,
          parameters: Object.fromEntries(
            variants[0].fields.map((f, i) => [
              f.key,
              variants[0]!.tuples[0]![i]!,
            ]),
          ),
        }
      : null);
  const [draft, setDraft] = useState<AssignmentConfiguration | null>(initial),
    [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [replace, setReplace] = useState(false);
  const initialSerialized = JSON.stringify(initial);
  const draftSerialized = JSON.stringify(draft);
  const isDirty = pending || draftSerialized !== initialSerialized;
  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => {
      onDirtyChange?.(false);
    };
  }, [isDirty, onDirtyChange]);
  useEffect(() => {
    onDraftChange(
      draft &&
        validateAssignmentConfiguration(
          item.activity_key,
          item.difficulty_profile ?? '',
          draft,
        ).ok
        ? draft
        : null,
    );
  }, [draft, item.activity_key, item.difficulty_profile, onDraftChange]);
  if (!draft)
    return (
      <p className="muted-copy">
        This activity keeps its existing generation and regeneration controls.
        Mathematical parameters are not editable here.
      </p>
    );
  const variant = variants.find((v) => v.id === draft.variant)!;
  const validation = validateAssignmentConfiguration(
    item.activity_key,
    item.difficulty_profile ?? '',
    draft,
  );
  let reviewFields: string[] = [];
  if (!validation.ok && validation.field === 'parameters') {
    let minimum = Infinity;
    const review = new Set<string>();
    for (const row of variant.tuples) {
      const changed = variant.fields.filter(
        (f, i) => row[i] !== draft.parameters[f.key],
      );
      if (changed.length < minimum) {
        minimum = changed.length;
        review.clear();
      }
      if (changed.length === minimum)
        changed.forEach((f) => review.add(f.label));
    }
    reviewFields = [...review];
  }
  const save = async () => {
    if (pending || !validation.ok) return;
    setPending(true);
    setError('');
    const result = await configureAssignmentQuestion(item, slot, draft);
    setPending(false);
    if (result.ok) onSaved(result.value, 'configured');
    else setError(result.error.message);
  };
  return (
    <section className="assignment-form" aria-label="Mathematical parameters">
      <h4>Mathematical parameters</h4>
      <p className="muted-copy">
        This exact question is the same for everyone. Other questions keep their
        current variant policy.
      </p>
      <label>
        Problem structure
        <select
          aria-label="Problem structure"
          value={draft.variant}
          disabled={pending}
          onChange={(event) => {
            const v = variants.find((v) => v.id === event.target.value)!;
            setDraft({
              ...draft,
              variant: v.id,
              parameters: Object.fromEntries(
                v.fields.map((f, i) => [f.key, v.tuples[0]![i]!]),
              ),
            });
            setError('');
          }}
        >
          {variants.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
      </label>
      <div className="parameter-editor-fields">
        {variant.fields
          .filter((f) => f.values.length > 1)
          .map((f) => (
            <label key={f.key}>
              {f.label}
              <select
                aria-label={f.label}
                disabled={pending}
                value={JSON.stringify(draft.parameters[f.key])}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    parameters: {
                      ...draft.parameters,
                      [f.key]: JSON.parse(event.target.value) as
                        string | number | boolean,
                    },
                  })
                }
              >
                {f.values.map((v) => (
                  <option key={JSON.stringify(v)} value={JSON.stringify(v)}>
                    {typeof v === 'boolean'
                      ? v
                        ? 'Yes'
                        : 'No'
                      : f.key === 'mode'
                        ? ((
                            {
                              lower: 'Lower endpoint',
                              upper: 'Upper endpoint',
                              'absolute-root': 'Absolute-value square root',
                              reciprocal: 'Reciprocal',
                              'square-pole': 'Squared denominator',
                              cauchy: 'Inverse-tangent tails',
                              'odd-tails': 'Opposite-sign tails',
                              constant: 'Constant',
                            } as Record<string, string>
                          )[String(v)] ?? String(v))
                        : String(v)}
                  </option>
                ))}
              </select>
            </label>
          ))}
      </div>
      {!validation.ok && (
        <p role="alert">
          {validation.message}
          {reviewFields.length ? ` Review: ${reviewFields.join(', ')}.` : ''}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="problem-slot-actions">
        <button
          className="button button-secondary"
          type="button"
          disabled={pending || !validation.ok}
          onClick={() => onPreview(draft)}
        >
          Preview changes
        </button>
        <button
          className="button button-primary"
          type="button"
          disabled={pending || !validation.ok || slot.locked}
          onClick={() => void save()}
        >
          {pending ? 'Saving…' : 'Save configuration'}
        </button>
        <button
          className="inline-link"
          type="button"
          disabled={pending}
          onClick={() => {
            setDraft(initial);
            setError('');
          }}
        >
          Reset to saved
        </button>
        <button
          className="inline-link"
          type="button"
          disabled={pending}
          onClick={onCancel}
        >
          Cancel configuration
        </button>
      </div>
      {slot.configuration && (
        <button
          className="inline-link"
          type="button"
          disabled={pending || slot.locked}
          onClick={() => setReplace(true)}
        >
          Replace with generated question
        </button>
      )}
      {replace && (
        <div role="group" aria-label="Replace exact question">
          <p>
            Discard these saved parameters and generate a different question?
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              void (async () => {
                setPending(true);
                const result = await replaceConfiguredQuestion(slot);
                setPending(false);
                if (result.ok) onSaved(result.value, 'replaced');
                else setError(result.error.message);
              })()
            }
          >
            Confirm replacement
          </button>
          <button type="button" onClick={() => setReplace(false)}>
            Keep configured question
          </button>
        </div>
      )}
    </section>
  );
}
