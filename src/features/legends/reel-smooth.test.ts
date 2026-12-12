// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fillerSymbols, renderBoard, showsBoard } from './motion';

const board = [['mic','vinyl','tape'],['mixer','vinyl','headphones'],['headphones','vinyl','speakers'],['tape','vinyl','mic'],['speakers','houston','mixer'],['vinyl','south-park','headphones']];
const tiles = (el:HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('.symbol-tile'));

describe('smooth reels', () => {
  it('fills a moving strip only with art that is ready', () => {
    const ready = new Set(['mic','vinyl']);
    const out = fillerSymbols(20, ['mic','tape','vinyl'], () => ['tape','mic','k-rino','vinyl'], id => ready.has(id));
    expect(out).toHaveLength(20);
    expect(new Set(out)).toEqual(ready);
  });

  it('still fills the strip from the boards in play when no art is ready yet', () => {
    const out = fillerSymbols(8, ['mic','tape'], () => ['k-rino'], () => false);
    expect(out).toHaveLength(8);
    expect(new Set(out)).toEqual(new Set(['mic','tape']));
  });

  it('marks wins on the landed tiles instead of redrawing them', () => {
    const reels = document.createElement('div');
    renderBoard(reels, board);
    const landed = tiles(reels), images = landed.map(t => t.firstElementChild);
    reels.children[5].classList.add('settle');
    landed[0].classList.add('is-supreme','glint');
    renderBoard(reels, board, ['0:1','1:1']);
    const after = tiles(reels);
    expect(after).toEqual(landed);
    expect(after.map(t => t.firstElementChild)).toEqual(images);
    expect(after.filter(t => t.classList.contains('match')).map(t => t.dataset.cell)).toEqual(['0:1','1:1']);
    expect(after[0].className).toBe('symbol-tile');
    expect(reels.classList.contains('has-wins')).toBe(true);
    expect(reels.children[5].className).toBe('reel-window settle');
  });

  it('redraws when the board on screen is a different one', () => {
    const reels = document.createElement('div');
    renderBoard(reels, board);
    const before = tiles(reels);
    const other = board.map(col => [...col]); other[2][0] = 'mic';
    expect(showsBoard(reels, other)).toBe(false);
    renderBoard(reels, other);
    expect(tiles(reels)[6]).not.toBe(before[6]);
    expect(tiles(reels)[6].dataset.symbol).toBe('mic');
    expect(showsBoard(reels, other)).toBe(true);
  });

  it('never treats a spinning strip as a settled board', () => {
    const reels = document.createElement('div');
    renderBoard(reels, board);
    reels.children[0].classList.add('spinning');
    expect(showsBoard(reels, board)).toBe(false);
  });

  it('eases the winning marquee instead of hard stepping it', () => {
    const css = readFileSync('src/features/legends/legends.css', 'utf8');
    const rule = css.match(/\.lg-winning \.marquee i\{[^}]*\}/)?.[0] ?? '';
    expect(rule).toContain('ease-in-out');
    expect(rule).not.toContain('steps(');
  });
});
