// Generated from Calcura; do not edit mathematical validation here.
import catalog from './assignmentParameterCatalog.json';
export interface AssignmentConfiguration {
  schemaVersion: 1;
  constructorRevision: 'm2.2';
  variant: string;
  parameters: Record<string, string | number | boolean>;
}
export const assignmentParameterCatalog = catalog;
const object = (x: unknown): x is Record<string, unknown> =>
  !!x && typeof x === 'object' && !Array.isArray(x);
const keys = (x: Record<string, unknown>, expected: string[]) =>
  Object.keys(x).length === expected.length &&
  expected.every((k) => Object.hasOwn(x, k));
/** The teacher and database use projections from this same exact finite catalog. */
export function validateAssignmentConfiguration(
  activityKey: string,
  profile: string,
  value: unknown,
):
  | { ok: true; value: AssignmentConfiguration }
  | { ok: false; field: string; message: string } {
  const fail = (field: string, message: string) => ({
    ok: false as const,
    field,
    message,
  });
  if (
    !object(value) ||
    !keys(value, [
      'schemaVersion',
      'constructorRevision',
      'variant',
      'parameters',
    ])
  )
    return fail('configuration', 'Unknown or missing configuration fields.');
  if (value.schemaVersion !== 1 || value.constructorRevision !== 'm2.2')
    return fail(
      'configuration',
      'This configuration needs a compatible Calcura version.',
    );
  const variant = catalog.variants.find(
    (v) =>
      v.id === value.variant &&
      v.bindings.some(
        (b) => b.activityKey === activityKey && b.profile === profile,
      ),
  );
  if (!variant)
    return fail(
      'variant',
      'This structure is unavailable for the selected activity and difficulty.',
    );
  if (
    !object(value.parameters) ||
    !keys(
      value.parameters,
      variant.fields.map((f) => f.key),
    )
  )
    return fail('parameters', 'Unknown or missing mathematical parameters.');
  const parameters = value.parameters;
  for (const f of variant.fields)
    if (!(f.values as unknown[]).some((v) => v === parameters[f.key]))
      return fail(
        f.key,
        `Choose a supported value for ${f.label.toLowerCase()}.`,
      );
  if (
    !variant.tuples.some((row) =>
      row.every((v, i) => v === parameters[variant.fields[i]!.key]),
    )
  )
    return fail(
      'parameters',
      'These values cannot be combined. Choose a supported interval or parameter combination.',
    );
  return { ok: true, value: value as unknown as AssignmentConfiguration };
}
export function canonicalAssignmentConfiguration(
  value: AssignmentConfiguration,
): string {
  return JSON.stringify({
    schemaVersion: value.schemaVersion,
    constructorRevision: value.constructorRevision,
    variant: value.variant,
    parameters: Object.fromEntries(
      Object.keys(value.parameters)
        .sort()
        .map((k) => [k, value.parameters[k]]),
    ),
  });
}
