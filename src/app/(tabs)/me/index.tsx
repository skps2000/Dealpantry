import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { SOURCE_NOTE } from '../../../../shared/types';
import { deleteAccount, linkApple, useAccount } from '@/features/account/account';
import { openLink } from '@/features/deals/open-link';
import { Icon } from '@/features/deals/parts';
import { useSaved } from '@/features/deals/saved';
import { syncNow, useSyncStatus } from '@/lib/sync';
import { Button, Touchable } from '@/ui/controls';
import { Notice, showToast } from '@/ui/feedback';
import { Text } from '@/ui/text';
import { GUTTER, space, THEMES, useColors, useTheme } from '@/ui/theme';

// 생성된 라우트 타입(.expo/types)이 개발 서버를 띄워야 갱신돼서 경로를 직접 적는다
const SETTINGS = '/me/settings' as Href;
const SITE = 'https://dealpantry.xtico.workers.dev';
const LINKS = [
  { title: '고객 지원', path: '/support/' },
  { title: '개인정보처리방침', path: '/privacy/' },
] as const;

export default function MeScreen() {
  const colors = useColors();
  const saved = useSaved();
  const { account, canLink, refresh } = useAccount();
  const status = useSyncStatus();
  const theme = useTheme();
  const themeLabel = theme.choice === 'auto' ? '매번 바꾸기' : THEMES.find((t) => t.id === theme.choice)?.name ?? '';
  const [busy, setBusy] = useState<'link' | 'delete' | null>(null);

  const link = async () => {
    setBusy('link');
    try {
      if (await linkApple()) showToast('Apple 계정을 연결했어요');
      refresh();
    } catch (e) {
      console.warn('계정 연결 실패', e);
      showToast('연결하지 못했어요. 잠시 후 다시 시도해 주세요');
    } finally {
      setBusy(null);
    }
  };
  const confirmDelete = () =>
    Alert.alert('모든 데이터를 삭제할까요?', '계정과 서버에 저장된 기록이 모두 지워지고 되돌릴 수 없어요. 담은 상품은 이 기기에 남아요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제', style: 'destructive',
        onPress: async () => {
          setBusy('delete');
          try {
            await deleteAccount();
            showToast('모두 삭제했어요');
          } catch (e) {
            console.warn('계정 삭제 실패', e);
            showToast('삭제하지 못했어요. 인터넷 연결을 확인해 주세요');
          } finally {
            setBusy(null);
          }
        },
      },
    ]);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: space.xxl }}>
      <View style={styles.block}>
        <Text color="secondary">담은 상품</Text>
        <Text variant="hero" tabular>{saved.length}개</Text>
      </View>

      {status === 'error' && (
        <Notice message="아직 서버에 저장하지 못했어요. 기록은 이 기기에 안전하게 있어요." action={{ title: '다시 시도', onPress: () => void syncNow() }} />
      )}
      <View style={[styles.block, styles.line, { borderColor: colors.line }]}>
        <Text variant="heading">계정</Text>
        <Text color="secondary">
          {account?.linked ? `Apple 계정에 연결됨${account.email ? ` · ${account.email}` : ''}` : '로그인 없이 쓰는 중이에요. 앱을 지우면 기록을 되찾을 수 없어요.'}
        </Text>
        {canLink && !account?.linked && <Button title="Apple로 계속하기" onPress={link} loading={busy === 'link'} style={{ marginTop: space.sm }} />}
      </View>

      <View style={[styles.links, styles.line, { borderColor: colors.line }]}>
        <Touchable accessibilityLabel={`설정, 테마 ${themeLabel}`} onPress={() => router.push(SETTINGS)} style={styles.link}>
          <View style={styles.linkLabel}><Icon name="paintpalette" size={16} color={colors.accent} /><Text>설정</Text></View>
          <View style={styles.linkLabel}><Text color="secondary">테마 {themeLabel}</Text><Icon name="chevron.right" size={13} color={colors.secondary} /></View>
        </Touchable>
      </View>

      <View style={[styles.block, styles.line, { borderColor: colors.line }]}>
        <Text variant="heading">핫딜 출처</Text>
        <Text color="secondary">실시간 핫딜은 {SOURCE_NOTE}에 올라온 공개 글의 제목, 가격, 링크예요. 추천 상품은 딜팬트리가 직접 골라요.</Text>
      </View>
      <View style={[styles.links, styles.line, { borderColor: colors.line }]}>
        {LINKS.map((l) => (
          <Touchable key={l.path} accessibilityRole="link" accessibilityHint="브라우저로 열어요" onPress={() => void openLink(`${SITE}${l.path}`)} style={styles.link}>
            <Text>{l.title}</Text>
            <Icon name="chevron.right" size={13} color={colors.secondary} />
          </Touchable>
        ))}
      </View>
      <View style={styles.block}>
        <Button kind="secondary" title="모든 데이터 삭제" onPress={confirmDelete} loading={busy === 'delete'} disabled={busy === 'link'} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  block: { paddingHorizontal: GUTTER, paddingVertical: space.xl, gap: space.xs },
  line: { borderTopWidth: StyleSheet.hairlineWidth },
  links: { paddingHorizontal: GUTTER, paddingVertical: space.sm },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  linkLabel: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
});
