import { describe, expect, it } from 'vitest';
import { BEAT_MS, BRAKE_MS, RECOIL, SPEED, TEASE_MS, cameraKeyframes, contactTimes, deckCamera, projectDeck, reelKeyframes, reelPlan } from './reel-motion';
import { plainPreviewOutcome } from './signature-fixtures';
import { validateBoard } from './engine';

const y = (frame:{transform:string}) => Number(frame.transform.match(/translate3d\(0,(-?[\d.]+)px/)![1]);

describe('regular reel motion', () => {
  it('lands six reels 312.5 ms apart with the first between 620 and 750 ms', () => {
    const t = contactTimes();
    expect(t).toHaveLength(6);
    expect(t[0]).toBeGreaterThanOrEqual(620);
    expect(t[0]).toBeLessThanOrEqual(750);
    for (let i = 1; i < 6; i++) expect(t[i] - t[i - 1]).toBe(BEAT_MS);
  });
  it('an anticipating reel only delays itself and the reels after it', () => {
    const plain = contactTimes(), teased = contactTimes([false, false, false, 'bonus', false, 'sweep']);
    expect(teased.slice(0, 3)).toEqual(plain.slice(0, 3));
    expect(teased[3] - plain[3]).toBe(TEASE_MS);
    expect(teased[4] - plain[4]).toBe(TEASE_MS);
    expect(teased[5] - plain[5]).toBe(TEASE_MS * 2);
  });
  it.each(contactTimes().map((t, i) => [i + 1, t]))('reel %i travels whole tiles near 6.7 tiles a second', (_reel, contact) => {
    const { tiles, speed } = reelPlan(contact);
    expect(Number.isInteger(tiles)).toBe(true);
    expect(tiles).toBeGreaterThanOrEqual(3);
    expect(Math.abs(speed - SPEED)).toBeLessThan(.3);
  });
  it('brakes over the last 190 ms into one overshoot of 0.084 of a tile', () => {
    const pitch = 140, contact = contactTimes()[2], frames = reelKeyframes(pitch, contact), { tiles, speed } = reelPlan(contact);
    expect(frames.map(f => f.offset)).toEqual([...frames.map(f => f.offset)].sort((a, b) => a - b));
    expect(frames.at(-2)!.offset).toBeCloseTo((contact - BRAKE_MS) / contact, 6);
    expect(y(frames.at(-1)!)).toBeCloseTo(-(tiles + RECOIL) * pitch, 2);
    // The brake starts at full speed and ends with none: it covers half of what full speed would.
    expect(y(frames.at(-2)!) - y(frames.at(-1)!)).toBeCloseTo(speed * BRAKE_MS / 2000 * pitch, 1);
    // The steady stretch runs at exactly the planned speed.
    const [a, b] = [frames[2], frames[3]];
    expect((y(a) - y(b)) / pitch / ((b.offset - a.offset) * contact / 1000)).toBeCloseTo(speed, 3);
  });
  it.each([[300, 150], [393, 196], [620, 320], [890, 460], [1400, 720]])('keeps all 18 cells inside a %i px deck during the bank', (w, h) => {
    const cam = deckCamera(w, h);
    expect(cam.y).toBeGreaterThanOrEqual(5);
    expect(cam.y).toBeLessThanOrEqual(10);
    for (const [px, py] of projectDeck(w, h, cam)) {
      expect(Math.abs(px)).toBeLessThanOrEqual(w / 2 + cam.margin + .5);
      expect(Math.abs(py)).toBeLessThanOrEqual(h / 2 + cam.margin + .5);
    }
  });
  it('the bank is gentler on a phone and favours reel 1', () => {
    expect(deckCamera(330, 170).y).toBeLessThan(deckCamera(890, 460).y);
    const [topLeft, topRight, , bottomLeft] = projectDeck(890, 460, deckCamera(890, 460));
    expect(bottomLeft[1] - topLeft[1]).toBeGreaterThan(460 * deckCamera(890, 460).scale);
    expect(Math.abs(topRight[0])).toBeLessThan(Math.abs(topLeft[0]));
  });
  it('the camera starts and ends square', () => {
    const frames = cameraKeyframes(890, 460, contactTimes()[5]);
    for (const f of [frames[0], frames.at(-1)!]) expect(f.transform).toMatch(/rotateY\(0\.000deg\) rotateX\(0\.000deg\) rotateZ\(-?0\.000deg\) scale\(1\.0000\)/);
  });
  it('the Test reels board is a real board that wins nothing', () => {
    const { board, wins, xp, hitCells } = plainPreviewOutcome();
    expect(validateBoard(board)).toBe(true);
    expect(wins).toEqual([]);
    expect(xp).toBe(0);
    expect(hitCells).toEqual([]);
  });
});
