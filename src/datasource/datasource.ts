import {
  AnnotationSupport,
  DataQueryRequest,
  DataQueryResponse,
  DataSourceApi,
  DataSourceInstanceSettings,
  ScopedVars,
} from '@grafana/data';
import { getTemplateSrv } from '@grafana/runtime';
import { Approval, AuditEntry, errorMessage, get, Me, Overview, overviewHours } from '../api';
import { activityFrame, annotationFrame, approvalsFrame, auditFrame, incidentsFrame } from './frames';
import { ANNOTATION_CATEGORIES, DEFAULT_QUERY, RemediatorQuery } from './types';

// Data source somente frontend: as consultas passam pelo backend do app
// Remediator, que guarda URL e token. Por isso nao serve para Grafana Alerting.
export class DataSource extends DataSourceApi<RemediatorQuery> {
  annotations: AnnotationSupport<RemediatorQuery> = {
    getDefaultQuery: () => ({ queryType: 'audit', categories: ANNOTATION_CATEGORIES }),
  };

  constructor(settings: DataSourceInstanceSettings) {
    super(settings);
  }

  getDefaultQuery(): Partial<RemediatorQuery> {
    return DEFAULT_QUERY;
  }

  filterQuery(q: RemediatorQuery): boolean {
    return !q.hide;
  }

  async query(req: DataQueryRequest<RemediatorQuery>): Promise<DataQueryResponse> {
    const from = req.range.from.valueOf();
    const to = req.range.to.valueOf();
    const rangeHours = Math.max(1, Math.ceil((Date.now() - from) / 3600000));
    const isAnnotation = req.app === 'annotation';
    const data = await Promise.all(
      req.targets.filter((t) => !t.hide).map((t) => this.run(t, req.scopedVars, rangeHours, from, to, isAnnotation))
    );
    return { data };
  }

  private async run(
    t: RemediatorQuery,
    vars: ScopedVars,
    rangeHours: number,
    from: number,
    to: number,
    isAnnotation: boolean
  ) {
    const tpl = getTemplateSrv();
    const filters = {
      tenant: tpl.replace(t.tenant ?? '', vars),
      env: tpl.replace(t.env ?? '', vars),
      cluster: tpl.replace(t.cluster ?? '', vars),
    };
    const inRange = (v: string) => Date.parse(v) >= from && Date.parse(v) <= to;
    switch (t.queryType ?? 'audit') {
      case 'activity': {
        const hours = overviewHours(from);
        const ov = await get<Overview>('/overview', { hours, ...filters });
        return activityFrame(t.refId, ov.data.at, hours, ov.data.buckets, from, to);
      }
      case 'incidents': {
        const ov = await get<Overview>('/overview', { hours: overviewHours(from), ...filters });
        return incidentsFrame(
          t.refId,
          ov.data.items.filter((i) => inRange(i.received_at))
        );
      }
      case 'approvals': {
        const res = await get<{ approvals: Approval[] }>('/approvals', { status: t.status, tenant: filters.tenant });
        return approvalsFrame(t.refId, res.approvals);
      }
      default: {
        const res = await get<{ items: AuditEntry[] }>('/audit', { hours: Math.min(rangeHours, 2160), ...filters });
        const cats = t.categories?.length ? t.categories : isAnnotation ? ANNOTATION_CATEGORIES : [];
        const items = res.items.filter((i) => inRange(i.at) && (!cats.length || cats.includes(i.category)));
        return isAnnotation ? annotationFrame(t.refId, items) : auditFrame(t.refId, items);
      }
    }
  }

  async testDatasource() {
    try {
      const me = await get<Me>('/me');
      return { status: 'success', message: `Conectado ao Remediator como ${me.name} (${me.role})` };
    } catch (e) {
      return { status: 'error', message: `Falha: ${errorMessage(e)}. Configure o app Remediator primeiro.` };
    }
  }
}
