import fs from "fs"; const dir=process.argv[2],INK="#1d0f38";
const R=n=>{const v=Math.sin(n*127.1+3)*43758.5453;return v-Math.floor(v)},f=n=>n.toFixed(1);
const st=(c,w)=>`fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const defs=`<defs>
<linearGradient id="sky" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#150a33"/><stop offset=".5" stop-color="#2a155f"/><stop offset="1" stop-color="#0d0622"/></linearGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#a77aff" stop-opacity=".62"/><stop offset="1" stop-color="#a77aff" stop-opacity="0"/></radialGradient>
<radialGradient id="dim"><stop offset="0" stop-color="#120830" stop-opacity=".75"/><stop offset="1" stop-color="#120830" stop-opacity="0"/></radialGradient>
<linearGradient id="gold" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fff0bd"/><stop offset=".45" stop-color="#f3b95c"/><stop offset="1" stop-color="#b8702c"/></linearGradient>
<radialGradient id="lil" cx=".36" cy=".26" r=".9"><stop offset="0" stop-color="#f3ecff"/><stop offset=".5" stop-color="#cdb6ff"/><stop offset="1" stop-color="#9a7cf0"/></radialGradient>
<linearGradient id="vio" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#c08bff"/><stop offset=".5" stop-color="#8446e8"/><stop offset="1" stop-color="#4a1fa0"/></linearGradient>
<linearGradient id="cl1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2796"/><stop offset="1" stop-color="#1b0c40"/></linearGradient>
<linearGradient id="cl2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c1563"/><stop offset="1" stop-color="#0f0628"/></linearGradient></defs>`;
const svg=(n,w,h,b,pw=w,ph=h)=>fs.writeFileSync(`${dir}/${n}.svg`,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${pw}" height="${ph}">${defs}${b}</svg>`);
const spark=(x,y,s,c="url(#gold)",o="")=>`<path d="M${x} ${y-s} Q${x+s*.14} ${y-s*.14} ${x+s*.72} ${y} Q${x+s*.14} ${y+s*.14} ${x} ${y+s} Q${x-s*.14} ${y+s*.14} ${x-s*.72} ${y} Q${x-s*.14} ${y-s*.14} ${x} ${y-s}Z" fill="${c}" ${o}/>`;
const fire=(cx,cy,r,c,c2,n=18,w=5,op=1)=>{let o=`<g opacity="${op}">`;for(let i=0;i<n;i++){const a=i/n*6.283,k=i%2?1:.72,x=Math.cos(a),y=Math.sin(a),d=r*.1*k;o+=`<path d="M${f(cx+x*r*.24)} ${f(cy+y*r*.24)} Q${f(cx+x*r*.62*k)} ${f(cy+y*r*.62*k-d)} ${f(cx+x*r*k*.9)} ${f(cy+y*r*k*.9+d)}" ${st(i%2?c:c2,w)}/><circle cx="${f(cx+x*r*k)}" cy="${f(cy+y*r*k+d*1.5)}" r="${w*.85}" fill="${c2}"/>`}return o+spark(cx,cy,r*.16,"#fff6da")+"</g>"};
const cloud=(W,H,y,seed,fill,edge,min,max)=>{let x=-40,d=`M-40 ${y}`,i=0;while(x<W+40){const r=min+R(seed+i++)*(max-min);d+=` a${f(r)} ${f(r*.82)} 0 0 1 ${f(r*2)} ${f((R(seed+i*3)-.5)*18)}`;x+=r*2}return `<path d="${d} L${W+400} ${H+40} L-40 ${H+40}Z" fill="${fill}" stroke="${edge}" stroke-width="5"/>`};
const stars=(W,H,n,s=1)=>Array.from({length:n},(_,i)=>i%6?`<circle cx="${f(R(i+60)*W)}" cy="${f(R(i+190)*H)}" r="${f(1.2+R(i+9)*2.6*s)}" fill="${i%3?"#e8dcff":"#ffd88f"}" opacity="${f(.25+R(i)*.6)}"/>`:spark(R(i+60)*W,R(i+190)*H,7+R(i)*11,i%4?"#d9c4ff":"#ffd88f",`opacity="${f(.4+R(i)*.5)}"`)).join("");

