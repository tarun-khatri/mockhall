/**
 * quant.quantity-comparison — Mains "Quantity I / Quantity II" comparison.
 *
 * Fixed options in the exam's order (QC_OPTIONS). The target relation is chosen uniformly FIRST, then the two
 * quantities are built backward to produce exactly that relation:
 *  - arithmetic: two different word problems (ages, trains, work, mixtures, percentages, mensuration, P&L, SI/CI,
 *    partnership). ≥ / ≤ come from a two-valued word problem (sum and product of two ages, area and perimeter of a
 *    plot) against a single value equal to one of its values.
 *  - quadratic-roots: Quantity I from one equation, Quantity II from another equation or a number.
 *  - mixed: a word problem against the roots of a quadratic.
 */
import { defineGenerator, type SubtypeDef } from '../types';
import type { Difficulty } from '../../types';
import { makeQuestion, single } from '../shared/question';
import { fixedChoices } from '../shared/options';
import { targetSeconds } from '../../targets';
import type { Rng } from '../../../lib/rng';
import { gcd, indian, inr, plain } from '../../../lib/format';

export const QC_OPTIONS = [
  'Quantity I > Quantity II',
  'Quantity I < Quantity II',
  'Quantity I ≥ Quantity II',
  'Quantity I ≤ Quantity II',
  'Quantity I = Quantity II or relation cannot be established',
] as const;

/* ------------------------------------------------------------------ specs ------------------------------------------------------------------ */

export type WordSpec =
  | { k: 'ages-ratio-diff'; a: string; b: string; p: number; q: number; d: number }
  | { k: 'ages-ratio-time'; a: string; b: string; n: number; p: number; q: number; t: number; r: number; s: number }
  | { k: 'ages-sum-product'; a: string; b: string; S: number; P: number }
  | { k: 'train-pole'; L: number; t: number }
  | { k: 'train-man'; L: number; t: number; w: number }
  | { k: 'work-pair'; a: string; b: string; x: number; T: number }
  | { k: 'work-eff'; a: string; b: string; e: number; T: number }
  | { k: 'mix-part'; m: number; p: number; q: number }
  | { k: 'mix-add'; p: number; q: number; kk: number; r: number; s: number }
  | { k: 'pct-of'; p: number; X: number }
  | { k: 'pct-succ'; p: number; q: number; D: number }
  | { k: 'rect-perim'; P: number; d: number }
  | { k: 'rect-square'; A: number; d: number }
  | { k: 'rect-sides'; A: number; P: number }
  | { k: 'pl-basic'; S: number; r: number }
  | { k: 'pl-mark'; m: number; d: number; X: number }
  | { k: 'si-basic'; r: number; t: number; X: number }
  | { k: 'ci-si'; r: number; n: 2 | 3; D: number }
  | { k: 'part-basic'; a: string; b: string; ia: number; ib: number; T: number }
  | { k: 'part-join'; a: string; b: string; ia: number; ib: number; m: number; T: number };

/** A quadratic a·v² + b·v + c = 0 (all integers). */
export interface QuadSpec {
  a: number;
  b: number;
  c: number;
  v: 'x' | 'y';
}

export type QSpec = { kind: 'word'; w: WordSpec } | { kind: 'quad'; eq: QuadSpec } | { kind: 'num'; p: number; q: number };

export interface QuantityComparisonFacts {
  q1: QSpec;
  q2: QSpec;
}

const META = { name: 'quant.quantity-comparison', version: 1, subject: 'quant', chapter: 'quantity-comparison' } as const;

const SUBTYPES: readonly SubtypeDef[] = [
  { id: 'arithmetic', label: 'Two word problems', weight: 3 },
  { id: 'quadratic-roots', label: 'Quadratic roots vs value', weight: 2 },
  { id: 'mixed', label: 'Word problem vs quadratic', weight: 2 },
];

const NAMES = [
  'Aarav', 'Kavya', 'Rohan', 'Meera', 'Arjun', 'Priya', 'Vikram', 'Ananya', 'Sandeep', 'Neha', 'Harpreet', 'Lakshmi',
  'Farhan', 'Divya', 'Suresh', 'Pooja', 'Manoj', 'Ishita', 'Kiran', 'Ritu', 'Abhishek', 'Sneha', 'Gopal', 'Tanvi',
  'Imran', 'Nandini', 'Rakesh', 'Shalini', 'Tenzin', 'Bhavna',
];

/* ---------------------------------------------------------------- rationals ---------------------------------------------------------------- */

interface Q {
  p: number;
  q: number;
}
const rq = (p: number, q = 1): Q => {
  const g = gcd(p, q) || 1;
  return q < 0 ? { p: -p / g, q: -q / g } : { p: p / g, q: q / g };
};
const cmpQ = (x: Q, y: Q) => Math.sign(x.p * y.q - y.p * x.q);
const qText = (x: Q) => (x.q === 1 ? plain(x.p) : `${x.p < 0 ? '-' : ''}\\frac{${Math.abs(x.p)}}{${x.q}}`);

