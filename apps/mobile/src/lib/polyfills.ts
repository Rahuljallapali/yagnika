/**
 * Runtime polyfills for supabase-js on Hermes:
 *  - a spec-complete URL / URLSearchParams implementation
 *  - Web Crypto `getRandomValues` + `subtle.digest('SHA-256')`, so the PKCE flow uses a real
 *    S256 code challenge instead of falling back to the weaker "plain" method.
 * Imported once, first thing, from the root layout.
 */
import 'react-native-url-polyfill/auto';
import * as ExpoCrypto from 'expo-crypto';

type DigestInput = ArrayBuffer | ArrayBufferView;

const g = globalThis as unknown as {
  crypto?: {
    getRandomValues?: <T extends ArrayBufferView | null>(array: T) => T;
    subtle?: { digest: (algorithm: string | { name: string }, data: DigestInput) => Promise<ArrayBuffer> };
  };
};

if (!g.crypto) g.crypto = {};

if (typeof g.crypto.getRandomValues !== 'function') {
  g.crypto.getRandomValues = <T extends ArrayBufferView | null>(array: T): T => {
    if (array) ExpoCrypto.getRandomValues(array as unknown as Uint8Array);
    return array;
  };
}

if (!g.crypto.subtle) {
  const algorithms: Record<string, ExpoCrypto.CryptoDigestAlgorithm> = {
    'SHA-1': ExpoCrypto.CryptoDigestAlgorithm.SHA1,
    'SHA-256': ExpoCrypto.CryptoDigestAlgorithm.SHA256,
    'SHA-384': ExpoCrypto.CryptoDigestAlgorithm.SHA384,
    'SHA-512': ExpoCrypto.CryptoDigestAlgorithm.SHA512,
  };
  g.crypto.subtle = {
    digest: async (algorithm, data) => {
      const name = (typeof algorithm === 'string' ? algorithm : algorithm.name).toUpperCase();
      const algo = algorithms[name];
      if (!algo) throw new Error(`Unsupported digest algorithm: ${name}`);
      const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer as ArrayBuffer, data.byteOffset, data.byteLength);
      return ExpoCrypto.digest(algo, bytes as Uint8Array<ArrayBuffer>);
    },
  };
}
