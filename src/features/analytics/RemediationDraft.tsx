import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { assignmentCurriculumV2 } from '../../contracts/assignmentCurriculumCatalog';
import { createRemediation } from './instructionalAnalyticsService';

export function RemediationDraft({
  classes,
  initialClass,
  activity,
  paired,
  onClose,
}: {
  classes: { id: string; name: string }[];
  initialClass: string;
  activity: string;
  paired?: string;
  onClose: () => void;
}) {
  const navigate = useNavigate(),
    active = useRef(true);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    active.current = true;
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    heading.current?.focus();
    return () => {
      active.current = false;
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  const [classId, setClassId] = useState(initialClass || classes[0]?.id || ''),
    [title, setTitle] = useState('Follow-up practice'),
    [due, setDue] = useState('');
  const initial = [activity, ...(paired ? [paired] : [])]
    .map((key) => assignmentCurriculumV2.activities.find((a) => a.key === key))
    .filter((a) => !!a);
  const [blocks, setBlocks] = useState(
    initial.map((a) => ({
      activity: a.key,
      mode: a.practiceMode,
      profile: a.difficultyProfiles[0] as string,
      count: '5',
    })),
  );
  const parsedBlocks = blocks.map((b) => {
    const trimmed = b.count.trim();
    const numeric = /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
    return {
      ...b,
      numericCount: numeric,
      validCount: Number.isInteger(numeric) && numeric >= 1 && numeric <= 20,
    };
  });
  const allBlocksValid =
    parsedBlocks.length > 0 && parsedBlocks.every((b) => b.validCount);
  const [error, setError] = useState(''),
    [pending, setPending] = useState(false);
  return (
    <section
      className="detail-section analytics-remediation"
      aria-label="Review remediation draft"
    >
      <h2 ref={heading} tabIndex={-1}>
        Review follow-up practice
      </h2>
      <p>
        This creates a class-wide draft. It is not privately assigned to one
        student. Nothing is published automatically.
      </p>
      {paired && (
        <p>
          Comparable-family practice; individual questions are not identical or
          guaranteed to use matching variants.
        </p>
      )}
      {blocks.length === 0 ? (
        <div className="recoverable-state" role="status">
          <p>
            No direct remediation activity is mapped for this mathematical
            family in the current curriculum catalog. Create a draft from your
            class page to choose a practice activity manually.
          </p>
          <button
            type="button"
            className="button button-quiet"
            onClick={() => {
              active.current = false;
              onClose();
            }}
          >
            Close
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (pending || !allBlocksValid) return;
            setPending(true);
            setError('');
            void createRemediation({
              classId,
              title,
              blocks: parsedBlocks.map((b) => ({
                activity: b.activity,
                mode: b.mode,
                profile: b.profile,
                count: b.numericCount,
              })),
              dueAt: due ? new Date(due).toISOString() : null,
            })
              .then((id) => {
                if (active.current)
                  navigate(`/app/classes/${classId}/assignments/${id}`);
              })
              .catch((e: unknown) => {
                if (active.current) {
                  setError(
                    e instanceof Error ? e.message : 'Draft unavailable.',
                  );
                  setPending(false);
                }
              });
          }}
        >
          <label>
            Assignment title
            <input
              value={title}
              maxLength={160}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </label>
          <label>
            Class
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              required
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {blocks.map((b, i) => {
            const selected = assignmentCurriculumV2.activities.find(
              (a) => a.key === b.activity,
            )!;
            return (
              <fieldset key={i}>
                <legend>Practice block {i + 1}</legend>
                <label>
                  Mathematical family and mode
                  <select
                    value={b.activity}
                    onChange={(e) => {
                      const a = assignmentCurriculumV2.activities.find(
                        (a) => a.key === e.target.value,
                      )!;
                      setBlocks((bs) =>
                        bs.map((x, j) =>
                          i === j
                            ? {
                                ...x,
                                activity: a.key,
                                mode: a.practiceMode,
                                profile: a.difficultyProfiles[0],
                              }
                            : x,
                        ),
                      );
                    }}
                  >
                    {assignmentCurriculumV2.activities.map((a) => (
                      <option key={a.key} value={a.key}>
                        {a.label} ·{' '}
                        {a.practiceMode === 'guided' ? 'Guided' : 'Free Play'}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Source difficulty
                  <select
                    value={b.profile}
                    onChange={(e) =>
                      setBlocks((bs) =>
                        bs.map((x, j) =>
                          i === j ? { ...x, profile: e.target.value } : x,
                        ),
                      )
                    }
                  >
                    {selected.difficultyProfiles.map((p) => (
                      <option key={p} value={p}>
                        {p === 'auto' ? 'Native Free Play' : p}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Problems
                  <input
                    type="number"
                    min={1}
                    max={20}
                    step={1}
                    value={b.count}
                    onChange={(e) =>
                      setBlocks((bs) =>
                        bs.map((x, j) =>
                          i === j ? { ...x, count: e.target.value } : x,
                        ),
                      )
                    }
                    required
                  />
                </label>
              </fieldset>
            );
          })}
          <label>
            Due date and time (optional)
            <input
              type="datetime-local"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </label>
          <p>
            After creation, use the ordinary editor to review, configure, lock
            or reorder questions and publish.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="form-actions">
            <button
              className="button button-primary"
              disabled={pending || !classId || !title.trim() || !allBlocksValid}
            >
              {pending ? 'Creating…' : 'Create follow-up draft'}
            </button>
            <button
              type="button"
              className="button button-quiet"
              disabled={pending}
              onClick={() => {
                active.current = false;
                onClose();
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
