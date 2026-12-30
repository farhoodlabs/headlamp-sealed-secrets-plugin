import { Icon } from '@iconify/react';
import { K8s } from '@kinvolk/headlamp-plugin/lib';
import { Dialog, Loader } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import {
  Box,
  Button,
  DialogActions,
  DialogContent,
  IconButton,
  TextField,
  Typography,
} from '@mui/material';
import { useSnackbar } from 'notistack';
import React from 'react';
import { useMessages } from '../hooks/useMessages';
import { decodeSecretValue } from '../lib/base64';
import { errorMessage } from '../lib/errors';
import { association } from '../lib/ownership';
import { SealedSecret } from '../lib/SealedSecretCRD';

const AUTO_CLOSE_SECONDS = 30;
const CLIPBOARD_CLEAR_MS = 30000;
const MASK = '•'.repeat(8);

/**
 * Empty the clipboard if it still holds the value.
 *
 * Only where the browser lets us look without asking the user. Otherwise something else
 * that was copied in the meantime could be lost.
 */
async function clearClipboard(value: string) {
  try {
    const permission = await navigator.permissions.query({
      name: 'clipboard-read' as PermissionName,
    });
    if (permission.state === 'granted' && (await navigator.clipboard.readText()) === value) {
      await navigator.clipboard.writeText('');
    }
  } catch {
    // Not supported by this browser, or the window is not focused
  }
}

function SecretValueField({ secretKey, text }: { secretKey: string; text: string }) {
  const t = useMessages();
  const [visible, setVisible] = React.useState(false);
  const { enqueueSnackbar } = useSnackbar();

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      enqueueSnackbar(t('Copied to clipboard'), { variant: 'success' });
      setTimeout(() => clearClipboard(text), CLIPBOARD_CLEAR_MS);
    } catch (error) {
      enqueueSnackbar(t('Failed to copy: {{error}}', { error: errorMessage(error) }), {
        variant: 'error',
      });
    }
  }

  return (
    <TextField
      fullWidth
      multiline
      maxRows={15}
      // A textarea cannot hide its text (type="password" has no effect on it), so the value
      // is not in the page at all until the user asks for it.
      value={visible ? text : MASK}
      inputProps={{ readOnly: true, 'aria-label': t('Value of {{key}}', { key: secretKey }) }}
      InputProps={{
        endAdornment: (
          <Box sx={{ display: 'flex' }}>
            <IconButton
              onClick={() => setVisible(!visible)}
              aria-label={t(visible ? 'Hide value' : 'Show value')}
            >
              <Icon icon={visible ? 'mdi:eye-off' : 'mdi:eye'} />
            </IconButton>
            <IconButton onClick={handleCopy} aria-label={t('Copy value')}>
              <Icon icon="mdi:content-copy" />
            </IconButton>
          </Box>
        ),
      }}
    />
  );
}

interface SecretValueDialogProps {
  sealedSecret: SealedSecret;
  secretKey: string;
  onClose: () => void;
}

/**
 * Shows one value of the Secret that the controller has created from a SealedSecret.
 *
 * Only the controller can decrypt a SealedSecret, so this needs permission to read the Secret.
 */
export function SecretValueDialog({ sealedSecret, secretKey, onClose }: SecretValueDialogProps) {
  const t = useMessages();
  const [secret, error] = K8s.ResourceClasses.Secret.useGet(
    sealedSecret.getName(),
    sealedSecret.getNamespace(),
    { cluster: sealedSecret.cluster }
  );
  const [secondsLeft, setSecondsLeft] = React.useState(AUTO_CLOSE_SECONDS);

  React.useEffect(() => {
    if (secondsLeft === 0) {
      onClose();
      return;
    }
    const timer = setTimeout(() => setSecondsLeft(secondsLeft - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft, onClose]);

  function renderValue() {
    if (error) {
      return error.status === 404
        ? t('The Secret does not exist. The controller has not created it yet, or failed to.')
        : t('Failed to read the Secret: {{error}}', { error: error.message });
    }
    if (!secret) return <Loader title={t('Loading Secret')} />;

    if (
      secret.cluster !== sealedSecret.cluster ||
      association(sealedSecret, secret.metadata) !== 'owned'
    ) {
      return t('The Secret owner changed or could not be verified.');
    }
    const encoded =
      secret.data && Object.prototype.hasOwnProperty.call(secret.data, secretKey)
        ? secret.data[secretKey]
        : undefined;
    if (encoded === undefined) return t('The Secret has no key "{{key}}".', { key: secretKey });

    const value = decodeSecretValue(encoded);
    return 'text' in value ? (
      <SecretValueField secretKey={secretKey} text={value.text} />
    ) : (
      t(value.bytes === 1 ? 'Binary value, {{count}} byte.' : 'Binary value, {{count}} bytes.', {
        count: value.bytes,
      })
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('Secret Value: {{key}}', { key: secretKey })}
      maxWidth="sm"
      fullWidth
    >
      <DialogContent>
        <Box sx={{ pt: 1 }}>{renderValue()}</Box>
        <Typography variant="caption" color="text.secondary">
          {t(secondsLeft === 1 ? 'Closes in {{count}} second' : 'Closes in {{count}} seconds', {
            count: secondsLeft,
          })}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Close')}</Button>
      </DialogActions>
    </Dialog>
  );
}
