/**
 * quant.quant-data-sufficiency — Mains arithmetic data sufficiency (2- and 3-statement).
 *
 * A family (ages, work, trains, interest, profit, mensuration) draws a true scenario and offers statements by ROLE:
 *  - alone:    determines the asked value by itself
 *  - partial:  one relation between the asked unknown and a second unknown (any two different partials determine it)
 *  - twins:    two statements that look different but carry the same information (together still one relation)
 *  - zLink / total (3-statement families): a relative link to a third unknown, and an absolute total of all three
 * The answer category is chosen uniformly first; statements are then chosen by role to realise it.
 * Every statement also carries its exact equations (facts), from which the verifier decides sufficiency itself by
 * exhaustive search over the unknowns.
 */
import { defineGenerator, type SubtypeDef } from '../types';
import type { Difficulty } from '../../types';
import { makeQuestion, single } from '../shared/question';
import { fixedChoices } from '../shared/options';
import { targetSeconds } from '../../targets';
import type { Rng } from '../../../lib/rng';
import { gcd, indian, inr } from '../../../lib/format';

export const DS2_OPTIONS = [
  'The data in statement I alone are sufficient to answer the question, while the data in statement II alone are not sufficient',
  'The data in statement II alone are sufficient to answer the question, while the data in statement I alone are not sufficient',
  'The data either in statement I alone or in statement II alone are sufficient to answer the question',
  'The data in both the statements I and II together are necessary to answer the question',
  'The data in both the statements I and II together are not sufficient to answer the question',
] as const;

export const DS3_OPTIONS = [
  'Only statements I and II together are sufficient',
  'Only statements II and III together are sufficient',
  'Any two of the three statements together are sufficient',
  'All three statements I, II and III together are necessary',
  'Even all three statements together are not sufficient',
] as const;

/** Σ c · Π var^exp = kn / kd. Exponents may be negative (work rates). */
export interface Term {
  c: number;
  pow: Record<string, number>;
}
export interface Eq {
  terms: Term[];
  kn: number;
  kd: number;
}
export type FamilyId = 'ages' | 'work' | 'train' | 'interest' | 'profit' | 'rectangle';

export interface QuantDataSufficiencyFacts {
  family: FamilyId;
  /** Asked value as Σ c · Π var^exp. */
  target: Term[];
  /** Each statement is a conjunction of equations over the family's unknowns. */
  statements: Eq[][];
}

const META = { name: 'quant.quant-data-sufficiency', version: 1, subject: 'quant', chapter: 'quant-data-sufficiency' } as const;

const SUBTYPES: readonly SubtypeDef[] = [
  { id: 'two-statement', label: 'Two statements', weight: 3 },
  { id: 'three-statement', label: 'Three statements', weight: 1 },
];

const NAMES = [
  'Ravi', 'Sunita', 'Aman', 'Deepa', 'Kunal', 'Fatima', 'Gurpreet', 'Anjali', 'Naveen', 'Swati', 'Tarun', 'Rekha',
  'Joseph', 'Lata', 'Mohit', 'Pallavi', 'Sanjay', 'Usha', 'Vivek', 'Zoya', 'Bhaskar', 'Chitra', 'Dinesh', 'Hema',
];

/* ------------------------------------------------------------- equation helpers ------------------------------------------------------------- */

const T = (c: number, pow: Record<string, number> = {}): Term => ({ c, pow });
const eq = (terms: Term[], kn: number, kd = 1): Eq => ({ terms, kn, kd });
const lin = (coefs: Record<string, number>, kn: number, kd = 1): Eq =>
  eq(
    Object.entries(coefs).map(([v, c]) => T(c, { [v]: 1 })),
    kn,
    kd,
  );
const isInt = Number.isInteger;
const rank: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2, extreme: 3 };

interface Stmt {
  text: string;
  eqs: Eq[];
  /** What the statement gives, for the solution. */
  note: string;
}

interface Inst {
  family: FamilyId;
  question: string;
  intro?: string;
  target: Term[];
  answer: string;
  alone: Stmt[];
  partials: Stmt[];
  twins: [Stmt, Stmt][];
  zLink?: Stmt;
  total?: Stmt;
  /** Partial to use in the 3-statement "all three necessary" chain (must add an absolute scale). */
  chain?: Stmt;
}

function nm(rng: Rng, k: number): string[] {
  return rng.sample(NAMES, k);
}

function smallRatio(a: number, b: number, max = 15): [number, number] | null {
  const g = gcd(a, b);
  const p = a / g;
  const q = b / g;
  return p <= max && q <= max ? [p, q] : null;
}

