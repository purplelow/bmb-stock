/**
 * 알림/로그 — 콘솔 + 일자별 파일 로그(항상), Telegram(토큰 있으면),
 * macOS 알림센터(NOTIFY_MACOS). 각 채널 실패는 서로 독립적으로 무시한다.
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFile } from 'node:child_process';

import { SERVER_ROOT } from './config.js';

const LOG_DIR = join(SERVER_ROOT, 'logs');

interface NotifyOptions {
  telegram: { botToken: string; chatId: string } | null;
  notifyMacos: boolean;
}

let opts: NotifyOptions = { telegram: null, notifyMacos: false };

/** 부팅 시 알림 채널 설정 주입. */
export function configureNotify(next: NotifyOptions): void {
  opts = next;
}

function nowStamp(): { date: string; time: string } {
  // KST 기준 로그 타임스탬프.
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const iso = kst.toISOString(); // ...Z를 KST 벽시계로 사용
  return { date: iso.slice(0, 10), time: iso.slice(11, 19) };
}

/** 일자별 파일 로그. 실패 무시. */
function fileLog(line: string): void {
  try {
    mkdirSync(LOG_DIR, { recursive: true });
    const { date } = nowStamp();
    appendFileSync(join(LOG_DIR, `trader-${date}.log`), line + '\n');
  } catch {
    // 파일 로그 실패 무시.
  }
}

/** 콘솔+파일 로그(항상). level에 따라 접두어. */
export function log(message: string, level: 'info' | 'warn' | 'error' = 'info'): void {
  const { date, time } = nowStamp();
  const tag = level === 'error' ? 'ERROR' : level === 'warn' ? 'WARN' : 'INFO';
  const line = `[${date} ${time} KST] [${tag}] ${message}`;
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
  fileLog(line);
}

/** Telegram sendMessage. 설정 없거나 실패 시 조용히 무시. */
async function sendTelegram(text: string): Promise<void> {
  if (!opts.telegram) return;
  try {
    const { botToken, chatId } = opts.telegram;
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
  } catch {
    // Telegram 실패 무시.
  }
}

/** macOS 알림센터. osascript 실패/부재 시 무시. */
function sendMacos(title: string, body: string): void {
  if (!opts.notifyMacos) return;
  try {
    // 따옴표 이스케이프(AppleScript 문자열 내 " 방지).
    const esc = (s: string) => s.replace(/"/g, '\\"').replace(/\n/g, ' ');
    const script = `display notification "${esc(body)}" with title "${esc(title)}"`;
    execFile('osascript', ['-e', script], () => {
      // 콜백 에러 무시.
    });
  } catch {
    // 실패 무시.
  }
}

/**
 * 사용자 알림 — 로그 + Telegram + macOS를 모두 발송(각각 실패 무시).
 * title은 로그/알림 제목, body는 본문. 로그에는 "title — body"로 합쳐 남긴다.
 */
export async function notify(
  title: string,
  body: string,
  level: 'info' | 'warn' | 'error' = 'info',
): Promise<void> {
  log(body ? `${title} — ${body}` : title, level);
  sendMacos(title, body);
  await sendTelegram(body ? `${title}\n${body}` : title);
}
