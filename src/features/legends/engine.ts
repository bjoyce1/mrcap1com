// Ported from the SPC Legends source package (src/game/engine.mjs). Pure: no DOM, no storage.
import {ARTISTS, MUSIC, HOUSTON_HOODS, SYMBOL_MAP, SYMBOL_WEIGHTS, GAME_CONFIG, PAYLINES, XP_TABLE, MULTIPLIERS, GUARDIAN, LEGACY_BLESSING} from './config';
const artistIds=new Set(ARTISTS.map(a=>a.id));
const musicIds=new Set(MUSIC.map(a=>a.id));
const hoodIds=new Set(HOUSTON_HOODS.map(a=>a.id));
/** The XP category of a symbol that can win on a line or a vertical stack, or null. */
const categoryOf=(id:string)=>artistIds.has(id)?'character':musicIds.has(id)?'music':hoodIds.has(id)?'hood':null;
const isWild=(id:string)=>id==='wild'||id==='double-wild';
export function localDay(date=new Date(),timeZone=GAME_CONFIG.timezone){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  const x=Object.fromEntries(parts.map(p=>[p.type,p.value]));
  return `${x.year}-${x.month}-${x.day}`;
}
export function initialState(date=new Date()){
  return {schema:3,day:localDay(date),spinsToday:0,welcomeLeft:GAME_CONFIG.welcomeSpins,totalSpins:0,xp:0,best:0,collection:[],history:[],badges:[],lastBoard:null};
}
export function normalizeState(state,date=new Date()){
  const empty=initialState(date);
  const safe={...empty,...(state&&typeof state==='object'?state:{})};
  safe.spinsToday=Number.isSafeInteger(safe.spinsToday)?Math.max(0,Math.min(GAME_CONFIG.dailySpins,safe.spinsToday)):0;
  // Players saved before welcome spins existed have no field and get the full welcome; bad values are clamped.
  safe.welcomeLeft=Number.isSafeInteger(safe.welcomeLeft)?Math.max(0,Math.min(GAME_CONFIG.welcomeSpins,safe.welcomeLeft)):GAME_CONFIG.welcomeSpins;
  safe.xp=Number.isSafeInteger(safe.xp)?Math.max(0,safe.xp):0;
  safe.totalSpins=Number.isSafeInteger(safe.totalSpins)?Math.max(0,safe.totalSpins):0;
  safe.best=Number.isSafeInteger(safe.best)?Math.max(0,safe.best):0;
  safe.collection=[...new Set((Array.isArray(safe.collection)?safe.collection:[]).filter(x=>artistIds.has(x)))];
  safe.history=(Array.isArray(safe.history)?safe.history:[]).slice(0,20);
  safe.badges=(Array.isArray(safe.badges)?safe.badges:[]).filter(x=>typeof x==='string');
  if(safe.day!==empty.day){safe.day=empty.day;safe.spinsToday=0;}
  return safe;
}
/** A uniform integer [0,n) using rejection sampling; do not use Math.random for game results. */
export function secureRandomInt(n){
  if(!Number.isSafeInteger(n)||n<1||n>2**32)throw new RangeError('Invalid bound');
  if(!globalThis.crypto?.getRandomValues)throw new Error('Secure random source unavailable');
  const arr=new Uint32Array(1),range=2**32,limit=range-(range%n);
  do{globalThis.crypto.getRandomValues(arr);}while(arr[0]>=limit);
  return arr[0]%n;
}
/** Each set of reel weights with its total, worked out once. */
const WEIGHTS=new Map<string,{entries:[string,number][];total:number}>();
function weightsFor(guardian:boolean,bonusWeight:number){
  const key=`${guardian}:${bonusWeight}`,known=WEIGHTS.get(key);if(known)return known;
  const entries:[string,number][]=Object.entries({...SYMBOL_WEIGHTS,bonus:bonusWeight});
  if(guardian)entries.push([GUARDIAN.id,LEGACY_BLESSING.weight]);
  const made={entries,total:entries.reduce((acc,[,w])=>acc+w,0)};WEIGHTS.set(key,made);return made;
}
/** bonusWeight: the 713 Bonus lands more often while Bonus Play is on (bonus-play.ts); every other weight stays as it is.
 * guardian: A.C. Chill joins the reels (Legacy Blessing switched on). His tickets go last, so every other symbol keeps its range. */
