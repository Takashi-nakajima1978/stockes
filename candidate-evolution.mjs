export const CANDIDATE_EVOLUTION_VERSION = 1;
export const CANDIDATE_EVOLUTION_FEATURES = [
  "trend:up", "trend:down", "trend:flat", "short:steady", "short:weak", "short:hot",
  "long:strong", "long:weak", "drawdown:stable", "drawdown:severe",
  "volatility:calm", "volatility:high", "buyline:deep", "buyline:under",
  "buyline:near", "buyline:above", "dividend:yield", "dividend:growing",
  "dividend:cut", "technical:golden", "technical:dead", "evidence:strong", "evidence:mixed", "evidence:weak",
  "evidence:negative", "financial:cashflow-positive", "financial:cashflow-negative", "financial:cashflow-stable",
  "financial:net-cash", "financial:net-debt", "financial:valuation-cheap",
  "financial:valuation-rich", "financial:roe-strong", "financial:roe-negative",
  "financial:growth-positive", "financial:growth-negative", "financial:pbr-low",
  "financial:pbr-high", "financial:leverage-low", "financial:leverage-high",
  "pe:strong", "pe:weak",
];

const LABELS = {
  "trend:up": "長期上昇", "trend:down": "長期下落", "trend:flat": "長期横ばい", "short:steady": "短期安定",
  "short:weak": "短期弱含み", "short:hot": "短期過熱", "long:strong": "1年上昇",
  "long:weak": "1年下落", "drawdown:stable": "過去の下落小", "drawdown:severe": "過去の下落大",
  "volatility:calm": "低変動", "volatility:high": "高変動", "buyline:deep": "買い場線を大きく下回る",
  "buyline:under": "買い場線を下回る", "buyline:near": "買い場線に近い", "buyline:above": "買い場線より高い",
  "dividend:yield": "高配当", "dividend:growing": "配当増加", "dividend:cut": "配当減少",
  "technical:golden": "ゴールデンクロス", "technical:dead": "デッドクロス",
  "evidence:strong": "業績根拠あり", "evidence:mixed": "好悪材料が混在", "evidence:weak": "根拠が限定的", "evidence:negative": "業績懸念あり",
  "financial:cashflow-positive": "営業CF黒字", "financial:cashflow-negative": "営業CF赤字", "financial:cashflow-stable": "営業CFが複数年黒字",
  "financial:net-cash": "ネットキャッシュ", "financial:net-debt": "ネット有利子負債",
  "financial:valuation-cheap": "低EV/EBITDA", "financial:valuation-rich": "高EV/EBITDA",
  "financial:roe-strong": "ROE高水準", "financial:roe-negative": "ROE赤字",
  "financial:growth-positive": "売上成長", "financial:growth-negative": "売上減少",
  "financial:pbr-low": "低PBR", "financial:pbr-high": "高PBR",
  "financial:leverage-low": "低負債", "financial:leverage-high": "高負債",
  "pe:strong": "PE材料あり", "pe:weak": "PE材料弱い",
};
const FEATURE_SET = new Set(CANDIDATE_EVOLUTION_FEATURES);
const MIN_TRAINING = 24;
const MIN_VALIDATION = 10;
const MIN_NEW_OUTCOMES = 5;
const POPULATION_SIZE = 12;
const ELITE_COUNT = 4;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const finite = (value) => value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));

