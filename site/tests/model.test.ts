import { describe, expect, it } from 'vitest';
import { loadData } from '../src/lib/load';
import { blocks, clashes, ivClashes, withSite, taipeiNow, deadlineEnd, fspan, phaseOf, seasonPos, unpubNote, sessionsOf, span, trips, type Program } from '../src/lib/model';

const data = loadData();
const sess = sessionsOf(data);
const find = (c: string, part: string) => data.P.find(p => p.c === c && p.p.includes(part))!;

describe('data', () => {
  it('loads every program with a unique stable key', () => {
    expect(data.P.length).toBe(64);
    expect(new Set(data.P.map(p => p.k)).size).toBe(data.P.length);
    for (const p of data.P) expect(p.k).toMatch(/^[a-z]+[0-9a-f]{5}$/);
  });
  it('keeps the keys used by share links from the prototype', () => {
    expect(find('ntu', '臨床').k).toBe('ntu0488c');
    expect(find('ntunhs', '諮商').k).toBe('ntunhs5cf99');
  });
  it('gives every program with a written exam at least one timetable row', () => {
    for (const p of data.P.filter(p => span(p.we))) expect(sess[p.id]?.length, p.p).toBeGreaterThan(0);
  });
  it('has every timetable date inside its program written-exam span', () => {
    for (const t of data.T) {
      const s = span(data.P[t.id].we)!;
      const d = new Date(t.d + 'T00:00:00');
      expect(d >= s[0] && d <= s[1], `${data.P[t.id].p} ${t.d}`).toBe(true);
    }
  });
});

describe('clashes', () => {
  it('CLASH-01 finds the 1/26 clash between 師大諮商 and 中原臨床', () => {
    const cl = clashes([find('ntnu', '諮商心理學組'), find('cycu', '臨床')], sess);
    expect(cl).toHaveLength(1);
    expect(cl[0].d).toBe('2027-01-26');
    expect(cl[0].unknown).toBe(false);
  });
  it('CLASH-01 finds the 1/30 clash between 台大臨床 and 北護諮商', () => {
    const cl = clashes([find('ntu', '臨床'), find('ntunhs', '諮商')], sess);
    expect(cl.map(c => c.d)).toEqual(['2027-01-30']);
  });
  it('CLASH-02 reports no clash for programs on different days', () => {
    expect(clashes([find('ntu', '臨床'), find('ntnu', '諮商心理學組')], sess)).toEqual([]);
  });
  it('CLASH-03 marks a clash as unknown when one side has no published times', () => {
    const fake: Program = { ...find('ntu', '臨床'), id: 9999, k: 'zzz00000', we: '2027-01-30' };
    const cl = clashes([find('ntunhs', '諮商'), fake], sess);
    expect(cl[0].unknown).toBe(true);
  });
  it('CLASH-03 turns a day without timetable into one 08:00–18:00 block', () => {
    const b = blocks({ ...find('ntu', '臨床'), we: '2027-02-01' }, []);
    expect(b).toEqual([{ id: find('ntu', '臨床').id, c: 'ntu', d: '2027-02-01', a: 480, b: 1080, u: true, sj: '時段未公告' }]);
  });
});

describe('same subject, same time, one school', () => {
  const ntu = data.P.filter(p => p.c === 'ntu');
  it('CLASH-04 is still a clash: only the room you sit in counts (台大簡章)', () => {
    const cl = clashes(ntu, sess);
    expect(cl.some(c => c.same && c.segs.some(s => s.split(' × ').every(x => x.includes('心理學方法'))))).toBe(true);
  });
  it('CLASH-04 marks a clash of different subjects as not the same paper', () => {
    const cl = clashes(data.P.filter(p => p.c === 'nccu'), sess);
    expect(cl.length).toBeGreaterThan(0);
    expect(cl.some(c => !c.same)).toBe(true); // 政大: different subjects at one time
  });
  it('CLASH-04 never calls an unpublished timetable the same paper', () => {
    expect(clashes(data.P.filter(p => p.c === 'utaipei'), sess).every(c => !c.same)).toBe(true);
  });
});

