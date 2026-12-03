import { getSupabaseClient } from '../../lib/supabase/client';
import {
  failure,
  mapClassroomError,
  type ServiceResult,
} from '../../lib/supabase/serviceResult';
import type { Json, Tables } from '../../types/database.generated';
import {
  validateAssignmentConfiguration,
  type AssignmentConfiguration,
} from '../../contracts/assignmentParameters';
import {
  parseAssignmentProblemSlots,
  type AssignmentProblemSlot,
} from './assignmentProblemSlotService';
import type { AssignmentItemSummary } from './assignmentService';

export async function configureAssignmentQuestion(
  item: AssignmentItemSummary,
  slot: AssignmentProblemSlot,
  configuration: AssignmentConfiguration,
): Promise<ServiceResult<AssignmentProblemSlot>> {
  const parsed = validateAssignmentConfiguration(
    item.activity_key,
    item.difficulty_profile ?? '',
    configuration,
  );
  if (!parsed.ok) return failure('invalid_mathematical_configuration');
  const client = getSupabaseClient();
  if (!client) return failure('not_configured');
  const { data, error } = await client.rpc('configure_assignment_question', {
    p_slot_id: slot.id,
    p_expected_updated_at: slot.updated_at,
    p_configuration: parsed.value as unknown as Json,
  });
  if (error) return { ok: false, error: mapClassroomError(error) };
  const rows = parseAssignmentProblemSlots(data);
  return rows?.length === 1
    ? { ok: true, value: rows[0]! }
    : failure('unexpected');
}
export async function replaceConfiguredQuestion(
  slot: AssignmentProblemSlot,
): Promise<ServiceResult<AssignmentProblemSlot>> {
  const client = getSupabaseClient();
  if (!client) return failure('not_configured');
  const { data, error } = await client.rpc(
    'replace_configured_assignment_question',
    { p_slot_id: slot.id, p_expected_updated_at: slot.updated_at },
  );
  if (error) return { ok: false, error: mapClassroomError(error) };
  const rows = parseAssignmentProblemSlots(data);
  return rows?.length === 1
    ? { ok: true, value: rows[0]! }
    : failure('unexpected');
}
export async function authorizeAnswerKey(
  itemId: string,
): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) return failure('not_configured');
  const { data, error } = await client.rpc('authorize_assignment_answer_key', {
    p_assignment_item_id: itemId,
  });
  return error
    ? { ok: false, error: mapClassroomError(error) }
    : { ok: true, value: data === true };
}
export type AssignmentTemplate = Omit<Tables<'assignment_templates'>, 'blocks'>;
export async function listAssignmentTemplates(
  workspaceId: string,
): Promise<ServiceResult<AssignmentTemplate[]>> {
  const client = getSupabaseClient();
  if (!client) return failure('not_configured');
  const { data, error } = await client
    .from('assignment_templates')
    .select(
      'id,workspace_id,name,title,template_spec_version,created_at,updated_at',
    )
    .eq('workspace_id', workspaceId)
    .order('name');
  return error
    ? { ok: false, error: mapClassroomError(error) }
    : { ok: true, value: data ?? [] };
}
export async function saveAssignmentTemplate(
  assignmentId: string,
  name: string,
): Promise<ServiceResult<string>> {
  const client = getSupabaseClient();
  if (!client) return failure('not_configured');
  const { data, error } = await client.rpc('save_assignment_template', {
    p_assignment_id: assignmentId,
    p_name: name.trim(),
  });
  return error
    ? { ok: false, error: mapClassroomError(error) }
    : { ok: true, value: data };
}
export async function renameAssignmentTemplate(
  template: AssignmentTemplate,
  name: string,
): Promise<ServiceResult<null>> {
  const client = getSupabaseClient();
  if (!client) return failure('not_configured');
  const { error } = await client.rpc('rename_assignment_template', {
    p_template_id: template.id,
    p_expected_updated_at: template.updated_at,
    p_name: name.trim(),
  });
  return error
    ? { ok: false, error: mapClassroomError(error) }
    : { ok: true, value: null };
}
export async function deleteAssignmentTemplate(
  template: AssignmentTemplate,
): Promise<ServiceResult<null>> {
  const client = getSupabaseClient();
  if (!client) return failure('not_configured');
  const { error } = await client.rpc('delete_assignment_template', {
    p_template_id: template.id,
    p_expected_updated_at: template.updated_at,
  });
  return error
    ? { ok: false, error: mapClassroomError(error) }
    : { ok: true, value: null };
}
export async function instantiateAssignmentTemplate(
  template: AssignmentTemplate,
  classId: string,
): Promise<ServiceResult<string>> {
  const client = getSupabaseClient();
  if (!client) return failure('not_configured');
  const { data, error } = await client.rpc('instantiate_assignment_template', {
    p_template_id: template.id,
    p_class_id: classId,
    p_expected_updated_at: template.updated_at,
  });
  return error
    ? { ok: false, error: mapClassroomError(error) }
    : { ok: true, value: data };
}
