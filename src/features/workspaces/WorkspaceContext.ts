import { createContext } from 'react';
import type { ClassroomError } from '../../lib/supabase/serviceResult';
import type { WorkspaceSummary } from './workspaceService';
import type { WorkspaceEntitlementState } from './entitlements/useWorkspaceEntitlement';

export interface WorkspaceContextValue {
  workspace: WorkspaceSummary | null;
  loading: boolean;
  error: ClassroomError | null;
  retry: () => void;
  entitlement?: WorkspaceEntitlementState;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(
  null,
);
