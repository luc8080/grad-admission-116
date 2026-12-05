// Registration fees as numbers, read from the verified fee text in program_requirements.csv.
// base = paid at registration; second = paid only if invited to the interview/second stage; note = discounts, refunds.
export interface Fee { base: number; second: number; note: string }

const num = (s: string) => +s.replace(/,/g, '');
export function parseFee(text: string): Fee | null {
  const t = (text || '').replace(/\s+/g, '').replace(/（/g, '(').replace(/）/g, ')'); // load.ts turns (複試) into （複試）
  if (!t) return null;
  const first = /初試(\d[\d,]*)元/.exec(t) || /^(\d[\d,]*)元/.exec(t);
  if (!first) return null;
  const base = num(first[1]);
  // A second-stage fee counts only when charged separately ("另繳", "複試…元"); "不另收/不收/無須" or one bundled total mean none.
  let second = 0;
  if (!/基本費/.test(t)) {
    const m = /(?:複試|面試|口試)(?:\((?:複試)\))?(?:報名)?費?(\d[\d,]*)元/.exec(t);
    if (m && !/(不另收|不收|無須繳交)/.test(t)) second = num(m[1]);
  }
  // Discounts and refunds only, in the brochure's words (校友價、甄試考生免繳、第二組起退費…).
  const parts = text.split(/[；;]/).flatMap(x => [x.replace(/（[^）]*）/g, ''), ...(x.match(/（([^）]*)）/g) || []).map(y => y.slice(1, -1))]);
  const note = parts.map(x => x.trim()).filter(x => /免|減|退費|校友/.test(x) && !/^(複試|面試|口試)不/.test(x)).join('；');
  return { base, second, note };
}
