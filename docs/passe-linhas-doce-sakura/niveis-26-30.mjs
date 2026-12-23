// Artes dos níveis 26 a 30: itens, ícones e fundos.
// 26 Doce Encanto (título), 27 Selo do Luar, 28 Chuva de Balinhas, 29 Moldura do Luar, 30 Tiara da Lua.
// Uso: node niveis-26-30.mjs <pasta>   (gera os SVGs)
import fs from "fs";
const dir = process.argv[2], INK = "#120f33";
const R = (n) => { const v = Math.sin(n * 127.1 + 3) * 43758.5453; return v - Math.floor(v); };
const f = (n) => n.toFixed(1);
const st = (c, w) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const lg = (id, a, b, c, x2 = ".4") => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
const defs = `<defs>
${lg("sky", "#0c0e2c", "#232460", "#3b2f86", "0")}
${lg("rib", "#9d8bff", "#6d5bd0", "#3a2f94")}
${lg("moon", "#ffffff", "#e8ecff", "#a9b2f5")}
${lg("lan", "#ffe9c4", "#ffb98f", "#f07fae", "0")}
${lg("h1", "#2c2a78", "#201f5c", "#14143f", "0")}
${lg("h2", "#1b1f4a", "#13153a", "#0a0b24", "0")}
<radialGradient id="pet" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="125"><stop offset="0" stop-color="#e0609c"/><stop offset=".42" stop-color="#f7a3c8"/><stop offset="1" stop-color="#ffe3ef"/></radialGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#cfd4ff" stop-opacity=".6"/><stop offset="1" stop-color="#8f86ff" stop-opacity="0"/></radialGradient>
<radialGradient id="warm"><stop offset="0" stop-color="#ffc79a" stop-opacity=".55"/><stop offset="1" stop-color="#ffc79a" stop-opacity="0"/></radialGradient></defs>`;
const svg = (n, w, h, b, pw = w, ph = h) => fs.writeFileSync(`${dir}/${n}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${pw}" height="${ph}">${defs}${b}</svg>`);