/* ---------------------------------------------------------------- families ---------------------------------------------------------------- */

function ages(rng: Rng, d: Difficulty): Inst | null {
  const [a, b, c] = nm(rng, 3);
  const A = rng.int(24, 60);
  const B = rng.int(12, 58);
  if (Math.abs(A - B) < 2) return null;
  const C = B - rng.int(2, 9);
  if (C < 5) return null;
  const r = rank[d];

  const alone: Stmt[] = [];
  {
    const t = rng.int(2, Math.min(12, A - 2));
    const rr = smallRatio(A + t, A - t);
    if (rr) alone.push({ text: `The ratio of ${a}'s age ${t} years hence to ${a}'s age ${t} years ago is ${rr[0]} : ${rr[1]}.`, eqs: [lin({ A: rr[1] - rr[0] }, -t * (rr[0] + rr[1]))], note: `gives ${rr[1]}(x + ${t}) = ${rr[0]}(x − ${t}) in ${a}'s age alone` });
  }
  const M0 = rng.int(20, 32);
  const Mo = A + M0;
  if (r === 0) alone.push({ text: `${a}'s mother was ${M0} years old when ${a} was born, and she is ${Mo} years old now.`, eqs: [lin({ A: 1 }, A)], note: `gives ${a}'s age directly: ${Mo} − ${M0}` });
  else {
    for (const m of rng.shuffle([2, 3, 4, 5])) {
      const t = (m * A - Mo) / (m - 1);
      if (isInt(t) && t >= 1 && t < A - 1) {
        alone.push({ text: `${t} years ago, ${a}'s mother was ${m} times as old as ${a}. ${a}'s mother is ${Mo} years old now.`, eqs: [lin({ A: m }, Mo - t + m * t)], note: `gives ${Mo} − ${t} = ${m}(x − ${t}) in ${a}'s age alone` });
        break;
      }
    }
  }

  const partials: Stmt[] = [];
  partials.push({ text: `The sum of the present ages of ${a} and ${b} is ${A + B} years.`, eqs: [lin({ A: 1, B: 1 }, A + B)], note: `one equation: ${a} + ${b} = ${A + B}` });
  const older = A > B;
  partials.push({ text: `${a} is ${Math.abs(A - B)} years ${older ? 'older' : 'younger'} than ${b}.`, eqs: [lin({ A: 1, B: -1 }, A - B)], note: `one equation: ${a} − ${b} = ${A - B}` });
  const rat = smallRatio(A, B);
  if (rat) partials.push({ text: `The ratio of the present ages of ${a} and ${b} is ${rat[0]} : ${rat[1]}.`, eqs: [lin({ A: rat[1], B: -rat[0] }, 0)], note: `one relation: ${a} : ${b} = ${rat[0]} : ${rat[1]}` });
  if (r >= 1) {
    const t = rng.int(2, Math.min(10, Math.min(A, B) - 2));
    const rp = smallRatio(A - t, B - t);
    if (rp && rp[0] !== rp[1]) partials.push({ text: `${t} years ago, the ratio of the ages of ${a} and ${b} was ${rp[0]} : ${rp[1]}.`, eqs: [lin({ A: rp[1], B: -rp[0] }, t * (rp[1] - rp[0]))], note: `one relation: (${a} − ${t}) : (${b} − ${t}) = ${rp[0]} : ${rp[1]}` });
  }

  const twins: [Stmt, Stmt][] = [];
  {
    const t = rng.int(3, 10);
    twins.push([partials[0], { text: `After ${t} years, the sum of the ages of ${a} and ${b} will be ${A + B + 2 * t} years.`, eqs: [lin({ A: 1, B: 1 }, A + B)], note: `the same equation again: ${a} + ${b} = ${A + B + 2 * t} − ${2 * t}` }]);
  }
  {
    const t = rng.int(2, Math.min(9, Math.min(A, B) - 1));
    twins.push([partials[1], { text: `${t} years ago, ${a} was ${Math.abs(A - B)} years ${older ? 'older' : 'younger'} than ${b}.`, eqs: [lin({ A: 1, B: -1 }, A - B)], note: 'an age difference never changes, so this repeats the same equation' }]);
  }
  if (rat && r >= 2) {
    const x = (100 * (A - B)) / B;
    if (isInt(x)) twins.push([partials[2], { text: `${a}'s present age is ${Math.abs(x)}% ${x > 0 ? 'more' : 'less'} than ${b}'s present age.`, eqs: [lin({ A: 100, B: -(100 + x) }, 0)], note: `the same ratio ${rat[0]} : ${rat[1]} written as a percentage` }]);
  }

  const zLink: Stmt = { text: `${c} is ${B - C} years younger than ${b}.`, eqs: [lin({ B: 1, C: -1 }, B - C)], note: `links ${c} to ${b} only` };
  const S3 = A + B + C;
  const total: Stmt =
    S3 % 3 === 0
      ? { text: `The average of the present ages of ${a}, ${b} and ${c} is ${S3 / 3} years.`, eqs: [lin({ A: 1, B: 1, C: 1 }, S3)], note: `${a} + ${b} + ${c} = ${S3}` }
      : { text: `The sum of the present ages of ${a}, ${b} and ${c} is ${S3} years.`, eqs: [lin({ A: 1, B: 1, C: 1 }, S3)], note: `${a} + ${b} + ${c} = ${S3}` };
  return {
    family: 'ages',
    question: `What is the present age of ${a}?`,
    target: [T(1, { A: 1 })],
    answer: `${A} years`,
    alone,
    partials,
    twins,
    zLink,
    total,
    chain: rng.pick(partials),
  };
}

