const fs = require('fs');
const path = require('path');

const W = 1448, H = 1086;
const OUT = path.join(__dirname, 'svg');
fs.mkdirSync(OUT, { recursive: true });

const rnd = (() => { let s = 42; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

function stars(count, maxY, bright) {
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = rnd() * W, y = rnd() * maxY, r = 1 + rnd() * 2.2;
    const o = (bright ? 0.5 : 0.25) + rnd() * 0.4;
    out += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#fdf6e3" opacity="${o.toFixed(2)}"/>`;
    if (bright && rnd() > 0.8) out += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(r * 2.6).toFixed(1)}" fill="#fdf6e3" opacity="0.12"/>`;
  }
  return out;
}

function sky(topColor, midColor, horizonColor, id) {
  return `<defs><linearGradient id="sky${id}" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${topColor}"/><stop offset="0.55" stop-color="${midColor}"/><stop offset="1" stop-color="${horizonColor}"/>
  </linearGradient></defs><rect width="${W}" height="${H}" fill="url(#sky${id})"/>`;
}

const moon = (x, y, r) => `
  <circle cx="${x}" cy="${y}" r="${r * 2.4}" fill="#fdf6e3" opacity="0.08"/>
  <circle cx="${x}" cy="${y}" r="${r * 1.6}" fill="#fdf6e3" opacity="0.1"/>
  <circle cx="${x}" cy="${y}" r="${r}" fill="#f6ecd4"/>
  <circle cx="${x - r * 0.28}" cy="${y - r * 0.2}" r="${r * 0.18}" fill="#e8dcc0"/>
  <circle cx="${x + r * 0.2}" cy="${y + r * 0.25}" r="${r * 0.12}" fill="#e8dcc0"/>`;

function hills() {
  return `
  <path d="M0 ${H * 0.52} Q ${W * 0.2} ${H * 0.42} ${W * 0.45} ${H * 0.5} T ${W} ${H * 0.47} V ${H} H 0 Z" fill="#3b3f63"/>
  <path d="M0 ${H * 0.6} Q ${W * 0.3} ${H * 0.5} ${W * 0.62} ${H * 0.58} T ${W} ${H * 0.56} V ${H} H 0 Z" fill="#343a56"/>`;
}

function treeline() {
  let t = '';
  const ys = H * 0.52;
  for (let i = 0; i < 9; i++) {
    const x = 40 + i * (W / 9) + (rnd() - 0.5) * 60;
    const h = 60 + rnd() * 70, w = h * 0.62, y = ys + (rnd() - 0.5) * 24;
    t += `<ellipse cx="${x.toFixed(0)}" cy="${(y - h * 0.4).toFixed(0)}" rx="${(w / 2).toFixed(0)}" ry="${(h / 2).toFixed(0)}" fill="#2e3350" opacity="0.9"/>`;
  }
  return t;
}

function stream() {
  return `
  <path d="M ${W * 0.62} ${H * 0.58} C ${W * 0.78} ${H * 0.66}, ${W * 0.7} ${H * 0.78}, ${W * 0.88} ${H}
           L ${W} ${H} L ${W} ${H * 0.62} C ${W * 0.84} ${H * 0.58}, ${W * 0.72} ${H * 0.57}, ${W * 0.62} ${H * 0.58} Z"
        fill="#48557e"/>
  <path d="M ${W * 0.7} ${H * 0.62} C ${W * 0.8} ${H * 0.7}, ${W * 0.76} ${H * 0.8}, ${W * 0.9} ${H * 0.97}"
        stroke="#9fb0d8" stroke-width="7" fill="none" opacity="0.5" stroke-linecap="round"/>
  <path d="M ${W * 0.76} ${H * 0.64} C ${W * 0.86} ${H * 0.72}, ${W * 0.8} ${H * 0.84}, ${W * 0.95} ${H}"
        stroke="#cdd8ef" stroke-width="4" fill="none" opacity="0.45" stroke-linecap="round"/>`;
}

