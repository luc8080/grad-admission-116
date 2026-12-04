// Correction reports from the site form → GitHub issue. Pure functions, shared by the form and the Pages Function.

export interface ReportInput { program: string; wrong: string; source: string; website?: string; token?: string }
export type ReportCheck = { ok: true; value: Required<Pick<ReportInput, 'program' | 'wrong' | 'source'>> } | { ok: false; field: 'program' | 'wrong' | 'source' | 'spam'; error: string };

export const WRONG_MIN = 10, WRONG_MAX = 2000;
/** Official sources only: https on a Taiwanese school or government domain. */
export const OFFICIAL = /^https:\/\/([a-z0-9-]+\.)+(edu|gov)\.tw(\/\S*)?$/i;

const clean = (v: unknown) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim() : '');

export function validateReport(input: Partial<ReportInput>): ReportCheck {
  // The honeypot field is hidden from people; anything in it means a bot filled the form.
  if (clean(input.website)) return { ok: false, field: 'spam', error: '無法送出' };
  const program = clean(input.program).slice(0, 120);
  const wrong = clean(input.wrong);
  const source = clean(input.source);
  if (!program) return { ok: false, field: 'program', error: '請選擇學校與系所組' };
  if (wrong.length < WRONG_MIN) return { ok: false, field: 'wrong', error: `請說明哪裡有誤（至少 ${WRONG_MIN} 字）` };
  if (wrong.length > WRONG_MAX) return { ok: false, field: 'wrong', error: `說明請在 ${WRONG_MAX} 字以內` };
  if (!OFFICIAL.test(source)) return { ok: false, field: 'source', error: '請提供學校或政府機關的官方網址（https，網域結尾為 .edu.tw 或 .gov.tw）' };
  return { ok: true, value: { program, wrong, source } };
}

/** Neutralise markdown/HTML that could mention people, embed images or break the issue layout. */
export function safeText(s: string) {
  return s
    .replace(/<[^>]*>/g, '')
    .replace(/@/g, '＠')
    .replace(/!\[/g, '![​')
    .replace(/^(#{1,6}\s)/gm, '\\$1');
}

export function issueTitle(v: { program: string }) {
  return `[更正] ${safeText(v.program).replace(/\s+/g, ' ').slice(0, 80)}`;
}

export function issueBody(v: { program: string; wrong: string; source: string }) {
  return [
    '### 學校與系所組', safeText(v.program), '',
    '### 哪裡有誤', safeText(v.wrong), '',
    '### 官方來源', `<${v.source.replace(/[<>`\s]/g, c => encodeURIComponent(c))}>`, '',
    '---', '經由網站回報表單送出。未記錄送出者的任何資訊。',
  ].join('\n');
}
