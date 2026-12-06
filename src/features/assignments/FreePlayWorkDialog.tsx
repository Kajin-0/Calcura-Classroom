import { useEffect, useRef, useState } from 'react';
import { getAssignmentActivity } from '../../contracts/assignmentActivities';
import { formatDueAt } from './assignmentFormatters';
import {
  getAssignmentStudentFreePlayWork,
  type AssignmentFreePlayWorkSnapshot,
  type FreePlayTriangleEntry,
  type StudentAssignmentFreePlayWork,
} from './freePlayWorkService';
import { SafeMath } from './safeMathRender';

function TriangleWorkCard({ triangle }: { triangle: FreePlayTriangleEntry }) {
  return (
    <div className="freeplay-work-triangle">
      <svg
        className="freeplay-work-triangle-svg"
        viewBox="0 0 180 110"
        aria-hidden="true"
      >
        <polygon
          points="24,92 152,92 152,20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <polyline
          points="140,92 140,80 152,80"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <text x="48" y="84" fontSize="11" fill="currentColor">
          θ
        </text>
        <text x="158" y="60" fontSize="11" fill="currentColor">
          a
        </text>
        <text x="86" y="106" fontSize="11" fill="currentColor">
          b
        </text>
        <text x="76" y="48" fontSize="11" fill="currentColor">
          c
        </text>
      </svg>
      <dl className="freeplay-work-triangle-fields">
        {triangle.theta ? (
          <div>
            <dt>
              <SafeMath latex="\theta" />
            </dt>
            <dd>
              <SafeMath latex={triangle.theta} />
            </dd>
          </div>
        ) : null}
        {triangle.a ? (
          <div>
            <dt>Opposite (a)</dt>
            <dd>
              <SafeMath latex={triangle.a} />
            </dd>
          </div>
        ) : null}
        {triangle.b ? (
          <div>
            <dt>Adjacent (b)</dt>
            <dd>
              <SafeMath latex={triangle.b} />
            </dd>
          </div>
        ) : null}
        {triangle.c ? (
          <div>
            <dt>Hypotenuse (c)</dt>
            <dd>
              <SafeMath latex={triangle.c} />
            </dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

export function FreePlayWorkSnapshotView({
  work,
}: {
  work: AssignmentFreePlayWorkSnapshot;
}) {
  return (
    <div className="freeplay-work-sections">
      {work.expressions.length > 0 ? (
        <section className="freeplay-work-group">
          <h5>Expressions</h5>
          <ol className="freeplay-work-list">
            {work.expressions.map((expr, index) => (
              <li key={index} className="freeplay-work-math-item">
                <SafeMath latex={expr} displayMode />
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {work.substitutions.length > 0 ? (
        <section className="freeplay-work-group">
          <h5>Substitutions</h5>
          <ul className="freeplay-work-list">
            {work.substitutions.map((sub, index) => (
              <li key={index} className="freeplay-work-substitution-item">
                <div className="freeplay-work-sub-line">
                  <SafeMath latex={sub.u} displayMode />
                </div>
                {sub.du ? (
                  <div className="freeplay-work-sub-line">
                    <SafeMath latex={sub.du} displayMode />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {work.textNotes.length > 0 ? (
        <section className="freeplay-work-group">
          <h5>Text notes</h5>
          <ul className="freeplay-work-list">
            {work.textNotes.map((note, index) => (
              <li key={index} className="freeplay-work-text-item">
                <p className="freeplay-work-text-note">{note}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {work.diCharts.length > 0 ? (
        <section className="freeplay-work-group">
          <h5>DI charts</h5>
          <div className="freeplay-work-stack">
            {work.diCharts.map((chart, chartIndex) => (
              <table key={chartIndex} className="freeplay-work-di-table">
                <thead>
                  <tr>
                    <th scope="col">Sign</th>
                    <th scope="col">D</th>
                    <th scope="col">I</th>
                  </tr>
                </thead>
                <tbody>
                  {chart.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      <td className="freeplay-work-di-sign">{row.sign}</td>
                      <td>
                        <SafeMath latex={row.d} displayMode />
                      </td>
                      <td>
                        <SafeMath latex={row.i} displayMode />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </section>
      ) : null}

      {work.piecewiseNotes.length > 0 ? (
        <section className="freeplay-work-group">
          <h5>Piecewise expressions</h5>
          <div className="freeplay-work-stack">
            {work.piecewiseNotes.map((pw, pwIndex) => (
              <div key={pwIndex} className="freeplay-work-piecewise">
                {pw.lhs ? (
                  <span className="freeplay-work-piecewise-lhs">
                    <SafeMath latex={pw.lhs} />
                    <span aria-hidden="true"> =</span>
                  </span>
                ) : null}
                <span
                  className="freeplay-work-piecewise-brace"
                  aria-hidden="true"
                >
                  {'{'}
                </span>
                <div className="freeplay-work-piecewise-rows">
                  {pw.rows.map((row, rowIndex) => (
                    <div key={rowIndex} className="freeplay-work-piecewise-row">
                      <SafeMath latex={row.expr} />
                      <span className="freeplay-work-piecewise-sep">,</span>
                      <SafeMath latex={row.condition} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {work.triangleNotes.length > 0 ? (
        <section className="freeplay-work-group">
          <h5>Triangle notes</h5>
          <div className="freeplay-work-stack">
            {work.triangleNotes.map((triangle, triIndex) => (
              <TriangleWorkCard key={triIndex} triangle={triangle} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function FreePlayWorkDialog({
  assignmentId,
  studentUserId,
  studentLabel,
  onClose,
}: {
  assignmentId: string;
  studentUserId: string;
  studentLabel: string;
  onClose: () => void;
}) {
  const [data, setData] = useState<StudentAssignmentFreePlayWork | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeButtonRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    let active = true;
    void getAssignmentStudentFreePlayWork(assignmentId, studentUserId).then(
      (result) => {
        if (!active) return;
        if (result.ok) {
          setData(result.value);
          setError(null);
        } else {
          setData(null);
          setError(result.error.message);
        }
        setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [assignmentId, studentUserId, revision]);

  return (
    <div
      className="freeplay-work-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="freeplay-work-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="freeplay-work-dialog-title"
      >
        <header className="freeplay-work-dialog-header">
          <div>
            <p className="eyebrow">Submitted Free Play work</p>
            <h3 id="freeplay-work-dialog-title">
              {data?.studentName || studentLabel}
            </h3>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="button button-quiet"
            onClick={onClose}
          >
            Close
          </button>
        </header>

        <div className="freeplay-work-dialog-body">
          {loading ? (
            <p className="list-status" role="status">
              Loading submitted work…
            </p>
          ) : error ? (
            <div className="inline-state" role="alert">
              <p>{error}</p>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setLoading(true);
                  setError(null);
                  setRevision((value) => value + 1);
                }}
              >
                Retry
              </button>
            </div>
          ) : !data || data.results.length === 0 ? (
            <p className="section-empty">No submitted Free Play results yet.</p>
          ) : (
            <div className="freeplay-work-results">
              {data.results.map((item) => {
                const activity = getAssignmentActivity(item.activityKey);
                return (
                  <article
                    key={item.resultId}
                    className="freeplay-work-result-card"
                  >
                    <header className="freeplay-work-result-header">
                      <div>
                        <h4>
                          {activity?.label ?? 'Free Play'} · Problem{' '}
                          {item.problemOrdinal}
                        </h4>
                        <p className="muted-copy">
                          {item.outcome === 'correct'
                            ? 'Correct'
                            : 'Surrendered'}{' '}
                          · {item.attempts}{' '}
                          {item.attempts === 1 ? 'submission' : 'submissions'} ·{' '}
                          {item.timeSeconds} s · {formatDueAt(item.submittedAt)}
                        </p>
                      </div>
                    </header>
                    {item.workAvailability === 'saved' && item.work ? (
                      <FreePlayWorkSnapshotView work={item.work} />
                    ) : item.workAvailability === 'unavailable' ? (
                      <p className="muted-copy">
                        Saved work is unavailable for this submission.
                      </p>
                    ) : (
                      <p className="muted-copy">
                        No saved work was submitted for this problem.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