function bank(deep) {
  return `
  <path d="M0 ${H * 0.66} Q ${W * 0.35} ${H * 0.6} ${W * 0.66} ${H * 0.66} Q ${W * 0.8} ${H * 0.7} ${W * 0.82} ${H} H 0 Z"
        fill="${deep ? '#2c3145' : '#333950'}"/>
  <path d="M0 ${H * 0.72} Q ${W * 0.3} ${H * 0.67} ${W * 0.6} ${H * 0.73} Q ${W * 0.74} ${H * 0.78} ${W * 0.76} ${H} H 0 Z"
        fill="${deep ? '#262a3c' : '#2c3145'}"/>
  <g opacity="0.7" stroke="${deep ? '#3a4059' : '#424966'}" stroke-width="5" stroke-linecap="round">
    <path d="M ${W * 0.08} ${H * 0.9} q 6 -26 2 -40"/><path d="M ${W * 0.11} ${H * 0.92} q -8 -22 -2 -36"/>
    <path d="M ${W * 0.88} ${H * 0.62} q 5 -20 1 -30"/><path d="M ${W * 0.91} ${H * 0.63} q -6 -18 -1 -28"/>
  </g>`;
}

function lantern(x, y, s) {
  return `
  <circle cx="${x}" cy="${y - 88 * s}" r="${120 * s}" fill="#ffc46b" opacity="0.1"/>
  <circle cx="${x}" cy="${y - 88 * s}" r="${70 * s}" fill="#ffc46b" opacity="0.16"/>
  <line x1="${x}" y1="${y}" x2="${x}" y2="${y - 64 * s}" stroke="#4a3b2e" stroke-width="${8 * s}" stroke-linecap="round"/>
  <path d="M ${x} ${y - 64 * s} q ${26 * s} -${10 * s} ${30 * s} -${30 * s}" stroke="#4a3b2e" stroke-width="${7 * s}" fill="none" stroke-linecap="round"/>
  <g transform="translate(${x + 30 * s} ${y - 112 * s})">
    <rect x="${-16 * s}" y="0" width="${32 * s}" height="${40 * s}" rx="${9 * s}" fill="#ffdf9e"/>
    <rect x="${-16 * s}" y="0" width="${32 * s}" height="${40 * s}" rx="${9 * s}" fill="none" stroke="#5a4632" stroke-width="${3 * s}"/>
    <circle cx="0" cy="${20 * s}" r="${7 * s}" fill="#fff3d6"/>
    <rect x="${-7 * s}" y="${-7 * s}" width="${14 * s}" height="${8 * s}" rx="${3 * s}" fill="#5a4632"/>
  </g>`;
}

function mouse(x, y, s, pose) {
  const body = `
    <path d="M ${70 * s} ${8 * s} q ${55 * s} ${6 * s} ${72 * s} ${30 * s} q ${14 * s} ${22 * s} -${10 * s} ${34 * s} q -${30 * s} ${14 * s} -${74 * s} ${6 * s} z" fill="#8a6f5c" transform="rotate(-4)"/>
    <ellipse cx="${96 * s}" cy="${56 * s}" rx="${34 * s}" ry="${22 * s}" fill="#d9c3ae"/>
    <circle cx="${34 * s}" cy="${8 * s}" r="${34 * s}" fill="#8a6f5c"/>
    <circle cx="${16 * s}" cy="${-20 * s}" r="${15 * s}" fill="#8a6f5c"/><circle cx="${16 * s}" cy="${-20 * s}" r="${8 * s}" fill="#c79a8a"/>
    <circle cx="${48 * s}" cy="${-22 * s}" r="${15 * s}" fill="#8a6f5c"/><circle cx="${48 * s}" cy="${-22 * s}" r="${8 * s}" fill="#c79a8a"/>
    <circle cx="${22 * s}" cy="${6 * s}" r="${4.4 * s}" fill="#2b2320"/>
    <circle cx="${23.5 * s}" cy="${4.5 * s}" r="${1.5 * s}" fill="#fff" opacity="0.9"/>
    <circle cx="${6 * s}" cy="${16 * s}" r="${5 * s}" fill="#5a4038"/>
    <path d="M ${10 * s} ${22 * s} q ${8 * s} ${5 * s} ${16 * s} ${2 * s}" stroke="#5a4038" stroke-width="${2.4 * s}" fill="none" stroke-linecap="round"/>
    <path d="M ${140 * s} ${48 * s} q ${44 * s} -${6 * s} ${54 * s} -${44 * s} q ${4 * s} -${18 * s} -${8 * s} -${24 * s}" stroke="#8a6f5c" stroke-width="${11 * s}" fill="none" stroke-linecap="round"/>
    <ellipse cx="${58 * s}" cy="${74 * s}" rx="${15 * s}" ry="${9 * s}" fill="#6e5747"/>
    <ellipse cx="${104 * s}" cy="${76 * s}" rx="${15 * s}" ry="${9 * s}" fill="#6e5747"/>`;
  const arm = pose === 'carry'
    ? `<path d="M ${44 * s} ${30 * s} q ${12 * s} ${16 * s} ${26 * s} ${18 * s}" stroke="#8a6f5c" stroke-width="${9 * s}" fill="none" stroke-linecap="round"/>`
    : pose === 'point'
      ? `<path d="M ${40 * s} ${26 * s} q -${20 * s} -${8 * s} -${34 * s} -${22 * s}" stroke="#8a6f5c" stroke-width="${9 * s}" fill="none" stroke-linecap="round"/>`
      : `<path d="M ${44 * s} ${30 * s} q ${6 * s} ${14 * s} ${18 * s} ${18 * s}" stroke="#8a6f5c" stroke-width="${9 * s}" fill="none" stroke-linecap="round"/>`;
  return `<g transform="translate(${x} ${y})">${body}${arm}</g>`;
}