/** Relation index (into QC_OPTIONS) between two value sets. */
export function relationOf(A: Q[], B: Q[]): number {
  let gt = true;
  let lt = true;
  let ge = true;
  let le = true;
  for (const a of A)
    for (const b of B) {
      const c = cmpQ(a, b);
      if (c <= 0) gt = false;
      if (c >= 0) lt = false;
      if (c < 0) ge = false;
      if (c > 0) le = false;
    }
  if (gt) return 0;
  if (lt) return 1;
  if (ge && !le) return 2;
  if (le && !ge) return 3;
  return 4;
}

/* ------------------------------------------------------------- word problems ------------------------------------------------------------- */

const isInt = (x: number) => Number.isInteger(x);

function names2(rng: Rng): [string, string] {
  const [a, b] = rng.sample(NAMES, 2);
  return [a, b];
}

/** Value(s) of a word problem, by the generator's formula. */
export function wordValues(w: WordSpec): Q[] {
  switch (w.k) {
    case 'ages-ratio-diff':
      return [rq(w.p * w.d, w.p - w.q)];
    case 'ages-ratio-time': {
      const k = rq((w.r - w.s) * (w.n + w.t), w.s * w.p - w.r * w.q);
      return [rq(w.n * k.q + w.p * k.p, k.q)];
    }
    case 'ages-sum-product':
    case 'rect-sides': {
      const S = w.k === 'ages-sum-product' ? w.S : w.P / 2;
      const P = w.k === 'ages-sum-product' ? w.P : w.A;
      const r = Math.sqrt(S * S - 4 * P);
      return [rq((S - r) / 2), rq((S + r) / 2)];
    }
    case 'train-pole':
      return [rq(18 * w.L, 5 * w.t)];
    case 'train-man':
      return [rq(18 * w.L + 5 * w.t * w.w, 5 * w.t)];
    case 'work-pair':
      return [rq(w.x * w.T, w.x - w.T)];
    case 'work-eff':
      return [rq(w.T * (200 + w.e), 100)];
    case 'mix-part':
      return [rq(w.m * w.p, w.p + w.q)];
    case 'mix-add':
      return [rq(w.kk * (w.p * w.s - w.q * w.r), w.r)];
    case 'pct-of':
      return [rq(100 * w.X, w.p)];
    case 'pct-succ':
      return [rq(10000 * w.D, (100 + w.p) * (100 - w.q) - 10000)];
    case 'rect-perim':
      return [rq(w.P + 2 * w.d, 4)];
    case 'rect-square':
      return [rq(Math.sqrt(w.d * w.d + 4 * w.A), 2)];
    case 'pl-basic':
      return [rq(100 * w.S, 100 + w.r)];
    case 'pl-mark':
      return [rq(10000 * w.X, (100 + w.m) * (100 - w.d) - 10000)];
    case 'si-basic':
      return [rq(100 * w.X, w.r * w.t)];
    case 'ci-si':
      return w.n === 2 ? [rq(10000 * w.D, w.r * w.r)] : [rq(1000000 * w.D, w.r * w.r * (300 + w.r))];
    case 'part-basic':
      return [rq(w.T * w.ia, w.ia + w.ib)];
    case 'part-join':
      return [rq(w.T * 12 * w.ia, 12 * w.ia + w.m * w.ib)];
  }
}

const SMALL_BASIC = ['ages-ratio-diff', 'train-pole', 'work-pair', 'mix-part', 'pct-of', 'rect-perim'] as const;
const SMALL_ADV = ['ages-ratio-time', 'train-man', 'work-eff', 'mix-add', 'pct-succ', 'rect-square'] as const;
const MONEY_BASIC = ['pl-basic', 'si-basic', 'part-basic'] as const;
const MONEY_ADV = ['pl-mark', 'ci-si', 'part-join'] as const;
type SingleKind = (typeof SMALL_BASIC)[number] | (typeof SMALL_ADV)[number] | (typeof MONEY_BASIC)[number] | (typeof MONEY_ADV)[number];

function advShare(d: Difficulty): number {
  return d === 'easy' ? 0 : d === 'medium' ? 0.35 : d === 'hard' ? 0.75 : 1;
}

function pickKinds(rng: Rng, d: Difficulty, money: boolean): SingleKind[] {
  const basic: readonly SingleKind[] = money ? MONEY_BASIC : SMALL_BASIC;
  const adv: readonly SingleKind[] = money ? MONEY_ADV : SMALL_ADV;
  const share = advShare(d);
  const first = rng.shuffle(rng.chance(share) ? adv : basic);
  const second = rng.shuffle(first[0] && adv.includes(first[0]) ? basic : adv);
  return [...first, ...second];
}

/** Build a single-valued word problem whose answer is exactly v (integer), or null if this kind can't. */
function buildSingle(rng: Rng, kind: SingleKind, v: number, d: Difficulty): WordSpec | null {
  for (let tries = 0; tries < 40; tries++) {
    const w = tryBuild(rng, kind, v, d);
    if (w) return w;
  }
  return null;
}

