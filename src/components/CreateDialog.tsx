import { Icon } from '@iconify/react';
import { K8s } from '@kinvolk/headlamp-plugin/lib';
import { Dialog, Loader } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  DialogActions,
  DialogContent,
  IconButton,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { useSnackbar } from 'notistack';
import React from 'react';
import { useLocation } from 'react-router-dom';
import { useAsyncResult } from '../hooks/useAsyncResult';
import { useCanCreate } from '../hooks/useCanCreate';
import { useControllerConfig } from '../hooks/useControllerConfig';
import { useMessages } from '../hooks/useMessages';
import { fetchCertificate } from '../lib/controller';
import { errorMessage } from '../lib/errors';
import { controllerError, Message } from '../lib/messages';
import { MAX_SECRET_BYTES, sealSecret } from '../lib/seal';
import { SealedSecret } from '../lib/SealedSecretCRD';
import { SECRET_TYPES } from '../lib/secretTypes';
import { isValidDnsLabel } from '../lib/validators';
import { ControllerConfig, SealedSecretScope } from '../types';
import { CertificateSummary } from './CertificateSummary';

const SCOPES: { scope: SealedSecretScope; label: Message }[] = [
  { scope: 'strict', label: 'Strict: only valid for this name and namespace' },
  { scope: 'namespace-wide', label: 'Namespace-wide: can be renamed within the namespace' },
  { scope: 'cluster-wide', label: 'Cluster-wide: valid under any name in any namespace' },
];

interface Entry {
  id: number;
  key: string;
  text: string;
  /** Content of a file, used instead of the text */
  file?: { name: string; content: Uint8Array };
  pending?: string;
  fileError?: Message;
  suggestion?: boolean;
  visible: boolean;
}

let nextId = 0;
const newEntry = (key = ''): Entry => ({ id: nextId++, key, text: '', visible: false });
const isBlank = (entry: Entry) => !entry.key && !entry.text && !entry.file;

interface EntryRowProps {
  entry: Entry;
  onChange: (change: Partial<Entry>) => void;
  onRemove: () => void;
}

function EntryRow({ entry, onChange, onRemove }: EntryRowProps) {
  const t = useMessages();
  const { key, text, file, visible } = entry;
  const read = React.useRef(0);
  const label = key || t('new key');

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    const request = ++read.current;
    onChange({ file: undefined, pending: selected.name, fileError: undefined });
    if (selected.size > MAX_SECRET_BYTES) {
      onChange({
        pending: undefined,
        fileError: 'This file exceeds 1 MiB. Choose a smaller file.',
      });
      return;
    }
    try {
      const content = new Uint8Array(await selected.arrayBuffer());
      if (request === read.current) {
        onChange({ file: { name: selected.name, content }, text: '', pending: undefined });
      }
    } catch {
      if (request === read.current) {
        onChange({
          pending: undefined,
          fileError: 'Could not read this file. Retry or remove it.',
        });
      }
    }
  }

  return (
    <Box
      role="group"
      aria-label={t('Entry {{key}}', { key: label })}
      sx={{ display: 'flex', gap: 1, mb: 2, alignItems: 'flex-start' }}
    >
      <TextField
        label={t('Key')}
        size="small"
        value={key}
        onChange={event => onChange({ key: event.target.value, suggestion: false })}
        sx={{ flex: 1 }}
      />
      <TextField
        label={t('Value')}
        size="small"
        multiline
        maxRows={8}
        value={
          entry.pending ??
          (file
            ? t(
                file.content.length === 1
                  ? '{{name}} ({{count}} byte)'
                  : '{{name}} ({{count}} bytes)',
                { name: file.name, count: file.content.length }
              )
            : text)
        }
        error={!!entry.fileError}
        helperText={
          entry.fileError ? t(entry.fileError) : entry.pending ? t('Reading file…') : undefined
        }
        onChange={event => onChange({ text: event.target.value })}
        disabled={!!file || !!entry.pending}
        autoComplete="off"
        spellCheck={false}
        sx={{
          flex: 2,
          // Hides the text like a password field, which cannot have more than one line.
          '& textarea': { WebkitTextSecurity: visible || file ? 'none' : 'disc' },
        }}
        InputProps={{
          endAdornment:
            file || entry.pending || entry.fileError ? (
              <IconButton
                size="small"
                onClick={() => {
                  read.current++;
                  onChange({ file: undefined, pending: undefined, fileError: undefined });
                }}
                aria-label={t('Remove file of {{key}}', { key: label })}
              >
                <Icon icon="mdi:close" />
              </IconButton>
            ) : (
              <IconButton
                size="small"
                onClick={() => onChange({ visible: !visible })}
                aria-label={t(visible ? 'Hide value of {{key}}' : 'Show value of {{key}}', {
                  key: label,
                })}
              >
                <Icon icon={visible ? 'mdi:eye-off' : 'mdi:eye'} />
              </IconButton>
            ),
        }}
      />
      <IconButton component="label" title={t('Use the content of a file')}>
        <Icon icon="mdi:file-upload-outline" />
        <input
          type="file"
          hidden
          onChange={handleFile}
          aria-label={t('Use a file as value of {{key}}', { key: label })}
        />
      </IconButton>
      <IconButton onClick={onRemove} aria-label={t('Remove {{key}}', { key: label })}>
        <Icon icon="mdi:delete" />
      </IconButton>
    </Box>
  );
}

