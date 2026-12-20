import React, { useMemo, useState } from 'react';
import { config, PluginPage } from '@grafana/runtime';
import {
  Alert,
  Badge,
  Button,
  Card,
  Column,
  ConfirmModal,
  InteractiveTable,
  LoadingPlaceholder,
  Stack,
  Text,
  TextArea,
} from '@grafana/ui';
import { Approval, decide, errorMessage, get } from '../api';
import { LoadError, when } from '../components/Common';
import { useLoad } from '../hooks/useLoad';
import { testIds } from '../components/testIds';

// InteractiveTable exige colunas estaveis entre renders.
const COLUMNS: Array<Column<Approval>> = [
  { id: 'decided_at', header: 'Decidido', cell: ({ row }) => when(row.original.decided_at) },
  { id: 'alert', header: 'Alerta' },
  {
    id: 'workload',
    header: 'Workload',
    cell: ({ row }) => `${row.original.namespace}/${row.original.workload || row.original.pod}`,
  },
  { id: 'option_key', header: 'Opcao' },
  {
    id: 'status',
    header: 'Estado',
    cell: ({ row }) => (
      <Badge
        color={row.original.status === 'executed' ? 'green' : row.original.status === 'rejected' ? 'darkgrey' : 'red'}
        text={row.original.status}
      />
    ),
  },
  { id: 'decided_by', header: 'Por' },
  { id: 'decision_note', header: 'Nota' },
];

type Pending = { approval: Approval; decision: 'approve' | 'reject' };

export default function Approvals() {
  const list = useLoad(() => get<{ approvals: Approval[] }>('/approvals'), []);
  const [pending, setPending] = useState<Pending>();
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  // O backend repete a checagem; aqui so evita mostrar botoes inuteis.
  const canDecide = ['Editor', 'Admin'].includes(config.bootData.user.orgRole);

  const items = useMemo(() => list.value?.approvals ?? [], [list.value]);
  const open = useMemo(() => items.filter((a) => a.status === 'pending'), [items]);
  const done = useMemo(() => items.filter((a) => a.status !== 'pending'), [items]);

  const confirm = async () => {
    if (!pending) {
      return;
    }
    const { approval, decision } = pending;
    setPending(undefined);
    try {
      const res = await decide(approval.id, decision, note);
      setMessage({
        ok: res.status !== 'failed',
        text: `Aprovacao ${approval.id}: ${res.status}. ${res.decision_note ?? ''}`,
      });
    } catch (e) {
      setMessage({ ok: false, text: errorMessage(e) });
    }
    setNote('');
    list.reload();
  };

  return (
    <PluginPage
      actions={
        <Button variant="secondary" icon="sync" onClick={list.reload}>
          Atualizar
        </Button>
      }
    >
      <div data-testid={testIds.approvals.container}>
        <LoadError error={list.error} />
        {message && (
          <Alert
            severity={message.ok ? 'success' : 'error'}
            title={message.ok ? 'Decisao registrada' : 'Falha'}
            onRemove={() => setMessage(undefined)}
          >
            {message.text}
          </Alert>
        )}
        {list.loading && !list.value ? (
          <LoadingPlaceholder text="Carregando..." />
        ) : (
          <Stack direction="column" gap={3}>
            <Text element="h3">Pendentes ({open.length})</Text>
            {open.length === 0 && <Text color="secondary">Nenhuma acao aguardando aprovacao.</Text>}
            {open.map((a) => (
              <Card key={a.id}>
                <Card.Heading>{a.summary || a.option_key}</Card.Heading>
                <Card.Meta>
                  {[
                    a.alert,
                    `${a.cluster}/${a.namespace}/${a.workload || a.pod}`,
                    `opcao ${a.option_key}`,
                    when(a.created_at),
                  ]}
                </Card.Meta>
                {a.diagnosis && <Card.Description>{a.diagnosis}</Card.Description>}
                {canDecide && (
                  <Card.Actions>
                    <Button icon="check" onClick={() => setPending({ approval: a, decision: 'approve' })}>
                      Aprovar e executar
                    </Button>
                    <Button
                      variant="destructive"
                      icon="times"
                      onClick={() => setPending({ approval: a, decision: 'reject' })}
                    >
                      Rejeitar
                    </Button>
                  </Card.Actions>
                )}
              </Card>
            ))}
            {!canDecide && open.length > 0 && (
              <Alert severity="info" title="Somente leitura">
                Seu papel no Grafana nao permite decidir aprovacoes. Necessario Editor ou Admin.
              </Alert>
            )}
            <Text element="h3">Historico</Text>
            <InteractiveTable getRowId={(r) => r.id} data={done} columns={COLUMNS} />
          </Stack>
        )}
        <ConfirmModal
          isOpen={!!pending}
          title={pending?.decision === 'approve' ? 'Aprovar e executar acao' : 'Rejeitar acao'}
          body={
            <Stack direction="column" gap={1}>
              <Text>
                {pending?.decision === 'approve'
                  ? `A acao "${pending?.approval.option_key}" sera executada agora no cluster ${pending?.approval.cluster}.`
                  : 'A acao nao sera executada.'}
              </Text>
              <TextArea
                placeholder="Nota (opcional, vai para a auditoria)"
                value={note}
                onChange={(e) => setNote(e.currentTarget.value)}
              />
            </Stack>
          }
          confirmText={pending?.decision === 'approve' ? 'Aprovar' : 'Rejeitar'}
          confirmVariant={pending?.decision === 'approve' ? 'primary' : 'destructive'}
          onConfirm={confirm}
          onDismiss={() => setPending(undefined)}
        />
      </div>
    </PluginPage>
  );
}
