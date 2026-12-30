import { ApiProxy, K8s } from '@kinvolk/headlamp-plugin/lib';
import { EmptyContent, Loader, SectionBox } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import { Link, Typography } from '@mui/material';
import React from 'react';
import { useAsyncResult } from '../hooks/useAsyncResult';
import { useMessages } from '../hooks/useMessages';
import { errorStatus } from '../lib/errors';
import { SEALED_SECRET_API_VERSION } from '../lib/SealedSecretCRD';
import { Ok } from '../types';

/**
 * Renders its children only if the cluster has the SealedSecret API.
 *
 * Asks API discovery, which every authenticated user may read, unlike the CRD itself.
 */
export function RequireSealedSecrets({ children }: React.PropsWithChildren<{}>) {
  const t = useMessages();
  const cluster = K8s.useCluster();
  const { value: installed } = useAsyncResult(
    React.useCallback(async () => {
      try {
        await ApiProxy.clusterRequest(`/apis/${SEALED_SECRET_API_VERSION}`, { cluster });
        return Ok(true);
      } catch (error) {
        // Only a 404 means that it is missing. Let the page itself report anything else.
        return Ok(errorStatus(error) !== 404);
      }
    }, [cluster])
  );

  if (installed === undefined) return <Loader title={t('Looking for Sealed Secrets')} />;
  if (installed) return <>{children}</>;

  return (
    <SectionBox title={t('Sealed Secrets')}>
      {/* EmptyContent puts every child on a line of its own */}
      <EmptyContent>
        <Typography>
          {t('Sealed Secrets is not installed in this cluster. See the')}{' '}
          <Link
            href="https://github.com/bitnami-labs/sealed-secrets#installation"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('installation instructions')}
          </Link>
          .
        </Typography>
      </EmptyContent>
    </SectionBox>
  );
}
