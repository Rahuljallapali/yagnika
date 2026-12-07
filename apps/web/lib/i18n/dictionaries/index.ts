import type { Locale } from '@yagnika/shared';
import { en, type Dictionary } from './en';
import { te } from './te';
import { hi } from './hi';

export type { Dictionary };

export const dictionaries: Record<Locale, Dictionary> = { en, te, hi };