const DAYS = [6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 24, 28, 30, 35, 36, 40, 42, 45, 48, 56, 60, 63, 72, 80, 84, 90];

function work(rng: Rng, d: Difficulty): Inst | null {
  const [a, b, c] = nm(rng, 3);
  const A = rng.pick(DAYS);
  const B = rng.pick(DAYS);
  if (A === B) return null;
  const TAB = (A * B) / (A + B);
  if (!isInt(TAB)) return null;
  const C = rng.pick(DAYS);
  const T3 = (A * B * C) / (B * C + A * C + A * B);
  if (!isInt(T3) || C === B) return null;
  const y = (100 * (C - B)) / B;
  if (!isInt(y)) return null;
  const r = rank[d];

  const alone: Stmt[] = [];
  for (const p of rng.shuffle([20, 25, 40, 50, 60, 75])) {
    const t = (A * p) / 100;
    if (isInt(t)) {
      alone.push({ text: `${a} alone completes ${p}% of the work in ${t} days.`, eqs: [eq([T(100 * t, { A: -1 })], p)], note: `${a} alone needs ${t} × 100/${p} days` });
      break;
    }
  }
  for (const e of rng.shuffle([50, 60, 75, 80, 120, 125, 150])) {
    const t = (100 * A) / e;
    if (isInt(t)) {
      alone.push({ text: `Working at ${e}% of ${a}'s usual efficiency, ${a} alone would finish the work in ${t} days.`, eqs: [eq([T(e * t, { A: -1 })], 100)], note: `${a}'s usual time = ${t} × ${e}/100 days` });
      break;
    }
  }

  const partials: Stmt[] = [];
  partials.push({ text: `${a} and ${b} together can finish the work in ${TAB} days.`, eqs: [eq([T(1, { A: -1 }), T(1, { B: -1 })], 1, TAB)], note: `one equation: 1/${a} + 1/${b} = 1/${TAB}` });
  const fast = A < B; // A faster when A needs fewer days
  const x = (100 * Math.abs(B - A)) / Math.min(A, B);
  if (isInt(x)) {
    partials.push({
      text: fast ? `${a} is ${x}% more efficient than ${b}.` : `${b} is ${x}% more efficient than ${a}.`,
      // rate of the faster = (1 + x/100) × rate of the slower
      eqs: [fast ? eq([T(100, { A: -1 }), T(-(100 + x), { B: -1 })], 0) : eq([T(100, { B: -1 }), T(-(100 + x), { A: -1 })], 0)],
      note: `only the ratio of their times`,
    });
  }
  if (r >= 1) partials.push({ text: `${b} alone takes ${Math.abs(B - A)} days ${B > A ? 'more' : 'less'} than ${a} alone to finish the work.`, eqs: [lin({ B: 1, A: -1 }, B - A)], note: `one equation: ${b} − ${a} = ${B - A} days` });

  const twins: [Stmt, Stmt][] = [];
  for (const p of rng.shuffle([20, 25, 40, 50, 60, 75])) {
    const t = (TAB * p) / 100;
    if (isInt(t)) {
      twins.push([partials[0], { text: `Working together, ${a} and ${b} complete ${p}% of the work in ${t} days.`, eqs: [eq([T(1, { A: -1 }), T(1, { B: -1 })], 1, TAB)], note: `the same combined rate again (${t} × 100/${p} = ${TAB} days together)` }]);
      break;
    }
  }
  if (isInt(x) && r >= 1) {
    twins.push([
      partials[1],
      {
        text: fast ? `${b} takes ${x}% more time than ${a} to finish the work alone.` : `${a} takes ${x}% more time than ${b} to finish the work alone.`,
        eqs: partials[1].eqs,
        note: 'x% more efficient means exactly x% more time for the other: the same ratio again',
      },
    ]);
  }

  // Total + link leave A free over the reals; make sure whole-day solutions show that too (several values of A).
  const freeA = new Set<number>();
  for (let b2 = 1; b2 <= 400 && freeA.size < 2; b2++) {
    const c2 = (b2 * (100 + y)) / 100;
    if (!isInt(c2)) continue;
    const inv = 1 / T3 - 1 / b2 - 1 / c2;
    if (inv <= 0) continue;
    const a2 = Math.round(1 / inv);
    if (a2 <= 400 && Math.abs(1 / a2 - inv) < 1e-12) freeA.add(a2);
  }
  if (freeA.size < 2) return null;
  const zLink: Stmt = { text: `${c} takes ${Math.abs(y)}% ${y > 0 ? 'more' : 'less'} time than ${b} to finish the work alone.`, eqs: [lin({ C: 100, B: -(100 + y) }, 0)], note: `links ${c} to ${b} only` };
  const total: Stmt = { text: `${a}, ${b} and ${c} together can finish the work in ${T3} days.`, eqs: [eq([T(1, { A: -1 }), T(1, { B: -1 }), T(1, { C: -1 })], 1, T3)], note: `1/${a} + 1/${b} + 1/${c} = 1/${T3}` };
  return {
    family: 'work',
    question: `In how many days can ${a} alone finish the work?`,
    target: [T(1, { A: 1 })],
    answer: `${A} days`,
    alone,
    partials,
    twins,
    zLink,
    total,
    // "Together" fixes C with the total and leaves A free with whole-day solutions; ratio/difference chains can
    // collapse to a single whole-number solution and make the integer check disagree with the real-number truth.
    chain: partials[0],
  };
}