export function weightedSymbol(randomInt=secureRandomInt,{guardian=false,bonusWeight=SYMBOL_WEIGHTS.bonus}:{guardian?:boolean;bonusWeight?:number}={}){
  const {entries,total}=weightsFor(guardian,bonusWeight);
  let choice=randomInt(total);
  for(const [id,weight] of entries){choice-=weight;if(choice<0)return id;}
  throw new Error('Invalid random symbol');
}
/** wildReel: the Wild Reel power-up turns this whole reel (0 to 5) into SPC Wilds. */
export function createBoard(randomInt=secureRandomInt,options:{guardian?:boolean;bonusWeight?:number;wildReel?:number|null}={}){
  return Array.from({length:GAME_CONFIG.reels},(_,reel)=>Array.from({length:GAME_CONFIG.rows},()=>reel===options.wildReel?'wild':weightedSymbol(randomInt,options)));
}
export function validateBoard(board){
  return Array.isArray(board)&&board.length===6&&board.every(col=>Array.isArray(col)&&col.length===3&&col.every(id=>!!SYMBOL_MAP[id]));
}
/** Determine exactly one left-to-right run for a payline; wilds substitute, but do not trigger a payout on their own.
 * A run must begin on reel one, and cannot include scatter/bonus.
 */
export function lineMatch(line){
  if(!Array.isArray(line)||line.length!==6||line[0]==='bonus')return null;
  const real=line.find(s=>!isWild(s));
  if(!real||real==='bonus')return null;
  let count=0,doubleWilds=0;
  for(const id of line){
    if(isWild(id)||id===real){count++;if(id==='double-wild')doubleWilds++;continue;}
    break;
  }
  if(count<3)return null;
  return doubleWilds>0?{symbol:real,count,wildMultiplier:2**doubleWilds}:{symbol:real,count};
}
function cellKey(col,row){return `${col}:${row}`;}
/** A.C. Chill's Legacy Blessing for a finished board and its wins, or null. It only reads them, never changes them.
 * Triggers once per spin when A.C. Chill landed and the board already won with Legends: an artist line or vertical
 * stack, SPC Unity or a Legend Sweep (Supreme alone does not count). His own cell is the first one, reel by reel.
 * Blesses up to three different Legend cells, chosen in this fixed order: the cells of the strongest artist wins
 * (highest XP first, each win's cells left to right), then SPC Unity's cells, then any other Legend on the board,
 * reel by reel and top to bottom. Wilds, bonus symbols, music, hoods and A.C. Chill himself are never blessed. */
export function legacyBlessing(board,wins){
  let guardian:string|null=null;
  board.forEach((col,x)=>col.forEach((id,y)=>{if(!guardian&&id===GUARDIAN.id)guardian=cellKey(x,y);}));
  if(!guardian)return null;
  const qualifying=wins.filter(w=>LEGACY_BLESSING.qualifying.includes(w.type)&&(w.type==='unity'||artistIds.has(w.symbol)));
  if(!qualifying.length)return null;
  const legendAt=(key:string)=>{const [x,y]=key.split(':').map(Number);return artistIds.has(board[x]?.[y]);};
  const ranked=[...qualifying.filter(w=>w.type!=='unity').sort((a,b)=>b.xp-a.xp),...qualifying.filter(w=>w.type==='unity')];
  const everyLegend:string[]=[];board.forEach((col,x)=>col.forEach((id,y)=>{if(artistIds.has(id))everyLegend.push(cellKey(x,y));}));
  const cells:string[]=[];
  for(const key of [...ranked.flatMap(w=>w.cells),...everyLegend]){
    if(cells.length>=LEGACY_BLESSING.maxBlessed)break;
    if(legendAt(key)&&!cells.includes(key))cells.push(key);
  }
  const xp=Math.min(LEGACY_BLESSING.maxXp,LEGACY_BLESSING.activationXp+LEGACY_BLESSING.perBlessedXp*cells.length);
  return {type:'legacy_blessing',symbol:GUARDIAN.id,guardian,count:cells.length,xp,cells};
}
/** Every connected route across the six reels (239): one row per reel, each step at most one row. Straight rows first. */
export const UNITY_ROUTES:readonly (readonly number[])[]=(()=>{
  const out:number[][]=[];
  const visit=(rows:number[])=>{if(rows.length===6){out.push(rows);return;}for(let row=0;row<3;row++)if(!rows.length||Math.abs(row-rows[rows.length-1])<=1)visit([...rows,row]);};
  visit([]);
  const straight=(r:number[])=>r.every(x=>x===r[0]);
  return Object.freeze([...out.filter(straight),...out.filter(r=>!straight(r))].map(r=>Object.freeze(r)));
})();
/** Every reel stacked top to bottom with one artist, music or hood symbol. Wilds fill in but cannot stack alone. */
export function verticalStacks(board){
  return board.flatMap((col,reel)=>{
    const symbol=col.find(id=>!isWild(id)),category=symbol?categoryOf(symbol):null;
    if(!category||!col.every(id=>id===symbol||isWild(id)))return [];
    return [{type:'vertical',reel,symbol,count:3,xp:XP_TABLE.vertical[category],cells:[0,1,2].map(row=>cellKey(reel,row))}];
  });
}
/** wildReel: the reel a Wild Reel power-up turned wild. Its Wilds also stand in for a Legend in Supreme Legendary and SPC
 * Unity, so the power-up never costs a player those. A Legend Sweep still needs six real ones. */
