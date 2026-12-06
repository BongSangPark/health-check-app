"use client";

import { useEffect, useMemo, useState } from "react";
import drugsData from "@/data/drugs.json";
import foodsData from "@/data/foods.json";
import rulesData from "@/data/rules.json";
import type { Drug, Food, LogEntry, Med, Rule } from "@/lib/types";
import { evaluateInteractions, findDrug, overallLevel, searchDrugs, searchFoods } from "@/lib/engine";
import { DAILY_TARGETS, filterByDate, gaugeStatus, percentOfTarget, standardDrinks, sumNutrition, type Totals } from "@/lib/nutrition";

const DRUGS = drugsData.drugs as Drug[];
const CLASSES = drugsData.classes as Record<string, string>;
const FOODS = foodsData as Food[];
const RULES = rulesData as Rule[];
const STORAGE_KEY = "health-check-app:v1";

const pad = (n: number) => String(n).padStart(2, "0");
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const nowTime = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const uid = () => Math.random().toString(36).slice(2, 10);

const LEVEL_STYLE = {
  danger: { label: "위험", badge: "bg-red-600 text-white", box: "border-red-300 bg-red-50" },
  caution: { label: "주의", badge: "bg-amber-500 text-white", box: "border-amber-300 bg-amber-50" },
  safe: { label: "안전", badge: "bg-emerald-600 text-white", box: "border-emerald-300 bg-emerald-50" },
} as const;

function Card({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
      <h2 className="mb-3 text-base font-bold text-gray-800">{title}</h2>
      {children}
    </section>
  );
}

function Suggest<T>({ items, label, onPick }: { items: T[]; label: (t: T) => string; onPick: (t: T) => void }) {
  if (!items.length) return null;
  return (
    <ul className="absolute z-10 mt-1 max-h-48 w-full overflow-auto rounded-lg border bg-white shadow-lg" role="listbox">
      {items.map((it, i) => (
        <li key={i}>
          <button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-emerald-50" onClick={() => onPick(it)}>
            {label(it)}
          </button>
        </li>
      ))}
    </ul>
  );
}

const inputCls = "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none";
const btnCls = "rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 active:scale-95";

