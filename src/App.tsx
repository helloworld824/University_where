import { useEffect, useMemo, useState } from 'react';
import type {
  CompareChoice,
  EducationFilter,
  ReferencePayload,
  ResultCell,
  ResultRecord,
  SourceLinks,
} from './types';

const YEARS = [2026, 2025, 2024, 2023];
const MAX_COMPARE = 5;

function normalize(value: string) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll('대학교', '대')
    .replace(/\s|[·・.,/()[\]{}_-]/g, '');
}

function normalizeTrack(value: string) {
  return normalize(
    value
      .replace(/^(교과|종합)\(/, '')
      .replace(/\)$/, '')
      .replaceAll('전형', ''),
  );
}

function formatNumber(value: number | null, digits = 2) {
  if (value === null || Number.isNaN(value)) return '—';
  return Number.isInteger(value) && digits === 0
    ? value.toLocaleString('ko-KR')
    : value.toFixed(digits);
}

function regionLabel(region: string) {
  return region === '서울15' ? '서울(주요15)' : region;
}

function sourceLinks(links: SourceLinks | undefined) {
  if (!links) return [];
  return [
    ['대학알리미', links.ali],
    ['대학어디가 2026', links.a26],
    ['대학어디가 2025', links.a25],
    ['입학처', links.hp],
    ['대학 발표자료', links.res],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));
}

function makeResult(
  payload: ReferencePayload,
  universityIndex: number,
  departmentIndex: number,
  year: number,
  row: ResultCell,
  csatIndex: Map<string, string>,
): ResultRecord {
  const university = payload.data.univs[universityIndex];
  const department = payload.data.haks[departmentIndex];
  const trackName = payload.data.jungs[row[1]];
  const csatKey = [
    normalize(university),
    normalize(department),
    normalizeTrack(trackName),
  ].join('|');

  return {
    key: `${universityIndex}|${departmentIndex}|${row[1]}|${year}`,
    year,
    universityIndex,
    departmentIndex,
    trackIndex: row[1],
    university,
    department,
    trackName,
    educationType: row[0],
    category: row[2],
    quota: row[3],
    competitionRate: row[4],
    additionalAdmission: row[5],
    convertedScore50: row[6],
    convertedScore70: row[7],
    grade50: row[8],
    grade70: row[9],
    effectiveCompetitionRate: row[10] ?? null,
    sourceMetric: row[11] ?? null,
    csatMinimum: csatIndex.get(csatKey) ?? null,
  };
}

