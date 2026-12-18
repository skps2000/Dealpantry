import Constants from 'expo-constants';

/** 실제 Firebase 설정 없이 만든 빌드. 로컬 에뮬레이터와 로컬 Worker에만 연결한다 */
export const USE_EMULATOR: boolean = Constants.expoConfig?.extra?.useEmulator === true;

// Android 에뮬레이터는 `adb reverse tcp:8787 tcp:8787`로 같은 주소를 쓴다
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:8787';
export const AUTH_EMULATOR_URL = 'http://127.0.0.1:9099';
