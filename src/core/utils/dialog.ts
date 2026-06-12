/**
 * 크로스플랫폼 다이얼로그.
 * React Native의 Alert.alert는 웹(react-native-web)에서 no-op이라
 * 웹에서는 window.alert/confirm으로 폴백한다.
 */
import { Alert, Platform } from 'react-native';

export function showAlert(title: string, message?: string): void {
  if (Platform.OS === 'web') {
    window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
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
