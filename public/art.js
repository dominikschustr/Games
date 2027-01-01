// Symbole, Spielsteine und der Stadtplan. Alles selbst gezeichnet, keine Logos.
import { CHARACTERS, TILES } from '/shared/board.js';

const GLYPH = {
  krone: '<path d="M4 18 3 7l5 4 4-7 4 7 5-4-1 11z"/>',
  blitz: '<path d="M13.5 2 5 14h6l-1.5 8L19 9.500h-6.500z"/>',
  diamant: '<path d="M7 4h10l5 6-10 11L2 10z"/>',
  stern: '<path d="m12 2 3 6.700 7.200.8-5.400 4.900 1.500 7.200L12 17.900l-6.300 3.700 1.500-7.200L1.800 9.500 9 8.700z"/>',
  ball: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 5.500 4.300 3.100-1.600 5H9.300l-1.600-5z"/>',
  brille: '<path fill-rule="evenodd" d="M1 7h22v3h-1q0 7-5.500 7-4 0-4.500-5-.5 5-4.500 5Q2 17 2 10H1z"/>',
  anker: '<path fill-rule="evenodd" d="M12 2a3.200 3.200 0 0 1 1.500 6v2.500H17v3h-3.500v4.800q3.500-.7 4.500-3.800L16.500 14H22q0 8-10 8T2 14h5.500L6 14.500q1 3.100 4.500 3.800v-4.800H7v-3h3.500V8A3.200 3.200 0 0 1 12 2z"/>',
  flamme: '<path d="M13 1q1 5 4.500 8.500T20 16q-1 6-8 6t-8-6q0-4 3-7 .5 3 2.500 3.500Q9 6 13 1z"/>',
};
export const figure = (c) => `<svg class="fig" viewBox="0 0 24 24" aria-hidden="true">${GLYPH[c] || GLYPH.krone}</svg>`;
export const avatar = (c) => `<span class="ava" style="--pc:${CHARACTERS[c]?.color || '#888'}">${figure(c)}</span>`;

