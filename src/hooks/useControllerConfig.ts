import { ConfigStore } from '@kinvolk/headlamp-plugin/lib';
import React from 'react';
import { PLUGIN_NAME, PluginSettings, resolveConfig } from '../lib/config';

const useSettings = new ConfigStore<PluginSettings | undefined>(PLUGIN_NAME).useConfig();

/** The current cluster and the controller location configured for it. */
export function useControllerConfig(cluster: string) {
  const settings = useSettings();
  const config = React.useMemo(() => resolveConfig(settings, cluster), [settings, cluster]);
  return { cluster, config };
}
