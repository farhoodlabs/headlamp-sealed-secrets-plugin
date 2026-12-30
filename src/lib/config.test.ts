import { DEFAULT_CONFIG, resolveConfig } from './config';

const LEGACY = 'sealed-secrets-plugin-config';

describe('resolveConfig', () => {
  afterEach(() => localStorage.clear());

  it('has defaults', () => {
    expect(resolveConfig(undefined, 'a')).toEqual(DEFAULT_CONFIG);
  });

  it('is separate for every cluster and filled up with defaults', () => {
    const settings = { clusters: { a: { controllerNamespace: 'sealed-secrets' } } };
    expect(resolveConfig(settings, 'a')).toEqual({
      controllerName: 'sealed-secrets-controller',
      controllerNamespace: 'sealed-secrets',
    });
    expect(resolveConfig(settings, 'b')).toEqual(DEFAULT_CONFIG);
  });

  it('takes over the settings of versions up to 1.0.2', () => {
    localStorage.setItem(
      LEGACY,
      JSON.stringify({ controllerName: 'ss', controllerNamespace: 'infra', controllerPort: 8080 })
    );
    expect(resolveConfig(undefined, 'a')).toEqual({
      controllerName: 'ss',
      controllerNamespace: 'infra',
    });
    const settings = { clusters: { a: { controllerNamespace: 'other' } } };
    expect(resolveConfig(settings, 'a').controllerNamespace).toBe('other');
  });

  it.each(['../../../secrets', 'a/b', 'a?b', '', 42, null])(
    'ignores the invalid name %j',
    value => {
      const settings = { clusters: { a: { controllerName: value as string } } };
      expect(resolveConfig(settings, 'a')).toEqual(DEFAULT_CONFIG);
    }
  );

  it.each(['not json', 'null', '"text"'])('ignores broken stored settings: %s', stored => {
    localStorage.setItem(LEGACY, stored);
    expect(resolveConfig(undefined, 'a')).toEqual(DEFAULT_CONFIG);
  });
});
