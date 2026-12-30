import { Loader, StatusLabel } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import { Box, Typography } from '@mui/material';
import React from 'react';
import { useControllerHealth } from '../hooks/useControllerHealth';
import { useMessages } from '../hooks/useMessages';
import { controllerError } from '../lib/messages';
import { ControllerConfig } from '../types';

interface ControllerStatusProps {
  cluster: string;
  config: ControllerConfig;
}

export function ControllerStatus({ cluster, config }: ControllerStatusProps) {
  const t = useMessages();
  const health = useControllerHealth(cluster, config);

  if (!health) return <Loader title={t('Checking the controller')} size={20} noContainer />;

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }} role="status">
      <StatusLabel status={health.healthy ? 'success' : 'error'}>
        {t(health.healthy ? 'Healthy' : 'Not available')}
      </StatusLabel>
      <Typography variant="caption" color="text.secondary">
        {health.healthy ? `${health.latencyMs} ms` : controllerError(health.error, t)}
      </Typography>
    </Box>
  );
}
