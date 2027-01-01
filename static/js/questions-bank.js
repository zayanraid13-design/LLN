import { english } from './i18n.js';
/** Pure, deterministic LLN question generator. No browser globals are used. */
export const LEVELS = Object.freeze({
  ks3: english("KS3"),
  "gcse-foundation": english("GCSE Foundation"),
  "gcse-higher": english("GCSE Higher"),
  "a-level": english("A-Level"),
});

const FORMATS = {
  whole: english("Give your answer as a whole number."),
  decimal: english("Give your answer as an exact decimal."),
  rounded: (dp) => english(`Round your answer to ${dp} decimal places.`),
  percent: (dp) => english(`Give your answer as a percentage rounded to ${dp} decimal place${dp === 1 ? "" : "s"} (without the % sign).`),
  fraction: english("Write your answer as a fraction like 3/10."),
  explanation: english("Answer in one clear sentence."),
};

export function createQuestionTracker() {
  return { seen: new Set(), lastTemplateByLevel: {}, nextIndexByLevel: {} };
}

const f = (n, d) => `${n}/${d}`;
const round = (x, dp) => Number(x.toFixed(dp));
const pct = (x, dp) => round(x * 100, dp);
const q = (level, templateId, params, prompt, answerType, displayAnswer, expectedValue, decimals, fraction, steps) => ({
  level, templateId, key: `${templateId}:${params.join(",")}`, prompt: english(prompt), promptSource:prompt, answerType, displayAnswer: typeof displayAnswer === "string" ? english(displayAnswer) : displayAnswer, displayAnswerSource:displayAnswer,
  expectedValue, decimals, fraction, workingSteps: [...steps.map(english), english(`Final answer: ${displayAnswer}`)], workingSource:[...steps,`Final answer: ${displayAnswer}`],
});

