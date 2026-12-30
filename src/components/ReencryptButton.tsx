import {
  ActionButton,
  AuthVisible,
  ConfirmDialog,
} from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import { useSnackbar } from 'notistack';
import React from 'react';
import { useMessages } from '../hooks/useMessages';
import { getControllerConfig } from '../lib/config';
import { reencrypt } from '../lib/controller';
import { errorMessage } from '../lib/errors';
import { controllerError } from '../lib/messages';
import { SealedSecret } from '../lib/SealedSecretCRD';

/** Re-encrypts a SealedSecret with the controller's current key and saves the result. */
export function ReencryptButton({ item }: { item: SealedSecret }) {
  const t = useMessages();
  const [confirming, setConfirming] = React.useState(false);
  const [running, setRunning] = React.useState(false);
  const { enqueueSnackbar } = useSnackbar();

  async function handleConfirm() {
    setConfirming(false);
    setRunning(true);
    const result = await reencrypt(item.cluster, getControllerConfig(item.cluster), item.jsonData);
    try {
      if (!result.ok) throw new Error(controllerError(result.error, t));
      // update() sends the resourceVersion, so a change made in the meantime is not overwritten.
      await item.update({
        ...item.jsonData,
        spec: { ...item.spec, encryptedData: result.value },
      });
      enqueueSnackbar(t('Re-encrypted {{name}}', { name: item.getName() }), { variant: 'success' });
    } catch (error) {
      enqueueSnackbar(
        t('Failed to re-encrypt {{name}}: {{error}}', {
          name: item.getName(),
          error: errorMessage(error),
        }),
        {
          variant: 'error',
        }
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <AuthVisible item={item} authVerb="update">
      <ActionButton
        description={t('Re-encrypt')}
        longDescription={t('Re-encrypt with the current sealing key')}
        icon="mdi:lock-reset"
        onClick={() => setConfirming(true)}
        iconButtonProps={{ disabled: running }}
      />
      <ConfirmDialog
        open={confirming}
        title={t('Re-encrypt SealedSecret')}
        description={t(
          'The controller encrypts the values again with its current sealing key, and the SealedSecret in the cluster is updated. The values do not change. If the SealedSecret is managed from a Git repository, update it there as well, or the next sync restores the old version.'
        )}
        confirmLabel={t('Re-encrypt')}
        handleClose={() => setConfirming(false)}
        onConfirm={handleConfirm}
      />
    </AuthVisible>
  );
}
