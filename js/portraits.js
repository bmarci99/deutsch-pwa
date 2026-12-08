// Original suspect portraits for the Mordfälle — drawn in code (soft painted, Ghibli-inspired busts, SVG), no third-party art.
// portraitURL(look) → data: URL; LOOKS maps "<case>/<person>" → look. One style system: same face construction,
// line weight and lighting for everyone; age, hair, skin, clothes and accessories make the people.

const SKIN = {
  porcelain: '#f8dccb', light: '#f3cfb6', warm: '#ecbe9c', tan: '#d9a37a', olive: '#c8956b', brown: '#a26c49', deep: '#7b4c33',
};
const HAIR = {
  black: '#23232b', darkbrown: '#3e2a20', brown: '#6b4630', chestnut: '#8a4b2a', auburn: '#9c3f24', red: '#b8452c',
  blonde: '#d9b56a', ash: '#b9a27c', grey: '#a9a9ae', saltpepper: '#6f6e73', white: '#e4e2df', silver: '#c9cbd2',
};
const EYES = { brown: '#6a4026', dark: '#3a2a22', hazel: '#8a6a2e', green: '#4f7d4a', blue: '#4a78b0', grey: '#6f7e8c', amber: '#a8702a' };

/* ---------- colour helpers ---------- */
function mix(hex, to, t) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const c = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1);
}
const shade = (hex, t = 0.18) => mix(hex, '#2a1a14', t);
const tint = (hex, t = 0.25) => mix(hex, '#ffffff', t);
const LINE = '#43302a';

/* ---------- face geometry ---------- */
// Face centred at x=50; skull top ~y20, eyes ~y46, chin ~y66.
function facePath(f) {
  const w = f.male ? 15.4 : 14.8, jw = f.male ? (f.age >= 45 ? 12.4 : 11.4) : 10.2, cy = f.male ? 66 : 64.8;
  return `M${50 - w} 40 C${50 - w} 24 ${50 + w} 24 ${50 + w} 40 C${50 + w} 50 ${50 + jw + 1.2} 58 ${50 + jw * 0.5} ${cy - 2.2} Q50 ${cy + 1} ${50 - jw * 0.5} ${cy - 2.2} C${50 - jw - 1.2} 58 ${50 - w} 50 ${50 - w} 40Z`;
}

function eyes(f) {
  const out = [];
  const old = f.age >= 55, mid = f.age >= 40;
  const ry = f.male ? (old ? 2.1 : 2.6) : (old ? 2.4 : 3.1);
  const rx = f.male ? 2.9 : 3.1;
  const y = 46.3;
  for (const s of [-1, 1]) {
    const x = 50 + s * 6.6;
    const iris = mix(EYES[f.eyes] || EYES.brown, '#1e1410', 0.38);
    out.push(`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff"/>`);
    out.push(`<clipPath id="e${s > 0 ? 'r' : 'l'}"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/></clipPath>`);
    out.push(`<g clip-path="url(#e${s > 0 ? 'r' : 'l'})"><circle cx="${x + s * 0.15}" cy="${y + 0.25}" r="${ry * 1.02}" fill="${iris}"/><circle cx="${x + s * 0.2}" cy="${y + 0.5}" r="${ry * 0.5}" fill="${shade(iris, 0.6)}"/>`
      + `<rect x="${x - rx}" y="${y - ry}" width="${rx * 2}" height="${ry * 0.55}" fill="${shade(iris, 0.5)}" opacity=".35"/></g>`);
    out.push(`<circle cx="${x + s * 0.2 + 0.9}" cy="${y - 0.7}" r="${f.male ? 0.55 : 0.68}" fill="#fff" opacity=".95"/>`);
    // upper lash line (heavier outer corner for women)
    const lw = f.male ? 0.95 : 1.15;
    out.push(`<path d="M${x - s * (rx + 0.3)} ${y + 0.3} Q${x} ${y - ry - 1.3} ${x + s * (rx + 0.6)} ${y - 0.2}" fill="none" stroke="${LINE}" stroke-width="${lw}" stroke-linecap="round"/>`);
    if (old || mid) out.push(`<path d="M${x - s * (rx - 0.8)} ${y + ry + 0.9} Q${x} ${y + ry + 1.7} ${x + s * (rx - 0.2)} ${y + ry + 0.6}" fill="none" stroke="${shade(f.skinHex, 0.35)}" stroke-width=".5" stroke-linecap="round" opacity=".8"/>`);
    if (old) out.push(`<path d="M${x + s * (rx + 1.2)} ${y - 0.4} l${s * 1.6} -0.9 M${x + s * (rx + 1.2)} ${y + 0.6} l${s * 1.7} 0.4" stroke="${shade(f.skinHex, 0.35)}" stroke-width=".45" stroke-linecap="round"/>`);
  }
  return out.join('');
}

function brows(f) {
  const col = f.browHex;
  const k = { neutral: 0, frown: 1.3, worried: -1.1, smug: 0.4, kind: -0.5, smile: -0.3 }[f.mood] ?? 0;
  const t = f.male ? 1.35 : 0.9;
  const y = f.male ? 40.6 : 40.2;
  return [-1, 1].map((s) => {
    const xi = 50 + s * 3.4, xo = 50 + s * 10.2;
    const smugLift = f.mood === 'smug' && s > 0 ? -1 : 0;
    return `<path d="M${xi} ${y + k + smugLift} Q${(xi + xo) / 2} ${y - 1.6 + smugLift} ${xo} ${y + 0.4 - k * 0.3 + smugLift}" fill="none" stroke="${col}" stroke-width="${t}" stroke-linecap="round"/>`;
  }).join('');
}

function mouth(f) {
  const c = f.male ? shade(f.skinHex, 0.58) : '#a4564a';
  const m = {
    neutral: 'M47.3 58.6 Q50 59.3 52.7 58.6',
    smile: 'M46.6 58 Q50 61.4 53.4 58',
    kind: 'M47 58.2 Q50 60.4 53 58.2',
    frown: 'M47.2 59.6 Q50 58.2 52.8 59.6',
    worried: 'M47.4 59.4 Q50 58.4 52.6 59.2',
    smug: 'M47 58.9 Q50.5 59.6 53.4 57.6',
  }[f.mood] || 'M47.3 58.6 Q50 59.3 52.7 58.6';
  const open = f.mood === 'smile' && f.grin ? `<path d="M47.2 58.3 Q50 61 52.8 58.3Z" fill="#fff" stroke="${c}" stroke-width=".5"/>` : '';
  return `<path d="${m}" fill="none" stroke="${c}" stroke-width="${f.male ? 0.9 : 1}" stroke-linecap="round"/>${open}`;
}

