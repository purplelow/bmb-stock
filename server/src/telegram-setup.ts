/**
 * Telegram 알림 원클릭 설정 도우미.
 * 사전 준비: 텔레그램에서 @BotFather 에게 /newbot → 봇 생성 → 토큰을 .env의
 * TELEGRAM_BOT_TOKEN에 붙여넣고, 만든 봇에게 아무 메시지나 1개 보낸 뒤 실행:
 *   npm run telegram:setup
 * 하는 일: 토큰 검증 → 대화방(chat_id) 자동 탐지 → .env에 TELEGRAM_CHAT_ID 기록
 *          → 테스트 알림 발송.
 */
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';

const ENV_PATH = resolve(process.cwd(), '.env');

function loadDotEnv(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of readFileSync(ENV_PATH, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i < 0) continue;
    out[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
  return out;
}

/** .env의 키 값을 갱신(없으면 추가). 원자적 쓰기(tmp→rename). */
function upsertEnv(key: string, value: string): void {
  const raw = readFileSync(ENV_PATH, 'utf8');
  const lines = raw.split('\n');
  const idx = lines.findIndex((l) => l.trim().startsWith(`${key}=`));
  if (idx >= 0) {
    lines[idx] = `${key}=${value}`;
  } else {
    lines.push(`${key}=${value}`);
  }
  const tmp = `${ENV_PATH}.tmp`;
  writeFileSync(tmp, lines.join('\n'), { mode: 0o600 });
  renameSync(tmp, ENV_PATH);
}

interface TgUpdate {
  message?: { chat: { id: number; first_name?: string; username?: string } };
}

async function main(): Promise<void> {
  const env = loadDotEnv();
  const token = env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    console.log(`
Telegram 봇 토큰이 아직 없습니다. 2분이면 됩니다:

  1. 텔레그램 앱에서 @BotFather 검색 → /newbot 입력
  2. 봇 이름(예: Setario Trader) → 봇 아이디(예: setario_trader_bot) 입력
  3. BotFather가 주는 토큰(123456:ABC-... 형태)을 server/.env에 붙여넣기:
       TELEGRAM_BOT_TOKEN=여기에토큰
  4. 방금 만든 봇을 검색해서 대화창에 아무 메시지나 1개 전송 (예: "hi")
  5. 다시 실행: npm run telegram:setup
`);
    process.exit(1);
  }

  const api = `https://api.telegram.org/bot${token}`;

  console.log('[1/3] 봇 토큰 검증...');
  const me = (await (await fetch(`${api}/getMe`)).json()) as {
    ok: boolean;
    result?: { username?: string };
  };
  if (!me.ok) {
    console.error('  ✗ 토큰이 유효하지 않습니다. BotFather가 준 토큰을 다시 확인하세요.');
    process.exit(1);
  }
  console.log(`  ✓ 봇 @${me.result?.username} 확인`);

  console.log('[2/3] 대화방(chat_id) 탐지...');
  let chatId = env.TELEGRAM_CHAT_ID;
  if (!chatId) {
    const upd = (await (await fetch(`${api}/getUpdates`)).json()) as {
      ok: boolean;
      result?: TgUpdate[];
    };
    const chats = (upd.result ?? [])
      .map((u) => u.message?.chat)
      .filter((c): c is NonNullable<typeof c> => !!c);
    const last = chats[chats.length - 1];
    if (!last) {
      console.error(
        `  ✗ 봇과의 대화가 없습니다. 텔레그램에서 @${me.result?.username} 에게 아무 메시지나 보낸 뒤 다시 실행하세요.`,
      );
      process.exit(1);
    }
    chatId = String(last.id);
    upsertEnv('TELEGRAM_CHAT_ID', chatId);
    console.log(
      `  ✓ chat_id ${chatId} (${last.first_name ?? last.username ?? '사용자'}) → .env에 저장됨`,
    );
  } else {
    console.log(`  ✓ 기존 TELEGRAM_CHAT_ID(${chatId}) 사용`);
  }

  console.log('[3/3] 테스트 알림 발송...');
  const sent = (await (
    await fetch(`${api}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: '✅ Setario 트레이딩 데몬 알림이 연결되었습니다.\n체결·오류·기동 알림이 이 방으로 전송됩니다.',
      }),
    })
  ).json()) as { ok: boolean };
  if (!sent.ok) {
    console.error('  ✗ 발송 실패 — 토큰/차단 여부를 확인하세요.');
    process.exit(1);
  }
  console.log('  ✓ 텔레그램에서 테스트 메시지를 확인하세요.');
  console.log('── 완료: 데몬을 (재)시작하면 알림이 활성화됩니다 ──');
}

main().catch((err) => {
  console.error('설정 실패:', err instanceof Error ? err.message : err);
  process.exit(1);
});
