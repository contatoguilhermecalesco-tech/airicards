// Ícone e fundo do título "2027" (nível 6 Premium), versão 2.
// Uso: node titulo-2027.mjs <pasta>   (gera os SVGs)
import fs from "fs";
const dir = process.argv[2], INK = "#1a0d36";
const R = (n) => { const v = Math.sin(n * 127.1 + 3) * 43758.5453; return v - Math.floor(v); };
const f = (n) => n.toFixed(1);
const st = (c, w) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const lg = (id, a, b, c, x2 = ".4") => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
const defs = `<defs>
${lg("sky", "#12072e", "#2d1566", "#4c2596", "0")}
${lg("rib", "#c08bff", "#8446e8", "#4a1fa0")}
${lg("gold", "#fff3c4", "#ffcf6b", "#e08f35")}
${lg("num", "#fff6d6", "#ffd77a", "#f0a040", "0")}
${lg("h1", "#43218c", "#2f1668", "#1c0c42", "0")}
${lg("h2", "#28125a", "#1a0b3e", "#0d0524", "0")}
<radialGradient id="glow"><stop offset="0" stop-color="#d9b8ff" stop-opacity=".6"/><stop offset="1" stop-color="#a06bff" stop-opacity="0"/></radialGradient></defs>`;
const svg = (n, w, h, b, pw = w, ph = h) => fs.writeFileSync(`${dir}/${n}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${pw}" height="${ph}">${defs}${b}</svg>`);
const spark = (x, y, s, c, o = "") => `<path d="M${x} ${y - s} Q${x + s * .14} ${y - s * .14} ${x + s * .72} ${y} Q${x + s * .14} ${y + s * .14} ${x} ${y + s} Q${x - s * .14} ${y + s * .14} ${x - s * .72} ${y} Q${x - s * .14} ${y - s * .14} ${x} ${y - s}Z" fill="${c}" ${o}/>`;

// Estrela de 5 pontas arredondada
const star5 = (cx, cy, r, k = .52) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * k : r; return `${i ? "L" : "M"}${f(cx + Math.cos(a) * q)} ${f(cy + Math.sin(a) * q)}`; }).join(" ") + "Z";
// Faíscas do fogo de artifício: gotas que abrem em leque entre as pontas da estrela
const drop = (a, r0, r1, w) => `<path transform="translate(256 200) rotate(${a + 90})" d="M0 ${-r0} L${w} ${-(r1 - w)} A${w} ${w} 0 1 0 ${-w} ${-(r1 - w)}Z"`;
const RAYS = [[-54, 208, 15, "#ffd77a"], [-73, 194, 11, "#ff9fd2"], [-36, 200, 11, "#c9a4ff"], [2, 200, 12, "#ff9fd2"], [-126, 208, 15, "#ffd77a"], [-107, 194, 11, "#c9a4ff"], [-144, 200, 11, "#ff9fd2"], [178, 200, 12, "#c9a4ff"]];
const rays = () => RAYS.map(([a, r, w]) => drop(a, 88, r, w) + ` fill="${INK}" stroke="${INK}" stroke-width="26" stroke-linejoin="round"/>`).join("") + RAYS.map(([a, r, w, c]) => drop(a, 88, r, w) + ` fill="${c}"/>`).join("");
const digit = (s, x, y, rot) => { const t = (a) => `<text x="0" y="0" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="106" ${a}>${s}</text>`; return `<g transform="translate(${x} ${y}) rotate(${rot})">${t(`fill="${INK}" stroke="${INK}" stroke-width="24" stroke-linejoin="round"`)}${t('fill="url(#num)"')}</g>`; };

// ---- Ícone 512: fogos, estrela dourada e fita com o ano
const icon = `
${rays()}
<path d="${star5(256, 200, 128)}" fill="${INK}" stroke="${INK}" stroke-width="46" stroke-linejoin="round"/>
<path d="${star5(256, 200, 128)}" fill="url(#gold)" stroke="url(#gold)" stroke-width="14" stroke-linejoin="round"/>
<path d="M239 114 L216 160 L170 167" ${st("#ffffff", 11)} opacity=".95"/>
<path d="M44 322 L112 336 L112 462 L30 480 L66 402Z M468 322 L400 336 L400 462 L482 480 L446 402Z" fill="#3f1a8c" stroke="${INK}" stroke-width="16" stroke-linejoin="round"/>
<path d="M66 304 Q256 354 446 304 L446 446 Q256 496 66 446Z" fill="url(#rib)" stroke="${INK}" stroke-width="18" stroke-linejoin="round"/>
<path d="M85 326 Q256 371 427 326 M85 430 Q256 475 427 430" ${st("#ffcf6b", 6)}/>
${digit("2", 131, 421, 9)}${digit("0", 214, 436, 3)}${digit("2", 298, 436, -3)}${digit("7", 381, 421, -9)}`;
svg("v2-i-titulo", 512, 512, icon, 1024, 1024);

