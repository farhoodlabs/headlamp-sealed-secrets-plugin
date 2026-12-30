import { decodeSecretValue } from './base64';

const encode = (data: string | number[]) => Buffer.from(data as string).toString('base64');

describe('decodeSecretValue', () => {
  it.each(['\uFEFF', '\uFEFFx', 'pässword', '🔑', 'line 1\nline 2\ttab\r\n', ''])(
    'decodes %j',
    text => {
      expect(decodeSecretValue(encode(text))).toEqual({ text });
    }
  );

  it('reports the size of binary data instead of rendering it', () => {
    expect(decodeSecretValue(encode([0xff, 0xfe, 0x80]))).toEqual({ bytes: 3 });
    expect(decodeSecretValue(encode([0x00, 0x01]))).toEqual({ bytes: 2 });
  });
});
