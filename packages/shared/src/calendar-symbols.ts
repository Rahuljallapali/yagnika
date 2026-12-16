import type { CalendarDay, DayMarker, FestivalId } from './telugu-calendar';

/**
 * Traditional symbols for the calendar (drawn for Yagnika — no third-party artwork).
 * Each is a list of simple shapes in a 24×24 box so the web (SVG) and the app
 * (react-native-svg) draw them identically.
 */
export type SymbolShape =
  | { k: 'path'; d: string; fill?: string; stroke?: string; w?: number; o?: number }
  | { k: 'circle'; cx: number; cy: number; r: number; fill?: string; stroke?: string; w?: number; o?: number }
  | { k: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill?: string; stroke?: string; w?: number; o?: number };

export type CalendarSymbol =
  | 'FULL_MOON'
  | 'NEW_MOON'
  | 'NAMAM'
  | 'LINGAM'
  | 'MODAK'
  | 'DIYA'
  | 'KITE'
  | 'BONFIRE'
  | 'SUN'
  | 'BOW'
  | 'FLUTE'
  | 'KALASH'
  | 'RAKHI'
  | 'COBRA'
  | 'TRISHUL'
  | 'GADA'
  | 'VEL'
  | 'COLOURS'
  | 'MANGO_LEAVES'
  | 'LOTUS';

const P = (d: string, fill?: string, stroke?: string, w?: number, o?: number): SymbolShape => ({ k: 'path', d, fill, stroke, w, o });
const C = (cx: number, cy: number, r: number, fill?: string, stroke?: string, w?: number, o?: number): SymbolShape => ({ k: 'circle', cx, cy, r, fill, stroke, w, o });
const E = (cx: number, cy: number, rx: number, ry: number, fill?: string, stroke?: string, w?: number): SymbolShape => ({ k: 'ellipse', cx, cy, rx, ry, fill, stroke, w });

const LEAF = '#4D7C0F';
const LEAF_LIGHT = '#65A30D';
const WOOD = '#92400E';
const RED = '#DC2626';
const GOLD = '#F59E0B';
const GOLD_DEEP = '#B45309';
const SAFFRON = '#EA580C';
const STONE = '#57534E';