// Wahrzeichen in vier Tönen: a = Gruppenfarbe, b = hell, c = Schatten, w = Licht
const ART = {
  train: '<path class="c" d="M4 42V20L24 7l20 13v22z"/><path class="a" d="M8 42V22L24 12l16 10v20z"/><path class="b" d="M14 42V28a10 10 0 0 1 20 0v14z"/><path class="c" d="M17 42V29a7 7 0 0 1 14 0v13z"/><circle class="w" cx="24" cy="18" r="3"/>',
  spray: '<path class="c" d="M6 42V14h16v28z"/><path class="a" d="M22 42V20h20v22z"/><path class="b" d="M5 10h18v5H5zM21 17h22v4H21z"/><path class="w" d="M10 20h3v5h-3zm6 0h3v5h-3zM10 30h3v5h-3zm6 0h3v5h-3z"/><path class="lb" d="M26 36q2-12 6-5t3-3 4 6"/><circle class="w" cx="37" cy="26" r="2"/>',
  bridge: '<path class="c" d="M2 36q5.500-4 11 0t11 0 11 0 11 0v8H2z"/><path class="la" d="M3 33Q24 4 45 33"/><path class="lb" d="M3 27Q24-2 45 27M10 20v5m7-11v6m7-8v6m7-4v6m7 1v5"/><path class="w" d="M8 39h8v1.500H8zm20 1h9v1.500h-9z"/>',
  tree: '<path class="c" d="M12 6q9 17 5 31H7Q3 23 12 6z"/><path class="a" d="M36 10q8 15 5 27H31q-4-12 5-27z"/><path class="b" d="M18 42V27q0-6 6-6t6 6v15z"/><path class="c" d="M23 26h2v3h3v2h-3v5h-2v-5h-3v-2h3z"/><path class="a" d="M3 40h42v3H3z"/>',
  moon: '<path class="c" d="M22 24h4v20h-4z"/><rect class="a" x="5" y="6" width="38" height="22" rx="4"/><path class="b" d="M12 15h15v-5l9 7-9 7v-5H12z"/><g class="w"><circle cx="9" cy="10" r="1.300"/><circle cx="17" cy="9.500" r="1.300"/><circle cx="39" cy="10" r="1.300"/><circle cx="9" cy="24" r="1.300"/><circle cx="17" cy="24.500" r="1.300"/><circle cx="39" cy="24" r="1.300"/></g>',
  mill: '<path class="c" d="M15 43l4-22h10l4 22z"/><path class="a" d="M17 22q7-13 14 0z"/><path class="lb" d="M24 18 8 6m16 12L40 6M24 18 8 30m16-12 16 12"/><path class="a" d="m8 6 5-2 6 6-4 3zm32 0-5-2-6 6 4 3zM8 30l5 2 6-6-4-3zm32 0-5 2-6-6 4-3z"/><circle class="w" cx="24" cy="18" r="2.500"/><path class="w" d="M21.500 43v-6a2.500 2.500 0 0 1 5 0v6z"/>',
  dome: '<path class="a" d="M5 43V30h38v13z"/><path class="c" d="M8 30q-1-10 5-14 6 4 5 14zm22 0q-1-10 5-14 6 4 5 14z"/><path class="b" d="M15 30Q13 12 24 5q11 7 9 25z"/><path class="w" d="M20 43v-6a4 4 0 0 1 8 0v6zM23 1h2v5h-2z"/><path class="c" d="M9 34h4v5H9zm26 0h4v5h-4z"/>',
  columns: '<path class="c" d="M16 14q0-9 8-10 8 1 8 10z"/><path class="w" d="M23 1h2v4h-2z"/><path class="b" d="M4 22 24 12l20 10z"/><path class="c" d="M7 22h34v16H7z"/><path class="a" d="M8 24h4v14H8zm7 0h4v14h-4zm7 0h4v14h-4zm7 0h4v14h-4zm7 0h4v14h-4z"/><path class="b" d="M4 38h40v4H4z"/>',
  grid: '<path class="c" d="M5 12h38v30H5z"/><path class="a" d="M5 12h38v4H5zm0 9h38v2.500H5zm0 9h38v2.500H5z"/><path class="b" d="M9 6h5v36H9zm25 0h5v36h-5z"/><path class="b" d="M7 3h9v4H7zm25 0h9v4h-9z"/><path class="lw" d="m17 38 14-22" style="stroke-width:5"/><path class="lc" d="m18.500 36 11-17" style="stroke-width:1.300;stroke-dasharray:2 3"/><path class="a" d="M3 41h42v3H3z"/>',
  clock: '<path class="c" d="M4 43V23h40v20z"/><path class="a" d="M10 43V22Q10 6 24 6t14 16v21z"/><circle class="b" cx="24" cy="21" r="10"/><circle class="c" cx="24" cy="21" r="7.500"/><path class="lw" d="M24 16v5l4 2.500"/><path class="w" d="M15 36h4v7h-4zm7 0h4v7h-4zm7 0h4v7h-4z"/>',
  ticket2: '<path class="w" opacity=".35" d="M14 18 6 2h8zm20 0 8-16h-8zM22 18 20 1h8l-2 17z"/><path class="c" d="M3 42 13 19h22l10 23z"/><path class="a" d="M3 42 13 19h8l-4 23zm42 0L35 19h-8l4 23z"/><path class="b" d="M11 16h26v4H11z"/><path class="w" d="M20 42v-7h8v7z"/>',
  ball: '<path class="a" d="M10 22h28l7 20H3z"/><path class="lb" d="M14 24h20l5 16H9zM24 24v16M11.500 32h25" style="stroke-width:1.400"/><circle class="w" cx="33" cy="13" r="8.500"/><path class="lc" d="M26.500 8q6 4 2 12M39.500 8q-6 4-2 12"/>',
  stadium: '<path class="w" opacity=".3" d="M10 7 2 24h20zm28 0-12 17h20z"/><path class="c" d="M2 22v11q2 10 22 10t22-10V22z"/><path class="a" d="M6 27v11l4 2V29zm8 3v12l4 .600V31zm9 1v12h4V31zm8 0v11.700L35 42V30zm8-2v11l4-2V27z"/><ellipse class="b" cx="24" cy="22" rx="22" ry="8"/><ellipse class="c" cx="24" cy="22" rx="16" ry="5.300"/><ellipse class="a" cx="24" cy="22.500" rx="10" ry="3"/><path class="w" d="M6 4h8v4H6zm28 0h8v4h-8z"/>',
  towers: '<path class="c" d="M18 43V16h12v27z"/><path class="a" d="M6 43V8h13v35zm23 0V8h13v35z"/><path class="b" d="M5 7h15v4H5zm23 0h15v4H28zM5 22h38v3H5z"/><path class="c" d="M9 21v-7a1.500 1.500 0 0 1 3 0v7zm5 0v-7a1.500 1.500 0 0 1 3 0v7zm17 0v-7a1.500 1.500 0 0 1 3 0v7zm5 0v-7a1.500 1.500 0 0 1 3 0v7z"/><circle class="w" cx="24" cy="30" r="3.800"/><path class="w" d="M10 43v-6a2.500 2.500 0 0 1 5 0v6zm11.500 0v-4a2.500 2.500 0 0 1 5 0v4zM33 43v-6a2.500 2.500 0 0 1 5 0v6z"/>',
  note: '<path class="b" d="M13 16q0-10 11-12 11 2 11 12z"/><path class="w" d="M22.500 1h3v4h-3zM5 11h5v5H5zm33 0h5v5h-5z"/><path class="a" d="M3 16h42v25H3z"/><path class="c" d="M7 20h5v11H7zm9.500 0h5v11h-5zm10 0h5v11h-5zm9.500 0h5v11h-5z"/><path class="w" d="M8 42v-5a2 2 0 0 1 4 0v5zm9 0v-5a2 2 0 0 1 4 0v5zm10 0v-5a2 2 0 0 1 4 0v5zm9 0v-5a2 2 0 0 1 4 0v5z"/><path class="b" d="M1 41h46v3H1z"/>',
  flag: '<path class="c" d="M4 42V24h40v18z"/><path class="a" d="M14 42V20h20v22z"/><path class="b" d="M12 21 24 13l12 8z"/><path class="lb" d="M24 14V2" style="stroke-width:1.800"/><path fill="#4f7df0" d="M25 2h4v7h-4z"/><path fill="#fff" d="M29 2h4v7h-4z"/><path fill="#f0554a" d="M33 2h4v7h-4z"/><path class="w" d="M7 29h4v7H7zm30 0h4v7h-4zM17 26h3v5h-3zm11 0h3v5h-3zM21.500 42v-9h5v9z"/>',
  bag: '<path class="lb" d="M16 18v-5a8 8 0 0 1 16 0v5" style="stroke-width:2.600"/><path class="a" d="M8 16h32l4 27H4z"/><path class="c" d="M32 16h8l4 27h-9z"/><path class="w" d="m20 22 2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
  sails: '<path class="c" d="M3 39Q2 20 19 9q-5 14 1 30z"/><path class="a" d="M14 39q-2-20 13-34-2 15 5 34z"/><path class="b" d="M28 39q-4-14 5-26 13 9 12 26z"/><path class="lc" d="M8 31q5-3 11-2M17 25q5-4 11-3M32 27q6-3 11-1M33 20q3-1 6-.500" style="stroke-width:1.300"/><path class="w" d="M2 40h44v2.500H2z"/>',
  avenue: '<path class="c" d="M20 12h8l18 32H2z"/><path class="w" d="M23 15h2v4h-2zm-.500 8h3v6h-3zM22 33h4v9h-4z"/><path class="a" d="M12 8q6 6 3 13H9q-3-7 3-13zM5 18q8 8 4 17H1q-3-9 4-17zm31-10q-6 6-3 13h6q3-7-3-13zm7 10q-8 8-4 17h8q3-9-4-17z"/><path class="b" d="M11 21h2v5h-2zm24 0h2v5h-2zM4 35h2.500v6H4zm37.500 0H44v6h-2.500z"/><path class="b" d="M21 12V6h6v6h-1.500V9.500a1.500 1.500 0 0 0-3 0V12z"/>',
  arc: '<path class="a" d="M6 44V12h36v32H31V29a7 7 0 0 0-14 0v15z"/><path class="b" d="M4 6h40v7H4zM6 20h36v3H6z"/><path class="c" d="M9 27h5v10H9zm25 0h5v10h-5z"/><path class="w" d="M23 36h2v4h-2zm1-7q4 4 0 7-4-3 0-7zM10 8.500h3v2h-3zm8 0h3v2h-3zm8 0h3v2h-3zm8 0h3v2h-3z"/>',
  cheese: '<path class="a" d="M3 27 37 9q8 7 8 18z"/><path class="b" d="M3 27h42v13H3z"/><circle class="c" cx="13" cy="33" r="3"/><circle class="c" cx="27" cy="36" r="2.200"/><circle class="c" cx="36" cy="31" r="3.400"/><circle class="c" cx="31" cy="20" r="2.600"/>',
  pita: '<path class="b" d="M5 22a19 19 0 0 0 38 0z"/><path class="c" d="M5 22q4-5 8-1 3-6 8-2 4-5 8 0 5-4 7 1 5-2 7 2z"/><circle class="a" cx="15" cy="17" r="5"/><circle class="a" cx="25" cy="14" r="5.500"/><circle class="a" cx="34" cy="18" r="5"/><path class="lw" d="M12 28q12 8 24 0"/>',
  fruit: '<circle class="b" cx="14" cy="20" r="7"/><circle class="a" cx="25" cy="16" r="7.500"/><circle class="w" cx="35" cy="21" r="6.500"/><path class="lb" d="M25 9q1-4 5-5M14 13q0-3 2-4"/><path class="a" d="M3 25h42l-4 18H7z"/><path class="c" d="M5 30h38l-1 3H6zm1.500 7h35l-.700 3H7.300z"/>',
  skyscraper: '<path class="c" d="M31 44V8l7 3v33z"/><path class="a" d="M14 44V5l17 3v36z"/><path class="w" d="M17 11h3v2h-3zm7 1h3v2h-3zm-7 6h3v2h-3zm7 0h3v2h-3zm-7 6h3v2h-3zm7 6h3v2h-3zm-7 6h3v2h-3zm7 0h3v2h-3z"/><path class="b" d="M4 44V33h10v11zm34 0V30h7v14zM20 1h2v6h-2z"/>',
  books: '<path class="c" d="M4 42V10h5v27h7v5zm40 0V10h-5v27h-7v5z"/><path class="a" d="M9 37V10h7v27zm23 0V10h7v27z"/><path class="w" d="M11 14h3v2h-3zm0 6h3v2h-3zm0 6h3v2h-3zm23-12h3v2h-3zm0 6h3v2h-3zm0 6h3v2h-3z"/><path class="b" d="M1 40h46v4H1z"/><path class="a" d="M20 40V28l4-3 4 3v12z"/>',
  arche: '<path class="c" d="M5 43V7l6-3h32v36l-5 3h-8V17H14v26z"/><path class="a" d="M5 7h33v36h-9V16H14v27H5z"/><path class="b" d="M5 7h33v3H5z"/><path class="w" d="M8 14h3v2H8zm0 7h3v2H8zm0 7h3v2H8zm0 7h3v2H8zm24-21h3v2h-3zm0 7h3v2h-3zm0 7h3v2h-3zm0 7h3v2h-3z"/><path class="b" d="M2 43h44v2H2z"/>',
  boat: '<path class="a" d="M3 28h42l-6 11H9z"/><path class="b" d="M9 28v-9h26l5 9z"/><path class="c" d="M14 21h4v5h-4zm7 0h4v5h-4zm7 0h4v5h-4z"/><path class="c" d="M31 19V6h2v13z"/><path class="w" d="m33 6 9 3.500-9 3.500zM6 30h36l-.800 1.500H7z"/><path class="lb" d="M2 43q5.500-4 11 0t11 0 11 0 11 0"/>',
  eiffel: '<path class="w" opacity=".25" d="M24 4 46 0v9z"/><path class="a" d="M23 2h2l1.500 15L30 28l8 16h-9q-1-8-5-8t-5 8h-9l8-16 3.500-11z"/><path class="c" d="M19.500 18h9v2.500h-9zM15.500 29h17v3h-17z"/><path class="lc" d="m21 21 7 7m-1-7-7 7M24 8v8" style="stroke-width:1.200"/><circle class="w" cx="24" cy="3" r="2"/><g class="w"><circle cx="24" cy="25" r="1"/><circle cx="16" cy="38" r="1"/><circle cx="32" cy="38" r="1"/></g>',
  pyramid: '<path class="c" d="M2 41V24h44v17z"/><path class="a" d="M24 7 5 41h19z"/><path class="b" d="M24 7v34h19z"/><path class="lc" d="M18 18h12M11.500 30h25M24 7v34M14 41l10-17 10 17M5 41l6.500-11M43 41l-6.500-11" style="stroke-width:1.300"/><path class="w" d="M21 41v-6h6v6z"/>',
  subway: '<path class="a" d="M10 8q0-5 6-5h16q6 0 6 5v25q0 5-5 5H15q-5 0-5-5z"/><path class="c" d="M14 11h20v11H14z"/><path class="w" d="M18 5.500h12v3H18z"/><path class="b" d="M10 25h28v3H10z"/><circle class="w" cx="16" cy="32.500" r="2.400"/><circle class="w" cx="32" cy="32.500" r="2.400"/><path class="lb" d="m16 39-5 6m21-6 5 6M13 43h22"/>',
  frame: '<path class="w" d="M6 4h36v40H6z"/><path class="c" d="M11 9h26v30H11z"/><path class="a" d="M14 39q0-11 10-11t10 11z"/><path class="c" d="M17 31V20a7 8 0 0 1 14 0v11z"/><path class="b" d="M16 31q-1-17 8-17t8 17l-3-2V20H19v9z"/><path class="w" d="M19.500 20a4.500 5 0 0 1 9 0v3a4.500 5.500 0 0 1-9 0z"/><path class="lc" style="stroke-width:1.300" d="M22 25.500q2.200 1.600 4.200-.400"/>',
  firework: '<path class="la" style="stroke-width:2.600" d="M17 17V5m0 12V29m0-12H5m12 0h12M17 17 8.500 8.500M17 17l8.500 8.500M17 17l8.500-8.500M17 17l-8.500 8.500"/><path class="lw" d="M36 29v-7m0 7v7m0-7h-7m7 0h7m-7 0-5-5m5 5 5 5m-5-5 5-5m-5 5-5 5"/><circle class="b" cx="17" cy="17" r="3"/><circle class="b" cx="36" cy="29" r="2.200"/><path class="lb" d="M17 33q0 6-4 12m23-6q0 3-2 6"/>',
  hanger: '<path class="lb" d="M24 13V10a4 4 0 1 0-4-4"/><path class="lb" d="M24 13 8 22h32z"/><path class="a" d="m16 17 4 1q4 4 8 0l4-1 3 10-5 2 7 15H11l7-15-5-2z"/><path class="w" d="M17.500 28h13l.500 3h-14z"/><path class="b" d="m22 34-4 10h3zm4 0 4 10h-3z"/>',
  card: '<rect class="c" x="15" y="6" width="25" height="34" rx="4" transform="rotate(10 27 23)"/><rect class="a" x="9" y="7" width="25" height="34" rx="4" transform="rotate(-7 21 24)"/><path class="w" d="m23 13-9 13h6l-2 10 10-14h-6z"/>',
  tag: '<path class="a" d="M3 15 7 5h34l4 10z"/><path class="b" d="M3 15h8.400v4a4.200 4.200 0 0 1-8.400 0zm16.800 0h8.400v4a4.200 4.200 0 0 1-8.400 0zm16.800 0H45v4a4.200 4.200 0 0 1-8.400 0z"/><path class="c" d="M11.400 15h8.400v4a4.200 4.200 0 0 1-8.400 0zm16.800 0h8.400v4a4.200 4.200 0 0 1-8.400 0zM6 25h3v18H6zm33 0h3v18h-3z"/><path class="a" d="M4 31h40v4H4z"/><circle class="w" cx="16" cy="28" r="3"/><path class="b" d="M22 23h6v8h-6z"/>',
  jail: '<path class="c" d="M4 43V15h40v28z"/><path class="a" d="M2 10h9v7H2zm35 0h9v7h-9zM4 15h40v5H4zM4 39h40v5H4z"/><path class="w" d="M14 22h20v17H14z"/><circle class="c" cx="24" cy="28" r="4"/><path class="c" d="M16 39q0-7 8-7t8 7z"/><path class="lb" d="M14 21v19M19 21v19M24 21v19M29 21v19M34 21v19"/>',
  park: '<path class="c" d="M22 24h4v16h-4z"/><path class="a" d="M24 3q12 3 11 13 6 9-5 12H18q-11-3-5-12Q12 6 24 3z"/><path class="b" d="M18 12q3-5 8-5-6 2-6 8zM15 21q1-4 4-5-2 3-1 7z"/><path class="a" d="M2 40h44v4H2z"/><path class="lb" d="M34 30v10m9-10v10M33 35h11M33 30h11"/><ellipse class="c" cx="10" cy="36" rx="7" ry="2.500"/><path class="lw" d="M10 35q-4-6-4-1m4 1q4-6 4-1m-4 1v-7"/>',
  police: '<path class="w" opacity=".3" d="M10 20 0 12v18zM38 20l10-8v18z"/><path class="w" d="M23 2h2v6h-2zM8 6l1.500-1.500 4 4L12 10zm32 0-1.500-1.500-4 4L36 10z"/><path class="a" d="M12 32V22a12 11 0 0 1 24 0v10z"/><path class="b" d="M16 30v-8q0-6 5-7-2 3-2 8v7z"/><path class="c" d="M8 32h32v6H8z"/><path class="b" d="M5 38h38v5H5z"/><circle class="w" cx="24" cy="25" r="3.500"/>',
  receipt: '<path class="c" d="M4 38V27l6-10h28l6 10v11z"/><path class="w" d="M8 29h7v4H8zm25 0h7v4h-7z"/><path class="a" d="m11 26 3-6h20l3 6z"/><path class="c" d="M8 36h7v7H8zm25 0h7v7h-7z"/><path class="b" d="M24 4h14v18H24z" transform="rotate(8 31 13)"/><path class="lc" d="m28 10 7 1m-7.500 3 7 1m-8 3 4 .500" style="stroke-width:1.500"/>',
  metro: '<path class="c" d="M22 24h4v20h-4z"/><circle class="a" cx="24" cy="18" r="15"/><path class="lb" d="M17 24V12l7 8 7-8v12" style="stroke-width:3.600"/><path class="a" d="M14 42h20v3H14z"/>',
  birds: '<path d="M5 30q12 2 17-8 1-11 11-11 6 0 8 5l4 2-5 2q0 17-17 18-14 0-18-8z" fill="currentColor"/>',
};
export const icon = (n) => `<svg class="ico" viewBox="0 0 48 48" aria-hidden="true">${ART[n] || ''}</svg>`;