export function candidateEvolutionSignals(candidate = {}) {
  const saved = Array.isArray(candidate.learningSignals) ? candidate.learningSignals.filter((x) => FEATURE_SET.has(x)) : [];
  if (saved.length) return [...new Set(saved)];
  const p = candidate.price || candidate.learningFeatures || candidate;
  const f = candidate.financials || candidate.learningFeatures || {};
  const n = (x) => finite(x) ? Number(x) : null;
  const tags = new Set();
  const add = (condition, feature) => { if (condition) tags.add(feature); };
  const r3 = n(p.return3y), slope = n(p.trendSlope3y);
  if ((slope !== null && slope > 10) || (r3 !== null && r3 >= 15)) tags.add("trend:up");
  else if ((slope !== null && slope < -6) || (r3 !== null && r3 <= -20)) tags.add("trend:down");
  else if (String(p.trend3y || "").toUpperCase() === "SIDEWAYS" || (r3 !== null && r3 > -20 && r3 < 15)) tags.add("trend:flat");
  const r3m = n(p.return3m);
  add(r3m !== null && r3m > 6 && r3m < 28, "short:steady");
  add(r3m !== null && r3m < -8, "short:weak");
  add(r3m !== null && r3m >= 35, "short:hot");
  const r1 = n(p.return1y);
  add(r1 !== null && r1 > 18, "long:strong");
  add(r1 !== null && r1 < -15, "long:weak");
  const dd = n(p.maxDrawdown3y);
  add(dd !== null && dd > -28, "drawdown:stable");
  add(dd !== null && dd < -50, "drawdown:severe");
  const vol = n(p.volatility);
  add(vol !== null && vol < 28, "volatility:calm");
  add(vol !== null && vol > 55, "volatility:high");
  const distance = n(p.distanceFromBuyLine1y);
  add(distance !== null && distance <= -8, "buyline:deep");
  add(distance !== null && distance > -8 && distance <= 0, "buyline:under");
  add(distance !== null && distance > 0 && distance <= 8, "buyline:near");
  add(distance !== null && distance > 18, "buyline:above");
  const dy = n(p.dividendYield), dc = n(p.dividendChangePct);
  add(dy !== null && dy >= 4, "dividend:yield");
  add(dc !== null && dc > 5, "dividend:growing");
  add(dc !== null && dc < -5, "dividend:cut");
  add(p.goldenCross === true || p.maCrossSignal?.key === "golden", "technical:golden");
  add(p.deadCross === true || p.maCrossSignal?.key === "dead", "technical:dead");
  const evidence = String(candidate.evidenceQuality || f.evidenceQuality || "");
  add(/業績根拠あり/.test(evidence), "evidence:strong");
  add(/好悪混在/.test(evidence), "evidence:mixed");
  add(/価格中心|関連検索のみ|根拠待ち|根拠が限定/.test(evidence), "evidence:weak");
  add(/悪材料あり|業績悪化/.test(evidence), "evidence:negative");
  const cf = n(f.operatingCashFlow), cash = n(f.netCashRatio);
  add((cf !== null && cf > 0) || f.operatingCashFlowPositive === true, "financial:cashflow-positive");
  add(cf !== null && cf < 0, "financial:cashflow-negative");
  add(Number(f.operatingCashFlowYears) >= 3 || f.operatingCashFlowStable === true, "financial:cashflow-stable");
  add(cash !== null && cash > 0, "financial:net-cash");
  add(cash !== null && cash < 0, "financial:net-debt");
  const ev = n(f.evEbitda ?? f.evToEbitda);
  add(ev !== null && ev > 0 && ev <= 8, "financial:valuation-cheap");
  add(ev !== null && ev >= 18, "financial:valuation-rich");
  const roe = n(f.returnOnEquityPct), growth = n(f.revenueGrowthPct), pbr = n(f.pbr ?? f.priceToBook);
  add(roe !== null && roe >= 10, "financial:roe-strong");
  add(roe !== null && roe < 0, "financial:roe-negative");
  add(growth !== null && growth >= 8, "financial:growth-positive");
  add(growth !== null && growth < 0, "financial:growth-negative");
  add(pbr !== null && pbr > 0 && pbr <= 1, "financial:pbr-low");
  add(pbr !== null && pbr >= 3, "financial:pbr-high");
  const debt = n(f.debtToEquityPct);
  add(debt !== null && debt >= 0 && debt <= 50, "financial:leverage-low");
  add(debt !== null && debt >= 200, "financial:leverage-high");
  const pe = n(candidate.peMatchScore ?? candidate.peSignal?.matchScore);
  add(pe !== null && pe >= 70, "pe:strong");
  add(pe !== null && pe < 45, "pe:weak");
  return [...tags];
}

