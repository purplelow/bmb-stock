/**
 * Node ESM 해석 훅 — 런타임에서 tsconfig의 `@/*` 별칭을 실제 파일로 매핑한다.
 * tsc는 emit 시 `@/core/types` 같은 특수경로를 상대경로로 재작성하지 않으므로,
 * `node dist/...` 실행 시 이 훅이 없으면 ERR_MODULE_NOT_FOUND가 난다.
 * (dev/check는 tsx가 tsconfig paths를 직접 해석하므로 이 훅이 필요 없다.)
 *
 * dist 레이아웃(rootDir=..): 서버=dist/server/src/, 이식 코어=dist/src/.
 * 따라서 `@/core/...` → dist/src/core/... 로 매핑. 확장자 없으면 .js를 붙인다.
 * server/ 루트에 위치(컴파일 대상 아님) — `node --import ./paths-hook.mjs`로 등록.
 * 추가 의존성 없이 순수 Node API만 사용.
 */
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve as resolvePath, join } from 'node:path';

const serverRoot = dirname(fileURLToPath(import.meta.url));
// server/dist/src 가 이식 코어의 emit 위치.
const CORE_ROOT = resolvePath(serverRoot, 'dist', 'src');

// 훅 소스를 data: URL로 인라인 등록(별도 파일 없이 순수 Node로 완결).
const hookSource = `
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
const CORE_ROOT = ${JSON.stringify(CORE_ROOT)};
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    let rel = specifier.slice(2);
    if (!/\\.[cm]?js$/.test(rel)) rel += '.js';
    return { url: pathToFileURL(join(CORE_ROOT, rel)).href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
`;

register(`data:text/javascript,${encodeURIComponent(hookSource)}`);
