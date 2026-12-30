import { K8s } from '@kinvolk/headlamp-plugin/lib';
import { PluginSettingsDetailsPure } from '@kinvolk/headlamp-plugin/lib/components/App/PluginSettings/PluginSettingsDetails';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { useHistory } from 'react-router-dom';
import { PluginSettings } from '../lib/config';
import { createCertificate } from '../testing/certificate';
import { FakeRequest } from '../testing/headlamp';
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
    metadata: {
      name,
      namespace: 'team-a',
      uid: name,
      creationTimestamp: '2025-01-01T00:00:00Z',
      resourceVersion: '1',
    },
    spec: { encryptedData: { a: '', b: '' } },
    status: { conditions },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('SealedSecretList', () => {
  it('keeps a healthy cluster visible when the first lacks the API', async () => {
    fakeCluster({
      [`${API}/sealedsecrets`]: ({ target }: FakeRequest) =>
        target === 'a'
          ? status(404, 'Not Found')
          : {
              kind: 'SealedSecretList',
              metadata: { resourceVersion: '1' },
              items: [sealedSecret('available')],
            },
    });
    renderInHeadlamp(<SealedSecretList />, { clusters: 'a+b', path: '/sealedsecrets' });
    expect(await screen.findByText('available')).toBeVisible();
  });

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
  it('shows separate controllers and removes old downloads on a target change', async () => {
    let history: ReturnType<typeof useHistory>;
    function View() {
      history = useHistory();
      return <SealingKeysView />;
    }
    const prefix = '/api/v1/namespaces/kube-system/services/';
    const requests = fakeCluster({
      [prefix + 'sealed-secrets-controller']: { spec: { ports: [{ port: 8080 }] } },
      [prefix + 'http:sealed-secrets-controller:/proxy/v1/cert.pem']: ({ target }: FakeRequest) =>
        target === 'a' ? createCertificate().pem : status(403, 'Forbidden'),
    });
    renderInHeadlamp(<View />, { clusters: 'a+b', path: '/sealedsecrets/keys' });
    await screen.findByRole('button', { name: 'Download Certificate' });
    await screen.findByText(/Failed to fetch the certificate/);
    expect(new Set(requests.map(q => q.target))).toEqual(new Set(['a', 'b']));
    act(() => history.push('/c/b/sealedsecrets/keys'));
    expect(screen.queryByRole('button', { name: 'Download Certificate' })).toBeNull();
  });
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
    const owner = {
      uid: 'db',
      controller: true,
      kind: 'SealedSecret',
      apiVersion: 'bitnami.com/v1alpha1',
      name: 'db',
    };
    renderInHeadlamp(<SecretDetailsSection resource={secret([owner])} />);
    expect(await screen.findByText('Strict')).toBeInTheDocument();
  });

  it('does not link a replacement object as owner', async () => {
    fakeCluster({ [`${API}/namespaces/team-a/sealedsecrets/db`]: sealedSecret('db') });
    const owner = {
      uid: 'previous',
      controller: true,
      kind: 'SealedSecret',
      apiVersion: 'bitnami.com/v1alpha1',
      name: 'db',
    };
    renderInHeadlamp(<SecretDetailsSection resource={secret([owner])} />);
    await screen.findByText(/has been replaced/);
    expect(screen.queryByText('Managed by')).toBeNull();
  });

  it('reports a SealedSecret that cannot be read', async () => {
    fakeCluster({});
    const owner = {
      uid: 'db',
      controller: true,
      kind: 'SealedSecret',
      apiVersion: 'bitnami.com/v1alpha1',
      name: 'db',
    };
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
  function host() {
    fakeCluster({});
    vi.spyOn(K8s, 'useClustersConf').mockReturnValue({
      a: { name: 'a' },
      b: { name: 'b' },
    } as never);
    const onSave = vi.fn();
    const plugin = {
      name: 'sealed-secrets',
      description: 'Sealed Secrets',
      homepage: '',
      isLoaded: true,
      settingsComponent: SettingsPage,
      displaySettingsComponentWithSaveButton: true,
    };
    const config = { clusters: { a: { controllerName: 'custom', controllerNamespace: 'infra' } } };
    renderInHeadlamp(
      <PluginSettingsDetailsPure
        plugin={plugin}
        config={config}
        onSave={onSave}
        onDelete={vi.fn()}
      />
    );
    return onSave;
  }

  it('preserves an invalidated pair on host Save for another cluster', async () => {
    const save = host();
    const name = screen.getByRole('textbox', { name: 'Controller service name' });
    await userEvent.type(name, 'x');
    await userEvent.clear(name);
    const button = screen.getByRole('button', { name: 'Save' });
    await waitFor(() => expect(button).toBeDisabled());
    await userEvent.click(screen.getByRole('combobox', { name: 'Cluster' }));
    await userEvent.click(screen.getByRole('option', { name: 'b' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Controller namespace' }), '-b');
    await userEvent.click(button);
    expect(save).toHaveBeenCalledWith({
      clusters: {
        a: { controllerName: 'custom', controllerNamespace: 'infra' },
        b: { controllerName: 'sealed-secrets-controller', controllerNamespace: 'kube-system-b' },
      },
    });
  });

  it('lets the host cancel a reset', async () => {
    const save = host();
    await userEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }));
    expect(screen.getByRole('textbox', { name: 'Controller namespace' })).toHaveValue(
      'kube-system'
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(save).not.toHaveBeenCalled();
  });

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
