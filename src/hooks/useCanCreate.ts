import { K8s } from '@kinvolk/headlamp-plugin/lib';
import React from 'react';
import { SealedSecret } from '../lib/SealedSecretCRD';
import { isValidDnsLabel } from '../lib/validators';

const DEBOUNCE_MS = 300;

/**
 * Whether the user may create SealedSecrets in a namespace.
 *
 * @returns undefined while unknown, or if the check itself failed. The API server has the
 *   last word in any case.
 */
export function useCanCreate(namespace: string): boolean | undefined {
  const cluster = K8s.useCluster() ?? undefined;
  const [allowed, setAllowed] = React.useState<boolean>();

  React.useEffect(() => {
    setAllowed(undefined);
    if (!isValidDnsLabel(namespace)) return;

    let cancelled = false;
    // The namespace can be typed, do not send a request for every character.
    const timer = setTimeout(async () => {
      try {
        const review = await SealedSecret.getAuthorization('create', { namespace }, cluster);
        if (!cancelled) setAllowed(review?.status?.allowed);
      } catch {
        // Stays unknown
      }
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cluster, namespace]);

  return allowed;
}
