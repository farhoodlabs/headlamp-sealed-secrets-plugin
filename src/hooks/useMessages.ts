import { useTranslation } from '@kinvolk/headlamp-plugin/lib';
import React from 'react';
import { PLUGIN_NAME } from '../lib/config';

/** Keep English labels and accessible names available while Headlamp loads the catalogue. */
export function useMessages() {
  const { t, ready, i18n } = useTranslation(PLUGIN_NAME);
  // Headlamp updates the plugin instance after the host locale changes.
  React.useSyncExternalStore(
    React.useCallback(
      listener => {
        i18n?.on('languageChanged', listener);
        return () => {
          i18n?.off('languageChanged', listener);
        };
      },
      [i18n]
    ),
    () => i18n?.language
  );
  return (message: string, values: Record<string, string | number> = {}): string => {
    if (!ready) return message.replace(/{{(\w+)}}/g, (_, key) => String(values[key]));
    return t(message, { ...values, nsSeparator: false, keySeparator: false });
  };
}