function teapot(x, y, s) {
  return `<g transform="translate(${x} ${y})">
    <path d="M ${-62 * s} 0 q 0 -${54 * s} ${62 * s} -${54 * s} q ${62 * s} 0 ${62 * s} ${54 * s} q 0 ${34 * s} -${62 * s} ${34 * s} q -${62 * s} 0 -${62 * s} -${34 * s} z" fill="#e8ddc8"/>
    <path d="M ${-58 * s} ${-8 * s} q ${58 * s} ${20 * s} ${116 * s} 0 l 0 ${14 * s} q -${58 * s} ${20 * s} -${116 * s} 0 z" fill="#c98f8f" opacity="0.85"/>
    <path d="M ${58 * s} ${-26 * s} q ${34 * s} -${8 * s} ${40 * s} -${38 * s} l ${12 * s} ${6 * s} q -${6 * s} ${36 * s} -${44 * s} ${48 * s} z" fill="#e8ddc8"/>
    <path d="M ${-60 * s} ${-20 * s} q -${34 * s} 0 -${34 * s} ${26 * s} q 0 ${22 * s} ${28 * s} ${24 * s} l 2 -${12 * s} q -${18 * s} -2 -${18 * s} -${12 * s} q 0 -${14 * s} ${22 * s} -${14 * s} z" fill="#e8ddc8"/>
    <ellipse cx="0" cy="${-54 * s}" rx="${26 * s}" ry="${9 * s}" fill="#d8c9ae"/>
    <circle cx="0" cy="${-62 * s}" r="${9 * s}" fill="#c98f8f"/>
    <ellipse cx="${-20 * s}" cy="${-30 * s}" rx="${12 * s}" ry="${18 * s}" fill="#fdf6e3" opacity="0.35"/>
  </g>`;
}

function cup(x, y, s, steam) {
  return `<g transform="translate(${x} ${y})">
    <path d="M ${-30 * s} ${-34 * s} h ${60 * s} l -${8 * s} ${40 * s} q -2 ${10 * s} -${22 * s} ${10 * s} q -${20 * s} 0 -${22 * s} -${10 * s} z" fill="#e8ddc8"/>
    <path d="M ${30 * s} ${-28 * s} q ${20 * s} 0 ${18 * s} ${16 * s} q -2 ${14 * s} -${22 * s} ${12 * s} l 1 -${9 * s} q ${12 * s} 1 ${13 * s} -${6 * s} q 1 -${7 * s} -${11 * s} -${6 * s} z" fill="#e8ddc8"/>
    <ellipse cx="0" cy="${-34 * s}" rx="${30 * s}" ry="${8 * s}" fill="#b98e62"/>
    <path d="M ${-26 * s} ${-14 * s} q ${26 * s} ${8 * s} ${52 * s} 0" stroke="#c98f8f" stroke-width="${5 * s}" fill="none" opacity="0.8"/>
    ${steam ? `<path d="M ${-6 * s} ${-48 * s} q ${10 * s} -${12 * s} 0 -${24 * s} q -${10 * s} -${12 * s} 2 -${24 * s}" stroke="#fdf6e3" stroke-width="${4 * s}" fill="none" opacity="0.5" stroke-linecap="round"/>
    <path d="M ${10 * s} ${-46 * s} q ${8 * s} -${10 * s} 0 -${20 * s}" stroke="#fdf6e3" stroke-width="${3 * s}" fill="none" opacity="0.35" stroke-linecap="round"/>` : ''}
  </g>`;
}

