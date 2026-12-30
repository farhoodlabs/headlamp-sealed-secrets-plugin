import { createCertificate } from '../testing/certificate';
import { CLUSTER, fakeCluster, status } from '../testing/headlamp';
import { SealedSecretInterface } from '../types';
import { DEFAULT_CONFIG } from './config';
import { checkControllerHealth, fetchCertificate, listSealingKeys, reencrypt } from './controller';

const SERVICES = '/api/v1/namespaces/kube-system/services';
const SERVICE = `${SERVICES}/sealed-secrets-controller`;
const PROXY = `${SERVICES}/http:sealed-secrets-controller:http/proxy`;
const service = (name?: string) => ({ spec: { ports: [{ port: 8080, name }] } });

afterEach(() => vi.unstubAllGlobals());

describe('fetchCertificate', () => {
  it('fetches the certificate through the service proxy of the cluster', async () => {
    const { pem } = createCertificate();
    fakeCluster({ [SERVICE]: service('http'), [`${PROXY}/v1/cert.pem`]: pem });
    const result = await fetchCertificate(CLUSTER, DEFAULT_CONFIG);
    expect(result.ok && result.value.pem).toBe(pem);
  });

  it('addresses the port by name, or leaves it out if it has none, like kubeseal', async () => {
    const requests = fakeCluster({ [SERVICE]: service() });
    await fetchCertificate(CLUSTER, DEFAULT_CONFIG);
    expect(requests.map(request => request.path)).toEqual([
      SERVICE,
      `${SERVICES}/http:sealed-secrets-controller:/proxy/v1/cert.pem`,
    ]);
  });

  it.each([
    ['the service does not exist', {}],
    [
      'it is not allowed',
      { [SERVICE]: service('http'), [`${PROXY}/v1/cert.pem`]: status(403, 'Forbidden') },
    ],
    [
      'the answer is not a certificate',
      { [SERVICE]: service('http'), [`${PROXY}/v1/cert.pem`]: '<html></html>' },
    ],
  ])('fails if %s', async (_, handlers) => {
    fakeCluster(handlers);
    expect((await fetchCertificate(CLUSTER, DEFAULT_CONFIG)).ok).toBe(false);
  });
});

describe('checkControllerHealth', () => {
  it('is healthy if the controller says so', async () => {
    fakeCluster({ [SERVICE]: service('http'), [`${PROXY}/healthz`]: 'ok\n' });
    expect(await checkControllerHealth(CLUSTER, DEFAULT_CONFIG)).toMatchObject({ healthy: true });
  });

  it('is not healthy if there is no controller', async () => {
    fakeCluster({});
    expect(await checkControllerHealth(CLUSTER, DEFAULT_CONFIG)).toMatchObject({ healthy: false });
  });

  it('is not healthy if something else answers with status 200', async () => {
    fakeCluster({ [SERVICE]: service('http'), [`${PROXY}/healthz`]: '<!doctype html>' });
    expect(await checkControllerHealth(CLUSTER, DEFAULT_CONFIG)).toMatchObject({ healthy: false });
  });

  it('is not healthy if the request does not reach the cluster', async () => {
    fakeCluster({ [SERVICE]: service('http'), [`${PROXY}/healthz`]: 'ok' });
    expect(await checkControllerHealth('', DEFAULT_CONFIG)).toMatchObject({ healthy: false });
  });
});

describe('reencrypt', () => {
  it('returns the data encrypted by the controller', async () => {
    const requests = fakeCluster({
      [SERVICE]: service('http'),
      [`POST ${PROXY}/v1/rotate`]: {
        metadata: { name: 'x', namespace: 'y' },
        spec: { encryptedData: { a: 'new' } },
      },
    });
    const sealedSecret = {
      kind: 'SealedSecret',
      metadata: { name: 'x', namespace: 'y', resourceVersion: '1', managedFields: [] },
      spec: { encryptedData: { a: 'old' } },
      status: {},
    } as unknown as SealedSecretInterface;

    expect(await reencrypt(CLUSTER, DEFAULT_CONFIG, sealedSecret)).toEqual({
      ok: true,
      value: { a: 'new' },
    });
    expect(requests.at(-1)?.body).toEqual({
      apiVersion: 'bitnami.com/v1alpha1',
      kind: 'SealedSecret',
      metadata: { name: 'x', namespace: 'y' },
      spec: { encryptedData: { a: 'old' } },
    });
  });
});

describe('listSealingKeys', () => {
  const SECRETS = '/api/v1/namespaces/kube-system/secrets';
  const LABEL = 'sealedsecrets.bitnami.com/sealed-secrets-key';
  const key = (name: string, created: string, label = 'active') => ({
    metadata: { name, creationTimestamp: created, labels: { [LABEL]: label } },
  });

  it('requests only the metadata of sealing keys', async () => {
    const requests = fakeCluster({ [SECRETS]: { items: [] } });
    await listSealingKeys(CLUSTER, 'kube-system');
    expect(requests).toHaveLength(1);
    expect(requests[0].accept).toContain('as=PartialObjectMetadataList');
    expect(requests[0].search.get('labelSelector')).toBe(LABEL);
  });

  it('preserves key labels without guessing which certificate is current', async () => {
    fakeCluster({
      [SECRETS]: {
        items: [
          key('old', '2025-01-01T00:00:00Z', 'retired'),
          key('newest', '2026-01-01T00:00:00Z', 'compromised'),
          key('new', '2025-06-01T00:00:00Z'),
        ],
      },
    });
    const result = await listSealingKeys(CLUSTER, 'kube-system');
    expect(result.ok && result.value.map(({ name, label }) => [name, label])).toEqual([
      ['newest', 'compromised'],
      ['new', 'active'],
      ['old', 'retired'],
    ]);
  });
});
