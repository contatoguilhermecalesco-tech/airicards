import fs from "fs"; const dir=process.argv[2];
const CX=700,CY=800,INK="#2a1746",W=16;
const pol=(r,a)=>[CX+r*Math.sin(a*Math.PI/180),CY-r*Math.cos(a*Math.PI/180)];
const arc=(r,a0,a1)=>{const[x0,y0]=pol(r,a0),[x1,y1]=pol(r,a1);return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${Math.abs(a1-a0)>180?1:0} ${a1>a0?1:0} ${x1.toFixed(1)} ${y1.toFixed(1)}`};
const st=(c,w)=>`fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const heart=(x,y,s,f,o=1)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0 32 C-46 2 -38 -34 -14 -34 C-4 -34 0 -26 0 -20 C0 -26 4 -34 14 -34 C38 -34 46 2 0 32 Z" fill="${f}" opacity="${o}"/>`;
const defs=p=>`<defs>
<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.hi}"/><stop offset=".55" stop-color="${p.main}"/><stop offset="1" stop-color="${p.lo}"/></linearGradient>
<radialGradient id="c" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="${p.hi}"/><stop offset=".55" stop-color="${p.main}"/><stop offset="1" stop-color="${p.lo}"/></radialGradient>
<linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.padHi}"/><stop offset="1" stop-color="${p.pad}"/></linearGradient></defs>`;
// arco gordinho com almofada
const band=p=>`<path d="${arc(466,-92,92)}" ${st(INK,96+W)}/><path d="${arc(466,-92,92)}" ${st("url(#bb)",96)}/>
<path d="${arc(432,-58,58)}" ${st(INK,44+W)}/><path d="${arc(432,-58,58)}" ${st(p.pad,44)}/><path d="${arc(441,-54,54)}" ${st(p.padHi,12)} opacity=".8"/>
${[-39,-20,0,20,39].map(a=>{const[x,y]=pol(411,a),[u,v]=pol(451,a);return `<path d="M${x} ${y} L${u} ${v}" ${st(p.padLo,6)} opacity=".55"/>`}).join("")}
<path d="${arc(494,-70,-12)}" ${st("#fff",13)} opacity=".75"/><path d="${arc(494,-5,2)}" ${st("#fff",13)} opacity=".75"/>`;
const bandGrad=p=>`<defs><linearGradient id="bb" gradientUnits="userSpaceOnUse" x1="0" y1="${CY-520}" x2="0" y2="${CY+60}"><stop offset="0" stop-color="${p.hi}"/><stop offset=".45" stop-color="${p.main}"/><stop offset="1" stop-color="${p.lo}"/></linearGradient></defs>`;
// conchas: m=-1 esquerda, 1 direita
const cup=(p,m,face)=>{const x=CX+m*478,y=CY+62; return `<g transform="translate(${x} ${y})"><g transform="rotate(${m*-7})">
<ellipse cx="${-m*52}" cy="4" rx="88" ry="138" fill="${INK}"/><ellipse cx="${-m*52}" cy="4" rx="${88-W/2}" ry="${138-W/2}" fill="url(#k)"/>
${[-70,-25,25,70].map(v=>`<path d="M${-m*122} ${v+4} q${m*16} 4 ${m*30} 0" ${st(p.padLo,6)} opacity=".55"/>`).join("")}
<rect x="-122" y="-150" width="244" height="300" rx="116" fill="${INK}"/><rect x="${-122+W/2}" y="${-150+W/2}" width="${244-W}" height="${300-W}" rx="${116-W/2}" fill="url(#c)"/>
<rect x="-86" y="-108" width="172" height="216" rx="84" fill="${p.face}" stroke="${p.faceLine}" stroke-width="7"/>
<path d="M-78 -108 Q-58 -128 -30 -132" ${st("#fff",13)} opacity=".9"/>
</g><g>${face}</g></g>`};
const blush=(c)=>`<ellipse cx="-54" cy="26" rx="17" ry="10" fill="${c}"/><ellipse cx="54" cy="26" rx="17" ry="10" fill="${c}"/>`;
const w3=(y,c=INK)=>`<path d="M-24 ${y} q2 17 13 17 q11 0 11 -15 q0 15 11 15 q11 0 13 -17" ${st(c,8)}/>`;
const F={
 happy:b=>`<path d="M-56 -22 L-32 -8 L-56 6 M56 -22 L32 -8 L56 6" ${st(INK,10)}/>${blush(b)}${w3(22)}`,
 dots:b=>[-40,40].map(x=>`<ellipse cx="${x}" cy="-8" rx="14" ry="19" fill="${INK}"/><circle cx="${x-5}" cy="-15" r="6" fill="#fff"/><circle cx="${x+5}" cy="0" r="3" fill="#fff"/>`).join("")+blush(b)+w3(22),
 sleepy:b=>`<path d="M-58 -10 q18 16 36 0 M22 -10 q18 16 36 0" ${st(INK,9)}/>${blush(b)}<ellipse cx="0" cy="32" rx="9" ry="11" fill="${INK}"/>`,
 wink:b=>`<path d="M22 -2 q18 -20 36 0" ${st(INK,9)}/><ellipse cx="-40" cy="-8" rx="14" ry="19" fill="${INK}"/><circle cx="-45" cy="-15" r="6" fill="#fff"/>${blush(b)}<path d="M-20 22 Q0 34 20 22 Q18 52 0 52 Q-18 52 -20 22 Z" fill="#ff6f9f" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>`,
 gremlin:b=>`<path d="M-62 -34 L-26 -22 M62 -34 L26 -22" ${st(INK,10)}/>${[-40,40].map(x=>`<ellipse cx="${x}" cy="-2" rx="12" ry="15" fill="${INK}"/><circle cx="${x-4}" cy="-8" r="5" fill="#fff"/>`).join("")}${blush(b)}<path d="M-30 22 Q0 34 30 22" ${st(INK,8)}/><path d="M10 28 L17 46 L25 25 Z" fill="#fff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`,
 smug:b=>`<path d="M-58 -14 H-22 M22 -14 H58" ${st(INK,10)}/><path d="M-50 -12 a10 12 0 0 0 20 0 Z M30 -12 a10 12 0 0 0 20 0 Z" fill="${INK}"/>${blush(b)}<path d="M-26 20 Q4 44 30 14" ${st(INK,8)}/><path d="M-16 28 L-10 44 L-2 32 Z" fill="#fff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`};
const at=(a,s)=>`<g transform="translate(${CX} ${CY}) rotate(${a}) translate(0 -496)">${s}</g>`;
const cat=(p)=>`<path d="M-100 34 Q-96 -66 -34 -142 Q0 -178 34 -142 Q96 -66 100 34 Z" fill="url(#b)" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/><path d="M-56 22 Q-52 -42 -16 -90 Q0 -108 16 -90 Q52 -42 56 22 Z" fill="${p.pad}"/><path d="M-68 -50 Q-52 -90 -32 -114" ${st("#fff",11)} opacity=".8"/>`;
const bunny=(p,fold)=>fold?`<path d="M-62 34 Q-84 -110 -40 -196 Q0 -262 78 -232 Q176 -190 204 -72 Q210 -24 168 -30 Q96 -58 60 -110 Q66 -40 62 34 Z" fill="url(#b)" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/><path d="M54 -186 Q132 -158 166 -74 Q100 -100 64 -150 Z" fill="${p.pad}"/><path d="M50 -116 Q20 -150 -14 -176" ${st(INK,10)}/><path d="M-48 -70 Q-50 -130 -26 -170" ${st("#fff",11)} opacity=".9"/>`
 :`<path d="M-62 34 Q-104 -130 -62 -246 Q-36 -304 0 -304 Q36 -304 62 -246 Q104 -130 62 34 Z" fill="url(#b)" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/><path d="M-30 16 Q-58 -120 -32 -212 Q-18 -250 0 -250 Q18 -250 32 -212 Q58 -120 30 16 Z" fill="${p.pad}"/><path d="M-62 -110 Q-66 -180 -44 -236" ${st("#fff",11)} opacity=".9"/>`;
const bow=(c,h)=>`<g stroke="${INK}" stroke-width="14" stroke-linejoin="round"><path d="M0 0 Q-50 -74 -104 -54 Q-126 0 -104 54 Q-50 74 0 0 Z" fill="${c}"/><path d="M0 0 Q50 -74 104 -54 Q126 0 104 54 Q50 74 0 0 Z" fill="${c}"/><rect x="-28" y="-32" width="56" height="64" rx="24" fill="${h}"/></g><path d="M-88 -30 Q-74 -40 -58 -34 M44 -34 Q62 -42 80 -32" ${st("#fff",9)} opacity=".85"/>`;
const ahoge=p=>`<path d="M-34 20 Q-70 -90 10 -176 Q64 -226 130 -206 Q160 -192 136 -172 Q70 -160 48 -100 Q36 -50 40 20 Z" fill="${p.acc}" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/><path d="M-14 -50 Q-14 -120 44 -168" ${st("#fff",11)} opacity=".7"/>`;
const horn=p=>`<path d="M-52 30 Q-64 -50 -8 -118 Q10 -132 16 -108 Q22 -40 56 30 Z" fill="${p.acc2}" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/><path d="M-30 -20 Q-28 -56 -8 -84" ${st("#fff",10)} opacity=".8"/>`;
const V={
 a:{p:{hi:"#e6dbff",main:"#bda2ff",lo:"#8f6fe6",pad:"#ffa9d4",padHi:"#ffd3ea",padLo:"#e06aa8",face:"#fff7fd",faceLine:"#9a7cf0"},
  back:p=>at(-36,`<g transform="translate(0 8) scale(1.32)">${cat(p)}</g>`)+at(36,`<g transform="translate(0 8) scale(1.32)">${cat(p)}</g>`),front:p=>{const[x,y]=pol(478,0);return heart(x,y,1.05,INK)+heart(x,y-1,.72,"#ff7dbb")},L:F.happy("#ffb0d2"),R:F.dots("#ffb0d2")},
 b:{p:{hi:"#ffffff",main:"#f5ecff",lo:"#cdb8f2",pad:"#ff9ecb",padHi:"#ffcde4",padLo:"#df639c",face:"#fffafc",faceLine:"#ffb0d6"},
  back:p=>at(-24,bunny(p,false))+at(24,bunny(p,true)),front:p=>at(-52,`<g transform="translate(0 22) scale(.92)">${bow("#ff86bd","#ffb5d8")}</g>`),L:F.sleepy("#ffb6d3"),R:F.wink("#ffb6d3")},
 c:{p:{hi:"#8d6fd1",main:"#5c4199",lo:"#3a2769",pad:"#c9a8ff",padHi:"#e8d8ff",padLo:"#8058cf",face:"#efe4ff",faceLine:"#b48cff",acc:"#b388ff",acc2:"#ff8fc4"},
  back:p=>at(-40,`<g transform="translate(0 8) scale(1.6)">${horn(p)}</g>`)+at(40,`<g transform="translate(0 8) scale(-1.6 1.6)">${horn(p)}</g>`)+at(0,`<g transform="translate(0 6) scale(1.2)">${ahoge(p)}</g>`),front:()=>"",L:F.gremlin("#ff9ccb"),R:F.smug("#ff9ccb")}};
for(const[k,v]of Object.entries(V)){const p=v.p;fs.writeFileSync(`${dir}/k${k}.svg`,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 1400" width="1400" height="1400">${defs(p)}${bandGrad(p)}${v.back(p)}${band(p)}${v.front(p)}${cup(p,-1,v.L)}${cup(p,1,v.R)}</svg>`)}
