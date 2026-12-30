import { act, fireEvent, screen, waitFor } from '@testing-library/react';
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

  it('requires a single target and sends no requests in a multi-cluster view', async () => {
    const requests = fakeCluster(cluster);
    renderInHeadlamp(<CreateDialog onClose={vi.fn()} />, { clusters: 'a+b' });
    expect(await screen.findByText(/Select a single cluster/)).toBeVisible();
    expect(requests).toHaveLength(0);
  });

  it('waits for file reads, keeps key edits and ignores superseded reads', async () => {
    fakeCluster(cluster);
    renderDialog();
    await screen.findByText('SHA-256 fingerprint');
    const input = screen.getByLabelText('Use a file as value of new key');
    let finish: (value: ArrayBuffer) => void;
    const first = new File(['a'], 'first.txt');
    first.arrayBuffer = () =>
      new Promise(resolve => {
        finish = resolve;
      });
    const last = new File(['b'], 'last.txt');
    last.arrayBuffer = async () => new Uint8Array([2]).buffer;
    fireEvent.change(input, { target: { files: [first] } });
    expect(createButton()).toBeDisabled();
    fireEvent.change(field('Key'), { target: { value: 'custom' } });
    fireEvent.change(input, { target: { files: [last] } });
    await screen.findByDisplayValue(/last.txt/);
    await act(async () => finish(new Uint8Array([1]).buffer));
    expect(field('Key')).toHaveValue('custom');
    expect(field('Value')).toHaveValue('last.txt (1 bytes)');
    expect(createButton()).toBeEnabled();
  });

  it.each([true, false])('blocks failed file input (oversized %s)', async oversized => {
    fakeCluster(cluster);
    renderDialog();
    await screen.findByText('SHA-256 fingerprint');
    const file = new File([new Uint8Array(oversized ? 1048577 : 1)], 'input');
    file.arrayBuffer = vi.fn().mockRejectedValue(new Error('read failed'));
    fireEvent.change(screen.getByLabelText('Use a file as value of new key'), {
      target: { files: [file] },
    });
    await screen.findByText(oversized ? /exceeds 1 MiB/ : /Could not read/);
    expect(file.arrayBuffer).toHaveBeenCalledTimes(oversized ? 0 : 1);
    expect(createButton()).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: /Remove file/ }));
    expect(createButton()).toBeEnabled();
  });

  it.each(['username', 'password'])('submits only the supplied basic-auth %s', async key => {
    const requests = fakeCluster(cluster);
    const close = renderDialog();
    await screen.findByText('SHA-256 fingerprint');
    await userEvent.type(field(/^Name/), 'demo');
    await userEvent.click(screen.getByRole('combobox', { name: 'Type' }));
    await userEvent.click(screen.getByRole('option', { name: /basic-auth/ }));
    await userEvent.type(
      screen.getAllByRole('textbox', { name: 'Value' })[key === 'username' ? 0 : 1],
      'fixture'
    );
    await userEvent.click(createButton());
    await waitFor(() => expect(close).toHaveBeenCalled());
    const body = requests.find(r => r.method + ' ' + r.path === CREATE)?.body as {
      spec: { encryptedData: Record<string, string> };
    };
    expect(Object.keys(body.spec.encryptedData)).toEqual([key]);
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
