import { samagriChecklistHtml, samagriChecklistText, type Locale, type Pooja, type SamagriGroup } from '@yagnika/shared';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Share } from 'react-native';

/** Pass `name` / `deity` already localised; `groups` built with the same locale. */
type ExportPooja = Pick<Pooja, 'name' | 'name_sanskrit' | 'deity' | 'duration_minutes'>;

/** One-tap share of the plain-text checklist (WhatsApp, SMS, notes…) in the chosen language. */
export async function shareSamagriText(pooja: ExportPooja, groups: SamagriGroup[], locale: Locale, title: string) {
  await Share.share({ title, message: samagriChecklistText(pooja, groups, locale) });
}

/** Renders the branded checklist to a PDF and opens the system share / save / print sheet. */
export async function downloadSamagriPdf(pooja: ExportPooja, groups: SamagriGroup[], locale: Locale, title: string) {
  const { uri } = await Print.printToFileAsync({ html: samagriChecklistHtml(pooja, groups, locale) });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: title });
  } else {
    await Print.printAsync({ uri });
  }
}
