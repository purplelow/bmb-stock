/**
 * 엔트리포인트 — setario-trader 데몬.
 * - `--check-config`: 설정만 검증하고 종료(0=성공, 1=실패).
 * - 정상 기동: 설정 로드 → 알림 채널 구성 → 엔진 시작 → 기동 알림.
 * - SIGINT/SIGTERM: 진행 중 tick 완료 후 state 저장하고 graceful shutdown.
 */
import { loadConfig, ConfigError } from './config.js';
import { configureNotify, notify, log } from './notify.js';
import { KisBroker } from './kis.js';
import { Engine } from './engine.js';

const CHECK_FLAG = '--check-config';

async function main(): Promise<void> {
  const checkOnly = process.argv.includes(CHECK_FLAG);

  // ── 설정 로드/검증 ──
  let cfg;
  try {
    cfg = loadConfig();
  } catch (err) {
    if (err instanceof ConfigError) {
      // 사용자용 친절한 한국어 안내.
      console.error('\n설정 오류\n────────────────────────────');
      console.error(err.message);
      console.error('────────────────────────────');
      console.error('server/.env 및 config/strategies.json을 확인하세요.\n');
      process.exit(1);
    }
    console.error('알 수 없는 설정 오류:', err);
    process.exit(1);
  }

  const enabledCount = cfg.strategies.filter((s) => s.enabled).length;

  if (checkOnly) {
    console.log('\n설정 검증 완료 ✔');
    console.log(`  모드            : ${cfg.mode}${cfg.mode === 'real' ? ' (실전 — 실계좌 주문)' : ' (모의)'}`);
    console.log(`  계좌            : ${cfg.creds.accountNo}-${cfg.creds.accountProductCode}`);
    console.log(`  tick 주기       : ${cfg.tickIntervalSec}초`);
    console.log(`  일일 손실 한도  : ${cfg.dailyLossLimit.toLocaleString('ko-KR')}원`);
    console.log(`  1회 최대 주문   : ${cfg.maxOrderAmount.toLocaleString('ko-KR')}원`);
    console.log(`  전략            : 총 ${cfg.strategies.length}개(활성 ${enabledCount}개)`);
    console.log(`  휴장일          : ${cfg.holidays.size}건 등록`);
    console.log(`  Telegram        : ${cfg.telegram ? '설정됨' : '미설정'}`);
    console.log(`  macOS 알림      : ${cfg.notifyMacos ? '켜짐' : '꺼짐'}\n`);
    process.exit(0);
  }

  // ── 알림 채널 구성 ──
  configureNotify({ telegram: cfg.telegram, notifyMacos: cfg.notifyMacos });

  // ── 엔진 기동 ──
  const broker = new KisBroker(cfg.mode, cfg.creds);
  const engine = new Engine(cfg, broker);

  let shuttingDown = false;
  const shutdown = async (sig: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    log(`${sig} 수신 — graceful shutdown 시작(진행 중 tick 완료 대기)`);
    engine.stop();
    await engine.waitIdle();
    log('상태 저장 완료 — 종료합니다.');
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  // 예기치 못한 에러로 프로세스가 죽지 않도록 방어(로그만 남기고 유지).
  process.on('unhandledRejection', (reason) => {
    log(`unhandledRejection: ${reason instanceof Error ? reason.message : String(reason)}`, 'error');
  });

  engine.start();

  const restored =
    engine.todayOrderCount > 0 || engine.todayRealizedPnl !== 0
      ? ` · 당일 복구(주문 ${engine.todayOrderCount}건, 실현손익 ${engine.todayRealizedPnl.toLocaleString('ko-KR')}원)`
      : '';
  await notify(
    '데몬 시작',
    `모드 ${cfg.mode} · 전략 ${enabledCount}개(활성) · tick ${cfg.tickIntervalSec}초${restored}`,
  );
}

void main();
