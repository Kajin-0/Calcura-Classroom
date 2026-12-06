import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  FreePlayWorkDialog,
  FreePlayWorkSnapshotView,
} from '../../src/features/assignments/FreePlayWorkDialog';
import {
  decodeFreePlayWorkSnapshot,
  type AssignmentFreePlayWorkSnapshot,
} from '../../src/features/assignments/freePlayWorkService';
import * as freePlayWorkService from '../../src/features/assignments/freePlayWorkService';

describe('Teacher Pro submitted Free Play work rendering & safety', () => {
  const fullWork: AssignmentFreePlayWorkSnapshot = {
    schemaVersion: 1,
    expressions: ['\\int u^2 \\, du'],
    substitutions: [{ u: 'u = x^2 + 1', du: 'du = 2x \\, dx' }],
    textNotes: ['Factor 1/2 before integrating.\nRemember + C.'],
    diCharts: [
      {
        rows: [
          { sign: '+', d: 'x', i: 'e^x' },
          { sign: '-', d: '1', i: 'e^x' },
        ],
      },
    ],
    piecewiseNotes: [
      {
        lhs: 'f(x)',
        rows: [
          { expr: 'x^2', condition: 'x \\ge 0' },
          { expr: '-x^2', condition: 'x < 0' },
        ],
      },
    ],
    triangleNotes: [{ theta: '\\theta', a: 'x', b: '1', c: '\\sqrt{x^2+1}' }],
  };

  it('renders all six saved Free Play work categories read-only', () => {
    const { container } = render(<FreePlayWorkSnapshotView work={fullWork} />);
    expect(screen.getByText('Expressions')).toBeInTheDocument();
    expect(screen.getByText('Substitutions')).toBeInTheDocument();
    expect(screen.getByText('Text notes')).toBeInTheDocument();
    expect(screen.getByText('DI charts')).toBeInTheDocument();
    expect(screen.getByText('Piecewise expressions')).toBeInTheDocument();
    expect(screen.getByText('Triangle notes')).toBeInTheDocument();
    expect(
      screen.getByText(/Factor 1\/2 before integrating/),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('.katex').length).toBeGreaterThan(5);
  });

  it('prevents XSS and unsafe HTML/URLs in both math and text notes', () => {
    const hostileWork: AssignmentFreePlayWorkSnapshot = {
      schemaVersion: 1,
      expressions: [
        '<script>window.__xss=1</script> + \\href{javascript:alert(1)}{click}',
        '\\htmlStyle{background:url(javascript:alert(1))}{x} + \\includegraphics{evil.png}',
      ],
      substitutions: [
        { u: '<img src=x onerror=alert(1)>', du: '<svg onload=alert(1)>' },
      ],
      textNotes: ['<script>alert(1)</script><img src=x onerror=alert(1)>'],
      diCharts: [
        {
          rows: [
            {
              sign: '+',
              d: '\\url{javascript:alert(1)}',
              i: '<iframe src="javascript:alert(1)"></iframe>',
            },
          ],
        },
      ],
      piecewiseNotes: [
        {
          lhs: '<img src=x onerror=alert(1)>',
          rows: [{ expr: 'x', condition: '\\href{javascript:alert(1)}{x>0}' }],
        },
      ],
      triangleNotes: [
        {
          theta: '<script>alert(1)</script>',
          a: '\\htmlClass{evil}{a}',
          b: 'b',
          c: 'c',
        },
      ],
    };

    const { container } = render(
      <FreePlayWorkSnapshotView work={hostileWork} />,
    );
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull();
    for (const element of container.querySelectorAll('*')) {
      for (const attr of Array.from(element.attributes)) {
        expect(attr.name.toLowerCase().startsWith('on')).toBe(false);
        expect(attr.value.toLowerCase()).not.toContain('javascript:');
      }
    }
    expect(
      screen.getByText('<script>alert(1)</script><img src=x onerror=alert(1)>'),
    ).toBeInTheDocument();
  });

  it('rejects malformed, wrong-version, and bitmap image payloads during decode', () => {
    expect(decodeFreePlayWorkSnapshot(fullWork)).toEqual(fullWork);
    expect(
      decodeFreePlayWorkSnapshot({ ...fullWork, schemaVersion: 2 }),
    ).toBeNull();
    expect(
      decodeFreePlayWorkSnapshot({
        ...fullWork,
        expressions: ['data:image/png;base64,AAAA'],
      }),
    ).toBeNull();
    expect(
      decodeFreePlayWorkSnapshot({ ...fullWork, diCharts: [{ rows: [] }] }),
    ).toBeNull();
  });

  it('loads authorized student work, shows legacy/unavailable states, and closes on Escape', async () => {
    const spy = vi
      .spyOn(freePlayWorkService, 'getAssignmentStudentFreePlayWork')
      .mockResolvedValueOnce({
        ok: true,
        value: {
          schemaVersion: 1,
          assignmentId: 'a1',
          studentUserId: 's1',
          studentName: 'Ada Lovelace',
          results: [
            {
              resultId: 'r1',
              assignmentItemId: 'i1',
              itemPosition: 0,
              activityKey: 'freeplay.u-sub.v2',
              problemOrdinal: 1,
              outcome: 'correct',
              attempts: 1,
              surrenders: 0,
              timeSeconds: 42,
              submittedAt: '2026-12-06T12:00:00Z',
              workAvailability: 'saved',
              work: fullWork,
            },
            {
              resultId: 'r2',
              assignmentItemId: 'i1',
              itemPosition: 0,
              activityKey: 'freeplay.u-sub.v2',
              problemOrdinal: 2,
              outcome: 'correct',
              attempts: 1,
              surrenders: 0,
              timeSeconds: 20,
              submittedAt: '2026-12-06T12:01:00Z',
              workAvailability: 'none',
              work: null,
            },
            {
              resultId: 'r3',
              assignmentItemId: 'i1',
              itemPosition: 0,
              activityKey: 'freeplay.u-sub.v2',
              problemOrdinal: 3,
              outcome: 'surrendered',
              attempts: 3,
              surrenders: 1,
              timeSeconds: 55,
              submittedAt: '2026-12-06T12:02:00Z',
              workAvailability: 'unavailable',
              work: null,
            },
          ],
        },
      });
    const onClose = vi.fn();

    render(
      <FreePlayWorkDialog
        assignmentId="a1"
        studentUserId="s1"
        studentLabel="Ada"
        onClose={onClose}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    });
    expect(screen.getByText('Expressions')).toBeInTheDocument();
    expect(
      screen.getByText('No saved work was submitted for this problem.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Saved work is unavailable for this submission.'),
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});
