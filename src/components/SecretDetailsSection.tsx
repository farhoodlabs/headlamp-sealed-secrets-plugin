import { K8s } from '@kinvolk/headlamp-plugin/lib';
import { Link, NameValueTable, SectionBox } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import React from 'react';
import { useMessages } from '../hooks/useMessages';
import { DETAILS_ROUTE, formatScope, SealedSecret } from '../lib/SealedSecretCRD';
import { SyncStatusLabel } from './SyncStatusLabel';

interface OwnerSectionProps {
  name: string;
  namespace: string;
  cluster: string;
  uid: string;
}

function OwnerSection({ name, namespace, cluster, uid }: OwnerSectionProps) {
  const t = useMessages();
  const [sealedSecret, error] = SealedSecret.useGet(name, namespace, { cluster });

  if (!sealedSecret || !uid || sealedSecret.metadata.uid !== uid) {
    if (!sealedSecret && !error) return null;
    return (
      <SectionBox title={t('Sealed Secret')}>
        {error
          ? t('Failed to load the SealedSecret: {{error}}', { error: error.message })
          : t('The referenced SealedSecret has been replaced.')}
      </SectionBox>
    );
  }
  return (
    <SectionBox title={t('Sealed Secret')}>
      <NameValueTable
        rows={[
          {
            name: t('Managed by'),
            value: (
              <Link routeName={DETAILS_ROUTE} params={{ namespace, name }} activeCluster={cluster}>
                {name}
              </Link>
            ),
          },
          {
            name: t('Scope'),
            hide: !sealedSecret,
            value: sealedSecret && t(formatScope(sealedSecret.scope)),
          },
          {
            name: t('Sync Status'),
            hide: !sealedSecret,
            value: sealedSecret && <SyncStatusLabel status={sealedSecret.syncStatus} />,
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
    ref =>
      ref.controller &&
      ref.kind === SealedSecret.kind &&
      ref.apiVersion.split('/')[0] === 'bitnami.com'
  );
  if (!owner) return null;

  return (
    <OwnerSection
      uid={owner.uid}
      name={owner.name}
      namespace={resource.metadata.namespace ?? ''}
      cluster={resource.cluster}
    />
  );
}
