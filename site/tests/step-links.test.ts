import { describe, expect, it } from 'vitest';
import { actionLinksOf, loadData } from '../src/lib/load';
import { tasksOf } from '../src/lib/progress';
import { modeFor, stepLink, type StepMode } from '../src/lib/modes';

const data = loadData();
const links = actionLinksOf();
const pick = (c: string, has = '') => data.P.find(p => p.c === c && p.p.includes(has))!;
const link = (c: string, has: string, step: 'review' | 'enrol') => stepLink(pick(c, has), step, data.SM, links[c]);

describe('review and enrolment system links (fake data)', () => {
  const p = { c: 'x', k: 'x1' };
  const sys = { score: { url: 'https://a.edu.tw/' }, enrol: { url: 'https://b.edu.tw/' } };
  const row = (o: Partial<StepMode>): StepMode => ({ c: 'x', k: '', step: 'review', mode: 'online', extra: '', ...o });
  it('LINK-01 online with a system link gives that link', () => expect(stepLink(p, 'review', [row({})], sys)?.url).toBe('https://a.edu.tw/'));
  it('LINK-02 offline gives none', () => expect(stepLink(p, 'review', [row({ mode: 'offline' })], sys)).toBeUndefined());
  it('LINK-04 a status-query link gives none', () => expect(stepLink(p, 'enrol', [row({ step: 'enrol' })], { enrol: { url: 'https://b.edu.tw/', query: true } })).toBeUndefined());
  it('LINK-05 no row gives none', () => expect(stepLink(p, 'review', [], sys)).toBeUndefined());
  it('LINK-06 a row naming the group wins over 全部', () => {
    expect(modeFor(p, 'enrol', [row({ step: 'enrol', mode: 'online' }), row({ step: 'enrol', k: 'x1', mode: 'offline' })])?.mode).toBe('offline');
  });
});

describe('review and enrolment system links (brochures)', () => {
  it('LINK-01 師大 複查 is done online and links to its system (text/ntnu.txt:704–707)', () => {
    expect(link('ntnu', '諮商', 'review')?.url).toBe('https://enroll.itc.ntnu.edu.tw/Enroll/MsEntry');
  });
  it('LINK-02 彰師 複查 is offline: no link though the school has a system', () => {
    expect(links.ncue?.score).toBeTruthy();
    expect(link('ncue', '輔導與諮商學系碩士班', 'review')).toBeUndefined();
  });
  it('LINK-03 中原 報到 links and says what is still owed after the online step', () => {
    const p = pick('cycu');
    expect(link('cycu', '', 'enrol')).toBeTruthy();
    const t = tasksOf(data, [p], {}, { [p.k]: 'admit' }).find(t => t.id === `${p.k}|enrol`)!;
    expect(t.hint).toContain('線上完成後仍要：');
    expect(t.hint).toContain('3/30');
  });
  it('LINK-04 中正 複查 is online but its link is only a portal: no link', () => {
    expect(modeFor(pick('ccu'), 'review', data.SM)?.mode).toBe('online');
    expect(link('ccu', '', 'review')).toBeUndefined();
  });
  it('LINK-05 清大 報到 has no row: no link', () => {
    expect(modeFor(pick('nthu'), 'enrol', data.SM)).toBeUndefined();
    expect(link('nthu', '', 'enrol')).toBeUndefined();
  });
  it('LINK-06 陽明交大 教育所 報到 is offline while 神經所乙組 links', () => {
    expect(link('nycu', '教育研究所', 'enrol')).toBeUndefined();
    expect(link('nycu', '神經科學研究所碩士班乙組', 'enrol')).toBeTruthy();
  });
  it('LINK-08 臺南 報到意願登記 is done in its 招生系統 and links there; the later 報到註冊 gets no link (text/nutn.txt:1642–1656, 1698–1702)', () => {
    const p = pick('nutn', '諮商與輔導');
    expect(link('nutn', '諮商與輔導', 'enrol')?.url).toBe('https://admissions.nutn.edu.tw/graduate');
    const ts = tasksOf(data, [p], {}, { [p.k]: 'admit' });
    const first = ts.find(t => t.id === `${p.k}|enrol`)!;
    expect(first.title + first.hint).toContain('意願登記');
    expect(first.hint).not.toContain('線上完成後仍要');
  });
  it('LINK-07 every row has a known mode and online+ rows say what else is owed', () => {
    for (const m of data.SM || []) {
      expect(['online', 'online+', 'offline']).toContain(m.mode);
      if (m.mode === 'online+') expect(m.extra).not.toBe('');
    }
  });
});