function nose(f) {
  return `<path d="M50.4 50.2 Q49 53.4 49.4 53.8 Q50.2 54.2 51.2 53.8" fill="none" stroke="${shade(f.skinHex, 0.32)}" stroke-width=".7" stroke-linecap="round"/>`;
}

function wrinkles(f) {
  if (f.age < 48) return '';
  const c = shade(f.skinHex, 0.28);
  let s = `<path d="M45 53.4 Q44 55.8 45 57.8 M55 53.4 Q56 55.8 55 57.8" fill="none" stroke="${c}" stroke-width=".42" stroke-linecap="round" opacity="${f.age >= 58 ? 0.6 : 0.4}"/>`;
  if (f.age >= 55) s += `<path d="M44 35.6 Q50 34.6 56 35.6 M45.4 37.4 Q50 36.7 54.6 37.4" fill="none" stroke="${c}" stroke-width=".38" stroke-linecap="round" opacity=".45"/>`;
  return s;
}

function cheeks(f) {
  if (f.male && f.mood !== 'smile' && f.age > 30) return '';
  return `<g filter="url(#blur1)" fill="#f2836e" opacity="${f.male ? 0.22 : 0.38}"><ellipse cx="41.8" cy="53.6" rx="3.2" ry="1.7"/><ellipse cx="58.2" cy="53.6" rx="3.2" ry="1.7"/></g>`;
}

function facialHair(f) {
  const c = f.beardHex || f.hairHex;
  switch (f.beard) {
    case 'stubble': return `<path d="M36.5 50 C37.5 58 43 64.8 50 65.8 C57 64.8 62.5 58 63.5 50 C61 56 56.5 60.5 50 60.8 C43.5 60.5 39 56 36.5 50Z" fill="${c}" opacity=".22"/><path d="M46 56.4 Q50 55.4 54 56.4" stroke="${c}" stroke-width="1" opacity=".3" fill="none"/>`;
    case 'mustache': return `<path d="M45.4 57.4 Q47.6 55.2 50 56.4 Q52.4 55.2 54.6 57.4 Q52.4 57 50 57.6 Q47.6 57 45.4 57.4Z" fill="${c}"/>`;
    case 'goatee': return `<path d="M46 57.2 Q50 55.6 54 57.2 Q52 57.2 50 57.8 Q48 57.2 46 57.2Z" fill="${c}"/><path d="M47.6 61.6 Q50 60.6 52.4 61.6 L51.6 65.4 Q50 66.4 48.4 65.4Z" fill="${c}"/>`;
    case 'beard': return `<path d="M35.6 47 C35.6 58 42 66.8 50 67.8 C58 66.8 64.4 58 64.4 47 C63 54 59 57.6 55 57.4 Q52.4 56.2 50 56.8 Q47.6 56.2 45 57.4 C41 57.6 37 54 35.6 47Z" fill="${c}"/><path d="M47 59 Q50 60.6 53 59" stroke="${shade(f.skinHex, 0.45)}" stroke-width=".9" fill="none" stroke-linecap="round"/>`;
    case 'shortbeard': return `<path d="M36.4 49 C37 58.5 43 65.6 50 66.4 C57 65.6 63 58.5 63.6 49 C62 55 58.4 58.4 54.8 58 Q52.4 56.6 50 57.2 Q47.6 56.6 45.2 58 C41.6 58.4 38 55 36.4 49Z" fill="${c}" opacity=".92"/><path d="M47.2 59.2 Q50 60.4 52.8 59.2" stroke="${shade(f.skinHex, 0.45)}" stroke-width=".85" fill="none" stroke-linecap="round"/>`;
    default: return '';
  }
}