// Each template has 16 finite parameter sets. The tracker walks that finite space
// in a reproducible order, rotating templates to avoid immediate repetition.
const TEMPLATES = {
  ks3: [
    (i) => { const red = 1 + i % 4, blue = 5 + Math.floor(i / 4), total = red + blue, redWord = red === 1 ? 'red counter' : 'red counters', blueWord = blue === 1 ? 'blue counter' : 'blue counters'; return q("ks3", "ks3-theoretical-fraction", [red, blue], `A bag has ${red} ${redWord} and ${blue} ${blueWord}. What is the probability of choosing red? ${FORMATS.fraction}`, "fraction", f(red, total), red / total, null, [red, total], [`Probability = favourable outcomes / total outcomes = ${red}/${total}.`]); },
    (i) => { const trials = 10 + (i % 4) * 5, p = (1 + Math.floor(i / 4)) / 5; const n = trials * p; return q("ks3", "ks3-expected-count", [trials, p], `A fair spinner lands on green with probability ${p}. How many greens would you expect in ${trials} spins? ${FORMATS.whole}`, "whole-number", String(n), n, 0, null, [`Expected count = trials × probability = ${trials} × ${p} = ${n}.`]); },
    (i) => { const trials = 20 + i % 4 * 10, count = trials * (10 + Math.floor(i / 4) * 5) / 100; const val = count / trials; return q("ks3", "ks3-relative-frequency", [trials, count], `A coin lands heads ${count} times in ${trials} flips. Find the relative frequency of heads. ${FORMATS.decimal}`, "decimal", String(Number(val.toFixed(4))), val, 4, null, [`Relative frequency = count / trials = ${count} / ${trials} = ${Number(val.toFixed(4))}.`]); },
    (i) => { const trials = 5 + i % 4 * 5, toss = i % 2 ? "heads" : "tails"; const answer = "A short run can vary by chance; more trials usually make the relative frequency closer to the theoretical probability."; return q("ks3", "ks3-law-explanation", [trials, toss], `A fair coin is flipped ${trials} times. Explain why the result may differ from the theoretical probability and what usually happens over many more flips. ${FORMATS.explanation}`, "explanation", answer, answer, null, null, [`A short run has random variation.`, `Across more trials, the relative frequency usually gets closer to the theoretical probability.`]); },
  ],
  "gcse-foundation": [
    (i) => { const n = 20 + i % 4 * 25, count = n * (10 + Math.floor(i / 4) * 5) / 100, val = count / n; return q("gcse-foundation", "foundation-relative-frequency", [n, count], `A toy is tested ${n} times and works ${count} times. Find the relative frequency that it works. ${FORMATS.percent(1)}`, "percentage", String(pct(val, 1)), pct(val, 1), 1, null, [`Relative frequency = ${count} / ${n} = ${val}.`, `As a percentage: ${val} × 100 = ${pct(val, 1)}%.`]); },
    (i) => { const n = 20 + i % 4 * 10, p = (1 + Math.floor(i / 4)) / 5, e = n * p; return q("gcse-foundation", "foundation-expected", [n, p], `An outcome has probability ${p}. Find its expected number in ${n} trials. ${FORMATS.whole}`, "whole-number", String(e), e, 0, null, [`Expected number = trials × probability = ${n} × ${p} = ${e}.`]); },
    (i) => { const n1 = 10 + i % 4 * 5, h1 = (i % 4) + 1, n2 = 90 + Math.floor(i / 4) * 10, h2 = n2 * (20 + Math.floor(i / 4) * 10) / 100, n = n1 + n2, h = h1 + h2, val = pct(h / n, 1); return q("gcse-foundation", "foundation-combined-batches", [h1, n1, h2, n2], `In an initial batch, ${h1} of ${n1} trials succeed. In a further ${n2} trials, ${h2} succeed. Find the combined success percentage. ${FORMATS.percent(1)}`, "percentage", String(val), val, 1, null, [`Combined frequency = (h₁ + h₂) / (n₁ + n₂) = (${h1} + ${h2}) / (${n1} + ${n2}) = ${h / n}.`, `Percentage = ${h / n} × 100 = ${val}%.`]); },
    (i) => { const n = 20 + i % 4 * 10, count = n * (20 + Math.floor(i / 4) * 10) / 100, batch = 10 + Math.floor(i / 4) * 10, pred = Math.round(count / n * batch); return q("gcse-foundation", "foundation-predict-batch", [count, n, batch], `${count} successes are observed in ${n} trials. Use this experimental probability to predict the number of successes in a new batch of ${batch}. ${FORMATS.whole}`, "whole-number", String(pred), pred, 0, null, [`Experimental probability = ${count} / ${n} = ${count / n}.`, `Predicted count = probability × new batch size = ${count / n} × ${batch} = ${pred}.`]); },
  ],
  "gcse-higher": [
    (i) => { const a = 1 + i % 4, b = 3 + Math.floor(i / 4), n = 20 + i % 4 * 10, e = n * a / (a + b); return q("gcse-higher", "higher-weighted-spinner", [a, b, n], `A spinner has red weight ${a} and blue weight ${b}. It is spun ${n} times. Find the expected number of reds. ${FORMATS.rounded(2)}`, "rounded-decimal", String(round(e, 2)), round(e, 2), 2, null, [`P(red) = ${a} / (${a} + ${b}) = ${a / (a + b)}.`, `Expected reds = n × P(red) = ${n} × ${a / (a + b)} = ${e}.`]); },
    (i) => { const n1 = 20 + i % 4 * 20, n2 = n1 * 4, p = 0.2 + Math.floor(i / 4) * 0.1; return q("gcse-higher", "higher-reliability", [n1, n2, p], `Two estimates use samples of ${n1} and ${n2} trials from the same process. Which estimate is usually more reliable, and why? ${FORMATS.explanation}`, "explanation", `The estimate from ${n2} trials is usually more reliable because a larger sample has less random variation.`, `The estimate from ${n2} trials is usually more reliable because a larger sample has less random variation.`, null, null, [`A larger sample reduces the effect of random fluctuations.`, `Therefore the estimate based on ${n2} trials is usually more reliable.`]); },
    (i) => { const n = 20 + i % 4 * 20, gap = 2 + Math.floor(i / 4), p1 = 0.4, p2 = 0.4 + gap / n; return q("gcse-higher", "higher-gap-vs-frequency", [n, gap, p1, p2], `Two outcomes have relative frequencies ${p1} and ${p2} in ${n} trials. Find the relative-frequency difference between them. ${FORMATS.decimal}`, "decimal", String(Number((p2 - p1).toFixed(4))), p2 - p1, 4, null, [`Count gap = (${p2} − ${p1}) × ${n} = ${gap}.`, `Relative-frequency gap = ${gap} / ${n} = ${Number((p2 - p1).toFixed(4))}.`]); },
    (i) => { const p = (2 + i % 4) / 6, streak = 2 + Math.floor(i / 4), streakP = p ** streak, pRounded = round(p, 4), streakRounded = round(streakP, 4); return q("gcse-higher", "higher-streak-independence", [p, streak], `An independent trial has P(A) = ${p}. Find P(A on the next trial | the previous ${streak} trials were A), and P(A on all ${streak} trials). Give both values separated by a comma. ${FORMATS.rounded(4)}`, "rounded-decimal", `${pRounded}, ${streakRounded}`, `${pRounded}, ${streakRounded}`, 4, null, [`Independence means P(next A | past streak) = P(A) = ${pRounded}.`, `P(A on all ${streak} trials) = ${p}^${streak} = ${streakRounded}.`]); },
  ],
  "a-level": [
    (i) => { const p = (2 + i % 4) / 10, n = 400 + Math.floor(i / 4) * 100, se = Math.sqrt(p * (1 - p) / n), margin = 1.96 * se, lo = round(p - margin, 2), hi = round(p + margin, 2); return q("a-level", "alevel-proportion-band", [p, n], `For p = ${p} and n = ${n}, calculate the approximate normal 95% sampling band for the sample proportion. Give the lower and upper bounds, separated by a comma. ${FORMATS.rounded(2)}`, "rounded-decimal", `${lo}, ${hi}`, `${lo}, ${hi}`, 2, null, [`SE = √(p(1 − p) / n) = √(${p}(1 − ${p}) / ${n}) = ${se}.`, `Margin = 1.96 × SE = ${margin}.`, `Bounds = p ± margin = ${p} ± ${margin}, or ${lo} to ${hi}.`]); },
    (i) => { const p = (2 + i % 4) / 10, n = 100 + Math.floor(i / 4) * 100, k = i % 2 ? 10 : 4, nn = k * k * n; return q("a-level", "alevel-sample-scaling", [p, n, k], `A proportion estimate uses n = ${n}. How large a sample is needed to make its standard error ${k} times smaller? ${FORMATS.whole}`, "whole-number", String(nn), nn, 0, null, [`SE is proportional to 1 / √n.`, `To reduce SE by factor ${k}, multiply n by ${k}² = ${k * k}.`, `New sample size = ${k * k} × ${n} = ${nn}.`]); },
    (i) => { const p = (1 + i % 4) / 10, boundary = Math.ceil(25 / Math.min(p, 1 - p)), n = boundary + Math.floor(i / 4) - 2; return q("a-level", "alevel-binomial-regime", [p, n], `For a binomial model with p = ${p} and n = ${n}, does n × min(p, 1 − p) reach the threshold 25 for the normal regime? Answer yes or no. ${FORMATS.explanation}`, "explanation", n * Math.min(p, 1 - p) >= 25 ? "yes" : "no", n * Math.min(p, 1 - p) >= 25 ? "yes" : "no", null, null, [`Threshold statistic = n × min(p, 1 − p) = ${n} × ${Math.min(p, 1 - p)} = ${n * Math.min(p, 1 - p)}.`, `The normal regime applies when this is at least 25, so the answer is ${n * Math.min(p, 1 - p) >= 25 ? "yes" : "no"}.`]); },
    (i) => { const sigma = 2 + i % 4, n = 16 + Math.floor(i / 4) * 16, se = sigma / Math.sqrt(n); return q("a-level", "alevel-mean-se", [sigma, n], `A population has standard deviation σ = ${sigma}. Find the standard error of the sample mean for n = ${n}. ${FORMATS.rounded(2)}`, "rounded-decimal", String(round(se, 2)), round(se, 2), 2, null, [`SE(sample mean) = σ / √n = ${sigma} / √${n} = ${se}.`]); },
    (i) => { const p = (2 + i % 4) / 10, needed = Math.ceil(25 / Math.min(p, 1 - p)); return q("a-level", "alevel-minimum-regime-n", [p], `For a binomial model with p = ${p}, find the minimum integer n such that n × min(p, 1 − p) ≥ 25. ${FORMATS.whole}`, "whole-number", String(needed), needed, 0, null, [`n × min(p, 1 − p) ≥ 25 gives n × ${Math.min(p, 1 - p)} ≥ 25.`, `Therefore n ≥ 25 / ${Math.min(p, 1 - p)} = ${25 / Math.min(p, 1 - p)}.`, `Minimum integer n = ${needed}.`]); },
  ],
};