const spark = (x, y, s, c, o = "") => `<path d="M${x} ${y - s} Q${x + s * .14} ${y - s * .14} ${x + s * .72} ${y} Q${x + s * .14} ${y + s * .14} ${x} ${y + s} Q${x - s * .14} ${y + s * .14} ${x - s * .72} ${y} Q${x - s * .14} ${y - s * .14} ${x} ${y - s}Z" fill="${c}" ${o}/>`;
const PETAL = "M0 0 C-34 -16 -74 -62 -50 -104 Q-38 -124 -16 -120 L0 -100 L16 -120 Q38 -124 50 -104 C74 -62 34 -16 0 0Z";
const five = (fn) => [0, 72, 144, 216, 288].map((a) => `<g transform="rotate(${a})">${fn()}</g>`).join("");
// Flor: contorno grosso atrás, pétalas, brilho e miolo
const flower = (x, y, s, rot = 0, detail = true, w = 16) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
${five(() => `<path d="${PETAL}" fill="${INK}" stroke="${INK}" stroke-width="${w * 2}" stroke-linejoin="round"/>`)}
${five(() => `<path d="${PETAL}" fill="url(#pet)" stroke="${INK}" stroke-width="${detail ? 7 : 5}" stroke-linejoin="round"/>${detail ? `<path d="M-40 -72 Q-42 -92 -30 -104" ${st("#ffffff", 8)} opacity=".9"/>` : ""}`)}
${detail ? five(() => `<path d="M0 -20 V-50" ${st("#fff0b8", 6)}/><circle cy="-56" r="8" fill="#ffd77a" stroke="${INK}" stroke-width="3"/>`) : ""}
<circle r="${detail ? 17 : 20}" fill="#ffd77a" stroke="${INK}" stroke-width="6"/></g>`;
const petal = (x, y, s, rot, o = 1) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s * 100)}e-2)" opacity="${f(o)}"><path d="${PETAL}" transform="translate(0 60)" fill="#f9b9d4" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/></g>`;
const W = 1672, H = 941, CX = 1185, CY = 300;
const stars = Array.from({ length: 80 }, (_, i) => i % 7 ? `<circle cx="${f(R(i + 60) * W)}" cy="${f(R(i + 190) * 640)}" r="${f(1.2 + R(i + 9) * 2.8)}" fill="#e8ecff" opacity="${f(.25 + R(i) * .6)}"/>` : spark(+f(R(i + 60) * W), +f(R(i + 190) * 560), +f(8 + R(i) * 11), "#d5ccff", 'opacity=".7"')).join("");
const hill = (y, seed, fill, edge, min, max) => { let x = -40, d = `M-40 ${y}`, i = 0; while (x < W + 40) { const r = min + R(seed + i++) * (max - min); d += ` a${f(r)} ${f(r * .8)} 0 0 1 ${f(r * 2)} 0`; x += r * 2; } return `<path d="${d} V${H + 40} H-40Z" fill="${fill}" stroke="${edge}" stroke-width="5"/>`; };
const BR = "M1720 40 C1610 70 1560 20 1440 62 C1370 86 1330 60 1250 84 M1560 44 C1530 100 1540 130 1500 168 M1690 60 C1650 160 1660 230 1610 300 M1400 72 C1390 40 1360 20 1330 6";
const branch = `<path d="${BR}" ${st(INK, 34)}/><path d="${BR}" ${st("#4b356f", 18)}/>`;
const blossoms = [[1250, 84, .34, 10], [1330, 22, .36, 40], [1405, 70, .44, 0], [1480, 40, .36, 25], [1500, 172, .42, 15], [1565, 58, .5, 50], [1610, 304, .42, 5], [1655, 180, .5, 30], [1640, 40, .46, 12]].map(([x, y, s, r]) => flower(x, y, s, r, false)).join("");
const fall = Array.from({ length: 22 }, (_, i) => petal(R(i + 7) * W, 60 + R(i + 41) * 640, .16 + R(i + 5) * .2, R(i + 77) * 360, R(i + 7) * W < 760 ? .45 : .95)).join("");
const CH = "#3d1232"; // contorno da linha Doce
const D2 = `<defs>
${lg("dsky", "#2a0d2e", "#64245a", "#b04a86", "0")}
${lg("drib", "#ffc0da", "#ff8fb8", "#d9548e")}
${lg("frost", "#fff6fb", "#ffc3dc", "#ff8fb8", "0")}
${lg("wrap", "#c9fbe9", "#9be8d0", "#54bfa0")}
${lg("dh1", "#a8437f", "#7c2e64", "#4d1b45", "0")}
${lg("dh2", "#5e2150", "#45173d", "#270c26", "0")}
${lg("silver", "#ffffff", "#d5dbff", "#8f97e6")}
<radialGradient id="dglow"><stop offset="0" stop-color="#ffd3e6" stop-opacity=".6"/><stop offset="1" stop-color="#ff9cc6" stop-opacity="0"/></radialGradient>
<radialGradient id="night" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#5a50c4"/><stop offset=".6" stop-color="#2b2a7a"/><stop offset="1" stop-color="#17184a"/></radialGradient>
<radialGradient id="gem" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#c9beff"/><stop offset="1" stop-color="#6d5bd0"/></radialGradient></defs>`;
const both = (d, a, fill, ink, w) => `<path d="${d}" fill="${fill}" stroke="${ink}" stroke-width="${w}" stroke-linejoin="round" ${a}/>`;

// Bala embrulhada, ~200 de largura, centro em 0,0
const candy = (x, y, s, rot, c1, c2) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${s})">
${[1, -1].map((d) => both(`M${d * 44} 0 L${d * 104} -46 Q${d * 94} -22 ${d * 112} -8 Q${d * 98} 8 ${d * 108} 24 Q${d * 92} 28 ${d * 100} 48Z`, "", c2, CH, 13) + `<path d="M${d * 62} -4 L${d * 86} -16 M${d * 62} 8 L${d * 84} 20" ${st(CH, 6)} opacity=".45"/>`).join("")}
<circle r="56" fill="${c1}" stroke="${CH}" stroke-width="14"/>
${[0, 120, 240].map((a) => `<path d="M0 0 C10 -20 6 -38 -6 -48 A48 48 0 0 1 32 -36 C30 -16 18 -4 0 0Z" fill="${c2}" transform="rotate(${a})"/>`).join("")}
<path d="M-34 -20 Q-26 -36 -12 -40" ${st("#ffffff", 9)}/></g>`;
const PK = ["#ff9cc6", "#fff1e0"], MT = ["#9be8d0", "#ffffff"], YL = ["#ffe08a", "#ff8fb8"];
const sprinkles = (pts) => pts.map(([x, y, r, c]) => `<rect x="-5" y="-13" width="10" height="26" rx="5" transform="translate(${x} ${y}) rotate(${r})" fill="${c}"/>`).join("");
const ribbon = (fill, tail, ink, line) => `<path d="M44 332 L112 346 L112 462 L30 480 L66 408Z M468 332 L400 346 L400 462 L482 480 L446 408Z" fill="${tail}" stroke="${ink}" stroke-width="16" stroke-linejoin="round"/><path d="M78 322 Q256 372 434 322 L434 444 Q256 494 78 444Z" fill="${fill}" stroke="${ink}" stroke-width="18" stroke-linejoin="round"/><path d="M97 345 Q256 389 415 345 M97 427 Q256 471 415 427" ${st(line, 7)}/>`;
const heart = (x, y, s, c, ink = CH, w = 0) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 34 C-46 4 -40 -34 -16 -34 C-4 -34 0 -24 0 -20 C0 -24 4 -34 16 -34 C40 -34 46 4 0 34Z" fill="${c}" ${w ? `stroke="${ink}" stroke-width="${w}" stroke-linejoin="round"` : ""}/>`;

