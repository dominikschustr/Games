// Selbst gezeichnete Figuren und das Paris-Panorama.
import { STAGE, CHARACTERS } from '/shared/board.js';

const INK = '#1c2a5e';
const eyes = (x1, x2, y, r = 3.6) => `<g class="eyes"><circle cx="${x1}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x2}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x1 + 0.9}" cy="${y + 0.4}" r="${r * 0.52}" fill="${INK}"/><circle cx="${x2 + 0.9}" cy="${y + 0.4}" r="${r * 0.52}" fill="${INK}"/></g>`;
const mouth = (x, y, w = 6) => `<path d="M${x - w / 2} ${y}q${w / 2} ${w * 0.6} ${w} 0" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`;
const stache = (x, y) => `<path d="M${x} ${y}q-3-3-6 0-2 2-4 0 1 5 5 4 3 0 5-3 2 3 5 3 4 1 5-4-2 2-4 0-3-3-6 0z" fill="${INK}"/>`;
const beret = (x, y, c = '#d8342c') => `<path d="M${x - 11} ${y}q0-8 12-8 11 0 10 6 0 3-5 3h-12q-5 0-5-1z" fill="${c}"/><path d="M${x + 1} ${y - 8}l1.5-3.5" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`;

const BODY = {
  baguette: `<rect x="15" y="9" width="18" height="35" rx="9" fill="#e9aa49"/><path d="m18 34 8 5m-8-11 5 3" stroke="#b06c1f" stroke-width="2.6" stroke-linecap="round"/>${eyes(20.5, 28, 20)}${stache(24, 27)}${beret(24, 11)}`,
  croissant: `<path d="M5 33q0-19 19-21 19 2 19 21-1 6-6 3-3-10-13-10T11 36q-5 3-6-3z" fill="#d98236"/><path d="M14 16l3 11M24 12v14M34 16l-3 11" stroke="#9d5318" stroke-width="2.4" stroke-linecap="round"/>${eyes(20, 28.5, 20)}${mouth(24, 30.5, 7)}`,
  camembert: `<path d="M5 29 40 13q5 7 3 16z" fill="#fff1c9"/><path d="M5 29h38v9q0 3-3 3H8q-3 0-3-3z" fill="#f6cd47"/><circle cx="36" cy="36" r="2.6" fill="#d9a51e"/><circle cx="11" cy="35" r="1.9" fill="#d9a51e"/>${eyes(20, 28, 31)}${mouth(24.5, 36.5, 6)}<path d="M35 9q-3-2 0-4M40 8q-3-2 0-4" stroke="#7aa83d" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  macaron: `<path d="M6 23Q6 10 24 10t18 13z" fill="#f78bb6"/><rect x="5" y="22" width="38" height="6" rx="3" fill="#fff0d9"/><path d="M6 27h36q0 13-18 13T6 27z" fill="#f0679e"/>${eyes(19, 29, 18.5)}${mouth(24, 32, 8)}<circle cx="13" cy="31" r="2.2" fill="#ffc4da"/><circle cx="35" cy="31" r="2.2" fill="#ffc4da"/>`,
  schnecke: `<path d="M5 40q-1-5 6-5l4-15q4-5 7 1l-1 13h19q4 1 3 6z" fill="#b9d08a"/><circle cx="30" cy="25" r="13" fill="#8a63d2"/><path d="M30 25q4-3 5 2t-6 5q-8-1-7-9t11-7" fill="none" stroke="#d7c3ff" stroke-width="2.8" stroke-linecap="round"/><path d="m14 20-3-8m7 7 1-9" stroke="#b9d08a" stroke-width="2.6" stroke-linecap="round"/>${eyes(10.5, 19, 10, 3.4)}${mouth(15, 28, 5)}`,
  frosch: `<path d="M5 32q0-15 19-15t19 15q0 10-19 10T5 32z" fill="#4dbb55"/><circle cx="14" cy="16" r="6.4" fill="#4dbb55"/><circle cx="34" cy="16" r="6.4" fill="#4dbb55"/>${eyes(14, 34, 16, 4.4)}<path d="M12 29q12 9 24 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>${beret(24, 13)}`,
  pudel: `<circle cx="24" cy="12" r="8.5" fill="#fff"/><circle cx="18" cy="11" r="5" fill="#fff"/><circle cx="30" cy="11" r="5" fill="#fff"/><circle cx="9" cy="27" r="6.5" fill="#fff"/><circle cx="39" cy="27" r="6.5" fill="#fff"/><path d="M13 22q0-8 11-8t11 8v7q-2 11-11 12-9-1-11-12z" fill="#dff3fa"/>${eyes(19, 28.5, 23)}<ellipse cx="24" cy="31" rx="3.4" ry="2.5" fill="${INK}"/>${mouth(24, 35, 6)}<path d="m24 12-5-3v6zm0 0 5-3v6z" fill="#e4472f"/>`,
  zwiebel: `<path d="M24 5q1 8 9 12 10 6 9 14-2 11-18 11T6 31q-1-8 9-14 8-4 9-12z" fill="#d8584f"/><path d="M17 20q-6 9-1 18M31 20q6 9 1 18" stroke="#ffb3a6" stroke-width="2" fill="none" stroke-linecap="round"/>${eyes(20, 28.5, 26)}${mouth(24, 33.5, 6)}<path d="M17 30q-2 3 0 4 2-1 0-4z" fill="#7fd3ee"/>`,
};
export const figure = (char, cls = '') => `<svg class="fig ${cls}" viewBox="0 0 48 48" aria-hidden="true">${BODY[char] || BODY.frosch}</svg>`;
export const avatar = (char, cls = '') => `<span class="ava ${cls}" style="--pc:${CHARACTERS[char]?.color || '#888'}">${figure(char)}</span>`;

