import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const filePath = resolve(projectRoot, 'public/data/reference.json');
const payload = JSON.parse(await readFile(filePath, 'utf8'));
const { data, links, meta, csatMinimum } = payload;
const errors = [];
const years = new Set([2023, 2024, 2025, 2026]);

if (!meta?.sourcePage || !meta?.updatedAt) errors.push('출처 또는 기준일이 없습니다.');
if (!Array.isArray(data?.univs) || data.univs.length === 0) errors.push('대학 목록이 없습니다.');
if (!Array.isArray(data?.haks) || data.haks.length === 0) errors.push('학과 목록이 없습니다.');
if (!Array.isArray(data?.jungs) || data.jungs.length === 0) errors.push('전형 목록이 없습니다.');
if (!Array.isArray(csatMinimum)) errors.push('수능최저 자료가 배열이 아닙니다.');

for (const [key, rows] of Object.entries(data?.cells ?? {})) {
  const [universityIndex, departmentIndex, yearText] = key.split('|').map(Number);
  if (!data.univs[universityIndex]) errors.push(`${key}: 대학 인덱스가 잘못되었습니다.`);
  if (!data.haks[departmentIndex]) errors.push(`${key}: 학과 인덱스가 잘못되었습니다.`);
  if (!years.has(yearText)) errors.push(`${key}: 지원하지 않는 연도입니다.`);
  if (!Array.isArray(rows)) {
    errors.push(`${key}: 결과가 배열이 아닙니다.`);
    continue;
  }

  for (const [rowIndex, row] of rows.entries()) {
    if (!Array.isArray(row) || row.length < 11) {
      errors.push(`${key}[${rowIndex}]: 열 개수가 부족합니다.`);
      continue;
    }
    if (!['교과', '종합'].includes(row[0])) {
      errors.push(`${key}[${rowIndex}]: 전형유형이 잘못되었습니다.`);
    }
    if (!data.jungs[row[1]]) errors.push(`${key}[${rowIndex}]: 전형 인덱스가 잘못되었습니다.`);
    for (let index = 3; index < row.length; index += 1) {
      if (row[index] !== null && typeof row[index] !== 'number') {
        errors.push(`${key}[${rowIndex}][${index}]: 숫자 또는 null이어야 합니다.`);
      }
    }
  }
}

for (const university of data?.univs ?? []) {
  if (!links?.[university]) errors.push(`${university}: 원문 링크 정보가 없습니다.`);
}

if (errors.length > 0) {
  console.error(errors.slice(0, 100).join('\n'));
  if (errors.length > 100) console.error(`외 ${errors.length - 100}건`);
  process.exit(1);
}

console.log(
  `데이터 검증 완료: 대학 ${data.univs.length}개, 학과 ${data.haks.length}개, 결과 묶음 ${Object.keys(data.cells).length}개`,
);
