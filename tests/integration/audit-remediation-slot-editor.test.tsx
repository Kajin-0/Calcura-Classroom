import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { assignmentParameterCatalog } from '../../src/contracts/assignmentParameters';
import { AssignmentProblemSlotEditor } from '../../src/features/assignments/AssignmentProblemSlotEditor';
import type { AssignmentItemSummary } from '../../src/features/assignments/assignmentService';
import {
  setAssignmentProblemSlotLocked,
  type AssignmentProblemSlot,
} from '../../src/features/assignments/assignmentProblemSlotService';
import {
  authorizeAnswerKey,
  configureAssignmentQuestion,
  replaceConfiguredQuestion,
} from '../../src/features/assignments/assignmentAuthoringService';

vi.mock('../../src/features/assignments/calcuraPreviewTarget', () => ({
  resolveCalcuraPreviewTarget: () => ({
    origin: 'https://calcura.study',
    appUrl: 'https://calcura.study/app/?classroomProblemPreview=1',
  }),
  isCompatibleCalcuraPreviewReady: () => true,
  isCompatibleAuthoringPreviewReady: () => true,
}));

vi.mock('../../src/features/assignments/assignmentProblemSlotService', () => ({
  regenerateAssignmentProblemSlot: vi.fn(),
  regenerateUnlockedAssignmentProblemSlots: vi.fn(),
  reorderAssignmentProblemSlots: vi.fn(),
  setAssignmentProblemSlotLocked: vi.fn(),
}));

vi.mock('../../src/features/assignments/assignmentAuthoringService', () => ({
  authorizeAnswerKey: vi.fn(),
  configureAssignmentQuestion: vi.fn(),
  replaceConfiguredQuestion: vi.fn(),
}));

const item: AssignmentItemSummary = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  assignment_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  position: 0,
  activity_contract_version: 2,
  practice_mode: 'guided',
  generation_revision: 'm2.2',
  required_client_contract: 3,
  activity_key: 'guided.power-rule.v2',
  problem_count: 2,
  generation_spec_version: 2,
  difficulty_profile: 'beginner',
  variant_policy: 'same_for_all',
  generation_seed: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  created_at: '2026-10-01T10:00:00Z',
  updated_at: '2026-10-01T10:00:00Z',
};

const makeSlots = (): AssignmentProblemSlot[] => [
  {
    id: '11111111-0000-4000-8000-000000000001',
    assignment_item_id: item.id,
    position: 0,
    source_ordinal: 1,
    regeneration_seed: null,
    locked: false,
    slot_spec_version: 1,
    configuration: null,
    created_at: '2026-10-01T10:00:00Z',
    updated_at: '2026-10-01T10:00:00Z',
  },
  {
    id: '22222222-0000-4000-8000-000000000002',
    assignment_item_id: item.id,
    position: 1,
    source_ordinal: 2,
    regeneration_seed: null,
    locked: false,
    slot_spec_version: 1,
    configuration: null,
    created_at: '2026-10-01T10:00:00Z',
    updated_at: '2026-10-01T10:00:00Z',
  },
];

function Harness({
  initial = makeSlots(),
}: {
  initial?: AssignmentProblemSlot[];
}) {
  const [slots, setSlots] = useState(initial);
  return (
    <AssignmentProblemSlotEditor
      item={item}
      slots={slots}
      onSlotsChange={setSlots}
      allowAnswerKey
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  vi.mocked(authorizeAnswerKey).mockResolvedValue({ ok: true, value: true });
});