describe('dates', () => {
  it('formats single days and spans', () => {
    expect(fspan('2027-03-05')).toBe('3/5');
    expect(fspan('2027-03-11~2027-03-22')).toBe('3/11–3/22');
    expect(fspan('無')).toBe('無');
  });
  it('places dates on the season axis', () => {
    expect(seasonPos(new Date(2026, 10, 1))).toBe(0);
    expect(seasonPos(new Date(2030, 0, 1))).toBe(100);
  });
});

describe('search', () => {
  it('treats 台 and 臺 alike, knows everyday names and needs every word', async () => {
    const { matches } = await import('../src/lib/model');
    const { loadData } = await import('../src/lib/load');
    const P = loadData().P;
    const hit = (q: string) => P.filter(p => matches(p, q)).map(p => p.c);
    for (const q of ['臺大', '台大', '台灣大學', '臺灣大學', 'NTU']) expect(hit(q), q).toContain('ntu');
    expect(new Set(hit('臺大 臨床'))).toEqual(new Set(['ntu']));
    expect(hit('北市大')).toContain('utaipei');
    expect(hit('高師大')).toContain('nknu');
    expect(hit('台師大')).toContain('ntnu');
    expect(hit('  ')).toHaveLength(P.length);
    expect(hit('不存在的學校')).toHaveLength(0);
  });
});

describe('upcoming events', () => {
  it('moves from registration to tickets, exams and results as the season goes on', async () => {
    const { upcomingEvents } = await import('../src/lib/model');
    const at = (s: string) => upcomingEvents(data, new Date(s));
    expect(at('2026-12-01T09:00:00')[0].kind).toBe('deadline');
    const jan = at('2027-01-05T09:00:00');
    expect(jan.some(e => e.label === '列印准考證')).toBe(true);
    expect(jan.some(e => e.kind === 'exam')).toBe(true);
    expect(jan.every(e => +e.until >= +new Date('2027-01-05T09:00:00'))).toBe(true);
    expect(jan.some(e => e.s === '成大' && e.label === '網路報名截止')).toBe(false);
    const apr = at('2027-04-01T09:00:00');
    expect(apr.every(e => e.kind === 'result' || e.kind === 'after' || e.kind === 'exam')).toBe(true);
    for (let i = 1; i < jan.length; i++) expect(+jan[i].day).toBeGreaterThanOrEqual(+jan[i - 1].day);
  });
  it('limits exams and results to the chosen programs but keeps their school dates', async () => {
    const { upcomingEvents } = await import('../src/lib/model');
    const one = data.P.find(p => p.c === 'ntnu')!;
    const ev = upcomingEvents(data, new Date('2026-12-10T00:00:00'), new Set([one.k]));
    expect(ev.length).toBeGreaterThan(0);
    expect(ev.every(e => e.c === 'ntnu')).toBe(true);
    expect(ev.some(e => e.label === '列印准考證')).toBe(true);
  });
});

describe('phaseOf', () => {
  const data = loadData();
  it('is registration while many programs still take applications', () => {
    expect(phaseOf(data, new Date(2026, 11, 5, 9)).phase).toBe('reg');
  });
  it('moves to exams once most registration has closed, naming the next exam', () => {
    const r = phaseOf(data, new Date(2027, 0, 20, 9));
    expect(r.phase).toBe('exam');
    expect(r.examsAhead).toBeGreaterThan(0);
    expect(r.firstExam! >= new Date(2027, 0, 20)).toBe(true);
  });
  it('ends with results after the last written exam', () => {
    expect(phaseOf(data, new Date(2027, 3, 1, 9)).phase).toBe('result');
  });
  it('HOME-03 exams lead only while 10 or more groups still sit them', () => {
    expect(phaseOf(data, new Date(2027, 2, 6, 10)).phase).toBe('exam');
    const r = phaseOf(data, new Date(2027, 2, 7, 10));
    expect(r.phase).toBe('result');
    expect(r.examsAhead).toBe(4);
  });
  it('HOME-05 counts the groups whose final results are out', () => {
    const r = phaseOf(data, new Date(2027, 2, 20, 10));
    expect(r.released).toBeGreaterThan(0);
    expect(r.released).toBeLessThan(data.P.length);
    expect(phaseOf(data, new Date(2026, 11, 12, 10)).released).toBe(0);
  });
});

