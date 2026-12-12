// Keeps a preview where frame() put it. A scroll the player makes by hand (wheel, touch, keys, scrollbar) ends the
// hold at once; a scroll nobody made (a page script, a focus change, a layout shift) is put back, so the board and
// its payoff stay on screen to the last frame. Presentation only: it reads and sets the window's scroll position.
const SETTLE_MS = 1500, MAX_FIXES = 8;

export function holdScroll(win: Window = window) {
  let target: number | null = null, settling = false, fixes = 0, timer = 0;
  const off = () => { target = null; settling = false; win.clearTimeout(timer); };
  const byHand = (e: Event) => {
    // A press on the page itself is the scrollbar or middle-button scrolling; presses on controls leave the hold alone.
    if (e.type === 'mousedown' && e.target !== win.document.documentElement && (e as MouseEvent).button !== 1) return;
    off();
  };
  const put = () => { if (target === null) return; if (fixes++ >= MAX_FIXES) { off(); return; } win.scrollTo({ top: target, behavior: 'instant' as ScrollBehavior }); };
  const onScroll = () => {
    if (target === null) return;
    const away = Math.abs(win.scrollY - target);
    if (settling) { if (away < 2) { settling = false; win.clearTimeout(timer); } return; }
    if (away >= 2) put();
  };
  const events = ['wheel', 'touchmove', 'keydown', 'mousedown'] as const;
  events.forEach((name) => win.addEventListener(name, byHand, { passive: true, capture: true }));
  win.addEventListener('scroll', onScroll, { passive: true });
  win.addEventListener('resize', off);
  return {
    /** Hold this scroll position. `smooth` allows the glide towards it to finish first. */
    at(top: number, smooth: boolean) {
      off(); fixes = 0;
      target = Math.max(0, Math.min(top, win.document.documentElement.scrollHeight - win.innerHeight));
      settling = smooth;
      if (smooth) timer = win.setTimeout(() => { settling = false; onScroll(); }, SETTLE_MS);
    },
    get holding() { return target !== null; },
    release: off,
    destroy() { off(); events.forEach((name) => win.removeEventListener(name, byHand, { capture: true })); win.removeEventListener('scroll', onScroll); win.removeEventListener('resize', off); },
  };
}