export const pigeonSvg = `<svg viewBox="0 0 60 48" aria-hidden="true"><path d="M3 30q10 2 15-5 3-13 15-14 3-8 10-7 8 1 7 9l6 3-6 2q0 20-20 22-15 1-20-7-5 2-7-3z" fill="#8d9bb5"/><path d="M19 27q9-9 21 0-7 11-21 0z" fill="#5f6f92"/><path d="M36 17q7 5 14 0-2 8-9 8-5-2-5-8z" fill="#52b08b"/><circle cx="44" cy="11" r="3.2" fill="#fff"/><circle cx="45" cy="11" r="1.7" fill="${INK}"/><path d="m28 40-1 6m8-7 1 7" stroke="#e4703f" stroke-width="2.4" stroke-linecap="round"/><path d="M36 5q-1-5 6-5 8 0 7 4z" fill="#d8342c"/></svg>`;

const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();

function house(x, base, w, floors, tone) {
  const fh = 25, h = floors * fh + 22, top = base - h, roof = 30;
  const cols = Math.max(2, Math.floor(w / 21)), gap = w / cols;
  let s = `<g><rect x="${x + w * 0.16}" y="${top - roof - 15}" width="9" height="20" fill="#b8674c"/><rect x="${x + w * 0.66}" y="${top - roof - 11}" width="13" height="16" fill="#b8674c"/>`;
  s += `<path d="M${x} ${top}l5-${roof - 4}q1-4 5-4h${w - 20}q4 0 5 4l5 ${roof - 4}z" class="roof"/>`;
  s += `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${tone}"/><rect x="${x - 2}" y="${top - 2}" width="${w + 4}" height="5" fill="#fff6e3"/>`;
  for (let c = 0; c < cols; c++) {
    const cx = x + gap * (c + 0.5);
    s += `<rect x="${cx - 4}" y="${top - 21}" width="8" height="13" rx="4" class="win${rnd() < 0.5 ? ' lit' : ''}"/>`;
    for (let f = 0; f < floors; f++) {
      const y = top + 8 + f * fh;
      s += `<rect x="${cx - 4.5}" y="${y}" width="9" height="15" class="win${rnd() < 0.45 ? ' lit' : ''}"/>`;
    }
  }
  s += `<path d="M${x + 2} ${top + 24.5}h${w - 4}" stroke="${INK}" stroke-width="2.4" stroke-dasharray="2 1.5"/>`;
  const aw = ['#d8342c', '#12827f', '#1f4fb0', '#e0982f'][Math.floor(rnd() * 4)];
  s += `<rect x="${x + 4}" y="${base - 15}" width="${w - 8}" height="15" fill="${INK}" opacity=".75"/><path d="M${x + 2} ${base - 20}h${w - 4}l3 8H${x - 1}z" fill="${aw}"/></g>`;
  return s;
}

