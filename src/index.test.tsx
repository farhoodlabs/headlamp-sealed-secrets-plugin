import { matchPath } from 'react-router-dom';
import { beforeAll, vi } from 'vitest';

const { registerRoute, registerSidebarEntry, registerPluginSettings } = vi.hoisted(() => ({
  registerRoute: vi.fn(),
  registerSidebarEntry: vi.fn(),
  registerPluginSettings: vi.fn(),
}));

vi.mock('@kinvolk/headlamp-plugin/lib', async importOriginal => ({
  ...(await importOriginal<object>()),
  registerRoute,
  registerSidebarEntry,
  registerPluginSettings,
}));

interface TestRoute {
  path: string;
  name: string;
  sidebar: string;
  exact: boolean;
}

describe('plugin registration', () => {
  beforeAll(async () => {
    await import('./index');
  });

  const routes = (): TestRoute[] => registerRoute.mock.calls.map(([route]) => route);

  it.each([
    ['/sealedsecrets', 'sealedsecrets'],
    ['/sealedsecrets/keys', 'sealingkeys'],
    ['/sealedsecrets/team-a/db', 'sealedsecret'],
    ['/sealedsecrets/keys/db', 'sealedsecret'],
  ])('%s is matched by exactly one route, whatever the order', (url, name) => {
    expect(
      routes()
        .filter(route => matchPath(url, route))
        .map(route => route.name)
    ).toEqual([name]);
  });

  it('has a sidebar entry for every route', () => {
    const entries = registerSidebarEntry.mock.calls.map(([entry]) => entry.name);
    routes().forEach(route => expect(entries).toContain(route.sidebar));
  });

  it('registers the settings under the name of the package', async () => {
    const { name } = await import('../package.json');
    expect(registerPluginSettings).toHaveBeenCalledWith(name, expect.anything(), true);
  });
});
