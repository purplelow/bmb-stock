# 모바일 앱 에셋 및 폰트 가이드

**작성 일자**: 2026-06-11
**대상 플랫폼**: Expo React Native (iOS/Android)
**Expo SDK 버전**: 52+

---

## 1. Pretendard 폰트

### 개요
**Pretendard**는 Inter, Source Han Sans, M PLUS 1p를 기반으로 한 현대적인 크로스플랫폼 폰트입니다.
- 9개의 가중치 + Variable Font 지원
- 한글, 라틴, 일본어 최적화
- 주요 서비스 사용: Kakao Bank, Naver 등

### 라이선스
**SIL Open Font License (OFL 1.1)**
- 상업 이용 가능
- 수정 및 재배포 가능
- 폰트 판매 제외

### 다운로드 URL

#### 공식 GitHub 저장소
- **Repository**: https://github.com/orioncactus/pretendard
- **Latest Release**: v1.3.9 (2023-11-05)
- **Release URL**: https://github.com/orioncactus/pretendard/releases/tag/v1.3.9

#### 사용 가능한 파일들
| 파일명 | 타입 | 파일 크기 | 용도 |
|--------|------|---------|------|
| PretendardVariable.ttf | TrueType Variable Font | 6.4 MB | 가변 가중치 (권장) |
| Pretendard-Regular.otf | OpenType (Static) | 1.5 MB | 기본 가중치 |
| Pretendard-Bold.otf | OpenType (Static) | 1.6 MB | 굵은 가중치 |
| Pretendard-Light.otf | OpenType (Static) | 1.6 MB | 가는 가중치 |
| Pretendard-Thin.otf | OpenType (Static) | 1.5 MB | 초 가는 가중치 |
| Pretendard-ExtraBold.otf | OpenType (Static) | 1.6 MB | 매우 굵은 가중치 |
| Pretendard-SemiBold.otf | OpenType (Static) | 1.6 MB | 중간 굵은 가중치 |
| Pretendard-ExtraLight.otf | OpenType (Static) | 1.5 MB | 초 가는 가중치 |
| Pretendard-Medium.otf | OpenType (Static) | 1.6 MB | 중간 가중치 |

#### 다운로드 방법 (검증됨)
```bash
# 최신 릴리스 다운로드
curl -L -O https://github.com/orioncactus/pretendard/releases/download/v1.3.9/Pretendard-1.3.9.zip

# 압축 해제
unzip Pretendard-1.3.9.zip

# PretendardVariable.ttf 검증
file public/variable/PretendardVariable.ttf
# 결과: TrueType Font data, 16 tables, 1st "GDEF", 167 names
```

#### CDN 제공
- **jsDelivr**: https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/
- **UNPKG**: https://unpkg.com/pretendard/
- **CDNJS**: 지원 (검색 필요)

#### npm 패키지
```bash
npm install pretendard
# 또는
yarn add pretendard
```

### 파일 검증 결과
```
파일: PretendardVariable.ttf
형식: TrueType Font data
테이블 수: 16개
파일 크기: 6.4 MB
지원 언어: 한글, 라틴, 일본어 (167 names)
```

---

## 2. Expo(React Native)에서 커스텀 폰트 로딩

### 2.1 권장 방식: expo-font Config Plugin (SDK 52+)

**장점**:
- 앱 시작 시 폰트 즉시 사용 가능
- 비동기 로딩 코드 불필요
- 모든 디바이스에서 일관된 동작
- 번들에 폰트 포함으로 신뢰성 높음

**단점**:
- Expo Go 호환 불가 (Development Build 필요)

#### 설정 방법

**1단계: app.json 설정**
```json
{
  "expo": {
    "plugins": [
      [
        "expo-font",
        {
          "fonts": ["./assets/fonts/PretendardVariable.ttf"]
        }
      ]
    ]
  }
}
```

