/**
 * The main workflows in a real Headlamp with a real Sealed Secrets controller.
 * See up.sh for the setup.
 */
import { expect, Page, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const KUBECONFIG = process.env.E2E_KUBECONFIG ?? 'e2e/.work/kubeconfig';

function kubectl(...args: string[]): string {
  return execFileSync('kubectl', ['--kubeconfig', KUBECONFIG, ...args], { encoding: 'utf8' });
}

function getJson(kind: string, name: string, namespace = 'team-a') {
  return JSON.parse(kubectl('get', kind, name, '-n', namespace, '-o', 'json'));
}

const uniqueName = (prefix: string) => `${prefix}-${Date.now().toString(36)}`;

async function open(page: Page, path: string) {
  // Headlamp greets new users with a dialog on top of the page.
  await page.addLocatorHandler(page.getByText('Welcome to Headlamp'), async () => {
    await page.keyboard.press('Escape');
  });
  await page.goto(path);
}

async function createSealedSecret(page: Page, name: string, key: string, value: string) {
  await page.getByRole('button', { name: 'Create Sealed Secret' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('SHA-256 fingerprint')).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Name' }).fill(name);
  await dialog.getByRole('combobox', { name: /^Namespace/ }).fill('team-a');
  await dialog.getByRole('textbox', { name: 'Key' }).fill(key);
  await dialog.getByRole('textbox', { name: 'Value' }).fill(value);
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(dialog).toBeHidden();
}

test('create, open, reveal, re-encrypt and delete a SealedSecret', async ({ page }) => {
  const name = uniqueName('smoke');
  const value = 'pässwörd 🔑\nsecond line';

  await open(page, '/c/admin/sealedsecrets');
  await createSealedSecret(page, name, '.env', value);
  const row = page.getByRole('row', { name });
  await expect(row.getByText('Synced', { exact: true })).toBeVisible();
  const secret = getJson('secret', name);
  expect(Buffer.from(secret.data['.env'], 'base64').toString()).toBe(value);

  await row.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { name: `SealedSecret: ${name}` })).toBeVisible();
  await expect(page.getByText('Exists')).toBeVisible();

  await page.getByRole('button', { name: 'Show value of .env' }).click();
  const field = page.getByRole('textbox', { name: 'Value of .env' });
  await expect(field).toHaveValue('••••••••');
  await page.getByRole('button', { name: 'Show value', exact: true }).click();
  await expect(field).toHaveValue(value);
  await page.getByRole('button', { name: 'Close' }).last().click();

  const before = getJson('sealedsecret', name).spec.encryptedData['.env'];
  await page.getByRole('button', { name: /^Re-encrypt/ }).click();
  await page.getByRole('dialog').getByText('Re-encrypt', { exact: true }).click();
  await expect(page.getByText(`Re-encrypted ${name}`)).toBeVisible();
  await expect
    .poll(() => {
      const { metadata, spec, status } = getJson('sealedsecret', name);
      return {
        changed: spec.encryptedData['.env'] !== before,
        synced:
          status.observedGeneration === metadata.generation &&
          status.conditions[0].status === 'True',
      };
    })
    .toEqual({ changed: true, synced: true });

  // The native page of the Secret links back.
  await page.goto(`/c/admin/secrets/team-a/${name}`);
  await expect(page.getByRole('heading', { name: 'Sealed Secret', exact: true })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name, exact: true }).first().click();
  await expect(page.getByRole('heading', { name: `SealedSecret: ${name}` })).toBeVisible();

  kubectl('delete', 'sealedsecret', name, '-n', 'team-a');
});

