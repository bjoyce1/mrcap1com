// SPC 713 · illustrated from the back. Model space is 1200 x 720.
const rows=(n:number,f:(i:number)=>string)=>Array.from({length:n},(_,i)=>f(i)).join('');
const pair=(s:string)=>s+'<g transform="translate(1200 0) scale(-1 1)">'+s+'</g>';
const grad=(id:string,colors:string[],horizontal=false)=>'<linearGradient id="pt-'+id+'" x2="'+(horizontal?1:0)+'" y2="'+(horizontal?0:1)+'">'+colors.map((color,i)=>'<stop offset="'+(i/(colors.length-1))+'" stop-color="'+color+'"/>').join('')+'</linearGradient>';
const defs='<defs>'+
grad('red',['#390015','#9b002b','#fc1643','#ff7091','#c50539','#70001d','#300018','#670023','#150b14'])+
grad('lacquer',['#380015','#e41349','#ff6689','#c1003b','#7f002f','#520020','#8b0034','#ec0e43','#37001d'],true)+
grad('trim',['#3c3039','#ffcc86','#fffdf0','#edaf51','#5b311c','#df9442','#f3dba4'])+
grad('silver',['#46364d','#a997b2','#edf6fb','#9990a3','#16131f','#554e58','#f9d1be','#534651','#0c0913'])+
grad('glass',['#160e2b','#4c2847','#c16765','#fa9a5e','#3c1737'])+
grad('lamp',['#ff9871','#fd1f25','#d8000f','#e90022','#9b031f','#ff3821'],true)+
grad('box',['#41323e','#15121c','#050509','#130f1c','#27212d'])+
'<radialGradient id="pt-cone"><stop stop-color="#04040b"/><stop offset=".4" stop-color="#0e0e19"/><stop offset=".85" stop-color="#37343e"/><stop offset=".94" stop-color="#101019"/><stop offset="1" stop-color="#010109"/></radialGradient>'+
'<radialGradient id="pt-cap" fx=".35" fy=".15"><stop stop-color="#827989"/><stop offset=".6" stop-color="#241f2c"/><stop offset="1" stop-color="#080710"/></radialGradient>'+
'<pattern id="pt-stitch" width="60" height="36" patternUnits="userSpaceOnUse"><path fill="none" d="M0 18L30 0L60 18L30 36Z" stroke="#09060d" stroke-width="5"/><path fill="none" d="M0 21L30 3L60 21L30 39" stroke="#634057" stroke-width="1.6"/><circle cx="30" cy="2" r="2.3" fill="#b26b53"/></pattern>'+
'<pattern id="pt-pin" width="4" height="4" patternUnits="userSpaceOnUse"><path stroke="#e5d4da" stroke-opacity=".17" d="M0 2h4"/></pattern></defs>';
const woofer=(x:number,y:number,r:number)=>'<g transform="translate('+x+' '+y+') scale('+r/100+')">'+
'<circle r="103" fill="#020106" stroke="#08040e" stroke-width="7"/><circle r="100" fill="#0b0a12" stroke="url(#pt-silver)" stroke-width="6"/><circle r="91" fill="none" stroke="#b0143d" stroke-width="3"/>'+
rows(10,i=>'<circle cy="-95" r="2.3" fill="#e7dcca" transform="rotate('+i*36+')"/>')+
'<circle r="83" fill="url(#pt-cone)" stroke="#191722" stroke-width="8"/><circle r="76" fill="url(#pt-pin)" stroke="#46424a" stroke-width="1"/>'+
'<g class="pt-bass"><circle r="46" fill="url(#pt-cap)" stroke="black" stroke-width="5"/><circle r="40" stroke="#8d7767" fill="none"/><path fill="#f5cb77" d="M-24 -11L0 6L24 -11L19 0L0 14L-19 0ZM-12 -15L0 -6L12 -15L0 0Z"/></g></g>';
const fin='<g><rect x="124" y="513" width="149" height="171" rx="26" fill="#09080d"/>'+
rows(11,i=>'<path d="M'+(133+i*12)+' 621v59" stroke="#17141e" stroke-width="5"/>')+
'<path d="M125 372L217 329L311 174Q320 154 371 148L222 416Z" fill="url(#pt-lacquer)" stroke="#100817" stroke-width="6"/>'+
'<path d="M192 295L268 222L289 211L239 327L135 366L72 358Q41 350 58 310Q62 288 136 302L164 335Z" fill="url(#pt-red)" stroke="#1c0a1e" stroke-width="5"/>'+
'<path d="M56 319Q110 307 131 315L159 352L62 341Z" fill="#1c1523" stroke="url(#pt-silver)" stroke-width="6"/>'+
'<path d="M78 373L248 301L231 591L89 607Q58 571 70 408Z" fill="url(#pt-lacquer)" stroke="#1f0710" stroke-width="6"/>'+
'<path d="M80 374L233 312L200 382L76 400Z" fill="#ffb3a4" opacity=".7"/><path d="M207 388L229 331L212 563L196 579Z" fill="#390316"/>'+
'<path d="M78 372L208 369L192 594L80 594Z" fill="#130a19" stroke="url(#pt-silver)" stroke-width="9"/>'+
'<path d="M94 386L187 383L175 568L91 570Z" fill="url(#pt-lamp)" stroke="#41051a" stroke-width="5"/>'+
rows(19,i=>'<path d="M94 '+(391+i*9)+'h'+(87-i*.55)+'" stroke="#fe8375" stroke-width="2"/>')+
'<path d="M105 398V558H162L171 398Z" fill="none" stroke="#ffd1a8" stroke-width="6" class="pt-stop"/>'+
'<path d="M134 383L128 577" stroke="#48101d" stroke-width="5"/><path d="M88 466H184M85 512H182" stroke="#2e1520" stroke-width="8"/></g>';
const rear='<ellipse cx="600" cy="663" rx="565" ry="51" fill="#050209" opacity=".84"/>'+
'<path d="M205 332L304 173Q317 138 383 136Q600 122 817 136Q883 138 896 173L995 332Z" fill="url(#pt-red)" stroke="#130516" stroke-width="7"/>'+
'<path d="M251 313L339 174Q600 156 861 174L949 313Z" fill="url(#pt-glass)" stroke="url(#pt-silver)" stroke-width="9"/>'+
rows(10,i=>'<path d="M'+(341-7*i)+' '+(189+12*i)+'h'+(518+14*i)+'" stroke="#170c20" opacity=".65" stroke-width="2"/>')+
pair('<path d="M318 294L343 240Q360 221 437 234L465 296Z" fill="#1f111c"/><path d="M370 174L487 172L359 304L273 302Z" fill="white" opacity=".09"/>')+
'<path d="M97 395L231 293Q600 272 969 293L1103 395L1088 619H112Z" fill="url(#pt-red)" stroke="#170813" stroke-width="7"/>'+pair(fin)+
'<path d="M222 312Q600 284 978 312L971 565H229Z" fill="url(#pt-box)" stroke="url(#pt-trim)" stroke-width="8"/>'+
'<path d="M239 334H961V548H239Z" fill="url(#pt-stitch)" stroke="#08060b" stroke-width="9"/>'+
'<path d="M245 332H955M246 544H954" fill="none" stroke="#fe2c57" stroke-width="4"/>'+
[352,850].map(x=>woofer(x,437,99)).join('')+[531,669].map(x=>woofer(x,437,65)).join('')+
[487,713].map(x=>woofer(x,355,23)+woofer(x,516,23)).join('')+
'<path d="M551 346H649M551 519H649" stroke="#080711" stroke-width="21"/>'+
rows(10,i=>'<path d="M'+(555+10*i)+' 340v11m0 161v11" stroke="'+(i>7?'#ff3a45':'#ffbf58')+'" stroke-width="6"/>')+
'<path d="M76 577Q600 590 1124 577L1111 657Q600 675 89 657Z" fill="url(#pt-silver)" stroke="#140c18" stroke-width="6"/>'+
'<path d="M93 617H1107" stroke="#150f1c" stroke-width="15"/>'+
pair('<rect x="135" y="589" width="81" height="27" rx="3" fill="#ffeccc" stroke="#49424a" stroke-width="4"/><rect x="313" y="575" width="34" height="91" rx="5" fill="url(#pt-silver)" stroke="#170e1d" stroke-width="4"/><path d="M326 587V652" stroke="#181625" stroke-width="15"/><ellipse cx="241" cy="661" rx="42" ry="17" fill="black" stroke="url(#pt-silver)" stroke-width="7"/>')+
'<rect x="492" y="566" width="216" height="106" rx="12" fill="#12101a" stroke="url(#pt-trim)" stroke-width="6"/><g fill="#f8d588" font-family="Arial,sans-serif" font-weight="900" text-anchor="middle"><text x="600" y="593" font-size="19" letter-spacing="5">TEXAS</text><text x="600" y="650" font-size="56" font-style="italic" textLength="175" lengthAdjust="spacingAndGlyphs">SPC 713</text></g>';
const lid='<path d="M222 311Q600 291 978 311L977 87L930 41Q600 18 270 41L223 87Z" fill="url(#pt-red)" stroke="#180414" stroke-width="8"/><path d="M246 287L247 93L284 62Q600 42 916 62L953 93L954 287Z" fill="#23111f" stroke="url(#pt-trim)" stroke-width="5"/><rect x="254" y="92" width="692" height="194" fill="url(#pt-stitch)"/>'+
'<path d="M270 243V117L301 82H899L930 117V243" stroke="#fc4461" fill="none" stroke-width="6"/><path d="M304 98H896" stroke="#fff6cc" stroke-width="9"/>'+
'<g font-weight="1000" font-style="italic" text-anchor="middle" font-family="Impact,Arial Black,system-ui,sans-serif"><text x="600" y="197" font-size="94" textLength="606" lengthAdjust="spacingAndGlyphs" fill="#080714" stroke="#080714" stroke-width="13">POP THE TRUNK</text><text x="600" y="193" font-size="94" textLength="606" lengthAdjust="spacingAndGlyphs" fill="url(#pt-trim)" stroke="#fff3bf" stroke-width="1.5">POP THE TRUNK</text><text x="600" y="245" fill="#fff0ce" letter-spacing="6" font-size="28">SOUTH PARK COALITION</text></g>'+
pair('<path d="M242 319L296 247" stroke="#17121a" stroke-width="22"/><path d="M242 319L296 247" stroke="#978b8a" stroke-width="8"/>')+
'<rect x="544" y="23" width="112" height="24" rx="6" fill="#110b13" stroke="#ba8d61" stroke-width="4"/>';
const closed='<path d="M222 305H978L968 565H232Z" fill="url(#pt-lacquer)" stroke="#4c031b" stroke-width="6"/><path d="M223 308H977L967 366H233Z" fill="url(#pt-red)"/><path d="M231 366H969M237 536H963" stroke="url(#pt-silver)" stroke-width="10"/><path fill="#6b0429" stroke="url(#pt-trim)" stroke-width="8" d="M566 393H634L629 435L600 455L571 435Z"/><text x="600" y="513" fill="#fff0c4" text-anchor="middle" font-size="42" letter-spacing="14" font-style="italic" font-family="serif">Mixhouse</text>';
export const slabArt='<svg viewBox="0 0 1200 720" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">'+defs+rear+'<g class="pt-lid">'+lid+'</g><g class="pt-closed">'+closed+'</g></svg>';