function train(rng: Rng, d: Difficulty): Inst | null {
  const s = 5 * rng.int(2, 7); // m/s
  const V = (18 * s) / 5;
  const t1 = rng.int(6, 30);
  const L = s * t1;
  if (L > 900) return null;
  const r = rank[d];

  const alone: Stmt[] = [];
  const h = rng.int(2, 6);
  alone.push({ text: `The train covers ${V * h} km in ${h} hours.`, eqs: [lin({ V: h }, V * h)], note: `speed = ${V * h} ÷ ${h}` });
  if (r >= 2) {
    for (const inc of rng.shuffle([6, 9, 12, 18, 24, 36])) {
      const D = (V * (V + inc)) / inc;
      if (isInt(D) && D <= 2500) {
        alone.push({ text: `If the speed of the train were ${inc} km/h more, it would take 1 hour less to cover ${D} km.`, eqs: [eq([T(1, { V: 2 }), T(inc, { V: 1 })], D * inc)], note: `${D}/v − ${D}/(v + ${inc}) = 1 has one positive root` });
        break;
      }
    }
  } else {
    const m = rng.pick([30, 45]);
    const D = (V * m) / 60;
    if (isInt(D)) alone.push({ text: `The train covers ${D} km in ${m} minutes.`, eqs: [lin({ V: m }, 60 * D)], note: `speed = ${D} km in ${m}/60 h` });
  }

  const partials: Stmt[] = [];
  const pole: Stmt = { text: `The train crosses a signal pole in ${t1} seconds.`, eqs: [lin({ L: 18, V: -5 * t1 }, 0)], note: 'one relation between length and speed (no absolute value)' };
  partials.push(pole);
  const t2 = t1 + rng.int(4, 20);
  const P0 = s * (t2 - t1);
  partials.push({ text: `The train crosses a ${P0} m long bridge in ${t2} seconds.`, eqs: [lin({ L: 18, V: -5 * t2 }, -18 * P0)], note: `(length + ${P0}) = speed × ${t2} s` });
  if (r >= 1) {
    for (const w of rng.shuffle([9, 18])) {
      const ws = (5 * w) / 18;
      const t3 = L / (s - ws);
      if (isInt(t3) && s - ws > 0 && t3 !== t2) {
        partials.push({ text: `The train overtakes a ${w === 9 ? 'man running' : 'cyclist riding'} at ${w} km/h in the same direction in ${t3} seconds.`, eqs: [lin({ L: 18, V: -5 * t3 }, -5 * t3 * w)], note: `length = (speed − ${w}) × ${t3} s` });
        break;
      }
    }
  }

  const twins: [Stmt, Stmt][] = [];
  twins.push([pole, { text: `The train crosses another train of the same length, running at the same speed in the opposite direction, in ${t1} seconds.`, eqs: [lin({ L: 18, V: -5 * t1 }, 0)], note: `2 × length ÷ (2 × speed) = ${t1} s: the same relation as the pole` }]);
  twins.push([pole, { text: `The train has ${rng.int(12, 24)} coaches and runs between two cities ${rng.int(3, 9) * 100} km apart.`, eqs: [], note: 'no information about the speed itself' }]);

  const rz = rng.pick([
    [1, 2],
    [3, 4],
    [1, 1],
    [5, 4],
    [3, 2],
    [2, 1],
  ]);
  const M = (L * rz[0]) / rz[1];
  const t4 = (L + M) / s;
  if (!isInt(M) || !isInt(t4)) return null;
  const zText = rz[0] === rz[1] ? 'equal to' : rz[1] === 1 ? `${rz[0]} times` : `$\\frac{${rz[0]}}{${rz[1]}}$ of`;
  const zLink: Stmt = { text: `The length of the platform is ${zText} the length of the train.`, eqs: [lin({ M: rz[1], L: -rz[0] }, 0)], note: 'only links the platform to the train' };
  const total: Stmt = { text: `The train crosses the platform in ${t4} seconds.`, eqs: [lin({ L: 18, M: 18, V: -5 * t4 }, 0)], note: `(length + platform) = speed × ${t4} s` };
  return {
    family: 'train',
    intro: 'A train runs at a uniform speed.',
    question: 'What is the speed of the train (in km/h)?',
    target: [T(1, { V: 1 })],
    answer: `${V} km/h`,
    alone,
    partials,
    twins,
    zLink,
    total,
    chain: partials[1 + rng.int(0, partials.length - 2)],
  };
}