export function balancedCandidateGenome(id = "seed-balanced", name = "初期・均衡") {
  const weights = Object.fromEntries(CANDIDATE_EVOLUTION_FEATURES.map((key) => [key, 0]));
  for (const key of ["trend:up", "short:steady", "long:strong", "drawdown:stable", "volatility:calm", "buyline:deep", "buyline:under", "dividend:growing", "technical:golden", "evidence:strong", "financial:cashflow-positive", "financial:cashflow-stable", "financial:net-cash", "financial:roe-strong", "financial:growth-positive"]) weights[key] = 2;
  for (const key of ["trend:down", "short:weak", "short:hot", "long:weak", "drawdown:severe", "volatility:high", "buyline:above", "dividend:cut", "technical:dead", "evidence:weak", "evidence:negative", "financial:cashflow-negative", "financial:net-debt", "financial:valuation-rich", "financial:roe-negative", "financial:growth-negative", "financial:leverage-high"]) weights[key] = -2;
  weights["evidence:mixed"] = -1;
  return { id, name, weights, minimumScore: 55 };
}

export function normalizeCandidateGenome(genome = {}, fallbackId = "candidate") {
  return {
    id: String(genome.id || fallbackId).slice(0, 60),
    name: String(genome.name || "進化DSL").slice(0, 80),
    weights: Object.fromEntries(CANDIDATE_EVOLUTION_FEATURES.map((feature) => [
      feature, Number.isFinite(Number(genome.weights?.[feature])) ? clamp(Math.round(Number(genome.weights[feature])), -3, 3) : 0,
    ])),
    minimumScore: clamp(Number.isFinite(Number(genome.minimumScore)) ? Math.round(Number(genome.minimumScore)) : 55, 35, 75),
  };
}

export function scoreCandidateWithGenome(candidate = {}, genome = balancedCandidateGenome()) {
  const normalized = normalizeCandidateGenome(genome);
  const signals = candidateEvolutionSignals(candidate);
  const set = new Set(signals);
  const active = CANDIDATE_EVOLUTION_FEATURES.filter((key) => normalized.weights[key] !== 0 && set.has(key));
  const denominator = active.reduce((sum, key) => sum + Math.abs(normalized.weights[key]), 0);
  const raw = denominator ? active.reduce((sum, key) => sum + normalized.weights[key], 0) / denominator : 0;
  const score = Math.round(clamp(50 + raw * 50, 0, 100));
  return {
    score, qualifies: score >= normalized.minimumScore, signals,
    matched: active.map((feature) => ({ feature, label: LABELS[feature], weight: normalized.weights[feature] })),
  };
}

export function candidateGenomeDsl(genome = balancedCandidateGenome()) {
  const g = normalizeCandidateGenome(genome);
  const add = CANDIDATE_EVOLUTION_FEATURES.filter((x) => g.weights[x] > 0).sort((a, b) => g.weights[b] - g.weights[a]).slice(0, 8).map((x) => LABELS[x] + " +" + g.weights[x]);
  const subtract = CANDIDATE_EVOLUTION_FEATURES.filter((x) => g.weights[x] < 0).sort((a, b) => g.weights[a] - g.weights[b]).slice(0, 8).map((x) => LABELS[x] + " " + g.weights[x]);
  return { name: g.name, selection: "合計スコア " + g.minimumScore + "点以上を注目候補にする", add, subtract };
}

function itemSample(item, market) {
  const currency = String(item.currency || (/\.T$/.test(String(item.symbol || "")) ? "JPY" : "USD")).toUpperCase();
  if (currency !== (market === "jp" ? "JPY" : "USD") || !["hit", "miss"].includes(item.learningOutcome)) return null;
  const generatedAt = String(item.generatedAt || "");
  const symbol = String(item.symbol || "");
  const returnPct = finite(item.learningHorizonNetReturnPct) ? Number(item.learningHorizonNetReturnPct)
    : finite(item.learningHorizonReturnPct) ? Number(item.learningHorizonReturnPct) : null;
  if (!symbol || !Number.isFinite(Date.parse(generatedAt)) || returnPct === null) return null;
  return {
    id: String(item.id || (generatedAt + ":" + symbol)), symbol, generatedAt,
    hit: item.learningOutcome === "hit", returnPct,
    minReturnPct: finite(item.learningHorizonMinReturnPct) ? Number(item.learningHorizonMinReturnPct) : 0,
    signals: candidateEvolutionSignals(item),
  };
}

