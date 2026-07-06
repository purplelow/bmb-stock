/**
 * Metro 설정 — 웹 개발용 KIS API 프록시.
 *
 * 브라우저는 CORS 때문에 KIS 도메인을 직접 호출할 수 없다(KIS는 CORS 헤더 미제공).
 * 개발 서버가 /kis-proxy/{vts|real}/* 요청을 KIS로 대신 전달해 동일 출처로 만든다.
 * 네이티브(iOS/Android)는 CORS가 없으므로 이 프록시를 쓰지 않는다(client.ts 분기).
 */
const { getDefaultConfig } = require('expo/metro-config');

const KIS_TARGETS = {
  vts: 'https://openapivts.koreainvestment.com:29443',
  real: 'https://openapi.koreainvestment.com:9443',
};

// KIS로 전달할 헤더 화이트리스트 (브라우저 잡음 헤더 차단)
const FORWARD_HEADERS = [
  'content-type',
  'authorization',
  'appkey',
  'appsecret',
  'tr_id',
  'tr_cont',
  'custtype',
  'hashkey',
];

const config = getDefaultConfig(__dirname);

config.server = config.server || {};
const prevEnhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const base = prevEnhance ? prevEnhance(middleware, server) : middleware;

  return (req, res, next) => {
    const match = req.url && req.url.match(/^\/kis-proxy\/(vts|real)(\/.*)$/);
    if (!match) return base(req, res, next);

    const target = KIS_TARGETS[match[1]] + match[2];
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', async () => {
      try {
        const headers = {};
        for (const name of FORWARD_HEADERS) {
          if (req.headers[name]) headers[name] = req.headers[name];
        }
        const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;
        const upstream = await fetch(target, {
          method: req.method,
          headers,
          body,
        });
        const text = await upstream.text();
        res.statusCode = upstream.status;
        res.setHeader(
          'content-type',
          upstream.headers.get('content-type') || 'application/json',
        );
        res.end(text);
      } catch (err) {
        res.statusCode = 502;
        res.setHeader('content-type', 'application/json');
        res.end(
          JSON.stringify({
            rt_cd: '9',
            msg_cd: 'PROXY',
            msg1: `KIS 프록시 오류: ${err && err.message ? err.message : err}`,
          }),
        );
      }
    });
  };
};

module.exports = config;
