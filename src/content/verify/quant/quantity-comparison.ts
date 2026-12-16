/**
 * Independent verifier for quant.quantity-comparison. Recomputes every quantity from the inputs with a different
 * method (integer enumeration of the unknown, year-by-year / month-by-month simulation, discriminant for
 * quadratics) in exact BigInt rational arithmetic, then derives the relation from all value pairs.
 */
import type { GenResult } from '../../generators/types';
import type { QSpec, QuantityComparisonFacts, WordSpec } from '../../generators/quant/quantity-comparison';

const OPTIONS = [
  'Quantity I > Quantity II',
  'Quantity I < Quantity II',
  'Quantity I ≥ Quantity II',
  'Quantity I ≤ Quantity II',
  'Quantity I = Quantity II or relation cannot be established',
];

/* exact rationals */
interface F {
  n: bigint;
  d: bigint;
}
const babs = (x: bigint) => (x < 0n ? -x : x);
function bgcd(a: bigint, b: bigint): bigint {
  a = babs(a);
  b = babs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
function fr(n: bigint | number, d: bigint | number = 1n): F {
  let N = BigInt(n);
  let D = BigInt(d);
  if (D === 0n) throw new Error('zero denominator');
  if (D < 0n) {
    N = -N;
    D = -D;
  }
  const g = bgcd(N, D) || 1n;
  return { n: N / g, d: D / g };
}
const add = (a: F, b: F) => fr(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a: F, b: F) => fr(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a: F, b: F) => fr(a.n * b.n, a.d * b.d);
const div = (a: F, b: F) => fr(a.n * b.d, a.d * b.n);
const cmp = (a: F, b: F) => {
  const x = a.n * b.d - b.n * a.d;
  return x > 0n ? 1 : x < 0n ? -1 : 0;
};
const int = (x: number) => fr(x);

function enumerate(lo: number, hi: number, ok: (x: number) => boolean): F[] {
  const out: F[] = [];
  for (let x = lo; x <= hi; x++) if (ok(x)) out.push(int(x));
  if (!out.length) throw new Error('no solution found by enumeration');
  return out;
}

function word(w: WordSpec): F[] {
  switch (w.k) {
    case 'ages-ratio-diff':
      return enumerate(1, 400, (A) => A - w.d > 0 && A * w.q === (A - w.d) * w.p);
    case 'ages-ratio-time':
      return enumerate(1, 400, (A) => {
        const num = w.q * (A - w.n);
        if (num % w.p !== 0) return false;
        const B = w.n + num / w.p;
        return A - w.n > 0 && B - w.n > 0 && (A + w.t) * w.s === (B + w.t) * w.r;
      });
    case 'ages-sum-product':
      return enumerate(1, w.S - 1, (A) => A * (w.S - A) === w.P);
    case 'rect-sides':
      return enumerate(1, w.P / 2 - 1, (l) => l * (w.P / 2 - l) === w.A);
    case 'train-pole':
      return [mul(fr(w.L, w.t), fr(18, 5))];
    case 'train-man':
      return [mul(add(fr(w.L, w.t), mul(int(w.w), fr(5, 18))), fr(18, 5))];
    case 'work-pair':
      return enumerate(1, 20000, (X) => X * w.x === w.T * (X + w.x));
    case 'work-eff':
      // B alone X days; A's rate = (1 + e/100)/X. Together T days: T × (1/X)(2 + e/100) = 1.
      return enumerate(1, 20000, (X) => w.T * (200 + w.e) === 100 * X);
    case 'mix-part':
      return [mul(int(w.m), fr(w.p, w.p + w.q))];
    case 'mix-add':
      return enumerate(0, 20000, (W) => (w.q * w.kk + W) * w.r === w.p * w.kk * w.s);
    case 'pct-of':
      return [div(int(w.X), fr(w.p, 100))];
    case 'pct-succ': {
      const factor = mul(add(int(1), fr(w.p, 100)), sub(int(1), fr(w.q, 100)));
      return [div(int(w.D), sub(factor, int(1)))];
    }
    case 'rect-perim':
      return enumerate(1, w.P, (l) => l - w.d > 0 && 2 * (l + (l - w.d)) === w.P);
    case 'rect-square': {
      const b = enumerate(1, 5000, (x) => x * (x + w.d) === w.A);
      return b.map((x) => div(add(mul(x, int(2)), int(w.d)), int(2)));
    }
    case 'pl-basic':
      return [div(int(w.S), add(int(1), fr(w.r, 100)))];
    case 'pl-mark': {
      const sp1 = mul(add(int(1), fr(w.m, 100)), sub(int(1), fr(w.d, 100)));
      return [div(int(w.X), sub(sp1, int(1)))];
    }
    case 'si-basic':
      return [div(int(w.X), fr(w.r * w.t, 100))];
    case 'ci-si': {
      let amt = int(1);
      for (let y = 0; y < w.n; y++) amt = add(amt, mul(amt, fr(w.r, 100)));
      const ci = sub(amt, int(1));
      const si = fr(w.r * w.n, 100);
      return [div(int(w.D), sub(ci, si))];
    }
    case 'part-basic':
    case 'part-join': {
      const bMonths = w.k === 'part-join' ? w.m : 12;
      let capA = 0n;
      let capB = 0n;
      for (let month = 1; month <= 12; month++) {
        capA += BigInt(w.ia);
        if (month > 12 - bMonths) capB += BigInt(w.ib);
      }
      return [mul(int(w.T), fr(capA, capA + capB))];
    }
  }
}

function isqrt(n: bigint): bigint | null {
  if (n < 0n) return null;
  let x = BigInt(Math.floor(Math.sqrt(Number(n))));
  while (x * x > n) x--;
  while ((x + 1n) * (x + 1n) <= n) x++;
  return x * x === n ? x : null;
}

function values(s: QSpec): F[] {
  if (s.kind === 'word') return word(s.w);
  if (s.kind === 'num') return [fr(s.p, s.q)];
  const a = BigInt(s.eq.a);
  const b = BigInt(s.eq.b);
  const c = BigInt(s.eq.c);
  const r = isqrt(b * b - 4n * a * c);
  if (r === null) throw new Error('irrational roots');
  return [fr(-b - r, 2n * a), fr(-b + r, 2n * a)];
}

export function verify(res: GenResult<QuantityComparisonFacts>): string[] {
  const A = values(res.facts.q1);
  const B = values(res.facts.q2);
  const pairs = A.flatMap((a) => B.map((b) => cmp(a, b)));
  let answer: number;
  if (pairs.every((c) => c > 0)) answer = 0;
  else if (pairs.every((c) => c < 0)) answer = 1;
  else if (pairs.every((c) => c >= 0) && pairs.some((c) => c > 0)) answer = 2;
  else if (pairs.every((c) => c <= 0) && pairs.some((c) => c < 0)) answer = 3;
  else answer = 4;
  return [OPTIONS[answer]];
}
