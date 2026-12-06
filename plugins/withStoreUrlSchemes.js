const { withInfoPlist } = require('expo/config-plugins');

/**
 * iOS store packages only (QUTAI_STORE_PACKAGE=1, set by scripts/build/release.mjs): the URL scheme `exp+qutai` is
 * left out of Info.plist. expo-dev-client's own plugin adds it to every build so the Expo CLI can open a development
 * build; a store package has no development client to open, so the scheme has no use there (BUILD-24). Development
 * builds (`npx expo run:ios`, EAS development profile) keep it. Android is left as it is.
 *
 * Listed in app.json, so it is registered before Expo's automatic plugins and therefore runs after them: the scheme
 * is already in the list when this looks.
 */
const isDevClientScheme = (scheme) => typeof scheme === 'string' && scheme.startsWith('exp+');

function withoutDevClientSchemes(infoPlist) {
  const types = infoPlist.CFBundleURLTypes;
  if (!Array.isArray(types)) return infoPlist;
  infoPlist.CFBundleURLTypes = types
    .map((type) => ({ ...type, CFBundleURLSchemes: (type.CFBundleURLSchemes ?? []).filter((s) => !isDevClientScheme(s)) }))
    .filter((type) => type.CFBundleURLSchemes.length > 0);
  return infoPlist;
}

module.exports = function withStoreUrlSchemes(config) {
  if ((process.env.QUTAI_STORE_PACKAGE ?? '').trim() !== '1') return config;
  return withInfoPlist(config, (config) => {
    config.modResults = withoutDevClientSchemes(config.modResults);
    return config;
  });
};

// For scripts/entry-tests.
module.exports.withoutDevClientSchemes = withoutDevClientSchemes;