describe('trips', () => {
  const data = loadData(), sess = sessionsOf(data);
  const find = (c: string, s: string) => data.P.find(p => p.c === c && p.p.includes(s))!;
  it('flags the same-day exams in 花蓮 and 嘉義 with only 40 minutes between them', () => {
    const t = trips([find('ndhu', '諮商心理學組'), find('ncyu', '乙組（諮商心理組）')], sess);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ d: '2027-02-20', kind: 'same', gap: 40, cities: ['花蓮', '嘉義'] });
    expect(t[0].fix).toBeUndefined(); // 東華's Taipei site does not help: 嘉大 only tests in 嘉義
  });
  it('flags consecutive exam days in different regions', () => {
    const t = trips([find('ntnu', '諮商心理學組'), find('ccu', '臨床')], sess);
    expect(t.map(x => [x.kind, x.d, x.d2])).toEqual([['next', '2027-01-26', '2027-01-27']]);
    // 中正 also tests in Taipei (政大): picking that 考區 removes the trip
    expect(t[0].fix).toEqual([{ id: find('ccu', '臨床').id, city: '台北' }]);
  });
  it('stays quiet for schools in the same metro area', () => {
    expect(trips([find('ntu', '臨床'), find('ntnu', '諮商心理學組')], sess)).toEqual([]);
  });
});

describe('exam sites', () => {
  const data = loadData();
  it('has a row for every program and lists the main campus first', () => {
    const ntu = data.P.find(p => p.c === 'ntu' && p.p.includes('臨床'))!;
    expect(ntu.ws.map(w => w.city)).toEqual(['台北', '台南']);
    expect(data.P.filter(p => span(p.we)).every(p => p.ws.length >= 1)).toBe(true);
  });
});

describe('chosen 考區', () => {
  const a = data.P.find(p => p.k === 'ncku08375')!, b = data.P.find(p => p.k === 'nthu6487f')!;
  it('suggests the other 考區 while none is chosen', () => {
    expect(trips([a, b], sess).some(t => t.fix?.some(f => f.city === '台北'))).toBe(true);
  });
  it('drops the trip once the suggested 考區 is chosen, and keeps it for the main campus', () => {
    expect(trips([withSite(a, '台北'), b], sess).filter(t => t.kind === 'next' || t.kind === 'same').some(t => t.ids.includes(a.id) && t.ids.includes(b.id))).toBe(false);
    const kept = trips([withSite(a, a.ws[0].city), b], sess);
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.every(t => !t.fix)).toBe(true);
  });
  it('ignores a city the brochure does not offer', () => {
    expect(withSite(a, '火星')).toBe(a);
  });
});

describe('Taiwan time', () => {
  it('reads the wall clock in Taiwan whatever the browser time zone', () => {
    const t = taipeiNow(new Date('2026-12-08T09:30:00Z')); // 17:30 in Taipei
    expect([t.getDate(), t.getHours(), t.getMinutes()]).toEqual([8, 17, 30]);
  });
  it('closes a 17:00 cutoff at 17:00 Taiwan time', () => {
    const end = deadlineEnd('2026-12-08 17:00')!;
    expect(+taipeiNow(new Date('2026-12-08T08:59:00Z')) <= +end).toBe(true);
    expect(+taipeiNow(new Date('2026-12-08T09:01:00Z')) <= +end).toBe(false);
  });
  it('stays right across a summer-time switch in the visitor\'s zone (run with TZ=America/New_York)', () => {
    const t = taipeiNow(new Date('2027-03-14T06:30:00Z')); // 14:30 in Taipei, the day New York moves its clocks
    expect([t.getMonth() + 1, t.getDate(), t.getHours(), t.getMinutes()]).toEqual([3, 14, 14, 30]);
    const end = deadlineEnd('2027-03-14 15:00')!;
    expect(+taipeiNow(new Date('2027-03-14T06:59:00Z')) <= +end).toBe(true);
    expect(+taipeiNow(new Date('2027-03-14T07:01:00Z')) <= +end).toBe(false);
  });
});

