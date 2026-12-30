import { K8s, PluginSettingsDetailsProps } from '@kinvolk/headlamp-plugin/lib';
import {
  EmptyContent,
  NameValueTable,
  SectionBox,
} from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import { Button, MenuItem, TextField, Typography } from '@mui/material';
import React from 'react';
import { DEFAULT_CONFIG, PluginSettings, resolveConfig } from '../lib/config';
import { isValidDnsLabel } from '../lib/validators';
import { ControllerConfig } from '../types';
import { ControllerStatus } from './ControllerStatus';

const INVALID_NAME = 'Lowercase letters, digits and "-" only (at most 63 characters)';

const FIELDS: { field: keyof ControllerConfig; label: string; help: string }[] = [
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
 * Headlamp holds the draft (`data`), and stores it when the user presses its Save button.
 */
export function SettingsPage({ data, onDataChange }: PluginSettingsDetailsProps) {
  const settings = data as PluginSettings | undefined;
  const clusters = Object.keys(K8s.useClustersConf() ?? {});
  const [selected, setSelected] = React.useState<string>();
  const cluster = selected ?? clusters[0];

  if (!cluster) return <EmptyContent>No clusters are configured.</EmptyContent>;

  const saved = resolveConfig(settings, cluster);
  const draft = { ...saved, ...settings?.clusters?.[cluster] };
  const isValid = FIELDS.every(({ field }) => isValidDnsLabel(draft[field]));

  function update(config: ControllerConfig) {
    onDataChange?.({ ...settings, clusters: { ...settings?.clusters, [cluster]: config } });
  }

  return (
    <SectionBox title="Sealed Secrets Controller">
      <Typography paragraph color="text.secondary">
        Where the plugin finds the Sealed Secrets controller. This is saved in your browser,
        separately for every cluster.
      </Typography>
      <NameValueTable
        rows={[
          {
            name: 'Cluster',
            value: (
              <TextField
                select
                fullWidth
                size="small"
                value={cluster}
                onChange={event => setSelected(event.target.value)}
                inputProps={{ 'aria-label': 'Cluster' }}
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
            name: label,
            value: (
              <TextField
                fullWidth
                size="small"
                value={draft[field]}
                onChange={event => update({ ...draft, [field]: event.target.value.trim() })}
                error={!isValidDnsLabel(draft[field])}
                helperText={isValidDnsLabel(draft[field]) ? help : INVALID_NAME}
                inputProps={{ 'aria-label': label }}
              />
            ),
          })),
          {
            name: 'Status',
            value: isValid ? (
              <ControllerStatus cluster={cluster} config={draft} />
            ) : (
              'Invalid settings are not used'
            ),
          },
        ]}
      />
      <Button onClick={() => update(DEFAULT_CONFIG)} sx={{ mt: 2 }}>
        Reset to defaults
      </Button>
    </SectionBox>
  );
}