// ---------- Gebäude in Isometrie, wachsen mit jeder Stufe ----------
const mix = (p, to) => `color-mix(in srgb, var(--b) ${p}%, ${to})`;
const poly = (p, fill, extra = '') => `<polygon points="${p.map((q) => q.map((v) => +v.toFixed(1)).join()).join(' ')}" style="fill:${fill}" ${extra}/>`;
function box(cx, y, w, h, { rows = 0, cols = 2, door = false } = {}) {
  const d = w / 2, L = [cx - w, y - d], F = [cx, y], R = [cx + w, y - d], up = ([a, b], k = h) => [a, b - k];
  let s = poly([L, F, up(F), up(L)], mix(48, '#0b1220')) + poly([F, R, up(R), up(F)], mix(78, '#0b1220')) + poly([up(L), up(F), up(R), [cx, y - w - h]], mix(62, '#fff'));
  const fh = (h - 5) / (rows || 1), ww = w / cols;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = c * ww + ww * 0.24, b = c * ww + ww * 0.76, t = h - 4 - r * fh, u = t - fh * 0.55;
    const left = (x, k) => [cx - w + x, y - d + x / 2 - k], right = (x, k) => [cx + x, y - x / 2 - k];
    const lit = (r * 3 + c * 5) % 4 !== 1;
    s += poly([left(a, t), left(b, t), left(b, u), left(a, u)], lit ? '#ffcf70' : mix(30, '#0b1220'));
    s += poly([right(a, t), right(b, t), right(b, u), right(a, u)], lit ? '#ffe3a3' : mix(50, '#0b1220'));
  }
  return s + (door ? poly([[cx + w * 0.35, y - w * 0.175], [cx + w * 0.65, y - w * 0.325], [cx + w * 0.65, y - w * 0.325 - 8], [cx + w * 0.35, y - w * 0.175 - 8]], '#ffe3a3') : '');
}
/** Markise vor einer Fassadenseite */
const awning = (cx, y, w, h, n = 4) => Array.from({ length: n }, (_, i) => {
  const a = (w * i) / n, b = (w * (i + 1)) / n, f = i % 2 ? '#fff' : mix(95, '#fff');
  return poly([[cx + a, y - a / 2 - h], [cx + b, y - b / 2 - h], [cx + b + 5, y - b / 2 - h + 7.5], [cx + a + 5, y - a / 2 - h + 7.5]], f);
}).join('');
const BUILDINGS = [
  '',
  box(32, 74, 17, 15, { door: true }) + awning(32, 74, 17, 14) + awning(32, 74, 17, 14).replaceAll('<polygon', '<polygon transform="matrix(-1 0 0 1 64 0)"') + '<path d="M32 42v-9" stroke="#ffe3a3" stroke-width="2"/><circle cx="32" cy="32" r="3.500" fill="#ffcf70"/>',
  box(30, 74, 20, 27, { rows: 2, cols: 2 }) + awning(30, 74, 20, 11, 5) + `<path d="M52 77V66" stroke="#fff" stroke-width="1.500"/><path d="M43 67q9-9 18 0z" style="fill:${mix(85, '#fff')}"/><ellipse cx="52" cy="77" rx="5" ry="2" fill="#ffe3a3"/>`,
  box(32, 76, 20, 40, { rows: 3, cols: 3 }) + `<path d="M15 24V15M32 32V21M49 24V15M32 16V7" stroke="#fff" stroke-width="1.300"/><path d="M15 15q8 7 17 6 9 1 17-6Q40 13 32 7q-8 6-17 8z" fill="none" stroke="#ffe3a3" stroke-width="1.200"/><g fill="#ffcf70"><circle cx="20" cy="18.500" r="1.700"/><circle cx="26" cy="20.500" r="1.700"/><circle cx="38" cy="20.500" r="1.700"/><circle cx="44" cy="18.500" r="1.700"/></g><path d="M25 25q7-8 14 0z" style="fill:${mix(90, '#fff')}"/>`,
  box(32, 77, 25, 19, { rows: 1, cols: 4 }) + box(32, 53, 17, 30, { rows: 3, cols: 3 }) + box(32, 18, 8, 6) + '<path d="M32 9V1" stroke="#ffe3a3" stroke-width="1.800"/><circle cx="32" cy="2" r="2" fill="#fff"/><path d="m7 57 25 12.500L57 57" fill="none" stroke="#ffcf70" stroke-width="1.800"/><path d="m15 31 17 8.500L49 31" transform="translate(0 -16)" fill="none" stroke="#ffcf70" stroke-width="1.500"/>',
];
export const building = (level, cls = '') => (level ? `<svg class="bld ${cls}" viewBox="0 0 64 80" aria-hidden="true">${BUILDINGS[level]}</svg>` : '');

