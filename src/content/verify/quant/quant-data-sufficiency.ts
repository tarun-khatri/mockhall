/**
 * Independent verifier for quant.quant-data-sufficiency. Ignores the generator's roles: for every subset of the
 * statements it searches the whole domain of the unknowns (positive integers in generous ranges), collects every
 * value of the asked quantity consistent with that subset, and calls the subset sufficient iff exactly one value
 * survives. The answer option is then derived from the sufficiency pattern.
 */
import type { GenResult } from '../../generators/types';
import type { Eq, FamilyId, QuantDataSufficiencyFacts, Term } from '../../generators/quant/quant-data-sufficiency';

const DS2 = [
  'The data in statement I alone are sufficient to answer the question, while the data in statement II alone are not sufficient',
  'The data in statement II alone are sufficient to answer the question, while the data in statement I alone are not sufficient',
  'The data either in statement I alone or in statement II alone are sufficient to answer the question',
  'The data in both the statements I and II together are necessary to answer the question',
  'The data in both the statements I and II together are not sufficient to answer the question',
];
const DS3 = [
  'Only statements I and II together are sufficient',
  'Only statements II and III together are sufficient',
  'Any two of the three statements together are sufficient',
  'All three statements I, II and III together are necessary',
  'Even all three statements together are not sufficient',
];

interface Dom {
  lo: number;
  hi: number;
  step: number;
}
const DOMAINS: Record<FamilyId, Record<string, Dom>> = {
  ages: { A: { lo: 1, hi: 100, step: 1 }, B: { lo: 1, hi: 100, step: 1 }, C: { lo: 1, hi: 100, step: 1 } },
  work: { A: { lo: 1, hi: 400, step: 1 }, B: { lo: 1, hi: 400, step: 1 }, C: { lo: 1, hi: 400, step: 1 } },
  train: { V: { lo: 1, hi: 250, step: 1 }, L: { lo: 1, hi: 2000, step: 1 }, M: { lo: 1, hi: 4000, step: 1 } },
  interest: { P: { lo: 1, hi: 300000, step: 1 }, R: { lo: 1, hi: 40, step: 1 } },
  profit: { C: { lo: 10, hi: 10000, step: 10 }, S: { lo: 10, hi: 20000, step: 10 } },
  rectangle: { L: { lo: 1, hi: 400, step: 1 }, B: { lo: 1, hi: 400, step: 1 } },
};

/* exact rational on safe integers */
function g(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
interface R {
  n: number;
  d: number;
}
function mk(n: number, d: number): R {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d === 0) throw new Error(`unsafe rational ${n}/${d}`);
  const k = g(n, d) || 1;
  return d < 0 ? { n: -n / k, d: -d / k } : { n: n / k, d: d / k };
}
const radd = (a: R, b: R) => mk(a.n * b.d + b.n * a.d, a.d * b.d);

function termVal(t: Term, env: Record<string, number>): R {
  let n = t.c;
  let d = 1;
  for (const [v, e] of Object.entries(t.pow)) {
    const x = env[v];
    if (e > 0) for (let i = 0; i < e; i++) n *= x;
    else for (let i = 0; i < -e; i++) d *= x;
  }
  return mk(n, d);
}
const exprVal = (ts: Term[], env: Record<string, number>) => ts.reduce((s, t) => radd(s, termVal(t, env)), mk(0, 1));
const holds = (e: Eq, env: Record<string, number>) => {
  const v = exprVal(e.terms, env);
  return v.n * e.kd === e.kn * v.d;
};
const varsOf = (ts: Term[]) => new Set(ts.flatMap((t) => Object.keys(t.pow)));