export function evaluateBoard(board,{wildReel=null}:{wildReel?:number|null}={}){
  if(!validateBoard(board))throw new TypeError('Expected six reels with three valid symbols each');
  const wins=[],hits=new Set();let xp=0;
  const legendAt=(col:number,id:string)=>artistIds.has(id)||(col===wildReel&&id==='wild');
  PAYLINES.forEach((line,index)=>{
    const symbols=line.map((row,col)=>board[col][row]);
    const matched=lineMatch(symbols);
    if(!matched)return;
    const category=categoryOf(matched.symbol);
    if(!category)return;
    const baseEarned=XP_TABLE[category][matched.count];
    if(!baseEarned)return;
    const wildMultiplier=matched.wildMultiplier??1,earned=baseEarned*wildMultiplier;
    const win={type:'line',payline:index+1,symbol:matched.symbol,count:matched.count,...(wildMultiplier>1?{wildMultiplier}:{}),xp:earned,cells:line.slice(0,matched.count).map((row,col)=>cellKey(col,row))};
    wins.push(win);xp+=earned;win.cells.forEach(k=>hits.add(k));
  });
  // Vertical stacks: a reel filled top to bottom with one artist, music or hood symbol pays on its own (owner decision
  // 2026-11-04: artist 250, music and hood 125 base XP per reel).
  for(const v of verticalStacks(board)){wins.push(v);xp+=v.xp;v.cells.forEach(k=>hits.add(k));}
  const scatter=[];
  board.forEach((col,x)=>col.forEach((s,y)=>{if(s==='bonus')scatter.push(cellKey(x,y))}));
  if(scatter.length>=3){wins.push({type:'bonus',count:scatter.length,xp:XP_TABLE.bonus,cells:scatter});xp+=XP_TABLE.bonus;scatter.forEach(k=>hits.add(k));}
  // SPC Unity: six different artists along any connected route (one cell per reel, each step at most one row up or
  // down). Pays once per spin; its path is a straight row when there is one, else the first route found. Owner
  // decision, 2026-11-04: routes count, 500 XP.
  const unity=UNITY_ROUTES.find(rows=>{const ids=rows.map((row,col)=>board[col][row]);return ids.every((id,col)=>legendAt(col,id))&&new Set(ids).size===6;});
  if(unity){
    const cells=unity.map((row,col)=>cellKey(col,row)),straight=unity.every(row=>row===unity[0]);
    wins.push({type:'unity',...(straight?{row:unity[0]}:{}),rows:[...unity],xp:XP_TABLE.unity,cells});xp+=XP_TABLE.unity;cells.forEach(k=>hits.add(k));
  }
  // One Supreme path per board: a real artist on every reel, any row, repeats allowed.
  const supremeRows=board.map((col,x)=>col.findIndex(id=>legendAt(x,id)));
  if(supremeRows.every(row=>row>=0)){
    const cells=supremeRows.map((row,col)=>cellKey(col,row));
    wins.unshift({type:'supreme',count:6,xp:XP_TABLE.supreme,cells});
    xp+=XP_TABLE.supreme;cells.forEach(k=>hits.add(k));
  }
  // Legend Sweep: the SAME artist on all six reels, any rows; wilds do not count. The jackpot, celebrated first.
  // Its path takes that artist's top-most cell on each reel. Two artists can sweep one board; each pays.
  for(const artist of ARTISTS){
    const rows=board.map(col=>col.indexOf(artist.id));
    if(rows.some(row=>row<0))continue;
    const cells=rows.map((row,col)=>cellKey(col,row));
    wins.unshift({type:'sweep',symbol:artist.id,count:6,xp:XP_TABLE.sweep,cells});
    xp+=XP_TABLE.sweep;cells.forEach(k=>hits.add(k));
  }
  // Double and Triple Bonus anywhere on a winning board multiply its XP (x2, x3, both x6). On a losing board they do nothing.
  const baseXp=xp;let multiplier=1;
  if(baseXp>0){
    for(const [id,factor] of Object.entries(MULTIPLIERS)){
      const cells=[];board.forEach((col,x)=>col.forEach((s,y)=>{if(s===id)cells.push(cellKey(x,y))}));
      if(!cells.length)continue;
      multiplier*=factor;wins.push({type:'multiplier',symbol:id,multiplier:factor,count:cells.length,xp:0,cells});cells.forEach(k=>hits.add(k));
    }
    xp=baseXp*multiplier;
    // Each multiplier win reports the extra XP it added, so history and stored wins add up.
    let running=baseXp;for(const w of wins)if(w.type==='multiplier'){w.xp=running*(w.multiplier-1);running*=w.multiplier;}
  }
  // Line, stack and multiplier totals are final here; the Legacy Blessing adds its own XP on top, unmultiplied.
  const highest=Math.max(0,...wins.filter(w=>w.type!=='multiplier').map(w=>w.xp))*multiplier;
  const blessing=legacyBlessing(board,wins);
  if(blessing){wins.push(blessing);xp+=blessing.xp;hits.add(blessing.guardian);}
  const found=[...new Set(board.flat().filter(id=>artistIds.has(id)))];
  return {xp,baseXp,multiplier,wins,hitCells:[...hits],found,highest};
}
/** Presentation hint only: reels that spin longer because exactly two 713 Bonus symbols already landed on earlier reels.
 * It reads a finished board and never changes the outcome or XP.
 */
