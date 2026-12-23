// Line drawings stand in for a project until its photos are added, so every entry
// in the register still has a visual. Drawn per building type, varied by the project id.

const W = 320;
const H = 150;
const G = 134;

const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

function warehouse(h) {
  const n = 1 + (h % 3);
  const gap = 12;
  const w = (W - 32 - gap * (n - 1)) / n;
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = 16 + i * (w + gap);
    const eave = G - 46 - (h % 2) * 8;
    const r = w * 0.62;
    out += `<path class="schem" d="M${x} ${G}V${eave}A${r} ${r} 0 0 1 ${x + w} ${eave}V${G}"/>`;
    const ribs = Math.round(w / 16);
    for (let k = 1; k < ribs; k++) {
      const rx = x + (k / ribs) * w;
      out += `<path class="schem schem--faint" d="M${rx} ${G}V${eave}"/>`;
    }
    out += `<path class="schem schem--faint" d="M${x + w * 0.3} ${G}v-22h${w * 0.4}v22"/>`;
  }
  return out;
}

function township(h) {
  let out = '';
  const n = 5 + (h % 2);
  const w = (W - 32) / n;
  for (let i = 0; i < n; i++) {
    const x = 16 + i * w;
    const body = 34 + ((h >> i) % 3) * 10;
    out += `<path class="schem" d="M${x + 3} ${G}v${-body}l${w / 2 - 3} -20l${w / 2 - 3} 20v${body}"/>`;
    out += `<path class="schem schem--faint" d="M${x + w * 0.34} ${G}v-16h${w * 0.3}v16M${x + w * 0.3} ${G - body + 6}h${w * 0.38}v12h${-w * 0.38}z"/>`;
  }
  return out;
}

function hotel(h) {
  const towerW = 96;
  const floors = 7 + (h % 3);
  const fh = 12;
  const top = G - floors * fh;
  const x = W / 2 - towerW / 2;
  let out = `<path class="schem" d="M${x} ${G}V${top}h${towerW}V${G}"/>`;
  out += `<path class="schem" d="M26 ${G}v-34h${x - 26}M${W - 26} ${G}v-34H${x + towerW}"/>`;
  for (let f = 1; f < floors; f++) out += `<path class="schem schem--faint" d="M${x} ${top + f * fh}h${towerW}"/>`;
  for (let c = 1; c < 5; c++) out += `<path class="schem schem--faint" d="M${x + c * (towerW / 5)} ${top}V${G}"/>`;
  out += `<path class="schem" d="M${x - 16} ${G - 18}h${towerW + 32}"/>`;
  return out;
}

function factory(h) {
  const teeth = 4 + (h % 2);
  const w = (W - 70) / teeth;
  const eave = G - 40;
  let d = `M16 ${G}V${eave}`;
  for (let i = 0; i < teeth; i++) d += `l${w} -24v24`;
  d += `V${G}`;
  let out = `<path class="schem" d="${d}"/>`;
  const sx = 16 + teeth * w + 16;
  out += `<path class="schem" d="M${sx} ${G}V${G - 106}h14V${G}"/>`;
  out += `<path class="schem schem--faint" d="M16 ${G - 18}H${16 + teeth * w}M${sx} ${G - 92}h14M${sx} ${G - 78}h14"/>`;
  return out;
}

function yard(h) {
  let out = '';
  const cw = 46;
  const ch = 18;
  const cols = 5;
  for (let c = 0; c < cols; c++) {
    const stack = 1 + ((h >> c) % 3);
    for (let s = 0; s < stack; s++) {
      out += `<path class="schem" d="M${22 + c * (cw + 4)} ${G - s * ch}v${-ch}h${cw}v${ch}z"/>`;
    }
  }
  out += `<path class="schem" d="M10 ${G}V${G - 100}H${W - 10}V${G}M26 ${G}V${G - 100}M${W - 26} ${G}V${G - 100}"/>`;
  out += `<path class="schem schem--faint" d="M150 ${G - 100}v44h26v-44M163 ${G - 56}v14"/>`;
  return out;
}

function corporate(h) {
  const floors = 5 + (h % 2);
  const fh = 15;
  let out = `<path class="schem" d="M60 ${G}V${G - floors * fh}h120V${G}"/>`;
  out += `<path class="schem" d="M180 ${G}V${G - (floors - 2) * fh}h84V${G}"/>`;
  for (let f = 1; f < floors; f++) out += `<path class="schem schem--faint" d="M60 ${G - f * fh}h120"/>`;
  for (let f = 1; f < floors - 2; f++) out += `<path class="schem schem--faint" d="M180 ${G - f * fh}h84"/>`;
  for (let c = 1; c < 6; c++) out += `<path class="schem schem--faint" d="M${60 + c * 20} ${G - floors * fh}V${G}"/>`;
  return out;
}

const DRAW = { warehouse, township, hotel, factory, yard, corporate };

export function schematic(type, id = 'x') {
  const draw = DRAW[type] || warehouse;
  const ground = `<path class="schem" d="M0 ${G}H${W}"/><path class="schem schem--faint" d="M16 ${G + 9}H${W - 16}M16 ${G + 5}v8M${W - 16} ${G + 5}v8"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${draw(hash(id))}${ground}</svg>`;
}