/** Try to solve e for variable x (all other vars bound) when x appears with a single exponent of 1 or −1. */
function solveFor(e: Eq, x: string, env: Record<string, number>): number[] | null {
  const exps = new Set(e.terms.filter((t) => t.pow[x]).map((t) => t.pow[x]));
  if (exps.size !== 1) return null;
  const ex = [...exps][0];
  if (ex !== 1 && ex !== -1) return null;
  let coef = mk(0, 1);
  let rest = mk(0, 1);
  for (const t of e.terms) {
    if (t.pow[x]) {
      const { [x]: _, ...others } = t.pow;
      void _;
      coef = radd(coef, termVal({ c: t.c, pow: others }, env));
    } else rest = radd(rest, termVal(t, env));
  }
  // coef · x^ex = k − rest
  const rhs = radd(mk(e.kn, e.kd), mk(-rest.n, rest.d));
  if (coef.n === 0) return rhs.n === 0 ? null : [];
  let val = mk(rhs.n * coef.d, rhs.d * coef.n); // x^ex
  if (ex === -1) {
    if (val.n === 0) return [];
    val = mk(val.d, val.n);
  }
  return val.d === 1 ? [val.n] : [];
}

/** Values of the target consistent with the equations; stops early once two distinct values are seen. */
function targetValues(family: FamilyId, target: Term[], eqs: Eq[]): Set<string> {
  const dom = DOMAINS[family];
  const size = (v: string) => (dom[v].hi - dom[v].lo) / dom[v].step;
  // Smallest domains first; the largest is solved for directly when an equation is linear in it.
  const order = [...new Set([...varsOf(target), ...eqs.flatMap((e) => [...varsOf(e.terms)])])].sort((a, b) => size(a) - size(b));
  const boundAt = order.map((_, i) => eqs.filter((e) => [...varsOf(e.terms)].every((v) => order.indexOf(v) <= i) && [...varsOf(e.terms)].some((v) => order.indexOf(v) === i)));
  const constEqs = eqs.filter((e) => varsOf(e.terms).size === 0);
  const found = new Set<string>();
  const env: Record<string, number> = {};
  if (constEqs.some((e) => !holds(e, env))) return found;
  const inDom = (v: string, x: number) => x >= dom[v].lo && x <= dom[v].hi && (x - dom[v].lo) % dom[v].step === 0;

  const rec = (i: number): void => {
    if (found.size >= 2) return;
    if (i === order.length) {
      const t = exprVal(target, env);
      found.add(`${t.n}/${t.d}`);
      return;
    }
    const v = order[i];
    const check = () => boundAt[i].every((e) => holds(e, env));
    if (i === order.length - 1) {
      for (const e of boundAt[i]) {
        const sol = solveFor(e, v, env);
        if (sol === null) continue;
        for (const x of sol) {
          if (!inDom(v, x)) continue;
          env[v] = x;
          if (check()) rec(i + 1);
        }
        return;
      }
    }
    for (let x = dom[v].lo; x <= dom[v].hi; x += dom[v].step) {
      env[v] = x;
      if (check()) rec(i + 1);
      if (found.size >= 2) return;
    }
  };
  rec(0);
  return found;
}

export function verify(res: GenResult<QuantDataSufficiencyFacts>): string[] {
  const { family, target, statements } = res.facts;
  const n = statements.length;
  const suff = (mask: number): boolean => {
    const eqs = statements.filter((_, i) => mask & (1 << i)).flat();
    const vals = targetValues(family, target, eqs);
    if (vals.size === 0) throw new Error(`statements ${mask} are inconsistent`);
    return vals.size === 1;
  };
  if (n === 2) {
    const s1 = suff(1);
    const s2 = suff(2);
    if (s1 && s2) return [DS2[2]];
    if (s1) return [DS2[0]];
    if (s2) return [DS2[1]];
    return [suff(3) ? DS2[3] : DS2[4]];
  }
  if (suff(1) || suff(2) || suff(4)) throw new Error('a single statement is sufficient: no 3-statement option fits');
  const p12 = suff(3);
  const p13 = suff(5);
  const p23 = suff(6);
  if (p12 && p13 && p23) return [DS3[2]];
  if (p12 && !p13 && !p23) return [DS3[0]];
  if (p23 && !p12 && !p13) return [DS3[1]];
  if (!p12 && !p13 && !p23) return [suff(7) ? DS3[3] : DS3[4]];
  throw new Error('sufficiency pattern matches no option');
}