export function anticipationReels(board){
  if(!validateBoard(board))throw new TypeError('Expected six reels with three valid symbols each');
  let landed=0;
  return board.map(col=>{const tease=landed===2;landed+=col.filter(id=>id==='bonus').length;return tease;});
}
/** Spins the player can take right now: welcome spins while any remain, then what is left of today's free spins. */
export function spinsLeft(state,date=new Date()){
  const s=normalizeState(state,date);
  return s.welcomeLeft>0?s.welcomeLeft:GAME_CONFIG.dailySpins-s.spinsToday;
}
/** True while the player is still on welcome spins (the HUD labels the counter accordingly). */
export function onWelcomeSpins(state,date=new Date()){return normalizeState(state,date).welcomeLeft>0;}
export function applySpin(state,board,date=new Date()){
  const normalized=normalizeState(state,date);
  const welcome=normalized.welcomeLeft>0;
  if(!welcome&&normalized.spinsToday>=GAME_CONFIG.dailySpins)throw new Error('Daily spin limit reached');
  const outcome=evaluateBoard(board);
  const collection=[...new Set([...normalized.collection,...outcome.found])];
  const badges=[...normalized.badges];
  if(collection.length>=6&&!badges.includes('six-legends'))badges.push('six-legends');
  if(outcome.wins.some(w=>w.type==='unity')&&!badges.includes('spc-unity'))badges.push('spc-unity');
  if(outcome.wins.some(w=>w.type==='supreme')&&!badges.includes('supreme-legends'))badges.push('supreme-legends');
  if(outcome.wins.some(w=>w.type==='sweep')&&!badges.includes('legend-sweep'))badges.push('legend-sweep');
  // Welcome spins are spent first and do not touch the daily count.
  const next={...normalized,spinsToday:normalized.spinsToday+(welcome?0:1),welcomeLeft:normalized.welcomeLeft-(welcome?1:0),totalSpins:normalized.totalSpins+1,xp:normalized.xp+outcome.xp,best:Math.max(normalized.best,outcome.xp),collection,badges,lastBoard:board,history:[{at:date.toISOString(),xp:outcome.xp,wins:outcome.wins.map(w=>({type:w.type,count:w.count||0,symbol:w.symbol||null,...(w.wildMultiplier?{wildMultiplier:w.wildMultiplier}:{}),...(w.multiplier?{multiplier:w.multiplier}:{})}))},...normalized.history].slice(0,12)};
  return {state:next,outcome,newCharacters:collection.filter(x=>!normalized.collection.includes(x))};
}