describe('interview clashes', () => {
  const ivOf = (c: string, k: string) => data.P.find(p => p.c === c && p.p.includes(k))!;
  it('CLASH-06 flags two interviews the same day in two cities', () => {
    const a = ivOf('nthu', '甲組'), b = ivOf('ntu', '臨床'); // 3/12 新竹 and 3/12 台北
    const c = ivClashes([a, b]);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ d: '2027-03-12', kind: 'iv', far: true });
  });
  it("CLASH-06 flags an interview on another school's written-exam day", () => {
    const a = data.P.find(p => p.c === 'fju' && p.iv.startsWith('2027-02-20'))!;
    const b = data.P.find(p => p.c === 'ncyu' && p.we.includes('2027-02-20'))!;
    expect(ivClashes([a, b]).some(c => c.kind === 'exam' && c.far && c.d === '2027-02-20')).toBe(true);
  });
  it('CLASH-06 treats an interview date range as a possible clash, once per pair', () => {
    const r = ivOf('ncku', '行為醫學'), b = ivOf('ntu', '臨床');
    const c = ivClashes([r, b]);
    expect(c).toHaveLength(1);
    expect(c[0].kind).toBe('range');
  });
  it('CLASH-06 checks one school\'s interview against its own written exam (屏大 2/1)', () => {
    const c = ivClashes([ivOf('nptu', '教育心理組'), ivOf('nptu', '諮商與輔導組')]);
    expect(c.some(x => x.kind === 'exam' && x.d === '2027-02-01')).toBe(true);
  });
  it('CLASH-06 is quiet for programs without interviews', () => {
    expect(ivClashes(data.P.filter(p => !span(p.iv)))).toEqual([]);
  });
});

describe('schools whose brochure lets one sitting count for several groups', () => {
  it('CLASH-05 does not call 佛光\'s common 心理學 paper a clash (志願序)', () => {
    expect(clashes(data.P.filter(p => p.c === 'fgu'), sess)).toEqual([]);
  });
  it('CLASH-05 treats 市北\'s rough range without a timetable as unknown', () => {
    const cl = clashes(data.P.filter(p => p.c === 'utaipei'), sess);
    expect(cl.length).toBeGreaterThan(0);
    expect(cl.every(c => c.unknown && !c.diff && !c.same)).toBe(true);
  });
});

describe('registration state', () => {
  it('tells a window that has not opened from one that is open or closed', async () => {
    const { regState, isAccountStep, accountNote } = await import('../src/lib/model');
    const r = { st: '2027-01-06 09:00', en: '2027-02-23 17:00' };
    expect(regState(r, new Date(2026, 11, 5, 12))).toBe('soon');
    expect(regState(r, new Date(2027, 0, 6, 9, 0))).toBe('open');
    expect(regState(r, new Date(2027, 1, 23, 17, 1))).toBe('closed');
    expect(regState(undefined, new Date())).toBe('none');
    const pay = (c: string) => data.D.find(d => d.c === c && d.ev === 'payment')!;
    expect(isAccountStep(pay('nccu'))).toBe(true); // 12:00 取得繳費帳號, before the 15:00 form cutoff
    expect(isAccountStep(pay('ccu'))).toBe(false);
    expect(accountNote(pay('ccu'))).toContain('取號至16:00');
  });
  it('counts 銘傳 as not yet open on 12/5', async () => {
    const { phaseOf } = await import('../src/lib/model');
    const ph = phaseOf(data, new Date(2026, 11, 5, 12));
    expect(ph.soon).toBeGreaterThan(0);
    expect(ph.openNow + ph.soon).toBe(ph.open);
  });
});

describe('unpubNote', () => {
  it('HOME-07 says 仍未公告 once the estimated month is over, and keeps notes without an estimate', () => {
    const at = new Date(2027, 0, 1, 10);
    expect(unpubNote(['文化', '預計 12 月下旬', '2026-12'], at)).toBe('仍未公告');
    expect(unpubNote(['亞洲', '預計 1 月初', '2027-01'], at)).toBe('預計 1 月初');
    expect(unpubNote(['東吳', '報名時程調整，另行公告', ''], at)).toBe('報名時程調整，另行公告');
    expect(unpubNote(['文化', '預計 12 月下旬', '2026-12'], new Date(2026, 11, 31, 23, 59))).toBe('預計 12 月下旬');
  });
});