/* ---------- hair (back layer behind head, front layer over forehead) ---------- */
function hair(f) {
  const base = f.hairHex, c = 'url(#hg)', hi = tint(base, 0.32), dk = shade(base, 0.25);
  const sheen = (d) => `<path d="${d}" fill="none" stroke="${hi}" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>`;
  let back = '', front = '';
  switch (f.hair) {
    case 'short':
      front = `<path d="M34.4 44 C31.6 26 40 16.4 51 16.6 C62.4 16.8 69 25 65.8 44 C64.8 37 63.4 32.4 60.6 29.8 C56 32.6 45 33 39.4 30.2 C37 33 35.4 38 34.4 44Z" fill="${c}"/>` + sheen('M43 21.4 Q50 19.2 57 21.6');
      break;
    case 'sidepart':
      front = `<path d="M34.2 45 C31 26 40 15.6 51.4 16 C63 16.4 69.6 25 65.8 45 C65 38 64 33.6 62 30.6 C57.6 31.6 52 30.4 47.6 27.6 C45.6 31.6 41 33.8 37.4 33.8 C35.8 37 34.8 40.6 34.2 45Z" fill="${c}"/>` + sheen('M46 20.4 Q53 18.8 59 21.6');
      break;
    case 'messy':
      front = `<path d="M33.6 45 C30.4 28 36 18 45 15.6 L47.6 13.4 L50 15.4 L54 13 L55.6 15.8 C64.6 17 70 26 66.4 45 C65.4 39 64.6 35 62.4 31.4 L60 34.6 L58.6 30.4 L54.6 33.4 L53.6 29.4 L49 32.6 L48.4 28.8 L43.6 32.6 L43.4 29.2 L39 33 L38.6 30.6 C36 34.6 34.6 39 33.6 45Z" fill="${c}"/>` + sheen('M42 19.6 Q48 17.2 54 18.4');
      break;
    case 'spiky':
      front = `<path d="M34 44 C31 30 34 20 41 16 L39.6 10.8 L45.4 14 L47.4 8.6 L51.2 13.4 L55.6 8.8 L56.8 14.4 L62.6 11.8 L61.6 17 C67.6 21 69.4 31 66 44 C65 37 63.6 33 61.6 30.4 L58.6 33 L57.4 29.4 L52.6 32.2 L51.6 28.6 L46.6 32 L45.6 28.8 L41 32.6 L40.6 29.6 C37 33.6 35 38.6 34 44Z" fill="${c}"/>` + sheen('M44 17 Q50 15 56 17');
      break;
    case 'undercut':
      back = `<path d="M34.6 44 C33.6 34 35 28 38 24 L62 24 C65 28 66.4 34 65.4 44 Z" fill="${dk}" opacity=".55"/>`;
      front = `<path d="M36.4 33.6 C34.6 22 41 14.4 51 14.2 C61 14 67 20 64.6 31 C61 28.4 56.6 27.6 52.4 29.6 C48 26.4 42 28.4 36.4 33.6Z" fill="${c}"/>` + sheen('M44 18 Q51 15.8 58 18.6');
      break;
    case 'slick':
      front = `<path d="M34.6 42 C32.6 27 40.4 16.8 51 16.8 C61.6 16.8 68 26 65.6 42 C64.6 35.6 63 31 60.4 28.4 C55 27 46 27 39.6 28.4 C37 31 35.4 36 34.6 42Z" fill="${c}"/><path d="M41 23.6 Q50 19.6 59 23.6 M43 26.2 Q50 23 57.6 26.2" fill="none" stroke="${dk}" stroke-width=".7" opacity=".7"/>` + sheen('M44 20.6 Q50 18.8 56 20.6');
      break;
    case 'receding':
      front = `<path d="M34.4 45 C33 36 33.6 30 36 26.6 C37.4 29 38.4 32.6 38.6 37 C37.6 39.6 36 42 34.4 45Z M65.6 45 C67 36 66.4 30 64 26.6 C62.6 29 61.6 32.6 61.4 37 C62.4 39.6 64 42 65.6 45Z" fill="${c}"/><path d="M38.6 25.6 C42 20.6 46 19.6 50 19.6 C54 19.6 58 20.6 61.4 25.6 C57 23.8 54 23.4 50 23.4 C46 23.4 43 23.8 38.6 25.6Z" fill="${c}" opacity=".85"/>`;
      break;
    case 'curlyshort':
      front = `<g fill="${c}"><circle cx="38" cy="32" r="5.4"/><circle cx="43.4" cy="24.6" r="6"/><circle cx="50.6" cy="21.8" r="6.4"/><circle cx="57.8" cy="24.4" r="6"/><circle cx="62.6" cy="31.6" r="5.4"/><circle cx="35.4" cy="38.6" r="3.8"/><circle cx="64.8" cy="38.4" r="3.8"/><circle cx="46" cy="29.6" r="4"/><circle cx="54.6" cy="29.4" r="4"/></g>`;
      break;
    case 'long':
      back = `<path d="M33 40 C30 22 40 14.4 50 14.4 C60 14.4 70 22 67 40 C68.6 58 70.6 74 72 84 L28 84 C29.4 74 31.4 58 33 40Z" fill="${dk}"/>`;
      front = `<path d="M34.2 52 C30.6 30 38 16 50.4 16 C62.6 16 69.6 30 65.8 52 C65 43 63.8 36 61.6 31.8 C58.4 34.6 54 35.6 50.6 33.2 C47 35.8 41.6 35.6 38.6 32.6 C36.4 37 35 43 34.2 52Z" fill="${c}"/>` + sheen('M42.6 20.6 Q50 18 57.4 20.6');
      break;
    case 'longwavy':
      back = `<path d="M33 40 C30 22 40 14.4 50 14.4 C60 14.4 70 22 67 40 C70 50 66.6 56 70.4 64 C73.6 71 70 78 72.6 84 L27.4 84 C30 78 26.4 71 29.6 64 C33.4 56 30 50 33 40Z" fill="${dk}"/>`;
      front = `<path d="M34 50 C30.6 30 38 16 50.4 16 C62.6 16 69.6 30 66 50 C65.4 42 63.2 35.6 60 31.4 C55 34.4 47 34.8 42.6 31.8 C40.6 34 38.8 36.4 37.6 39.2 C36 42 34.8 45.6 34 50Z" fill="${c}"/>` + sheen('M43 20.6 Q50 18 57 20.6');
      break;
    case 'bob':
      back = `<path d="M32.4 42 C30 22 40 14.6 50 14.6 C60 14.6 70 22 67.6 42 L68.4 61.4 C62 63.4 58.6 62 57.6 60 L42.4 60 C41.4 62 38 63.4 31.6 61.4Z" fill="${dk}"/>`;
      front = `<path d="M33.8 58 C30.6 32 38 16.4 50.4 16.4 C62.8 16.4 69.6 32 66.2 58 C65.2 46 64 38.6 62 34 C56.6 35.4 51 34.2 46.6 30.8 C44 33.6 40 35.4 38 36.4 C36 42 35 49 33.8 58Z" fill="${c}"/>` + sheen('M43.6 20.4 Q50.4 18.2 57.6 21');
      break;
    case 'pixie':
      front = `<path d="M34 46 C30.6 28 39 16 50.6 16 C62.4 16 69.4 27 66 44 C65.4 38 64 34 62 31.4 C58 33 52 33.6 47.6 31.4 C44.6 35.6 40 37.4 36.6 37.6 C35.4 40 34.6 42.6 34 46Z" fill="${c}"/>` + sheen('M44 20 Q51 18 58 20.6');
      break;
    case 'ponytail':
      back = `<path d="M60.6 22 C70.6 22 75 30 73.4 42 C72.2 52 74.2 60 76.4 68 C70 66 66.6 58 66.6 48 C66.6 38 65.4 30 60.6 22Z" fill="${dk}"/>`;
      front = `<path d="M34.4 44 C31.4 27 39.6 16.4 50.6 16.4 C61.8 16.4 69 26 66 43 C65 37 63.6 33 61.4 30.4 C57 31.4 50 30.4 45.6 28.2 C42.4 31.6 39 33 36.8 33.8 C35.6 37 34.8 40.4 34.4 44Z" fill="${c}"/><circle cx="63.6" cy="22.6" r="2" fill="${f.tieHex || '#c0392b'}"/>` + sheen('M43.4 20.2 Q50.4 18 57.6 20.6');
      break;
    case 'bun':
      back = `<circle cx="50" cy="15.2" r="7" fill="${dk}"/><path d="M45 14.6 Q50 11.2 55 14.6" stroke="${hi}" stroke-width="1" fill="none" opacity=".5"/>`;
      front = `<path d="M34.4 44 C31.6 27 40 17.6 50.6 17.6 C61.4 17.6 68.6 26.6 65.8 44 C65 37.4 63.6 32.6 61 29.6 C56 27.8 52 28.4 49.6 30.6 C46.6 28 42 28 38.8 30.2 C36.6 34 35.2 38.6 34.4 44Z" fill="${c}"/><path d="M40 24.8 Q45.4 21 50 22.4 M60 24.8 Q54.6 21 50 22.4" fill="none" stroke="${dk}" stroke-width=".7" opacity=".6"/>`;
      break;
    case 'updo':
      back = `<ellipse cx="50" cy="16.4" rx="9.6" ry="6.4" fill="${dk}"/><path d="M44 15.4 Q50 12.4 56 15.4" stroke="${hi}" stroke-width=".9" fill="none" opacity=".5"/><path d="M34.4 42 C33.4 50 34 55 35.8 58.6 C35 52 35.4 46.4 36 42Z" fill="${c}"/>`;
      front = `<path d="M34.4 44 C31.6 27 40 16.6 50.6 16.6 C61.4 16.6 68.6 26.6 65.8 44 C65 37.4 63.8 33 61.4 30 C56 30.6 49 29.2 44.4 26 C42 29.2 39.4 31.4 37.4 32.6 C36 36 35 40 34.4 44Z" fill="${c}"/>` + sheen('M45 20 Q52 18 58.6 21');
      break;
    case 'beanie':
      front = `<path d="M35.4 40 C34.6 34 35.6 30 37 29 L63 29 C64.4 30 65.4 34 64.6 40 C62 35 58 34 50 34 C42 34 38 35 35.4 40Z" fill="${c}"/>`;
      break;
    default: break;
  }
  if (['short', 'sidepart', 'long', 'longwavy', 'bob', 'pixie', 'ponytail', 'updo', 'bun', 'messy'].includes(f.hair)) {
    const st = shade(base, 0.32);
    front += `<path d="M44.6 21.6 Q42.4 25.6 41.2 30.4 M50.6 20.4 Q49.6 25 47.6 29.6 M56 21.4 Q57.4 25.4 58.2 29.8 M38.6 27.6 Q37.4 31 36.8 34.6 M61.6 27.2 Q62.8 31 63.2 34.6" fill="none" stroke="${st}" stroke-width=".5" stroke-linecap="round" opacity=".55"/>`;
  }
  return { back, front };
}

