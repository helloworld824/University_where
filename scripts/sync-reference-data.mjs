import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE_PAGE = 'https://ppakangna-svg.github.io/parkhanmin/';
const SOURCE_RAW =
  'https://raw.githubusercontent.com/ppakangna-svg/parkhanmin/main/index.html';
const outputPath = resolve(
  fileURLToPath(new URL('../', import.meta.url)),
  'public/data/reference.json',
);

function extractJsonConstant(source, name) {
  const marker = `const ${name} =`;
  const markerIndex = source.indexOf(marker);
  if (markerIndex < 0) throw new Error(`${name} 데이터 선언을 찾지 못했습니다.`);

  let start = markerIndex + marker.length;
  while (/\s/.test(source[start])) start += 1;

  const opener = source[start];
  const closer = opener === '{' ? '}' : opener === '[' ? ']' : null;
  if (!closer) throw new Error(`${name} 데이터가 JSON 객체 또는 배열이 아닙니다.`);

  let depth = 0;
  let quoted = false;
  let escaped = false;

  for (let index = start; index < source.length; index += 1) {
    const character = source[index];

    if (quoted) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') quoted = false;
      continue;
    }

    if (character === '"') quoted = true;
    else if (character === opener) depth += 1;
    else if (character === closer && --depth === 0) {
      return JSON.parse(source.slice(start, index + 1));
    }
  }

  throw new Error(`${name} 데이터의 끝을 찾지 못했습니다.`);
}

const response = await fetch(SOURCE_RAW, {
  headers: { 'user-agent': 'adiga-viewer-data-sync/1.0' },
});
if (!response.ok) {
  throw new Error(`참고 데이터 다운로드 실패: HTTP ${response.status}`);
}

const html = await response.text();
const links = extractJsonConstant(html, 'LINKS');
const sourceData = extractJsonConstant(html, 'D');
const csatMinimum = extractJsonConstant(html, 'SU');

const data = {
  regions: sourceData.regions,
  univs: sourceData.univs,
  haks: sourceData.haks,
  jungs: sourceData.jungs,
  ru: sourceData.ru,
  uh: sourceData.uh,
  cells: sourceData.cells,
};

for (const university of data.univs) {
  if (links[university]) continue;
  const baseName = university.replace(/\([^)]*\)$/, '');
  if (links[baseName]) links[university] = links[baseName];
}

if (
  data.univs.length < 100 ||
  Object.keys(data.cells).length < 1000 ||
  Object.keys(links).length < 100
) {
  throw new Error('참고 데이터 건수가 예상보다 적어 파일 생성을 중단했습니다.');
}

const modifiedAt = response.headers.get('last-modified');
const payload = {
  meta: {
    sourcePage: SOURCE_PAGE,
    sourceRaw: SOURCE_RAW,
    credit: '원작 남악고등학교 김현석 · 가공 화원고등학교 박한민',
    updatedAt: modifiedAt
      ? new Date(modifiedAt).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10),
    years: [2023, 2024, 2025, 2026],
  },
  links,
  data,
  csatMinimum,
};

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, JSON.stringify(payload), 'utf8');

console.log(
  `참고 데이터 동기화 완료: 대학 ${data.univs.length}개, 결과 묶음 ${Object.keys(data.cells).length}개`,
);
