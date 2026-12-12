import { describe, expect, it } from 'vitest';
import { HIT_STEP_MS, hitSchedule } from './hits';
import { XP_TABLE } from './config';
import { validateBoard } from './engine';
import { symbolUrl } from './motion';
import { VINYL_CONTROL_CELL, vinylPreviewOutcome } from './signature-fixtures';
import { VINYL_ART, VINYL_GEOMETRY, VINYL_PLANE, discMatrix, projectDisc } from './vinyl-art';
import { VINYL_SPIN_MS } from './vinyl-spin';

/** Apply a CSS matrix3d string to a point of the flat plane, as the browser does. */
function apply(matrix: string, x: number, y: number) {
  const m = matrix.slice(9, -1).split(',').map(Number);
  const w = m[3] * x + m[7] * y + m[15];
  return [(m[0] * x + m[4] * y + m[12]) / w, (m[1] * x + m[5] * y + m[13]) / w];
}

describe('Texas Vinyl', () => {
  it('shows the South Park Coalition record wherever the symbol is drawn', () => {
    expect(symbolUrl('vinyl')).toBe(VINYL_ART.rest);
    expect(symbolUrl('vinyl')).not.toContain('/symbols/vinyl.webp');
    expect(symbolUrl('mic')).toBe('/games/spc-legends/symbols/mic.webp');
  });
  it('turns about the spindle in the same projection the logo was baked with', () => {
    const half = VINYL_PLANE / 2;
    const centre = apply(discMatrix(), half, half);
    expect(centre[0]).toBeCloseTo(VINYL_GEOMETRY.cx, 2);
    expect(centre[1]).toBeCloseTo(VINYL_GEOMETRY.cy, 2);
    for (const [u, v] of [[140, 0], [0, -140], [-90, 300], [360, 40]]) {
      const [x, y] = apply(discMatrix(), half + u, half + v), [px, py] = projectDisc(u, v);
      expect(x).toBeCloseTo(px, 2);
      expect(y).toBeCloseTo(py, 2);
    }
  });
  it('finishes its turn inside one win step, even on the last reel of a line', () => {
    const { wins } = vinylPreviewOutcome();
    const latest = Math.max(...hitSchedule(wins).flatMap(step => step.cells.map(cell => cell.delay)));
    expect(latest + VINYL_SPIN_MS).toBeLessThan(HIT_STEP_MS);
    expect(5 * 95 + VINYL_SPIN_MS).toBeLessThan(HIT_STEP_MS);
  });
  it('preview board is one four of a kind line, with a lone record that wins nothing', () => {
    const { board, wins, xp, hitCells } = vinylPreviewOutcome();
    expect(validateBoard(board)).toBe(true);
    expect(wins).toHaveLength(1);
    expect(wins[0]).toMatchObject({ type: 'line', symbol: 'vinyl', count: 4, payline: 1, cells: ['0:1', '1:1', '2:1', '3:1'] });
    expect(xp).toBe(wins[0].xp);
    const [col, row] = VINYL_CONTROL_CELL.split(':').map(Number);
    expect(board[col][row]).toBe('vinyl');
    expect(hitCells).not.toContain(VINYL_CONTROL_CELL);
    expect(XP_TABLE).toBeDefined();
  });
});
