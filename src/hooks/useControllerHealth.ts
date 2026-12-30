import React from 'react';
import { checkControllerHealth, ControllerHealth } from '../lib/controller';
import { ControllerConfig } from '../types';

const REFRESH_INTERVAL_MS = 30000;
/** The location can be typed on the settings page, do not send a request for every character. */
const DEBOUNCE_MS = 300;

/**
 * Health of a controller, checked again every 30 seconds.
 *
 * The last known status is kept during a check, it is null only before the first one.
 */
export function useControllerHealth(cluster: string, config: ControllerConfig) {
  const { controllerName, controllerNamespace } = config;
  const [health, setHealth] = React.useState<ControllerHealth | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    const check = async () => {
      const result = await checkControllerHealth(cluster, { controllerName, controllerNamespace });
      if (!cancelled) setHealth(result);
    };

    setHealth(null);
    const first = setTimeout(check, DEBOUNCE_MS);
    const interval = setInterval(check, REFRESH_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearTimeout(first);
      clearInterval(interval);
    };
  }, [cluster, controllerName, controllerNamespace]);

  return health;
}
