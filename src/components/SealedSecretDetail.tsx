import { ApiProxy, K8s } from '@kinvolk/headlamp-plugin/lib';
import {
  AuthVisible,
  DetailsGrid,
  Link,
  MetadataDictGrid,
  NameValueTable,
  SectionBox,
  SimpleTable,
  StatusLabel,
} from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import { Button } from '@mui/material';
import React from 'react';
import { useParams } from 'react-router-dom';
import { useAsyncResult } from '../hooks/useAsyncResult';
import { errorMessage, errorStatus } from '../lib/errors';
import { formatScope, SealedSecret } from '../lib/SealedSecretCRD';
import { Err, Ok } from '../types';
import { ReencryptButton } from './ReencryptButton';
import { RequireSealedSecrets } from './RequireSealedSecrets';
import { SecretValueDialog } from './SecretValueDialog';
import { SyncStatusLabel } from './SyncStatusLabel';

const { Secret } = K8s.ResourceClasses;

function EncryptedDataSection({ item }: { item: SealedSecret }) {
  const [shownKey, setShownKey] = React.useState<string | null>(null);

  return (
    <SectionBox title="Encrypted Data">
      <SimpleTable
        data={Object.entries(item.spec.encryptedData ?? {})}
        columns={[
          { label: 'Key', getter: ([key]) => key },
          {
            label: 'Encrypted Value',
            getter: ([, value]) => (value.length > 40 ? `${value.slice(0, 40)}…` : value),
          },
          {
            label: 'Actions',
            getter: ([key]) => (
              <AuthVisible item={Secret} authVerb="get" namespace={item.getNamespace()}>
                <Button
                  size="small"
                  onClick={() => setShownKey(key)}
                  aria-label={`Show value of ${key}`}
                >
                  Show value
                </Button>
              </AuthVisible>
            ),
          },
        ]}
        emptyMessage="This SealedSecret has no encrypted data."
      />
      {shownKey !== null && (
        <SecretValueDialog
          sealedSecret={item}
          secretKey={shownKey}
          onClose={() => setShownKey(null)}
        />
      )}
    </SectionBox>
  );
}

/** Shows whether the Secret exists and belongs to the SealedSecret, without fetching its data. */
function ResultingSecretSection({ item }: { item: SealedSecret }) {
  const name = item.getName();
  const namespace = item.getNamespace() ?? '';
  const { cluster } = item;
  const { resourceVersion, uid } = item.metadata;

  const { value: secret, error } = useAsyncResult(
    React.useCallback(async () => {
      try {
        const { metadata }: { metadata: K8s.cluster.KubeMetadata } = await ApiProxy.clusterRequest(
          `/api/v1/namespaces/${namespace}/secrets/${name}`,
          {
            cluster,
            headers: { Accept: 'application/json;as=PartialObjectMetadata;g=meta.k8s.io;v=v1' },
          }
        );
        return Ok(metadata.ownerReferences?.some(owner => owner.uid === uid) ? 'owned' : 'foreign');
      } catch (error) {
        return errorStatus(error) === 404 ? Ok('missing') : Err(errorMessage(error));
      }
    }, [cluster, namespace, name, uid]),
    // The controller updates the SealedSecret after it has written the Secret, so a new
    // resourceVersion is the moment to look again.
    resourceVersion
  );

  if (!secret && !error) return null;

  return (
    <SectionBox title="Resulting Secret">
      <NameValueTable
        rows={[
          {
            name: 'Status',
            value: (
              <>
                {secret === 'owned' && <StatusLabel status="success">Exists</StatusLabel>}
                {secret === 'missing' && <StatusLabel status="">Not created yet</StatusLabel>}
                {secret === 'foreign' && (
                  <StatusLabel status="warning">
                    Exists, but is not managed by this SealedSecret
                  </StatusLabel>
                )}
                {error}
              </>
            ),
          },
          {
            name: 'Secret',
            hide: secret !== 'owned' && secret !== 'foreign',
            value: (
              <Link routeName="secret" params={{ namespace, name }} activeCluster={cluster}>
                {name}
              </Link>
            ),
          },
          {
            name: 'On deletion',
            hide: secret !== 'owned',
            value: 'Deleted together with this SealedSecret',
          },
        ]}
      />
    </SectionBox>
  );
}

function TemplateSection({ item }: { item: SealedSecret }) {
  const { type, metadata } = item.spec.template ?? {};
  return (
    <SectionBox title="Secret Template">
      <NameValueTable
        rows={[
          { name: 'Type', value: type || 'Opaque' },
          {
            name: 'Labels',
            hide: !metadata?.labels,
            value: <MetadataDictGrid dict={metadata?.labels ?? {}} />,
          },
          {
            name: 'Annotations',
            hide: !metadata?.annotations,
            value: <MetadataDictGrid dict={metadata?.annotations ?? {}} />,
          },
        ]}
      />
    </SectionBox>
  );
}

export function SealedSecretDetail() {
  const { namespace, name } = useParams<{ namespace: string; name: string }>();

  return (
    <RequireSealedSecrets>
      <DetailsGrid
        resourceType={SealedSecret}
        name={name}
        namespace={namespace}
        withEvents
        actions={item =>
          item && [{ id: 'sealed-secrets.re-encrypt', action: <ReencryptButton item={item} /> }]
        }
        extraInfo={item =>
          item && [
            { name: 'Scope', value: formatScope(item.scope) },
            { name: 'Sync Status', value: <SyncStatusLabel status={item.syncStatus} /> },
            {
              name: 'Status Message',
              value: item.syncCondition?.message,
              hide: !item.syncCondition?.message,
            },
          ]
        }
        extraSections={item =>
          item && [
            { id: 'sealed-secrets.data', section: <EncryptedDataSection item={item} /> },
            { id: 'sealed-secrets.template', section: <TemplateSection item={item} /> },
            { id: 'sealed-secrets.secret', section: <ResultingSecretSection item={item} /> },
          ]
        }
      />
    </RequireSealedSecrets>
  );
}