// ---- Fundo 1672x941: arte à esquerda, texto à direita (mesmo enquadramento de antes)
const W = 1672, H = 941, CX = 315, CY = 295;
const stars = Array.from({ length: 80 }, (_, i) => i % 7 ? `<circle cx="${f(R(i + 60) * W)}" cy="${f(R(i + 190) * 640)}" r="${f(1.2 + R(i + 9) * 2.8)}" fill="${i % 3 ? "#eadfff" : "#ffd88f"}" opacity="${f(.25 + R(i) * .6)}"/>` : spark(+f(R(i + 60) * W), +f(R(i + 190) * 560), +f(8 + R(i) * 11), "#d9c4ff", 'opacity=".7"')).join("");
const fire = (cx, cy, r, c, c2, n, w, op = 1) => { let o = `<g opacity="${op}">`; for (let i = 0; i < n; i++) { const a = i / n * 6.283, k = i % 2 ? 1 : .7, x = Math.cos(a), y = Math.sin(a), d = r * .1 * k; o += `<path d="M${f(cx + x * r * .24)} ${f(cy + y * r * .24)} Q${f(cx + x * r * .62 * k)} ${f(cy + y * r * .62 * k - d)} ${f(cx + x * r * k * .9)} ${f(cy + y * r * k * .9 + d)}" ${st(i % 2 ? c : c2, w)}/><circle cx="${f(cx + x * r * k)}" cy="${f(cy + y * r * k + d * 1.5)}" r="${w * .9}" fill="${c2}"/>`; } return o + spark(cx, cy, r * .16, c2) + "</g>"; };
const hill = (y, seed, fill, edge, min, max) => { let x = -40, d = `M-40 ${y}`, i = 0; while (x < W + 40) { const r = min + R(seed + i++) * (max - min); d += ` a${f(r)} ${f(r * .8)} 0 0 1 ${f(r * 2)} 0`; x += r * 2; } return `<path d="${d} V${H + 40} H-40Z" fill="${fill}" stroke="${edge}" stroke-width="5"/>`; };
// Confete caindo
const conf = Array.from({ length: 34 }, (_, i) => { const x = R(i + 7) * W, y = 40 + R(i + 41) * 640; return `<rect x="-6" y="-13" width="12" height="26" rx="4" transform="translate(${f(x)} ${f(y)}) rotate(${f(R(i + 77) * 360)})" fill="${["#ffcf6b", "#ff9fd2", "#c9a4ff", "#8fd8ff"][i % 4]}" opacity="${x > 800 ? .35 : .9}"/>`; }).join("");
const splash = `<rect width="${W}" height="${H}" fill="url(#sky)"/>${stars}
<circle cx="${CX}" cy="${CY}" r="640" fill="url(#glow)"/><circle cx="${CX}" cy="${CY}" r="275" fill="#e2ccff" opacity=".13"/><circle cx="${CX}" cy="${CY}" r="228" fill="#eddcff" opacity=".16"/>
${fire(96, 170, 130, "#ffc766", "#ffe9b0", 22, 6)}${fire(735, 130, 120, "#ff8fc8", "#ffd3ea", 20, 6)}${fire(60, 500, 84, "#ff8fc8", "#ffd3ea", 16, 5, .8)}${fire(760, 440, 86, "#b06bff", "#e3c6ff", 16, 5, .85)}${fire(1380, 200, 160, "#b06bff", "#e3c6ff", 22, 6, .32)}
${hill(700, 5, "url(#h1)", "#8a5be8", 70, 130)}${hill(785, 31, "url(#h2)", "#f3b95c", 60, 115)}
${conf}
<g transform="translate(${CX - 205} ${CY - 205}) scale(.8)">${icon}</g>`;
svg("v2-s-titulo", W, H, splash);
