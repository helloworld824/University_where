export type NumericValue = number | null;
export type EducationType = '교과' | '종합';
export type EducationFilter = EducationType | 'all';

export type ResultCell = [
  educationType: EducationType,
  trackIndex: number,
  category: string,
  quota: NumericValue,
  competitionRate: NumericValue,
  additionalAdmission: NumericValue,
  convertedScore50: NumericValue,
  convertedScore70: NumericValue,
  grade50: NumericValue,
  grade70: NumericValue,
  effectiveCompetitionRate: NumericValue,
  sourceMetric: NumericValue,
];

export interface SourceLinks {
  a25?: string;
  a26?: string;
  ali?: string;
  hp?: string;
  res?: string;
}

export interface ReferencePayload {
  meta: {
    sourcePage: string;
    sourceRaw: string;
    credit: string;
    updatedAt: string;
    years: number[];
  };
  links: Record<string, SourceLinks>;
  data: {
    regions: string[];
    univs: string[];
    haks: string[];
    jungs: string[];
    ru: Record<string, number[]>;
    uh: Record<string, number[]>;
    cells: Record<string, ResultCell[]>;
  };
  csatMinimum: [university: string, department: string, track: string, rule: string][];
}

export interface ResultRecord {
  key: string;
  year: number;
  universityIndex: number;
  departmentIndex: number;
  trackIndex: number;
  university: string;
  department: string;
  trackName: string;
  educationType: EducationType;
  category: string;
  quota: NumericValue;
  competitionRate: NumericValue;
  effectiveCompetitionRate: NumericValue;
  additionalAdmission: NumericValue;
  convertedScore50: NumericValue;
  convertedScore70: NumericValue;
  grade50: NumericValue;
  grade70: NumericValue;
  sourceMetric: NumericValue;
  csatMinimum: string | null;
}

export interface CompareChoice {
  key: string;
  universityIndex: number;
  departmentIndex: number;
  trackIndex: number;
}
