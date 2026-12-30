import '@testing-library/jest-dom';
// Headlamp's request functions look for kubeconfigs in IndexedDB, which jsdom does not have.
import 'fake-indexeddb/auto';

// Headlamp imports xterm, which probes canvas support during initialization.
Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {value:()=>null, configurable:true});

// Node ships its own `localStorage` global that shadows jsdom's Web Storage
// implementation. Depending on the Node version it is an object without the
// Storage methods (22-25) or evaluates to undefined (26+, unless
// --localstorage-file is passed). Install a spec-compliant shim in both cases.
if (typeof globalThis.localStorage?.getItem !== 'function') {
  const store = new Map<string, string>();

  const storage = {
    getItem(key: string): string | null {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      store.set(key, String(value));
    },
    removeItem(key: string): void {
      store.delete(key);
    },
    clear(): void {
      store.clear();
    },
    get length(): number {
      return store.size;
    },
    key(index: number): string | null {
      return [...store.keys()][index] ?? null;
    },
  };

  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    writable: true,
    configurable: true,
  });

  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'localStorage', {
      value: storage,
      writable: true,
      configurable: true,
    });
  }
}