/* ---------- headwear ---------- */
function headwear(f) {
  const c = f.hatHex || '#444';
  switch (f.hat) {
    case 'beanie':
      return `<path d="M33.6 33.4 C32.6 17 41 10.4 50 10.4 C59 10.4 67.4 17 66.4 33.4Z" fill="${c}"/><rect x="32.4" y="29.4" width="35.2" height="6.4" rx="3" fill="${shade(c, 0.2)}"/><path d="M38 30.4v4.4M42 30.4v4.4M46 30.4v4.4M50 30.4v4.4M54 30.4v4.4M58 30.4v4.4M62 30.4v4.4" stroke="${shade(c, 0.38)}" stroke-width=".6"/><circle cx="50" cy="9.4" r="3.4" fill="${tint(c, 0.4)}"/>`;
    case 'beret':
      return `<path d="M31.4 28.6 C30 19.4 41 14 52 14.4 C63 14.8 71.6 20.4 68 27.6 C63 30.8 54 31.6 46 31 C39.6 30.6 34.4 30.2 31.4 28.6Z" fill="${c}"/><path d="M33 28.6 Q50 33.4 66.8 27.6" fill="none" stroke="${shade(c, 0.3)}" stroke-width="1.4"/><path d="M51 14.4 l.6 -2.6" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`;
    case 'flatcap':
      return `<path d="M33.4 31 C32.4 20 41 15 51 15 C61 15 68 20 67 30 Z" fill="${c}"/><path d="M32.6 30 C44 27.6 58 27.4 72 32.4 C66 35.4 54 35 46 34.2 C40 33.8 35 33 32.6 30Z" fill="${shade(c, 0.22)}"/><path d="M40 20 Q50 16.4 60 20" stroke="${tint(c, 0.25)}" stroke-width=".7" fill="none"/>`;
    case 'headscarf':
      return `<path d="M31.6 44 C28.6 23 38.6 12.6 50 12.6 C61.4 12.6 71.4 23 68.4 44 C69 58 64.6 68 58 72 L42 72 C35.4 68 31 58 31.6 44Z M35.8 42 C34.6 52 38.6 63 50 67 C61.4 63 65.4 52 64.2 42 C63.4 32 58 24.4 50 24.4 C42 24.4 36.6 32 35.8 42Z" fill="${c}" fill-rule="evenodd"/><path d="M40 16.6 Q50 13.6 60 16.6" stroke="${tint(c, 0.3)}" stroke-width="1" fill="none" opacity=".7"/>`;
    case 'headband':
      return `<path d="M34 30.6 C40 27.4 60 27.4 66 30.6 L65.6 33.6 C59.6 30.8 40.4 30.8 34.4 33.6Z" fill="${c}"/>`;
    default: return '';
  }
}