function interest(rng: Rng, d: Difficulty): Inst | null {
  const R = rng.pick([4, 5, 6, 8, 10, 12, 15, 20]);
  const P = rng.int(10, 600) * 100;
  const D2 = (P * R * R) / 10000;
  if (!isInt(D2)) return null;
  const r = rank[d];
  const T1 = rng.int(2, 5);
  const X = (P * R * T1) / 100;
  const T2 = rng.int(2, 6);
  const Y = P + (P * R * T2) / 100;
  if (!isInt(X) || !isInt(Y)) return null;

  const alone: Stmt[] = [];
  const Ta = rng.int(2, 5);
  const Ya = P + (P * R * Ta) / 100;
  if (isInt(Ya)) alone.push({ text: `The sum amounts to ${inr(Ya)} in ${Ta} years at ${R}% per annum simple interest.`, eqs: [lin({ R: 1 }, R), lin({ P: 100 + R * Ta }, 100 * Ya)], note: `P × (1 + ${R * Ta}/100) = ${inr(Ya)}` });
  alone.push({ text: `At ${R}% per annum, the difference between the compound interest (compounded annually) and the simple interest on the sum for 2 years is ${inr(D2)}.`, eqs: [lin({ R: 1 }, R), lin({ P: R * R }, 10000 * D2)], note: `P × (${R}/100)² = ${inr(D2)}` });

  // A single relation in P and R must leave several whole-rupee sums at whole-number rates (it does over the reals).
  const several = (pOf: (R: number) => number) => [...Array(40).keys()].map((i) => pOf(i + 1)).filter((p) => isInt(p) && p >= 1 && p <= 300000).length >= 2;
  if (!several((R) => (100 * X) / (T1 * R)) || !several((R) => (100 * Y) / (100 + T2 * R)) || !several((R) => (10000 * D2) / (R * R))) return null;
  const partials: Stmt[] = [];
  const si: Stmt = { text: `The simple interest on the sum for ${T1} years is ${inr(X)}.`, eqs: [eq([T(T1, { P: 1, R: 1 })], 100 * X)], note: `P × R × ${T1}/100 = ${inr(X)}: one equation in P and R` };
  partials.push(si);
  partials.push({ text: `The sum amounts to ${inr(Y)} in ${T2} years at simple interest.`, eqs: [eq([T(100, { P: 1 }), T(T2, { P: 1, R: 1 })], 100 * Y)], note: `P + P × R × ${T2}/100 = ${inr(Y)}: one equation in P and R` });
  if (r >= 2 && D2 >= 1) partials.push({ text: `The difference between the compound interest (compounded annually) and the simple interest on the sum for 2 years is ${inr(D2)}.`, eqs: [eq([T(1, { P: 1, R: 2 })], 10000 * D2)], note: `P × R²/10000 = ${inr(D2)}: one equation in P and R` });

  const twins: [Stmt, Stmt][] = [];
  twins.push([si, { text: `The amount after ${T1} years at simple interest exceeds the sum by ${inr(X)}.`, eqs: si.eqs, note: 'amount − principal is the same simple interest again' }]);
  twins.push([si, { text: `The simple interest on the sum for ${2 * T1} years is ${inr(2 * X)}.`, eqs: [eq([T(2 * T1, { P: 1, R: 1 })], 200 * X)], note: 'simple interest grows linearly, so this is the same equation doubled' }]);
  return {
    family: 'interest',
    intro: 'A sum of money is invested at a fixed rate of interest per annum.',
    question: 'What is the sum invested?',
    target: [T(1, { P: 1 })],
    answer: inr(P),
    alone,
    partials,
    twins,
  };
}