export function collectCandidateEvolutionSamples(history = {}, market = "jp") {
  const items = (Array.isArray(history.items) ? history.items : []).map((item) => itemSample(item, market)).filter(Boolean)
    .sort((a, b) => a.generatedAt.localeCompare(b.generatedAt) || a.symbol.localeCompare(b.symbol));
  const result = [], lastBySymbol = new Map();
  for (const item of items) {
    const previous = lastBySymbol.get(item.symbol);
    if (previous && Date.parse(item.generatedAt) - Date.parse(previous) < 45 * 86400000) continue;
    result.push(item);
    lastBySymbol.set(item.symbol, item.generatedAt);
  }
  return result;
}

function scoreSample(sample, genome) {
  return scoreCandidateWithGenome({ learningSignals: sample.signals }, genome).score;
}

function evaluateGenome(genome, samples) {
  if (!samples.length) return { evaluated: 0, selected: 0, hitRatePct: null, averageReturnPct: null, downsideRatePct: null, fitness: null };
  const ranked = samples.map((sample) => ({ sample, score: scoreSample(sample, genome) }))
    .sort((a, b) => b.score - a.score || a.sample.symbol.localeCompare(b.sample.symbol));
  let selected = ranked.filter((row) => row.score >= genome.minimumScore);
  const minimum = Math.max(3, Math.ceil(ranked.length * 0.25));
  const maximum = Math.max(minimum, Math.ceil(ranked.length * 0.65));
  if (selected.length < minimum) selected = ranked.slice(0, minimum);
  else if (selected.length > maximum) selected = ranked.slice(0, maximum);
  const hits = selected.filter((row) => row.sample.hit).length;
  const averageReturnPct = selected.reduce((sum, row) => sum + row.sample.returnPct, 0) / selected.length;
  const downsideRatePct = selected.filter((row) => row.sample.minReturnPct <= -5).length / selected.length * 100;
  const coverage = selected.length / ranked.length;
  const fitness = (hits / selected.length) * 0.55
    + ((clamp(averageReturnPct, -20, 20) + 20) / 40) * 0.3
    + (1 - downsideRatePct / 100) * 0.15
    - Math.abs(coverage - 0.4) * 0.25;
  return { evaluated: samples.length, selected: selected.length, coveragePct: coverage * 100, hitRatePct: hits / selected.length * 100, averageReturnPct, downsideRatePct, fitness };
}

function splitSamples(samples) {
  if (samples.length < MIN_TRAINING + MIN_VALIDATION * 2) return null;
  const a = Math.floor(samples.length * 0.5), b = Math.floor(samples.length * 0.75);
  const training = samples.slice(0, a), validation = samples.slice(a, b), holdout = samples.slice(b);
  return training.length >= MIN_TRAINING && validation.length >= MIN_VALIDATION && holdout.length >= MIN_VALIDATION
    ? { training, validation, holdout } : null;
}

function seedPopulation() {
  const base = balancedCandidateGenome();
  const modes = [
    ["trend:up", "short:steady", "long:strong", "technical:golden"],
    ["buyline:deep", "buyline:under", "drawdown:stable", "volatility:calm"],
    ["dividend:yield", "dividend:growing", "financial:cashflow-positive", "financial:net-cash"],
    ["evidence:strong", "financial:growth-positive", "financial:roe-strong", "financial:leverage-low"],
    ["financial:valuation-cheap", "financial:pbr-low", "long:weak", "financial:valuation-rich"],
  ];
  const result = [base];
  for (let i = 0; result.length < POPULATION_SIZE; i += 1) {
    const g = structuredClone(base);
    g.id = "seed-" + (i + 1); g.name = "初期DSL " + (i + 1);
    for (const key of modes[i % modes.length]) g.weights[key] = Math.min(3, g.weights[key] + 1);
    for (let j = 0; j <= i % 3; j += 1) {
      const key = CANDIDATE_EVOLUTION_FEATURES[(i * 7 + j * 11) % CANDIDATE_EVOLUTION_FEATURES.length];
      g.weights[key] = clamp(g.weights[key] + ((i + j) % 2 ? 1 : -1), -3, 3);
    }
    g.minimumScore = clamp(45 + ((i * 7) % 26), 35, 75);
    result.push(g);
  }
  return result;
}

