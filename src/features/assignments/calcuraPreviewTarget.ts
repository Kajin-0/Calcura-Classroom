import { assignmentAuthoringIdentity } from '../../contracts/assignmentAuthoringIdentity';
import { assignmentCurriculumIdentity } from '../../contracts/assignmentCurriculumIdentity';
export interface CalcuraPreviewTarget {
  appUrl: string;
  origin: string;
}

export function resolveCalcuraPreviewTarget(env: {
  VITE_CALCURA_APP_URL?: string;
  VITE_CALCURA_APP_ORIGIN?: string;
}): CalcuraPreviewTarget | null {
  const value =
    env.VITE_CALCURA_APP_URL?.trim() || env.VITE_CALCURA_APP_ORIGIN?.trim();
  if (!value) return null;

  try {
    const configured = new URL(value);
    if (
      (configured.protocol !== 'http:' && configured.protocol !== 'https:') ||
      configured.username ||
      configured.password ||
      configured.search ||
      configured.hash ||
      (configured.protocol !== 'https:' &&
        configured.hostname !== 'localhost' &&
        configured.hostname !== '127.0.0.1')
    ) {
      return null;
    }

    const appPath = configured.pathname.endsWith('/')
      ? configured.pathname
      : `${configured.pathname}/`;
    const preview = new URL(appPath, configured.origin);
    preview.searchParams.set('classroomProblemPreview', '1');
    return { appUrl: preview.toString(), origin: configured.origin };
  } catch {
    return null;
  }
}

/** A matching screen is not sufficient: the actual intent/resolver contract must match. */
export function isCompatibleCalcuraPreviewReady(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const data = value as Record<string, unknown>;
  const keys = [
    'version',
    'type',
    'clientContract',
    'resolverRevision',
    'catalogSha256',
    'resolverSha256',
  ];
  return (
    Object.keys(data).length === keys.length &&
    keys.every((key) => Object.hasOwn(data, key)) &&
    data.version === 2 &&
    data.type === 'calcura-classroom-problem-preview-ready' &&
    data.clientContract ===
      assignmentCurriculumIdentity.requiredClientContract &&
    data.resolverRevision === assignmentCurriculumIdentity.resolverRevision &&
    data.catalogSha256 === assignmentCurriculumIdentity.catalogSha256 &&
    data.resolverSha256 === assignmentCurriculumIdentity.resolverSha256
  );
}

export function isCompatibleAuthoringPreviewReady(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const d = value as Record<string, unknown>;
  const expected = {
    version: 3,
    type: 'calcura-classroom-problem-preview-ready',
    clientContract: 3,
    resolverRevision: assignmentAuthoringIdentity.revision,
    resolverSha256: assignmentAuthoringIdentity.resolverSha256,
    parameterSha256: assignmentAuthoringIdentity.parameterSha256,
  };
  return (
    Object.keys(d).length === Object.keys(expected).length &&
    Object.entries(expected).every(([k, v]) => d[k] === v)
  );
}