function tryBuild(rng: Rng, kind: SingleKind, v: number, d: Difficulty): WordSpec | null {
  switch (kind) {
    case 'ages-ratio-diff': {
      if (v < 12 || v > 90) return null;
      const p = rng.int(3, 9);
      const q = rng.int(1, p - 1);
      if (gcd(p, q) !== 1 || v % p) return null;
      const k = v / p;
      if (q * k < 4) return null;
      const [a, b] = names2(rng);
      return { k: 'ages-ratio-diff', a, b, p, q, d: (p - q) * k };
    }
    case 'ages-ratio-time': {
      if (v < 15 || v > 90) return null;
      const p = rng.int(1, 9);
      const q = rng.int(1, 9);
      if (p === q || gcd(p, q) !== 1) return null;
      const n = rng.int(2, 10);
      if ((v - n) % p || v - n <= 0) return null;
      const k = (v - n) / p;
      const B = q * k + n;
      if (B < 6 || B > 90 || B === v) return null;
      const t = rng.int(2, 12);
      const g = gcd(v + t, B + t);
      const r = (v + t) / g;
      const s = (B + t) / g;
      if (r > 20 || s > 20) return null;
      const [a, b] = names2(rng);
      return { k: 'ages-ratio-time', a, b, n, p, q, t, r, s };
    }
    case 'train-pole': {
      if (v < 36 || v > 144) return null;
      const t = rng.pick([6, 8, 9, 10, 12, 15, 16, 18, 20, 24, 27, 36]);
      const L = (5 * v * t) / 18;
      if (!isInt(L) || L < 80 || L > 600) return null;
      return { k: 'train-pole', L, t };
    }
    case 'train-man': {
      if (v < 30 || v > 144) return null;
      const w = rng.int(3, d === 'extreme' ? 18 : 12);
      const rel = v - w;
      if (rel < 20) return null;
      const t = rng.pick([9, 12, 18, 24, 27, 36]);
      const L = (5 * rel * t) / 18;
      if (!isInt(L) || L < 100 || L > 650) return null;
      return { k: 'train-man', L, t, w };
    }
    case 'work-pair': {
      if (v < 6 || v > 120) return null;
      const x = rng.int(4, 120);
      if (x === v) return null;
      const T = (x * v) / (x + v);
      if (!isInt(T) || T < 2) return null;
      const [a, b] = names2(rng);
      return { k: 'work-pair', a, b, x, T };
    }
    case 'work-eff': {
      if (v < 6 || v > 150) return null;
      const e = rng.pick([20, 25, 40, 50, 60, 75, 100, 150, 200]);
      const T = (100 * v) / (200 + e);
      if (!isInt(T) || T < 2) return null;
      const [a, b] = names2(rng);
      return { k: 'work-eff', a, b, e, T };
    }
    case 'mix-part': {
      if (v < 4 || v > 200) return null;
      const p = rng.int(1, 9);
      const q = rng.int(1, 9);
      if (gcd(p, q) !== 1) return null;
      const m = (v * (p + q)) / p;
      if (!isInt(m) || m > 400 || m < 10) return null;
      return { k: 'mix-part', m, p, q };
    }
    case 'mix-add': {
      if (v < 2 || v > 200) return null;
      const p = rng.int(1, 9);
      const q = rng.int(1, 9);
      const r = rng.int(1, 9);
      const s = rng.int(1, 9);
      if (gcd(p, q) !== 1 || gcd(r, s) !== 1 || p * s - q * r <= 0) return null;
      const kk = (v * r) / (p * s - q * r);
      if (!isInt(kk) || (p + q) * kk < 20 || (p + q) * kk > 400) return null;
      return { k: 'mix-add', p, q, kk, r, s };
    }
    case 'pct-of': {
      const p = rng.pick([4, 5, 6, 8, 12, 15, 16, 20, 24, 25, 30, 35, 40, 45, 48, 60, 75, 120, 125, 150]);
      const X = (p * v) / 100;
      if (!isInt(X) || X < 2) return null;
      return { k: 'pct-of', p, X };
    }
    case 'pct-succ': {
      const p = rng.pick([10, 20, 25, 30, 40, 50, 60]);
      const q = rng.pick([10, 20, 25, 30, 40, 50]);
      const f = (100 + p) * (100 - q) - 10000;
      const D = (v * f) / 10000;
      if (!isInt(D) || D === 0) return null;
      return { k: 'pct-succ', p, q, D };
    }
    case 'rect-perim': {
      if (v < 8 || v > 150) return null;
      const dd = rng.int(2, Math.max(2, Math.floor(v / 2)));
      const B = v - dd;
      if (B < 3) return null;
      return { k: 'rect-perim', P: 2 * (v + B), d: dd };
    }
    case 'rect-square': {
      if (v < 8 || v > 150) return null;
      const dd = 2 * rng.int(1, Math.max(1, Math.floor(v / 3)));
      const L = v + dd / 2;
      const B = v - dd / 2;
      if (B < 3) return null;
      return { k: 'rect-square', A: L * B, d: dd };
    }
    case 'pl-basic': {
      const r = rng.pick([5, 8, 10, 12, 15, 16, 20, 25, 30, 40]);
      const S = (v * (100 + r)) / 100;
      if (!isInt(S)) return null;
      return { k: 'pl-basic', S, r };
    }
    case 'pl-mark': {
      const m = rng.pick([20, 25, 30, 40, 50, 60]);
      const dd = rng.pick([5, 10, 12, 15, 20, 25]);
      const f = (100 + m) * (100 - dd) - 10000;
      if (f <= 0) return null;
      const X = (v * f) / 10000;
      if (!isInt(X)) return null;
      return { k: 'pl-mark', m, d: dd, X };
    }
    case 'si-basic': {
      const r = rng.int(4, 15);
      const t = rng.int(2, 6);
      const X = (v * r * t) / 100;
      if (!isInt(X)) return null;
      return { k: 'si-basic', r, t, X };
    }
    case 'ci-si': {
      const three = (d === 'extreme' || d === 'hard') && rng.chance(0.4);
      if (three) {
        const r = rng.pick([5, 10, 20]);
        const D = (v * r * r * (300 + r)) / 1000000;
        if (!isInt(D)) return null;
        return { k: 'ci-si', r, n: 3, D };
      }
      const r = rng.pick([4, 5, 6, 8, 10, 12, 15, 20]);
      const D = (v * r * r) / 10000;
      if (!isInt(D) || D < 1) return null;
      return { k: 'ci-si', r, n: 2, D };
    }
    case 'part-basic':
    case 'part-join': {
      const ia = rng.int(4, 60) * 1000;
      const ib = rng.int(4, 60) * 1000;
      if (ia === ib) return null;
      const m = kind === 'part-join' ? rng.int(3, 9) : 12;
      const A = 12 * ia;
      const Bm = m * ib;
      const g = gcd(A, Bm);
      const uA = A / g;
      const uB = Bm / g;
      if (uA + uB > 40 || v % uA) return null;
      const T = (v / uA) * (uA + uB);
      const [a, b] = names2(rng);
      return kind === 'part-join' ? { k: 'part-join', a, b, ia, ib, m, T } : { k: 'part-basic', a, b, ia, ib, T };
    }
  }
}

