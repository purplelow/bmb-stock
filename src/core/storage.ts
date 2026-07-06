/**
 * 영속 계층 헬퍼.
 * - 일반 데이터: AsyncStorage (JSON 직렬화)
 * - KIS 자격증명(민감): expo-secure-store
 * RN 환경이므로 Node API 금지, 모든 I/O는 비동기.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { KisCredentials } from '@/core/types';

const KIS_CREDENTIALS_KEY = 'kis.credentials';

// ───────────────────────── AsyncStorage JSON 헬퍼 ─────────────────────────

/** 키의 JSON 값을 읽는다. 없거나 파싱 실패 시 fallback 반환. */
export async function getJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** 키에 JSON 값을 저장한다. */
export async function setJSON<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

/** 키를 삭제한다. */
export async function removeItem(key: string): Promise<void> {
  await AsyncStorage.removeItem(key);
}

// ───────────────────────── KIS 자격증명 (SecureStore) ─────────────────────────
// 웹은 SecureStore 미지원 → localStorage 폴백(암호화되지 않음).
// 웹에서는 모의투자(VTS) 키만 사용할 것 — 실전 키는 네이티브 빌드(Keychain)에서만.

const isWeb = Platform.OS === 'web';

/** KIS 자격증명을 SecureStore(네이티브) 또는 localStorage(웹 폴백)에 저장한다. */
export async function saveKisCredentials(creds: KisCredentials): Promise<void> {
  const raw = JSON.stringify(creds);
  if (isWeb) {
    window.localStorage.setItem(KIS_CREDENTIALS_KEY, raw);
    return;
  }
  await SecureStore.setItemAsync(KIS_CREDENTIALS_KEY, raw);
}

/** 저장된 KIS 자격증명을 로드한다. 없으면 null. */
export async function loadKisCredentials(): Promise<KisCredentials | null> {
  try {
    const raw = isWeb
      ? window.localStorage.getItem(KIS_CREDENTIALS_KEY)
      : await SecureStore.getItemAsync(KIS_CREDENTIALS_KEY);
    if (raw == null) return null;
    return JSON.parse(raw) as KisCredentials;
  } catch {
    return null;
  }
}

/** 저장된 KIS 자격증명을 삭제한다. */
export async function deleteKisCredentials(): Promise<void> {
  if (isWeb) {
    window.localStorage.removeItem(KIS_CREDENTIALS_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(KIS_CREDENTIALS_KEY);
}