export default function Home() {
  const [meds, setMeds] = useState<Med[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState("");

  // 약 입력
  const [medName, setMedName] = useState("");
  const [medDose, setMedDose] = useState("");
  const [medTime, setMedTime] = useState("08:00");
  const [medOpen, setMedOpen] = useState(false);
  // 식단 입력
  const [foodQuery, setFoodQuery] = useState("");
  const [foodPick, setFoodPick] = useState<Food | null>(null);
  const [qty, setQty] = useState(1);
  const [logTime, setLogTime] = useState("12:00");
  const [foodOpen, setFoodOpen] = useState(false);

  useEffect(() => {
    setToday(todayStr());
    setLogTime(nowTime());
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        setMeds(p.meds ?? []);
        setLogs(p.logs ?? []);
      }
    } catch {}
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ meds, logs }));
    } catch {}
  }, [meds, logs, loaded]);

  const todayLogs = useMemo(() => filterByDate(logs, today), [logs, today]);
  const warnings = useMemo(() => evaluateInteractions(meds, todayLogs, FOODS, RULES), [meds, todayLogs]);
  const level = overallLevel(warnings);
  const totals = useMemo(() => sumNutrition(todayLogs, FOODS), [todayLogs]);
  const drinks = standardDrinks(totals.alcohol);

  const medSuggest = medOpen ? searchDrugs(medName, DRUGS) : [];
  const foodSuggest = foodOpen && !foodPick ? searchFoods(foodQuery, FOODS) : [];

  const addMed = () => {
    const name = medName.trim();
    if (!name) return;
    const d = findDrug(name, DRUGS);
    setMeds((m) => [...m, { id: uid(), name: d?.name ?? name, dose: medDose || d?.dose || "", time: medTime, drugClass: d?.class ?? null }]);
    setMedName("");
    setMedDose("");
    setMedOpen(false);
  };

  const addLog = () => {
    const food = foodPick ?? FOODS.find((f) => f.name === foodQuery.trim());
    if (!food || qty <= 0) return;
    setLogs((l) => [...l, { id: uid(), foodId: food.id, qty, time: logTime, date: today }]);
    setFoodQuery("");
    setFoodPick(null);
    setQty(1);
    setLogTime(nowTime());
  };

  const loadSample = () => {
    const d = todayStr();
    setMeds([{ id: uid(), name: "와파린", dose: "2mg", time: "20:00", drugClass: "anticoagulant" }]);
    setLogs([
      { id: uid(), foodId: "rice", qty: 1, time: "12:30", date: d },
      { id: uid(), foodId: "spinach", qty: 2, time: "12:30", date: d },
      { id: uid(), foodId: "soju", qty: 4, time: "19:00", date: d },
      { id: uid(), foodId: "pork_belly", qty: 1, time: "19:00", date: d },
    ]);
  };
  const clearAll = () => {
    setMeds([]);
    setLogs([]);
  };

  const L = LEVEL_STYLE[level];
  const summaryText =
    level === "safe"
      ? meds.length === 0
        ? "약을 등록하고 식단을 기록하면 상호작용을 확인해 드려요."
        : "오늘 기록에서 확인된 위험한 조합이 없습니다."
      : `오늘 ${warnings.length}건의 상호작용이 확인되었습니다.`;

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-emerald-800">복약·식단·음주 건강 체크</h1>
          <p className="text-xs text-gray-500">{today} · 데이터는 이 브라우저에만 저장됩니다</p>
        </div>
        <div className="flex gap-2">
          <button className={btnCls} onClick={loadSample} data-testid="load-sample">샘플 데이터 불러오기</button>
          <button className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-600" onClick={clearAll}>초기화</button>
        </div>
      </header>

      {/* 일일 요약 */}
      <Card title="오늘의 요약" id="summary">
        <div className={`rounded-xl border p-3 ${L.box}`} data-testid="overall">
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-sm font-bold ${L.badge}`}>{L.label}</span>
            <span className="text-sm font-medium">{summaryText}</span>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          <Stat label="복용 약" value={`${meds.length}개`} />
          <Stat label="오늘 칼로리" value={`${Math.round(totals.kcal)}kcal`} />
          <Stat label="알코올" value={`${totals.alcohol}g`} />
          <Stat label="음주량" value={`${drinks}표준잔`} warn={totals.alcohol > DAILY_TARGETS.alcohol.target} />
        </div>
        {warnings.length > 0 && (
          <p className="mt-3 text-sm text-gray-600">
            가장 중요한 경고: <b>{warnings[0].medName}</b> + <b>{warnings[0].foodName}</b> ({LEVEL_STYLE[warnings[0].level].label})
          </p>
        )}
      </Card>

      {/* 경고 + 대체 추천 */}
      <Card title={`상호작용 경고${warnings.length ? ` (${warnings.length})` : ""}`} id="warnings">
        {warnings.length === 0 ? (
          <p className="text-sm text-gray-500">경고가 없습니다.</p>
        ) : (
          <ul className="space-y-3">
            {warnings.map((w) => (
              <li key={w.key} className={`rounded-xl border p-3 ${LEVEL_STYLE[w.level].box}`} data-testid="warning">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${LEVEL_STYLE[w.level].badge}`}>{LEVEL_STYLE[w.level].label}</span>
                  <span className="text-sm font-bold">{w.medName} × {w.foodName}</span>
                </div>
                <p className="mt-2 text-sm text-gray-800">{w.reason}</p>
                <p className="mt-1 text-xs text-gray-500">근거: {w.evidence}</p>
                {w.alternatives.length > 0 && (
                  <div className="mt-2 rounded-lg bg-white/80 p-2" data-testid="alternatives">
                    <p className="text-xs font-bold text-emerald-700">대신 이렇게 드세요</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {w.alternatives.map((a) => (
                        <span key={a.id} className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">{a.name}</span>
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-gray-600">
                      {w.alternatives.map((a) => a.name).join(", ")} 은(는) 등록한 약과 충돌하는 성분(비타민K, 자몽, 티라민, 칼륨, 알코올 등)이 없어 안전하게 대신 먹을 수 있습니다.
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {/* 약 등록 */}
        <Card title="복용 약 등록" id="meds">
          <div className="space-y-2">
            <div className="relative">
              <input
                className={inputCls}
                placeholder="약 이름 (예: 와파린, 타이레놀)"
                value={medName}
                aria-label="약 이름"
                onChange={(e) => { setMedName(e.target.value); setMedOpen(true); }}
              />
              <Suggest items={medSuggest} label={(d) => `${d.name} (${CLASSES[d.class]})`} onPick={(d) => { setMedName(d.name); setMedDose(d.dose); setMedOpen(false); }} />
            </div>
            <div className="flex gap-2">
              <input className={inputCls} placeholder="용량 (예: 2mg)" value={medDose} aria-label="용량" onChange={(e) => setMedDose(e.target.value)} />
              <input type="time" className={inputCls} value={medTime} aria-label="복용 시간" onChange={(e) => setMedTime(e.target.value)} />
            </div>
            <button className={`${btnCls} w-full`} onClick={addMed}>약 추가</button>
          </div>
          <ul className="mt-3 space-y-1.5">
            {meds.length === 0 && <li className="text-sm text-gray-500">등록된 약이 없습니다.</li>}
            {meds.map((m) => (
              <li key={m.id} className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 text-sm" data-testid="med-item">
                <span>
                  <b>{m.name}</b> {m.dose} · {m.time}
                  <span className="ml-1 text-xs text-gray-500">{m.drugClass ? CLASSES[m.drugClass] : "성분군 미확인(판정 제외)"}</span>
                </span>
                <button className="text-xs text-red-500" onClick={() => setMeds((x) => x.filter((y) => y.id !== m.id))}>삭제</button>
              </li>
            ))}
          </ul>
        </Card>

        {/* 식단/음주 기록 */}
        <Card title="식단·음주 기록" id="logs">
          <div className="space-y-2">
            <div className="relative">
              <input
                className={inputCls}
                placeholder="음식·음료·술 (예: 시금치, 소주)"
                value={foodQuery}
                aria-label="음식 이름"
                onChange={(e) => { setFoodQuery(e.target.value); setFoodPick(null); setFoodOpen(true); }}
              />
              <Suggest items={foodSuggest} label={(f) => `${f.name} · ${f.unit}`} onPick={(f) => { setFoodPick(f); setFoodQuery(f.name); setFoodOpen(false); }} />
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <input type="number" min={0.5} step={0.5} className={inputCls} value={qty} aria-label="섭취량" onChange={(e) => setQty(Number(e.target.value))} />
                <p className="mt-0.5 text-xs text-gray-500">{foodPick ? `× ${foodPick.unit}` : "섭취량(1회분 단위)"}</p>
              </div>
              <input type="time" className={`${inputCls} flex-1 self-start`} value={logTime} aria-label="섭취 시간" onChange={(e) => setLogTime(e.target.value)} />
            </div>
            <button className={`${btnCls} w-full`} onClick={addLog}>기록 추가</button>
          </div>
          <ul className="mt-3 space-y-1.5">
            {todayLogs.length === 0 && <li className="text-sm text-gray-500">오늘 기록이 없습니다.</li>}
            {[...todayLogs].sort((a, b) => a.time.localeCompare(b.time)).map((l) => {
              const f = FOODS.find((x) => x.id === l.foodId);
              return (
                <li key={l.id} className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 text-sm" data-testid="log-item">
                  <span><b>{f?.name}</b> × {l.qty} <span className="text-xs text-gray-500">{f?.unit} · {l.time}</span></span>
                  <button className="text-xs text-red-500" onClick={() => setLogs((x) => x.filter((y) => y.id !== l.id))}>삭제</button>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      {/* 영양 수치 */}
      <Card title="오늘의 영양·음주 수치 (권장량 대비)" id="nutrition">
        <div className="space-y-3">
          {(Object.keys(DAILY_TARGETS) as (keyof Totals)[]).map((k) => {
            const t = DAILY_TARGETS[k];
            const pct = percentOfTarget(totals[k], t.target);
            const st = gaugeStatus(k, pct);
            const color = st === "over" ? "bg-red-500" : st === "near" ? "bg-amber-400" : "bg-emerald-500";
            return (
              <div key={k} data-testid={`gauge-${k}`}>
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{t.label}</span>
                  <span className="text-gray-600">
                    {totals[k]}{t.unit} / {t.target}{t.unit} <b className={st === "over" ? "text-red-600" : ""}>({pct}%)</b>
                  </span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-gray-200" role="progressbar" aria-valuenow={Math.min(pct, 100)} aria-valuemin={0} aria-valuemax={100}>
                  <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                </div>
              </div>
            );
          })}
          <p className="text-sm text-gray-700" data-testid="drinks">
            음주량: 알코올 <b>{totals.alcohol}g</b> = <b>{drinks}표준잔</b> (1표준잔 = 알코올 10g, 하루 2표준잔 이하 권장)
          </p>
        </div>
      </Card>

      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900" data-testid="disclaimer">
        이 앱은 참고용이며 의사/약사 상담을 대체하지 않습니다. 약 복용과 식단·음주 관련 결정은 반드시 전문가와 상의하세요.
      </footer>
    </main>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-lg bg-gray-50 p-2">
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`text-base font-bold ${warn ? "text-red-600" : "text-gray-800"}`}>{value}</div>
    </div>
  );
}