/** Quantity description shown to the candidate. */
function wordText(w: WordSpec): string {
  switch (w.k) {
    case 'ages-ratio-diff':
      return `The ratio of the present ages of ${w.a} and ${w.b} is ${w.p} : ${w.q}, and ${w.a} is ${w.d} years older than ${w.b}. Present age of ${w.a} (in years).`;
    case 'ages-ratio-time':
      return `${w.n} years ago, the ratio of the ages of ${w.a} and ${w.b} was ${w.p} : ${w.q}. ${w.t} years hence, the ratio of their ages will be ${w.r} : ${w.s}. Present age of ${w.a} (in years).`;
    case 'ages-sum-product':
      return `The sum of the present ages of ${w.a} and ${w.b} is ${w.S} years and the product of their present ages is ${w.P}. Present age of ${w.a} (in years).`;
    case 'train-pole':
      return `A train ${w.L} m long crosses a pole in ${w.t} seconds. Speed of the train (in km/h).`;
    case 'train-man':
      return `A train ${w.L} m long overtakes a man walking at ${w.w} km/h in the same direction in ${w.t} seconds. Speed of the train (in km/h).`;
    case 'work-pair':
      return `${w.a} and ${w.b} together finish a piece of work in ${w.T} days, and ${w.a} alone can finish it in ${w.x} days. Number of days ${w.b} alone needs to finish it.`;
    case 'work-eff':
      return `${w.a} is ${w.e}% more efficient than ${w.b}. Working together, they finish a piece of work in ${w.T} days. Number of days ${w.b} alone needs to finish it.`;
    case 'mix-part':
      return `A can holds ${w.m} litres of a mixture of milk and water in the ratio ${w.p} : ${w.q}. Quantity of milk in the can (in litres).`;
    case 'mix-add':
      return `A vessel holds ${(w.p + w.q) * w.kk} litres of a mixture of milk and water in the ratio ${w.p} : ${w.q}. Water (in litres) that must be added to make the ratio ${w.r} : ${w.s}.`;
    case 'pct-of':
      return `${w.p}% of a number is ${w.X}. The number.`;
    case 'pct-succ':
      return `A number is first increased by ${w.p}% and the result is then decreased by ${w.q}%. The final value is ${Math.abs(w.D)} ${w.D > 0 ? 'more' : 'less'} than the original number. The original number.`;
    case 'rect-perim':
      return `The perimeter of a rectangle is ${w.P} m and its length is ${w.d} m more than its breadth. Length of the rectangle (in m).`;
    case 'rect-square':
      return `A rectangle of area ${indian(w.A)} sq m has its length ${w.d} m more than its breadth. Side (in m) of a square whose perimeter equals the perimeter of the rectangle.`;
    case 'rect-sides':
      return `A rectangular plot has an area of ${indian(w.A)} sq m and a perimeter of ${w.P} m. Length of one side of the plot (in m).`;
    case 'pl-basic':
      return `An article is sold for ${inr(w.S)} at a profit of ${w.r}%. Cost price of the article (in ₹).`;
    case 'pl-mark':
      return `A shopkeeper marks an article ${w.m}% above its cost price and allows a discount of ${w.d}%, earning a profit of ${inr(w.X)}. Cost price of the article (in ₹).`;
    case 'si-basic':
      return `The simple interest on a sum for ${w.t} years at ${w.r}% per annum is ${inr(w.X)}. The sum (in ₹).`;
    case 'ci-si':
      return `The difference between the compound interest (compounded annually) and the simple interest on a sum for ${w.n} years at ${w.r}% per annum is ${inr(w.D)}. The sum (in ₹).`;
    case 'part-basic':
      return `${w.a} and ${w.b} start a business with ${inr(w.ia)} and ${inr(w.ib)} respectively. Out of a profit of ${inr(w.T)}, ${w.a}'s share (in ₹).`;
    case 'part-join':
      return `${w.a} starts a business with ${inr(w.ia)}. After ${12 - w.m} months, ${w.b} joins with ${inr(w.ib)}. Out of the profit of ${inr(w.T)} at the end of the year, ${w.a}'s share (in ₹).`;
  }
}