const tower = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" class="tower">
  <path d="M-3-300h6l3 62 6 72 14 72 33 94H33Q24-42 0-42T-33 0h-26l33-94 14-72 6-72z"/>
  <path d="M-16-164h32v9h-32zM-34-92h68v10h-68z" class="tower-dark"/>
  <path d="m-10-155 24 62m-4-62-24 62M-25-82-38-42m13-40 30 34m20-34L38-42M25-82-5-48M-6-236 9-170M6-236-9-170" class="tower-line"/>
  <g class="sparkle">${[[-2, -290], [5, -240], [-8, -205], [9, -180], [-14, -140], [14, -120], [-22, -100], [26, -78], [-36, -50], [40, -30], [-47, -12], [0, -225], [2, -130]].map(([a, b], i) => `<circle cx="${a}" cy="${b}" r="3.4" style="animation-delay:${(i * 0.37) % 1.7}s"/>`).join('')}</g></g>`;

/** Panorama; füllt 1200 × 860, wird je nach Ort beschnitten. */
export function panorama() {
  const tones = ['#f7dcae', '#fbe8c8', '#f2cfa0', '#f9e0ba', '#efd3b4'];
  let back = '', front = '';
  for (let x = 30; x < 1180;) { const w = 62 + rnd() * 44; if (x < 420 || x > 640) back += house(x, 560, w, 3 + Math.floor(rnd() * 2), tones[Math.floor(rnd() * 5)]); x += w; }
  for (let x = -10; x < 1200; x += 46) front += `<g transform="translate(${x + rnd() * 18} 566)"><rect x="-2.5" y="-14" width="5" height="16" fill="#6b4530"/><circle cy="-24" r="${13 + rnd() * 6}" class="tree"/></g>`;
  return `<svg class="panorama" viewBox="0 0 1200 860" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <rect width="1200" height="860" class="sky"/>
  <circle cx="860" cy="215" r="44" class="sun"/>
  <g class="stars">${Array.from({ length: 34 }, () => `<circle cx="${(rnd() * 1200).toFixed(0)}" cy="${(rnd() * 330).toFixed(0)}" r="${(1 + rnd() * 1.6).toFixed(1)}"/>`).join('')}</g>
  <g class="cloud c1"><path d="M210 210q4-24 30-20 14-26 42-12 30-6 32 20 20 2 16 16H200q-6-2 10-4z"/></g>
  <g class="cloud c2"><path d="M690 150q4-20 26-16 12-22 36-10 26-5 28 17 16 2 13 13H682q-6-2 8-4z"/></g>
  <path d="M640 560q160-170 330-130 120 30 230 130z" class="hill"/>
  <g class="basilica" transform="translate(905 428)"><path d="M-46 0v-30h92V0zM-16-30q-2-42 16-58 18 16 16 58zM-42-30q-1-24 9-34 10 10 9 34zM24-30q-1-24 9-34 10 10 9 34z"/><path d="M-5 0v-16q5-8 10 0V0z" fill="${INK}" opacity=".5"/></g>
  ${tower(530, 572, 1.16)}${back}${front}
  <rect y="566" width="1200" height="16" class="quay"/>
  <rect y="582" width="1200" height="280" class="water"/>
  <g class="waves">${Array.from({ length: 30 }, () => { const x = rnd() * 1160, y = 598 + rnd() * 240; return `<path d="M${x.toFixed(0)} ${y.toFixed(0)}q9-5 18 0t18 0"/>`; }).join('')}</g>
  <g class="boat"><path d="M0 0h210l-16 25H20z" fill="#fff6e3"/><path d="M0 0h210l-3 6H4z" fill="#d8342c"/><path d="M26 0v-25h148l14 25z" class="boat-glass"/><path d="M55-25V0m30-25V0m30-25V0m30-25V0" stroke="#fff6e3" stroke-width="3"/>
    <circle cx="70" cy="-30" r="6" fill="#f0c29b"/><path d="M62-33q8-10 16 0z" fill="#d8342c"/><circle cx="120" cy="-30" r="6" fill="#8b5a3c"/><path d="M128-34l14-10" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>
  </svg>`;
}
