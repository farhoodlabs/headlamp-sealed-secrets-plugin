import { NameValueTable, StatusLabel } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import React from 'react';
import { useMessages } from '../hooks/useMessages';
import { isCertificateExpiringSoon } from '../lib/crypto';
import { CertificateInfo } from '../types';

function ExpiryLabel({ info }: { info: CertificateInfo }) {
  const t = useMessages();
  if (info.isExpired) return <StatusLabel status="error">{t('Expired')}</StatusLabel>;
  if (isCertificateExpiringSoon(info)) {
    return <StatusLabel status="warning">{info.daysUntilExpiry} days left</StatusLabel>;
  }
  return <>({info.daysUntilExpiry} days left)</>;
}

/** Lets the user check which certificate, and therefore which controller, is used. */
export function CertificateSummary({ info }: { info: CertificateInfo }) {
  const t = useMessages();
  return (
    <NameValueTable
      rows={[
        {
          name: t('Valid until'),
          value: (
            <>
              {info.validTo.toLocaleDateString()} <ExpiryLabel info={info} />
            </>
          ),
        },
        {
          name: t('SHA-256 fingerprint'),
          value: <code style={{ overflowWrap: 'anywhere' }}>{info.fingerprint}</code>,
        },
      ]}
    />
  );
}