function fmtVal(w: WordSpec, x: Q): string {
  const money = ['pl-basic', 'pl-mark', 'si-basic', 'ci-si', 'part-basic', 'part-join'].includes(w.k);
  return money ? inr(x.p / x.q) : plain(x.p / x.q);
}

function wordSteps(w: WordSpec): string[] {
  const v = wordValues(w);
  const out = (x: Q) => fmtVal(w, x);
  switch (w.k) {
    case 'ages-ratio-diff':
      return [`Ages are ${w.p}k and ${w.q}k; difference ${w.p - w.q}k = ${w.d}, so k = ${plain(w.d / (w.p - w.q))}`, `${w.a} = ${w.p} × ${plain(w.d / (w.p - w.q))} = ${out(v[0])} years`];
    case 'ages-ratio-time': {
      const k = (v[0].p / v[0].q - w.n) / w.p;
      return [
        `${w.n} years ago: ages ${w.p}k and ${w.q}k`,
        `${w.t} years hence: (${w.p}k + ${w.n + w.t}) : (${w.q}k + ${w.n + w.t}) = ${w.r} : ${w.s}`,
        `${w.s}(${w.p}k + ${w.n + w.t}) = ${w.r}(${w.q}k + ${w.n + w.t}), so k = ${plain(k)}`,
        `Present age of ${w.a} = ${w.p} × ${plain(k)} + ${w.n} = ${out(v[0])} years`,
      ];
    }
    case 'ages-sum-product':
      return [`The ages are the roots of $t^2 - ${w.S}t + ${w.P} = 0$`, `Roots: ${out(v[0])} and ${out(v[1])}; ${w.a} may be either, so Quantity = ${out(v[0])} or ${out(v[1])}`];
    case 'rect-sides':
      return [`l + b = ${w.P / 2} and l × b = ${w.A}`, `Sides are the roots of $t^2 - ${w.P / 2}t + ${w.A} = 0$: ${out(v[0])} m and ${out(v[1])} m`, `"One side" may be either, so Quantity = ${out(v[0])} or ${out(v[1])}`];
    case 'train-pole':
      return [`Speed = ${w.L} ÷ ${w.t} m/s`, `= ${w.L} ÷ ${w.t} × 18/5 = ${out(v[0])} km/h`];
    case 'train-man':
      return [`Relative speed = ${w.L} ÷ ${w.t} m/s = ${plain((18 * w.L) / (5 * w.t))} km/h`, `Train speed = ${plain((18 * w.L) / (5 * w.t))} + ${w.w} = ${out(v[0])} km/h`];
    case 'work-pair':
      return [`${w.b}'s one-day work = 1/${w.T} − 1/${w.x}`, `= ${plain(w.x - w.T)}/${w.x * w.T}, so ${w.b} alone takes ${out(v[0])} days`];
    case 'work-eff':
      return [`Efficiency ${w.a} : ${w.b} = ${100 + w.e} : 100`, `Total work = (${100 + w.e} + 100) × ${w.T} = ${(200 + w.e) * w.T} units`, `${w.b} alone: ${(200 + w.e) * w.T} ÷ 100 = ${out(v[0])} days`];
    case 'mix-part':
      return [`Milk = ${w.p}/${w.p + w.q} of ${w.m}`, `= ${out(v[0])} litres`];
    case 'mix-add': {
      const milk = w.p * w.kk;
      return [`Milk = ${milk} litres, water = ${w.q * w.kk} litres`, `Milk stays ${milk}; new water = ${milk} × ${w.s}/${w.r} = ${plain((milk * w.s) / w.r)} litres`, `Water to add = ${plain((milk * w.s) / w.r)} − ${w.q * w.kk} = ${out(v[0])} litres`];
    }
    case 'pct-of':
      return [`Number = ${w.X} × 100 / ${w.p}`, `= ${out(v[0])}`];
    case 'pct-succ': {
      const f = (100 + w.p) * (100 - w.q) - 10000;
      return [`Net change = ${w.p} − ${w.q} − (${w.p} × ${w.q})/100 = ${plain(f / 100)}%`, `${plain(Math.abs(f / 100))}% of the number = ${Math.abs(w.D)}`, `Number = ${out(v[0])}`];
    }
    case 'rect-perim':
      return [`l + b = ${w.P / 2}, l − b = ${w.d}`, `l = (${w.P / 2} + ${w.d}) / 2 = ${out(v[0])} m`];
    case 'rect-square': {
      const B = v[0].p / v[0].q - w.d / 2;
      return [`b(b + ${w.d}) = ${w.A}, so b = ${plain(B)} m and l = ${plain(B + w.d)} m`, `Square side = (l + b)/2 = ${out(v[0])} m`];
    }
    case 'pl-basic':
      return [`CP = ${inr(w.S)} × 100 / ${100 + w.r}`, `= ${out(v[0])}`];
    case 'pl-mark': {
      const f = (100 + w.m) * (100 - w.d) - 10000;
      return [`For CP = 100: MP = ${100 + w.m}, SP = ${plain(((100 + w.m) * (100 - w.d)) / 100)}`, `Profit = ${plain(f / 100)}% of CP = ${inr(w.X)}`, `CP = ${out(v[0])}`];
    }
    case 'si-basic':
      return [`P = SI × 100 / (R × T) = ${inr(w.X)} × 100 / (${w.r} × ${w.t})`, `= ${out(v[0])}`];
    case 'ci-si':
      return w.n === 2
        ? [`For 2 years, CI − SI = P × (R/100)²`, `P = ${inr(w.D)} × (100/${w.r})² = ${out(v[0])}`]
        : [`For 3 years, CI − SI = P × R² × (300 + R) / 100³`, `P = ${inr(w.D)} × 1000000 / (${w.r * w.r} × ${300 + w.r}) = ${out(v[0])}`];
    case 'part-basic':
      return [`Profit ratio = ${indian(w.ia)} : ${indian(w.ib)}`, `${w.a}'s share = ${inr(w.T)} × ${w.ia}/${w.ia + w.ib} = ${out(v[0])}`];
    case 'part-join':
      return [`Capital × months: ${w.a} = ${indian(w.ia)} × 12, ${w.b} = ${indian(w.ib)} × ${w.m}`, `${w.a}'s share = ${inr(w.T)} × ${12 * w.ia}/${12 * w.ia + w.m * w.ib} = ${out(v[0])}`];
  }
}

