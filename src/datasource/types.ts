import { DataQuery } from '@grafana/schema';

export type QueryType = 'audit' | 'activity' | 'incidents' | 'approvals';

export interface RemediatorQuery extends DataQuery {
  queryType?: QueryType;
  // audit: incident, action, approval, review. Vazio = todas.
  categories?: string[];
  tenant?: string;
  env?: string;
  cluster?: string;
  status?: string;
}

export const DEFAULT_QUERY: Partial<RemediatorQuery> = { queryType: 'audit' };
export const ANNOTATION_CATEGORIES = ['action', 'approval'];
