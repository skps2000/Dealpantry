import { AppleAuthProvider, deleteUser, linkWithCredential, onAuthStateChanged, revokeToken, signInWithCredential, type User } from '@react-native-firebase/auth';
import * as Apple from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { useEffect, useState } from 'react';

import { deleteServerData } from '../../lib/api';
import { USE_EMULATOR } from '../../lib/config';
import { auth, ensureUser } from '../../lib/firebase';
import { clearRecords, writeMeta } from '../../lib/store';
import { pauseSync, syncNow } from '../../lib/sync';

export interface Account {
  linked: boolean;
  email: string | null;
}
const toAccount = (user: User | null): Account | null => user && { linked: !user.isAnonymous, email: user.email };

export function useAccount() {
  const [account, setAccount] = useState(() => toAccount(auth.currentUser));
  const [canLink, setCanLink] = useState(false);
  useEffect(() => onAuthStateChanged(auth, (user) => setAccount(toAccount(user))), []);
  useEffect(() => {
    // 에뮬레이터 빌드에는 Apple 로그인 권한이 없다
    if (!USE_EMULATOR) Apple.isAvailableAsync().then(setCanLink, () => setCanLink(false));
  }, []);
  return { account, canLink, refresh: () => setAccount(toAccount(auth.currentUser)) };
}

const codeOf = (e: unknown) => (typeof e === 'object' && e !== null && 'code' in e ? String(e.code) : '');

async function appleSignIn() {
  const nonce = Crypto.randomUUID();
  const result = await Apple.signInAsync({
    requestedScopes: [Apple.AppleAuthenticationScope.EMAIL],
    nonce: await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce),
  });
  if (!result.identityToken) throw new Error('Apple이 인증 정보를 주지 않았습니다');
  return { credential: AppleAuthProvider.credential(result.identityToken, nonce), code: result.authorizationCode };
}

/** 지금까지 쓰던 익명 계정에 Apple 계정을 연결한다. 사용자가 취소하면 false */
export async function linkApple(): Promise<boolean> {
  try {
    const user = await ensureUser();
    const { credential } = await appleSignIn();
    try {
      await linkWithCredential(user, credential);
    } catch (e) {
      if (codeOf(e) !== 'auth/credential-already-in-use') throw e;
      // 다른 기기에서 이미 쓰던 계정이면 그 계정으로 옮긴다. 이 기기의 기록은 동기화할 때 합쳐진다.
      // Apple 인증 정보는 한 번만 쓸 수 있어 다시 받는다
      await signInWithCredential(auth, (await appleSignIn()).credential);
    }
    void syncNow();
    return true;
  } catch (e) {
    if (codeOf(e) === 'ERR_REQUEST_CANCELED') return false;
    throw e;
  }
}

/** 서버 데이터 → 계정 → 기기 데이터 순으로 지운다. 앞 단계가 실패하면 뒤는 실행하지 않는다 */
export async function deleteAccount(): Promise<void> {
  await pauseSync(async () => {
    const user = await ensureUser();
    if (!user.isAnonymous) {
      // Apple 계정은 다시 인증하고 연결 권한까지 해제해야 한다
      const { credential, code } = await appleSignIn();
      await signInWithCredential(auth, credential);
      if (code) await revokeToken(auth, code);
    }
    await deleteServerData();
    await deleteUser(auth.currentUser ?? user);
    clearRecords();
    writeMeta('sync_uid', null);
    writeMeta('sync_cursor', null);
  });
}
