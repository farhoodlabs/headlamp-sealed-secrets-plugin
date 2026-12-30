import { createCertificate } from '../testing/certificate';
import { ControllerCertificate } from '../types';
import { parseCertificateInfo } from './crypto';
import { sealSecret, SecretInput, validateSecretInput } from './seal';

function certificate(validForDays?: number): ControllerCertificate {
  const { pem } = createCertificate(validForDays);
  const info = parseCertificateInfo(pem);
  if (!info.ok) throw new Error(info.error);
  return { pem, info: info.value };
}

const value = new TextEncoder().encode('x');
const input: SecretInput = {
  name: 'my-secret',
  namespace: 'team-a',
  scope: 'strict',
  type: 'Opaque',
  entries: [{ key: 'password', value }],
};

describe('sealSecret', () => {
  it('builds the same manifest as kubeseal', () => {
    const result = sealSecret({ ...input, scope: 'namespace-wide' }, certificate());
    const metadata = {
      name: 'my-secret',
      namespace: 'team-a',
      annotations: { 'sealedsecrets.bitnami.com/namespace-wide': 'true' },
    };
    expect(result).toEqual({
      ok: true,
      value: {
        apiVersion: 'bitnami.com/v1alpha1',
        kind: 'SealedSecret',
        metadata,
        spec: {
          encryptedData: { password: expect.any(String) },
          template: { metadata, type: 'Opaque' },
        },
      },
    });
  });

  it('has no scope annotation with scope strict', () => {
    const result = sealSecret(input, certificate());
    expect(result.ok && result.value.metadata).toEqual({ name: 'my-secret', namespace: 'team-a' });
  });

  it('checks expiry again at submission', () => {
    const cert = certificate();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(cert.info.validTo.getTime() + 1000);
    try {
      expect(sealSecret(input, cert).ok).toBe(false);
    } finally {
      clock.mockRestore();
    }
  });

  it('refuses an expired certificate, like kubeseal', () => {
    const result = sealSecret(input, certificate(-1));
    expect(result).toEqual({ ok: false, error: expect.stringContaining('expired') });
  });
});

describe('validateSecretInput', () => {
  it('accepts valid input', () => {
    expect(validateSecretInput(input)).toBeUndefined();
  });

  it.each<[string, Partial<SecretInput>, RegExp]>([
    ['no entries', { entries: [] }, /at least one/i],
    ['an empty value', { entries: [{ key: 'a', value: new Uint8Array() }] }, /"a" is empty/],
    [
      'duplicate keys',
      {
        entries: [
          { key: 'a', value },
          { key: 'a', value },
        ],
      },
      /"a" is used more than once/,
    ],
    [
      'more than 1 MiB',
      { entries: [{ key: 'a', value: new Uint8Array(1024 * 1024 + 1) }] },
      /1 MiB/,
    ],
    [
      'missing TLS key',
      { type: 'kubernetes.io/tls', entries: [{ key: 'tls.crt', value }] },
      /tls\.key/,
    ],
    [
      'no basic-auth key',
      { type: 'kubernetes.io/basic-auth', entries: [{ key: 'x', value }] },
      /at least one of/,
    ],
  ])('rejects %s', (_, change, message) => {
    expect(validateSecretInput({ ...input, ...change })).toMatch(message);
  });

  it.each(['[1]', 'null', 'invalid', 'true', '"value"'])(
    'rejects invalid image pull config %s',
    text => {
      const entries = [{ key: '.dockerconfigjson', value: new TextEncoder().encode(text) }];
      expect(
        validateSecretInput({ ...input, type: 'kubernetes.io/dockerconfigjson', entries })
      ).toBe('.dockerconfigjson must contain a UTF-8 JSON object');
    }
  );
  it('accepts an image pull secret and basic-auth with only a password', () => {
    const type = 'kubernetes.io/dockerconfigjson';
    const entries = [{ key: '.dockerconfigjson', value: new TextEncoder().encode('{"auths":{}}') }];
    expect(validateSecretInput({ ...input, type, entries })).toBeUndefined();
    expect(validateSecretInput({ ...input, type: 'kubernetes.io/basic-auth' })).toBeUndefined();
  });
});
