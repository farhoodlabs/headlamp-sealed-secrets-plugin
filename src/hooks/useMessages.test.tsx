import host from '@kinvolk/headlamp-plugin/lib/i18n/config';
import { initializePluginI18n } from '@kinvolk/headlamp-plugin/lib/plugin/pluginI18n';
import { act, renderHook, waitFor } from '@testing-library/react';
import spanish from '../../locales/es/translation.json';
import pkg from '../../package.json';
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
  await act(async () => {
    await host.changeLanguage('fr');
  });
  expect(result.current('Create')).toBe('Create');
});
