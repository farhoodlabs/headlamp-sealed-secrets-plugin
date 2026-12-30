/**
 * Secret types with keys that the API server requires
 * https://kubernetes.io/docs/concepts/configuration/secret/#secret-types
 */
import { english, Message, Translate } from './messages';

export interface SecretType {
  type: string;
  label: Message;
  /** Keys to suggest for this type */
  keys: string[];
  /** One of the keys is enough (all of them are required otherwise) */
  anyKey?: boolean;
}

export const SECRET_TYPES: SecretType[] = [
  { type: 'Opaque', label: 'Opaque (any keys)', keys: [] },
  {
    type: 'kubernetes.io/dockerconfigjson',
    label: 'Image pull secret (kubernetes.io/dockerconfigjson)',
    keys: ['.dockerconfigjson'],
  },
  { type: 'kubernetes.io/tls', label: 'TLS (kubernetes.io/tls)', keys: ['tls.crt', 'tls.key'] },
  {
    type: 'kubernetes.io/basic-auth',
    label: 'Basic authentication (kubernetes.io/basic-auth)',
    keys: ['username', 'password'],
    anyKey: true,
  },
  {
    type: 'kubernetes.io/ssh-auth',
    label: 'SSH key (kubernetes.io/ssh-auth)',
    keys: ['ssh-privatekey'],
  },
];

/** @returns an error message if keys required by the type are missing */
export function validateTypeKeys(
  type: string,
  keys: string[],
  t: Translate = english
): string | undefined {
  const secretType = SECRET_TYPES.find(candidate => candidate.type === type);
  if (!secretType || secretType.keys.length === 0) return undefined;

  const missing = secretType.keys.filter(key => !keys.includes(key));
  if (secretType.anyKey) {
    return missing.length === secretType.keys.length
      ? t('Secrets of type {{type}} need at least one of: {{keys}}', {
          type,
          keys: secretType.keys.join(', '),
        })
      : undefined;
  }
  return missing.length > 0
    ? t('Secrets of type {{type}} need: {{keys}}', { type, keys: missing.join(', ') })
    : undefined;
}