/* --------------------------------------------------------------- quadratics --------------------------------------------------------------- */

function quadFromRoots(r1: Q, r2: Q, v: 'x' | 'y'): QuadSpec {
  // (q1 v − p1)(q2 v − p2)
  return { a: r1.q * r2.q, b: -(r1.q * r2.p + r2.q * r1.p), c: r1.p * r2.p, v };
}

function quadTex(e: QuadSpec): string {
  const term = (coef: number, sym: string, first: boolean) => {
    if (coef === 0) return '';
    const sign = coef < 0 ? (first ? '-' : ' - ') : first ? '' : ' + ';
    const abs = Math.abs(coef);
    return `${sign}${abs === 1 && sym ? '' : abs}${sym}`;
  };
  return `${term(e.a, `${e.v}^2`, true)}${term(e.b, e.v, false)}${term(e.c, '', false)} = 0`;
}

function quadRoots(e: QuadSpec): Q[] {
  const D = e.b * e.b - 4 * e.a * e.c;
  const s = Math.round(Math.sqrt(D));
  const roots = [rq(-e.b - s, 2 * e.a), rq(-e.b + s, 2 * e.a)];
  return roots.sort(cmpQ);
}

function poolRoot(rng: Rng, d: Difficulty): Q {
  if (d === 'easy') return rq(rng.pick([-9, -8, -7, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));
  if (d === 'medium') return rng.chance(0.7) ? rq(rng.pick([-12, -10, -9, -8, -7, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 15])) : rq(rng.int(-9, 9) * 2 + 1, 2);
  const q = rng.pick(d === 'hard' ? [1, 2, 3, 4] : [2, 3, 4, 5, 6]);
  let p = 0;
  while (p === 0) p = rng.int(-6 * q, 6 * q);
  return rq(p, q);
}

/* ---------------------------------------------------------------- building ---------------------------------------------------------------- */

function valuesOf(s: QSpec): Q[] {
  if (s.kind === 'word') return wordValues(s.w);
  if (s.kind === 'quad') return quadRoots(s.eq);
  return [rq(s.p, s.q)];
}

function deltaFor(rng: Rng, d: Difficulty, v: number, money: boolean): number {
  const frac = d === 'easy' ? [0.15, 0.35] : d === 'medium' ? [0.06, 0.18] : d === 'hard' ? [0.02, 0.07] : [0.005, 0.03];
  const raw = v * (frac[0] + rng.next() * (frac[1] - frac[0]));
  if (money) return Math.max(1, Math.round(raw / 100)) * 100;
  return Math.max(1, Math.round(raw));
}

/** Build a single-valued word problem with value exactly v. */
function singleWord(rng: Rng, d: Difficulty, v: number, money: boolean, avoid?: string): WordSpec | null {
  for (const kind of pickKinds(rng, d, money)) {
    if (kind === avoid) continue;
    const w = buildSingle(rng, kind, v, d);
    if (w) return w;
  }
  return null;
}

function twoValued(rng: Rng, lo: number, hi: number): WordSpec {
  if (rng.chance(0.5)) {
    const [a, b] = names2(rng);
    return { k: 'ages-sum-product', a, b, S: lo + hi, P: lo * hi };
  }
  return { k: 'rect-sides', A: lo * hi, P: 2 * (lo + hi) };
}

function buildArithmetic(rng: Rng, d: Difficulty, target: number): [QSpec, QSpec] | null {
  const straddle = target === 4 && rng.chance(0.4);
  if (target === 2 || target === 3 || straddle) {
    const lo = rng.int(10, 45);
    const hi = lo + rng.int(straddle ? 2 : 1, d === 'easy' ? 25 : 15);
    const two = twoValued(rng, lo, hi);
    const twoOnI = rng.chance(0.5);
    let v: number;
    if (straddle) v = rng.int(lo + 1, hi - 1);
    else if (target === 2) v = twoOnI ? lo : hi;
    else v = twoOnI ? hi : lo;
    const one = singleWord(rng, d, v, false);
    if (!one) return null;
    const A: QSpec = { kind: 'word', w: two };
    const B: QSpec = { kind: 'word', w: one };
    return twoOnI ? [A, B] : [B, A];
  }
  const money = rng.chance(0.4);
  const a = money ? rng.int(10, 600) * 100 : rng.int(15, 120);
  const delta = target === 4 ? 0 : deltaFor(rng, d, a, money);
  const b = target === 0 ? a - delta : target === 1 ? a + delta : a;
  if (b < (money ? 500 : 6)) return null;
  const w1 = singleWord(rng, d, a, money);
  if (!w1) return null;
  const w2 = singleWord(rng, d, b, money, w1.k);
  if (!w2) return null;
  return [
    { kind: 'word', w: w1 },
    { kind: 'word', w: w2 },
  ];
}

function buildQuadratic(rng: Rng, d: Difficulty, target: number): [QSpec, QSpec] | null {
  const x = quadFromRoots(poolRoot(rng, d), poolRoot(rng, d), 'x');
  if (x.b === 0 && x.a === 1 && rng.chance(0.5)) return null;
  let second: QSpec;
  if (rng.chance(0.6)) {
    let r1 = poolRoot(rng, d);
    let r2 = poolRoot(rng, d);
    // Steer towards the needed relation so rejection sampling converges.
    const xr = quadRoots(x);
    if (target === 2 || target === 3) {
      const shared = target === 2 ? xr[0] : xr[1];
      r1 = shared;
      if (rng.chance(0.5)) r2 = shared;
    }
    second = { kind: 'quad', eq: quadFromRoots(r1, r2, 'y') };
  } else {
    const xr = quadRoots(x);
    let n: Q;
    if (target === 2) n = xr[0];
    else if (target === 3) n = xr[1];
    else n = poolRoot(rng, d);
    second = { kind: 'num', p: n.p, q: n.q };
  }
  const pair: [QSpec, QSpec] = rng.chance(0.5) ? [{ kind: 'quad', eq: x }, second] : [second, { kind: 'quad', eq: { ...x } }];
  // keep variable names x for Quantity I and y for Quantity II
  for (const [i, s] of pair.entries()) if (s.kind === 'quad') s.eq = { ...s.eq, v: i === 0 ? 'x' : 'y' };
  if (relationOf(valuesOf(pair[0]), valuesOf(pair[1])) !== target) return null;
  for (const s of pair) if (s.kind === 'quad' && (Math.abs(s.eq.b) > 200 || Math.abs(s.eq.c) > 400 || s.eq.a > 40)) return null;
  return pair;
}

function buildMixed(rng: Rng, d: Difficulty, target: number): [QSpec, QSpec] | null {
  const r1 = rng.int(10, 70);
  const gap = rng.int(target === 4 ? 2 : 1, d === 'easy' ? 15 : d === 'medium' ? 10 : 6);
  const r2 = r1 + gap;
  const quad: QSpec = { kind: 'quad', eq: quadFromRoots(rq(r1), rq(r2), 'x') };
  const wordOnI = rng.chance(0.5);
  const lo = r1;
  const hi = r2;
  let v: number;
  const far = deltaFor(rng, d, lo, false);
  if (target === 4) v = rng.int(lo + 1, hi - 1);
  else if (wordOnI) v = target === 0 ? hi + far : target === 1 ? lo - far : target === 2 ? hi : lo;
  else v = target === 0 ? lo - far : target === 1 ? hi + far : target === 2 ? lo : hi;
  if (v < 6) return null;
  const w = singleWord(rng, d, v, false);
  if (!w) return null;
  const word: QSpec = { kind: 'word', w };
  const pair: [QSpec, QSpec] = wordOnI ? [word, { ...quad, eq: { ...quad.eq, v: 'y' } }] : [quad, word];
  if (relationOf(valuesOf(pair[0]), valuesOf(pair[1])) !== target) return null;
  return pair;
}

/* -------------------------------------------------------------- presentation -------------------------------------------------------------- */

function specText(s: QSpec): string {
  if (s.kind === 'word') return wordText(s.w);
  if (s.kind === 'quad') return `$${s.eq.v}$, where $${quadTex(s.eq)}$`;
  return `$${qText(rq(s.p, s.q))}$`;
}

function specSteps(s: QSpec, label: string): string[] {
  if (s.kind === 'word') return wordSteps(s.w).map((x) => `${label}: ${x}`);
  if (s.kind === 'quad') {
    const r = quadRoots(s.eq);
    if (cmpQ(r[0], r[1]) === 0) return [`${label}: $${quadTex(s.eq)}$ is a perfect square, so $${s.eq.v} = ${qText(r[0])}$ only`];
    return [`${label}: $${quadTex(s.eq)}$ gives $${s.eq.v} = ${qText(r[0])}$ or $${s.eq.v} = ${qText(r[1])}$`];
  }
  return [`${label}: $${qText(rq(s.p, s.q))}$`];
}

function valuesText(s: QSpec, vals: Q[]): string {
  const uniq = vals.filter((v, i) => vals.findIndex((w) => cmpQ(v, w) === 0) === i);
  return uniq.map((v) => (s.kind === 'word' ? fmtVal(s.w, v) : `$${qText(v)}$`)).join(' or ');
}

const TRAPS: Record<number, string> = {
  0: 'Check every possible value of each quantity: Quantity I is larger in every case, with no case of equality, so ">" (not "≥").',
  1: 'Quantity I is smaller in every case and never equal, so "<" (not "≤").',
  2: 'One pair of values is equal and in every other case Quantity I is larger: that is "≥", not ">".',
  3: 'One pair of values is equal and in every other case Quantity I is smaller: that is "≤", not "<".',
  4: 'Either the two quantities are exactly equal, or one value of a quantity lies above and another below the other quantity, so no single relation holds.',
};

export const generator = defineGenerator<QuantityComparisonFacts>(META, SUBTYPES, ({ meta, seed, difficulty, subtype, rng }) => {
  const target = rng.int(0, 4);
  let pair: [QSpec, QSpec] | null = null;
  for (let attempt = 0; attempt < 2000 && !pair; attempt++) {
    if (subtype.id === 'arithmetic') pair = buildArithmetic(rng, difficulty, target);
    else if (subtype.id === 'quadratic-roots') pair = buildQuadratic(rng, difficulty, target);
    else pair = buildMixed(rng, difficulty, target);
    if (pair && relationOf(valuesOf(pair[0]), valuesOf(pair[1])) !== target) pair = null;
  }
  if (!pair) throw new Error(`${meta.name}: could not build ${subtype.id}/${difficulty} target ${target}`);
  const [s1, s2] = pair;
  const v1 = valuesOf(s1);
  const v2 = valuesOf(s2);

  const prompt =
    `In the following question, two quantities are given. Solve both and choose the correct relation between them.\n\n` +
    `**Quantity I:** ${specText(s1)}\n\n**Quantity II:** ${specText(s2)}`;

  const choices = fixedChoices([...QC_OPTIONS], target);
  const steps = [
    ...specSteps(s1, 'Quantity I'),
    ...specSteps(s2, 'Quantity II'),
    `Quantity I = ${valuesText(s1, v1)}; Quantity II = ${valuesText(s2, v2)}`,
    `Relation: ${QC_OPTIONS[target]}`,
  ];
  const kinds = [s1, s2].map((s) => (s.kind === 'word' ? s.w.k : s.kind));
  const q = makeQuestion(meta, seed, {
    subtype: subtype.id,
    difficulty,
    prompt,
    options: choices.options,
    answerIndex: choices.answerIndex,
    solution: {
      steps,
      shortcut:
        subtype.id === 'quadratic-roots'
          ? 'Read the roots from the factors (sign pattern of b and c), then compare the smallest and largest root of each side.'
          : 'Solve each quantity fully, list every possible value, then compare the extremes: min(I) vs max(II) and max(I) vs min(II).',
      trap: TRAPS[target],
    },
    tags: ['quant:quantity-comparison', ...kinds.map((k) => `qc:${k}`)],
    targetSeconds: targetSeconds('arithmetic', difficulty) + (subtype.id === 'quadratic-roots' ? 0 : 20),
  });
  return { item: single(q), facts: { q1: s1, q2: s2 } };
});
