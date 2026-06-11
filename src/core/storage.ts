/**
 * 영속 계층 헬퍼.
 * - 일반 데이터: AsyncStorage (JSON 직렬화)
 * - KIS 자격증명(민감): expo-secure-store
 * RN 환경이므로 Node API 금지, 모든 I/O는 비동기.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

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

/** KIS 자격증명을 SecureStore에 안전하게 저장한다. */
export async function saveKisCredentials(creds: KisCredentials): Promise<void> {
  await SecureStore.setItemAsync(KIS_CREDENTIALS_KEY, JSON.stringify(creds));
}

/** 저장된 KIS 자격증명을 로드한다. 없으면 null. */
export async function loadKisCredentials(): Promise<KisCredentials | null> {
  try {
    const raw = await SecureStore.getItemAsync(KIS_CREDENTIALS_KEY);
    if (raw == null) return null;
    return JSON.parse(raw) as KisCredentials;
  } catch {
    return null;
  }
}

/** 저장된 KIS 자격증명을 삭제한다. */
export async function deleteKisCredentials(): Promise<void> {
  await SecureStore.deleteItemAsync(KIS_CREDENTIALS_KEY);
}