function profit(rng: Rng, d: Difficulty): Inst | null {
  const C = rng.int(20, 400) * 10;
  const g = rng.pick([5, 10, 12, 15, 20, 25, 30, 40, 50, -10, -20, -25]);
  const S = (C * (100 + g)) / 100;
  if (!isInt(S) || S % 10) return null;
  const r = rank[d];
  const alone: Stmt[] = [];
  const ar = smallRatio(100, 100 + g, 30);
  if (ar) alone.push({ text: `The selling price of ${ar[0]} such articles equals the cost price of ${ar[1]} such articles.`, eqs: [lin({ S: ar[0], C: -ar[1] }, 0)], note: `SP : CP = ${ar[1]} : ${ar[0]}` });
  if (r >= 1 && g > 0) {
    const xs = (100 * (S - C)) / S;
    if (isInt(xs)) alone.push({ text: `The profit on the article is ${xs}% of its selling price.`, eqs: [lin({ S: 100 - xs, C: -100 }, 0)], note: `CP = ${100 - xs}% of SP` });
  }
  if (r === 0 || alone.length < 2) alone.push({ text: `The article was bought for ${inr(C)} and sold for ${inr(S)}.`, eqs: [lin({ C: 1 }, C), lin({ S: 1 }, S)], note: 'both prices are given' });

  const cp: Stmt = { text: `The cost price of the article is ${inr(C)}.`, eqs: [lin({ C: 1 }, C)], note: 'gives CP only' };
  const sp: Stmt = { text: `The selling price of the article is ${inr(S)}.`, eqs: [lin({ S: 1 }, S)], note: 'gives SP only' };
  const pr: Stmt = { text: `The ${g > 0 ? 'profit' : 'loss'} on the article is ${inr(Math.abs(S - C))}.`, eqs: [lin({ S: 1, C: -1 }, S - C)], note: `gives SP − CP only` };
  const twins: [Stmt, Stmt][] = [
    [cp, { text: `The cost price of 5 such articles is ${inr(5 * C)}.`, eqs: [lin({ C: 5 }, 5 * C)], note: 'the same cost price again' }],
    [pr, { text: `On selling 4 such articles, the total ${g > 0 ? 'profit' : 'loss'} is ${inr(4 * Math.abs(S - C))}.`, eqs: [lin({ S: 4, C: -4 }, 4 * (S - C))], note: `the same ${g > 0 ? 'profit' : 'loss'} per article again` }],
  ];
  return {
    family: 'profit',
    intro: 'A shopkeeper sells an article.',
    question: `What is the ${g > 0 ? 'profit' : 'loss'} percentage on the article?`,
    target: g > 0 ? [T(100, { S: 1, C: -1 }), T(-100)] : [T(100), T(-100, { S: 1, C: -1 })],
    answer: `${Math.abs(g)}%`,
    alone,
    partials: [cp, sp, pr],
    twins,
  };
}

const TRIPLES: [number, number, number][] = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
  [20, 21, 29],
  [9, 40, 41],
];

/** Number of distinct areas among positive integer (l, b) with l² + b² = D². */
function diagAreas(D: number): number {
  const s = new Set<number>();
  for (let l = 1; l < D; l++) {
    const b = Math.sqrt(D * D - l * l);
    if (isInt(b)) s.add(l * b);
  }
  return s.size;
}

