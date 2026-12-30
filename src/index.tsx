/**
 * Headlamp Sealed Secrets Plugin
 *
 * Lists, creates and re-encrypts Bitnami Sealed Secrets. Values are encrypted in the
 * browser with the public certificate of the controller.
 *
 * @see https://github.com/bitnami-labs/sealed-secrets
 */

import {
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
import { PLUGIN_NAME } from './lib/config';
import { DETAILS_ROUTE, LIST_ROUTE } from './lib/SealedSecretCRD';

registerSidebarEntry({
  parent: null,
  name: 'sealed-secrets',
  label: 'Sealed Secrets',
  icon: 'mdi:lock',
  url: '/sealedsecrets',
});

registerSidebarEntry({
  parent: 'sealed-secrets',
  name: 'sealed-secrets-list',
  label: 'All Sealed Secrets',
  url: '/sealedsecrets',
});

registerSidebarEntry({
  parent: 'sealed-secrets',
  name: 'sealing-keys',
  label: 'Sealing Keys',
  url: '/sealedsecrets/keys',
});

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
