import { describeGenerator } from '../../helpers/harness';
import { DS2_OPTIONS, DS3_OPTIONS, generator, type QuantDataSufficiencyFacts } from '../../../src/content/generators/quant/quant-data-sufficiency';
import { verify } from '../../../src/content/verify/quant/quant-data-sufficiency';
import type { GenResult } from '../../../src/content/generators/types';

function sanity(res: GenResult<QuantDataSufficiencyFacts>): string[] {
  const out: string[] = [];
  const q = res.item.questions[0];
  const n = res.facts.statements.length;
  const want = n === 3 ? DS3_OPTIONS : DS2_OPTIONS;
  if (JSON.stringify(q.options) !== JSON.stringify(want)) out.push('options not in the fixed exam order');
  if ((q.subtype === 'three-statement') !== (n === 3)) out.push(`statement count ${n} for ${q.subtype}`);
  for (const r of ['I. ', 'II. ', ...(n === 3 ? ['III. '] : [])]) if (!q.prompt.includes(`\n\n${r}`)) out.push(`statement ${r} missing`);
  // every number in the prompt is a sensible size (no ₹0, no 7-digit ages)
  for (const m of q.prompt.matchAll(/₹([\d,]+)/g)) {
    const v = Number(m[1].replace(/,/g, ''));
    if (!(v > 0) || v > 10000000) out.push(`odd amount ₹${m[1]}`);
  }
  return out;
}

describeGenerator(generator, { verify, sanity });