// Original Houston night skyline: two depths of towers drawn from a fixed seed, one continuous piece with no image seams.
function skyline(){
 let seed=713;const r=()=>(seed=seed*16807%2147483647)/2147483647;
 const W=1600,H=300;
 const layer=(near:boolean)=>{
  let x=-30,shapes='',masts='';const lit=['',''];
  while(x<W+30){
   const w=Math.round((near?46:36)+r()*(near?64:50)),tall=r()<.24;
   const h=Math.round((near?55:105)+r()*(near?85:75)+(tall?(near?70:55):0)),y=H-h,kind=Math.floor(r()*5),mid=x+w/2;
   let top=y,d='V'+y+'h'+w;
   if(kind===1){const a=Math.round(w*.18),b=Math.round(w*.14);d='V'+(y+26)+'h'+a+'V'+(y+12)+'h'+b+'V'+y+'h'+(w-2*a-2*b)+'V'+(y+12)+'h'+b+'V'+(y+26)+'h'+a;top=y+26}
   else if(kind===2){d='V'+(y+30)+'L'+mid+' '+y+'L'+(x+w)+' '+(y+30);top=y+30}
   else if(kind===3){const drop=Math.round(w*.4);d='V'+(y+drop)+'L'+(x+w)+' '+y;top=y+drop}
   else if(kind===4){const a=Math.round(w*.3);d='V'+y+'h'+a+'v-12h'+(w-2*a)+'v12h'+a}
   shapes+='M'+x+' '+H+d+'V'+H+'Z';
   if(kind===2||kind===4||tall){
    const foot=kind===4?y-12:kind===3?y+Math.round(w*.2):kind===1?y:kind===2?y:y,len=Math.round(14+r()*22),mx=kind===3?x+w/2:mid;
    masts+='<path d="M'+mx+' '+foot+'v-'+len+'" stroke="'+(near?'#150d1f':'#3a2444')+'" stroke-width="2"/><circle class="pt-beacon" cx="'+mx+'" cy="'+(foot-len-1)+'" r="'+(near?2.4:1.8)+'" fill="#ff4b4b"/>';
   }
   for(let cx=x+6;cx<=x+w-9;cx+=9)for(let cy=top+10;cy<=H-16;cy+=13)if(r()<(near?.2:.08))lit[r()<.5?0:1]+='M'+cx+' '+cy+'h3v5h-3z';
   x+=w+Math.round(r()*(near?16:8))-(near?3:0);
  }
  return '<path d="'+shapes+'" fill="url(#pt-'+(near?'near':'far')+')"/><path d="'+lit[0]+'" fill="'+(near?'#ffd98a':'#ffb07a')+'" opacity="'+(near?.9:.5)+'"/><path d="'+lit[1]+'" fill="'+(near?'#f39a4c':'#d9795f')+'" opacity="'+(near?.6:.35)+'"/>'+masts;
 };
 const fade=(id:string,colors:string[],y:number)=>'<linearGradient id="pt-'+id+'" gradientUnits="userSpaceOnUse" x1="0" y1="'+y+'" x2="0" y2="'+H+'">'+colors.map((c,i)=>'<stop offset="'+(i/(colors.length-1))+'" stop-color="'+c.slice(0,7)+'" stop-opacity="'+(c.length>7?parseInt(c.slice(7),16)/255:1)+'"/>').join('')+'</linearGradient>';
 return '<svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMax slice" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs>'+
 fade('far',['#35213f','#57293f','#8a3d42','#b95a48'],60)+fade('near',['#0d0817','#170c1f','#2a1429','#55242f'],90)+fade('haze',['#e5835300','#e5835370'],150)+fade('glow',['#e5835300','#f09a5c99'],215)+
 '</defs>'+layer(false)+'<rect y="150" width="'+W+'" height="150" fill="url(#pt-haze)"/>'+layer(true)+'<rect y="215" width="'+W+'" height="85" fill="url(#pt-glow)"/></svg>';
}
export const skylineArt=skyline();
