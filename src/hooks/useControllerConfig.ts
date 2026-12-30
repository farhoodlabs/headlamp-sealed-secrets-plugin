import { ConfigStore, K8s } from '@kinvolk/headlamp-plugin/lib';
import React from 'react';
import { PLUGIN_NAME, PluginSettings, resolveConfig } from '../lib/config';

const useSettings = new ConfigStore<PluginSettings | undefined>(PLUGIN_NAME).useConfig();

/** The current cluster and the controller location configured for it. */
export function useControllerConfig() {
  const cluster = K8s.useCluster() ?? '';
  const settings = useSettings();
  const config = React.useMemo(() => resolveConfig(settings, cluster), [settings, cluster]);
  return { cluster, config };
}
