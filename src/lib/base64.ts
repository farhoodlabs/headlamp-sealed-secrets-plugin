/** Decoded value of a Secret: text if it is valid UTF-8 without control characters. */
export type SecretValue = { text: string } | { bytes: number };

export function decodeSecretValue(base64: string): SecretValue {
  const bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    // eslint-disable-next-line no-control-regex
    if (!/[\u0000-\u0008\u000e-\u001f]/.test(text)) return { text };
  } catch {
    // Not UTF-8
  }
  return { bytes: bytes.length };
}
