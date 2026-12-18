import { connectAuthEmulator, getAuth, getIdToken, onAuthStateChanged, signInAnonymously, type User } from '@react-native-firebase/auth';

import { AUTH_EMULATOR_URL, USE_EMULATOR } from './config';

export const auth = getAuth();

if (USE_EMULATOR) {
  connectAuthEmulator(auth, AUTH_EMULATOR_URL, { disableWarnings: true });
}

let pending: Promise<User> | null = null;

/** 저장된 로그인 상태가 복원되기를 기다렸다가, 없으면 익명으로 시작한다 */
export function ensureUser(): Promise<User> {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  pending ??= new Promise<User | null>((resolve) => {
    const stop = onAuthStateChanged(auth, (user) => {
      setTimeout(() => stop());
      resolve(user);
    });
  })
    .then(async (user) => user ?? (await signInAnonymously(auth)).user)
    .finally(() => {
      pending = null;
    });
  return pending;
}

export const idToken = async () => getIdToken(await ensureUser());