describe('AUD-015 slot editor and preview dialog reliability', () => {
  it('omits closed-state Connecting text, labels Lock separately from Regenerate, and renders accurate active-view dialog header and in-dialog timeout', async () => {
    vi.useFakeTimers();
    let resolveLock:
      ((res: { ok: true; value: AssignmentProblemSlot }) => void) | undefined;
    vi.mocked(setAssignmentProblemSlotLocked).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLock = resolve;
        }),
    );

    render(<Harness />);

    // Closed dialog must NOT show "Connecting to Calcura preview…"
    expect(
      screen.queryByText('Connecting to Calcura preview…'),
    ).not.toBeInTheDocument();

    // Clicking Lock shows "Locking…" and must NOT turn Regenerate into "Regenerating…"
    const firstRow = screen.getAllByRole('listitem')[0]!;
    fireEvent.click(within(firstRow).getByRole('button', { name: 'Lock' }));
    expect(
      within(firstRow).getByRole('button', { name: 'Locking…' }),
    ).toBeDisabled();
    expect(
      within(firstRow).getByRole('button', { name: 'Regenerate' }),
    ).toBeDisabled();
    expect(
      within(firstRow).queryByRole('button', { name: 'Regenerating…' }),
    ).not.toBeInTheDocument();

    await act(async () => {
      resolveLock?.({
        ok: true,
        value: { ...makeSlots()[0]!, locked: true },
      });
    });

    // Opening student view shows "Student view · 1/2" heading and separate toggle button
    fireEvent.click(screen.getByRole('button', { name: 'Open student view' }));
    const dialog = document.querySelector('dialog.problem-preview-dialog')!;
    expect(dialog).toBeTruthy();
    expect(
      within(dialog as HTMLElement).getByText('Student view · 1/2'),
    ).toBeInTheDocument();
    expect(
      within(dialog as HTMLElement).getByRole('button', {
        name: 'Show worked answers',
      }),
    ).toBeInTheDocument();

    // Trigger iframe load and advance past 6s timeout -> error renders INSIDE <dialog>
    const iframe = within(dialog as HTMLElement).getByTitle(
      'Calcura preview for problem 1',
    );
    fireEvent.load(iframe);
    expect(
      within(dialog as HTMLElement).getByText('Connecting to Calcura preview…'),
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(6100);
    });
    expect(within(dialog as HTMLElement).getByRole('alert')).toHaveTextContent(
      /Calcura preview is unavailable/i,
    );
    expect(
      within(dialog as HTMLElement).getByRole('button', {
        name: 'Retry preview',
      }),
    ).toBeInTheDocument();
  });

  it('keeps conflicting mutations away from the parameter draft and cancels an armed regeneration', () => {
    const binding = assignmentParameterCatalog.variants[0]!.bindings[0]!;
    render(
      <AssignmentProblemSlotEditor
        item={{
          ...item,
          activity_key: binding.activityKey,
          difficulty_profile: binding.profile,
        }}
        slots={makeSlots()}
        onSlotsChange={vi.fn()}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Regenerate unlocked' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Edit mathematical parameters' }),
    );
    expect(
      screen.queryByRole('button', { name: 'Confirm regeneration' }),
    ).not.toBeInTheDocument();
    for (const name of [
      'Lock',
      'Regenerate',
      'Move down',
      'Regenerate unlocked',
    ]) {
      for (const button of screen.getAllByRole('button', { name }))
        expect(button).toBeDisabled();
    }
    expect(
      screen.getByRole('button', { name: 'Preview changes' }),
    ).toBeEnabled();
    fireEvent.click(
      screen.getByRole('button', { name: 'Cancel configuration' }),
    );
    expect(screen.getAllByRole('button', { name: 'Lock' })[0]).toBeEnabled();
  });

  it('shows key denial inside the dialog, and ignores double activation', async () => {
    vi.mocked(authorizeAnswerKey).mockResolvedValue({ ok: true, value: false });
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Open student view' }));
    const dialog = within(screen.getByRole('dialog'));
    const toggle = dialog.getByRole('button', { name: 'Show worked answers' });
    fireEvent.click(toggle);
    expect(toggle).toBeDisabled();
    fireEvent.click(toggle);
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Worked answers are unavailable.',
    );
    expect(authorizeAnswerKey).toHaveBeenCalledTimes(1);
    expect(toggle).toBeEnabled();
  });

  it('renegotiates after a late host mount without sending a question to a v1 frame', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Open student view' }));
    const frame = screen.getByTitle(
      'Calcura preview for problem 1',
    ) as HTMLIFrameElement;
    const send = vi.spyOn(frame.contentWindow!, 'postMessage');
    const ready = (
      origin: string,
      version: number,
      source = frame.contentWindow,
    ) =>
      fireEvent(
        window,
        new MessageEvent('message', {
          data: { type: 'calcura-classroom-problem-preview-ready', version },
          origin,
          source,
        }),
      );
    const host = 'https://calcura.study';
    fireEvent.load(frame);
    send.mockClear();
    ready('https://other.example', 1);
    ready(host, 1, window);
    ready(host, 2);
    expect(send).not.toHaveBeenCalled();
    ready(host, 1);
    expect(send).toHaveBeenCalledExactlyOnceWith(
      { version: 3, type: 'calcura-classroom-problem-preview-hello' },
      host,
    );
    ready(host, 3);
    expect(send).toHaveBeenLastCalledWith(
      expect.objectContaining({
        version: 3,
        type: 'calcura-classroom-problem-preview-request',
      }),
      host,
    );
    ready(host, 1);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('bounds a stalled load, a slot switch during connection and a missing render acknowledgment', () => {
    vi.useFakeTimers();
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Open student view' }));
    const dialog = within(screen.getByRole('dialog'));
    const timeout = () => {
      act(() => {
        vi.advanceTimersByTime(6100);
      });
      expect(dialog.getByRole('alert')).toHaveTextContent(
        /preview is unavailable/i,
      );
      fireEvent.click(dialog.getByRole('button', { name: 'Retry preview' }));
    };
    timeout();
    fireEvent.load(dialog.getByTitle('Calcura preview for problem 1'));
    fireEvent.click(
      dialog.getByRole('button', { name: 'Next preview question' }),
    );
    timeout();
    const frame = dialog.getByTitle(
      'Calcura preview for problem 2',
    ) as HTMLIFrameElement;
    fireEvent.load(frame);
    fireEvent(
      window,
      new MessageEvent('message', {
        data: { type: 'calcura-classroom-problem-preview-ready', version: 3 },
        origin: 'https://calcura.study',
        source: frame.contentWindow,
      }),
    );
    timeout();
  });

  it('announces explicit replacement copy when replacing a configured question and prevents dirty parameter leaks across slots', async () => {
    const sampleVariant = assignmentParameterCatalog.variants[0]!;
    const sampleBinding = sampleVariant.bindings[0]!;
    const paramItem: AssignmentItemSummary = {
      ...item,
      activity_key: sampleBinding.activityKey,
      difficulty_profile: sampleBinding.profile,
    };
    const sampleParams = Object.fromEntries(
      sampleVariant.fields.map((f, i) => [f.key, sampleVariant.tuples[0]![i]!]),
    );
    const configuredSlot: AssignmentProblemSlot = {
      ...makeSlots()[0]!,
      configuration: {
        schemaVersion: 1,
        constructorRevision: 'm2.2',
        variant: sampleVariant.id,
        parameters: sampleParams,
      },
    };
    vi.mocked(replaceConfiguredQuestion).mockResolvedValue({
      ok: true,
      value: {
        ...configuredSlot,
        configuration: null,
        updated_at: '2026-10-01T10:05:00Z',
      },
    });
    vi.mocked(configureAssignmentQuestion).mockResolvedValue({
      ok: true,
      value: configuredSlot,
    });

    function ParamHarness() {
      const [slots, setSlots] = useState<AssignmentProblemSlot[]>([
        configuredSlot,
        makeSlots()[1]!,
      ]);
      return (
        <AssignmentProblemSlotEditor
          item={paramItem}
          slots={slots}
          onSlotsChange={setSlots}
          allowAnswerKey
        />
      );
    }

    render(<ParamHarness />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Edit mathematical parameters' }),
    );
    expect(document.querySelector('.parameter-editor-fields')).toBeTruthy();

    // Dirtying a parameter blocks silent cross-slot switching
    const editableField = sampleVariant.fields.find(
      (f) => f.values.length > 1,
    )!;
    const altVal = editableField.values.find(
      (v) => v !== sampleParams[editableField.key],
    )!;
    fireEvent.change(screen.getByLabelText(editableField.label), {
      target: { value: JSON.stringify(altVal) },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Problem 2, unlocked' }),
    );
    expect(
      screen.getByText(/Save or cancel your edited mathematical parameters/i),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Preview · Problem 1' }),
    ).toBeVisible();

    fireEvent.click(
      screen.getByRole('button', { name: 'Replace with generated question' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirm replacement' }),
    );
    expect(
      await screen.findByText(
        'Saved parameters removed. Replaced with a generated question.',
      ),
    ).toBeVisible();
  });
});
