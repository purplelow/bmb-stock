/**
 * 크로스플랫폼 다이얼로그.
 * - 정보성 알림(showAlert) → 공통 토스트(브랜드 컬러 + 블러).
 * - 확인/취소(showConfirm) → 네이티브 Alert(웹은 window.confirm). 토스트로는 못 물음.
 */
import { Alert, Platform } from 'react-native';

import { toast } from '@/components/ds/toast';

/** 제목 키워드로 토스트 톤 추정. 진짜 오류만 빨강, 완료는 퍼플, 그 외 안내(info). */
function toneFromTitle(title: string): 'success' | 'error' | 'info' {
  if (/실패|오류/.test(title)) return 'error';
  if (/완료|적용|저장|등록|초기화|해제/.test(title)) return 'success';
  return 'info';
}

/**
 * 정보성 알림 — 공통 토스트로 표시.
 * 제목+본문을 한 줄로 합치되, 제목이 본문의 요약이면 본문만 보여 깔끔하게.
 */
export function showAlert(title: string, message?: string): void {
  const text = message ? `${title} · ${message}` : title;
  toast.show(text, toneFromTitle(title));
}

export interface ConfirmOptions {
  title: string;
  message?: string;
  /** 확인 버튼 라벨 (기본 '확인') */
  confirmText?: string;
  /** 파괴적 동작이면 네이티브에서 빨간 버튼으로 표시 */
  destructive?: boolean;
}

/** 확인/취소 다이얼로그. 확인 시 true. */
export function showConfirm({
  title,
  message,
  confirmText = '확인',
  destructive = false,
}: ConfirmOptions): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(
      window.confirm(message ? `${title}\n\n${message}` : title),
    );
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: '취소', style: 'cancel', onPress: () => resolve(false) },
      {
        text: confirmText,
        style: destructive ? 'destructive' : 'default',
        onPress: () => resolve(true),
      },
    ]);
  });
}
