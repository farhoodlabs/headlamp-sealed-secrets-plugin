/**
 * Plugin configuration
 *
 * Stored in Headlamp's plugin configuration (the store behind the Save button of
 * the plugin settings page), with one controller location per cluster.
 */

import { ConfigStore } from '@kinvolk/headlamp-plugin/lib';
import { ControllerConfig } from '../types';
import { isValidDnsLabel } from './validators';

/** Must match the name in package.json, Headlamp uses it as the key of the settings page. */
export const PLUGIN_NAME = 'sealed-secrets';

export const DEFAULT_CONFIG: ControllerConfig = {
  controllerName: 'sealed-secrets-controller',
  controllerNamespace: 'kube-system',
};

export interface PluginSettings {
  clusters?: Record<string, Partial<ControllerConfig>>;
}

/** localStorage key of versions up to 1.0.2, which had one setting for all clusters. */
const LEGACY_STORAGE_KEY = 'sealed-secrets-plugin-config';

const store = new ConfigStore<PluginSettings | undefined>(PLUGIN_NAME);

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function legacyConfig(): Record<string, unknown> {
  try {
    return asRecord(JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) ?? '{}'));
  } catch {
    return {};
  }
}

/**
 * Controller location for a cluster.
 *
 * The values end up in API request paths, so anything that is not a valid name is
 * dropped in favour of the next source: cluster settings, settings of versions up to
 * 1.0.2, defaults.
 */
export function resolveConfig(
  settings: PluginSettings | undefined,
  cluster: string
): ControllerConfig {
  const sources = [asRecord(asRecord(settings?.clusters)[cluster]), legacyConfig()];
  const pick = (field: keyof ControllerConfig) => {
    const valid = sources
      .map(source => source[field])
      .find((value): value is string => typeof value === 'string' && isValidDnsLabel(value));
    return valid ?? DEFAULT_CONFIG[field];
  };
  return {
    controllerName: pick('controllerName'),
    controllerNamespace: pick('controllerNamespace'),
  };
}

export function getControllerConfig(cluster: string): ControllerConfig {
  return resolveConfig(store.get(), cluster);
}