function mutate(parent, generation, index, focusSignals) {
  const child = normalizeCandidateGenome(parent);
  child.id = "g" + generation + "-" + index;
  child.name = "第" + generation + "世代 " + index;
  const focus = (Array.isArray(focusSignals) ? focusSignals : []).filter((x) => FEATURE_SET.has(x));
  const count = 1 + Math.floor(Math.random() * 4);
  for (let i = 0; i < count; i += 1) {
    const feature = focus.length && Math.random() < 0.55
      ? focus[Math.floor(Math.random() * focus.length)]
      : CANDIDATE_EVOLUTION_FEATURES[Math.floor(Math.random() * CANDIDATE_EVOLUTION_FEATURES.length)];
    child.weights[feature] = clamp(child.weights[feature] + (Math.random() < 0.5 ? -1 : 1), -3, 3);
  }
  if (Math.random() < 0.45) child.minimumScore = clamp(child.minimumScore + (Math.random() < 0.5 ? -5 : 5), 35, 75);
  return child;
}

function nextPopulation(evaluated, generation, focusSignals) {
  const elites = [...evaluated].sort((a, b) => (b._trainingFitness ?? -Infinity) - (a._trainingFitness ?? -Infinity))
    .slice(0, ELITE_COUNT).map((row) => normalizeCandidateGenome(row));
  const result = elites.map((g, i) => ({ ...g, id: "g" + generation + "-parent-" + (i + 1), name: "第" + generation + "世代・親" + (i + 1) }));
  while (result.length < POPULATION_SIZE) result.push(mutate(elites[Math.floor(Math.random() * elites.length)] || balancedCandidateGenome(), generation, result.length + 1, focusSignals));
  return result;
}

function reflect(samples) {
  const hits = samples.filter((row) => row.hit), misses = samples.filter((row) => !row.hit);
  const rate = (cohort, signal) => cohort.length ? cohort.filter((row) => row.signals.includes(signal)).length / cohort.length : 0;
  const comparisons = CANDIDATE_EVOLUTION_FEATURES.map((feature) => ({
    feature, label: LABELS[feature], difference: rate(hits, feature) - rate(misses, feature),
  })).filter((row) => Math.abs(row.difference) >= 0.08)
    .sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference)).slice(0, 6);
  const penalize = comparisons.filter((row) => row.difference < 0).slice(0, 3);
  const reward = comparisons.filter((row) => row.difference > 0).slice(0, 3);
  const focusSignals = [...new Set([...penalize, ...reward].map((row) => row.feature))];
  const summary = comparisons.length
    ? "未到達候補では「" + (penalize.map((x) => x.label).join("・") || "特定条件なし")
      + "」が多く、到達候補では「" + (reward.map((x) => x.label).join("・") || "特定条件なし")
      + "」が多い傾向。次世代はこの条件周辺を変異させ、後続期間で再確認する。"
    : "到達" + hits.length + "件・未到達" + misses.length + "件を比較したが、再現性のある特徴差は小さい。次世代は広く変異させる。";
  return { summary, comparisons, focusSignals, evaluated: samples.length };
}