/** Namespace of the list's filter, if exactly one is selected. */
function useFilteredNamespace(): string {
  const namespace = new URLSearchParams(useLocation().search).get('namespace') ?? '';
  return isValidDnsLabel(namespace) ? namespace : '';
}

/** Creates a SealedSecret from values that are encrypted in the browser. */
export function CreateDialog({ onClose }: { onClose: () => void }) {
  const t = useMessages();
  const clusters = K8s.useSelectedClusters();
  if (clusters.length !== 1) {
    return (
      <Dialog open onClose={onClose} title={t('Create Sealed Secret')}>
        <DialogContent>
          {t('Select a single cluster in Headlamp before creating a SealedSecret.')}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t('Close')}</Button>
        </DialogActions>
      </Dialog>
    );
  }
  return <ClusterCreate key={clusters[0]} cluster={clusters[0]} onClose={onClose} />;
}

function ClusterCreate({ cluster, onClose }: { cluster: string; onClose: () => void }) {
  const { config } = useControllerConfig(cluster);
  return (
    <CreateForm key={JSON.stringify(config)} cluster={cluster} config={config} onClose={onClose} />
  );
}

function CreateForm({
  cluster,
  config,
  onClose,
}: {
  cluster: string;
  config: ControllerConfig;
  onClose: () => void;
}) {
  const t = useMessages();
  const [name, setName] = React.useState('');
  const [namespace, setNamespace] = React.useState(useFilteredNamespace());
  const [scope, setScope] = React.useState<SealedSecretScope>('strict');
  const [type, setType] = React.useState(SECRET_TYPES[0].type);
  const [entries, setEntries] = React.useState<Entry[]>([newEntry()]);
  const [error, setError] = React.useState<string>();
  const [creating, setCreating] = React.useState(false);

  const { enqueueSnackbar } = useSnackbar();
  const {
    value: certificate,
    error: certificateError,
    reload,
  } = useAsyncResult(React.useCallback(() => fetchCertificate(cluster, config), [cluster, config]));
  const [namespaces] = K8s.ResourceClasses.Namespace.useList({ cluster });
  const canCreate = useCanCreate(cluster, namespace);

  function changeEntry(id: number, change: Partial<Entry>) {
    setEntries(current =>
      current.map(entry => {
        if (entry.id !== id) return entry;
        const next = { ...entry, ...change };
        if (change.file && !entry.key) next.key = change.file.name;
        return next;
      })
    );
  }

  function changeType(newType: string) {
    setType(newType);
    const selected = SECRET_TYPES.find(candidate => candidate.type === newType);
    const keys = selected?.keys ?? [];
    setEntries(current => {
      // Drop rows without a value, they are blank or left over from another type.
      const kept = current.filter(
        entry => entry.text || entry.file || entry.pending || entry.fileError
      );
      const missing = keys.filter(key => !kept.some(entry => entry.key === key));
      const result = [
        ...kept,
        ...missing.map(key => ({ ...newEntry(key), suggestion: selected?.anyKey })),
      ];
      return result.length > 0 ? result : [newEntry()];
    });
  }

  const filesBlocked = entries.some(entry => entry.pending || entry.fileError);
  async function handleCreate() {
    if (!certificate || filesBlocked || creating || canCreate === false) return;
    const encoder = new TextEncoder();
    const sealed = sealSecret(
      {
        name,
        namespace,
        scope,
        type,
        entries: entries
          .filter(entry => !isBlank(entry) && (!entry.suggestion || entry.text || entry.file))
          .map(({ key, text, file }) => ({ key, value: file?.content ?? encoder.encode(text) })),
      },
      certificate,
      t
    );
    if (!sealed.ok) {
      setError(sealed.error);
      return;
    }

    setError(undefined);
    setCreating(true);
    try {
      await SealedSecret.apiEndpoint.post(sealed.value, {}, cluster);
      enqueueSnackbar(t('Created SealedSecret {{name}}', { name }), { variant: 'success' });
      onClose();
    } catch (error) {
      setError(t('Failed to create the SealedSecret: {{error}}', { error: errorMessage(error) }));
      setCreating(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title={t('Create Sealed Secret')} maxWidth="md" fullWidth>
      <DialogContent>
        <Typography>
          {t('Cluster')}: {cluster}
        </Typography>
        <TextField
          label={t('Name')}
          value={name}
          onChange={event => setName(event.target.value)}
          fullWidth
          required
          margin="dense"
        />
        <Autocomplete
          freeSolo
          options={namespaces?.map(item => item.getName()) ?? []}
          inputValue={namespace}
          onInputChange={(_, value) => setNamespace(value)}
          renderInput={params => (
            <TextField
              {...params}
              label={t('Namespace')}
              required
              margin="dense"
              error={canCreate === false}
              helperText={
                canCreate === false &&
                t('You are not allowed to create SealedSecrets in this namespace')
              }
            />
          )}
        />
        <TextField
          select
          label={t('Scope')}
          value={scope}
          onChange={event => setScope(event.target.value as SealedSecretScope)}
          fullWidth
          margin="dense"
        >
          {SCOPES.map(({ scope, label }) => (
            <MenuItem key={scope} value={scope}>
              {t(label)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label={t('Type')}
          value={type}
          onChange={event => changeType(event.target.value)}
          fullWidth
          margin="dense"
        >
          {SECRET_TYPES.map(({ type, label }) => (
            <MenuItem key={type} value={type}>
              {t(label)}
            </MenuItem>
          ))}
        </TextField>

        <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>
          {t('Data')}
        </Typography>
        {entries.map(entry => (
          <EntryRow
            key={entry.id}
            entry={entry}
            onChange={change => changeEntry(entry.id, change)}
            onRemove={() => setEntries(current => current.filter(({ id }) => id !== entry.id))}
          />
        ))}
        <Button
          startIcon={<Icon icon="mdi:plus" />}
          onClick={() => setEntries(current => [...current, newEntry()])}
        >
          {t('Add key')}
        </Button>

        <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>
          {t('Sealing Certificate')}
        </Typography>
        <Typography variant="body2" color="text.secondary" paragraph>
          {t(
            'The values are encrypted in your browser with the certificate of {{controller}}. Only that controller can decrypt them.',
            { controller: `${config.controllerNamespace}/${config.controllerName}` }
          )}
        </Typography>
        {certificate && <CertificateSummary info={certificate.info} />}
        {!certificate && !certificateError && <Loader title={t('Loading certificate')} />}
        {certificateError && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={reload}>
                {t('Retry')}
              </Button>
            }
          >
            {t('Failed to fetch the certificate: {{error}}', {
              error: controllerError(certificateError, t),
            })}
          </Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Cancel')}</Button>
        <Button
          variant="contained"
          onClick={handleCreate}
          disabled={!certificate || filesBlocked || creating || canCreate === false}
        >
          {t('Create')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