function jar(x, y, s) {
  return `<g transform="translate(${x} ${y})">
    <rect x="${-28 * s}" y="${-56 * s}" width="${56 * s}" height="${62 * s}" rx="${14 * s}" fill="#b56a3e"/>
    <rect x="${-28 * s}" y="${-36 * s}" width="${56 * s}" height="${30 * s}" fill="#fdf6e3" opacity="0.9" rx="${4 * s}"/>
    <circle cx="0" cy="${-21 * s}" r="${8 * s}" fill="#b56a3e"/>
    <rect x="${-24 * s}" y="${-66 * s}" width="${48 * s}" height="${14 * s}" rx="${6 * s}" fill="#8d8273"/>
    <ellipse cx="${-12 * s}" cy="${-46 * s}" rx="${6 * s}" ry="${10 * s}" fill="#fdf6e3" opacity="0.3"/>
  </g>`;
}

function cake(x, y, s, lit) {
  return `<g transform="translate(${x} ${y})">
    ${lit ? `<circle cx="0" cy="${-14 * s}" r="${70 * s}" fill="#ffd9a0" opacity="0.22"/>` : ''}
    <ellipse cx="0" cy="${6 * s}" rx="${54 * s}" ry="${14 * s}" fill="#d8c9ae"/>
    <path d="M ${-46 * s} ${2 * s} q 0 -${44 * s} ${46 * s} -${44 * s} q ${46 * s} 0 ${46 * s} ${44 * s} z" fill="${lit ? '#c99a66' : '#b5875a'}"/>
    <path d="M ${-34 * s} ${-18 * s} q ${8 * s} ${12 * s} ${18 * s} 2 q ${8 * s} ${12 * s} ${17 * s} 2 q ${8 * s} ${12 * s} ${17 * s} 2 q ${9 * s} ${10 * s} ${16 * s} 0 l 0 ${14 * s} h -${68 * s} z" fill="#f2e3c9" opacity="0.9"/>
    <ellipse cx="0" cy="${-40 * s}" rx="${13 * s}" ry="${15 * s}" fill="#8a6440"/>
    <path d="M ${-15 * s} ${-46 * s} q ${15 * s} -${12 * s} ${30 * s} 0 q 2 ${7 * s} -${15 * s} ${7 * s} q -${17 * s} 0 -${15 * s} -${7 * s} z" fill="#5f432c"/>
    <line x1="0" y1="${-56 * s}" x2="${4 * s}" y2="${-50 * s}" stroke="#5f432c" stroke-width="${3 * s}" stroke-linecap="round"/>
  </g>`;
}

function cloth(x, y, w, h) {
  let grid = '';
  for (let i = 1; i < 5; i++) grid += `<line x1="${x + (w / 5) * i}" y1="${y + 8}" x2="${x + (w / 5) * i}" y2="${y + h - 8}" stroke="#e3b3b3" stroke-width="4" opacity="0.5"/>`;
  for (let j = 1; j < 3; j++) grid += `<line x1="${x + 8}" y1="${y + (h / 3) * j}" x2="${x + w - 8}" y2="${y + (h / 3) * j}" stroke="#e3b3b3" stroke-width="4" opacity="0.5"/>`;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="26" fill="#c98f8f"/>${grid}`;
}

const basket = (x, y, s) => `<g transform="translate(${x} ${y})">
  <path d="M ${-40 * s} ${-20 * s} h ${80 * s} l -${10 * s} ${40 * s} h -${60 * s} z" fill="#a9793f"/>
  <path d="M ${-40 * s} ${-20 * s} h ${80 * s} l -${10 * s} ${40 * s} h -${60 * s} z" fill="none" stroke="#7c5327" stroke-width="${4 * s}"/>
  <path d="M ${-30 * s} ${-20 * s} q ${30 * s} -${44 * s} ${60 * s} 0" stroke="#7c5327" stroke-width="${6 * s}" fill="none"/>
  <line x1="${-32 * s}" y1="${-6 * s}" x2="${34 * s}" y2="${-6 * s}" stroke="#7c5327" stroke-width="${3 * s}" opacity="0.7"/>
</g>`;

function svgDoc(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`;
}

const scenes = {};

scenes['scene-1'] = svgDoc(
  sky('#3b4a7a', '#55639a', '#8d7f9e', 1) + stars(40, H * 0.45, false) + moon(W * 0.82, H * 0.16, 44) +
  hills() + treeline() + stream() + bank(false) +
  lantern(W * 0.2, H * 0.78, 1.2) +
  mouse(W * 0.4, H * 0.72, 1.15, 'carry') + basket(W * 0.49, H * 0.79, 1.3)
);