// ---- 26: título Doce Encanto (cupcake na fita)
const cupcake = `<path d="M150 214 H362 L338 352 Q256 372 174 352Z" fill="url(#wrap)" stroke="${CH}" stroke-width="16" stroke-linejoin="round"/><path d="M200 224 L210 344 M256 226 V350 M312 224 L302 344" ${st("#3f9f84", 7)}/>
<path d="M136 232 C104 214 116 164 156 164 C146 126 180 106 206 114 C214 70 298 70 306 114 C332 106 366 126 356 164 C396 164 408 214 376 232 Q352 246 330 228 Q306 250 280 230 Q256 252 232 230 Q206 250 182 228 Q160 246 136 232Z" fill="url(#frost)" stroke="${CH}" stroke-width="17" stroke-linejoin="round"/>
<path d="M170 176 Q256 208 342 176 M214 126 Q256 146 298 126" ${st("#f277a8", 8)} opacity=".6"/><path d="M146 196 Q144 184 158 180" ${st("#ffffff", 10)}/>
${sprinkles([[196, 152, 40, "#54bfa0"], [256, 178, -20, "#ffb52e"], [316, 154, 60, "#8f7bf0"], [230, 110, 75, "#8f7bf0"], [292, 108, 15, "#54bfa0"], [350, 204, 10, "#ffb52e"], [214, 212, 80, "#54bfa0"], [300, 210, -50, "#ff5c93"]])}
<path d="M258 52 Q262 24 292 18" ${st(CH, 11)}/><circle cx="256" cy="68" r="27" fill="#ff4f7d" stroke="${CH}" stroke-width="13"/><path d="M245 62 Q248 54 256 53" ${st("#ffffff", 7)}/>`;
const tituloDoce = `${cupcake}${ribbon("url(#drib)", "#c0447c", CH, "#fff1e0")}${heart(150, 398, .62, "#fffaf4")}${heart(256, 415, .74, "#fffaf4")}${heart(362, 398, .62, "#fffaf4")}
${spark(76, 214, 34, CH)}${spark(76, 214, 22, "#ffe08a")}${spark(442, 120, 38, CH)}${spark(442, 120, 25, "#ffe08a")}${spark(452, 262, 18, "#ffd3e6")}${spark(98, 92, 18, "#ffd3e6")}`;
svg("encanto-icone", 512, 512, D2 + tituloDoce, 1024, 1024);