/* ---------- clothes & accessories ---------- */
function clothes(f) {
  const c = f.topHex, d = shade(c, 0.22), skin = f.skinHex;
  const shoulders = (col) => `<path d="M1 104 C3 87 20 77.6 40 75.8 L60 75.8 C80 77.6 97 87 99 104Z" fill="${col}"/>`;
  const neckV = (depth = 86, col = skin) => `<path d="M43.4 75.6 L50 ${depth} L56.6 75.6Z" fill="${col}"/>`;
  const btn = (x, y) => `<circle cx="${x}" cy="${y}" r=".9" fill="${f.btnHex || shade(c, 0.4)}"/>`;
  let s = '';
  switch (f.top) {
    case 'tshirt':
      s = shoulders(c) + `<path d="M42.6 76 Q50 81.4 57.4 76" fill="${skin}" stroke="${d}" stroke-width="1.2"/>`; break;
    case 'hoodie':
      s = shoulders(c) + `<path d="M35 77.4 C38 84 44 85 50 85 C56 85 62 84 65 77.4 C60 80 55 81 50 81 C45 81 40 80 35 77.4Z" fill="${d}"/><path d="M46 84 l-.8 9 M54 84 l.8 9" stroke="${tint(c, 0.5)}" stroke-width="1" stroke-linecap="round"/>`; break;
    case 'sweater':
      s = shoulders(c) + `<path d="M41.6 75.6 Q50 82.6 58.4 75.6 L58.4 78 Q50 85.4 41.6 78Z" fill="${d}"/>`; break;
    case 'turtleneck':
      s = shoulders(c) + `<path d="M42.4 68 L57.6 68 L58.4 79 Q50 82 41.6 79Z" fill="${d}"/><path d="M42.6 71.6 Q50 73.6 57.4 71.6 M42.4 75 Q50 77 57.6 75" stroke="${shade(c, 0.35)}" stroke-width=".6" fill="none"/>`; break;
    case 'vneck':
      s = shoulders(c) + neckV(87); break;
    case 'blouse':
      s = shoulders(c) + neckV(84) + `<path d="M43.4 75.6 L39.6 80.6 L47.4 83.6Z M56.6 75.6 L60.4 80.6 L52.6 83.6Z" fill="${tint(c, 0.4)}"/>`; break;
    case 'shirt': // open-collar shirt
      s = shoulders(c) + neckV(84) + `<path d="M43.4 75.4 L40.4 81.4 L46.6 82.4Z M56.6 75.4 L59.6 81.4 L53.4 82.4Z" fill="${tint(c, 0.3)}" stroke="${d}" stroke-width=".5"/>` + btn(50, 90) + btn(50, 96); break;
    case 'shirt-tie':
      s = shoulders(c) + `<path d="M43.4 75.4 L50 81 L56.6 75.4Z" fill="${tint(c, 0.3)}"/><path d="M43.4 75.4 L40.4 81.4 L50 81 Z M56.6 75.4 L59.6 81.4 L50 81Z" fill="${tint(c, 0.3)}" stroke="${d}" stroke-width=".5"/><path d="M48.6 81 L51.4 81 L52.4 97 L50 100 L47.6 97Z" fill="${f.tieHex || '#7a2230'}"/><path d="M48.4 80.6 L51.6 80.6 L51 83.4 L49 83.4Z" fill="${shade(f.tieHex || '#7a2230', 0.2)}"/>`; break;
    case 'suit': { // jacket + shirt (+ tie)
      const sh = f.shirtHex || '#f4f4f6';
      s = shoulders(c)
        + `<path d="M43 75.6 L50 100 L57 75.6Z" fill="${sh}"/>`
        + (f.tieHex ? `<path d="M48.8 79.6 L51.2 79.6 L52.2 96 L50 99.6 L47.8 96Z" fill="${f.tieHex}"/><path d="M48.5 77.4 L51.5 77.4 L51.1 80 L48.9 80Z" fill="${shade(f.tieHex, 0.2)}"/>` : `<path d="M45.6 76 L50 82 L54.4 76" fill="none" stroke="${shade(sh, 0.2)}" stroke-width=".6"/>`)
        + `<path d="M40.6 76 L46.6 76 L50 92 L44 100 L36 100 L41.4 86 L37 82.6Z" fill="${d}"/><path d="M59.4 76 L53.4 76 L50 92 L56 100 L64 100 L58.6 86 L63 82.6Z" fill="${d}"/>`;
      if (f.pocket) s += `<path d="M62.6 90 l6 -.6 l.2 2.2 l-6 .6z" fill="${f.pocket}"/>`;
      break;
    }
    case 'blazer': { // women's blazer over top
      const sh = f.shirtHex || '#2b2b33';
      s = shoulders(c) + `<path d="M42.6 75.6 L50 92 L57.4 75.6Z" fill="${sh}"/><path d="M41 76 L46 76 L50 92 L45 100 L37 100 L41.6 87 L37.6 82.6Z" fill="${d}"/><path d="M59 76 L54 76 L50 92 L55 100 L63 100 L58.4 87 L62.4 82.6Z" fill="${d}"/>`;
      break;
    }
    case 'coat': // winter coat with big collar
      s = shoulders(c) + `<path d="M38 74 C40 70 45 70 50 76 C55 70 60 70 62 74 L64 84 L57 82 L50 90 L43 82 L36 84Z" fill="${d}"/>` + btn(50, 94); break;
    case 'uniform': // porter / guard: buttoned jacket, standing collar or epaulettes
      s = shoulders(c) + `<path d="M42.6 70.6 L57.4 70.6 L58 77.4 Q50 80 42 77.4Z" fill="${d}"/><path d="M50 79.6 L50 100" stroke="${d}" stroke-width=".8"/>`
        + btn(50, 84) + btn(50, 90) + btn(50, 96)
        + `<path d="M17 84.4 L30 79 L31 82.4 L18.6 87.6Z M83 84.4 L70 79 L69 82.4 L81.4 87.6Z" fill="${f.btnHex || '#d6b25a'}" opacity=".9"/>`;
      if (f.badge) s += `<path d="M60.4 86 l7 0 l0 4.6 q-3.5 2.4 -7 0z" fill="${f.badge}"/><path d="M62.4 87.6 l3 0" stroke="${shade(c, 0.5)}" stroke-width=".6"/>`;
      break;
    case 'polo':
      s = shoulders(c) + `<path d="M42.4 75.6 L50 82 L57.6 75.6 L60 80.4 L51.4 84.6 L48.6 84.6 L40 80.4Z" fill="${tint(c, 0.15)}" stroke="${d}" stroke-width=".5"/><path d="M50 84.6 L50 90" stroke="${d}" stroke-width=".7"/>` + btn(50, 87.4);
      if (f.emblem) s += `<path d="M62.4 86.6 h4 v1.4 h1.4 v-1.4 h0 M64.4 85 v4.4 M62.2 87.2 h4.4" stroke="${f.emblem}" stroke-width="1.4" stroke-linecap="round"/>`;
      break;
    case 'tracksuit':
      s = shoulders(c) + `<path d="M41.6 72 L58.4 72 L58.6 79 L50 81 L41.4 79Z" fill="${d}"/><path d="M50 79 L50 100" stroke="${tint(c, 0.6)}" stroke-width="1.1"/><path d="M48.8 80.6 h2.4 v3 h-2.4z" fill="#d9d9de"/>`
        + `<path d="M13 92 C17 84 24 80 32 78 M87 92 C83 84 76 80 68 78" stroke="${f.stripeHex || '#fff'}" stroke-width="1.6" fill="none"/>`; break;
    case 'jersey':
      s = shoulders(c) + `<path d="M42.6 75.6 L50 82.4 L57.4 75.6" fill="${skin}" stroke="${f.stripeHex || '#fff'}" stroke-width="1.6"/><path d="M10.6 96 C13 88 20 82 28 79.6 L30 83 C24 85 18 90 15.4 97Z M89.4 96 C87 88 80 82 72 79.6 L70 83 C76 85 82 90 84.6 97Z" fill="${f.stripeHex || '#fff'}" opacity=".9"/>`
        + (f.number ? `<text x="62.6" y="94" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="8" fill="${f.stripeHex || '#fff'}">${f.number}</text>` : ''); break;
    case 'vest-bowtie': // waiter
      s = shoulders(f.shirtHex || '#f6f6f8') + `<path d="M42.6 75.4 L50 80 L57.4 75.4 L59 79 L50 82 L41 79Z" fill="#fff" stroke="#d6d6dc" stroke-width=".5"/>`
        + `<path d="M24 100 C24.6 90 30 82 38.6 79.4 L50 92 L61.4 79.4 C70 82 75.4 90 76 100Z" fill="${c}"/><path d="M50 92 L50 100" stroke="${d}" stroke-width=".7"/>`
        + `<path d="M44.6 79.4 L50 81.6 L55.4 79.4 L55.4 84.2 L50 82 L44.6 84.2Z" fill="${f.tieHex || '#1d1d22'}"/><circle cx="50" cy="81.8" r="1.1" fill="${shade(f.tieHex || '#1d1d22', 0.3)}"/>`
        + btn(50, 95.6); break;
    case 'dress-collar': // housekeeper: dark dress with white round collar
      s = shoulders(c) + `<path d="M40 76 Q44 82.4 50 79.4 Q56 82.4 60 76 Q56 75 50 77.2 Q44 75 40 76Z" fill="#fbfbf8" stroke="#d8d4cc" stroke-width=".5"/>` + btn(50, 86) + btn(50, 92); break;
    case 'workjacket':
      s = shoulders(c) + `<path d="M42 74.6 L50 80 L58 74.6 L61 80 L50 84 L39 80Z" fill="${d}"/><path d="M50 84 L50 100" stroke="${d}" stroke-width="1"/><path d="M57 90 h9 v6 h-9z" fill="${d}" opacity=".8"/>` + btn(52.4, 88) + btn(52.4, 95); break;
    default:
      s = shoulders(c);
  }
  // overlays
  if (f.apron) s += `<path d="M36 100 L38.6 84 C43 86 57 86 61.4 84 L64 100Z" fill="${f.apron}"/><path d="M38.6 84 L35.4 77 M61.4 84 L64.6 77" stroke="${f.apron}" stroke-width="1.8" stroke-linecap="round"/>`;
  if (f.scarf) s += `<path d="M38.4 70.6 C42 74.6 58 74.6 61.6 70.6 L62.6 76.6 C58 80.4 42 80.4 37.4 76.6Z" fill="${f.scarf}"/><path d="M53 77 L55.6 92 L60.6 91 L58 77.6Z" fill="${shade(f.scarf, 0.12)}"/><path d="M54.6 88.6 l5.4 -1" stroke="${tint(f.scarf, 0.45)}" stroke-width=".8"/><path d="M40 73.4 Q50 77 60 73.4" stroke="${tint(f.scarf, 0.45)}" stroke-width=".8" fill="none"/>`;
  if (f.pearls) s += `<path d="M42 76 Q50 84 58 76" fill="none" stroke="#f4efe6" stroke-width="1.7" stroke-dasharray=".1 2.1" stroke-linecap="round"/>`;
  if (f.necklace) s += `<path d="M43.6 76.4 Q50 83 56.4 76.4" fill="none" stroke="${f.necklace}" stroke-width=".55"/><circle cx="50" cy="81.4" r="1.1" fill="${f.necklace}"/>`;
  if (f.whistle) s += `<path d="M44 76 L49.6 88 M56 76 L50.4 88" stroke="${f.whistle}" stroke-width=".8"/><rect x="47.2" y="87.4" width="5.6" height="3.2" rx="1.4" fill="#c9ccd4" stroke="#7d8290" stroke-width=".4"/>`;
  if (f.lanyard) s += `<path d="M43.6 76 L48 92 M56.4 76 L52 92" stroke="${f.lanyard}" stroke-width="1.3"/><rect x="45.4" y="91" width="9.2" height="6.4" rx="1" fill="#fff" stroke="#9aa0ac" stroke-width=".4"/><path d="M47 93.4 h6 M47 95.2 h4" stroke="#7d8290" stroke-width=".6"/>`;
  if (f.accordion) s += `<path d="M18 100 L20 88 L36 88 L38 100Z" fill="#9b2b2b"/><path d="M22 88 l-.6 12 M26 88 l-.4 12 M30 88 l-.2 12 M34 88 l.2 12" stroke="#f0e2c0" stroke-width=".8"/><path d="M20 88 L36 88" stroke="#2a2a2a" stroke-width="1"/>`;
  if (f.camera) s += `<path d="M44 76 L42 90 M56 76 L58 90" stroke="#2b2b2b" stroke-width="1"/><rect x="38" y="88" width="24" height="12" rx="2" fill="#2b2b33"/><circle cx="50" cy="94" r="4.2" fill="#4c5260" stroke="#9aa0ac" stroke-width=".7"/><circle cx="50" cy="94" r="2" fill="#20232b"/>`;
  return s;
}

