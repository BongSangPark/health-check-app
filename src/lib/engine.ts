import type { Drug, Food, LogEntry, Med, Rule, Warning, Level } from "./types";

export function findDrug(name: string, drugs: Drug[]): Drug | undefined {
  const n = name.trim().toLowerCase();
  if (!n) return undefined;
  return drugs.find(
    (d) => d.name.toLowerCase() === n || d.aliases.some((a) => a.toLowerCase() === n),
  );
}

export function searchDrugs(query: string, drugs: Drug[], limit = 6): Drug[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return drugs
    .filter((d) => d.name.toLowerCase().includes(q) || d.aliases.some((a) => a.toLowerCase().includes(q)))
    .slice(0, limit);
}

export function searchFoods(query: string, foods: Food[], limit = 6): Food[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return foods.filter((f) => f.name.toLowerCase().includes(q)).slice(0, limit);
}

/** 대체 음식: 규칙의 후보 중 사용자의 모든 약과 충돌하지 않고 이미 기록한 음식이 아닌 것 */
export function safeAlternatives(
  rule: Rule,
  meds: Med[],
  foods: Food[],
  rules: Rule[],
  excludeFoodIds: string[] = [],
): Food[] {
  const classes = new Set(meds.map((m) => m.drugClass).filter(Boolean) as string[]);
  const conflictTags = new Set(rules.filter((r) => classes.has(r.drugClass)).map((r) => r.foodTag));
  return rule.alternatives
    .map((id) => foods.find((f) => f.id === id))
    .filter((f): f is Food => !!f)
    .filter((f) => !excludeFoodIds.includes(f.id))
    .filter((f) => !f.tags.some((t) => conflictTags.has(t)));
}

export function evaluateInteractions(
  meds: Med[],
  logs: LogEntry[],
  foods: Food[],
  rules: Rule[],
): Warning[] {
  const out: Warning[] = [];
  const seen = new Set<string>();
  const loggedIds = logs.map((l) => l.foodId);
  for (const med of meds) {
    if (!med.drugClass) continue;
    for (const log of logs) {
      const food = foods.find((f) => f.id === log.foodId);
      if (!food) continue;
      for (const rule of rules) {
        if (rule.drugClass !== med.drugClass || !food.tags.includes(rule.foodTag)) continue;
        const key = `${med.id}:${rule.id}:${food.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          key,
          level: rule.level,
          medName: med.name,
          foodName: food.name,
          reason: rule.reason,
          evidence: rule.evidence,
          alternatives: safeAlternatives(rule, meds, foods, rules, loggedIds),
        });
      }
    }
  }
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === "danger" ? -1 : 1));
}

export function overallLevel(warnings: Warning[]): Level {
  if (warnings.some((w) => w.level === "danger")) return "danger";
  if (warnings.length > 0) return "caution";
  return "safe";
}
