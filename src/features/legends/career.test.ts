import { describe, expect, it } from 'vitest';
import { ARTISTS } from './config';
import { RANKS, RECORDS, PLAYS, dailySet, dayBefore, emptyCareer, foldSpin, goalsDone, legendOfTheDay, momentsBetween, playsIn, rankFor, recordFor, streakOf, weekOf, type Career, type CareerSpin } from './career';

const DAY = '2026-12-22', star = legendOfTheDay(DAY), other = ARTISTS.find(a => a.id !== star)!.id;
const board = (id: string) => Array.from({ length: 6 }, () => [id, 'vinyl', 'vinyl']);
const lineWin = (id: string, day = DAY): CareerSpin => ({ day, xp: 500, board: board(id), wins: [{ type: 'line', symbol: id, cells: ['0:0', '1:0', '2:0'] }] });
const miss = (day = DAY): CareerSpin => ({ day, xp: 0, board: board(other), wins: [] });
const days = (...list: string[]) => list.reduce<Career>((c, day) => foldSpin(c, miss(day)), emptyCareer()).days;

describe('ranks', () => {
  it('climb in order and use each threshold exactly', () => {
    RANKS.forEach((r, i) => {
      expect(rankFor(r.min).rank.level).toBe(i + 1);
      if (i) { expect(r.min).toBeGreaterThan(RANKS[i - 1].min); expect(rankFor(r.min - 1).rank.level).toBe(i); }
    });
  });
  it('stop at the top without a next rank', () => {
    expect(rankFor(9_999_999)).toMatchObject({ next: null, progress: 1, toGo: 0 });
  });
});

describe('gold records', () => {
  it('count a Legend once per winning spin, plus their own line', () => {
    expect(playsIn(lineWin(other))).toEqual({ [other]: PLAYS.win + PLAYS.feature });
  });
  it('double for the Legend of the Day only', () => {
    expect(playsIn(lineWin(star))).toEqual({ [star]: (PLAYS.win + PLAYS.feature) * PLAYS.starBonus });
  });
  it('add nothing on a losing spin or for a symbol that is not a Legend', () => {
    expect(playsIn(miss())).toEqual({});
    expect(playsIn(lineWin('vinyl'))).toEqual({});
  });
  it('move through gold, platinum and diamond', () => {
    expect(recordFor(49).tier).toBeNull();
    RECORDS.forEach(r => expect(recordFor(r.plays).tier?.id).toBe(r.id));
    expect(recordFor(750).next).toBeNull();
  });
});

describe('the day', () => {
  it('features every Legend once before repeating', () => {
    const run = ARTISTS.map((_, i) => legendOfTheDay(dayBefore(DAY, i)));
    expect(new Set(run).size).toBe(ARTISTS.length);
    expect(legendOfTheDay(dayBefore(DAY, ARTISTS.length))).toBe(star);
  });
  it('always sets three different goals', () => {
    for (let i = 0; i < 40; i++) expect(new Set(dailySet(dayBefore(DAY, i)).map(g => g.id)).size).toBe(3);
  });
  it('crosses a month and a year', () => expect(dayBefore('2027-01-01')).toBe('2026-12-31'));
  it('keeps a streak alive until the day is over, and breaks it on a gap', () => {
    const y = dayBefore(DAY), y2 = dayBefore(DAY, 2);
    expect(streakOf(days(y2, y), DAY)).toBe(2);
    expect(streakOf(days(y2, y, DAY), DAY)).toBe(3);
    expect(streakOf(days(y2), DAY)).toBe(0);
  });
  it('shows seven days ending today', () => {
    const week = weekOf(days(dayBefore(DAY)), DAY);
    expect(week).toHaveLength(7);
    expect(week.at(-1)).toMatchObject({ day: DAY, letter: 'T', state: 'today' });
    expect(week.at(-2)!.state).toBe('played');
    expect(week[0].state).toBe('missed');
  });
});

describe('folding spins', () => {
  it('never changes the career it was given', () => {
    const before = foldSpin(emptyCareer(), lineWin(star)), copy = structuredClone(before);
    foldSpin(before, lineWin(star));
    expect(before).toEqual(copy);
  });
  it('calls out a record once, on the spin that earns it', () => {
    let career = emptyCareer(), calls = 0;
    for (let i = 0; i < 20; i++) {
      const next = foldSpin(career, lineWin(other));
      calls += momentsBetween({ career, xp: 0 }, { career: next, xp: 0 }, DAY).filter(m => m.kind === 'record').length;
      career = next;
    }
    expect(career.plays[other]).toBe(120);
    expect(calls).toBe(1);
  });
  it('calls out a finished set once, instead of its last goal', () => {
    let career = emptyCareer(); const seen: string[] = [];
    for (let i = 0; i < 30; i++) {
      const next = foldSpin(career, { ...lineWin(star), xp: 1500, wins: [...lineWin(star).wins, { type: 'unity', cells: [] }] });
      seen.push(...momentsBetween({ career, xp: 0 }, { career: next, xp: 0 }, DAY).map(m => m.kind).filter(k => k === 'goal' || k === 'set'));
      career = next;
    }
    expect(goalsDone(DAY, career.days[DAY])).toBe(3);
    expect(seen.filter(k => k === 'set')).toHaveLength(1);
    expect(seen.at(-1)).toBe('set');
  });
});