function glasses(f) {
  if (!f.glasses) return '';
  const c = f.glassesHex || '#2a2a30';
  const y = 46.2;
  const lens = f.glasses === 'round'
    ? (x) => `<circle cx="${x}" cy="${y}" r="4.4" fill="#fff" fill-opacity=".14" stroke="${c}" stroke-width=".9"/>`
    : f.glasses === 'half'
      ? (x) => `<path d="M${x - 4.6} ${y} L${x + 4.6} ${y} L${x + 4} ${y + 3.2} Q${x} ${y + 4.4} ${x - 4} ${y + 3.2}Z" fill="#fff" fill-opacity=".14" stroke="${c}" stroke-width=".9"/>`
      : (x) => `<rect x="${x - 4.8}" y="${y - 3.4}" width="9.6" height="6.8" rx="1.8" fill="#fff" fill-opacity=".14" stroke="${c}" stroke-width=".9"/>`;
  return lens(43.4) + lens(56.6) + `<path d="M47.8 ${y - 0.6} Q50 ${y - 1.8} 52.2 ${y - 0.6} M38.6 ${y - 1} L35.4 ${y - 2} M61.4 ${y - 1} L64.6 ${y - 2}" stroke="${c}" stroke-width=".9" fill="none"/>`;
}

function earrings(f) {
  if (!f.earrings) return '';
  return `<circle cx="35.4" cy="51.4" r="1.2" fill="${f.earrings}"/><circle cx="64.6" cy="51.4" r="1.2" fill="${f.earrings}"/>`;
}

