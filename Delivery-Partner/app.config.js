const appJson = require('./app.json');

module.exports = ({ config }) => {
  const merged = config ?? appJson.expo;
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const iosUrlScheme = iosClientId?.endsWith('.apps.googleusercontent.com')
    ? `com.googleusercontent.apps.${iosClientId.slice(0, -'.apps.googleusercontent.com'.length)}`
    : undefined;
  const plugins = [...(merged.plugins ?? [])];

  // Native Google Sign-In needs the config plugin during an EAS build. OTA
  // updates only bundle JavaScript and must not load the native plugin.
  if (iosUrlScheme && process.env.EXPO_PUBLIC_ENABLE_NATIVE_GOOGLE_PLUGIN === 'true') {
    plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme }]);
  }

  return { ...merged, plugins };
};
