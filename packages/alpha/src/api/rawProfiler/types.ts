// Copyright 2026 Cognite AS

export interface RawProfileRequest {
  database: string;
  table: string;
  limit?: number;
}

export interface RawBooleanProfile {
  trueCount: number;
  count: number;
}

export interface RawNumberProfile {
  valueRange: [number, number];
  distinctCount: number;
  valueCounts: Record<string, number>;
  histogram: [number[], number[]];
  count: number;
  mean: number;
  std: number;
  median: number;
}

export interface RawStringProfile {
  lengthRange: [number, number];
  distinctCount: number;
  lengthHistogram: [number[], number[]];
  valueCounts: [string[], number[]];
  count: number;
}

export interface RawVectorProfile {
  lengthRange: [number, number];
  lengthHistogram: [number[], number[]];
  count: number;
}

export interface RawObjectProfile {
  keyCountRange: [number, number];
  keyCountHistogram: [number[], number[]];
  count: number;
}

export interface RawColumnProfile {
  count: number;
  nullCount: number;
  boolean?: RawBooleanProfile | null;
  number?: RawNumberProfile | null;
  string?: RawStringProfile | null;
  vector?: RawVectorProfile | null;
  object?: RawObjectProfile | null;
}

export interface RawProfile {
  rowCount: number;
  columns: Record<string, RawColumnProfile>;
  isComplete: boolean;
}
