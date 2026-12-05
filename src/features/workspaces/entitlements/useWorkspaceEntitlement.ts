import { useWorkspace } from '../useWorkspace';
import {
  useWorkspaceEntitlementLoader,
  type WorkspaceEntitlementState,
} from './useWorkspaceEntitlementLoader';

export type { WorkspaceEntitlementState };

export function useWorkspaceEntitlement(
  workspaceIdOverride?: string,
): WorkspaceEntitlementState {
  const {
    workspace,
    loading: workspaceLoading,
    entitlement: sharedEntitlement,
  } = useWorkspace();
  const useShared =
    workspaceIdOverride === undefined && sharedEntitlement !== undefined;
  const local = useWorkspaceEntitlementLoader(
    useShared ? null : (workspaceIdOverride ?? workspace?.id ?? null),
    useShared ? false : workspaceLoading && workspaceIdOverride === undefined,
  );
  return useShared ? sharedEntitlement : local;
}