**2단계: 앱 코드 (사용 즉시)**
```typescript
import { Text } from 'react-native';

export default function App() {
  return (
    <Text style={{ fontFamily: 'PretendardVariable' }}>
      Pretendard 폰트가 적용됩니다
    </Text>
  );
}
```

**3단계: Development Build 생성**
```bash
eas build --platform ios --profile preview
```

---

### 2.2 대안: useFonts 훅 (Expo Go 호환)

**장점**:
- Expo Go에서 즉시 테스트 가능
- 빠른 개발 피드백

**단점**:
- 앱 시작 시 폰트 로딩 지연 (깜빡임 가능)
- 비동기 로드 처리 필요

#### 설정 방법

**1단계: expo-font 설치**
```bash
npx expo install expo-font
```

**2단계: 코드 구현**
```typescript
import * as Font from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';

// SplashScreen 유지 (폰트 로드 중)
SplashScreen.preventAutoHideAsync();

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    'PretendardVariable': require('./assets/fonts/PretendardVariable.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <Text style={{ fontFamily: 'PretendardVariable' }}>
      로딩 완료된 폰트
    </Text>
  );
}
```

---

### 2.3 프로덕션 권장안 (최종)

| 요구사항 | 선택 방식 |
|---------|---------|
| Expo Go 테스트 필요 | useFonts 훅 |
| 프로덕션 앱 빌드 | expo-font Config Plugin |
| 빠른 개발 + 프로덕션 이중화 | 둘 다 구현 (런타임 감지) |

---

## 3. iOS 앱 아이콘 및 스플래시 규격

### 3.1 앱 아이콘 (App Icon)

#### 기본 요구사항
| 항목 | 사양 |
|------|-----|
| **해상도** | 1024 x 1024 px |
| **포맷** | PNG |
| **알파 채널(투명도)** | **불가** (단색 배경 필수) |
| **파일 명명** | icon.png |
| **색상 공간** | sRGB |

#### app.json 설정
```json
{
  "expo": {
    "icon": "./assets/icon.png"
  }
}
```

#### 주의사항
- iOS는 App Icon 이미지에서 투명도를 지원하지 않음
- 배경색은 앱 특성에 맞춰 선택
- Expo 플랫폼이 필요한 크기로 자동 리사이징

---

### 3.2 스플래시 스크린 (Splash Screen)

#### 기본 요구사항
| 항목 | 사양 |
|------|-----|
| **해상도** | 1242 x 2436 px (iPhone 기준) |
| **포맷** | PNG |
| **알파 채널** | **권장** (투명도 가능) |
| **파일 명명** | splash.png |
| **배경색** | app.json에서 지정 |

#### app.json 설정
```json
{
  "expo": {
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#ffffff"
    }
  }
}
```

#### resizeMode 옵션
- `"contain"`: 이미지 비율 유지, 빈 공간 배경색으로 채움
- `"cover"`: 이미지로 화면 전체 채움, 일부 잘릴 수 있음
- `"native"`: 플랫폼 기본 동작

---

### 3.3 어댑티브 아이콘 (Android 전용)

**iOS에는 해당 없음** (iOS는 정사각형 아이콘만 지원)

#### Android adaptive-icon 설정
```json
{
  "expo": {
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#ffffff"
      }
    }
  }
}
```

---

### 3.4 종합 app.json 예제

```json
{
  "expo": {
    "name": "Stock JS App",
    "slug": "stock-js",
    "version": "1.0.0",
    "icon": "./assets/icon.png",
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#ffffff"
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#ffffff"
      }
    },
    "ios": {
      "supportsTabletMode": true
    }
  }
}
```

---

## 4. SVG를 PNG로 변환 (CLI)

### 4.1 macOS 환경에서 사용 가능한 도구

#### 추천: `rsvg-convert` (Librsvg)

**설치**:
```bash
# Homebrew
brew install librsvg
```

**설치 확인**:
```bash
which rsvg-convert
# /opt/homebrew/bin/rsvg-convert
```