export default function App() {
  const [payload, setPayload] = useState<ReferencePayload | null>(null);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('');
  const [selectedUniversity, setSelectedUniversity] = useState<number | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<number | null>(null);
  const [educationFilter, setEducationFilter] = useState<EducationFilter>('all');
  const [compareChoices, setCompareChoices] = useState<CompareChoice[]>([]);
  const [compareMessage, setCompareMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/reference.json`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<ReferencePayload>;
      })
      .then(setPayload)
      .catch((error: unknown) => {
        if ((error as Error).name !== 'AbortError') {
          setLoadError('데이터 파일을 불러오지 못했습니다. 새로고침해 주세요.');
        }
      });
    return () => controller.abort();
  }, []);

  const csatIndex = useMemo(() => {
    const index = new Map<string, string>();
    for (const [university, department, track, rule] of payload?.csatMinimum ?? []) {
      const key = [
        normalize(university),
        normalize(department),
        normalizeTrack(track),
      ].join('|');
      if (!index.has(key)) index.set(key, rule);
    }
    return index;
  }, [payload]);

  const universityIndexes = useMemo(() => {
    if (!payload) return [];
    const indexes = selectedRegion
      ? payload.data.ru[selectedRegion] ?? []
      : payload.data.univs.map((_, index) => index);
    return indexes
      .filter((index) => (payload.data.uh[String(index)] ?? []).length > 0)
      .sort((left, right) =>
        payload.data.univs[left].localeCompare(payload.data.univs[right], 'ko'),
      );
  }, [payload, selectedRegion]);

  const departmentIndexes = useMemo(() => {
    if (!payload || selectedUniversity === null) return [];
    return [...(payload.data.uh[String(selectedUniversity)] ?? [])].sort((left, right) =>
      payload.data.haks[left].localeCompare(payload.data.haks[right], 'ko'),
    );
  }, [payload, selectedUniversity]);

  const searchMatches = useMemo(() => {
    if (!payload || query.trim().length < 1) return [];
    const term = normalize(query);
    const matches: Array<{
      key: string;
      label: string;
      universityIndex: number;
      departmentIndex: number | null;
    }> = [];

    for (let universityIndex = 0; universityIndex < payload.data.univs.length; universityIndex += 1) {
      const university = payload.data.univs[universityIndex];
      if (normalize(university).includes(term)) {
        matches.push({
          key: `u-${universityIndex}`,
          label: university,
          universityIndex,
          departmentIndex: null,
        });
      }
      if (matches.length >= 20) break;
    }

    for (const [universityIndexText, departments] of Object.entries(payload.data.uh)) {
      const universityIndex = Number(universityIndexText);
      for (const departmentIndex of departments) {
        const department = payload.data.haks[departmentIndex];
        if (!normalize(department).includes(term)) continue;
        matches.push({
          key: `d-${universityIndex}-${departmentIndex}`,
          label: `${payload.data.univs[universityIndex]} · ${department}`,
          universityIndex,
          departmentIndex,
        });
        if (matches.length >= 50) return matches;
      }
    }
    return matches;
  }, [payload, query]);

  const results = useMemo(() => {
    if (!payload || selectedUniversity === null || selectedDepartment === null) return [];
    return YEARS.flatMap((year) =>
      (payload.data.cells[`${selectedUniversity}|${selectedDepartment}|${year}`] ?? [])
        .filter((row) => educationFilter === 'all' || row[0] === educationFilter)
        .map((row) =>
          makeResult(
            payload,
            selectedUniversity,
            selectedDepartment,
            year,
            row,
            csatIndex,
          ),
        )
        .sort(
          (left, right) =>
            left.educationType.localeCompare(right.educationType, 'ko') ||
            left.trackName.localeCompare(right.trackName, 'ko'),
        ),
    );
  }, [payload, selectedUniversity, selectedDepartment, educationFilter, csatIndex]);

  const compareRows = useMemo(() => {
    if (!payload) return [];
    return compareChoices.flatMap((choice) => {
      for (const year of YEARS) {
        const rows = payload.data.cells[
          `${choice.universityIndex}|${choice.departmentIndex}|${year}`
        ];
        const row = rows?.find((candidate) => candidate[1] === choice.trackIndex);
        if (row) {
          return [
            makeResult(
              payload,
              choice.universityIndex,
              choice.departmentIndex,
              year,
              row,
              csatIndex,
            ),
          ];
        }
      }
      return [];
    });
  }, [payload, compareChoices, csatIndex]);

  function regionForUniversity(universityIndex: number) {
    if (!payload) return '';
    return (
      Object.entries(payload.data.ru).find(([, indexes]) =>
        indexes.includes(universityIndex),
      )?.[0] ?? ''
    );
  }

  function chooseUniversity(universityIndex: number) {
    setSelectedRegion(regionForUniversity(universityIndex));
    setSelectedUniversity(universityIndex);
    setSelectedDepartment(null);
  }

  function chooseSearchMatch(
    universityIndex: number,
    departmentIndex: number | null,
  ) {
    setSelectedRegion(regionForUniversity(universityIndex));
    setSelectedUniversity(universityIndex);
    setSelectedDepartment(departmentIndex);
    setQuery('');
  }

  function toggleCompare(result: ResultRecord) {
    const key = `${result.universityIndex}|${result.departmentIndex}|${result.trackIndex}`;
    const existing = compareChoices.some((choice) => choice.key === key);
    if (existing) {
      setCompareChoices((choices) => choices.filter((choice) => choice.key !== key));
      setCompareMessage('');
      return;
    }
    if (compareChoices.length >= MAX_COMPARE) {
      setCompareMessage('비교는 최대 5개까지 선택할 수 있습니다.');
      return;
    }
    setCompareChoices((choices) => [
      ...choices,
      {
        key,
        universityIndex: result.universityIndex,
        departmentIndex: result.departmentIndex,
        trackIndex: result.trackIndex,
      },
    ]);
    setCompareMessage('');
  }

  if (loadError) return <main className="load-state error-state">{loadError}</main>;
  if (!payload) return <main className="load-state">데이터 불러오는 중…</main>;

  const universityName =
    selectedUniversity === null ? '대학 선택' : payload.data.univs[selectedUniversity];
  const departmentName =
    selectedDepartment === null ? '학과 선택' : payload.data.haks[selectedDepartment];
  const activeLinks = sourceLinks(
    selectedUniversity === null ? undefined : payload.links[universityName],
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="title-block">
          <h1>대학 입시결과 2023–2026 (수시)</h1>
          <span>{universityName}</span>
          <span>{departmentName}</span>
        </div>
        <nav className="source-links" aria-label="원문 링크">
          {activeLinks.map(([label, url]) => (
            <a key={label} href={url} target="_blank" rel="noreferrer">
              {label}
            </a>
          ))}
        </nav>
      </header>

      <section className="toolbar" aria-label="검색과 전형 필터">
        <div className="search-wrap">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="대학 또는 학과 검색"
            aria-label="대학 또는 학과 검색"
          />
          {query && (
            <div className="search-results">
              {searchMatches.length > 0 ? (
                searchMatches.map((match) => (
                  <button
                    key={match.key}
                    type="button"
                    onClick={() =>
                      chooseSearchMatch(match.universityIndex, match.departmentIndex)
                    }
                  >
                    {match.label}
                  </button>
                ))
              ) : (
                <p>검색 결과가 없습니다.</p>
              )}
            </div>
          )}
        </div>
        <div className="filter-group" aria-label="전형유형">
          <span>전형유형</span>
          {[
            ['all', '전체'],
            ['교과', '교과'],
            ['종합', '종합'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={educationFilter === value ? 'active' : ''}
              onClick={() => setEducationFilter(value as EducationFilter)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="update-date">기준일 {payload.meta.updatedAt}</p>
      </section>

      <main className="workspace">
        <SelectorPanel title="지역">
          {payload.data.regions.map((region) => (
            <button
              key={region}
              type="button"
              className={selectedRegion === region ? 'selected' : ''}
              onClick={() => {
                setSelectedRegion(region);
                setSelectedUniversity(null);
                setSelectedDepartment(null);
              }}
            >
              <span>{regionLabel(region)}</span>
              <small>{payload.data.ru[region]?.length ?? 0}</small>
            </button>
          ))}
        </SelectorPanel>

        <SelectorPanel title="대학">
          {universityIndexes.map((universityIndex) => (
            <button
              key={universityIndex}
              type="button"
              className={selectedUniversity === universityIndex ? 'selected' : ''}
              onClick={() => chooseUniversity(universityIndex)}
            >
              {payload.data.univs[universityIndex]}
            </button>
          ))}
        </SelectorPanel>

        <SelectorPanel title="학과">
          {selectedUniversity === null ? (
            <p className="empty-panel">대학을 선택하세요.</p>
          ) : (
            departmentIndexes.map((departmentIndex) => (
              <button
                key={departmentIndex}
                type="button"
                className={selectedDepartment === departmentIndex ? 'selected' : ''}
                onClick={() => setSelectedDepartment(departmentIndex)}
              >
                {payload.data.haks[departmentIndex]}
              </button>
            ))
          )}
        </SelectorPanel>

        <section className="result-panel">
          {selectedDepartment === null ? (
            <div className="result-empty">지역·대학·학과를 선택하세요.</div>
          ) : (
            <>
              <div className="result-heading">
                <div>
                  <h2>{universityName} · {departmentName}</h2>
                  <p>{results.length}개 결과</p>
                </div>
                <p>대학별 산출방식이 달라 환산점수와 등급은 직접 비교할 수 없습니다.</p>
              </div>
              <ResultTable
                results={results}
                compareChoices={compareChoices}
                onCompare={toggleCompare}
              />
            </>
          )}
        </section>
      </main>

      {compareRows.length > 0 && (
        <section className="compare-panel">
          <div className="compare-heading">
            <h2>선택 비교 ({compareRows.length}/{MAX_COMPARE})</h2>
            <button type="button" onClick={() => setCompareChoices([])}>전체 해제</button>
          </div>
          {compareMessage && <p className="compare-message">{compareMessage}</p>}
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>대학</th>
                  <th>학과</th>
                  <th>전형</th>
                  <th>연도</th>
                  <th>모집</th>
                  <th>경쟁률</th>
                  <th>실경쟁률</th>
                  <th>50%컷</th>
                  <th>70%컷</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {compareRows.map((row) => (
                  <tr key={row.key}>
                    <td>{row.university}</td>
                    <td>{row.department}</td>
                    <td>{row.trackName}</td>
                    <td>{row.year}</td>
                    <td className="number">{formatNumber(row.quota, 0)}</td>
                    <td className="number">{formatNumber(row.competitionRate)}</td>
                    <td className="number">{formatNumber(row.effectiveCompetitionRate)}</td>
                    <td className="number">{formatNumber(row.grade50)}</td>
                    <td className="number strong">{formatNumber(row.grade70)}</td>
                    <td>
                      <button type="button" className="text-button" onClick={() => toggleCompare(row)}>
                        해제
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {compareMessage && compareRows.length === 0 && (
        <p className="compare-message standalone">{compareMessage}</p>
      )}

      <footer>
        <span>{payload.meta.credit}</span>
        <a href={payload.meta.sourcePage} target="_blank" rel="noreferrer">참고 데이터 원문</a>
      </footer>
    </div>
  );
}

function SelectorPanel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="selector-panel">
      <h2>{title}</h2>
      <div className="selector-list">{children}</div>
    </section>
  );
}

function ResultTable({
  results,
  compareChoices,
  onCompare,
}: {
  results: ResultRecord[];
  compareChoices: CompareChoice[];
  onCompare: (result: ResultRecord) => void;
}) {
  if (results.length === 0) return <div className="result-empty">해당 조건의 자료가 없습니다.</div>;

  return (
    <div className="table-scroll">
      <table className="result-table">
        <thead>
          <tr>
            <th>연도</th>
            <th>유형</th>
            <th>계열</th>
            <th>전형명</th>
            <th>모집</th>
            <th>경쟁률</th>
            <th>실경쟁률</th>
            <th>충원</th>
            <th>환산 50%</th>
            <th>환산 70%</th>
            <th>최종 50%</th>
            <th>최종 70%</th>
            <th>수능최저</th>
            <th>비교</th>
          </tr>
        </thead>
        <tbody>
          {results.map((result) => {
            const compareKey = `${result.universityIndex}|${result.departmentIndex}|${result.trackIndex}`;
            const selected = compareChoices.some((choice) => choice.key === compareKey);
            return (
              <tr key={result.key}>
                <td className="year">{result.year}</td>
                <td>{result.educationType}</td>
                <td>{result.category || '—'}</td>
                <td className="track-name">{result.trackName}</td>
                <td className="number">{formatNumber(result.quota, 0)}</td>
                <td className="number">{formatNumber(result.competitionRate)}</td>
                <td className="number">{formatNumber(result.effectiveCompetitionRate)}</td>
                <td className="number">{formatNumber(result.additionalAdmission, 0)}</td>
                <td className="number">{formatNumber(result.convertedScore50)}</td>
                <td className="number">{formatNumber(result.convertedScore70)}</td>
                <td className="number">{formatNumber(result.grade50)}</td>
                <td className="number strong">{formatNumber(result.grade70)}</td>
                <td className="csat-cell" title={result.csatMinimum ?? undefined}>
                  {result.csatMinimum ?? '—'}
                </td>
                <td>
                  <button
                    type="button"
                    className={selected ? 'compare-button selected' : 'compare-button'}
                    onClick={() => onCompare(result)}
                  >
                    {selected ? '선택됨' : '선택'}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
