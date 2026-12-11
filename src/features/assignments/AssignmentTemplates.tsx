import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../workspaces/useWorkspace';
import { useWorkspaceEntitlement } from '../workspaces/entitlements/useWorkspaceEntitlement';
import {
  listAssignmentTemplates,
  saveAssignmentTemplate,
  renameAssignmentTemplate,
  deleteAssignmentTemplate,
  instantiateAssignmentTemplate,
  type AssignmentTemplate,
} from './assignmentAuthoringService';

export function SaveAssignmentTemplate({
  assignmentId,
  title,
  disabled = false,
}: {
  assignmentId: string;
  title: string;
  disabled?: boolean;
}) {
  const [customName, setName] = useState<string | null>(null),
    [pending, setPending] = useState(false),
    [message, setMessage] = useState(''),
    [error, setError] = useState(false);
  const name = customName ?? title.slice(0, 120);
  return (
    <form
      className="assignment-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending || disabled) return;
        setPending(true);
        void saveAssignmentTemplate(assignmentId, name).then((result) => {
          setPending(false);
          setError(!result.ok);
          setMessage(
            result.ok
              ? 'Template saved to this workspace.'
              : result.error.message,
          );
        });
      }}
    >
      <h2>Save as template</h2>
      <p className="muted-copy">
        Keep the practice blocks and exact configurations. Student results and
        due dates are excluded.
      </p>
      <label>
        Template name
        <input
          value={name}
          maxLength={120}
          required
          disabled={pending}
          onChange={(event) => {
            setMessage('');
            setName(event.target.value);
          }}
        />
      </label>
      <button
        className="button button-secondary"
        type="submit"
        disabled={disabled || pending || !name.trim()}
      >
        {pending ? 'Saving…' : 'Save template'}
      </button>
      {message && <p role={error ? 'alert' : 'status'}>{message}</p>}
    </form>
  );
}
function TemplateRow({
  template,
  classId,
  refresh,
}: {
  template: AssignmentTemplate;
  classId: string;
  refresh: () => void;
}) {
  const navigate = useNavigate();
  const [name, setName] = useState(template.name),
    [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [confirm, setConfirm] = useState(false);
  const perform = async (action: 'instantiate' | 'rename' | 'delete') => {
    if (pending) return;
    setPending(true);
    setError('');
    if (action === 'instantiate') {
      const r = await instantiateAssignmentTemplate(template, classId);
      setPending(false);
      if (r.ok) navigate(`/app/classes/${classId}/assignments/${r.value}`);
      else setError(r.error.message);
      return;
    }
    const r =
      action === 'rename'
        ? await renameAssignmentTemplate(template, name)
        : await deleteAssignmentTemplate(template);
    setPending(false);
    if (r.ok) refresh();
    else setError(r.error.message);
  };
  return (
    <li>
      <h4>{template.name}</h4>
      <p className="muted-copy">{template.title}</p>
      <button
        type="button"
        className="button button-secondary"
        disabled={pending}
        onClick={() => void perform('instantiate')}
      >
        Create draft from template
      </button>
      <details>
        <summary>Manage template</summary>
        <label>
          New template name
          <input
            maxLength={120}
            value={name}
            disabled={pending}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={pending || !name.trim() || name.trim() === template.name}
          onClick={() => void perform('rename')}
        >
          Rename template
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => setConfirm(true)}
        >
          Delete template
        </button>
      </details>
      {confirm && (
        <div role="group" aria-label="Delete reusable template">
          <p>Delete this template? Existing assignments stay unchanged.</p>
          <button
            type="button"
            disabled={pending}
            onClick={() => void perform('delete')}
          >
            Confirm template deletion
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setConfirm(false)}
          >
            Cancel deletion
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </li>
  );
}
export function AssignmentTemplateLibrary({ classId }: { classId: string }) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const { workspace } = useWorkspace(),
    entitlement = useWorkspaceEntitlement();
  const enabled = !!entitlement.entitlement?.capabilities.includes(
    'advanced_assignment_editing',
  );
  const [catalog, setCatalog] = useState<{
    workspaceId: string;
    rows: AssignmentTemplate[];
    error: string;
  } | null>(null);
  const [revision, setRevision] = useState(0);
  const current = catalog?.workspaceId === workspace?.id ? catalog : null;
  const rows = current?.rows ?? [],
    error = current?.error ?? '';
  useEffect(() => {
    let live = true;
    if (!enabled || !workspace) return;
    void listAssignmentTemplates(workspace.id).then((r) => {
      if (!live) return;
      setCatalog({
        workspaceId: workspace.id,
        rows: r.ok ? r.value : [],
        error: r.ok ? '' : r.error.message,
      });
    });
    return () => {
      live = false;
    };
  }, [enabled, workspace, revision]);
  if (!enabled) return null;
  return (
    <section
      id="assignment-templates"
      aria-label="Workspace assignment templates"
    >
      <h3 ref={headingRef} tabIndex={-1}>
        Assignment templates
      </h3>
      <p className="muted-copy">
        Create an independent draft for this class. Configured questions keep
        their parameters; generated questions receive fresh seeds.
      </p>
      {error && <p role="alert">{error}</p>}
      {rows.length ? (
        <ul className="assignment-list">
          {rows.map((t) => (
            <TemplateRow
              key={`${t.id}:${t.updated_at}`}
              template={t}
              classId={classId}
              refresh={() => {
                setRevision((r) => r + 1);
                headingRef.current?.focus({ preventScroll: true });
              }}
            />
          ))}
        </ul>
      ) : (
        <p className="muted-copy">
          Save an assignment as a template to reuse its configuration.
        </p>
      )}
    </section>
  );
}
