import { constants, createDecipheriv, privateDecrypt, X509Certificate } from 'node:crypto';
import forge from 'node-forge';
import { createCertificate } from '../testing/certificate';
import { SealedSecretScope } from '../types';
import { encryptData, isCertificateExpiringSoon, parseCertificateInfo } from './crypto';

const { pem, privateKey } = createCertificate();

/**
 * Port of singleDecrypt in sealed-secrets' pkg/crypto/crypto.go, on purpose with Node's
 * crypto instead of node-forge. If this can decrypt a value, the controller can as well.
 */
function controllerDecrypt(ciphertext: string, label: string): Buffer {
  const data = Buffer.from(ciphertext, 'base64');
  const rsaLength = data.readUInt16BE(0);
  const sessionKey = privateDecrypt(
    {
      key: forge.pki.privateKeyToPem(privateKey),
      padding: constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
      oaepLabel: Buffer.from(label),
    },
    data.subarray(2, 2 + rsaLength)
  );
  const decipher = createDecipheriv('aes-256-gcm', sessionKey, Buffer.alloc(12));
  decipher.setAuthTag(data.subarray(-16));
  return Buffer.concat([decipher.update(data.subarray(2 + rsaLength, -16)), decipher.final()]);
}

function encrypt(data: Record<string, Uint8Array>, scope: SealedSecretScope = 'strict') {
  const result = encryptData(pem, data, { namespace: 'team-a', name: 'my-secret', scope });
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const bytes = (text: string) => new TextEncoder().encode(text);

describe('encryptData', () => {
  it.each<[SealedSecretScope, string]>([
    ['strict', 'team-a/my-secret'],
    ['namespace-wide', 'team-a'],
    ['cluster-wide', ''],
  ])('can be decrypted by the controller with scope %s', (scope, label) => {
    const { password } = encrypt({ password: bytes('hunter2') }, scope);
    expect(controllerDecrypt(password, label).toString()).toBe('hunter2');
  });

  it('is bound to name and namespace with scope strict', () => {
    const { password } = encrypt({ password: bytes('hunter2') });
    expect(() => controllerDecrypt(password, 'team-a/other')).toThrow();
    expect(() => controllerDecrypt(password, 'team-b/my-secret')).toThrow();
  });

  it('keeps multi-byte characters and binary values intact', () => {
    const binary = Uint8Array.from({ length: 256 }, (_, i) => i);
    const sealed = encrypt({ text: bytes('pässwörd 🔑\nline 2'), binary });
    expect(controllerDecrypt(sealed.text, 'team-a/my-secret').toString()).toBe(
      'pässwörd 🔑\nline 2'
    );
    expect(controllerDecrypt(sealed.binary, 'team-a/my-secret')).toEqual(Buffer.from(binary));
  });

  it('uses a new session key for every value', () => {
    const { a, b } = encrypt({ a: bytes('same'), b: bytes('same') });
    expect(a).not.toBe(b);
  });

  it('reports a certificate that cannot be parsed', () => {
    const result = encryptData(
      '<!doctype html>',
      {},
      { namespace: 'a', name: 'b', scope: 'strict' }
    );
    expect(result.ok).toBe(false);
  });
});

describe('parseCertificateInfo', () => {
  it('reads validity and fingerprint', () => {
    const result = parseCertificateInfo(pem);
    if (!result.ok) throw new Error(result.error);
    expect(result.value.isExpired).toBe(false);
    expect(result.value.daysUntilExpiry).toBe(364);
    expect(result.value.fingerprint).toBe(new X509Certificate(pem).fingerprint256);
  });

  it('recognizes an expired certificate', () => {
    const result = parseCertificateInfo(createCertificate(-1).pem);
    expect(result.ok && result.value.isExpired).toBe(true);
  });

  it('rejects a page of HTML', () => {
    expect(parseCertificateInfo('<!doctype html><html></html>').ok).toBe(false);
  });
});

describe('isCertificateExpiringSoon', () => {
  it.each([
    [10, true],
    [90, false],
    [-1, false],
  ])('for a certificate that expires in %i days is %s', (days, expected) => {
    const result = parseCertificateInfo(createCertificate(days).pem);
    expect(result.ok && isCertificateExpiringSoon(result.value)).toBe(expected);
  });
});
