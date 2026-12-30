import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { fakeCluster, FakeRequest, renderInHeadlamp } from '../testing/headlamp';
import { SealedSecretDetail } from './SealedSecretDetail';

const SEALED_SECRET = '/apis/bitnami.com/v1alpha1/namespaces/team-a/sealedsecrets/db';
const SECRET = '/api/v1/namespaces/team-a/secrets/db';
const SERVICE = '/api/v1/namespaces/kube-system/services/sealed-secrets-controller';
const ROTATE =
  'POST /api/v1/namespaces/kube-system/services/http:sealed-secrets-controller:/proxy/v1/rotate';

const sealedSecret = {
  apiVersion: 'bitnami.com/v1alpha1',
  kind: 'SealedSecret',
  metadata: {
    name: 'db',
    namespace: 'team-a',
    uid: 'uid-1',
    creationTimestamp: '2025-01-01T00:00:00Z',
    resourceVersion: '7',
  },
  spec: { encryptedData: { password: 'AgOld' }, template: { type: 'Opaque' } },
  status: { conditions: [{ type: 'Synced', status: 'True' }] },
};
const metadata = {
  name: 'db',
  namespace: 'team-a',
  ownerReferences: [
    {
      uid: 'uid-1',
      name: 'db',
      controller: true,
      kind: 'SealedSecret',
      apiVersion: 'bitnami.com/v1alpha1',
    },
  ],
};

const cluster = {
  '/apis/bitnami.com/v1alpha1': {},
  '/api/v1/namespaces/team-a/events': {
    kind: 'EventList',
    items: [
      {
        apiVersion: 'v1',
        kind: 'Event',
        metadata: {
          name: 'db.event',
          uid: 'event-1',
          namespace: 'team-a',
          creationTimestamp: '2025-01-01T00:00:00Z',
        },
        type: 'Normal',
        reason: 'Unsealed',
        message: 'Fixture reconciled',
        count: 1,
        firstTimestamp: '2025-01-01T00:00:00Z',
        lastTimestamp: '2025-01-01T00:00:00Z',
        involvedObject: { ...sealedSecret.metadata, kind: 'SealedSecret' },
        source: { component: 'controller' },
      },
    ],
    metadata: { resourceVersion: '1' },
  },
  [SEALED_SECRET]: sealedSecret,
  [SECRET]: ({ accept }: FakeRequest) =>
    accept?.includes('as=PartialObjectMetadata')
      ? { metadata }
      : {
          kind: 'Secret',
          metadata,
          data: { password: Buffer.from('pässword').toString('base64') },
        },
  'POST /apis/authorization.k8s.io/v1/selfsubjectaccessreviews': { status: { allowed: true } },
};

