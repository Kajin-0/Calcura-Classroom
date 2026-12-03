import { describe, it, expect } from 'vitest';
import {
  assignmentParameterCatalog,
  validateAssignmentConfiguration,
  canonicalAssignmentConfiguration,
} from '../../src/contracts/assignmentParameters';
import { isCompatibleAuthoringPreviewReady } from '../../src/features/assignments/calcuraPreviewTarget';
import { assignmentAuthoringIdentity } from '../../src/contracts/assignmentAuthoringIdentity';
describe('Calcura-owned Milestone 2 intent', () => {
  it('validates every projected tuple against each eligible binding', () => {
    let count = 0;
    for (const variant of assignmentParameterCatalog.variants)
      for (const row of variant.tuples) {
        const value = {
          schemaVersion: 1,
          constructorRevision: 'm2.2',
          variant: variant.id,
          parameters: Object.fromEntries(
            variant.fields.map((f, i) => [f.key, row[i]]),
          ),
        };
        for (const b of variant.bindings)
          expect(
            validateAssignmentConfiguration(b.activityKey, b.profile, value).ok,
          ).toBe(true);
        count++;
      }
    expect(count).toBe(12562);
  });
  it('rejects unexpected fields, types, profiles, revision and invalid bounds', () => {
    const good = {
      schemaVersion: 1 as const,
      constructorRevision: 'm2.2' as const,
      variant: 'proper-definite.constant',
      parameters: { constant: 1, lower: 0, upper: 1 },
    };
    expect(
      validateAssignmentConfiguration('guided.definite.v2', 'beginner', good)
        .ok,
    ).toBe(true);
    for (const invalid of [
      { ...good, answer: 0 },
      { ...good, schemaVersion: 2 },
      { ...good, constructorRevision: 'm1.1' },
      { ...good, parameters: { ...good.parameters, upper: 0 } },
      { ...good, parameters: { ...good.parameters, lower: '0' } },
      { ...good, parameters: { ...good.parameters, bogus: 1 } },
    ])
      expect(
        validateAssignmentConfiguration(
          'guided.definite.v2',
          'beginner',
          invalid,
        ).ok,
      ).toBe(false);
    expect(
      validateAssignmentConfiguration('guided.definite.v2', 'advanced', good)
        .ok,
    ).toBe(false);
    expect(canonicalAssignmentConfiguration(good)).toBe(
      canonicalAssignmentConfiguration({
        variant: good.variant,
        parameters: { upper: 1, constant: 1, lower: 0 },
        constructorRevision: good.constructorRevision,
        schemaVersion: good.schemaVersion,
      }),
    );
    expect(canonicalAssignmentConfiguration(good)).toBe(
      canonicalAssignmentConfiguration({
        ...good,
        parameters: { upper: 1, lower: 0, constant: 1 },
      }),
    );
  });
  it('pins the answer-key/configured-preview handshake, refusing forged or stale hosts', () => {
    const ready = {
      version: 3,
      type: 'calcura-classroom-problem-preview-ready',
      clientContract: 3,
      resolverRevision: assignmentAuthoringIdentity.revision,
      resolverSha256: assignmentAuthoringIdentity.resolverSha256,
      parameterSha256: assignmentAuthoringIdentity.parameterSha256,
    };
    expect(isCompatibleAuthoringPreviewReady(ready)).toBe(true);
    for (const bad of [
      { ...ready, extra: true },
      { ...ready, version: 2 },
      { ...ready, clientContract: 2 },
      { ...ready, resolverRevision: 'm1.1' },
      { ...ready, resolverSha256: '0'.repeat(64) },
      { ...ready, parameterSha256: '0'.repeat(64) },
    ])
      expect(isCompatibleAuthoringPreviewReady(bad)).toBe(false);
  });
});

// Concrete authoring behavior, not a language-analysis or solver replacement.
import { createElement } from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { vi } from 'vitest';
import { AssignmentParameterEditor } from '../../src/features/assignments/AssignmentParameterEditor';
it('identifies incompatible coefficient fields without saving, and restores saved parameters', () => {
  const v = assignmentParameterCatalog.variants.find(
    (v) => v.id === 'improperInfinitePower',
  )!;
  const parameters = Object.fromEntries(
    v.fields.map((f, i) => [f.key, v.tuples[0]![i]!]),
  );
  const configuration = {
    schemaVersion: 1 as const,
    constructorRevision: 'm2.2' as const,
    variant: v.id,
    parameters,
  };
  const item = {
    id: '11111111-1111-4111-8111-111111111111',
    assignment_id: '22222222-2222-4222-8222-222222222222',
    position: 0,
    activity_contract_version: 2,
    activity_key: 'guided.improperInfinitePower.v2',
    practice_mode: 'guided',
    problem_count: 1,
    generation_spec_version: 2,
    generation_revision: 'm2.2',
    required_client_contract: 3,
    difficulty_profile: 'intermediate',
    variant_policy: 'same_for_all',
    generation_seed: '33333333-3333-4333-8333-333333333333',
    created_at: '2026-12-03T00:00:00Z',
    updated_at: '2026-12-03T00:00:00Z',
  };
  const slot = {
    id: '44444444-4444-4444-8444-444444444444',
    assignment_item_id: item.id,
    position: 0,
    source_ordinal: 1,
    locked: false,
    regeneration_seed: null,
    slot_spec_version: 1 as const,
    configuration,
    created_at: item.created_at,
    updated_at: item.updated_at,
  };
  const saved = vi.fn(),
    preview = vi.fn(),
    cancel = vi.fn(),
    changed = vi.fn();
  render(
    createElement(AssignmentParameterEditor, {
      item,
      slot,
      onSaved: saved,
      onPreview: preview,
      onCancel: cancel,
      onDraftChange: changed,
    }),
  );
  fireEvent.change(screen.getByLabelText('Coefficient denominator'), {
    target: { value: '2' },
  });
  expect(screen.getByRole('alert').textContent).toContain(
    'Coefficient numerator',
  );
  expect(screen.getByRole('alert').textContent).toContain(
    'Coefficient denominator',
  );
  expect(
    screen.getByRole('button', { name: 'Save configuration' }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Preview changes' }));
  expect(preview).not.toHaveBeenCalled();
  expect(saved).not.toHaveBeenCalled();
  expect(configuration.parameters.denominator).toBe(1);
  fireEvent.click(screen.getByRole('button', { name: 'Reset to saved' }));
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel configuration' }));
  expect(cancel).toHaveBeenCalledOnce();
  cleanup();
});
