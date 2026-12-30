import { StatusLabel } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import React from 'react';
import { useMessages } from '../hooks/useMessages';
import { SyncStatus } from '../lib/SealedSecretCRD';

const LABEL_STATUS = { Synced: 'success', 'Not Synced': 'error', Pending: '' } as const;

export function SyncStatusLabel({ status }: { status: SyncStatus }) {
  const t = useMessages();
  return <StatusLabel status={LABEL_STATUS[status]}>{t(status)}</StatusLabel>;
}
