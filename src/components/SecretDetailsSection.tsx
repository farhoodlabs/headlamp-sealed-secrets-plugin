import { K8s } from '@kinvolk/headlamp-plugin/lib';
import { Link, NameValueTable, SectionBox } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import React from 'react';
import { DETAILS_ROUTE, formatScope, SealedSecret } from '../lib/SealedSecretCRD';
import { SyncStatusLabel } from './SyncStatusLabel';

interface OwnerSectionProps {
  name: string;
  namespace: string;
  cluster: string;
}

function OwnerSection({ name, namespace, cluster }: OwnerSectionProps) {
  const [sealedSecret, error] = SealedSecret.useGet(name, namespace, { cluster });

  return (
    <SectionBox title="Sealed Secret">
      <NameValueTable
        rows={[
          {
            name: 'Managed by',
            value: (
              <Link routeName={DETAILS_ROUTE} params={{ namespace, name }} activeCluster={cluster}>
                {name}
              </Link>
            ),
          },
          {
            name: 'Scope',
            hide: !sealedSecret,
            value: sealedSecret && formatScope(sealedSecret.scope),
          },
          {
            name: 'Sync Status',
            hide: !sealedSecret,
            value: sealedSecret && <SyncStatusLabel status={sealedSecret.syncStatus} />,
          },
          {
            name: 'Error',
            hide: !error,
            value: `Failed to load the SealedSecret: ${error?.message}`,
          },
        ]}
      />
    </SectionBox>
  );
}

/** Section for the details page of Secrets that were created from a SealedSecret. */
export function SecretDetailsSection({ resource }: { resource: K8s.cluster.KubeObject | null }) {
  if (resource?.kind !== 'Secret') return null;

  const owner = resource.metadata.ownerReferences?.find(
    ref => ref.kind === SealedSecret.kind && ref.apiVersion.split('/')[0] === 'bitnami.com'
  );
  if (!owner) return null;

  return (
    <OwnerSection
      name={owner.name}
      namespace={resource.metadata.namespace ?? ''}
      cluster={resource.cluster}
    />
  );
}
