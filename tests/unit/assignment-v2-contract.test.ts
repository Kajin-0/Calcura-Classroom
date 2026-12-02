import { isCompatibleCalcuraPreviewReady } from '../../src/features/assignments/calcuraPreviewTarget';
import { assignmentCurriculumIdentity } from '../../src/contracts/assignmentCurriculumIdentity';
import { describe, it, expect } from 'vitest';
import {
  assignmentActivities,
  isSupportedAssignmentDifficulty,
  getAssignmentActivity,
} from '../../src/contracts/assignmentActivities';
import { assignmentCurriculumV2 } from '../../src/contracts/assignmentCurriculumCatalog';

describe('modern assignment contract', () => {
  it('keeps all six legacy activities beside 32 Guided and 37 independent families', () => {
    expect(
      assignmentActivities.filter((a) => a.contractVersion === 1),
    ).toHaveLength(6);
    expect(
      assignmentActivities.filter((a) => a.practiceMode === 'guided'),
    ).toHaveLength(32);
    expect(
      assignmentActivities.filter((a) => a.practiceMode === 'freeplay'),
    ).toHaveLength(37);
    expect(new Set(assignmentActivities.map((a) => a.key)).size).toBe(75);
    expect(
      assignmentCurriculumV2.activities
        .filter((a) => a.practiceMode === 'guided')
        .reduce((n, a) => n + a.difficultyProfiles.length, 0),
    ).toBe(43);
  });
  it('has no invented Free Play difficulty or Guided-only improper Free Play route', () => {
    for (const a of assignmentActivities.filter(
      (a) => a.practiceMode === 'freeplay',
    )) {
      expect(a.difficultyProfiles).toEqual(['auto']);
      expect(isSupportedAssignmentDifficulty(a.key, 'advanced')).toBe(false);
      expect(a.key).not.toContain('improperEndpoint');
    }
  });
  it('enforces improper difficulty exclusivity and an explicit compatible client revision', () => {
    expect(
      isSupportedAssignmentDifficulty(
        'guided.improperEndpoint.v2',
        'intermediate',
      ),
    ).toBe(true);
    expect(
      isSupportedAssignmentDifficulty('guided.improperEndpoint.v2', 'beginner'),
    ).toBe(false);
    expect(
      isSupportedAssignmentDifficulty(
        'guided.improperInterior.v2',
        'intermediate',
      ),
    ).toBe(false);
    for (const a of assignmentActivities.filter(
      (a) => a.contractVersion === 2,
    )) {
      expect(a.requiredClientContract).toBe(2);
      expect(a.generationRevision).toBe('m1.1');
      expect(a.difficultyProfiles.length).toBeGreaterThan(0);
    }
    expect(getAssignmentActivity('guided.unknown.v2')).toBeUndefined();
  });
});

describe('source-bound preview readiness', () => {
  const ready = {
    version: 2,
    type: 'calcura-classroom-problem-preview-ready',
    clientContract: 2,
    resolverRevision: assignmentCurriculumIdentity.resolverRevision,
    catalogSha256: assignmentCurriculumIdentity.catalogSha256,
    resolverSha256: assignmentCurriculumIdentity.resolverSha256,
  };
  it('requires the complete supported contract', () => {
    expect(isCompatibleCalcuraPreviewReady(ready)).toBe(true);
  });
  it('rejects missing, forged, stale and extra fields', () => {
    for (const key of Object.keys(ready)) {
      const missing = { ...ready } as Record<string, unknown>;
      delete missing[key];
      expect(isCompatibleCalcuraPreviewReady(missing)).toBe(false);
      expect(
        isCompatibleCalcuraPreviewReady({ ...ready, [key]: 'forged' }),
      ).toBe(false);
    }
    expect(
      isCompatibleCalcuraPreviewReady({ ...ready, extra: 'unexpected' }),
    ).toBe(false);
  });
});
