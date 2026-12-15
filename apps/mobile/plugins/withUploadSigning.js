/**
 * Signs Android release builds (APK and Play Store AAB) with Yagnika's own upload key.
 *
 * The key and its passwords never live in the repo. They are read from Gradle properties, normally
 * the user-level file  %USERPROFILE%\.gradle\gradle.properties :
 *   YAGNIKA_UPLOAD_STORE_FILE=D:/yagnika-keys/yagnika-upload.jks
 *   YAGNIKA_UPLOAD_KEY_ALIAS=yagnika-upload
 *   YAGNIKA_UPLOAD_STORE_PASSWORD=…
 *   YAGNIKA_UPLOAD_KEY_PASSWORD=…
 * Without those properties (another computer) release builds keep using the debug key, as before —
 * fine for a test APK, but the Play Console rejects such a bundle.
 *
 * android/ is generated (`npx expo prebuild`), so this plugin — not a hand edit — owns the change.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// yagnika-upload-signing';

const RELEASE_SIGNING_CONFIG = `
        release { ${MARKER}
            if (project.hasProperty('YAGNIKA_UPLOAD_STORE_FILE')) {
                storeFile file(findProperty('YAGNIKA_UPLOAD_STORE_FILE'))
                storePassword findProperty('YAGNIKA_UPLOAD_STORE_PASSWORD')
                keyAlias findProperty('YAGNIKA_UPLOAD_KEY_ALIAS')
                keyPassword findProperty('YAGNIKA_UPLOAD_KEY_PASSWORD')
            }
        }`;

const RELEASE_SIGNING_LINE =
  "signingConfig project.hasProperty('YAGNIKA_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug";

function addUploadSigning(gradle) {
  if (gradle.includes(MARKER)) return gradle; // already applied

  const debugSigning = /(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/;
  const releaseBuildType = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (!debugSigning.test(gradle) || !releaseBuildType.test(gradle)) {
    // Fail loudly rather than silently producing a debug-signed release.
    throw new Error('withUploadSigning: app/build.gradle no longer has the expected signingConfigs / buildTypes.release layout');
  }
  return gradle.replace(debugSigning, `$1${RELEASE_SIGNING_CONFIG}`).replace(releaseBuildType, `$1${RELEASE_SIGNING_LINE}`);
}

module.exports = function withUploadSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') throw new Error('withUploadSigning: expected a Groovy app/build.gradle');
    cfg.modResults.contents = addUploadSigning(cfg.modResults.contents);
    return cfg;
  });
};

module.exports.addUploadSigning = addUploadSigning;