export const CALENDAR_SYMBOLS: Record<CalendarSymbol, SymbolShape[]> = {
  // Pournami — full moon
  FULL_MOON: [C(12, 12, 8.5, '#FEF3C7', GOLD, 1.6), C(9.4, 10, 1.7, '#FDE68A'), C(14.6, 14.2, 2.1, '#FDE68A'), C(13.8, 8.4, 1.1, '#FDE68A')],
  // Amavasya — dark moon with a faint rim
  NEW_MOON: [C(12, 12, 8.5, '#292524', '#78716C', 1), P('M7.2 5.8 A8 8 0 0 0 7.2 18.2', 'none', '#A8A29E', 0.9)],
  // Ekadashi — Vaishnava namam (white U with the red srichurnam)
  NAMAM: [P('M7 4.5V13a5 5 0 0 0 10 0V4.5', 'none', GOLD_DEEP, 4.6), P('M7 4.5V13a5 5 0 0 0 10 0V4.5', 'none', '#FFFFFF', 2.6), P('M12 6.5V16', 'none', RED, 2.3)],
  // Pradosham / Shivaratri — Shiva lingam with vibhuti and kumkum
  LINGAM: [
    P('M2.5 17.5C2.5 15.6 6 14.6 11 14.6C15.2 14.6 18 15.3 19.2 16.3L22 16.6V18L19 18.4C17.6 19.6 14.6 20.4 11 20.4C6 20.4 2.5 19.4 2.5 17.5Z', '#78716C'),
    P('M7.5 16.2V10A4.5 4.5 0 0 1 16.5 10V16.2Z', '#44403C'),
    P('M8.3 10.2H15.7M8.1 11.8H15.9M8.1 13.4H15.9', 'none', '#FFFFFF', 0.8),
    C(12, 11.8, 0.95, RED),
  ],
  // Sankashti / Vinayaka Chavithi — modak
  MODAK: [
    P('M12 3C13.2 6.5 19 9.5 19 15C19 18.3 15.9 20.5 12 20.5C8.1 20.5 5 18.3 5 15C5 9.5 10.8 6.5 12 3Z', '#FBBF24', GOLD_DEEP, 1),
    P('M12 4.8V20.2M9 8.6C8 12 8.3 17 9.6 20.1M15 8.6C16 12 15.7 17 14.4 20.1', 'none', GOLD_DEEP, 0.8),
  ],
  // Deepavali / festivals — diya
  DIYA: [
    P('M12 2.8C14.9 6.1 14.9 9.6 12 11.9C9.1 9.6 9.1 6.1 12 2.8Z', GOLD),
    P('M12 5.9C13.3 7.5 13.3 9.3 12 10.5C10.7 9.3 10.7 7.5 12 5.9Z', '#FEF3C7'),
    P('M3 13H21C20 17.5 16.5 20.2 12 20.2C7.5 20.2 4 17.5 3 13Z', '#C2410C'),
    P('M3 13H21', 'none', '#7C2D12', 1.3),
  ],
  // Makara Sankranti — kite
  KITE: [
    P('M12 2.5L19 10L12 17.5L5 10Z', SAFFRON),
    P('M12 2.5L19 10H12Z', '#FBBF24'),
    P('M12 10H5L12 17.5Z', '#FBBF24'),
    P('M12 2.5V17.5M5 10H19', 'none', '#7C2D12', 0.7),
    P('M12 17.5C10.4 19 13.6 20 12 21.8', 'none', '#7C2D12', 0.9),
    P('M10.4 19.2L12.1 18.8L11.6 20.3Z', '#16A34A'),
  ],
  // Bhogi — bonfire
  BONFIRE: [
    P('M4 20.5L20 16.8M4 16.8L20 20.5', 'none', '#78350F', 2.3),
    P('M12 2.8C15.6 6.8 17.6 10 16.1 14.6C15.1 17.1 8.9 17.1 7.9 14.6C6.4 10.6 8.9 9 9.9 6.4C10.6 8.4 11.4 9.4 12.3 9.8C12.9 7.6 12.7 5.2 12 2.8Z', SAFFRON),
    P('M12 9.4C13.9 11.2 14.5 13 13.7 14.8C13.1 16 10.9 16 10.3 14.8C9.6 13.3 10.5 12 11.1 11C11.4 11.8 11.9 12.3 12.3 12.4C12.6 11.4 12.5 10.4 12 9.4Z', '#FBBF24'),
  ],
  // Ratha Saptami — the sun
  SUN: [
    P('M12 1.8V4.6M12 19.4V22.2M1.8 12H4.6M19.4 12H22.2M4.8 4.8L6.8 6.8M17.2 17.2L19.2 19.2M4.8 19.2L6.8 17.2M17.2 6.8L19.2 4.8', 'none', SAFFRON, 1.8),
    C(12, 12, 5.6, '#FBBF24', SAFFRON, 1.2),
  ],
  // Sri Rama Navami — Kodanda (bow and arrow)
  BOW: [
    P('M7 2.5C14.5 6 14.5 18 7 21.5', 'none', WOOD, 2.1),
    P('M7 2.5V21.5', 'none', '#A8A29E', 0.7),
    P('M3 12H20', 'none', STONE, 1.3),
    P('M21.5 12L17.8 10L18.2 12L17.8 14Z', STONE),
    P('M3 12L1.8 10.4M3 12L1.8 13.6M4.6 12L3.4 10.4M4.6 12L3.4 13.6', 'none', RED, 0.9),
  ],
  // Krishnashtami — flute with a peacock feather
  FLUTE: [
    P('M3.5 20.5L17.5 6.5', 'none', WOOD, 2.6),
    C(8.6, 15.4, 0.6, '#FEF3C7'),
    C(10.6, 13.4, 0.6, '#FEF3C7'),
    C(12.6, 11.4, 0.6, '#FEF3C7'),
    P('M14.8 9.6C13.6 5.4 16.6 2.4 21 2.2C21.4 6.4 19.2 9.6 14.8 9.6Z', '#0F766E'),
    C(18.4, 5.4, 1.7, '#1D4ED8'),
    C(18.4, 5.4, 0.75, '#FBBF24'),
  ],
  // Varalakshmi Vratam / Akshaya Tritiya — kalasham
  KALASH: [
    P('M12 9C9 8.5 6.5 7.5 5 5.5C8 5 10.5 6.5 12 9Z', LEAF),
    P('M12 9C15 8.5 17.5 7.5 19 5.5C16 5 13.5 6.5 12 9Z', LEAF),
    E(12, 6.3, 2.6, 2.9, WOOD),
    P('M6 12C6 9.8 8 9 12 9C16 9 18 9.8 18 12C19.5 14 19 18.5 16 20H8C5 18.5 4.5 14 6 12Z', '#D97706', WOOD, 0.8),
    P('M7.4 12.3H16.6', 'none', RED, 1.3),
    C(12, 16, 1, RED),
  ],
  // Rakhi Purnima — rakhi
  RAKHI: [P('M1.8 12H7.5M16.5 12H22.2', 'none', RED, 1.7), C(12, 12, 6, '#FBBF24', SAFFRON, 1.1), C(12, 12, 3.1, RED), C(12, 12, 1.2, '#FEF3C7')],
  // Nagula Chavithi / Panchami — cobra
  COBRA: [
    P('M11 17C6 17 5 21.2 9 21.2H16C19 21.2 19 18.6 16.5 18.6H13', 'none', '#166534', 2.1),
    P('M12 3C16 3 18 6.5 17.5 10C17.1 12.6 14.6 14 13.4 15V17.2H10.6V15C9.4 14 6.9 12.6 6.5 10C6 6.5 8 3 12 3Z', '#166534'),
    // the spectacle mark on the hood
    P('M9.4 9.6C9.6 8.2 11.2 8.2 12 9.4C12.8 8.2 14.4 8.2 14.6 9.6C14.4 10.8 12.8 10.8 12 9.8C11.2 10.8 9.6 10.8 9.4 9.6Z', 'none', '#BBF7D0', 0.8),
    C(10.6, 5.6, 0.55, '#FEF3C7'),
    C(13.4, 5.6, 0.55, '#FEF3C7'),
  ],
  // Durgashtami / Dasara — trishul
  TRISHUL: [
    P('M12 8V22', 'none', STONE, 1.7),
    P('M12 1.8L13.4 5.6H12.6V9.6H11.4V5.6H10.6Z', STONE),
    P('M5.5 4.6C5.5 8.2 8 9.9 12 9.9C16 9.9 18.5 8.2 18.5 4.6', 'none', STONE, 1.6),
    P('M5.5 2.4L6.8 5.2H4.2Z', STONE),
    P('M18.5 2.4L19.8 5.2H17.2Z', STONE),
    P('M12 11.2C14.6 11.7 15.4 13.2 14.2 14.8', 'none', RED, 1.1),
  ],
  // Hanuman Jayanti — gada
  GADA: [P('M6.8 20.8L13.4 11.2', 'none', WOOD, 2.1), C(15.6, 8, 5, GOLD, GOLD_DEEP, 1), P('M15.6 3V13M10.6 8H20.6', 'none', GOLD_DEEP, 0.7), C(6.4, 21.3, 1.2, GOLD_DEEP)],
  // Subrahmanya Shashthi — vel
  VEL: [
    P('M12 10.5V22', 'none', WOOD, 1.7),
    P('M12 1.8C15.3 4.9 15.3 9 12 11.6C8.7 9 8.7 4.9 12 1.8Z', '#CBD5E1', '#475569', 0.8),
    P('M12 3.4V10.4', 'none', '#475569', 0.6),
    C(12, 7.4, 0.95, RED),
  ],
  // Holi — colours
  COLOURS: [
    C(8.6, 9.6, 4.6, '#EC4899', undefined, undefined, 0.9),
    C(15.4, 9.6, 4.3, '#22C55E', undefined, undefined, 0.9),
    C(12, 15.4, 4.7, '#F59E0B', undefined, undefined, 0.9),
    C(4, 16.4, 1.1, '#3B82F6'),
    C(19.8, 17, 1.2, '#8B5CF6'),
    C(12, 3, 1, '#3B82F6'),
  ],
  // Ugadi — mango-leaf thoranam with marigolds
  MANGO_LEAVES: [
    P('M1.5 5Q12 8.6 22.5 5', 'none', WOOD, 1),
    P('M6 6.2C4.7 9.6 5.1 13.6 6.8 16.2C8.3 13.2 8.1 9.4 6 6.2Z', LEAF),
    P('M12 7.4C10.6 11 11 15.6 12 19.2C13 15.6 13.4 11 12 7.4Z', LEAF_LIGHT),
    P('M18 6.2C15.9 9.4 15.7 13.2 17.2 16.2C18.9 13.6 19.3 9.6 18 6.2Z', LEAF),
    C(9, 7.1, 1.5, GOLD),
    C(15, 7.1, 1.5, SAFFRON),
  ],
  // Vasanta Panchami / Guru Purnima — lotus
  LOTUS: [
    P('M12 16.5C7.5 17.5 3.8 16 2.5 13.5C6 12.6 9.8 14 12 16.5Z', '#EC4899'),
    P('M12 16.5C16.5 17.5 20.2 16 21.5 13.5C18 12.6 14.2 14 12 16.5Z', '#EC4899'),
    P('M12 16C8 15.5 5.5 12.5 5 9C8.5 9.5 11 12 12 16Z', '#F9A8D4'),
    P('M12 16C16 15.5 18.5 12.5 19 9C15.5 9.5 13 12 12 16Z', '#F9A8D4'),
    P('M12 4.6C14.3 7.8 14.3 12.4 12 16C9.7 12.4 9.7 7.8 12 4.6Z', '#F472B6'),
    P('M4 19.6H20', 'none', '#0EA5E9', 1.1),
  ],
};