export function evolveCandidateMarket(history = {}, previous = {}, market = "jp", now = new Date(), aiReflection = {}) {
  const samples = collectCandidateEvolutionSamples(history, market);
  const split = splitSamples(samples);
  const fallback = balancedCandidateGenome("seed-" + market, market === "jp" ? "日本株・初期DSL" : "米国株・初期DSL");
  const active = previous.activeGenome ? normalizeCandidateGenome(previous.activeGenome) : fallback;
  const activeEvolved = previous.activeEvolved === true;
  const population = Array.isArray(previous.population) && previous.population.length
    ? previous.population.map((g, i) => normalizeCandidateGenome(g, market + "-" + i))
    : seedPopulation();
  if (!population.some((g) => g.id === active.id)) population[0] = active;
  const ids = samples.map((x) => x.id);
  const known = new Set(Array.isArray(previous.lastGenerationSampleIds) ? previous.lastGenerationSampleIds : []);
  const novelCount = samples.filter((x) => !known.has(x.id)).length;
  const asOf = now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  const metrics = split ? {
    baseline: { validation: evaluateGenome(fallback, split.validation), holdout: evaluateGenome(fallback, split.holdout) },
    current: { training: evaluateGenome(active, split.training), validation: evaluateGenome(active, split.validation), holdout: evaluateGenome(active, split.holdout) },
  } : null;
  const base = {
    market, generation: Number(previous.generation || 0), activeGenome: active, activeEvolved, population,
    sampleCount: samples.length, trainingCount: split?.training.length || 0,
    validationCount: split?.validation.length || 0, holdoutCount: split?.holdout.length || 0,
    novelCount, updatedAt: previous.updatedAt || "", metrics,
    lastGenerationSampleIds: Array.isArray(previous.lastGenerationSampleIds) ? previous.lastGenerationSampleIds : [],
    dsl: candidateGenomeDsl(active),
  };
  if (!split) return {
    ...base, status: "learning", statusText: "時系列検証に必要な実績を蓄積中（現在" + samples.length + "件）",
    reflexion: previous.reflexion || reflect(samples),
  };
  if (novelCount < MIN_NEW_OUTCOMES) return {
    ...base, status: "waiting",
    statusText: novelCount ? "新しい確定実績が" + novelCount + "/" + MIN_NEW_OUTCOMES + "件。追加結果を待機中" : "前回世代以降の新しい確定実績を待機中",
    reflexion: previous.reflexion || reflect(split.validation),
  };

  const generation = Number(previous.generation || 0) + 1;
  const evaluated = population.map((genome) => {
    const training = evaluateGenome(genome, split.training);
    return {
      ...genome, _trainingFitness: training.fitness, training,
      validation: evaluateGenome(genome, split.validation),
      holdout: evaluateGenome(genome, split.holdout),
    };
  });
  const finalists = [...evaluated].sort((a, b) => (b._trainingFitness ?? -Infinity) - (a._trainingFitness ?? -Infinity)).slice(0, ELITE_COUNT)
    .sort((a, b) => (b.validation.fitness ?? -Infinity) - (a.validation.fitness ?? -Infinity));
  const best = finalists[0];
  const baselineValidation = evaluateGenome(fallback, split.validation);
  const baselineHoldout = evaluateGenome(fallback, split.holdout);
  const currentValidation = evaluateGenome(active, split.validation);
  const currentHoldout = evaluateGenome(active, split.holdout);
  const adopted = (best.validation.fitness ?? -Infinity) >= (currentValidation.fitness ?? -Infinity) + 0.015
    && (best.holdout.fitness ?? -Infinity) >= (baselineHoldout.fitness ?? -Infinity) - 0.08;
  const champion = adopted
    ? { ...normalizeCandidateGenome(best, "g" + generation + "-champion"), id: "g" + generation + "-champion", name: market === "jp" ? "日本株・進化DSL " + generation : "米国株・進化DSL " + generation }
    : active;
  const reflection = reflect(split.validation);
  const aiSummary = String(aiReflection.summary || "").trim().slice(0, 500);
  if (aiSummary) reflection.aiSummary = aiSummary;
  const next = nextPopulation(evaluated, generation, reflection.focusSignals);
  if (!next.some((g) => g.id === champion.id)) next[next.length - 1] = champion;
  return {
    market, generation, activeGenome: champion, activeEvolved: adopted || activeEvolved, population: next,
    sampleCount: samples.length, trainingCount: split.training.length,
    validationCount: split.validation.length, holdoutCount: split.holdout.length,
    novelCount, status: adopted ? "adopted" : "rejected",
    statusText: adopted ? "後続検証を通過したDSLを採用" : "候補DSLは基準を超えず、現行DSLを維持",
    updatedAt: asOf,
    metrics: {
      baseline: { validation: baselineValidation, holdout: baselineHoldout },
      previous: { validation: currentValidation, holdout: currentHoldout },
      champion: { training: best.training, validation: best.validation, holdout: best.holdout },
      adopted, evaluatedGenomes: evaluated.length,
    },
    reflexion: reflection, lastGenerationSampleIds: ids.slice(-5000), dsl: candidateGenomeDsl(champion),
  };
}

export function applyCandidateEvolutionScore(candidate = {}, marketState = {}) {
  const genome = marketState.activeGenome || balancedCandidateGenome();
  const score = scoreCandidateWithGenome(candidate, genome);
  return {
    ...candidate, evolutionScore: score.score, evolutionQualifies: score.qualifies,
    evolutionSignals: score.matched, evolutionGeneration: Number(marketState.generation || 0),
  };
}
