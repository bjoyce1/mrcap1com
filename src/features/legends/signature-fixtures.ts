import { ARTISTS } from './config';
import { evaluateBoard } from './engine';

// Local boards for the preview-only winning spins. They are scored by the same pure evaluateBoard as real spins,
// but nothing here is ever sent, saved or credited.
export type PreviewWin = 'line' | 'sweep';
export const PREVIEW_WINS: readonly { id: PreviewWin; label: string }[] = Object.freeze([
  { id: 'line', label: 'Line win' },
  { id: 'sweep', label: 'Legend Sweep' },
]);
// Six different music symbols along the top, the same six shifted along the bottom: no row, zigzag or stack matches.
const FILLERS = ['mic', 'mixer', 'headphones', 'tape', 'vinyl', 'speakers'];

/** The chosen Legend across the middle: on the first five reels for a line win, on all six for a Legend Sweep. */
export function previewBoard(artist: string, kind: PreviewWin): string[][] {
  if (!ARTISTS.some(a => a.id === artist)) throw new TypeError('Unknown Legend');
  return FILLERS.map((top, reel) => [top, kind === 'line' && reel === 5 ? 'houston' : artist, FILLERS[(reel + 3) % 6]]);
}

export function previewOutcome(artist: string, kind: PreviewWin) {
  const board = previewBoard(artist, kind);
  return { board, ...evaluateBoard(board) };
}

/** Three 713 symbols and nothing else: exactly one bonus win of 300 XP under unchanged scoring. */
export function trunkPreviewOutcome() {
  const board = [['mic','bonus','tape'],['mixer','vinyl','headphones'],['legend','vinyl','houston'],['tape','bonus','speakers'],['mic','vinyl','headphones'],['speakers','bonus','mixer']];
  return { board, ...evaluateBoard(board) };
}

/** Two six-symbol lines total 1,500 XP under unchanged music scoring. No 713 symbols. */
export function screwPreviewOutcome() {
  const board = FILLERS.map((_,i) => ['houston','vinyl', ['mic','mixer','headphones','tape','speakers','south-park'][i]]);
  return { board, ...evaluateBoard(board) };
}