// ---- 27: Selo do Luar (medalhão com lua e flor)
const selo = `${Array.from({ length: 12 }, (_, i) => `<g transform="rotate(${i * 30} 256 256) translate(256 118) scale(.82)"><path d="${PETAL}" transform="translate(0 30)" fill="${i % 2 ? "#f7a3c8" : "#ffd3e6"}" stroke="${INK}" stroke-width="17" stroke-linejoin="round"/></g>`).join("")}
<circle cx="256" cy="256" r="166" fill="url(#silver)" stroke="${INK}" stroke-width="16"/><circle cx="256" cy="256" r="134" fill="url(#night)" stroke="${INK}" stroke-width="12"/>
<path d="M284 146 A112 112 0 1 0 356 306 A88 88 0 1 1 284 146Z" fill="url(#moon)" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>
${flower(296, 248, .56, 0, true, 12)}${spark(338, 168, 19, "#ffd77a")}${spark(222, 340, 0, "#fff")}
<path d="M112 226 Q126 154 186 122" ${st("#ffffff", 10)}/>`;
svg("item-selo", 512, 512, D2 + selo, 512, 512);
svg("selo-icone", 512, 512, D2 + selo, 1024, 1024);

// ---- 28: Chuva de Balinhas
svg("item-balinha", 512, 512, D2 + candy(256, 256, 2.05, -24, ...PK), 512, 512);
const balas = `${candy(168, 330, 1.34, -28, ...MT)}${candy(352, 366, 1.2, 24, ...YL)}${candy(268, 164, 1.62, 14, ...PK)}
${spark(72, 158, 36, CH)}${spark(72, 158, 23, "#ffe08a")}${spark(452, 226, 28, CH)}${spark(452, 226, 17, "#ffe08a")}${heart(420, 74, .62, "#ff8fb8", CH, 16)}${heart(70, 446, .5, "#ff8fb8", CH, 18)}`;
svg("balinhas-icone", 512, 512, D2 + balas, 1024, 1024);

// ---- 29: Moldura do Luar (600x600, fatias de 28%)
// No item a flor precisa caber na fatia do canto (186px); no ícone pode ser maior.
const corner = (k) => flower(112, 112, k, -45, true, 13);
const moldura = (k) => `<rect x="100" y="100" width="400" height="400" rx="50" ${st(INK, 46)}/><rect x="100" y="100" width="400" height="400" rx="50" ${st("#6d5bd0", 28)}/><rect x="93" y="93" width="414" height="414" rx="56" ${st("#cfc6ff", 7)}/><rect x="114" y="114" width="372" height="372" rx="38" ${st("#f7a3c8", 8)}/>${[0, 90, 180, 270].map((a) => `<g transform="rotate(${a} 300 300)">${corner(k)}</g>`).join("")}`;
svg("item-moldura", 600, 600, D2 + moldura(.52), 600, 600);
const molduraIcon = `<g transform="translate(256 256) scale(.84) translate(-300 -300)"><rect x="104" y="104" width="392" height="392" rx="40" fill="url(#night)"/>
<path transform="translate(116 116) scale(.7)" d="M286 60 A140 140 0 1 0 384 268 A112 112 0 1 1 286 60Z" fill="url(#moon)" stroke="${INK}" stroke-width="14" stroke-linejoin="round"/>${spark(382, 220, 34, "#ffd77a")}${spark(414, 330, 20, "#d5ccff")}${spark(352, 372, 15, "#ffd3e6")}${moldura(.68)}</g>`;
svg("moldura-icone", 512, 512, D2 + molduraIcon, 1024, 1024);

// ---- 30: Tiara da Lua (chapéu do avatar): a faixa é a parte mais larga
const tiara = `<path d="M40 372 Q60 268 132 250 Q160 196 256 188 Q352 196 380 250 Q452 268 472 372 Q256 290 40 372Z" fill="url(#silver)" stroke="${INK}" stroke-width="18" stroke-linejoin="round"/>
<path d="M78 332 Q256 256 434 332" ${st("#6d5bd0", 9)}/><path d="M100 290 Q126 268 156 262" ${st("#ffffff", 9)}/>
<path d="M34 366 Q256 280 478 366 L486 420 Q256 330 26 420Z" fill="url(#rib)" stroke="${INK}" stroke-width="18" stroke-linejoin="round"/>
${[[150, 358], [362, 358]].map(([x, y]) => `<path d="M${x} ${y - 24} L${x + 16} ${y} L${x} ${y + 24} L${x - 16} ${y}Z" fill="url(#gem)" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`).join("")}
<path d="M276 28 A104 104 0 1 0 340 176 A82 82 0 1 1 276 28Z" fill="url(#moon)" stroke="${INK}" stroke-width="16" stroke-linejoin="round" transform="translate(6 8)"/>
<path d="M172 96 Q156 126 168 160" ${st("#ffffff", 9)}/>
<path d="M300 66 L318 92 L300 124 L282 92Z" fill="url(#gem)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
${flower(256, 268, .6, 0, true, 14)}${flower(110, 288, .44, -18, true, 16)}${flower(402, 288, .44, 18, true, 16)}`;
svg("item-tiara", 512, 512, D2 + tiara, 1024, 1024);
const tiaraIcon = `<g transform="translate(0 34)">${tiara}</g>${spark(438, 118, 36, INK)}${spark(438, 118, 24, "#ffd77a")}${spark(70, 170, 30, INK)}${spark(70, 170, 19, "#ffd77a")}${spark(462, 224, 16, "#d5ccff")}`;
svg("tiara-icone", 512, 512, D2 + tiaraIcon, 1024, 1024);

// ---- Fundos 1672x941: arte à direita, texto à esquerda
const rings = (c) => `<circle cx="${CX}" cy="${CY}" r="275" fill="${c}" opacity=".15"/><circle cx="${CX}" cy="${CY}" r="228" fill="${c}" opacity=".18"/>`;
const at = (art, s = .8, dy = 0) => `<g transform="translate(${CX - 256 * s} ${CY - 256 * s + dy}) scale(${s})">${art}</g>`;
const sakura = (n, art, s, dy, extra = "") => svg(n, W, H, `${D2}<rect width="${W}" height="${H}" fill="url(#sky)"/>${stars}<circle cx="${CX}" cy="${CY}" r="640" fill="url(#glow)"/>${rings("#dfe3ff")}${hill(700, 5, "url(#h1)", "#6d5bd0", 70, 130)}${hill(785, 31, "url(#h2)", "#f7b6d2", 60, 115)}${fall}${branch}${blossoms}${extra}${at(art, s, dy)}`);
// Doce: colinas de glacê, pirulitos e confeitos
const pop = (x, y, r, h, c1, c2) => `<path d="M${x} ${y} V${y + h}" ${st(CH, 26)}/><path d="M${x} ${y} V${y + h}" ${st("#fff1e0", 13)}/><circle cx="${x}" cy="${y}" r="${r}" fill="${c1}" stroke="${CH}" stroke-width="13"/><path d="M${x} ${y} m${-r * .08} 0 a${r * .16} ${r * .16} 0 0 1 ${r * .32} 0 a${r * .32} ${r * .32} 0 0 1 ${-r * .64} 0 a${r * .5} ${r * .5} 0 0 1 ${r} 0 a${r * .6} ${r * .6} 0 0 1 ${-r * 1.15} ${r * .12}" ${st(c2, r * .15)}/><path d="M${x - r * .66} ${y - r * .3} Q${x - r * .5} ${y - r * .64} ${x - r * .2} ${y - r * .72}" ${st("#ffffff", 9)}/>`;
const conf = Array.from({ length: 46 }, (_, i) => { const x = R(i + 7) * W, y = 30 + R(i + 41) * 640; return `<rect x="-5" y="-13" width="10" height="26" rx="5" transform="translate(${f(x)} ${f(y)}) rotate(${f(R(i + 77) * 360)})" fill="${["#9be8d0", "#ffe08a", "#ff9cc6", "#c9beff"][i % 4]}" opacity="${x < 760 ? .38 : .9}"/>`; }).join("");
const doce = (n, art, s, dy, extra = "") => svg(n, W, H, `${D2}<rect width="${W}" height="${H}" fill="url(#dsky)"/><circle cx="${CX}" cy="${CY}" r="640" fill="url(#dglow)"/>${rings("#fff1e0")}
${pop(1500, 330, 92, 460, "#ff8fb8", "#fff1e0")}${pop(1618, 470, 66, 330, "#9be8d0", "#ffffff")}${pop(880, 540, 56, 260, "#ffe08a", "#ffffff")}
${hill(700, 5, "url(#dh1)", "#ffb3cf", 70, 130)}${hill(785, 31, "url(#dh2)", "#fff1e0", 60, 115)}${conf}${extra}${at(art, s, dy)}`);
doce("encanto-fundo", tituloDoce, .8, 0);
const chuva = [[900, 130, .5, 20, MT], [1010, 330, .42, -30, YL], [1420, 120, .55, -18, YL], [1400, 560, .5, 30, MT], [960, 640, .5, -12, PK], [760, 300, .36, 40, PK], [1590, 200, .5, 15, PK], [1230, 640, .42, 22, YL], [560, 120, .32, -25, MT], [330, 260, .28, 18, YL]].map(([x, y, s, r, c]) => `<g opacity="${x < 780 ? .5 : 1}">${candy(x, y, s, r, ...c)}</g>`).join("");
doce("balinhas-fundo", balas, .8, 0, chuva);
sakura("selo-fundo", selo, .84, 0);
sakura("moldura-fundo", molduraIcon, .86, 0);
sakura("tiara-fundo", tiara, .88, 28);
