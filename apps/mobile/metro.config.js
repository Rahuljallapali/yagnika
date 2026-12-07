// Metro config: NativeWind + the un-built TypeScript package `@yagnika/shared` that lives
// outside this app (installed as a `file:` symlink, the repo deliberately has no workspaces).
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const projectRoot = __dirname;
const sharedRoot = path.resolve(projectRoot, '../../packages/shared');

const config = getDefaultConfig(projectRoot);

// Watch the shared package so edits hot-reload and Metro can read the symlink target.
config.watchFolders = [...(config.watchFolders ?? []), sharedRoot];

// Symlinks are followed by Expo's default Metro config; these additions make the package (and
// anything it imports) resolve from this app's node_modules even through the symlink target.
config.resolver = {
  ...config.resolver,
  nodeModulesPaths: [path.resolve(projectRoot, 'node_modules')],
  extraNodeModules: {
    ...(config.resolver?.extraNodeModules ?? {}),
    '@yagnika/shared': sharedRoot,
  },
};

module.exports = withNativeWind(config, { input: './src/global.css' });
