import React from 'react';
import { css } from '@emotion/css';
import { dateTimeFormat, GrafanaTheme2 } from '@grafana/data';
import { Alert, Badge, BadgeColor, RadioButtonGroup, useStyles2 } from '@grafana/ui';
import { OUTCOME_LABEL } from '../api';

export const HOURS_OPTIONS = [
  { label: '1h', value: 1 },
  { label: '6h', value: 6 },
  { label: '24h', value: 24 },
  { label: '7d', value: 168 },
  { label: '30d', value: 720 },
];

export function HoursPicker({ value, onChange }: { value: number; onChange: (h: number) => void }) {
  return <RadioButtonGroup size="sm" options={HOURS_OPTIONS} value={value} onChange={onChange} />;
}

export function when(v?: string | null): string {
  return v ? dateTimeFormat(v, { format: 'YYYY-MM-DD HH:mm:ss' }) : '-';
}

const OUTCOME_COLOR: Record<string, BadgeColor> = {
  verified: 'green',
  uncertain: 'orange',
  diagnosis: 'blue',
  other: 'purple',
};

export function OutcomeBadge({ outcome }: { outcome: string }) {
  return <Badge color={OUTCOME_COLOR[outcome] ?? 'darkgrey'} text={OUTCOME_LABEL[outcome] ?? outcome} />;
}

export function LoadError({ error }: { error?: string }) {
  if (!error) {
    return null;
  }
  return (
    <Alert severity="error" title="Falha ao consultar o Remediator">
      {error}. Confira a URL e o token em Administracao &gt; Plugins &gt; Remediator.
    </Alert>
  );
}

export function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) {
  const s = useStyles2(getStyles);
  return (
    <div className={s.stat}>
      <div className={s.value} style={tone ? { color: tone } : undefined}>
        {value}
      </div>
      <div className={s.label}>{label}</div>
    </div>
  );
}

const getStyles = (theme: GrafanaTheme2) => ({
  stat: css({
    background: theme.colors.background.secondary,
    border: `1px solid ${theme.colors.border.weak}`,
    borderRadius: theme.shape.radius.default,
    padding: theme.spacing(2),
    minWidth: 160,
    flex: 1,
  }),
  value: css({ fontSize: theme.typography.h2.fontSize, fontWeight: theme.typography.fontWeightMedium }),
  label: css({ color: theme.colors.text.secondary }),
});
