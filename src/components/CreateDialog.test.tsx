import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { createCertificate } from '../testing/certificate';
import { fakeCluster, FakeRequest, renderInHeadlamp } from '../testing/headlamp';
import { CreateDialog } from './CreateDialog';

const SERVICES = '/api/v1/namespaces/kube-system/services';
const CREATE = 'POST /apis/bitnami.com/v1alpha1/namespaces/team-a/sealedsecrets';
const REVIEW = 'POST /apis/authorization.k8s.io/v1/selfsubjectaccessreviews';

const { pem } = createCertificate();
const cluster = {
  [`${SERVICES}/sealed-secrets-controller`]: { spec: { ports: [{ port: 8080 }] } },
  [`${SERVICES}/http:sealed-secrets-controller:/proxy/v1/cert.pem`]: pem,
  [REVIEW]: { status: { allowed: true } },
  [CREATE]: ({ body }: FakeRequest) => body,
};

function renderDialog(path = '/sealedsecrets?namespace=team-a') {
  const onClose = vi.fn();
  renderInHeadlamp(<CreateDialog onClose={onClose} />, { path, route: '/sealedsecrets' });
  return onClose;
}

const createButton = () => screen.getByRole('button', { name: 'Create' });
const field = (name: string | RegExp) => screen.getByRole('textbox', { name });

afterEach(() => vi.unstubAllGlobals());

describe('CreateDialog', () => {
  it('creates a SealedSecret without sending the plaintext anywhere', async () => {
    const requests = fakeCluster(cluster);
    const onClose = renderDialog();
    await screen.findByText('SHA-256 fingerprint');

    await userEvent.type(field(/^Name/), 'db');
    await userEvent.type(field('Key'), 'password');
    await userEvent.type(field('Value'), 'hunter2');
    await userEvent.click(createButton());

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const created = requests.find(({ method, path }) => `${method} ${path}` === CREATE);
    expect(created?.body).toMatchObject({
      kind: 'SealedSecret',
      metadata: { name: 'db', namespace: 'team-a' },
      spec: { encryptedData: { password: expect.any(String) }, template: { type: 'Opaque' } },
    });
    const sent = JSON.stringify(requests);
    expect(sent).not.toContain('hunter2');
    expect(sent).not.toContain(btoa('hunter2'));
  });

  it('offers the keys that a type needs', async () => {
    fakeCluster(cluster);
    renderDialog();
    await userEvent.click(screen.getByRole('combobox', { name: 'Type' }));
    await userEvent.click(screen.getByRole('option', { name: /dockerconfigjson/ }));
    expect(field('Key')).toHaveValue('.dockerconfigjson');
  });

  it('shows what is wrong with the input', async () => {
    const requests = fakeCluster(cluster);
    renderDialog();
    await screen.findByText('SHA-256 fingerprint');
    await userEvent.type(field(/^Name/), 'Not Valid');
    await userEvent.click(createButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('Name may contain lowercase');
    expect(requests.some(({ method, path }) => `${method} ${path}` === CREATE)).toBe(false);
  });

  it('does not offer creation in a namespace without permission', async () => {
    fakeCluster({ ...cluster, [REVIEW]: { status: { allowed: false } } });
    renderDialog();
    expect(await screen.findByText(/not allowed to create SealedSecrets/)).toBeInTheDocument();
    expect(createButton()).toBeDisabled();
  });

  it('does not offer creation without a certificate', async () => {
    fakeCluster({});
    renderDialog();
    expect(await screen.findByText(/Failed to fetch the certificate/)).toBeInTheDocument();
    expect(createButton()).toBeDisabled();
  });
});