export const FESTIVAL_SYMBOL: Record<FestivalId, CalendarSymbol> = {
  UGADI: 'MANGO_LEAVES',
  SRI_RAMA_NAVAMI: 'BOW',
  AKSHAYA_TRITIYA: 'KALASH',
  HANUMAN_JAYANTI: 'GADA',
  THOLI_EKADASHI: 'NAMAM',
  GURU_PURNIMA: 'LOTUS',
  NAGULA_PANCHAMI: 'COBRA',
  VARALAKSHMI_VRATAM: 'KALASH',
  RAKHI_PURNIMA: 'RAKHI',
  KRISHNASHTAMI: 'FLUTE',
  VINAYAKA_CHAVITHI: 'MODAK',
  MAHALAYA_AMAVASYA: 'NEW_MOON',
  DURGASHTAMI: 'TRISHUL',
  MAHANAVAMI: 'TRISHUL',
  VIJAYADASHAMI: 'TRISHUL',
  NARAKA_CHATURDASHI: 'DIYA',
  DEEPAVALI: 'DIYA',
  NAGULA_CHAVITHI: 'COBRA',
  KSHEERABDI_DWADASHI: 'NAMAM',
  KARTHIKA_PURNIMA: 'DIYA',
  SUBRAHMANYA_SHASHTHI: 'VEL',
  VAIKUNTHA_EKADASHI: 'NAMAM',
  BHOGI: 'BONFIRE',
  MAKARA_SANKRANTI: 'KITE',
  KANUMA: 'SUN',
  VASANTA_PANCHAMI: 'LOTUS',
  RATHA_SAPTAMI: 'SUN',
  MAHA_SHIVARATRI: 'LINGAM',
  HOLI: 'COLOURS',
};