export const TOPICS_BY_LEVEL = Object.freeze({
  ks3: [
    { id: "theoretical-fraction", label: english("Theoretical probability"), templates: ["ks3-theoretical-fraction"] },
    { id: "expected-count", label: english("Expected count"), templates: ["ks3-expected-count"] },
    { id: "relative-frequency", label: english("Relative frequency"), templates: ["ks3-relative-frequency"] },
    { id: "law-explanation", label: english("Short-run vs. long-run (LLN)"), templates: ["ks3-law-explanation"] },
  ],
  "gcse-foundation": [
    { id: "relative-frequency", label: english("Relative frequency (%)"), templates: ["foundation-relative-frequency"] },
    { id: "expected", label: english("Expected count"), templates: ["foundation-expected"] },
    { id: "combined-batches", label: english("Combined batches"), templates: ["foundation-combined-batches"] },
    { id: "predict-batch", label: english("Predicting from samples"), templates: ["foundation-predict-batch"] },
  ],
  "gcse-higher": [
    { id: "weighted-spinner", label: english("Weighted outcomes"), templates: ["higher-weighted-spinner"] },
    { id: "reliability", label: english("Sample size & reliability"), templates: ["higher-reliability"] },
    { id: "gap-vs-frequency", label: english("Count vs. frequency gap"), templates: ["higher-gap-vs-frequency"] },
    { id: "streak-independence", label: english("Streaks & independence"), templates: ["higher-streak-independence"] },
  ],
  "a-level": [
    { id: "proportion-band", label: english("95% sampling band"), templates: ["alevel-proportion-band"] },
    { id: "sample-scaling", label: english("Sample size scaling (1/√n)"), templates: ["alevel-sample-scaling"] },
    { id: "binomial-regime", label: english("Binomial regime (n·min(p,1−p) ≥ 25)"), templates: ["alevel-binomial-regime", "alevel-minimum-regime-n"] },
    { id: "mean-se", label: english("Sample mean SE (σ/√n)"), templates: ["alevel-mean-se"] },
  ],
});