// ---- Mesa 1600x900: centro calmo para a carta
svg("v-mesa",1600,900,`<rect width="1600" height="900" fill="url(#sky)"/><ellipse cx="800" cy="200" rx="1000" ry="520" fill="url(#halo)" opacity=".5"/>${stars(1600,640,110)}
${fire(215,215,190,"#ffc766","#ffe9b0",24,6)}${fire(1390,190,205,"#b06bff","#e3c6ff",24,6)}${fire(1180,90,92,"#ff8fc8","#ffd3ea",16,4,.8)}${fire(430,80,84,"#b06bff","#e3c6ff",16,4,.75)}${fire(80,470,96,"#ff8fc8","#ffd3ea",16,4,.7)}${fire(1530,470,100,"#ffc766","#ffe9b0",16,4,.75)}
<ellipse cx="800" cy="440" rx="560" ry="430" fill="url(#dim)"/>
${cloud(1600,900,700,5,"url(#cl1)","#7d54d6",60,125)}${cloud(1600,900,780,31,"url(#cl2)","#e0a24e",55,110)}${cloud(1600,900,855,77,"#0d0524","#7d54d6",45,90)}${spark(230,790,26)}${spark(1390,800,30)}${spark(800,845,20,"#d9c4ff")}`);

// ---- Relógio (pingente)
const clock=`<g stroke-linejoin="round"><circle cx="256" cy="46" r="30" fill="none" stroke="${INK}" stroke-width="34"/><circle cx="256" cy="46" r="30" fill="none" stroke="url(#gold)" stroke-width="15"/>
<path d="M76 208 Q52 106 84 78 Q104 62 130 82 L206 142Z M436 208 Q460 106 428 78 Q408 62 382 82 L306 142Z" fill="url(#vio)" stroke="${INK}" stroke-width="18"/><path d="M98 168 Q88 118 100 108 L156 150Z M414 168 Q424 118 412 108 L356 150Z" fill="#ff9fcf"/>
<circle cx="256" cy="294" r="200" fill="url(#gold)" stroke="${INK}" stroke-width="18"/><circle cx="256" cy="294" r="162" fill="url(#lil)" stroke="${INK}" stroke-width="13"/>
${Array.from({length:12},(_,i)=>{const a=i*Math.PI/6,x=256+Math.sin(a)*138,y=294-Math.cos(a)*138;return i%3?`<circle cx="${f(x)}" cy="${f(y)}" r="6" fill="#6c45c4"/>`:spark(+f(x),+f(y),19,"#6c45c4")}).join("")}
<path d="M256 298 V186" ${st(INK,17)}/><path d="M248 298 L240 224" ${st("#6c45c4",15)}/><circle cx="254" cy="298" r="15" fill="url(#gold)" stroke="${INK}" stroke-width="8"/>
<path d="M162 322 q20 -24 40 0 M310 322 q20 -24 40 0" ${st(INK,14)}/><ellipse cx="160" cy="356" rx="22" ry="13" fill="#ff9fcf"/><ellipse cx="352" cy="356" rx="22" ry="13" fill="#ff9fcf"/><path d="M226 346 q2 20 15 20 q15 0 15 -16 q0 16 15 16 q13 0 15 -20" ${st(INK,11)}/>
<path d="M88 232 Q116 160 180 130" ${st("#fffbe8",14)} opacity=".85"/></g>`;
svg("v-relogio",512,512,clock,640,640);