test('sealing keys are listed without their private keys', async ({ page }) => {
  const responses: Promise<string>[] = [];
  page.on('response', response => {
    if (response.url().includes('/namespaces/kube-system/secrets')) responses.push(response.text());
  });

  // Through the sidebar: opening the URL directly does not show whether the entry works.
  await open(page, '/c/admin/sealedsecrets');
  await expect(page.getByRole('heading', { name: 'Sealed Secrets', exact: true })).toBeVisible();
  const sidebar = page.getByRole('navigation');
  await sidebar.getByText('Sealing Keys', { exact: true }).click();
  await expect(page).toHaveURL(/\/sealedsecrets\/keys$/);
  await expect(page.getByRole('heading', { name: 'Sealing Certificate' })).toBeVisible();
  await expect(page.getByText('Healthy')).toBeVisible();
  await expect(page.getByText('Active', { exact: true }).first()).toBeVisible();

  const bodies = await Promise.all(responses);
  expect(bodies).toHaveLength(1);
  const { items } = JSON.parse(bodies[0]);
  expect(items.length).toBeGreaterThan(0);
  items.forEach((item: object) =>
    expect(Object.keys(item).sort()).toEqual(['apiVersion', 'kind', 'metadata'])
  );

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download/ }).click();
  expect((await download).suggestedFilename()).toBe('sealed-secrets-cert.pem');

  await sidebar.getByText('All Sealed Secrets', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sealed Secrets', exact: true })).toBeVisible();
});

test.describe('Spanish interface', () => {
  test.use({ locale: 'es-ES' });

  test('loads translated navigation, accessible names and validation in Headlamp', async ({
    page,
  }) => {
    await page.addLocatorHandler(
      page
        .getByRole('dialog')
        .filter({ hasText: /Headlamp/i })
        .first(),
      async () => {
        await page.keyboard.press('Escape');
      }
    );
    await page.goto('/c/admin/sealedsecrets?lng=es&namespace=team-a');
    const sidebar = page.getByRole('navigation');
    await expect(sidebar.getByText('Claves de cifrado', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Crear un SealedSecret' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Huella SHA-256')).toBeVisible();
    await dialog.getByRole('textbox', { name: /^Nombre/ }).fill('demo');
    await dialog.getByRole('textbox', { name: 'Clave', exact: true }).fill('demo.key');
    await expect(
      dialog.getByRole('button', { name: 'Mostrar el valor de demo.key' })
    ).toBeVisible();
    await dialog.getByRole('button', { name: 'Crear', exact: true }).click();
    await expect(dialog.getByText('El valor de «demo.key» está vacío')).toBeVisible();
  });
});

test('a user with access to one namespace can list and create there', async ({ page }) => {
  const name = uniqueName('restricted');

  await open(page, '/c/restricted/sealedsecrets?namespace=team-a');
  await createSealedSecret(page, name, 'password', 'hunter2');
  await expect(page.getByRole('row', { name }).getByText('Synced', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Create Sealed Secret' }).click();
  await page
    .getByRole('combobox', { name: /^Namespace/ })
    .last()
    .fill('team-b');
  await expect(page.getByText('You are not allowed to create SealedSecrets')).toBeVisible();

  // This user cannot read Secrets.
  await page.goto(`/c/restricted/sealedsecrets/team-a/${name}`);
  await expect(page.getByRole('heading', { name: 'Encrypted Data' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Show value/ })).toHaveCount(0);

  kubectl('delete', 'sealedsecret', name, '-n', 'team-a');
});

test('settings are used for the selected cluster after saving', async ({ page }) => {
  await open(page, '/settings/plugins/sealed-secrets');
  // The backend can return the fixture contexts in either order.
  const cluster = page.getByRole('combobox', { name: 'Cluster', exact: true });
  await cluster.click();
  await page.getByRole('option', { name: 'admin', exact: true }).click();
  await expect(cluster).toHaveText('admin');
  await expect(page.getByText('Healthy')).toBeVisible();
  await page.getByRole('textbox', { name: 'Controller service name' }).fill('does-not-exist');
  await expect(page.getByText('Not available')).toBeVisible();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/plugins$/);
  // Headlamp writes the settings to localStorage with a delay.
  await page.waitForFunction(() => {
    const settings = JSON.parse(localStorage.getItem('pluginConfigs') ?? '{}')['sealed-secrets'];
    return settings?.clusters?.admin?.controllerName === 'does-not-exist';
  });

  await page.goto('/c/admin/sealedsecrets/keys');
  await expect(
    page.getByText(/Failed to fetch the certificate from kube-system\/does-not-exist/)
  ).toBeVisible();
  await page.goto('/c/restricted/sealedsecrets/keys');
  await expect(page.getByText('Healthy')).toBeVisible();
});
