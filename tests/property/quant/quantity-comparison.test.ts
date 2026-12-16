import { describeGenerator } from '../../helpers/harness';
import { generator, QC_OPTIONS, wordValues, type QSpec, type QuantityComparisonFacts } from '../../../src/content/generators/quant/quantity-comparison';
import { verify } from '../../../src/content/verify/quant/quantity-comparison';
import type { GenResult } from '../../../src/content/generators/types';

function specProblems(s: QSpec): string[] {
  const out: string[] = [];
  if (s.kind === 'quad') {
    if (s.eq.a <= 0 || s.eq.a > 40 || Math.abs(s.eq.b) > 200 || Math.abs(s.eq.c) > 8200) out.push(`unrealistic quadratic ${JSON.stringify(s.eq)}`);
    return out;
  }
  if (s.kind === 'num') return out;
  const w = s.w;
  for (const v of wordValues(w)) {
    const x = v.p / v.q;
    if (!(x > 0) || !Number.isInteger(x)) out.push(`${w.k}: non-integer or non-positive value ${x}`);
    if (w.k.startsWith('ages') && x > 100) out.push(`${w.k}: age ${x}`);
    if (w.k.startsWith('train') && (x < 20 || x > 160)) out.push(`${w.k}: speed ${x}`);
    if (/^(pl|si|ci|part)/.test(w.k) && (x < 300 || x > 100000)) out.push(`${w.k}: money ${x}`);
  }
  if (w.k === 'train-man' && 'w' in w && w.w > 20) out.push('walker too fast');
  return out;
}

function sanity(res: GenResult<QuantityComparisonFacts>): string[] {
  const q = res.item.questions[0];
  const out: string[] = [];
  if (JSON.stringify(q.options) !== JSON.stringify(QC_OPTIONS)) out.push('options not in the fixed exam order');
  out.push(...specProblems(res.facts.q1), ...specProblems(res.facts.q2));
  if (res.facts.q1.kind === 'word' && res.facts.q2.kind === 'word' && res.facts.q1.w.k === res.facts.q2.w.k) out.push('both quantities use the same word problem kind');
  return out;
}

describeGenerator(generator, { verify, sanity });
