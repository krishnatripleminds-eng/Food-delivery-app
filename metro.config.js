const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const config = getDefaultConfig(projectRoot);

// Keep Metro scoped to the mobile app. The repository also contains the API
// and Next.js web app; allowing hierarchical workspace crawling makes the
// Android dev bundle consume excessive memory on Windows.
config.watchFolders = [projectRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(projectRoot, '../../node_modules'),
  // pnpm keeps transitive React Native dependencies in this shared virtual
  // store; expose that dependency index without reopening the whole repo.
  path.resolve(projectRoot, '../../node_modules/.pnpm/node_modules'),
];

module.exports = config;
