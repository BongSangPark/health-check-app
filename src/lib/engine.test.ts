import { describe, it, expect } from "vitest";
import drugsData from "@/data/drugs.json";
import foods from "@/data/foods.json";
import rules from "@/data/rules.json";
import type { Drug, Food, LogEntry, Med, Rule } from "./types";
import { evaluateInteractions, findDrug, overallLevel, safeAlternatives, searchDrugs, searchFoods } from "./engine";
import { filterByDate, gaugeStatus, percentOfTarget, standardDrinks, sumNutrition } from "./nutrition";

const drugs = drugsData.drugs as Drug[];
const F = foods as Food[];
const R = rules as Rule[];
const med = (name: string, id = name): Med => ({ id, name, dose: "", time: "08:00", drugClass: findDrug(name, drugs)?.class ?? null });
const log = (foodId: string, qty = 1, date = "2026-12-06"): LogEntry => ({ id: `${foodId}-${qty}`, foodId, qty, time: "12:00", date });

describe("데이터 무결성", () => {
  it("규칙의 약 성분군과 음식 태그, 대체 음식 ID가 모두 유효", () => {
    const tags = new Set(F.flatMap((f) => f.tags));
    for (const r of R) {
      expect(Object.keys(drugsData.classes)).toContain(r.drugClass);
      expect(tags.has(r.foodTag)).toBe(true);
      for (const a of r.alternatives) expect(F.find((f) => f.id === a)).toBeTruthy();
    }
  });
});

describe("자동완성", () => {
  it("약 이름과 별칭으로 검색", () => {
    expect(searchDrugs("쿠마", drugs)[0].name).toBe("와파린");
    expect(searchDrugs("타이레", drugs)[0].name).toBe("아세트아미노펜");
    expect(searchDrugs("", drugs)).toEqual([]);
  });
  it("음식 검색", () => {
    expect(searchFoods("소주", F)[0].id).toBe("soju");
  });
});

describe("상호작용 판정", () => {
  it("와파린 + 시금치 = 위험", () => {
    const w = evaluateInteractions([med("와파린")], [log("spinach")], F, R);
    expect(w.length).toBeGreaterThan(0);
    expect(w[0].level).toBe("danger");
    expect(overallLevel(w)).toBe("danger");
  });
  it("자몽: 스타틴 위험, 칼슘채널차단제 주의", () => {
    expect(overallLevel(evaluateInteractions([med("아토르바스타틴")], [log("grapefruit")], F, R))).toBe("danger");
    expect(overallLevel(evaluateInteractions([med("암로디핀")], [log("grapefruit_juice")], F, R))).toBe("caution");
  });
  it("술 + 메트포르민/아세트아미노펜/메트로니다졸 = 위험", () => {
    for (const d of ["메트포르민", "타이레놀", "메트로니다졸"]) {
      expect(overallLevel(evaluateInteractions([med(d)], [log("soju")], F, R))).toBe("danger");
    }
  });
  it("치즈 + MAOI = 위험, 칼륨 + ACE억제제 = 주의", () => {
    expect(overallLevel(evaluateInteractions([med("페넬진")], [log("aged_cheese")], F, R))).toBe("danger");
    expect(overallLevel(evaluateInteractions([med("에날라프릴")], [log("banana")], F, R))).toBe("caution");
  });
  it("무관한 조합은 안전", () => {
    expect(overallLevel(evaluateInteractions([med("와파린")], [log("rice"), log("apple")], F, R))).toBe("safe");
  });
  it("미등록 약(성분군 없음)은 판정하지 않음", () => {
    expect(evaluateInteractions([med("모르는약")], [log("soju")], F, R)).toEqual([]);
  });
  it("같은 음식을 여러 번 기록해도 경고는 한 번", () => {
    const logs = [log("spinach", 1), { ...log("spinach", 2), id: "x2" }];
    expect(evaluateInteractions([med("와파린")], logs, F, R)).toHaveLength(1);
  });
  it("위험이 주의보다 먼저 정렬", () => {
    const w = evaluateInteractions([med("와파린"), med("이부프로펜")], [log("soju")], F, R);
    expect(w.map((x) => x.level)).toEqual([...w.map((x) => x.level)].sort((a) => (a === "danger" ? -1 : 1)));
  });
});

describe("대체 추천", () => {
  it("추천 음식은 사용자의 어떤 약과도 충돌하지 않음", () => {
    const meds = [med("와파린"), med("에날라프릴")];
    const w = evaluateInteractions(meds, [log("spinach")], F, R);
    const alts = w[0].alternatives;
    expect(alts.length).toBeGreaterThan(0);
    expect(alts.find((a) => a.tags.includes("vitk") || a.tags.includes("potassium"))).toBeUndefined();
  });
  it("이미 기록한 음식은 제외", () => {
    const rule = R.find((r) => r.id === "r1")!;
    const alts = safeAlternatives(rule, [med("와파린")], F, R, ["apple"]);
    expect(alts.find((a) => a.id === "apple")).toBeUndefined();
  });
});

describe("영양 합계", () => {
  it("수량을 곱해 합산", () => {
    const t = sumNutrition([log("rice", 2)], F);
    expect(t.kcal).toBe(620);
    expect(t.carb).toBe(136);
  });
  it("알코올 g과 표준잔 환산", () => {
    const t = sumNutrition([log("soju", 4)], F);
    expect(t.alcohol).toBe(25.2);
    expect(standardDrinks(t.alcohol)).toBe(2.5);
  });
  it("빈 기록은 0, 모르는 음식은 무시", () => {
    expect(sumNutrition([], F).kcal).toBe(0);
    expect(sumNutrition([log("nope")], F).kcal).toBe(0);
  });
  it("권장량 대비 비율과 게이지 상태", () => {
    expect(percentOfTarget(1000, 2000)).toBe(50);
    expect(gaugeStatus("sodium", 120)).toBe("over");
    expect(gaugeStatus("sodium", 85)).toBe("near");
    expect(gaugeStatus("sodium", 30)).toBe("ok");
    expect(gaugeStatus("protein", 40)).toBe("near");
  });
  it("날짜 필터", () => {
    expect(filterByDate([log("rice", 1, "2026-12-05"), log("apple")], "2026-12-06")).toHaveLength(1);
  });
});
