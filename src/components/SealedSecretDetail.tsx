import { ApiProxy, K8s } from '@kinvolk/headlamp-plugin/lib';
import {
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
import { useMessages } from '../hooks/useMessages';
import { errorMessage, errorStatus } from '../lib/errors';
import { Association, association } from '../lib/ownership';
import { formatScope, SealedSecret } from '../lib/SealedSecretCRD';
import { Err, Ok } from '../types';
import { ReencryptButton } from './ReencryptButton';
import { RequireSealedSecrets } from './RequireSealedSecrets';
import { SecretValueDialog } from './SecretValueDialog';
import { SyncStatusLabel } from './SyncStatusLabel';

function EncryptedDataSection({ item, canShow }: { item: SealedSecret; canShow: boolean }) {
  const t = useMessages();
  const [shownKey, setShownKey] = React.useState<string | null>(null);

  return (
    <SectionBox title={t('Encrypted Data')}>
      <SimpleTable
        data={Object.entries(item.spec.encryptedData ?? {})}
        columns={[
          { label: t('Key'), getter: ([key]) => key },
          {
            label: t('Encrypted Value'),
            getter: ([, value]) => (value.length > 40 ? `${value.slice(0, 40)}…` : value),
          },
          {
            label: t('Actions'),
            getter: ([key]) =>
              canShow && (
                <Button
                  size="small"
                  onClick={() => setShownKey(key)}
                  aria-label={t('Show value of {{key}}', { key })}
                >
                  {t('Show value')}
                </Button>
              ),
          },
        ]}
        emptyMessage={t('This SealedSecret has no encrypted data.')}
      />
      {canShow && shownKey !== null && (
        <SecretValueDialog
          sealedSecret={item}
          secretKey={shownKey}
          onClose={() => setShownKey(null)}
        />
      )}
    </SectionBox>
  );
}

/** A successful metadata GET authorizes this exact name, namespace and cluster.
 * No broad permission review or full Secret read is needed to display the action. */
function SecretSections({ item }: { item: SealedSecret }) {
  const t = useMessages();
  const name = item.getName();
  const namespace = item.getNamespace() ?? '';
  const { cluster } = item;
  const { resourceVersion } = item.metadata;

  const { value: secret, error } = useAsyncResult<Association | 'missing'>(
    React.useCallback(async () => {
      try {
        const { metadata }: { metadata: K8s.cluster.KubeMetadata } = await ApiProxy.clusterRequest(
          `/api/v1/namespaces/${namespace}/secrets/${name}`,
          {
            cluster,
            headers: { Accept: 'application/json;as=PartialObjectMetadata;g=meta.k8s.io;v=v1' },
          }
        );
        return Ok(association(item, metadata));
      } catch (error) {
        return errorStatus(error) === 404 ? Ok('missing') : Err(errorMessage(error));
      }
    }, [cluster, namespace, name, item]),
    // The controller updates the SealedSecret after it has written the Secret, so a new
    // resourceVersion is the moment to look again.
    resourceVersion
  );

  return (
    <>
      <EncryptedDataSection item={item} canShow={secret === 'owned'} />
      <TemplateSection item={item} />
      {(secret || error) && (
        <SectionBox title={t('Resulting Secret')}>
          <NameValueTable
            rows={[
              {
                name: t('Status'),
                value: (
                  <>
                    {secret === 'owned' && (
                      <StatusLabel status="success">{t('Exists')}</StatusLabel>
                    )}
                    {secret === 'missing' && (
                      <StatusLabel status="">{t('Not created yet')}</StatusLabel>
                    )}
                    {secret === 'foreign' && (
                      <StatusLabel status="warning">
                        {t('Exists, but is not managed by this SealedSecret')}
                      </StatusLabel>
                    )}
                    {secret === 'independent' && (
                      <StatusLabel status="">
                        {t('Independent Secret, ownership not assumed')}
                      </StatusLabel>
                    )}
                    {secret === 'unverified' && (
                      <StatusLabel status="warning">{t('Owner could not be verified')}</StatusLabel>
                    )}
                    {error}
                  </>
                ),
              },
              {
                name: t('Secret'),
                hide: !secret || secret === 'missing',
                value: (
                  <Link routeName="secret" params={{ namespace, name }} activeCluster={cluster}>
                    {name}
                  </Link>
                ),
              },
              {
                name: t('On deletion'),
                hide: secret !== 'owned',
                value: t('Deleted together with this SealedSecret'),
              },
            ]}
          />
        </SectionBox>
      )}
    </>
  );
}

function TemplateSection({ item }: { item: SealedSecret }) {
  const t = useMessages();
  const { type, metadata } = item.spec.template ?? {};
  return (
    <SectionBox title={t('Secret Template')}>
      <NameValueTable
        rows={[
          { name: t('Type'), value: type || 'Opaque' },
          {
            name: t('Labels'),
            hide: !metadata?.labels,
            value: <MetadataDictGrid dict={metadata?.labels ?? {}} />,
          },
          {
            name: t('Annotations'),
            hide: !metadata?.annotations,
            value: <MetadataDictGrid dict={metadata?.annotations ?? {}} />,
          },
        ]}
      />
    </SectionBox>
  );
}

export function SealedSecretDetail() {
  const t = useMessages();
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
            { name: t('Scope'), value: t(formatScope(item.scope)) },
            { name: t('Sync Status'), value: <SyncStatusLabel status={item.syncStatus} /> },
            {
              name: t('Status Message'),
              value: item.syncCondition?.message,
              hide: !item.syncCondition?.message,
            },
          ]
        }
        extraSections={item =>
          item && [
            {
              id: 'sealed-secrets.secret',
              section: (
                <SecretSections
                  key={JSON.stringify([item.cluster, item.metadata.uid])}
                  item={item}
                />
              ),
            },
          ]
        }
      />
    </RequireSealedSecrets>
  );
}
