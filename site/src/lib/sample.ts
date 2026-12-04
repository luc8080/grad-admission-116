import type { Data } from './model';

const SAMPLE: [string, string][] = [['ntu', '臨床'], ['ntunhs', '諮商'], ['ntnu', '諮商心理學組'], ['cycu', '臨床']];
/** Program keys of the sample list shown before a visitor builds their own. */
export const sampleKeysOf = (data: Data) =>
  SAMPLE.map(([c, k]) => data.P.find(p => p.c === c && p.p.includes(k))?.k).filter((k): k is string => !!k);