export const MARKER_SYMBOL: Record<DayMarker, CalendarSymbol> = {
  EKADASHI: 'NAMAM',
  PURNIMA: 'FULL_MOON',
  AMAVASYA: 'NEW_MOON',
  PRADOSHAM: 'LINGAM',
  SANKASHTI: 'MODAK',
};

/** Marker order when a day has several: the moon first, then the vratams. */
const MARKER_ORDER: DayMarker[] = ['PURNIMA', 'AMAVASYA', 'EKADASHI', 'SANKASHTI', 'PRADOSHAM'];

/** Symbols for a day: its festivals first, then its markers (no repeats), at most `max`. */
export function daySymbols(d: Pick<CalendarDay, 'festivals' | 'markers'>, max = 2): CalendarSymbol[] {
  const out: CalendarSymbol[] = [];
  const add = (s: CalendarSymbol) => {
    if (!out.includes(s)) out.push(s);
  };
  d.festivals.forEach((f) => add(FESTIVAL_SYMBOL[f]));
  MARKER_ORDER.filter((m) => d.markers.includes(m)).forEach((m) => add(MARKER_SYMBOL[m]));
  return out.slice(0, max);
}

/** One repeat (24×22) of the mango-leaf and marigold thoranam strung over the month. */
export const THORANAM_UNIT: SymbolShape[] = [
  P('M0 3Q12 7.5 24 3', 'none', WOOD, 1),
  P('M6 5C4.4 9 4.9 14 6.9 17.2C8.7 13.6 8.4 8.8 6 5Z', LEAF),
  P('M18 5C15.6 8.8 15.3 13.6 17.1 17.2C19.1 14 19.6 9 18 5Z', LEAF_LIGHT),
  C(12, 6.4, 2.1, GOLD),
  C(12, 6.4, 0.9, SAFFRON),
  C(0, 3, 1.6, SAFFRON),
  C(24, 3, 1.6, SAFFRON),
];
