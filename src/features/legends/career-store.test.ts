import { describe, expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { ARTISTS } from './config';
import { PAGE_SIZE, houstonDay, loadCareer, type Page } from './career-store';

const id = ARTISTS[0].id;
const row = (n: number) => ({ created_at: new Date(Date.UTC(2026, 11, 1, 18, 0, n)).toISOString(), xp: 100, wins: [{ type: 'unity', cells: ['0:0'] }], board: [[id, 'vinyl', 'vinyl']] });
const server = (count: number) => {
  const rows = Array.from({ length: count }, (_, i) => row(i));
  return { rows, page: vi.fn<Page>(async (after, limit) => rows.filter(r => !after || r.created_at > after).slice(0, limit)) };
};
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, m }; };
const total = (c: { days: Record<string, { spins: number }> }) => Object.values(c.days).reduce((n, d) => n + d.spins, 0);

describe('loading a career', () => {
  it('uses the Houston date, in winter and summer', () => {
    expect(houstonDay('2026-12-22T05:59:00Z')).toBe('2026-12-21');
    expect(houstonDay('2026-12-22T06:00:00Z')).toBe('2026-12-22');
    expect(houstonDay('2026-07-04T04:59:00Z')).toBe('2026-07-03');
  });
  it('reads every page', async () => {
    const s = server(PAGE_SIZE + 5);
    expect(total(await loadCareer('u', s.page, memory()))).toBe(PAGE_SIZE + 5);
    expect(s.page).toHaveBeenCalledTimes(2);
  });
  it('counts each spin once across visits', async () => {
    const s = server(3), store = memory();
    await loadCareer('u', s.page, store);
    s.rows.push(row(10));
    expect(total(await loadCareer('u', s.page, store))).toBe(4);
    expect(total(await loadCareer('u', s.page, store))).toBe(4);
    expect(s.page.mock.calls[1][0]).toBe(row(2).created_at);
  });
  it('keeps players on one browser apart', async () => {
    const store = memory(); await loadCareer('a', server(3).page, store);
    expect(total(await loadCareer('b', server(1).page, store))).toBe(1);
  });
  it('starts over from a damaged or missing store', async () => {
    const store = memory(); store.setItem('spc-legends-career:u', '{broken');
    expect(total(await loadCareer('u', server(2).page, store))).toBe(2);
    expect(total(await loadCareer('u', server(2).page, null))).toBe(2);
  });
  it('passes a failed read on, and saves nothing from it', async () => {
    const store = memory();
    await expect(loadCareer('u', async () => { throw new Error('offline'); }, store)).rejects.toThrow('offline');
    expect(store.m.size).toBe(0);
  });
});
