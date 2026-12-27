import type { MoodKind } from "./finance.ts";

export type EquitiesSentiment = {
    score: number;
    yesterday: number;
    lastWeek: number;
    vix: number;
};

export type CombinedSentiment = {
    score: number;
    partial: boolean;
};

function clamp(v: number, lo: number, hi: number): number {
    return Math.max(lo, Math.min(hi, v));
}

function smaEndingAt(series: readonly number[], endIdx: number, window: number): number {
    let sum = 0;
    const start = endIdx - window + 1;
    for (let i = start; i <= endIdx; i++) sum += series[i];
    return sum / window;
}

export function vixRegime(vix: number): number {
    if (vix <= 12) return 90;
    if (vix >= 35) return 10;
    if (vix <= 20) return 90 - ((vix - 12) / 8) * 40;
    return 50 - ((vix - 20) / 15) * 40;
}

function equitiesScoreAt(spy: readonly number[], spyIdx: number, vix: readonly number[], vixIdx: number): number {
    const spyClose = spy[spyIdx];
    const spySma125 = smaEndingAt(spy, spyIdx, 125);
    const momentum = clamp(50 + 500 * (spyClose / spySma125 - 1), 0, 100);

    const vixClose = vix[vixIdx];
    const vixSma50 = smaEndingAt(vix, vixIdx, 50);
    const regime = vixRegime(vixClose);
    const trend = clamp(50 - 250 * (vixClose / vixSma50 - 1), 0, 100);

    return Math.round(0.5 * momentum + 0.25 * regime + 0.25 * trend);
}

export function computeEquitiesSentiment(spy: readonly number[], vix: readonly number[]): EquitiesSentiment | null {
    if (spy.length < 130 || vix.length < 55) return null;
    const st = spy.length - 1;
    const vt = vix.length - 1;
    return {
        score: equitiesScoreAt(spy, st, vix, vt),
        yesterday: equitiesScoreAt(spy, st - 1, vix, vt - 1),
        lastWeek: equitiesScoreAt(spy, st - 5, vix, vt - 5),
        vix: Math.round(vix[vt] * 10) / 10,
    };
}

export function combineSentiment(equities: number | null, crypto: number | null): CombinedSentiment | null {
    if (equities === null && crypto === null) return null;
    if (equities !== null && crypto !== null) {
        return { score: Math.round((equities + crypto) / 2), partial: false };
    }
    return { score: Math.round((equities ?? crypto) as number), partial: true };
}

const BULLISH_TERMS: readonly [RegExp, number][] = [
    [/\b(surge[sd]?|soar[sd]?|rally|rallies|rallied|jump[sd]?|breakout|boom)\b/i, 2.0],
    [/\b(beat[s]?|exceed[sd]?|outperform[sd]?|upgrade[sd]?|record high|all-time high)\b/i, 1.8],
    [/\b(gain[sd]?|rise[sd]?|rising|climb[sd]?|lift[sd]?|boost[sd]?|inflow[s]?|bullish|optimis[mt])\b/i, 1.5],
    [/\b(rebound[sd]?|recover[sy]?|recovers|demand returns|stronger|growth|expands?)\b/i, 1.2],
];

const BEARISH_TERMS: readonly [RegExp, number][] = [
    [/\b(crash(es|ed)?|plunge[sd]?|tumble[sd]?|slump[sd]?|rout|collapse[sd]?|selloff|sell-off)\b/i, -2.0],
    [/\b(miss(es|ed)?|downgrade[sd]?|warning|lawsuit|probe|ban(ned)?|hack(ed)?|default)\b/i, -1.8],
    [/\b(drop[sd]?|fall[s]?|fell|falling|slide[sd]?|decline[sd]?|outflow[s]?|bearish|loss(es)?)\b/i, -1.5],
    [/\b(fear[s]?|concern[s]?|risk[s]?|weak(er|ness)?|slowdown|pressure|layoff[s]?|recession)\b/i, -1.2],
];

const NEGATORS = /\b(not|fails? to|without|unlikely|never|fears? ease|ease[sd]? fears?)\b/i;

const termScore = (title: string, terms: readonly [RegExp, number][]): number =>
    terms.reduce((sum, [re, weight]) => (re.test(title) ? sum + weight : sum), 0);

function percentScore(title: string): number {
    const match = /([+-])\s*(\d+(?:\.\d+)?)\s*%/.exec(title);
    if (!match) return 0;
    const magnitude = Math.min(2.0, Number(match[2]) * 0.25);
    return match[1] === "+" ? magnitude : -magnitude;
}

function negated(title: string, score: number): number {
    if (!NEGATORS.test(title)) return score;
    return /\bfears?\s+ease|ease[sd]?\s+fears?\b/i.test(title) ? Math.abs(score) : score * -0.75;
}

export function classifyHeadlineMood(title: string): MoodKind {
    const raw = termScore(title, BULLISH_TERMS) + termScore(title, BEARISH_TERMS) + percentScore(title);
    const score = negated(title, raw);
    if (score >= 1.5) return "up";
    if (score <= -1.5) return "down";
    return "flat";
}
