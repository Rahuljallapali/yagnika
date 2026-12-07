import path from 'node:path';
import type { NextConfig } from 'next';

// The shared package lives outside this app (packages/shared, linked via `file:`), so both
// Turbopack and output file tracing must treat the monorepo root as the project root.
const monorepoRoot = path.join(__dirname, '..', '..');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@yagnika/shared'],
  outputFileTracingRoot: monorepoRoot,
  turbopack: {
    root: monorepoRoot,
  },
  poweredByHeader: false,
};

export default nextConfig;
