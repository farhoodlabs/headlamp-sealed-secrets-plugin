import { NameValueTable, StatusLabel } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import React from 'react';
import { useMessageLocale, useMessages } from '../hooks/useMessages';
import { isCertificateExpiringSoon } from '../lib/crypto';
import { CertificateInfo } from '../types';

function ExpiryLabel({ info }: { info: CertificateInfo }) {
  const t = useMessages();
  if (info.isExpired) return <StatusLabel status="error">{t('Expired')}</StatusLabel>;
  const days = t(info.daysUntilExpiry === 1 ? '{{count}} day left' : '{{count}} days left', {
    count: info.daysUntilExpiry,
  });
  if (isCertificateExpiringSoon(info)) {
    return <StatusLabel status="warning">{days}</StatusLabel>;
  }
  return <>({days})</>;
}

/** Lets the user check which certificate, and therefore which controller, is used. */
export function CertificateSummary({ info }: { info: CertificateInfo }) {
  const { t, language } = useMessageLocale();
  return (
    <NameValueTable
      rows={[
        {
          name: t('Valid until'),
          value: (
            <>
              {info.validTo.toLocaleDateString(language)} <ExpiryLabel info={info} />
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
