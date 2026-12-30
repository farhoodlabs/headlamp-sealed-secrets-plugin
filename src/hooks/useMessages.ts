import { useTranslation } from '@kinvolk/headlamp-plugin/lib';
import React from 'react';
import { PLUGIN_NAME } from '../lib/config';
import { english, Translate } from '../lib/messages';

/** Keep English labels and accessible names available while Headlamp loads the catalogue. */
export function useMessages(): Translate {
  return useMessageLocale().t;
}

export function useMessageLocale() {
  const { t, ready, i18n } = useTranslation(PLUGIN_NAME);
  // Headlamp updates the plugin instance after the host locale changes.
  const language = React.useSyncExternalStore(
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
  if (!ready || !i18n) return { t: english, language };
  const translate: Translate = (message, values) =>
    t(message, {
      ...values,
      nsSeparator: false,
      keySeparator: false,
      // React escapes rendered text. Preserve literal filenames, key names and API errors.
      interpolation: { escapeValue: false, skipOnVariables: true },
    });
  return { t: translate, language };
}
