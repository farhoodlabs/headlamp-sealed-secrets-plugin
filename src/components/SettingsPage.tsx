import { K8s, PluginSettingsDetailsProps } from '@kinvolk/headlamp-plugin/lib';
import {
  EmptyContent,
  NameValueTable,
  SectionBox,
} from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import { Button, MenuItem, TextField, Typography } from '@mui/material';
import React from 'react';
import { useMessages } from '../hooks/useMessages';
import { DEFAULT_CONFIG, PluginSettings, resolveConfig } from '../lib/config';
import { Message } from '../lib/messages';
import { isValidDnsLabel } from '../lib/validators';
import { ControllerConfig } from '../types';
import { ControllerStatus } from './ControllerStatus';

const INVALID_NAME = 'Lowercase letters, digits and "-" only (at most 63 characters)';

const FIELDS: { field: keyof ControllerConfig; label: Message; help: Message }[] = [
  {
    field: 'controllerName',
    label: 'Controller service name',
    help: 'Name of the Service of the Sealed Secrets controller',
  },
  {
    field: 'controllerNamespace',
    label: 'Controller namespace',
    help: 'Namespace of that Service',
  },
];

/**
 * Settings page of the plugin.
 *
 * Headlamp saves the entire object. Keep incomplete edits here and pass only
 * valid pairs to the host. Cancel and Save both unmount this component.
 */
export function SettingsPage({ data, onDataChange }: PluginSettingsDetailsProps) {
  const t = useMessages();
  const settings = data as PluginSettings | undefined;
  const initial = React.useRef(settings);
  const [drafts, setDrafts] = React.useState<Record<string, ControllerConfig>>({});
  const clusters = Object.keys(K8s.useClustersConf() ?? {});
  const [selected, setSelected] = React.useState<string>();
  const cluster = selected ?? clusters[0];

  if (!cluster) return <EmptyContent>{t('No clusters are configured.')}</EmptyContent>;

  const draft = drafts[cluster] ?? resolveConfig(settings, cluster);
  const isValid = FIELDS.every(({ field }) => isValidDnsLabel(draft[field]));

  function update(config: ControllerConfig) {
    const next = { ...drafts, [cluster]: config };
    setDrafts(next);
    const valid = Object.fromEntries(
      Object.entries(next).filter(([, pair]) =>
        FIELDS.every(({ field }) => isValidDnsLabel(pair[field]))
      )
    );
    const saved = initial.current;
    onDataChange?.(
      Object.keys(valid).length
        ? { ...saved, clusters: { ...saved?.clusters, ...valid } }
        : saved ?? {}
    );
  }

  return (
    <SectionBox title={t('Sealed Secrets Controller')}>
      <Typography paragraph color="text.secondary">
        {t(
          'Where the plugin finds the Sealed Secrets controller. This is saved in your browser, separately for every cluster.'
        )}
      </Typography>
      <NameValueTable
        rows={[
          {
            name: t('Cluster'),
            value: (
              <TextField
                select
                fullWidth
                size="small"
                value={cluster}
                onChange={event => setSelected(event.target.value)}
                inputProps={{ 'aria-label': t('Cluster') }}
              >
                {clusters.map(name => (
                  <MenuItem key={name} value={name}>
                    {name}
                  </MenuItem>
                ))}
              </TextField>
            ),
          },
          ...FIELDS.map(({ field, label, help }) => ({
            name: t(label),
            value: (
              <TextField
                fullWidth
                size="small"
                value={draft[field]}
                onChange={event => update({ ...draft, [field]: event.target.value.trim() })}
                error={!isValidDnsLabel(draft[field])}
                helperText={t(isValidDnsLabel(draft[field]) ? help : INVALID_NAME)}
                inputProps={{ 'aria-label': t(label) }}
              />
            ),
          })),
          {
            name: t('Status'),
            value: isValid ? (
              <ControllerStatus cluster={cluster} config={draft} />
            ) : (
              t('Invalid settings are not used')
            ),
          },
        ]}
      />
      <Button onClick={() => update(DEFAULT_CONFIG)} sx={{ mt: 2 }}>
        {t('Reset to defaults')}
      </Button>
    </SectionBox>
  );
}
