import type { ActivityOriginator } from "@/lib/activity";

export interface AuditLogItem {
  id: string;
  type: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: string | null;
  parsedMetadata?: Record<string, unknown>;
  originator?: ActivityOriginator;
  createdAt: string;
  timestamp?: number;
  user: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  } | null;
  session: {
    id: string;
    title: string | null;
    state: string;
  } | null;
}

export interface AuditLogResponse {
  activities: AuditLogItem[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}
