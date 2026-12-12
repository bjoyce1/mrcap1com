// Each Legend's portrait cut into background, character and name plate (scripts/legends-layers.py), so a win can move
// them on their own. Presentation only; outcomes never depend on these.
import manifest from './layers.json';

type Entry={asset:string;dir:string;slam:boolean;split:number;rest?:string;bg?:string;char?:string;plate?:string};
/** split: where the name plate starts, as a share of the portrait height. slam: false when the plate must stay put. */
export type Layers={rest:string;bg:string;char:string;plate:string;slam:boolean;split:number};

// Asset ids of the portraits the game shows now. Layers cut from older art would not line up, so they are skipped.
const pointers=import.meta.glob<{asset_id:string}>('../../assets/legends/*-portrait.*.asset.json',{eager:true,import:'default'});
const current=new Map(Object.entries(pointers).map(([path,p])=>[(path.split('/').pop() ?? '').replace(/-portrait\.(webp|png)\.asset\.json/,''),p.asset_id]));

export function layersFor(id:string,entries:Record<string,Entry>=manifest,assets:Map<string,string>=current):Layers|null{
  const e=entries[id];
  if(!e||assets.get(id)!==e.asset)return null;
  const base=`/games/spc-legends/layers/${e.dir}/`;
  return {rest:e.rest ?? base+'rest.webp',bg:e.bg ?? base+'bg.webp',char:e.char ?? base+'char.webp',plate:e.plate ?? base+'plate.webp',slam:e.slam,split:e.split};
}

/** One Legend's four decoded layer images. Shared and read only: draw from them, never insert them into the page. */
export type LayerTextures={rest:HTMLImageElement;bg:HTMLImageElement;char:HTMLImageElement;plate:HTMLImageElement};
const KEYS=['rest','bg','char','plate'] as const;
// The decoded images stay referenced per Legend, so every later win paints from them without decoding again.
const textures=new Map<string,LayerTextures>(),loading=new Set<string>();
/** Downloads and decodes these Legends' layers in the background. Until all four are ready, wins use the flat pop. */
export function preloadLayers(ids:Iterable<string>){
  for(const id of ids){
    const l=layersFor(id);
    if(!l||textures.has(id)||loading.has(id))continue;
    loading.add(id);
    const set={} as LayerTextures;
    for(const key of KEYS){const img=new Image();img.src=l[key];set[key]=img;}
    Promise.all(KEYS.map(key=>set[key].decode()))
      .then(()=>{textures.set(id,set);},()=>{})
      .finally(()=>loading.delete(id));
  }
}
/** The layers when they are loaded and match today's portrait, otherwise null. */
export const layersReady=(id:string)=>textures.has(id)?layersFor(id):null;
/** The decoded images for a loaded Legend whose layers still match today's portrait, otherwise null. */
export const layerTextures=(id:string):LayerTextures|null=>layersFor(id)?textures.get(id)??null:null;
