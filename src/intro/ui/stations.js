import { STATIONS, WORDS, TOTAL, YEARS, envelope, range } from '../core/timeline.js';
import { ALBUMS, LATEST, bySlug } from '../data/catalog.js';
import {
  TIMELINE, NFT, BOOK, DOCUMENTARY, VIDEOS, VENUES,
  BOOKING_TYPES, STORE_URL, SOCIALS, CONTACT, MORE_LINKS, WORLDS,
} from '../data/content.js';
import { STREAM } from '../config.js';
import { icon } from './icons.js';

export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// thumbnails use the 640px copies that sit next to the originals
export const small = (url) => (url.startsWith('/intro/img/') ? url.replace(/(\.\w+)$/, '@640$1') : url);
export const fmt = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '');
const ext = (href, label, cls = 'btn btn--ghost btn--sm') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${label} <span class="arrow" aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span></a>`;
// a page of this site: leaves the intro and routes there (index.js catches the click)
const site = (href, label, cls = 'btn btn--ghost btn--sm') => `<a class="${cls}" href="${esc(href)}">${label} <span class="arrow" aria-hidden="true">→</span></a>`;
const eyebrow = (t) => `<p class="eyebrow"><span class="eyebrow__line"></span>${t}</p>`;
const byline = (t) => (t.ft ? `${esc(t.artist)} ft. ${esc(t.ft)}` : esc(t.artist));
// a statement rises line by line out of a mask as its station arrives (intro.css reads --a and each line's --i)
const statement = (lines, cls = '') => `<h2 class="stmt ${cls}">${lines.map((l, i) => `<span class="ln" style="--i:${i}"><span>${l}</span></span>`).join(' ')}</h2>`;
const meta = (t) => `<p class="meta">${t}</p>`;

function trackRow(t) {
  return `
    <li class="trow">
      <button class="trow__play" data-action="play-track" data-slug="${t.slug}" aria-label="Play ${esc(t.title)}">
        <img src="${small(t.cover)}" alt="" loading="lazy" width="44" height="44" /><span>${icon('play')}</span>
      </button>
      <div class="trow__meta">
        <b>${esc(t.title)}${t.e ? ' <abbr class="e" title="Explicit">E</abbr>' : ''}</b>
        <small>${byline(t)} · ${fmt(t.d)}</small>
      </div>
    </li>`;
}

function build() {
  const S = [];
  const add = (id, cls, inner, extra = '') => S.push(`<section class="station ${cls}" data-station="${id}" id="${id}" ${extra}>${cls.includes('station--left') ? '<div class="scrim scrim--side" aria-hidden="true"></div>' : ''}${inner}</section>`);

  // HERO
  add('hero', 'station--hero', `
    <div class="scrim scrim--hero" aria-hidden="true"></div>
    <div class="hero">
      ${eyebrow('Houston · South Park Coalition')}
      <h1 class="hero__title">MR.<br/>CAP</h1>
      <p class="hero__lede">Three decades of Houston <span class="nowrap">hip-hop.</span> <br class="hide-sm"/>Independent by design. Own the work.</p>
      <div class="hero__ctas">
        <button class="btn btn--gold" data-action="play-hero">${icon('play')} Drop the needle</button>
        <button class="btn btn--ghost" data-action="open-booking">Book Mr. CAP</button>
      </div>
    </div>`);

  add('caption', 'station--caption', `<div class="scrim scrim--caption" aria-hidden="true"></div><p class="caption">Every record in this story was cut in South Park.</p>`);
  add('stepInside', 'station--center', `<div class="scrim scrim--center" aria-hidden="true"></div><h2 class="mega">Step inside<br/>the <em>ISM.</em></h2>`);

  // chapter word labels
  WORDS.forEach((w) => S.push(`
    <section class="station station--word" data-station="word-${w.id}" data-in="${w.u[0] + 0.15}" data-out="${w.u[2] - 0.1}">
      <div class="scrim scrim--word" aria-hidden="true"></div>
      <h2 class="word-tag"><span class="sr-only">${w.word}. </span>${esc(w.tagline)}</h2>
    </section>`));

  // ORIGIN
  add('who', 'station--left', `
    <article class="card">
      ${statement(['Two names.', '<em>One code.</em>'])}
      <p>Cornelius A. Pratt is the son of two musicians, raised in Houston's Third Ward and South Park. On stage at eight years old, a Jack Yates Senior High graduate, and a veteran of the city's earliest independent circuits with The Raise Up Posse.</p>
      <p class="muted">One name signs the paperwork. The other signs the work. Both run on the same principle: own it, ship it, outlast the rest.</p>
      <blockquote>“The technology changed. The principle didn't: own the work.”</blockquote>
    </article>`);

  add('timeline', 'station--left', `
    <article class="card card--timeline">
      <h2 class="sr-only">Three decades, on record</h2>
      <div class="tl" aria-live="polite" aria-atomic="true">
        <div class="tl__year"><span data-tl="year">1987</span></div>
        <div class="tl__body"><p class="tl__tag" data-tl="tag"></p><h3 data-tl="title"></h3><p data-tl="text"></p></div>
      </div>
      <ol class="tl__rail">${TIMELINE.map((t, i) => `<li data-tl-dot="${i}"><span></span><em>${t.year}</em></li>`).join('')}</ol>
    </article>`);

  // SOUND
  const her = bySlug['bet-on-her'];
  add('latest', 'station--left station--trail', `
    <article class="card">
      ${statement([esc(her.title)])}
      ${meta('Latest drop · 2026')}
      <p class="byline">${byline(her)} · ${fmt(her.d)}</p>
      <p>${esc(her.story)}</p>
      <p class="fine">${esc(her.credits)}</p>
      <div class="row">
        <button class="btn btn--gold btn--sm" data-action="play-track" data-slug="bet-on-her">${icon('play')} Play</button>
        <a class="btn btn--ghost btn--sm" href="${STREAM.buyUrl('bet-on-her')}" target="_blank" rel="noopener">Own it · $0.99 <span class="arrow" aria-hidden="true">↗</span></a>
      </div>
      <ul class="tracks tracks--compact">${LATEST.slice(1).map((t) => trackRow(t)).join('')}</ul>
    </article>`);

  add('wall', 'station--wall', `
    <div class="wall">
      <button class="wall__nav" data-action="wall-prev" aria-label="Previous album">${icon('prev')}</button>
      <div class="wall__info">
        <div class="wall__text">
          <h2 data-wall="title"></h2>
          <p class="byline" data-wall="meta"></p>
        </div>
        <div class="row">
          <button class="btn btn--gold btn--sm" data-action="play-album" data-wall="play">${icon('play')} Play album</button>
          <button class="btn btn--ghost btn--sm" data-action="open-crate" data-wall="open">Tracklist</button>
          ${site('/music', 'Walk the record shop', 'wall__shop')}
        </div>
      </div>
      <button class="wall__nav" data-action="wall-next" aria-label="Next album">${icon('next')}</button>
    </div>`);

  // LEGACY
  add('first', 'station--left', `
    <article class="card">
      ${statement(['The first Houston rapper', 'to sell a <em>hip-hop NFT.</em>'], 'stmt--long')}
      ${meta('February 2021 · First of a kind')}
      <p>Same principle, new infrastructure. CAP Distributions puts independent artists on global platforms without giving up ownership. In 2021 that ownership went on-chain.</p>
      <dl class="specs">
        <div><dt>Collection</dt><dd>${NFT.collection}</dd></div>
        <div><dt>Chain</dt><dd>${NFT.chain} · ${NFT.standard}</dd></div>
        <div><dt>Contract</dt><dd><code>${NFT.contract.slice(0, 8)}…${NFT.contract.slice(-6)}</code></dd></div>
      </dl>
      <div class="row">${ext(NFT.opensea, 'OpenSea', 'btn btn--gold btn--sm')}${ext(NFT.etherscan, 'Etherscan')}</div>
      <p class="fine hint-3d" aria-hidden="true">Tap the coin.</p>
    </article>`);

  add('book', 'station--left', `
    <article class="card">
      ${statement([esc(BOOK.kicker)], 'stmt--long')}
      ${meta('The Art of ISM · The book')}
      <p>${esc(BOOK.text)}</p>
      <ul class="checks">${BOOK.features.map((f) => `<li>${f}</li>`).join('')}</ul>
      <div class="row">${ext(BOOK.href, 'Enter the book', 'btn btn--gold btn--sm')}${site(BOOK.vinyl, 'Order the vinyl')}</div>
    </article>`);

  const feature = VIDEOS[0]; // the one on the big screen in the 3D world
  add('screening', 'station--left', `
    <article class="card">
      ${statement(['Now <em>showing.</em>'])}
      ${meta(feature.kind)}
      <p class="lead">${esc(feature.title)}</p>
      <div class="row">
        <button class="btn btn--gold btn--sm" data-action="open-video" data-id="${feature.id}">${icon('play')} Watch the video</button>
        ${site('/videos', 'All videos')}
      </div>
      <a class="doc" href="${DOCUMENTARY.href}" target="_blank" rel="noopener">
        <img src="${small(DOCUMENTARY.img)}" alt="" loading="lazy" width="72" height="72" />
        <span><small>${DOCUMENTARY.note}</small><b>${DOCUMENTARY.title}</b></span><span class="arrow" aria-hidden="true">↗</span>
      </a>
    </article>`);

  // STAGE
  add('booking', 'station--left station--trail', `
    <article class="card">
      ${statement(['Bring the ISM', '<em>to your stage.</em>'])}
      ${meta('Now booking')}
      <p>Concerts, festivals, features and speaking, booked straight with the artist's team. Every inquiry gets a response within 48 hours.</p>
      <ul class="types">${BOOKING_TYPES.filter((b) => b.text).map((b) => `<li><b>${b.label}</b><span>${b.text}</span></li>`).join('')}</ul>
      <div class="row">
        <button class="btn btn--gold btn--sm" data-action="open-booking">Book Mr. CAP <span class="arrow" aria-hidden="true">→</span></button>
        <a class="btn btn--ghost btn--sm" href="mailto:${CONTACT.email}?subject=Booking%20inquiry%3A%20Mr.%20CAP">Email the team</a>
      </div>
      <p class="fine venues">Stages played: ${VENUES.join(', ')}.</p>
    </article>`);

  add('merch', 'station--merch', `
    <div class="merch">
      <h2>Trap University <em>×</em> SPC <em>×</em> Sabet</h2>
      ${site(STORE_URL, 'Shop the full store', 'btn btn--gold')}
    </div>`);

  add('outro', 'station--outro', `
    <div class="scrim scrim--outro" aria-hidden="true"></div>
    <div class="outro">
      <h2 class="mega mega--outro">Built in South Park.<br/><em>Designed to outlast the industry.</em></h2>
      <button class="enter__btn" data-action="enter-site">
        <span class="enter__ring" aria-hidden="true"></span>
        <span class="enter__label">Enter site</span>
        <span class="enter__arrow" aria-hidden="true">→</span>
      </button>
      <div class="outro__foot">
        <nav class="worlds" aria-label="Go straight to">${WORLDS.map(([l, h]) => site(h, l)).join('')}</nav>
        <form class="legacy" data-form="legacy">
          <label for="legacy-email">Join the Legacy List: new music, shows and drops first.</label>
          <div class="legacy__row"><input id="legacy-email" name="email" type="email" required placeholder="you@email.com" autocomplete="email" /><button class="btn btn--gold btn--sm" type="submit">Join</button></div>
          <p class="fine" data-form-status></p>
        </form>
        <ul class="socials">${SOCIALS.map((s) => `<li><a href="${s.href}" target="_blank" rel="noopener" aria-label="${s.label}">${icon(s.id)}</a></li>`).join('')}</ul>
        <nav class="outro__links" aria-label="More from mrcap1.com">${MORE_LINKS.map(([l, h]) => `<a href="${h}">${l}</a>`).join('')}</nav>
        <footer class="legal"><span>© 2026 South Park Coalition LLC · Houston, TX</span><button class="link-btn" data-goto="0">Back to the top</button></footer>
      </div>
    </div>`);

  return S.join('');
}

export function createStations(root, { onWall, verify = false } = {}) {
  root.innerHTML = build();
  const els = [...root.querySelectorAll('.station')].map((el) => {
    const id = el.dataset.station;
    const win = STATIONS[id] || [Number(el.dataset.in), Number(el.dataset.out)]; // chapter words carry their own window
    // `sheet`: a card laid over the world; on phones the camera lifts the scene above it
    const s = { el, id, a: win[0], b: win[1], alpha: -1, p: -1, sheet: el.classList.contains('station--left') };
    if (verify) {
      // scroll-craft harness: it grades each copy block by its OWN opacity, so the fade lives on the blocks
      el.style.opacity = 1;
      s.fade = [...el.querySelectorAll(':scope > :not(.hero, .outro, .wall, .merch), :scope > :is(.hero, .outro, .wall, .merch) > *')];
      s.fade.filter((n) => !n.matches('.wall__nav, .scrim')).forEach((n) => n.setAttribute('data-sc-copy', ''));
    }
    return s;
  });

  // timeline scrub targets
  const tl = {
    year: root.querySelector('[data-tl="year"]'), tag: root.querySelector('[data-tl="tag"]'),
    title: root.querySelector('[data-tl="title"]'), text: root.querySelector('[data-tl="text"]'),
    dots: [...root.querySelectorAll('[data-tl-dot]')], index: -1,
  };
  const wall = {
    title: root.querySelector('[data-wall="title"]'),
    meta: root.querySelector('[data-wall="meta"]'),
    play: root.querySelector('[data-wall="play"]'), open: root.querySelector('[data-wall="open"]'), current: -1,
  };

  function setTimeline(i) {
    if (i === tl.index) return;
    tl.index = i;
    const t = TIMELINE[i];
    tl.year.textContent = t.year;
    tl.year.parentElement.classList.remove('bump'); void tl.year.offsetWidth; tl.year.parentElement.classList.add('bump');
    tl.tag.textContent = t.tag;
    tl.title.textContent = t.title;
    tl.text.textContent = t.text;
    tl.dots.forEach((d, j) => { d.classList.toggle('on', j <= i); d.classList.toggle('now', j === i); });
  }
  setTimeline(0);

  function setWall(i) {
    if (i === wall.current) return;
    wall.current = i;
    const a = ALBUMS[i];
    wall.title.textContent = a.title;
    wall.meta.textContent = `${a.year} · ${a.count} tracks · ${a.artist}`;
    wall.play.dataset.album = a.slug;
    wall.play.hidden = !!a.streamOnly;
    wall.open.dataset.album = a.slug;
    onWall?.(i);
  }
  setWall(0);

  return {
    /** Fades every station for this scroll position and returns how present the topmost card is (0 to 1). */
    update(u, { frontAlbum } = {}) {
      let sheet = 0;
      for (const s of els) {
        const alpha = s.b > TOTAL ? (u < s.a ? 0 : Math.min(1, (u - s.a) / 0.4)) : envelope(u, s.a, s.b, s.id === 'hero' ? 0.01 : 0.3);
        if (s.sheet) sheet = Math.max(sheet, alpha);
        const heroAlpha = s.id === 'hero' ? 1 - range(u, 0.05, s.b) : alpha;
        const a = Math.round(heroAlpha * 1000) / 1000;
        if (a !== s.alpha) {
          s.alpha = a;
          if (s.fade) s.fade.forEach((n) => (n.style.opacity = a)); else s.el.style.opacity = a;
          s.el.style.visibility = a > 0.001 ? 'visible' : 'hidden';
          s.el.style.setProperty('--a', a);
          const live = a > 0.55;
          s.el.classList.toggle('is-live', live);
          // fading stations can't take focus; rescue focus that was inside one
          s.el.inert = !live;
          if (!live && s.el.contains(document.activeElement)) root.closest('.cap-intro')?.querySelector('.brand')?.focus({ preventScroll: true });
        }
        if (a > 0) {
          const p = Math.round(range(u, s.a, s.b) * 1000) / 1000;
          if (p !== s.p) { s.p = p; s.el.style.setProperty('--p', p); }
        }
      }
      const [ta, tb] = STATIONS.timeline;
      if (u > ta - 0.5 && u < tb + 0.5) setTimeline(Math.min(TIMELINE.length - 1, Math.floor(YEARS.pos(u, TIMELINE.length))));
      if (frontAlbum != null && u > STATIONS.wall[0] - 0.5 && u < STATIONS.wall[1] + 0.5) setWall(frontAlbum);
      return sheet;
    },
    get wallIndex() { return wall.current; },
  };
}
