# 대학 입시결과 조회

2023~2026 수시 입시결과를 지역·대학·학과·전형별로 검색하고 최대 5개까지 비교하는 정적 웹사이트입니다.

## 실행

```bash
npm install
npm run dev
```

빌드와 데이터 검증:

```bash
npm run validate:data
npm run build
```

## 데이터 갱신

```bash
npm run sync:data
```

사용자가 지정한 [참고 사이트](https://ppakangna-svg.github.io/parkhanmin/)의 공개 데이터 구조에서 입결·출처 링크·수능최저 자료만 추출해 `public/data/reference.json`을 갱신합니다. 런타임에는 외부 사이트를 호출하지 않습니다.

출처 표기는 각 대학의 대학어디가·대학알리미·입학처·발표자료 링크로 제공합니다.

- 참고 데이터 크레딧: 원작 남악고등학교 김현석 · 가공 화원고등학교 박한민
- 대학어디가: https://www.adiga.kr/

## 배포

`main` 브랜치에 푸시하면 `.github/workflows/deploy-pages.yml`이 GitHub Pages를 배포합니다.
