/**
 * Validation of user input, following the rules of the Kubernetes API server.
 *
 * The validate functions return an error message, or undefined for valid input.
 */

import { Message } from './messages';

const DNS_LABEL = /^[a-z0-9]([-a-z0-9]{0,61}[a-z0-9])?$/;
const DNS_SUBDOMAIN = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$/;
const SECRET_KEY = /^[-._a-zA-Z0-9]+$/;

/** Name of a Namespace or Service (DNS-1123 label). */
export function isValidDnsLabel(value: string): boolean {
  return DNS_LABEL.test(value);
}

export function validateSecretName(name: string): Message | undefined {
  if (!name) return 'Name is required';
  if (name.length > 253) return 'Name must not be longer than 253 characters';
  if (!DNS_SUBDOMAIN.test(name)) {
    return 'Name may contain lowercase letters, digits, "-" and ".", and must start and end with a letter or digit';
  }
}

export function validateNamespace(namespace: string): Message | undefined {
  if (!namespace) return 'Namespace is required';
  if (!isValidDnsLabel(namespace)) {
    return 'Namespace may contain lowercase letters, digits and "-" (at most 63), and must start and end with a letter or digit';
  }
}

export function validateSecretKey(key: string): Message | undefined {
  if (!key) return 'Key is required';
  if (key.length > 253) return 'Key must not be longer than 253 characters';
  if (!SECRET_KEY.test(key) || key.startsWith('..') || key === '.') {
    return 'Key may contain letters, digits, "-", "_" and ".", and must not be "." or start with ".."';
  }
}
