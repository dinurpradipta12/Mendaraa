import { createContext, useContext } from 'react';
import type { ProjectRecord } from '../../core/document/schema';

export type WorkspaceAccessMode = 'admin' | 'client';

export interface WorkspacePortalContextValue {
  accessMode: WorkspaceAccessMode;
  handle: string;
  project: ProjectRecord | null;
  clientToken: string | null;
  lockClientSession: () => void;
  refreshProject: (next?: ProjectRecord) => void;
}

export const WorkspacePortalContext = createContext<WorkspacePortalContextValue | null>(null);

export function useWorkspacePortal(): WorkspacePortalContextValue | null {
  return useContext(WorkspacePortalContext);
}

const TOKEN_PREFIX = 'mendaraa_client_portal_token_v1:';

function normalizeTokenKey(handle: string): string {
  return `${TOKEN_PREFIX}${handle.trim().toLowerCase()}`;
}

export function readClientPortalToken(handle: string): string | null {
  if (typeof window === 'undefined' || !handle.trim()) return null;
  try {
    return window.sessionStorage.getItem(normalizeTokenKey(handle));
  } catch {
    return null;
  }
}

export function saveClientPortalToken(handle: string, token: string): void {
  if (typeof window === 'undefined' || !handle.trim()) return;
  try {
    window.sessionStorage.setItem(normalizeTokenKey(handle), token);
  } catch {
    // ignore storage errors
  }
}

export function clearClientPortalToken(handle: string): void {
  if (typeof window === 'undefined' || !handle.trim()) return;
  try {
    window.sessionStorage.removeItem(normalizeTokenKey(handle));
  } catch {
    // ignore storage errors
  }
}
