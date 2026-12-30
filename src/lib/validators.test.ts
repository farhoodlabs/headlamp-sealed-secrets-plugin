import {
  isValidDnsLabel,
  validateNamespace,
  validateSecretKey,
  validateSecretName,
} from './validators';

describe('validateSecretKey', () => {
  it.each(['password', '.dockerconfigjson', '.env', '_token', 'tls.crt', 'A-b_c.9', 'a..b'])(
    'accepts %s',
    key => expect(validateSecretKey(key)).toBeUndefined()
  );
  it.each(['', '.', '..', '..data', 'with space', 'a/b', 'ü', 'a'.repeat(254)])('rejects %j', key =>
    expect(validateSecretKey(key)).toBeDefined()
  );
});

describe('validateSecretName', () => {
  it.each(['a', 'my-secret', 'my.secret', '0a', 'a'.repeat(253)])('accepts %s', name =>
    expect(validateSecretName(name)).toBeUndefined()
  );
  it.each(['', 'My-secret', '-a', 'a-', 'a..b', 'a_b', ' a', 'a'.repeat(254)])('rejects %j', name =>
    expect(validateSecretName(name)).toBeDefined()
  );
});

describe('namespaces and services', () => {
  it.each(['kube-system', 'a', 'a'.repeat(63)])('accepts %s', name => {
    expect(isValidDnsLabel(name)).toBe(true);
    expect(validateNamespace(name)).toBeUndefined();
  });
  it.each(['', '../secrets', 'a/b', 'a.b', 'a?b', 'a%2fb', 'a\n', 'a'.repeat(64)])(
    'rejects %j',
    name => {
      expect(isValidDnsLabel(name)).toBe(false);
      expect(validateNamespace(name)).toBeDefined();
    }
  );
});
