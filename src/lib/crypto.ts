/**
 * Client-side encryption in the format of kubeseal
 *
 * Mirrors HybridEncrypt and EncryptionLabel of sealed-secrets:
 * https://github.com/bitnami-labs/sealed-secrets/blob/main/pkg/crypto/crypto.go
 * https://github.com/bitnami-labs/sealed-secrets/blob/main/pkg/apis/sealedsecrets/v1alpha1/sealedsecret_expansion.go
 *
 * node-forge instead of WebCrypto, because crypto.subtle only exists in secure contexts
 * and Headlamp is often served over plain HTTP inside a cluster.
 */

import forge from 'node-forge';
import { CertificateInfo, Err, Ok, Result, SealedSecretScope } from '../types';
import { errorMessage } from './errors';
import { english, Translate } from './messages';

const SESSION_KEY_BYTES = 32;
const GCM_NONCE_BYTES = 12;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Label that binds the session key to the resource, depending on the scope. */
function encryptionLabel(namespace: string, name: string, scope: SealedSecretScope): string {
  switch (scope) {
    case 'cluster-wide':
      return '';
    case 'namespace-wide':
      return namespace;
    case 'strict':
      return `${namespace}/${name}`;
  }
}

/** forge works on strings with one character per byte. */
function toBinaryString(bytes: Uint8Array): string {
  const CHUNK = 0x8000; // Stay below the limit for the number of arguments
  let result = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    result += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return result;
}

function encryptValue(
  publicKey: forge.pki.rsa.PublicKey,
  value: Uint8Array,
  label: string
): string {
  const sessionKey = forge.random.getBytesSync(SESSION_KEY_BYTES);
  const encryptedSessionKey = publicKey.encrypt(sessionKey, 'RSA-OAEP', {
    md: forge.md.sha256.create(),
    mgf1: { md: forge.md.sha256.create() },
    label,
  });

  const cipher = forge.cipher.createCipher('AES-GCM', sessionKey);
  // A zero nonce is what the controller expects. It is safe because every session key
  // encrypts exactly one value.
  cipher.start({ iv: '\0'.repeat(GCM_NONCE_BYTES) });
  cipher.update(forge.util.createBuffer(toBinaryString(value)));
  cipher.finish();

  // RSA ciphertext length (2 bytes, big endian) | RSA ciphertext | AES ciphertext | GCM tag
  const payload = forge.util.createBuffer();
  payload.putInt16(encryptedSessionKey.length);
  payload.putBytes(encryptedSessionKey);
  payload.putBuffer(cipher.output);
  payload.putBuffer(cipher.mode.tag);
  return forge.util.encode64(payload.getBytes());
}

/**
 * Encrypt the values of a Secret with the controller's certificate.
 *
 * @returns the `encryptedData` of the SealedSecret
 */
export function encryptData(
  certificatePem: string,
  data: Record<string, Uint8Array>,
  target: { namespace: string; name: string; scope: SealedSecretScope },
  t: Translate = english
): Result<Record<string, string>> {
  try {
    const { publicKey } = forge.pki.certificateFromPem(certificatePem);
    const label = encryptionLabel(target.namespace, target.name, target.scope);
    return Ok(
      Object.fromEntries(
        Object.entries(data).map(([key, value]) => [
          key,
          encryptValue(publicKey as forge.pki.rsa.PublicKey, value, label),
        ])
      )
    );
  } catch (error) {
    return Err(t('Encryption failed: {{error}}', { error: errorMessage(error) }));
  }
}

export function parseCertificateInfo(pem: string): Result<CertificateInfo> {
  try {
    const cert = forge.pki.certificateFromPem(pem);
    const { notBefore, notAfter } = cert.validity;
    const now = Date.now();
    const md = forge.md.sha256.create();
    md.update(forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes());
    const fingerprint = md.digest().toHex().toUpperCase();

    return Ok({
      validFrom: notBefore,
      validTo: notAfter,
      isExpired: now > notAfter.getTime(),
      daysUntilExpiry: Math.floor((notAfter.getTime() - now) / DAY_MS),
      fingerprint: fingerprint.match(/../g)!.join(':'),
    });
  } catch (error) {
    return Err(`Not a valid certificate: ${errorMessage(error)}`);
  }
}

/** Whether a certificate that is still valid expires within the given number of days. */
export function isCertificateExpiringSoon(info: CertificateInfo, days = 30): boolean {
  return !info.isExpired && info.daysUntilExpiry <= days;
}