export function getTopicsForLevel(level) { return TOPICS_BY_LEVEL[level] || []; }

export function generateQuestion(level, tracker = createQuestionTracker(), selectedTopics = null) {
  if (!Object.hasOwn(LEVELS, level)) throw new RangeError(`Unknown level: ${level}`);
  if (!(tracker.seen instanceof Set)) tracker.seen = new Set(tracker.seen || []);
  const topics = getTopicsForLevel(level);
  const requested = selectedTopics === 'all' || selectedTopics == null ? [] : (Array.isArray(selectedTopics) ? selectedTopics : [selectedTopics]);
  const allowedTemplates = new Set(topics.filter((topic) => requested.includes(topic.id)).flatMap((topic) => topic.templates));
  const templates = allowedTemplates.size ? TEMPLATES[level].filter((template) => allowedTemplates.has(template(0).templateId)) : TEMPLATES[level];
  const total = templates.length * 16;
  let start = tracker.nextIndexByLevel[level] || 0;
  let chosen, sameTemplateFallback;
  for (let attempt = 0; attempt < total; attempt++) {
    const ix = (start + attempt) % total;
    const ti = Math.floor(ix / 16), pi = ix % 16, templateId = templates[ti](pi).templateId;
    const candidate = templates[ti](pi);
    if ((candidate.answerType === "percentage" || candidate.answerType === "rounded-decimal") && hasRoundingTie(candidate)) continue;
    if (!tracker.seen.has(candidate.key)) {
      if (templateId === tracker.lastTemplateByLevel[level] && templates.length > 1) sameTemplateFallback ||= { candidate, ix };
      else { chosen = { candidate, ix }; break; }
    }
  }
  chosen ||= sameTemplateFallback;
  if (!chosen) {
    // All parameter combinations have been exhausted; reset only this level's keys.
    for (const template of templates) {
      const id = template(0).templateId;
      for (const key of [...tracker.seen]) if (key.startsWith(`${id}:`)) tracker.seen.delete(key);
    }
    tracker.lastTemplateByLevel[level] = undefined;
    return generateQuestion(level, tracker, selectedTopics);
  }
  tracker.seen.add(chosen.candidate.key);
  tracker.lastTemplateByLevel[level] = chosen.candidate.templateId;
  tracker.nextIndexByLevel[level] = (chosen.ix + 1) % total;
  return chosen.candidate;
}

function hasRoundingTie(question) {
  const values = typeof question.expectedValue === "string"
    ? question.expectedValue.split(",").map((part) => Number(part.trim()))
    : [Number(question.expectedValue)];
  const scale = 10 ** question.decimals;
  return values.some((value) => {
    const fractional = Math.abs((value * scale) % 1);
    return Math.abs(fractional - 0.5) < 0.02;
  });
}

