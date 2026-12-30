import { K8s } from '@kinvolk/headlamp-plugin/lib';
import {
  ActionButton,
  DateLabel,
  EmptyContent,
  Loader,
  SectionBox,
  SimpleTable,
  StatusLabel,
} from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import { Typography } from '@mui/material';
import React from 'react';
import { useAsyncResult } from '../hooks/useAsyncResult';
import { useControllerConfig } from '../hooks/useControllerConfig';
import { useMessages } from '../hooks/useMessages';
import { fetchCertificate, listSealingKeys, SealingKey } from '../lib/controller';
import { CertificateSummary } from './CertificateSummary';
import { ControllerStatus } from './ControllerStatus';

function downloadCertificate(pem: string) {
  const url = URL.createObjectURL(new Blob([pem], { type: 'application/x-pem-file' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'sealed-secrets-cert.pem';
  link.click();
  URL.revokeObjectURL(url);
}

function KeyStatus({ sealingKey }: { sealingKey: SealingKey }) {
  const t = useMessages();
  if (sealingKey.label === 'compromised')
    return <StatusLabel status="error">{t('Compromised')}</StatusLabel>;
  if (sealingKey.label === 'active')
    return <StatusLabel status="success">{t('Active')}</StatusLabel>;
  return <StatusLabel status="">{sealingKey.label || 'Unknown'}</StatusLabel>;
}

export function SealingKeysView() {
  const clusters = K8s.useSelectedClusters();
  return (
    <>
      {clusters.map(cluster => (
        <ClusterKeys key={cluster} cluster={cluster} />
      ))}
    </>
  );
}

function ClusterKeys({ cluster }: { cluster: string }) {
  const t = useMessages();
  const { config } = useControllerConfig(cluster);
  const { value: certificate, error: certificateError } = useAsyncResult(
    React.useCallback(() => fetchCertificate(cluster, config), [cluster, config])
  );
  const { value: keys, error: keysError } = useAsyncResult(
    React.useCallback(
      () => listSealingKeys(cluster, config.controllerNamespace),
      [cluster, config.controllerNamespace]
    )
  );

  return (
    <>
      <SectionBox
        title={t('Sealing Certificate')}
        headerProps={{
          actions: [
            <ControllerStatus key="status" cluster={cluster} config={config} />,
            ...(certificate
              ? [
                  <ActionButton
                    key="download"
                    description={t('Download Certificate')}
                    longDescription="Download the public certificate, for example to use it with kubeseal --cert"
                    icon="mdi:download"
                    onClick={() => downloadCertificate(certificate.pem)}
                  />,
                ]
              : []),
          ],
        }}
      >
        <Typography>
          {t('Cluster')}: {cluster} · {config.controllerNamespace}/{config.controllerName}
        </Typography>
        {certificate && <CertificateSummary info={certificate.info} />}
        {certificateError && (
          <EmptyContent color="error">
            {`Failed to fetch the certificate from ${config.controllerNamespace}/${config.controllerName}: ${certificateError}. The location of the controller can be changed in the settings of this plugin.`}
          </EmptyContent>
        )}
        {!certificate && !certificateError && <Loader title={t('Loading certificate')} />}
      </SectionBox>

      <SectionBox title={t('Sealing Keys')}>
        <Typography>
          {t('Cluster')}: {cluster}
        </Typography>
        <Typography variant="body2">
          Multiple keys can be active. The controller supplies the current certificate above.
        </Typography>
        {keys && (
          <SimpleTable
            data={keys}
            columns={[
              { label: t('Name'), getter: (key: SealingKey) => key.name },
              {
                label: t('Status'),
                getter: (key: SealingKey) => <KeyStatus sealingKey={key} />,
              },
              {
                label: t('Age'),
                getter: (key: SealingKey) => <DateLabel date={key.created} format="mini" />,
              },
            ]}
            emptyMessage={`There are no sealing keys in namespace ${config.controllerNamespace}.`}
          />
        )}
        {keysError && (
          <EmptyContent color="error">
            {`Failed to list the sealing keys in namespace ${config.controllerNamespace}: ${keysError}`}
          </EmptyContent>
        )}
        {!keys && !keysError && <Loader title="Loading sealing keys" />}
      </SectionBox>
    </>
  );
}
