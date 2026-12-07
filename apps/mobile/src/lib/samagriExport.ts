import { samagriChecklistHtml, samagriChecklistText, type Pooja, type SamagriGroup } from '@yagnika/shared';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Share } from 'react-native';

type ExportPooja = Pick<Pooja, 'name' | 'name_sanskrit' | 'deity' | 'duration_minutes'>;

/** One-tap share of the plain-text checklist (WhatsApp, SMS, notes…). */
export async function shareSamagriText(pooja: ExportPooja, groups: SamagriGroup[]) {
  await Share.share({ title: `${pooja.name} — Samagri Checklist`, message: samagriChecklistText(pooja, groups) });
}

/** Renders the branded checklist to a PDF and opens the system share / save sheet. */
export async function downloadSamagriPdf(pooja: ExportPooja, groups: SamagriGroup[]) {
  const { uri } = await Print.printToFileAsync({ html: samagriChecklistHtml(pooja, groups) });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: `${pooja.name} — Samagri Checklist`,
    });
  } else {
    await Print.printAsync({ uri });
  }
}
