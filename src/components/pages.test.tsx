import { K8s } from '@kinvolk/headlamp-plugin/lib';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { PluginSettings } from '../lib/config';
import { CLUSTER, fakeCluster, renderInHeadlamp, status } from '../testing/headlamp';
import { SealedSecretList } from './SealedSecretList';
import { SealingKeysView } from './SealingKeysView';
import { SecretDetailsSection } from './SecretDetailsSection';
import { SettingsPage } from './SettingsPage';

const API = '/apis/bitnami.com/v1alpha1';

function sealedSecret(name: string, conditions?: { type: string; status: string }[]) {
  return {
    apiVersion: 'bitnami.com/v1alpha1',
    kind: 'SealedSecret',
    metadata: { name, namespace: 'team-a', uid: name, resourceVersion: '1' },
    spec: { encryptedData: { a: '', b: '' } },
    status: { conditions },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('SealedSecretList', () => {
  it('lists SealedSecrets with their status', async () => {
    fakeCluster({
      [API]: {},
      [`${API}/sealedsecrets`]: {
        kind: 'SealedSecretList',
        metadata: { resourceVersion: '1' },
        items: [
          sealedSecret('good', [{ type: 'Synced', status: 'True' }]),
          sealedSecret('bad', [{ type: 'Synced', status: 'False' }]),
          sealedSecret('new'),
        ],
      },
    });
    renderInHeadlamp(<SealedSecretList />, { path: '/sealedsecrets' });
    expect(await screen.findByText('good')).toBeInTheDocument();
    expect(screen.getByText('Synced')).toBeInTheDocument();
    expect(screen.getByText('Not Synced')).toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create Sealed Secret' })).toBeInTheDocument();
  });
});

describe('SealingKeysView', () => {
  it('distinguishes missing permission from missing keys', async () => {
    fakeCluster({ '/api/v1/namespaces/kube-system/secrets': status(403, 'Forbidden') });
    renderInHeadlamp(<SealingKeysView />);
    expect(await screen.findByText(/Failed to list the sealing keys.*Forbidden/)).toBeVisible();
    expect(await screen.findByText(/Failed to fetch the certificate/)).toBeVisible();
    expect(await screen.findByText('Not available')).toBeVisible();
  });
});

describe('SecretDetailsSection', () => {
  const secret = (ownerReferences: unknown[]) =>
    new K8s.ResourceClasses.Secret(
      {
        kind: 'Secret',
        metadata: { name: 'db', namespace: 'team-a', ownerReferences },
      } as never,
      CLUSTER
    );

  it('shows the SealedSecret that manages a Secret', async () => {
    fakeCluster({ [`${API}/namespaces/team-a/sealedsecrets/db`]: sealedSecret('db') });
    const owner = { kind: 'SealedSecret', apiVersion: 'bitnami.com/v1alpha1', name: 'db' };
    renderInHeadlamp(<SecretDetailsSection resource={secret([owner])} />);
    expect(await screen.findByText('Strict')).toBeInTheDocument();
  });

  it('reports a SealedSecret that cannot be read', async () => {
    fakeCluster({});
    const owner = { kind: 'SealedSecret', apiVersion: 'bitnami.com/v1alpha1', name: 'db' };
    renderInHeadlamp(<SecretDetailsSection resource={secret([owner])} />);
    expect(await screen.findByText(/Failed to load the SealedSecret/)).toBeInTheDocument();
  });

  it.each([
    [
      'other Secrets',
      secret([{ kind: 'Certificate', apiVersion: 'cert-manager.io/v1', name: 'x' }]),
    ],
    ['a resource that is still loading', null],
  ])('shows nothing for %s', (_, resource) => {
    renderInHeadlamp(<SecretDetailsSection resource={resource} />);
    expect(screen.queryByText('Sealed Secret')).not.toBeInTheDocument();
  });
});

describe('SettingsPage', () => {
  function SettingsWithDraft({ onDraft }: { onDraft: (draft: PluginSettings) => void }) {
    const [data, setData] = React.useState<PluginSettings>();
    return (
      <SettingsPage
        data={data}
        onDataChange={draft => {
          setData(draft);
          onDraft(draft);
        }}
      />
    );
  }

  it('hands a draft for the selected cluster to Headlamp', async () => {
    fakeCluster({});
    vi.spyOn(K8s, 'useClustersConf').mockReturnValue({
      a: { name: 'a' },
      b: { name: 'b' },
    } as never);
    const onDraft = vi.fn();
    renderInHeadlamp(<SettingsWithDraft onDraft={onDraft} />);

    await userEvent.click(screen.getByRole('combobox', { name: 'Cluster' }));
    await userEvent.click(screen.getByRole('option', { name: 'b' }));
    const namespace = screen.getByRole('textbox', { name: 'Controller namespace' });
    await userEvent.clear(namespace);
    expect(screen.getByText('Invalid settings are not used')).toBeInTheDocument();
    await userEvent.type(namespace, 'infra');

    await waitFor(() =>
      expect(onDraft).toHaveBeenLastCalledWith({
        clusters: {
          b: { controllerName: 'sealed-secrets-controller', controllerNamespace: 'infra' },
        },
      })
    );
  });
});
