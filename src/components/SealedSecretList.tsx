import { ActionButton, ResourceListView } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import React from 'react';
import { formatScope, SealedSecret } from '../lib/SealedSecretCRD';
import { CreateDialog } from './CreateDialog';
import { RequireSealedSecrets } from './RequireSealedSecrets';
import { SyncStatusLabel } from './SyncStatusLabel';

function CreateSealedSecretButton() {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <ActionButton
        color="primary"
        description="Create Sealed Secret"
        icon="mdi:plus-circle"
        onClick={() => setOpen(true)}
      />
      {/* Unmounted when closed, so that no plaintext stays behind. */}
      {open && <CreateDialog onClose={() => setOpen(false)} />}
    </>
  );
}

export function SealedSecretList() {
  return (
    <RequireSealedSecrets>
      <ResourceListView
        id="sealed-secrets-list"
        title="Sealed Secrets"
        resourceClass={SealedSecret}
        headerProps={{ titleSideActions: [<CreateSealedSecretButton key="create" />] }}
        columns={[
          'name',
          'namespace',
          'cluster',
          {
            id: 'keys',
            label: 'Encrypted Keys',
            gridTemplate: 'min-content',
            getValue: item => item.encryptedKeys.length,
          },
          {
            id: 'scope',
            label: 'Scope',
            filterVariant: 'multi-select',
            getValue: item => formatScope(item.scope),
          },
          {
            id: 'sync-status',
            label: 'Sync Status',
            filterVariant: 'multi-select',
            getValue: item => item.syncStatus,
            render: item => <SyncStatusLabel status={item.syncStatus} />,
          },
          'age',
        ]}
      />
    </RequireSealedSecrets>
  );
}
