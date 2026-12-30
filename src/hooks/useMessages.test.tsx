import host from '@kinvolk/headlamp-plugin/lib/i18n/config';
import { initializePluginI18n } from '@kinvolk/headlamp-plugin/lib/plugin/pluginI18n';
import { act, renderHook, waitFor } from '@testing-library/react';
import spanish from '../../locales/es/translation.json';
import pkg from '../../package.json';
import { controllerError, Message } from '../lib/messages';
import { validateTypeKeys } from '../lib/secretTypes';
import { useMessages } from './useMessages';

afterEach(() => vi.unstubAllGlobals());

it('loads the packaged catalogue through Headlamp and falls back to English', async () => {
  const get = vi.fn(async () => new Response(JSON.stringify(spanish)));
  vi.stubGlobal('fetch', get);
  await initializePluginI18n(pkg.name, pkg, '/plugins/sealed-secrets');
  expect(get).toHaveBeenCalledWith(expect.stringMatching(/\/locales\/es\/translation.json$/));
  const { result } = renderHook(useMessages);
  await act(async () => {
    await host.changeLanguage('es');
  });
  await waitFor(() => expect(result.current('Create')).toBe('Crear'));
  expect(result.current('Show value of {{key}}', { key: 'demo' })).toBe('Mostrar el valor de demo');
  const translate = result.current;
  const placeholders = (text: string) => (text.match(/{{\w+}}/g) ?? []).sort();
  for (const key of Object.keys(spanish) as Message[]) {
    const translation = spanish[key];
    expect(translation.trim(), key).not.toBe('');
    expect(placeholders(translation), key).toEqual(placeholders(key));
    expect(translate(key), key).toBe(translation);
  }
  expect(validateTypeKeys('kubernetes.io/tls', ['tls.crt'], translate)).toBe(
    'Los Secrets de tipo kubernetes.io/tls necesitan las siguientes claves: tls.key'
  );
  expect(translate('{{count}} day left', { count: 1 })).toBe('Queda 1 día');
  expect(translate('{{count}} days left', { count: 2 })).toBe('Quedan 2 días');
  expect(controllerError('Not a valid certificate: example', translate)).toBe(
    'El certificado no es válido: example'
  );
  expect(controllerError('Forbidden', translate)).toBe('Forbidden');
  const diagnostic = 'test/a & b <c> {{key}} $t(Create)';
  expect(translate('Failed to copy: {{error}}', { error: diagnostic })).toBe(
    'No se pudo copiar: ' + diagnostic
  );
  await act(async () => {
    await host.changeLanguage('fr');
  });
  expect(result.current('Create')).toBe('Create');
  expect(result.current('Failed to copy: {{error}}', { error: diagnostic })).toBe(
    'Failed to copy: ' + diagnostic
  );
});