/* ---------- assemble ---------- */
export function portraitSVG(look) {
  const f = {
    age: 35, male: false, skin: 'light', hair: 'short', hairColor: 'brown', eyes: 'brown', mood: 'neutral', top: 'tshirt', topColor: '#5b6b8c', bg: '#dfe6f0',
    ...look,
  };
  f.skinHex = SKIN[f.skin] || f.skin;
  f.hairHex = HAIR[f.hairColor] || f.hairColor;
  f.browHex = shade(f.browColor ? (HAIR[f.browColor] || f.browColor) : f.hairHex, 0.2);
  f.beardHex = f.beardColor ? (HAIR[f.beardColor] || f.beardColor) : null;
  f.topHex = mix(f.topColor, '#b8a58a', 0.14);
  const skinShade = shade(f.skinHex, 0.14);
  const { back, front } = hair(f);
  const hidden = f.hat === 'headscarf';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">`
    + `<defs>`
    + `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(f.bg, '#7fa8c9', 0.35)}"/><stop offset=".62" stop-color="${tint(f.bg, 0.3)}"/><stop offset="1" stop-color="${mix(f.bg, '#f1e3c6', 0.5)}"/></linearGradient>`
    + `<linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tint(f.hairHex, 0.22)}"/><stop offset=".55" stop-color="${f.hairHex}"/><stop offset="1" stop-color="${shade(f.hairHex, 0.18)}"/></linearGradient>`
    + `<radialGradient id="sk" cx="44%" cy="36%" r="62%"><stop offset="0" stop-color="${tint(f.skinHex, 0.16)}"/><stop offset=".7" stop-color="${f.skinHex}"/><stop offset="1" stop-color="${shade(f.skinHex, 0.07)}"/></radialGradient>`
    + `<radialGradient id="cl" cx="50%" cy="20%" r="75%"><stop offset=".35" stop-color="#2a1a14" stop-opacity="0"/><stop offset="1" stop-color="#2a1a14" stop-opacity=".3"/></radialGradient>`
    + `<filter id="blur1" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".9"/></filter>`
    + `<filter id="blur3" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="3"/></filter>`
    + `<filter id="hs" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation=".9" result="b"/><feOffset in="b" dy="1.5" result="o"/><feFlood flood-color="${shade(f.skinHex, 0.55)}" flood-opacity=".32"/><feComposite in2="o" operator="in" result="s"/><feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`
    + `<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .15  0 0 0 .9 0"/></filter>`
    + `</defs>`
    + `<rect width="100" height="100" fill="url(#bg)"/>`
    + `<g filter="url(#blur3)" fill="#fffdf6" opacity=".7"><ellipse cx="20" cy="20" rx="17" ry="6"/><ellipse cx="34" cy="15" rx="9" ry="5"/><ellipse cx="84" cy="31" rx="15" ry="5"/><ellipse cx="74" cy="27" rx="7" ry="4"/></g><g transform="translate(50 46.6) scale(1.12) translate(-50 -46)">`
    + (hidden ? '' : back)
    // neck
    + `<path d="M43.4 58 L56.6 58 L57.6 77 Q50 80 42.4 77Z" fill="${skinShade}"/>`
    + `<g transform="translate(0 -3.2)">${clothes(f)}<path d="M1 104 C3 87 20 77.6 40 75.8 L60 75.8 C80 77.6 97 87 99 104Z" fill="url(#cl)"/></g>`
    + `<ellipse cx="50" cy="66.4" rx="7.4" ry="4.2" fill="${shade(f.skinHex, 0.3)}" opacity=".45" filter="url(#blur1)"/>`
    // ears
    + `<ellipse cx="35.2" cy="46.4" rx="2.4" ry="3.8" fill="${f.skinHex}"/><ellipse cx="64.8" cy="46.4" rx="2.4" ry="3.8" fill="${f.skinHex}"/>`
    + `<path d="${facePath(f)}" fill="url(#sk)" stroke="${shade(f.skinHex, 0.4)}" stroke-width=".45"/>`
    + cheeks(f) + wrinkles(f) + facialHair(f) + nose(f) + mouth(f) + eyes(f) + brows(f)
    + earrings(f)
    + (hidden ? '' : `<g filter="url(#hs)" stroke="${shade(f.hairHex, 0.4)}" stroke-width=".4" stroke-linejoin="round">${front}</g>`)
    + glasses(f)
    + headwear(f)
    + `</g><rect width="100" height="100" filter="url(#grain)" opacity=".07"/></svg>`;
}

const cache = new Map();
export function portraitURL(look) {
  const key = JSON.stringify(look);
  if (!cache.has(key)) cache.set(key, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(portraitSVG(look)));
  return cache.get(key);
}