// ---------- Stadtplan (echte Koordinaten, stark vereinfacht) ----------
export const project = ([lon, lat]) => [(lon - 2.208) * 4277 + 5, (48.905 - lat) * 6500 + 22];
const pts = (s) => s.split(' ').map((p) => project(p.split(',').map((v, i) => Number(v) + (i ? 48 : 2))));
const line = (p, close) => {
  let d = `M${p[0].map((v) => v.toFixed(1))}`;
  for (let i = 1; i < p.length - 1; i++) d += `Q${p[i].map((v) => v.toFixed(1))} ${[(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2].map((v) => v.toFixed(1))}`;
  return `${d}L${p.at(-1).map((v) => v.toFixed(1))}${close ? 'Z' : ''}`;
};
const straight = (s) => `M${pts(s).map((p) => p.map((v) => v.toFixed(1))).join('L')}`;
const CITY = '.3520,.9015 .3845,.9021 .3956,.8982 .4001,.8838 .4094,.8803 .4136,.8724 .4163,.8487 .4115,.8339 .4160,.8339 .4160,.8248 .4100,.8252 .4022,.8296 .3633,.8161 .3559,.8159 .3524,.8186 .3444,.8156 .3395,.8164 .3319,.8170 .3325,.8182 .2922,.8271 .2791,.8325 .2728,.8279 .2678,.8278 .2673,.8315 .2699,.8330 .2681,.8344 .2551,.8348 .2517,.8388 .2525,.8455 .2242,.8535 .2243,.8557 .2307,.8681 .2409,.8723 .2457,.8765 .2548,.8741 .2585,.8804 .2799,.8786 .2810,.8830 .2856,.8866 .3204,.9008 .3520,.9015';
const SEINE = '.4174,.7997 .4093,.8105 .4076,.8174 .3874,.8277 .3751,.8380 .3656,.8454 .3565,.8504 .3453,.8571 .3329,.8594 .3198,.8633 .3011,.8635 .2918,.8600 .2862,.8554 .2751,.8465 .2680,.8390 .2627,.8337 .2526,.8263 .2395,.8227 .2303,.8242 .2261,.8296 .2229,.8380 .2255,.8480 .2244,.8562 .2278,.8639 .2341,.8709 .2421,.8770 .2511,.8843 .2578,.8901 .2672,.8968 .2787,.9005 .2936,.9067 .3059,.9117';
const ROADS = [
  '.295,.8738 .321,.8656 .369,.853 .396,.848', '.347,.858 .357,.880', '.345,.853 .332,.822', '.3245,.870 .339,.8715 .355,.869 .3638,.8675 .369,.853',
  '.333,.873 .370,.884 .390,.893', '.295,.8738 .309,.879 .327,.8835 .349,.8835 .370,.882 .377,.872 .390,.863 .396,.848 .376,.838 .356,.831 .332,.834 .321,.842 .308,.847 .289,.854 .295,.8738',
  '.3638,.8675 .407,.876', '.3638,.8675 .396,.848', '.369,.853 .405,.832', '.356,.831 .359,.819', '.321,.842 .333,.853 .346,.8525 .365,.845', '.321,.842 .288,.832', '.332,.834 .321,.821',
  '.327,.8835 .317,.898', '.349,.8835 .359,.900', '.3245,.870 .327,.8835', '.308,.847 .320,.8635', '.304,.853 .313,.864', '.308,.847 .276,.838', '.346,.846 .356,.831', '.333,.853 .332,.834',
  ...['.280,.879', '.272,.871', '.287,.863', '.301,.865', '.282,.868', '.300,.882', '.291,.884', '.310,.878'].map((e) => `.295,.8738 ${e}`),
];
const spots = TILES.filter((t) => t.geo).map((t) => ({ id: t.id, p: project(t.geo) })).sort((a, b) => a.p[1] - b.p[1]);

