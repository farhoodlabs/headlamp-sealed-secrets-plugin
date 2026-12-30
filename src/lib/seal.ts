/**
 * Turns the input of the create dialog into a SealedSecret manifest
 */

import {
  ControllerCertificate,
  Err,
  Ok,
  Result,
  SealedSecretManifest,
  SealedSecretScope,
} from '../types';
import { encryptData } from './crypto';
import { english, Translate } from './messages';
import {
  CLUSTER_WIDE_ANNOTATION,
  NAMESPACE_WIDE_ANNOTATION,
  SEALED_SECRET_API_VERSION,
} from './SealedSecretCRD';
import { validateTypeKeys } from './secretTypes';
import { validateNamespace, validateSecretKey, validateSecretName } from './validators';

export interface SecretInput {
  name: string;
  namespace: string;
  scope: SealedSecretScope;
  type: string;
  entries: { key: string; value: Uint8Array }[];
}

/** Limit of the API server for the data of a Secret. */
export const MAX_SECRET_BYTES = 1024 * 1024;

const SCOPE_ANNOTATIONS: Record<SealedSecretScope, Record<string, string> | undefined> = {
  strict: undefined,
  'namespace-wide': { [NAMESPACE_WIDE_ANNOTATION]: 'true' },
  'cluster-wide': { [CLUSTER_WIDE_ANNOTATION]: 'true' },
};

function validateDockerConfig(type: string, entries: SecretInput['entries']) {
  if (type !== 'kubernetes.io/dockerconfigjson') return;
  const data = entries.find(({ key }) => key === '.dockerconfigjson')?.value;
  if (!data) return;
  try {
    const parsed: unknown = JSON.parse(
      new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data)
    );
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return;
  } catch {
    // A parser error can include part of the user's value.
  }
  return '.dockerconfigjson must contain a UTF-8 JSON object';
}

/** @returns an error message, or undefined if the input can be sealed */
export function validateSecretInput(
  { name, namespace, type, entries }: SecretInput,
  t: Translate = english
): string | undefined {
  const keys = entries.map(entry => entry.key);
  const duplicate = keys.find((key, index) => keys.indexOf(key) !== index);
  const empty = entries.find(entry => entry.value.length === 0);
  const size = entries.reduce((sum, entry) => sum + entry.value.length, 0);

  const invalid =
    validateSecretName(name) ??
    validateNamespace(namespace) ??
    (entries.length === 0 ? 'At least one key is required' : undefined) ??
    keys.map(validateSecretKey).find(error => error);
  if (invalid) return t(invalid);
  if (duplicate !== undefined) return t('Key "{{key}}" is used more than once', { key: duplicate });
  const missing = validateTypeKeys(type, keys, t);
  if (missing) return missing;
  if (empty) return t('The value of "{{key}}" is empty', { key: empty.key });
  if (size > MAX_SECRET_BYTES) return t('The values must not be larger than 1 MiB in total');
  const dockerError = validateDockerConfig(type, entries);
  if (dockerError) return t(dockerError);
}

/** Encrypt the input with the given certificate. Nothing leaves the browser here. */
export function sealSecret(
  input: SecretInput,
  certificate: ControllerCertificate,
  t: Translate = english
): Result<SealedSecretManifest> {
  const invalid = validateSecretInput(input, t);
  if (invalid) return Err(invalid);
  // kubeseal refuses this as well: the controller has most likely lost its key renewal.
  if (certificate.info.validTo.getTime() <= Date.now())
    return Err(t('The certificate of the controller has expired'));

  const { name, namespace, scope, type, entries } = input;
  const encryptedData = encryptData(
    certificate.pem,
    Object.fromEntries(entries.map(({ key, value }) => [key, value])),
    { name, namespace, scope },
    t
  );
  if (!encryptedData.ok) return encryptedData;

  const annotations = SCOPE_ANNOTATIONS[scope];
  const metadata = { name, namespace, ...(annotations && { annotations }) };
  return Ok({
    apiVersion: SEALED_SECRET_API_VERSION,
    kind: 'SealedSecret',
    metadata,
    spec: { encryptedData: encryptedData.value, template: { metadata, type } },
  });
}
