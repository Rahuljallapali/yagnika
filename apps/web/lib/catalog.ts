export const DURATION_BUCKETS = [
  { id: 'short', label: 'Up to 2 hrs', min: 0, max: 120 },
  { id: 'medium', label: '2 – 3 hrs', min: 121, max: 180 },
  { id: 'long', label: 'Over 3 hrs', min: 181, max: 100000 },
] as const;

export type DurationBucket = (typeof DURATION_BUCKETS)[number]['id'];