// ---- Moldura (fatias de 28%)
const sq=(z,c)=>`<path d="M112 ${112-z} Q${112+z*.2} ${112-z*.2} ${112+z} 112 Q${112+z*.2} ${112+z*.2} 112 ${112+z} Q${112-z*.2} ${112+z*.2} ${112-z} 112 Q${112-z*.2} ${112-z*.2} 112 ${112-z}Z" fill="${c}"/>`;
const cor=`${sq(108,INK)}${sq(88,"url(#gold)")}<path d="M112 72 L140 112 L112 152 L84 112Z" fill="url(#vio)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/><path d="M112 82 L124 108 L100 112Z" fill="#ecd9ff" opacity=".85"/>`;
const frame=`<rect x="100" y="100" width="400" height="400" rx="56" ${st(INK,46)}/><rect x="100" y="100" width="400" height="400" rx="56" ${st("#d99a48",28)}/><rect x="94" y="94" width="412" height="412" rx="60" ${st("#ffe7a8",8)}/><rect x="116" y="116" width="368" height="368" rx="42" ${st("#8446e8",9)}/>${[0,90,180,270].map(a=>`<g transform="rotate(${a} 300 300)">${cor}</g>`).join("")}`;
svg("v-moldura",600,600,frame);

// ---- Ícones
const card=(x,y,w,h,r,art)=>`<g transform="translate(${x} ${y}) rotate(${r})"><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="26" fill="url(#vio)" stroke="${INK}" stroke-width="16"/><rect x="${-w/2+18}" y="${-h/2+18}" width="${w-36}" height="${h-36}" rx="14" ${st("#f3b95c",6)}/>${art}</g>`;
const frameIcon=`<g transform="translate(256 256) scale(.8) translate(-300 -300)"><rect x="112" y="112" width="376" height="376" rx="44" fill="#2a155f"/>${spark(300,300,92,"#d9c4ff",'opacity=".9"')}${frame}</g>`;
svg("v-i-moldura",512,512,frameIcon);
const tableIcon=`<clipPath id="tc"><rect x="34" y="112" width="444" height="288" rx="40"/></clipPath><g clip-path="url(#tc)"><g transform="translate(34 112)"><rect width="444" height="288" fill="url(#sky)"/><circle cx="222" cy="100" r="260" fill="url(#halo)"/>${stars(444,200,24)}${fire(92,86,76,"#ffc766","#ffe9b0",14,5)}${fire(350,88,82,"#c58bff","#eddcff",14,5)}${cloud(444,288,216,5,"url(#cl1)","#7d54d6",34,56)}${cloud(444,288,256,31,"url(#cl2)","#e0a24e",32,54)}</g></g><rect x="34" y="112" width="444" height="288" rx="40" ${st(INK,30)}/><rect x="34" y="112" width="444" height="288" rx="40" ${st("#f3b95c",13)}/><g transform="translate(256 262)"><rect x="-52" y="-74" width="104" height="148" rx="16" fill="url(#lil)" stroke="${INK}" stroke-width="13"/>${spark(0,0,36,"#7d4fe0")}</g>`;
svg("v-i-mesa",512,512,tableIcon);
const txt=(s,x,y,z,fill)=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="${z}" stroke="${INK}" stroke-width="${z*.17}" stroke-linejoin="round" paint-order="stroke" fill="${fill}">${s}</text>`;
const titleIcon=`<path d="M40 210 L104 222 L104 356 L28 372 L66 304Z M472 210 L408 222 L408 356 L484 372 L446 304Z" fill="#4a1fa0" stroke="${INK}" stroke-width="15" stroke-linejoin="round"/><path d="M80 180 Q256 138 432 180 L432 326 Q256 284 80 326Z" fill="url(#vio)" stroke="${INK}" stroke-width="17" stroke-linejoin="round"/><path d="M98 199 Q256 161 414 199 M98 303 Q256 265 414 303" ${st("#f3b95c",6)}/>${txt("2027",256,272,112,"url(#gold)")}${spark(256,98,50,INK)}${spark(256,98,38)}${spark(150,118,24,"#d9c4ff")}${spark(362,118,24,"#d9c4ff")}${spark(256,392,24,"#d9c4ff")}`;
svg("v-i-titulo",512,512,titleIcon);
const cry=(a,s=1)=>`<g transform="rotate(${a} 256 256) translate(256 62) scale(${s})"><path d="M0 -50 L27 -6 L0 50 L-27 -6Z" fill="url(#lil)" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/><path d="M0 -50 L0 50 M-27 -6 H27" ${st("#8f6fe6",5)}/></g>`;
const auraIcon=`<circle cx="256" cy="256" r="250" fill="url(#halo)"/><circle cx="256" cy="256" r="192" ${st(INK,38)}/><circle cx="256" cy="256" r="192" ${st("#c4b5fd",20)}/><circle cx="256" cy="256" r="172" ${st("#f9a8d4",8)}/><circle cx="256" cy="256" r="138" fill="#2a155f"/>${spark(256,256,104,INK)}${spark(256,256,86,"#fff3cf")}${[0,60,120,180,240,300].map((a,i)=>cry(a,i%3?.72:1)).join("")}`;
svg("v-i-aura",512,512,auraIcon);
const zig=(y,dy)=>{let d="";for(let i=0;i<12;i++)d+=` l12 ${i%2?-dy:dy}`;return d};
const pack=`${card(168,262,200,290,-17,spark(0,0,50,"#f9a8d4"))}${card(348,262,200,290,17,spark(0,0,50,"#f9a8d4"))}<g transform="translate(112 46)"><path d="M0 22${zig(0,-22)} l0 0 h0 L288 22 V398 ${Array.from({length:12},(_,i)=>`l-24 ${i%2?-18:18}`).join(" ")} Z" fill="url(#vio)" stroke="${INK}" stroke-width="17" stroke-linejoin="round"/></g>`;
const packOk=`${card(160,256,200,290,-17,spark(0,0,50,"#f9a8d4"))}${card(352,256,200,290,17,spark(0,0,50,"#f9a8d4"))}<path d="M128 70 ${Array.from({length:8},(_,i)=>`L${128+(i+.5)*32} 48 L${128+(i+1)*32} 70`).join(" ")} V442 ${Array.from({length:8},(_,i)=>`L${384-(i+.5)*32} 464 L${384-(i+1)*32} 442`).join(" ")} Z" fill="url(#vio)" stroke="${INK}" stroke-width="17" stroke-linejoin="round"/><path d="M140 106 H372 M140 406 H372" ${st("#f3b95c",9)}/>${spark(256,256,112,INK)}${spark(256,256,94)}${spark(256,256,40,"#fff8e0")}<path d="M154 138 V300" ${st("#fff",10)} opacity=".4"/>`;
svg("v-i-pacote",512,512,packOk);

// ---- Fundos 1672x941 (arte à esquerda, texto à direita)
const splash=(n,art,seed=0,z=470)=>svg("v-s-"+n,1672,941,`<rect width="1672" height="941" fill="url(#sky)"/><circle cx="380" cy="420" r="640" fill="url(#halo)"/>${stars(1672,700,70,1.3)}${fire(110,180,120,"#b06bff","#e3c6ff",18,5,.75)}${fire(545,105,68,"#ffc766","#ffe9b0",18,5,.8)}${fire(1330,190,150,"#b06bff","#e3c6ff",20,5,.3)}${cloud(1672,941,650,5+seed,"url(#cl1)","#7d54d6",60,120)}${cloud(1672,941,740,31+seed,"url(#cl2)","#b98243",60,120)}<ellipse cx="375" cy="650" rx="210" ry="26" fill="#08031a" opacity=".45"/><g transform="translate(${375-z/2} ${660-z}) scale(${z/512})">${art}</g>`);
splash("titulo",titleIcon,1,500);splash("mesa",tableIcon,2,440);splash("moldura",frameIcon,3,480);splash("relogio",clock,4,450);splash("aura",auraIcon,5,480);splash("pacote",packOk,6,490);
