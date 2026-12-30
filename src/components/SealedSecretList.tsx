import { K8s } from '@kinvolk/headlamp-plugin/lib';
import { ActionButton, ResourceListView } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import React from 'react';
import { useMessages } from '../hooks/useMessages';
import { formatScope, SealedSecret } from '../lib/SealedSecretCRD';
import { CreateDialog } from './CreateDialog';
import { RequireSealedSecrets } from './RequireSealedSecrets';
import { SyncStatusLabel } from './SyncStatusLabel';

function CreateSealedSecretButton() {
  const t = useMessages();
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <ActionButton
        color="primary"
        description={t('Create Sealed Secret')}
        icon="mdi:plus-circle"
        onClick={() => setOpen(true)}
      />
      {/* Unmounted when closed, so that no plaintext stays behind. */}
      {open && <CreateDialog onClose={() => setOpen(false)} />}
    </>
  );
}

export function SealedSecretList() {
  const t = useMessages();
  const clusters = K8s.useSelectedClusters();
  // ResourceListView handles individual cluster failures, including missing CRDs.
  const list = (
    <ResourceListView
      id="sealed-secrets-list"
      title={t('Sealed Secrets')}
      resourceClass={SealedSecret}
      headerProps={{
        titleSideActions: [<CreateSealedSecretButton key={JSON.stringify(clusters)} />],
      }}
      columns={[
        'name',
        'namespace',
        'cluster',
        {
          id: 'keys',
          label: t('Encrypted Keys'),
          gridTemplate: 'min-content',
          getValue: item => item.encryptedKeys.length,
        },
        {
          id: 'scope',
          label: t('Scope'),
          filterVariant: 'multi-select',
          getValue: item => t(formatScope(item.scope)),
        },
        {
          id: 'sync-status',
          label: t('Sync Status'),
          filterVariant: 'multi-select',
          getValue: item => t(item.syncStatus),
          render: item => <SyncStatusLabel status={item.syncStatus} />,
        },
        'age',
      ]}
    />
  );
  return clusters.length > 1 ? list : <RequireSealedSecrets>{list}</RequireSealedSecrets>;
}