/* ---------- the cast of the six cases ---------- */
const WINTER = '#f3d9d2', HOTEL = '#d5e7e6', MUSEUM = '#e2dbef', BOAT = '#d6dff0', VILLA = '#dde9d6', STADIUM = '#d8ecf2';
export const LOOKS = {
  // Gift am Glühweinstand
  'weihnachtsmarkt/sabine': { age: 55, skin: 'light', hair: 'bob', hairColor: 'ash', eyes: 'grey', mood: 'worried', top: 'coat', topColor: '#5a4a5e', scarf: '#a8a3b5', earrings: '#d8c48a', bg: WINTER },
  'weihnachtsmarkt/timo': { age: 23, male: true, skin: 'porcelain', hair: 'messy', hairColor: 'brown', eyes: 'hazel', mood: 'worried', top: 'hoodie', topColor: '#3f6b5a', hat: 'beanie', hatHex: '#c0392b', bg: WINTER },
  'weihnachtsmarkt/monika': { age: 47, skin: 'warm', hair: 'ponytail', hairColor: 'red', eyes: 'green', mood: 'smile', top: 'sweater', topColor: '#e3b44f', apron: '#f6efe4', tieHex: '#2f7d5b', bg: WINTER },
  'weihnachtsmarkt/petrov': { age: 64, male: true, skin: 'warm', hair: 'receding', hairColor: 'grey', eyes: 'dark', mood: 'kind', top: 'coat', topColor: '#6b5440', beard: 'beard', beardColor: 'white', hat: 'beret', hatHex: '#2e3440', scarf: '#9b2b2b', accordion: true, bg: WINTER },
  // Zimmer 512
  'hotel/paul': { age: 44, male: true, skin: 'light', hair: 'sidepart', hairColor: 'darkbrown', eyes: 'brown', mood: 'worried', top: 'suit', topColor: '#3a3540', shirtHex: '#1e1e24', beard: 'stubble', bg: HOTEL },
  'hotel/lena': { age: 38, skin: 'porcelain', hair: 'long', hairColor: 'black', eyes: 'grey', mood: 'smug', top: 'turtleneck', topColor: '#2c2f3a', glasses: 'rect', glassesHex: '#1a1a1a', bg: HOTEL },
  'hotel/ahmet': { age: 29, male: true, skin: 'olive', hair: 'short', hairColor: 'black', eyes: 'dark', mood: 'worried', top: 'uniform', topColor: '#7a2632', btnHex: '#d6b25a', beard: 'shortbeard', badge: '#d6b25a', bg: HOTEL },
  'hotel/clara': { age: 46, skin: 'light', hair: 'longwavy', hairColor: 'blonde', eyes: 'blue', mood: 'worried', top: 'blouse', topColor: '#c97b63', camera: true, earrings: '#c9a24f', bg: HOTEL },
  // Das falsche Blau
  'museum/stein': { age: 56, skin: 'light', hair: 'updo', hairColor: 'silver', eyes: 'grey', mood: 'neutral', top: 'blazer', topColor: '#2d3a5e', shirtHex: '#f2efe9', pearls: true, glasses: 'half', glassesHex: '#6b2d3c', bg: MUSEUM },
  'museum/markus': { age: 42, male: true, skin: 'light', hair: 'messy', hairColor: 'chestnut', eyes: 'green', mood: 'smile', top: 'shirt', topColor: '#7d8f9c', apron: '#5b4a3c', glasses: 'round', glassesHex: '#7a5a3a', beard: 'stubble', bg: MUSEUM },
  'museum/bernd': { age: 60, male: true, skin: 'warm', hair: 'receding', hairColor: 'grey', eyes: 'brown', mood: 'frown', top: 'uniform', topColor: '#2c3b55', btnHex: '#c9ccd4', beard: 'mustache', beardColor: 'grey', badge: '#c9ccd4', bg: MUSEUM },
  'museum/viktor': { age: 50, male: true, skin: 'light', hair: 'slick', hairColor: 'saltpepper', eyes: 'blue', mood: 'smug', top: 'suit', topColor: '#5b2a3a', shirtHex: '#f3efe6', tieHex: '#c9a24f', pocket: '#c9a24f', beard: 'goatee', beardColor: 'saltpepper', bg: MUSEUM },
  // Feuerwerk über dem Main
  'schiff/mia': { age: 33, skin: 'light', hair: 'pixie', hairColor: 'chestnut', eyes: 'hazel', mood: 'smug', top: 'hoodie', topColor: '#2f3a4f', glasses: 'rect', glassesHex: '#2a2a30', bg: BOAT },
  'schiff/selin': { age: 29, skin: 'tan', hair: 'longwavy', hairColor: 'darkbrown', eyes: 'brown', mood: 'frown', top: 'blazer', topColor: '#1f2b45', shirtHex: '#e9e2d8', earrings: '#d4b46a', necklace: '#d4b46a', bg: BOAT },
  'schiff/luca': { age: 25, male: true, skin: 'olive', hair: 'sidepart', hairColor: 'black', eyes: 'dark', mood: 'smile', grin: true, top: 'vest-bowtie', topColor: '#24242c', bg: BOAT },
  'schiff/dietrich': { age: 58, male: true, skin: 'light', hair: 'slick', hairColor: 'silver', eyes: 'grey', mood: 'neutral', top: 'suit', topColor: '#23293a', shirtHex: '#eef1f5', tieHex: '#2d5aa0', bg: BOAT },
  // Die Melodie der Lüge
  'villa/helene': { age: 50, skin: 'porcelain', hair: 'updo', hairColor: 'auburn', eyes: 'green', mood: 'frown', top: 'blouse', topColor: '#1f1f26', pearls: true, earrings: '#f4efe6', bg: VILLA },
  'villa/robert': { age: 35, male: true, skin: 'light', hair: 'sidepart', hairColor: 'blonde', eyes: 'blue', mood: 'smug', top: 'suit', topColor: '#6a7f6a', shirtHex: '#f5f2ea', pocket: '#b03a48', bg: VILLA },
  'villa/kraemer': { age: 63, skin: 'light', hair: 'bun', hairColor: 'grey', eyes: 'brown', mood: 'kind', top: 'dress-collar', topColor: '#36394a', btnHex: '#d8d4cc', bg: VILLA },
  'villa/malik': { age: 45, male: true, skin: 'tan', hair: 'short', hairColor: 'black', eyes: 'dark', mood: 'worried', top: 'workjacket', topColor: '#5f6b3e', beard: 'beard', beardColor: 'saltpepper', hat: 'flatcap', hatHex: '#6b5a44', bg: VILLA },
  // Halbzeit
  'stadion/rossi': { age: 48, male: true, skin: 'olive', hair: 'short', hairColor: 'saltpepper', eyes: 'brown', mood: 'frown', top: 'tracksuit', topColor: '#1d3c78', stripeHex: '#f5f5f5', whistle: '#d9d9de', beard: 'stubble', beardColor: 'saltpepper', bg: STADIUM },
  'stadion/kevin': { age: 24, male: true, skin: 'light', hair: 'undercut', hairColor: 'blonde', eyes: 'blue', mood: 'smug', top: 'jersey', topColor: '#c62f36', stripeHex: '#ffffff', number: '9', bg: STADIUM },
  'stadion/nina': { age: 36, skin: 'warm', hair: 'ponytail', hairColor: 'brown', eyes: 'green', mood: 'kind', top: 'polo', topColor: '#2a8a86', emblem: '#ffffff', tieHex: '#2a8a86', bg: STADIUM },
  'stadion/tom': { age: 41, male: true, skin: 'light', hair: 'messy', hairColor: 'darkbrown', eyes: 'grey', mood: 'smug', top: 'shirt', topColor: '#8a9bb0', lanyard: '#d4483b', glasses: 'rect', glassesHex: '#2a2a30', beard: 'stubble', bg: STADIUM },
};

/** Portrait for a suspect, or null. */
// Painted portraits generated with FLUX.1-schnell (Apache-2.0, outputs freely usable; original characters described
// in words only) → web/img/suspects/<case>-<person>.webp, 384×384. Listed here so a missing file never 404s; suspects
// without one fall back to the drawn SVG portrait.
export const PHOTOS = new Set(Object.keys(LOOKS));   // all 24 suspects have one

export function suspectPortrait(caseId, personId) {
  if (PHOTOS.has(`${caseId}/${personId}`)) return `img/suspects/${caseId}-${personId}.webp`;
  const look = LOOKS[`${caseId}/${personId}`];
  return look ? portraitURL(look) : null;
}
