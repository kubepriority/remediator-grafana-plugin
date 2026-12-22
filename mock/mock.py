# Mock da API da console do Remediator para desenvolvimento e revisao do
# plugin. Dados ficticios; token fixo mock-token. Nao usar em producao.
import json, datetime as dt
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
TOKEN = 'mock-token'
now = dt.datetime.now(dt.timezone.utc)
iso = lambda m: (now - dt.timedelta(minutes=m)).isoformat()
items = [dict(id=f'inc-{n}', ns='demo', alert_name='KubePodCrashLooping' if n % 2 else 'HighLatency', workload=f'api-{n}', received_at=iso(30*n+5),
              ended_at=None if n < 2 else iso(30*n), state='diagnosed', tenant='acme', env='demo', cluster='poc', action_op='restart' if n % 3 == 0 else '',
              action_result='success', action_rollback='', action_verified=n % 3 == 0, outcome='verified' if n % 3 == 0 else 'other' if n == 7 else 'diagnosis', cost=0.02, duration=40) for n in range(8)]
approvals = [dict(id='apr-1', incident_id='inc-1', cluster='poc', namespace='demo', workload='api-1', alert='KubePodCrashLooping', option_key='restart',
                  summary='Reiniciar deployment api-1', diagnosis='OOMKilled recorrente', status='pending', created_at=iso(10))]
seen = []
class H(BaseHTTPRequestHandler):
    def send(self, code, obj):
        b = json.dumps(obj).encode(); self.send_response(code); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(b)
    def auth(self):
        seen.append((self.command, self.path, self.headers.get('Authorization')))
        if self.headers.get('Authorization') != 'Bearer ' + TOKEN:
            self.send_response(401); self.end_headers(); self.wfile.write(b'nao autorizado'); return False
        return True
    def do_GET(self):
        p = self.path.split('?')[0]
        if p == '/_seen': return self.send(200, seen)
        if not self.auth(): return
        if p == '/console/me': return self.send(200, dict(id='grafana-plugin', name='grafana-plugin', role='operator', allowed_tenants=['acme']))
        if p == '/console/overview':
            return self.send(200, dict(cluster='poc', tenant='acme', env='demo', version='4.9.2', mode='approval', data=dict(at=now.isoformat(), matches=len(items),
                 buckets=[dict(bucket=23 - n, total=1, open=1 if n < 2 else 0, verified=1 if n % 3 == 0 else 0, diagnosis=0 if n % 3 == 0 or n == 7 else 1, uncertain=0, other=1 if n == 7 else 0, cost=0.02) for n in range(8)], items=items)))
        if p == '/console/audit':
            return self.send(200, dict(hours=24, count=len(items), total_cost_usd=0.16, items=[dict(at=i['received_at'], category='action' if i['action_op'] else 'incident', actor='remediator',
                 cluster='poc', namespace='demo', target=i['workload'], alert=i['alert_name'], operation=i['action_op'], outcome={'diagnosis': 'diagnosed', 'other': 'suppressed'}.get(i['outcome'], i['outcome']), detail='hipotese', incident_id=i['id'], cost_usd=0.02) for i in items]))
        if p == '/console/approvals': return self.send(200, dict(approvals=approvals))
        if p.startswith('/incidents/'):
            return self.send(200, dict(state='diagnosed', incident=dict(cluster='poc', tenant='acme', env='demo', namespace='demo', workload='api-1', started=iso(35)),
                 report=dict(mode='approval', model='mock', finding=dict(hypothesis='OOMKilled'), facts=[dict(id='F1', signal='restarts', detail='12 em 30 min')]),
                 summary=dict(diagnosis='Container excede limite de memoria', changes=['Aguardando aprovacao de restart'], status='pendente'), timeline=[dict(at=iso(34), kind='diagnosed', data={})]))
        self.send(404, {'message': 'nao encontrado'})
    def do_POST(self):
        if not self.auth(): return
        n = int(self.headers.get('Content-Length') or 0); body = json.loads(self.rfile.read(n) or b'{}')
        p = self.path
        if p.startswith('/console/approvals/apr-1/'):
            a = approvals[0]; a.update(status='executed' if p.endswith('approve') else 'rejected', decided_by='grafana-plugin', decision_note=body.get('note'), decided_at=now.isoformat())
            return self.send(200, a)
        self.send(404, {'message': 'nao encontrado'})
ThreadingHTTPServer(('0.0.0.0', 8099), H).serve_forever()
