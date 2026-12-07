/** Normalises an Indian mobile number to its 10-digit national form, or null if invalid. */
export function normalizeIndianMobile(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  const national = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits.length === 11 && digits.startsWith('0') ? digits.slice(1) : digits;
  return /^[6-9]\d{9}$/.test(national) ? national : null;
}

export function telLink(phone: string): string {
  const n = normalizeIndianMobile(phone);
  return `tel:${n ? `+91${n}` : phone.replace(/[^\d+]/g, '')}`;
}

export function whatsappLink(phone: string, message?: string): string {
  const n = normalizeIndianMobile(phone);
  const target = n ? `91${n}` : phone.replace(/\D/g, '');
  return `https://wa.me/${target}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

/** "98•••••210" */
export function maskPhone(phone: string): string {
  const n = normalizeIndianMobile(phone) ?? phone.replace(/\D/g, '');
  if (n.length < 6) return '••••••';
  return `${n.slice(0, 2)}${'•'.repeat(n.length - 5)}${n.slice(-3)}`;
}

export function isValidPincode(pin: string): boolean {
  return /^[1-9]\d{5}$/.test(pin.trim());
}

export function mapsLink(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export const INDIAN_LANGUAGES = [
  'Sanskrit', 'Hindi', 'English', 'Kannada', 'Telugu', 'Tamil', 'Malayalam', 'Marathi',
  'Gujarati', 'Bengali', 'Odia', 'Punjabi', 'Konkani', 'Tulu', 'Maithili', 'Assamese',
] as const;

export const VEDIC_SHAKHAS = [
  'Rigveda (Shakala)', 'Shukla Yajurveda (Madhyandina)', 'Shukla Yajurveda (Kanva)',
  'Krishna Yajurveda (Taittiriya)', 'Samaveda (Kauthuma)', 'Samaveda (Jaiminiya)',
  'Samaveda (Ranayaniya)', 'Atharvaveda (Shaunaka)',
] as const;

/** Haversine distance in km — used for client-side display only; authority is PostGIS. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
