/**
 * Headlamp Sealed Secrets Plugin
 *
 * Lists, creates and re-encrypts Bitnami Sealed Secrets. Values are encrypted in the
 * browser with the public certificate of the controller.
 *
 * @see https://github.com/bitnami-labs/sealed-secrets
 */

import {
  registerAppBarAction,
  registerDetailsViewSection,
  registerPluginSettings,
  registerRoute,
  registerSidebarEntry,
} from '@kinvolk/headlamp-plugin/lib';
import React from 'react';
import { SealedSecretDetail } from './components/SealedSecretDetail';
import { SealedSecretList } from './components/SealedSecretList';
import { SealingKeysView } from './components/SealingKeysView';
import { SecretDetailsSection } from './components/SecretDetailsSection';
import { SettingsPage } from './components/SettingsPage';
import { useMessages } from './hooks/useMessages';
import { PLUGIN_NAME } from './lib/config';
import { english } from './lib/messages';
import { DETAILS_ROUTE, LIST_ROUTE } from './lib/SealedSecretCRD';

registerSidebarEntry({
  parent: null,
  name: 'sealed-secrets',
  label: 'Sealed Secrets',
  icon: 'mdi:lock',
  url: '/sealedsecrets',
});

function registerNavigation(all: string, keys: string) {
  registerSidebarEntry({
    parent: 'sealed-secrets',
    name: 'sealed-secrets-list',
    label: all,
    url: '/sealedsecrets',
  });

  registerSidebarEntry({
    parent: 'sealed-secrets',
    name: 'sealing-keys',
    label: keys,
    url: '/sealedsecrets/keys',
  });
}

registerNavigation(english('All Sealed Secrets'), english('Sealing Keys'));

// Headlamp accepts only strings for sidebar labels. Its app bar stays mounted
// across pages, so update the same entry IDs when the host changes language.
function SidebarLanguage() {
  const t = useMessages();
  const all = t('All Sealed Secrets');
  const keys = t('Sealing Keys');
  React.useEffect(() => {
    registerNavigation(all, keys);
  }, [all, keys]);
  return null;
}

registerAppBarAction(SidebarLanguage);

// The three paths differ in their number of segments or are exact, so none of them can
// match a URL of another one, whatever order Headlamp evaluates them in.
registerRoute({
  path: '/sealedsecrets',
  name: LIST_ROUTE,
  sidebar: 'sealed-secrets-list',
  exact: true,
  component: () => <SealedSecretList />,
});

registerRoute({
  path: '/sealedsecrets/keys',
  name: 'sealingkeys',
  sidebar: 'sealing-keys',
  exact: true,
  component: () => <SealingKeysView />,
});

registerRoute({
  path: '/sealedsecrets/:namespace/:name',
  name: DETAILS_ROUTE,
  sidebar: 'sealed-secrets-list',
  exact: true,
  component: () => <SealedSecretDetail />,
});

registerDetailsViewSection(({ resource }) => <SecretDetailsSection resource={resource} />);

registerPluginSettings(PLUGIN_NAME, SettingsPage, true);
