export type Level = "danger" | "caution" | "safe";

export interface Drug {
  name: string;
  aliases: string[];
  class: string;
  dose: string;
}

export interface Food {
  id: string;
  name: string;
  category: string;
  unit: string;
  kcal: number;
  carb: number;
  protein: number;
  fat: number;
  sodium: number;
  sugar: number;
  potassium: number;
  alcohol: number;
  tags: string[];
}

export interface Rule {
  id: string;
  drugClass: string;
  foodTag: string;
  level: "danger" | "caution";
  reason: string;
  evidence: string;
  alternatives: string[];
}

export interface Med {
  id: string;
  name: string;
  dose: string;
  time: string;
  drugClass: string | null;
}

export interface LogEntry {
  id: string;
  foodId: string;
  qty: number;
  time: string;
  date: string;
}

export interface Warning {
  key: string;
  level: "danger" | "caution";
  medName: string;
  foodName: string;
  reason: string;
  evidence: string;
  alternatives: Food[];
}
