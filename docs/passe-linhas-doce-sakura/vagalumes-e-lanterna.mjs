// Artes dos níveis 22 (Vagalumes ao Luar) e 24 (Lanterna de Papel): itens, ícones e fundos.
// Uso: node vagalumes-e-lanterna.mjs <pasta>   (gera os SVGs)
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
const defs2 = `<defs>
<radialGradient id="ffHalo"><stop offset="0" stop-color="#f9ffb0" stop-opacity=".95"/><stop offset=".45" stop-color="#e2f56a" stop-opacity=".42"/><stop offset="1" stop-color="#e2f56a" stop-opacity="0"/></radialGradient>
<radialGradient id="bulb" cx=".42" cy=".5" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#f6ff9a"/><stop offset="1" stop-color="#b8e34a"/></radialGradient>
<radialGradient id="paper" cx=".5" cy=".55" r=".62"><stop offset="0" stop-color="#fff6d8"/><stop offset=".4" stop-color="#ffd0a8"/><stop offset=".75" stop-color="#f48fbd"/><stop offset="1" stop-color="#9a5fd6"/></radialGradient>
<radialGradient id="disc" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e8ecff"/><stop offset="1" stop-color="#aeb6f7"/></radialGradient></defs>`;

// ---- Vagalume (partícula e personagem). Coordenadas ~200x200, centro em 0,0
const firefly = (x, y, s, rot = 0, halo = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
<circle cy="44" r="118" fill="url(#ffHalo)" opacity="${halo}"/>
${[-1, 1].map((d) => `<path d="M${d * 20} -4 C${d * 58} -44 ${d * 116} -22 ${d * 108} 16 C${d * 102} 44 ${d * 56} 34 ${d * 24} 12Z" fill="#cfc8ff" stroke="${INK}" stroke-width="11" stroke-linejoin="round"/><path d="M${d * 48} -10 Q${d * 74} -16 ${d * 90} 0" ${st("#ffffff", 7)}/>`).join("")}
<path d="M0 4 C46 4 56 40 44 68 C34 92 14 102 0 102 C-14 102 -34 92 -44 68 C-56 40 -46 4 0 4Z" fill="url(#bulb)" stroke="${INK}" stroke-width="12"/>
<path d="M-24 40 Q-32 58 -24 76" ${st("#ffffff", 9)}/>
<path d="M-14 -62 Q-22 -92 -44 -96 M14 -62 Q22 -92 44 -96" ${st(INK, 9)}/><circle cx="-46" cy="-96" r="9" fill="#f6ff9a" stroke="${INK}" stroke-width="6"/><circle cx="46" cy="-96" r="9" fill="#f6ff9a" stroke="${INK}" stroke-width="6"/>
<circle cy="-28" r="42" fill="#7a68e0" stroke="${INK}" stroke-width="12"/><path d="M-26 -42 Q-18 -58 -2 -60" ${st("#c9beff", 8)}/>
<circle cx="-15" cy="-26" r="8" fill="${INK}"/><circle cx="15" cy="-26" r="8" fill="${INK}"/><circle cx="-12" cy="-29" r="3" fill="#fff"/><circle cx="18" cy="-29" r="3" fill="#fff"/><path d="M-6 -13 Q0 -7 6 -13" ${st(INK, 5)}/></g>`;
svg("item-vagalume", 512, 512, defs2 + firefly(256, 226, 1.85), 512, 512);

// ---- Lanterna de papel. Argola no topo; 512x512
const LB = "M256 142 C372 142 420 212 420 288 C420 364 372 430 256 430 C140 430 92 364 92 288 C92 212 140 142 256 142Z";
const cap = (y, w) => `<rect x="${256 - w / 2}" y="${y}" width="${w}" height="36" rx="12" fill="url(#rib)" stroke="${INK}" stroke-width="13"/><path d="M${256 - w / 2 + 18} ${y + 12} H${256 + w / 2 - 34}" ${st("#cfc6ff", 6)}/>`;
const lanternArt = `<path d="M256 84 V118" ${st(INK, 30)}/><path d="M256 84 V118" ${st("#ffd77a", 11)}/><circle cx="256" cy="54" r="29" ${st(INK, 32)}/><circle cx="256" cy="54" r="29" ${st("#ffd77a", 13)}/>
<path d="${LB}" fill="url(#paper)" stroke="${INK}" stroke-width="17"/>
<path d="M134 210 Q256 244 378 210 M108 258 Q256 296 404 258 M108 318 Q256 356 404 318 M134 370 Q256 404 378 370" ${st("#8a4bb8", 6)} opacity=".55"/>
<path d="M134 232 Q114 274 122 318" ${st("#ffffff", 13)} opacity=".85"/>
${flower(262, 292, .72, 0, true, 12)}
<g transform="translate(150 372) rotate(-30) scale(.26)"><path d="${PETAL}" fill="#ffe3ef" stroke="${INK}" stroke-width="22"/></g><g transform="translate(372 236) rotate(50) scale(.24)"><path d="${PETAL}" fill="#ffe3ef" stroke="${INK}" stroke-width="22"/></g>
${cap(116, 170)}${cap(416, 150)}
<path d="M256 452 V474" ${st(INK, 20)}/><path d="M256 454 V474" ${st("#f7b6d2", 9)}/><path d="M238 472 H274 L282 506 H230Z" fill="#f48fbd" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>`;
svg("item-lanterna", 512, 512, defs2 + lanternArt, 512, 512);

// ---- Ícone 22: lua cheia com vagalumes e galho de sakura
const moonIcon = `<circle cx="256" cy="262" r="196" fill="url(#disc)" stroke="${INK}" stroke-width="18"/>
<g fill="#b9c0f5" opacity=".75"><circle cx="150" cy="200" r="26"/><circle cx="196" cy="140" r="14"/><circle cx="356" cy="372" r="30"/><circle cx="130" cy="300" r="15"/><circle cx="300" cy="416" r="14"/></g>
<path d="M94 208 Q118 136 180 104" ${st("#ffffff", 13)}/>
${firefly(286, 262, 1.36, 12)}${firefly(112, 384, .74, -20)}${firefly(420, 110, .66, 22)}
${spark(66, 130, 30, INK)}${spark(66, 130, 19, "#ffe574")}${spark(452, 330, 24, INK)}${spark(452, 330, 14, "#ffe574")}`;
svg("vagalumes-icone", 512, 512, defs2 + moonIcon, 1024, 1024);

// ---- Ícone 24: a lanterna acesa com pétalas em volta
const lanternIcon = `<circle cx="256" cy="286" r="250" fill="url(#warm)"/>${lanternArt}
<g transform="translate(58 176) rotate(-40) scale(.4)"><path d="${PETAL}" transform="translate(0 60)" fill="#f9b9d4" stroke="${INK}" stroke-width="22"/></g><g transform="translate(462 402) rotate(35) scale(.42)"><path d="${PETAL}" transform="translate(0 60)" fill="#f9b9d4" stroke="${INK}" stroke-width="22"/></g>
${spark(440, 130, 34, INK)}${spark(440, 130, 22, "#ffd77a")}${spark(56, 420, 26, INK)}${spark(56, 420, 15, "#ffd77a")}`;
svg("lanterna-icone", 512, 512, defs2 + lanternIcon, 1024, 1024);

// ---- Fundos 1672x941: arte à direita, texto à esquerda
const base = (halo) => `<rect width="${W}" height="${H}" fill="url(#sky)"/>${stars}<circle cx="${CX}" cy="${CY}" r="640" fill="url(#${halo})"/>`;
const land = `${hill(700, 5, "url(#h1)", "#6d5bd0", 70, 130)}${hill(785, 31, "url(#h2)", "#f7b6d2", 60, 115)}`;
const orbs = Array.from({ length: 26 }, (_, i) => { const x = R(i + 21) * W, y = 170 + R(i + 88) * 640, r = 4 + R(i + 3) * 6, o = x < 760 ? .5 : .95; return `<g opacity="${o}"><circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 5)}" fill="url(#ffHalo)" opacity=".7"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#fff8c8"/></g>`; }).join("");
svg("vagalumes-fundo", W, H, `${defs2}${base("glow")}
<circle cx="${CX}" cy="${CY}" r="232" fill="url(#disc)" stroke="${INK}" stroke-width="13"/>
<g fill="#b9c0f5" opacity=".7"><circle cx="1050" cy="240" r="30"/><circle cx="1120" cy="150" r="17"/><circle cx="1316" cy="410" r="34"/><circle cx="1040" cy="350" r="17"/><circle cx="1240" cy="470" r="15"/></g><path d="M992 250 Q1018 158 1096 116" ${st("#ffffff", 13)}/>
${land}${branch}${blossoms}${orbs}
${firefly(1205, 300, 1.12, 10)}${firefly(1062, 528, .6, -20)}${firefly(1440, 420, .7, 22)}${firefly(925, 215, .42, -12)}${firefly(1330, 600, .46, 16)}`);

const mini = (x, y, s, top) => `<path d="M${x} ${top} V${y - 200 * s}" ${st(INK, 6)}/><circle cx="${x}" cy="${y + 30 * s}" r="${420 * s}" fill="url(#warm)"/><g transform="translate(${f(x - 256 * s)} ${f(y - 256 * s)}) scale(${s})">${lanternArt}</g>`;
svg("lanterna-fundo", W, H, `${defs2}${base("glow")}<circle cx="${CX}" cy="${CY + 15}" r="460" fill="url(#warm)"/>
<circle cx="${CX}" cy="${CY + 15}" r="275" fill="#ffd9b8" opacity=".12"/><circle cx="${CX}" cy="${CY + 15}" r="228" fill="#ffd9b8" opacity=".16"/>
${land}${fall}
<path d="M640 -10 Q1100 90 1700 -10" ${st(INK, 9)}/>${mini(880, 205, .28, 30)}
<path d="M${CX} 38 V100" ${st(INK, 8)}/>
<g transform="translate(${CX - 212} ${CY - 212}) scale(.83)">${lanternArt}</g>
${branch}${blossoms}${mini(1490, 440, .34, 170)}`);