scenes['scene-2'] = svgDoc(
  sky('#32406e', '#4b5890', '#7d6f93', 2) + stars(70, H * 0.48, false) + moon(W * 0.84, H * 0.15, 46) +
  hills() + treeline() + stream() + bank(false) +
  lantern(W * 0.13, H * 0.76, 1.2) +
  cloth(W * 0.2, H * 0.68, W * 0.44, H * 0.22) +
  teapot(W * 0.3, H * 0.74, 1.0) + cup(W * 0.44, H * 0.77, 1.0, false) + jar(W * 0.55, H * 0.78, 1.0) +
  mouse(W * 0.68, H * 0.76, 1.0, 'point')
);

const CAKES = [
  { id: 'first-cake', x: 0.3, y: 0.72 },
  { id: 'second-cake', x: 0.45, y: 0.76 },
  { id: 'third-cake', x: 0.6, y: 0.72 },
];
scenes['scene-3'] = svgDoc(
  sky('#2c3963', '#445186', '#6f6288', 3) + stars(95, H * 0.5, true) + moon(W * 0.86, H * 0.14, 46) +
  hills() + treeline() + stream() + bank(true) +
  lantern(W * 0.12, H * 0.74, 1.2) +
  `<ellipse cx="${W * 0.45}" cy="${H * 0.78}" rx="${W * 0.26}" ry="${H * 0.085}" fill="#e8ddc8"/>
   <ellipse cx="${W * 0.45}" cy="${H * 0.77}" rx="${W * 0.245}" ry="${H * 0.075}" fill="#f2ead8"/>` +
  CAKES.map((c) => cake(W * c.x, H * c.y, 1.0, false)).join('') +
  mouse(W * 0.7, H * 0.7, 0.95, 'point')
);

scenes['scene-4'] = svgDoc(
  sky('#232e54', '#3a4678', '#5d547e', 4) + stars(130, H * 0.55, true) + moon(W * 0.86, H * 0.13, 48) +
  `<circle cx="${W * 0.3}" cy="${H * 0.18}" r="5" fill="#fff8e1"/><circle cx="${W * 0.3}" cy="${H * 0.18}" r="14" fill="#fff8e1" opacity="0.2"/>` +
  hills() + treeline() + stream() + bank(true) +
  lantern(W * 0.14, H * 0.74, 1.2) +
  cloth(W * 0.24, H * 0.7, W * 0.4, H * 0.2) +
  teapot(W * 0.33, H * 0.76, 0.9) + cup(W * 0.46, H * 0.78, 1.0, true) + cake(W * 0.56, H * 0.78, 0.7, false) +
  mouse(W * 0.7, H * 0.73, 0.95, 'rest')
);

const CARD = 512;
function cardDoc(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD}" height="${CARD}" viewBox="0 0 ${CARD} ${CARD}">
  <defs><radialGradient id="bg" cx="0.5" cy="0.42" r="0.75">
    <stop offset="0" stop-color="#4b5890"/><stop offset="1" stop-color="#32406e"/>
  </radialGradient></defs>
  <rect width="${CARD}" height="${CARD}" rx="56" fill="url(#bg)"/>
  <circle cx="${CARD / 2}" cy="${CARD * 0.46}" r="${CARD * 0.33}" fill="#fdf6e3" opacity="0.1"/>
  ${body}</svg>`;
}
scenes['card-teapot'] = cardDoc(teapot(CARD / 2, CARD * 0.58, 2.2));
scenes['card-cup'] = cardDoc(cup(CARD / 2, CARD * 0.62, 2.6, false));
scenes['card-jar'] = cardDoc(jar(CARD / 2, CARD * 0.72, 2.6));

scenes['cake-lit'] = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360">${cake(180, 240, 1.6, true)}</svg>`;

for (const [name, body] of Object.entries(scenes)) fs.writeFileSync(path.join(OUT, `${name}.svg`), body);

const hotspots = CAKES.map((c) => ({ id: c.id, x: c.x, y: c.y - 0.035, w: 0.13, h: 0.16 }));
fs.writeFileSync(path.join(OUT, 'hotspots.json'), JSON.stringify(hotspots, null, 2));
console.log('wrote', Object.keys(scenes).length, 'svgs');
console.log(JSON.stringify(hotspots));
