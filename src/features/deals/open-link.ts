import { openBrowserAsync } from 'expo-web-browser';

import { showToast } from '../../ui/feedback';

export async function openLink(url: string) {
  try {
    await openBrowserAsync(url);
  } catch (e) {
    console.info('링크 열기 실패', e instanceof Error ? e.message : e);
    showToast('링크를 열지 못했어요');
  }
}
