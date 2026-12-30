import { NameValueTable, StatusLabel } from '@kinvolk/headlamp-plugin/lib/CommonComponents';
import React from 'react';
import { isCertificateExpiringSoon } from '../lib/crypto';
import { CertificateInfo } from '../types';

function ExpiryLabel({ info }: { info: CertificateInfo }) {
  if (info.isExpired) return <StatusLabel status="error">Expired</StatusLabel>;
  if (isCertificateExpiringSoon(info)) {
    return <StatusLabel status="warning">{info.daysUntilExpiry} days left</StatusLabel>;
  }
  return <>({info.daysUntilExpiry} days left)</>;
}

/** Lets the user check which certificate, and therefore which controller, is used. */
export function CertificateSummary({ info }: { info: CertificateInfo }) {
  return (
    <NameValueTable
      rows={[
        {
          name: 'Valid until',
          value: (
            <>
              {info.validTo.toLocaleDateString()} <ExpiryLabel info={info} />
            </>
          ),
        },
        {
          name: 'SHA-256 fingerprint',
          value: <code style={{ overflowWrap: 'anywhere' }}>{info.fingerprint}</code>,
        },
      ]}
    />
  );
}
