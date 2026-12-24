# 무비랩 실행 방법

1. `node server.js`
2. 브라우저에서 http://localhost:3000 열기

최신 데이터로 갱신: `npm run update` (KOBIS에서 빠진 날짜만 받아 다시 계산)
API 키는 `.env` 의 `KOBIS_API_KEY`, `TMDB_API_KEY` 에서 읽어요.

## 사용한 스킬과 라이브러리

![무비랩에 사용한 스킬과 라이브러리 요약](tech-stack.png)

2026년 12월 24일 기준입니다.

### 스킬

- `frontend-design`: 시네마틱 디자인 적용
- Remotion은 스킬 호출 기록 없이 라이브러리로 사용했어요. `echarts-chart-skill`, `dataviz`도 호출 기록이 없어요.

### 라이브러리

| 구분 | 이름 | 버전 | 용도 |
|---|---|---|---|
| 사이트 화면 | Apache ECharts | 5.5.1 | 관객 추이, 영화 비교, 흥행 요인 차트 |
| 사이트 화면 | Google Charts | current (CDN) | 박스오피스 막대 차트 |
| 사이트 화면 | Pretendard | 1.3.9 (CDN) | 한글 글꼴 |
| 사이트 화면 | JetBrains Mono | Google Fonts | 숫자·라벨 글꼴 |
| 아이콘 제작 | remotion, @remotion/bundler, @remotion/renderer, @remotion/cli | 4.0.551 | 아이콘 7종을 APNG·PNG로 렌더링 |
| 아이콘 제작 | react, react-dom | 19.3.1 | 아이콘 컴포넌트 작성 |
| 화면 점검 | playwright-core | 1.66.1 | 스크린샷 확인 (프로젝트에는 설치하지 않음) |

- 서버는 프레임워크 없이 Node.js 기본 모듈(`http`, `fs`, `path`)로 만들었어요. APNG를 합칠 때는 `zlib`을 써요.
- 아이콘은 이미 파일로 만들어져 있어서, 사이트 실행에는 Remotion과 React가 필요 없어요.

### 외부 API와 서비스

- KOBIS API: 일별 박스오피스, 영화 정보
- TMDB API: 포스터, 예고편 정보
- YouTube: 예고편 재생
- CGV·롯데시네마·메가박스: 예매 페이지 링크

### 라이선스

ECharts는 Apache-2.0, React는 MIT예요. Remotion은 자체 라이선스라서 회사나 상업용으로 쓰기 전에 조건을 확인하세요.