export function cityMap({ marks = false } = {}) {
  return `<svg class="map" viewBox="0 0 930 666" preserveAspectRatio="xMidYMid ${marks ? 'meet' : 'slice'}" aria-hidden="true">
    <path class="city" d="${straight(CITY)}Z"/>
    <g class="minor">${Array.from({ length: 24 }, (_, i) => `<path d="M${-60 + i * 48} 0l${i % 2 ? 120 : -70} 666M0 ${i * 30}l930 ${i % 3 ? 46 : -60}"/>`).join('')}</g>
    <g class="roads">${ROADS.map((r) => `<path d="${straight(r)}"/>`).join('')}</g>
    <g class="traffic">${ROADS.map((r, i) => `<path class="t${i % 3}" d="${straight(r)}"/>`).join('')}</g>
    <path class="seine" d="${line(pts(SEINE))}"/><path class="glint" d="${line(pts(SEINE))}"/>
    <path class="isle" d="${straight('.3405,.8572 .352,.8523 .358,.8508')}"/>
    <path class="ring" d="${straight(CITY)}Z"/><path class="ringcars" d="${straight(CITY)}Z"/>
    ${marks ? spots.map((s) => `<g class="mark" data-mark="${s.id}" transform="translate(${s.p.map((v) => v.toFixed(1))})"><circle class="halo" r="20"/><circle class="dot" r="6"/><g class="house"></g></g>`).join('') + '<text class="place" text-anchor="middle"></text>' : ''}
  </svg>`;
}
