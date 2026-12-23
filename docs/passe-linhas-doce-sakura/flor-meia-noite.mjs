// Ícone e fundo do título "Flor da Meia-Noite" (nível 13 Premium).
// Uso: node flor-meia-noite.mjs <pasta>   (gera os SVGs)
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

// ---- Ícone 512: lua crescente, flor e fita de título
const MOON = "M286 34 A168 168 0 1 0 384 262 A132 132 0 1 1 286 34Z";
const icon = `
<path d="${MOON}" fill="url(#moon)" stroke="${INK}" stroke-width="17" stroke-linejoin="round"/>
<path d="M96 122 Q72 168 80 220" ${st("#ffffff", 10)}/>
<path d="M44 332 L112 346 L112 462 L30 480 L66 408Z M468 332 L400 346 L400 462 L482 480 L446 408Z" fill="#2f2780" stroke="${INK}" stroke-width="16" stroke-linejoin="round"/>
<path d="M78 322 Q256 372 434 322 L434 444 Q256 494 78 444Z" fill="url(#rib)" stroke="${INK}" stroke-width="18" stroke-linejoin="round"/>
<path d="M97 345 Q256 389 415 345 M97 427 Q256 471 415 427" ${st("#f7b6d2", 7)}/>
${spark(150, 398, 24, "#ffe3ef")}${spark(362, 398, 24, "#ffe3ef")}${spark(256, 414, 20, "#ffe3ef")}
${flower(296, 240, 1, 0)}
${spark(436, 84, 40, INK)}${spark(436, 84, 27, "#ffd77a")}${spark(34, 262, 22, "#d5ccff")}${spark(472, 226, 18, "#d5ccff")}`;
svg("flor-meia-noite-icone", 512, 512, icon, 1024, 1024);

// ---- Fundo 1672x941: arte à direita, texto à esquerda
const W = 1672, H = 941, CX = 1185, CY = 300;
const stars = Array.from({ length: 80 }, (_, i) => i % 7 ? `<circle cx="${f(R(i + 60) * W)}" cy="${f(R(i + 190) * 640)}" r="${f(1.2 + R(i + 9) * 2.8)}" fill="#e8ecff" opacity="${f(.25 + R(i) * .6)}"/>` : spark(+f(R(i + 60) * W), +f(R(i + 190) * 560), +f(8 + R(i) * 11), "#d5ccff", 'opacity=".7"')).join("");
const hill = (y, seed, fill, edge, min, max) => { let x = -40, d = `M-40 ${y}`, i = 0; while (x < W + 40) { const r = min + R(seed + i++) * (max - min); d += ` a${f(r)} ${f(r * .8)} 0 0 1 ${f(r * 2)} 0`; x += r * 2; } return `<path d="${d} V${H + 40} H-40Z" fill="${fill}" stroke="${edge}" stroke-width="5"/>`; };
const lantern = (x, y, s, top) => `<path d="M${x} ${top} V${y - 60 * s}" ${st(INK, 6)}/><circle cx="${x}" cy="${y}" r="${150 * s}" fill="url(#warm)"/><g transform="translate(${x} ${y}) scale(${s})" stroke-linejoin="round"><rect x="-24" y="-68" width="48" height="16" rx="5" fill="#4a3cab" stroke="${INK}" stroke-width="8"/><ellipse rx="54" ry="56" fill="url(#lan)" stroke="${INK}" stroke-width="9"/><path d="M-48 -20 Q0 -8 48 -20 M-50 14 Q0 28 50 14" ${st("#d9608f", 4)} opacity=".6"/><rect x="-24" y="50" width="48" height="16" rx="5" fill="#4a3cab" stroke="${INK}" stroke-width="8"/><path d="M0 68 V104" ${st("#f7b6d2", 7)}/></g>`;
const BR = "M1720 40 C1610 70 1560 20 1440 62 C1370 86 1330 60 1250 84 M1560 44 C1530 100 1540 130 1500 168 M1690 60 C1650 160 1660 230 1610 300 M1400 72 C1390 40 1360 20 1330 6";
const branch = `<path d="${BR}" ${st(INK, 34)}/><path d="${BR}" ${st("#4b356f", 18)}/>`;
const blossoms = [[1250, 84, .34, 10], [1330, 22, .36, 40], [1405, 70, .44, 0], [1480, 40, .36, 25], [1500, 172, .42, 15], [1565, 58, .5, 50], [1610, 304, .42, 5], [1655, 180, .5, 30], [1640, 40, .46, 12]].map(([x, y, s, r]) => flower(x, y, s, r, false)).join("");
const fall = Array.from({ length: 22 }, (_, i) => petal(R(i + 7) * W, 60 + R(i + 41) * 640, .16 + R(i + 5) * .2, R(i + 77) * 360, R(i + 7) * W < 760 ? .45 : .95)).join("");
const splash = `<rect width="${W}" height="${H}" fill="url(#sky)"/>${stars}
<circle cx="${CX}" cy="${CY}" r="640" fill="url(#glow)"/><circle cx="${CX}" cy="${CY}" r="275" fill="#cdd3ff" opacity=".16"/><circle cx="${CX}" cy="${CY}" r="228" fill="#dfe3ff" opacity=".2"/>
${hill(700, 5, "url(#h1)", "#6d5bd0", 70, 130)}${hill(785, 31, "url(#h2)", "#f7b6d2", 60, 115)}
${fall}${branch}${lantern(1510, 385, .85, 170)}${blossoms}
<g transform="translate(${CX - 205} ${CY - 205}) scale(.8)">${icon}</g>`;
svg("flor-meia-noite-fundo", W, H, splash);