function rectangle(rng: Rng, d: Difficulty): Inst | null {
  const r = rank[d];
  let Lg: number;
  let Bg: number;
  let Dg = 0;
  if (r >= 2 && rng.chance(0.6)) {
    const [p, q, h] = rng.pick(TRIPLES);
    const k = rng.int(1, Math.floor(60 / h));
    Lg = q * k;
    Bg = p * k;
    Dg = h * k;
  } else {
    Lg = rng.int(8, 60);
    Bg = rng.int(4, Lg - 2);
  }
  if (Lg <= Bg) return null;
  const area = Lg * Bg;

  const alone: Stmt[] = [];
  const rate = rng.pick([12, 15, 18, 20, 25, 30, 40]);
  alone.push({ text: `The cost of flooring the field at ₹${rate} per sq m is ${inr(rate * area)}.`, eqs: [eq([T(rate, { L: 1, B: 1 })], rate * area)], note: `area = ${indian(rate * area)} ÷ ${rate}` });
  const tile = gcd(Lg, Bg);
  if (tile >= 2) {
    const tsz = rng.pick([...Array(tile).keys()].map((i) => i + 1).filter((x) => x >= 2 && tile % x === 0));
    alone.push({ text: `The field can be exactly covered by ${indian(area / (tsz * tsz))} square tiles of side ${tsz} m, with no gaps or overlaps.`, eqs: [eq([T(1, { L: 1, B: 1 })], area)], note: `area = ${indian(area / (tsz * tsz))} × ${tsz}²` });
  }

  const per: Stmt = { text: `The perimeter of the field is ${2 * (Lg + Bg)} m.`, eqs: [lin({ L: 2, B: 2 }, 2 * (Lg + Bg))], note: `l + b = ${Lg + Bg}` };
  const partials: Stmt[] = [per, { text: `The length of the field is ${Lg - Bg} m more than its breadth.`, eqs: [lin({ L: 1, B: -1 }, Lg - Bg)], note: `l − b = ${Lg - Bg}` }];
  const rat = smallRatio(Lg, Bg, 20);
  if (rat) partials.push({ text: `The length and breadth of the field are in the ratio ${rat[0]} : ${rat[1]}.`, eqs: [lin({ L: rat[1], B: -rat[0] }, 0)], note: `l : b = ${rat[0]} : ${rat[1]}` });
  if (Dg && diagAreas(Dg) >= 2) partials.push({ text: `The diagonal of the field is ${Dg} m.`, eqs: [eq([T(1, { L: 2 }), T(1, { B: 2 })], Dg * Dg)], note: `l² + b² = ${Dg * Dg}` });

  const twins: [Stmt, Stmt][] = [];
  const fr = rng.pick([10, 12, 15, 20, 25]);
  twins.push([per, { text: `Fencing the field all round at ₹${fr} per metre costs ${inr(fr * 2 * (Lg + Bg))}.`, eqs: [lin({ L: 2 * fr, B: 2 * fr }, 2 * fr * (Lg + Bg))], note: 'gives the perimeter again' }]);
  if (rat) {
    const x = (100 * Bg) / Lg;
    if (isInt(x)) twins.push([partials[2], { text: `The breadth of the field is ${x}% of its length.`, eqs: [lin({ B: 100, L: -x }, 0)], note: `the same ratio ${rat[0]} : ${rat[1]} again` }]);
  }
  return {
    family: 'rectangle',
    intro: 'A field is in the shape of a rectangle.',
    question: 'What is the area of the field?',
    target: [T(1, { L: 1, B: 1 })],
    answer: `${indian(area)} sq m`,
    alone,
    partials,
    twins,
  };
}

const FAMILIES2: Record<Difficulty, ((rng: Rng, d: Difficulty) => Inst | null)[]> = {
  easy: [ages, profit, rectangle, interest],
  medium: [ages, work, train, interest, profit, rectangle],
  hard: [ages, work, train, interest, profit, rectangle],
  extreme: [ages, work, train, interest, profit, rectangle],
};
const FAMILIES3 = [ages, work, train];

/* ------------------------------------------------------------- pattern assembly ------------------------------------------------------------- */

const ROMAN = ['I', 'II', 'III'];

function assemble2(rng: Rng, inst: Inst, target: number): Stmt[] | null {
  const { alone, partials, twins } = inst;
  switch (target) {
    case 0:
    case 1: {
      if (!alone.length || !partials.length) return null;
      const pair = [rng.pick(alone), rng.pick(partials)];
      return target === 0 ? pair : [pair[1], pair[0]];
    }
    case 2:
      return alone.length >= 2 ? rng.shuffle(rng.sample(alone, 2)) : null;
    case 3:
      return partials.length >= 2 ? rng.sample(partials, 2) : null;
    default:
      return twins.length ? rng.shuffle(rng.pick(twins)) : null;
  }
}