function renderDetail() {
  renderInHeadlamp(<SealedSecretDetail />, {
    path: '/sealedsecrets/team-a/db',
    route: '/sealedsecrets/:namespace/:name',
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('SealedSecretDetail', () => {
  it('goes from loading to the loaded resource', async () => {
    fakeCluster(cluster);
    renderDetail();
    expect(await screen.findByText('SealedSecret: db')).toBeInTheDocument();
    expect((await screen.findAllByText(/Fixture reconciled/)).length).toBeGreaterThan(0);
    expect(screen.getByText('Strict')).toBeInTheDocument();
    expect(screen.getByText('Synced')).toBeInTheDocument();
    expect(await screen.findByText('Exists')).toBeInTheDocument();
  });

  it('does not fetch the data of the Secret until a value is shown', async () => {
    const requests = fakeCluster(cluster);
    renderDetail();
    await screen.findByText('Exists');
    const secretRequests = requests.filter(request => request.path === SECRET);
    expect(secretRequests.length).toBeGreaterThan(0);
    expect(secretRequests.every(({ accept }) => accept?.includes('PartialObjectMetadata'))).toBe(
      true
    );
  });

  it('shows a value only after it was revealed', async () => {
    fakeCluster(cluster);
    renderDetail();
    await userEvent.click(await screen.findByRole('button', { name: 'Show value of password' }));
    const field = await screen.findByRole('textbox', { name: 'Value of password' });
    expect(field).toHaveValue('••••••••');
    await userEvent.click(screen.getByRole('button', { name: 'Show value' }));
    expect(field).toHaveValue('pässword');
  });

  it('warns if the Secret belongs to something else', async () => {
    fakeCluster({
      ...cluster,
      [SECRET]: {
        metadata: {
          ...metadata,
          ownerReferences: [{ ...metadata.ownerReferences[0], uid: 'different' }],
        },
      },
    });
    renderDetail();
    expect(await screen.findByText(/not managed by this SealedSecret/)).toBeInTheDocument();
  });

  it.each([
    ['patch', { 'sealedsecrets.bitnami.com/patch': 'true' }, /Independent Secret/],
    ['unknown', {}, /Owner could not be verified/],
  ] as const)('withholds actions for %s targets', async (_, annotations, message) => {
    fakeCluster({
      ...cluster,
      [SECRET]: { metadata: { ...metadata, ownerReferences: [], annotations } },
    });
    renderDetail();
    await screen.findByText(message);
    expect(screen.queryByRole('button', { name: /Show value/ })).toBeNull();
  });
  it('uses the exact metadata GET for a named Secret grant', async () => {
    const requests = fakeCluster({
      ...cluster,
      'POST /apis/authorization.k8s.io/v1/selfsubjectaccessreviews': { status: { allowed: false } },
    });
    renderDetail();
    await screen.findByRole('button', { name: 'Show value of password' });
    expect(
      requests.some(q => q.path === SECRET && q.accept?.includes('PartialObjectMetadata'))
    ).toBe(true);
  });
  it('hides stale conditions and messages until the controller observes the generation', async () => {
    fakeCluster({
      ...cluster,
      [SEALED_SECRET]: {
        ...sealedSecret,
        metadata: { ...sealedSecret.metadata, generation: 4 },
        status: {
          observedGeneration: 3,
          conditions: [{ type: 'Synced', status: 'True', message: 'old message' }],
        },
      },
    });
    renderDetail();
    await screen.findByText('Pending');
    expect(screen.queryByText('old message')).toBeNull();
  });
  it('saves the re-encrypted data', async () => {
    const requests = fakeCluster({
      ...cluster,
      [SERVICE]: { spec: { ports: [{ port: 8080 }] } },
      [ROTATE]: { ...sealedSecret, spec: { encryptedData: { password: 'AgNew' } } },
      [`PUT ${SEALED_SECRET}`]: ({ body }: FakeRequest) => body,
    });
    renderDetail();
    await userEvent.click(await screen.findByRole('button', { name: /^Re-encrypt/ }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByText('Re-encrypt'));

    await screen.findByText('Re-encrypted db');
    const put = requests.find(request => request.method === 'PUT');
    expect(put?.body).toMatchObject({
      metadata: { resourceVersion: '7' },
      spec: { encryptedData: { password: 'AgNew' }, template: { type: 'Opaque' } },
    });
  });

  it.each([
    {},
    { other: 'extra' },
    { password: '' },
    { password: 123, username: 'ok' },
    { password: ' ', username: 'ok' },
    { password: 'new', username: 'ok', extra: 'extra' },
    { password: 'new', extra: 'extra' },
    { password: 'new' },
  ])('rejects invalid rotation response %j without writing', async encryptedData => {
    const original = {
      ...sealedSecret,
      spec: { encryptedData: { password: 'old', username: 'old' } },
    };
    const requests = fakeCluster({
      ...cluster,
      [SEALED_SECRET]: original,
      [SERVICE]: { spec: { ports: [{ port: 8080 }] } },
      [ROTATE]: { ...original, spec: { encryptedData } },
    });
    renderDetail();
    await userEvent.click(await screen.findByRole('button', { name: /^Re-encrypt/ }));
    await userEvent.click(within(screen.getByRole('dialog')).getByText('Re-encrypt'));
    await screen.findByText(/Failed to re-encrypt db/);
    expect(requests.some(request => request.method === 'PUT')).toBe(false);
  });

  it('does not claim success if the controller refuses to re-encrypt', async () => {
    const requests = fakeCluster({ ...cluster, [SERVICE]: { spec: { ports: [{ port: 8080 }] } } });
    renderDetail();
    await userEvent.click(await screen.findByRole('button', { name: /^Re-encrypt/ }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByText('Re-encrypt'));

    await screen.findByText(/Failed to re-encrypt db/);
    expect(requests.some(request => request.method === 'PUT')).toBe(false);
  });

  it('says so if Sealed Secrets is not installed', async () => {
    fakeCluster({});
    renderDetail();
    await waitFor(() => expect(screen.getByText(/is not installed/)).toBeInTheDocument());
  });
});
