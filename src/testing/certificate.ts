import forge from 'node-forge';

export interface TestCertificate {
  pem: string;
  privateKey: forge.pki.rsa.PrivateKey;
}

const keys = forge.pki.rsa.generateKeyPair(2048);

/** Self-signed certificate that expires the given number of days from now. */
export function createCertificate(validForDays = 365): TestCertificate {
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01';
  cert.validity.notBefore = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000);
  cert.validity.notAfter = new Date(Date.now() + validForDays * 24 * 60 * 60 * 1000);
  cert.sign(keys.privateKey, forge.md.sha256.create());
  return { pem: forge.pki.certificateToPem(cert), privateKey: keys.privateKey };
}
