import type { Food, LogEntry } from "./types";

/** 표준잔 = 순수 알코올 10g(WHO 기준) */
export const STANDARD_DRINK_G = 10;

export interface Totals {
  kcal: number;
  carb: number;
  protein: number;
  fat: number;
  sodium: number;
  sugar: number;
  potassium: number;
  alcohol: number;
}

export const EMPTY_TOTALS: Totals = { kcal: 0, carb: 0, protein: 0, fat: 0, sodium: 0, sugar: 0, potassium: 0, alcohol: 0 };

/** 일일 권장(상한) 기준 */
export const DAILY_TARGETS: Record<keyof Totals, { label: string; unit: string; target: number }> = {
  kcal: { label: "칼로리", unit: "kcal", target: 2000 },
  carb: { label: "탄수화물", unit: "g", target: 324 },
  protein: { label: "단백질", unit: "g", target: 55 },
  fat: { label: "지방", unit: "g", target: 54 },
  sodium: { label: "나트륨", unit: "mg", target: 2000 },
  sugar: { label: "당류", unit: "g", target: 50 },
  potassium: { label: "칼륨", unit: "mg", target: 3500 },
  alcohol: { label: "알코올", unit: "g", target: 20 },
};

const round1 = (n: number) => Math.round(n * 10) / 10;

export function sumNutrition(logs: LogEntry[], foods: Food[]): Totals {
  const t: Totals = { ...EMPTY_TOTALS };
  for (const l of logs) {
    const f = foods.find((x) => x.id === l.foodId);
    if (!f) continue;
    (Object.keys(t) as (keyof Totals)[]).forEach((k) => {
      t[k] += (f[k] as number) * l.qty;
    });
  }
  (Object.keys(t) as (keyof Totals)[]).forEach((k) => (t[k] = round1(t[k])));
  return t;
}

export function standardDrinks(alcoholG: number): number {
  return round1(alcoholG / STANDARD_DRINK_G);
}

/** 권장량 대비 비율(%), 반올림 */
export function percentOfTarget(value: number, target: number): number {
  return target <= 0 ? 0 : Math.round((value / target) * 100);
}

export type GaugeStatus = "ok" | "near" | "over";
/** 단백질은 '최소 권장' 이라 부족/충족으로, 나머지는 상한 기준 */
export function gaugeStatus(key: keyof Totals, pct: number): GaugeStatus {
  if (key === "protein") return pct >= 100 ? "ok" : "near";
  if (pct > 100) return "over";
  if (pct >= 80) return "near";
  return "ok";
}

export function filterByDate(logs: LogEntry[], date: string): LogEntry[] {
  return logs.filter((l) => l.date === date);
}