function assemble3(rng: Rng, inst: Inst, target: number): Stmt[] | null {
  const { partials, twins, zLink, total, chain } = inst;
  if (!zLink || !total || !chain) return null;
  switch (target) {
    case 0:
      return partials.length >= 2 ? [...rng.sample(partials, 2), zLink] : null;
    case 1:
      return partials.length >= 2 ? [zLink, ...rng.sample(partials, 2)] : null;
    case 2:
      return partials.length >= 3 ? rng.sample(partials, 3) : null;
    case 3:
      return rng.shuffle([total, zLink, chain]);
    default: {
      const tw = twins.filter((t) => t[1].eqs.length);
      return tw.length ? rng.shuffle([...rng.pick(tw), zLink]) : null;
    }
  }
}

const NOTES2 = [
  'I alone answers the question; II alone leaves two unknowns with one relation.',
  'II alone answers the question; I alone leaves two unknowns with one relation.',
  'Each statement on its own pins down the asked value.',
  'Each statement gives one relation between two unknowns; the two different relations together fix both.',
  'The two statements carry the same information (or none about the asked value), so even together they leave the answer open.',
];
const NOTES3 = [
  'I and II are two different relations between the same two unknowns, which fixes the answer; III only brings in a third unknown, so it is useless with I or II alone.',
  'II and III are two different relations between the same two unknowns; I only brings in a third unknown.',
  'All three are different relations between the same two unknowns, so any two of them fix the answer.',
  'There are three unknowns; every pair of statements leaves one of them free, and only all three together fix the answer.',
  'Two of the statements carry the same information, so even all three give too few independent equations.',
];

export const generator = defineGenerator<QuantDataSufficiencyFacts>(META, SUBTYPES, ({ meta, seed, difficulty, subtype, rng }) => {
  const three = subtype.id === 'three-statement';
  const target = rng.int(0, 4);
  let inst: Inst | null = null;
  let stmts: Stmt[] | null = null;
  for (let attempt = 0; attempt < 3000 && !stmts; attempt++) {
    const fam = rng.pick(three ? FAMILIES3 : FAMILIES2[difficulty]);
    inst = fam(rng, difficulty);
    if (!inst) continue;
    stmts = three ? assemble3(rng, inst, target) : assemble2(rng, inst, target);
    if (stmts && new Set(stmts.map((s) => s.text)).size !== stmts.length) stmts = null;
  }
  if (!inst || !stmts) throw new Error(`${meta.name}: could not build ${subtype.id}/${difficulty} target ${target}`);

  const intro = three
    ? 'The question below is followed by three statements I, II and III. Decide which of the statements is/are sufficient to answer the question.'
    : 'The question below is followed by two statements I and II. Decide whether the data given in the statements are sufficient to answer the question.';
  const prompt = `${intro}\n\n${inst.intro ? inst.intro + ' ' : ''}**${inst.question}**\n\n${stmts.map((s, i) => `${ROMAN[i]}. ${s.text}`).join('\n\n')}`;
  const options = three ? DS3_OPTIONS : DS2_OPTIONS;
  const choices = fixedChoices([...options], target);
  const steps = [
    ...stmts.map((s, i) => `Statement ${ROMAN[i]}: ${s.note}`),
    (three ? NOTES3 : NOTES2)[target],
    ...(target === 4 ? [] : [`Answer to the question: ${inst.answer}`]),
  ];
  const q = makeQuestion(meta, seed, {
    subtype: subtype.id,
    difficulty,
    prompt,
    options: choices.options,
    answerIndex: choices.answerIndex,
    solution: {
      steps,
      shortcut: 'Count unknowns and independent equations: a statement is useful only if it adds a NEW relation; restating the same fact (sum now vs sum later, x% more efficient vs x% more time) adds nothing. Never solve fully, just check solvability.',
      trap:
        target === 4
          ? 'Two statements that look different are the same equation in disguise, so "both together" is tempting but wrong.'
          : target === 3 && three
            ? 'Each pair looks enough, but every pair leaves one unknown free; all three are needed.'
            : 'Do not assume a single relation between two unknowns is enough, and do not miss a statement that fixes the value on its own.',
    },
    tags: ['quant:data-sufficiency', `ds:${inst.family}`, `ds:${three ? 'three' : 'two'}-statement`],
    targetSeconds: targetSeconds('arithmetic', difficulty) + (three ? 30 : 0),
  });
  return { item: single(q), facts: { family: inst.family, target: inst.target, statements: stmts.map((s) => s.eqs) } };
});
