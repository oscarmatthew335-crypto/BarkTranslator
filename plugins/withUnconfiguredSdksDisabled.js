// Disables Android auto-init ContentProviders and collection flags for Meta
// and Firebase SDKs when their credentials are absent (e.g. preview / CI builds).
// Autolinking still compiles both native SDKs, so without these manifest guards
// their InitProviders crash on startup before JS loads.
const { withAndroidManifest } = require('expo/config-plugins');

function applyManifestChanges(manifest, { disableMeta = false, disableFirebase = false } = {}) {
  if (!disableMeta && !disableFirebase) return manifest;
  manifest.$ = manifest.$ || {};
  manifest.$['xmlns:tools'] = manifest.$['xmlns:tools'] || 'http://schemas.android.com/tools';
  const app = manifest.application?.[0];
  if (!app) return manifest;

  const metaList = (app['meta-data'] = app['meta-data'] || []);
  const providerList = (app.provider = app.provider || []);

  const upsertMeta = (name, value, replaceValue = false) => {
    const entry = {
      $: {
        'android:name': name,
        'android:value': value,
        ...(replaceValue ? { 'tools:replace': 'android:value' } : {})
      }
    };
    const at = metaList.findIndex((m) => m.$?.['android:name'] === name);
    if (at >= 0) metaList[at] = entry;
    else metaList.push(entry);
  };

  const removeProvider = (name, authorities) => {
    const entry = {
      $: {
        'android:name': name,
        'android:authorities': authorities,
        'tools:node': 'remove'
      }
    };
    const at = providerList.findIndex((p) => p.$?.['android:name'] === name);
    if (at >= 0) providerList[at] = entry;
    else providerList.push(entry);
  };

  if (disableMeta) {
    upsertMeta('com.facebook.sdk.AutoInitEnabled', 'false', false);
    upsertMeta('com.facebook.sdk.AutoLogAppEventsEnabled', 'false', false);
    upsertMeta('com.facebook.sdk.AdvertiserIDCollectionEnabled', 'false', false);
    removeProvider('com.facebook.internal.FacebookInitProvider', '${applicationId}.FacebookInitProvider');
  }

  if (disableFirebase) {
    upsertMeta('firebase_analytics_collection_enabled', 'false', true);
    upsertMeta('firebase_analytics_collection_deactivated', 'true', true);
    removeProvider('com.google.firebase.provider.FirebaseInitProvider', '${applicationId}.firebaseinitprovider');
    removeProvider(
      'io.invertase.firebase.app.ReactNativeFirebaseAppInitProvider',
      '${applicationId}.reactnativefirebaseappinitprovider'
    );
  }

  return manifest;
}

function withUnconfiguredSdksDisabled(config, opts = {}) {
  return withAndroidManifest(config, (cfg) => {
    applyManifestChanges(cfg.modResults.manifest, opts);
    return cfg;
  });
}

withUnconfiguredSdksDisabled.applyManifestChanges = applyManifestChanges;
module.exports = withUnconfiguredSdksDisabled;
