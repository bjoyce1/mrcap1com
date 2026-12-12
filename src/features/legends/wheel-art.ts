import { DEMO_WEDGES, WEDGE_ANGLE } from './wheel-prizes';
const pt=(r:number,a:number)=>[200+r*Math.sin(a*Math.PI/180),200-r*Math.cos(a*Math.PI/180)].map(n=>n.toFixed(2)).join(' ');
/** Machined slab rim, candy enamel wedges, bevelled spokes and separate fixed pointer. No generated portraits. */
export function wheelArt(){
  const slices=DEMO_WEDGES.map((p,i)=>{
    const a=i*WEDGE_ANGLE-WEDGE_ANGLE/2,b=a+WEDGE_ANGLE;
    return `<g class="bw-wedge" data-wedge="${i}"><path d="M200 200 L${pt(165,a)} A165 165 0 0 1 ${pt(165,b)} Z" fill="url(#bw-enamel-${i%2})"/><path d="M${pt(62,a)} L${pt(165,a)}" stroke="url(#bw-chrome)" stroke-width="7"/><g transform="rotate(${i*WEDGE_ANGLE} 200 200)"><text x="200" y="72" text-anchor="middle" class="bw-value">${p.amount}</text><text x="200" y="91" text-anchor="middle" class="bw-unit">${p.kind==='xp'?'XP':p.amount===1?'SPIN':'SPINS'}</text></g></g>`;
  }).join('');
  const pegs=Array.from({length:32},(_,i)=>`<g transform="translate(${pt(181,i*11.25)})"><circle r="3" fill="url(#bw-chrome)"/></g>`).join('');
  return `<svg viewBox="0 0 400 400" aria-hidden="true"><defs>
  <linearGradient id="bw-chrome" x1="0" y1="0" x2=".7" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#fafaff"/><stop offset=".16" stop-color="#747987"/><stop offset=".28" stop-color="#ecebf3"/><stop offset=".42" stop-color="#434650"/><stop offset=".48" stop-color="#fff"/><stop offset=".6" stop-color="#9ba0b0"/><stop offset=".81" stop-color="#383744"/><stop offset=".93" stop-color="#e4e6f4"/></linearGradient>
  <linearGradient id="bw-gold" x2=".8" y2="1"><stop stop-color="#f9da8c"/><stop offset=".23" stop-color="#7a461a"/><stop offset=".47" stop-color="#ffe9ab"/><stop offset=".7" stop-color="#9c5e22"/><stop offset="1" stop-color="#f1d98c"/></linearGradient>
  <radialGradient id="bw-enamel-0" cx=".3" cy=".1" r=".95"><stop stop-color="#c381dc"/><stop offset=".35" stop-color="#72248f"/><stop offset=".7" stop-color="#451161"/><stop offset="1" stop-color="#160e28"/></radialGradient>
  <radialGradient id="bw-enamel-1" cx=".5" cy=".1" r="1"><stop stop-color="#694880"/><stop offset=".45" stop-color="#301a47"/><stop offset="1" stop-color="#100a1a"/></radialGradient>
  </defs><circle cx="200" cy="206" r="194" fill="#121019"/><circle cx="200" cy="200" r="193" fill="url(#bw-chrome)"/><circle cx="200" cy="200" r="185" fill="#26222d"/><circle cx="200" cy="200" r="174" fill="url(#bw-gold)"/><circle cx="200" cy="200" r="168" fill="#101016"/>${slices}${pegs}
  <circle cx="200" cy="200" r="162" fill="none" stroke="#e9b875" stroke-opacity=".6" stroke-width="1"/>
  <circle cx="200" cy="200" r="67" fill="url(#bw-chrome)"/><circle cx="200" cy="200" r="58" fill="url(#bw-gold)"/><circle cx="200" cy="200" r="52" fill="#19151d"/>
  <image href="/games/spc-legends/ui/spc-logo.webp" x="153" y="164" width="94" height="68" preserveAspectRatio="xMidYMid meet"/>
  <path d="M48 98 A182 182 0 0 1 270 30" stroke="#fff" stroke-width="2" opacity=".55" fill="none"/>
  </svg>`;
}
