import type { ExpoConfig } from 'expo/config';
import { AndroidConfig, withStringsXml, type ConfigPlugin } from 'expo/config-plugins';
import { existsSync } from 'node:fs';

// 실제 Firebase 설정이 없으면 에뮬레이터 전용 demo 설정으로 빌드한다.
const firebaseDir = existsSync('./firebase/live/GoogleService-Info.plist') ? './firebase/live' : './firebase/demo';

const DISPLAY_NAME = '딜팬트리';

// name에 한글을 쓰면 네이티브 프로젝트 이름이 'app'이 되므로, 화면에 보이는 이름만 따로 지정한다.
const withAndroidDisplayName: ConfigPlugin = (config) =>
  withStringsXml(config, (c) => {
    c.modResults = AndroidConfig.Strings.setStringItem(
      [{ $: { name: 'app_name' }, _: DISPLAY_NAME }],
      c.modResults,
    );
    return c;
  });

const config: ExpoConfig = {
  name: 'Dealpantry',
  slug: 'dealpantry',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'dealpantry',
  userInterfaceStyle: 'automatic',
  icon: './assets/images/icon.png',
  ios: {
    bundleIdentifier: 'com.xticorp.dealpantry',
    supportsTablet: false,
    appleTeamId: '36JVW3WCRY',
    buildNumber: '10',
    usesAppleSignIn: true,
    googleServicesFile: `${firebaseDir}/GoogleService-Info.plist`,
    infoPlist: { CFBundleDisplayName: DISPLAY_NAME, CFBundleDevelopmentRegion: 'ko', ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: 'com.xticorp.dealpantry',
    versionCode: 1,
    adaptiveIcon: {
      backgroundColor: '#000000',
      foregroundImage: './assets/images/android-foreground.png',
      monochromeImage: './assets/images/android-monochrome.png',
    },
    googleServicesFile: `${firebaseDir}/google-services.json`,
  },
  plugins: [
    'expo-router',
    'expo-status-bar',
    'expo-web-browser',
    'expo-apple-authentication',
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash.png',
        imageWidth: 140,
        backgroundColor: '#FFFFFF',
        dark: { image: './assets/images/splash-dark.png', backgroundColor: '#000000' },
      },
    ],
    // Firebase Android SDK 35는 Kotlin 2.4로 빌드되어 기본값 2.2에서는 컴파일되지 않는다
    ['expo-build-properties', { ios: { useFrameworks: 'dynamic' }, android: { kotlinVersion: '2.3.21' } }],
    '@react-native-firebase/app',
    '@react-native-firebase/auth',
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  extra: { useEmulator: firebaseDir.endsWith('demo') },
};

export default withAndroidDisplayName(config);