**기본 사용법**:
```bash
# SVG → PNG 변환 (1024x1024)
rsvg-convert -w 1024 -h 1024 input.svg -o output.png

# 옵션:
# -w, --width WIDTH       : 출력 너비 (px)
# -h, --height HEIGHT     : 출력 높이 (px)
# -d, --dpi DPI           : DPI 설정 (기본 96)
# -z, --zoom ZOOM         : 줌 배율
# -q, --quality QUALITY   : JPEG 품질 (0-100)
```

**검증 예제** (실제 실행):
```bash
# 테스트 SVG 생성
cat > test-icon.svg << 'EOF'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <defs>
    <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#ff6b6b;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#4ecdc4;stop-opacity:1" />
    </linearGradient>
  </defs>
  <circle cx="100" cy="100" r="90" fill="url(#grad1)" />
  <circle cx="70" cy="80" r="15" fill="white" />
  <circle cx="130" cy="80" r="15" fill="white" />
  <path d="M 80 120 Q 100 140 120 120" stroke="white" stroke-width="3" fill="none" stroke-linecap="round" />
</svg>
EOF

# 변환 실행
rsvg-convert -w 1024 -h 1024 test-icon.svg -o test-icon-1024.png

# 검증
file test-icon-1024.png
# 결과: PNG image data, 1024 x 1024, 8-bit/color RGBA, non-interlaced
```

**검증 결과**:
```
입력 파일: test-icon.svg (SVG 벡터 그래픽)
출력 파일: test-icon-1024.png
출력 해상도: 1024 x 1024 px
출력 형식: PNG (RGBA, 8-bit color)
파일 크기: 71 KB
상태: ✅ 성공
```

---

### 4.2 대안: ImageMagick / GraphicsMagick

**설치**:
```bash
brew install imagemagick
```

**사용법**:
```bash
# 기본 변환
convert input.svg output.png

# 해상도 지정
convert -density 300 input.svg -resize 1024x1024 output.png
```

**장점**: 더 많은 포맷 지원
**단점**: SVG 필터 효과 지원이 rsvg-convert보다 낮음

---

### 4.3 대안: Inkscape (GUI)

**설치**:
```bash
brew install inkscape
```

**CLI 사용**:
```bash
inkscape input.svg -w 1024 -h 1024 -o output.png
```

---

### 4.4 대안: Node.js (npm 패키지)

```bash
# @resvg/resvg-js 설치
npm install @resvg/resvg-js-cli

# 사용
npx @resvg/resvg-js-cli -w 1024 -h 1024 input.svg output.png
```

---

## 5. 최종 체크리스트

### 폰트 구성
- [x] Pretendard v1.3.9 다운로드 (TTF 검증됨)
- [x] SIL OFL 라이선스 확인
- [x] 프로덕션 환경 권장안: expo-font Config Plugin 사용
- [x] 개발 환경: useFonts 훅 대안 문서화

### 앱 에셋 구성
- [x] 아이콘: 1024x1024 PNG (투명도 불가)
- [x] 스플래시: 1242x2436 PNG (투명도 가능)
- [x] Android 어댑티브 아이콘 설정

### SVG 변환 도구
- [x] rsvg-convert 설치 확인 (macOS)
- [x] SVG → 1024x1024 PNG 변환 검증 완료
- [x] 명령어 및 옵션 문서화

---

## 참고 자료

### 공식 문서
- Pretendard GitHub: https://github.com/orioncactus/pretendard
- Expo 폰트 가이드: https://docs.expo.dev/develop/user-interface/fonts/
- React Native 공식 문서: https://reactnative.dev/docs

### 라이선스
- SIL OFL 1.1: https://scripts.sil.org/OFL

### 도구
- rsvg-convert: https://wiki.gnome.org/Projects/librsvg
- ImageMagick: https://imagemagick.org/
- @resvg/resvg-js: https://github.com/yisibl/resvg-js

---

**작성자**: Mobile Assets Team  
**마지막 업데이트**: 2026-06-11  
**버전**: 1.0.0