export function validateAnswer(question, rawInput) {
  const input = String(rawInput ?? "").trim();
  if (!input) return { valid: false, correct: false, empty: true };
  const type = question.answerType;
  if (type === "explanation") {
    const text = input.toLocaleLowerCase();
    const has = (...terms) => terms.some((term) => text.includes(term));
    let correct;
    if (question.templateId === "ks3-law-explanation") {
      correct = has("short run", "short-run", "قصير", "قصيرة", "سلسلة قصيرة", "فترة قصيرة", "جولة قصيرة", "جولات قصيرة", "تجربة قصيرة", "عشوائ", "عشوائي", "عشوائية", "صدفة", "بالصدفة", "الحظ", "حظ", "تقلب", "تقلبات", "تباين", "اختلاف", "تفاوت", "تبدل", "قليل", "قليلة", "محدود", "jangka pendek", "seri pendek", "putaran pendek", "kebetulan", "peluang", "keberuntungan", "untung", "variasi", "variasi acak", "fluktuasi", "acak", "deviasi", "penyimpangan", "sedikit", "jumlah kecil", "sampel kecil", "percobaan sedikit", "beberapa kali", "chance", "variation", "luck", "krótka seria", "krotka seria", "krótkiej serii", "krotkiej serii", "krótki bieg", "krotki bieg", "krótki okres", "krotki okres", "krótkotrwa", "krotkotrwa", "przypad", "losow", "szans", "szczęś", "szczes", "fart", "wahani", "fluktuac", "zmiennoś", "zmiennos", "odchyleni", "wariac", "печ", "коротк", "краткосроч", "небольш", "случайн", "случай", "шанс", "везен", "везёт", "везет", "удач", "вариац", "колебан", "разброс", "отклонен", "флуктуац", "нестабильн", "कम", "छोट", "अल्प", "थोड़", "संयोग", "भाग्य", "किस्मत", "शन्स", "मौका", "मौके", "उतार", "चढ़ाव", "भिन्नता", "उच्चावचन", "विचलन", "यादृच्छिक", "संयोगवश", "अवसर", "कम प्रयास", "कम बार", "serie corta", "corto plazo", "azar", "suerte", "variación", "variacion", "variar", "courte série", "courte serie", "court terme", "hasard", "varier", "kısa seri", "kısa vade", "şans", "sans", "rastgele", "değişken", "varyasyon", "βραχυ", "τύχη", "διακύμανση", "μεταβλητότητα", "breve periodo", "breve termine", "caso", "fortuna", "variazion", "variabil", "kurze serie", "kurzfristig", "zufall", "glück", "glueck", "schwankung", "variation", "streuung", "zufällig", "zufaellig", "curta serie", "curto prazo", "curta duração", "curta duracao", "azar", "sorte", "variação", "variacao", "acaso", "korte reeks", "korte termijn", "kans", "geluk", "toeval", "variatie", "schommeling", "短期", "短时间", "短時間", "短序列", "小样本", "小樣本", "随机", "隨機", "运气", "運氣", "偶然", "波动", "波動", "变化", "變化", "مختصر", "چھوٹ", "چھوٹا", "چھوٹی", "کم", "كم", "اتفاق", "اتفاقیہ", "بخت", "قسمت", "نصیب", "شانس", "موقع", "تغیر", "تبدیلی", "اتار چڑھاؤ", "بے ترتیب", "بےترتیب", "تصادف", "কম", "ছোট", "অল্প", "সংযোগ", "ভাগ্য", "কিসমত", "শনস", "মওকা", "সুযোগ", "ওঠানামা", "উঠানামা", "ভিন্নতা", "তারতম্য", "এলোমেলো", "আকস্মিক", "দৈব")
        && has("long run", "long-run", "على المدى الطويل", "المدى الطويل", "مدى طويل", "قلبات أكثر", "قلبات اكثر", "أكثر", "اكثر", "فترة طويلة", "سلسلة طويلة", "على المدى البعيد", "طويل الأمد", "طويل الامد", "مع زيادة", "كلما زاد", "كلما كثرت", "زيادة عدد", "المزيد من المحاولات", "مزيد من المحاولات", "محاولات أكثر", "محاولات اكثر", "تجارب أكثر", "تجارب اكثر", "رميات أكثر", "رميات اكثر", "مرات أكثر", "مرات اكثر", "عدد أكبر", "عدد اكبر", "تجارب كثيرة", "محاولات كثيرة", "كثير من المحاولات", "عدة محاولات", "عدة مرات", "مع تكرار", "تكرار", "آلاف", "الاف", "مئات", "بمرور الوقت", "مع الوقت", "تدريجيًا", "تدريجيا", "jangka panjang", "lebih banyak percobaan", "lebih banyak lemparan", "lebih banyak uji", "banyak percobaan", "banyak lemparan", "lebih banyak", "jumlah besar", "semakin banyak", "makin banyak", "seiring waktu", "lama-kelamaan", "lama kelamaan", "pada akhirnya", "ribuan", "berulang", "pengulangan", "lebih sering", "more trials", "many more", "more flips", "długa seria", "dluga seria", "długi bieg", "dlugi bieg", "długim okresie", "dlugim okresie", "długotermin", "dlugotermin", "więcej prób", "wiecej prob", "większa liczba prób", "wieksza liczba prob", "więcej rzutów", "wiecej rzutow", "wiele prób", "wiele prob", "wiele rzutów", "wiele rzutow", "dużo prób", "duzo prob", "dużo rzutów", "duzo rzutow", "wielokrot", "powtórzeń", "powtorzen", "kolejnych prób", "kolejnych prob", "dalszych prób", "dalszych prob", "z czasem", "na dłuższą metę", "na dluzsza mete", "w dłuższej perspektywie", "w dluzszej perspektywie", "masowych prób", "masowych prob", "длинн", "долгосроч", "длительн", "больше испытан", "больше попыт", "больше брос", "больше повтор", "больше наблюден", "много испытан", "много попыт", "много брос", "много повтор", "многократ", "множеств", "при увеличении", "большом числе", "большем числе", "много раз", "многие раз", "дальнейш", "со временем", "в перспективе", "большой выборк", "अधिक", "ज्यादा", "ज़्यादा", "बहुत", "कई", "लंबे", "लम्बे", "दीर्घ", "अनेक", "बार-बार", "बार बार", "दोहराव", "प्रयासों", "पर्याप्त", "बड़ी संख्या", "बड़े", "समय के साथ", "वृद्धि", "अधिक प्रयोग", "अधिक बार", "बहुत सारे", "कई बार", "लंबी अवधि", "दीर्घकाल", "largo plazo", "más ensayos", "mas ensayos", "más lanzamientos", "mas lanzamientos", "long terme", "plus d'essais", "plus d’essais", "plus de lancers", "beaucoup plus", "uzun vade", "uzun seri", "daha fazla deneme", "daha çok deneme", "çok daha fazla", "daha fazla atış", "μακροπρόθεσμα", "περισσότερες δοκιμές", "περισσότερες ρίψεις", "πολλές περισσότερες", "lungo periodo", "lungo termine", "più prove", "più lanci", "molte più", "molti più", "langfristig", "lange serie", "langen serie", "mehr versuche", "mehrere versuche", "viele versuche", "mehr würfe", "mehr wuerfe", "viele würfe", "viele wuerfe", "mehr wiederholungen", "longo prazo", "longa serie", "mais ensaios", "mais tentativas", "mais lançamentos", "mais lancamentos", "muitos lançamentos", "muitas repetições", "muitas repeticoes", "lange termijn", "lange reeks", "meer proeven", "meer pogingen", "meer worpen", "meer herhalingen", "veel meer", "长期", "長期", "更多次", "更多试验", "更多試驗", "更多尝试", "更多嘗試", "更多投掷", "更多投擲", "很多次", "大量试验", "大量試驗", "طویل", "لمبا", "لمبی", "زیادہ", "بہت", "کئی", "بار بار", "دہرانے", "مزید", "آزمائشیں", "کوششیں", "ٹاس", "پھینک", "وقت کے ساتھ", "آخرکار", "بڑی تعداد", "زیادہ آزمائش", "زیادہ بار", "بہت زیادہ", "দীর্ঘ", "লম্বা", "বেশি", "অনেক", "বারবার", "পুনরাবৃত্তি", "আরও", "পরীক্ষা", "চেষ্টা", "টানা", "সময়ের সাথে", "বড় সংখ্যা", "ঢের", "কতবার")
        && has("closer", "converge", "تقترب", "يقترب", "تقارب", "يتقارب", "تقاربت", "أقرب", "اقرب", "الاقتراب", "تميل", "يميل", "تستقر", "استقرار", "تتجه", "يتجه", "نحو", "قريب", "قريبة", "تقريب", "mendekati", "mendekat", "semakin dekat", "dekat", "konvergen", "konvergensi", "menuju", "cenderung", "mengarah", "stabil", "stabilisasi", "convergence", "zbliż", "zbliz", "bliżej", "blizej", "zbliża", "zbliza", "zbliżać", "zblizac", "zbliżen", "zblizen", "zbież", "zbiez", "zbiega", "zbieg", "dąży", "dazy", "dąż", "daz", "konwerg", "przybliż", "przybliz", "aproksym", "coraz bliżej", "coraz blizej", "w stronę", "w strone", "ku wartości", "ku wartosci", "stabiliz", "wyrówn", "wyrown", "ближ", "приближ", "стремит", "сходи", "сходств", "сближ", "конверг", "тяготе", "приближается", "становится ближе", "к теоретич", "करीब", "निकट", "पास", "पास आ", "करीब आ", "निकट आ", "अभिसरण", "अभिसरित", "कन्वर्ज", "प्रवृत्त", "झुकाव", "स्थिर", "नियत", "समीप", "नज़दीक", "नजदीक", "बढ़त", "बढ़ता", "cerca", "acerca", "acercar", "aproxima", "convergencia", "proche", "rapproche", "rapprochent", "yaklaş", "yakıns", "κοντ", "πλησιάζ", "συγκλίν", "avvicin", "converg", "näher", "naeher", "annähern", "annaehern", "konvergie", "zusammenlaufen", "mais perto", "se aproxima", "convergência", "convergencia", "dichterbij", "nadert", "convergeert", "convergentie", "naderen", "接近", "靠近", "趋于", "趨於", "收敛", "收斂", "逼近", "قریب", "نزدیک", "قریب تر", "نزدیک تر", "میل", "رجحان", "ملیں", "ملتا", "میلان", "استحکام", "مستحکم", "قائم", "جمع ہونا", "یکجا", "سٹے", "کنورج", "কাছ", "কাছাকাছি", "নিকট", "নিকটবর্তী", "মিলে", "মিলবে", "মিলা", "ঝোঁকে", "প্রবণতা", "স্থির", "অভিসৃতি", "অভিসৃত", "ঘনায়", "একত্র")
        && has("theoretical probability", "الاحتمال النظري", "الاحتمال النظرى", "احتمال نظري", "الاحتمال المتوقع", "القيمة النظرية", "النظرية", "النظري", "المتوقع", "المتوقعة", "التوقع", "probabilitas teoretis", "probabilitas teoritis", "peluang teoretis", "peluang teoritis", "teoretis", "teoritis", "nilai harapan", "diharapkan", "harapan", "teoretyczn", "prawdopodobieństwo teoretyczne", "prawdopodobienstwo teoretyczne", "wartość teoretyczna", "wartosc teoretyczna", "oczekiwan", "teorii", "теоретическ", "теори", "ожидаем", "सैद्धांतिक", "सिद्धांतिक", "सिद्धांत", "सैद्धान्तिक", "अपेक्षित", "सैद्धांतिक संभाव्यता", "सिद्धांतिक प्रायिकता", "probabilidad teórica", "probabilidad teorica", "probabilité théorique", "probabilite theorique", "teorik olasılık", "teorik olasilik", "θεωρητική πιθανότητα", "θεωρητικη πιθανοτητα", "probabilità teorica", "probabilita teorica", "theoretische wahrscheinlichkeit", "theoretischen wahrscheinlichkeit", "probabilidade teórica", "probabilidade teorica", "theoretische kans", "theoretische waarschijnlijkheid", "理论概率", "理論概率", "理论机率", "理論機率", "نظری", "نظریہ", "امکانیہ", "نظری امکانیہ", "احتمال", "امکان", "متوقع", "توقع", "نظریاتی", "তত্ত্বীয়", "তাত্ত্বিক", "তত্ত্ব", "সম্ভাবনা", "প্রত্যাশিত", "প্রত্যাশা", "তত্ত্বীয় সম্ভাবনা");
    } else if (question.templateId === "higher-reliability") {
      const [, n2] = question.key.split(":")[1].split(",");
      correct = text.includes(n2) && has("larger sample", "more trials", "عينة أكبر", "عينة اكبر", "عينة كبيرة", "حجم أكبر", "حجم اكبر", "عدد أكبر", "عدد اكبر", "محاولات أكثر", "محاولات اكثر", "تجارب أكثر", "تجارب اكثر", "مرات أكثر", "مرات اكثر", "أكثر موثوقية", "اكثر موثوقية", "أكثر دقة", "اكثر دقة", "موثوق", "موثوقة", "دقة", "أقل تباينًا", "أقل تباينا", "تباين أقل", "تباين اقل", "تقلب أقل", "تقلب اقل", "أقل تقلبًا", "أقل تقلبا", "أقل", "أفضل", "أدق", "ادق", "ثقة", "أكثر ثباتًا", "اكثر ثباتا", "sampel lebih besar", "sampel yang lebih besar", "sampel besar", "lebih banyak percobaan", "lebih banyak uji", "lebih banyak lemparan", "lebih banyak data", "variasi lebih kecil", "variasi lebih sedikit", "kurang variasi", "lebih sedikit variasi", "lebih stabil", "lebih dapat diandalkan", "lebih andal", "lebih akurat", "lebih dapat dipercaya", "lebih reliabel", "fluktuasi lebih kecil", "less variation", "less random", "more reliable", "większa próba", "wieksza proba", "większej próby", "wiekszej proby", "większą próbę", "wieksza probe", "większa liczba", "wieksza liczba", "więcej prób", "wiecej prob", "więcej próbek", "wiecej probek", "więcej obserwacji", "wiecej obserwacji", "mniej zmienności", "mniej zmiennosci", "mniejsze wahania", "mniejsze odchylenia", "mniej losowych", "mniej losowej", "bardziej wiarygod", "bardziej niezawod", "wiarygodniejsz", "niezawodniejsz", "pewniejsz", "mniejszy błąd", "mniejszy blad", "mniejsza wariancja", "mniejszą wariancję", "mniejsza zmiennosc", "mniejsza zmienność", "dokładniejsz", "dokladniejsz", "lepsza ocena", "większa pewność", "wieksza pewnosc", "больш", "больше", "большая выборка", "большей выборки", "большую выборку", "большой выборки", "большем", "более надёж", "более надеж", "надёжн", "надежн", "менее случайн", "меньше случай", "меньше изменч", "меньше разброс", "меньше вариац", "меньше колебан", "больше испытан", "больше попыт", "больше наблюден", "много испытан", "много попыт", "большое число", "выше точность", "точнее", "достоверн", "बड़ा नमूना", "बड़ा सैंपल", "बड़े नमूने", "बड़ी संख्या", "बड़ी संख्या में", "अधिक प्रयास", "अधिक बार", "अधिक प्रयोग", "ज्यादा प्रयास", "ज़्यादा प्रयास", "बहुत प्रयास", "कम भिन्नता", "कम विचलन", "कम उतार-चढ़ाव", "कम उतार चढ़ाव", "कम यादृच्छिकता", "कम संयोग", "अधिक विश्वसनीय", "अधिक भरोसेमंद", "भरोसेमंद", "विश्वसनीय", "विश्वसनीयता", "भरोसा", "सटीक", "अधिक सटीक", "बड़ी संख्या में प्रयास", "बड़ा सैम्पल", "बड़े सैम्पल", "अधिक नमूना", "अधिक सैंपल", "muestra mayor", "muestra más grande", "muestra mas grande", "más ensayos", "mas ensayos", "menos variación", "menos variacion", "más fiable", "mas fiable", "échantillon plus grand", "echantillon plus grand", "plus d'essais", "plus d’essais", "moins de variation", "moins aléatoire", "moins aleatoire", "plus fiable", "büyük örneklem", "daha fazla deneme", "daha az değişkenlik", "daha az varyasyon", "daha güvenilir", "güvenilir", "μεγαλύτερο δείγμα", "μεγαλυτερο δειγμα", "λιγότερη διακύμανση", "πιο αξιόπιστ", "campione più grande", "campione piu grande", "meno variazione", "meno variabilità", "più affidabile", "piu affidabile", "größere stichprobe", "groessere stichprobe", "größeren stichprobe", "groesseren stichprobe", "mehr versuche", "mehrere versuche", "weniger variation", "weniger schwankung", "weniger zufall", "zuverlässiger", "zuverlaessiger", "verlässlicher", "verlaesslicher", "amostra maior", "maior amostra", "mais ensaios", "mais tentativas", "menos variação", "menos variacao", "menos aleatória", "menos aleatoria", "mais confiável", "mais confiavel", "mais fiável", "mais fiavel", "grotere steekproef", "groter monster", "meer proeven", "meer pogingen", "minder variatie", "minder willekeurig", "betrouwbaarder", "更大样本", "更大樣本", "更大样本量", "更多试验", "更多試驗", "更多次试验", "更少变异", "更少變異", "波动更小", "波動更小", "更可靠", "更可信", "بڑا نمونہ", "بڑے نمونے", "بڑی تعداد", "بڑی تعداد میں", "زیادہ آزمائشیں", "زیادہ بار", "مزید آزمائشیں", "کم تغیر", "کم فرق", "کم اتار چڑھاؤ", "کم بے ترتیبی", "کم بےترتیبی", "زیادہ قابل اعتماد", "قابل اعتماد", "بھروسے مند", "بھروسہ مند", "زیادہ بھروسہ", "درست تر", "زیادہ درست", "بہتر اندازہ", "معتبر", "বড় নমুনা", "বড় নমুনার", "বেশি নমুনা", "বড় সংখ্যা", "বেশি পরীক্ষা", "বেশি বার", "বেশি চেষ্টা", "কম ভিন্নতা", "কম এলোমেলো", "কম ওঠানামা", "কম তারতম্য", "বেশি নির্ভরযোগ্য", "নির্ভরযোগ্য", "বিশ্বাসযোগ্য", "আরও নির্ভরযোগ্য", "সঠিকতর");
    } else if (question.templateId === "alevel-binomial-regime") {
      const expected = String(question.expectedValue).toLocaleLowerCase();
      const terms = expected === "yes" ? ["yes", "sí", "si", "oui", "evet", "ναι", "sì", "ja", "sim", "是", "是的", "tak", "да", "हाँ", "हां", "ہاں", "جی ہاں", "جی", "হ্যাঁ", "হয়", "অয়", "نعم", "أجل", "اجل", "ya", "iya", "tá", "tá siad", "oes", "ydy", "ඔව්"] : expected === "no" ? ["no", "non", "hayır", "hayir", "όχι", "οχι", "nein", "não", "nao", "nee", "否", "不是", "nie", "нет", "نہیں", "না", "নয়", "لا", "كلا", "tidak", "bukan", "níl", "nil", "nac oes", "nac ydy", "na", "නැත"] : [expected];
      correct = terms.some((term) => new RegExp(`^\\s*${term}(?![\\p{L}\\p{N}])`, "u").test(text));
    } else correct = text === String(question.expectedValue).toLocaleLowerCase();
    return { valid: true, correct, empty: false };
  }
  if (type === "fraction") {
    const m = input.match(/^\s*([+-]?\d+)\s*\/\s*(\d+)\s*$/);
    if (!m) return { valid: false, correct: false, empty: false };
    const userDen = BigInt(m[2]);
    if (userDen <= 0n) return { valid: false, correct: false, empty: false };
    const userNum = BigInt(m[1]);
    const [num, den] = question.fraction;
    return { valid: true, correct: userNum * BigInt(den) === userDen * BigInt(num), empty: false };
  }
  let cleaned = input;
  if (type === "percentage") cleaned = cleaned.replace(/\s*%\s*$/, "");
  if (type === "whole-number") cleaned = cleaned.replace(/(?<=\d),(?=\d{3}(?:\D|$))/g, "");
  if (type === "rounded-decimal" && typeof question.expectedValue === "string" && question.expectedValue.includes(",")) {
    const actualParts = cleaned.split(",").map((part) => part.trim());
    const expectedParts = question.expectedValue.split(",").map((part) => Number(part.trim()));
    if (actualParts.length !== expectedParts.length || actualParts.some((part) => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(part))) {
      return { valid: false, correct: false, empty: false };
    }
    const actual = actualParts.map(Number);
    if (actual.some((value) => !Number.isFinite(value))) return { valid: false, correct: false, empty: false };
    const tol = 0.5 * 10 ** -question.decimals + 1e-12;
    return { valid: true, correct: actual.every((value, index) => Math.abs(value - expectedParts[index]) <= tol), empty: false };
  }
  if (type === "whole-number" && !/^[+-]?\d+$/.test(cleaned)) return { valid: false, correct: false, empty: false };
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(cleaned)) return { valid: false, correct: false, empty: false };
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return { valid: false, correct: false, empty: false };
  const tol = type === "whole-number" ? 1e-9 : (question.decimals == null ? 1e-12 : 0.5 * 10 ** -question.decimals + 1e-12);
  return { valid: true, correct: Math.abs(parsed - Number(question.expectedValue)) <= tol, empty: false };
}
