// Wisp mascot rig, draft 04. Classic script so preview.html works from file://; also loadable from Node.
(function (root) {
  'use strict';

  const RX = 11.5, RY = 12, EYE_X = 27, N = 36;
  const VIEWBOX = '-60 -38 120 62';

  const NEUTRAL = Object.freeze({
    open: 0.66, lidTilt: 0.2, lidArch: 1, lowerLift: 0,
    pupil: 1, gazeX: 0, gazeY: 0, spark: 1, glow: 1,
    browLift: 0, browTilt: 0, browArch: 1,
    blink: 0,
  });

  const RANGES = {
    open: [0, 1], lidTilt: [-1.5, 1.5], lidArch: [-1, 2], lowerLift: [0, 1],
    pupil: [0.6, 1.4], gazeX: [-1, 1], gazeY: [-1, 1], spark: [0, 1.4], glow: [0, 1.5],
    browLift: [-1, 1.5], browTilt: [-1.5, 1.5], browArch: [-1, 2],
  };

  const LAYERS = ['glow', 'iris', 'pupil', 'lidShade', 'lash', 'catchlights', 'brow'];

  const MODES = {
    dark: { ink: '#fbeedd', inkOpacity: 0.72, catch: '#fffdf9' },
    day: { ink: '#3a2820', inkOpacity: 0.8, catch: '#fffdf9' },
  };

  const TINTS = {
    lantern: {
      label: 'Lantern',
      dark: { irisTop: '#6a3a2c', irisMid: '#cf8a4f', irisBottom: '#ffe6b4', irisGlow: '#fff6e0', pupil: '#3a1c1c', lidShade: '#2a1210', line: '#ffd29a', glow: '#ffc98a', glowOpacity: 0.55 },
      day: { irisTop: '#3a2018', irisMid: '#8a4f2c', irisBottom: '#e3a96e', irisGlow: '#ffe3b8', pupil: '#1e0f0e', lidShade: '#120806', line: '#3a2820', glow: '#f0b26c', glowOpacity: 0.2 },
    },
    moonlight: {
      label: 'Moonlight',
      dark: { irisTop: '#2c3766', irisMid: '#6c86c8', irisBottom: '#e2ebff', irisGlow: '#f6f9ff', pupil: '#141a38', lidShade: '#0c1024', line: '#d2ddff', glow: '#b9ccff', glowOpacity: 0.5 },
      day: { irisTop: '#1a2140', irisMid: '#3f548a', irisBottom: '#a6badf', irisGlow: '#e3ebff', pupil: '#0b0e1e', lidShade: '#06070f', line: '#1f2747', glow: '#9fb6ee', glowOpacity: 0.2 },
    },
    ember: {
      label: 'Ember',
      dark: { irisTop: '#5e2834', irisMid: '#cc6c74', irisBottom: '#ffdcd3', irisGlow: '#fff4f1', pupil: '#2e1018', lidShade: '#1e080c', line: '#ffc2b8', glow: '#ffb1a1', glowOpacity: 0.5 },
      day: { irisTop: '#34121a', irisMid: '#8e3a44', irisBottom: '#e6a39c', irisGlow: '#ffdcd6', pupil: '#1a070c', lidShade: '#0c0406', line: '#3e1a22', glow: '#ee9a8c', glowOpacity: 0.2 },
    },
    grove: {
      label: 'Grove',
      dark: { irisTop: '#1d4438', irisMid: '#5aa684', irisBottom: '#dbf8e6', irisGlow: '#f4fff8', pupil: '#0c2219', lidShade: '#06120d', line: '#bfeed4', glow: '#a8f0c8', glowOpacity: 0.45 },
      day: { irisTop: '#10261f', irisMid: '#2f6a52', irisBottom: '#9cd4b4', irisGlow: '#dcf5e6', pupil: '#06110c', lidShade: '#030806', line: '#14302a', glow: '#8fd6ae', glowOpacity: 0.2 },
    },
    frost: {
      label: 'Frost',
      dark: { irisTop: '#4f6d88', irisMid: '#a6c6dc', irisBottom: '#f4fbff', irisGlow: '#ffffff', pupil: '#22384c', lidShade: '#14202c', line: '#e4f3ff', glow: '#d6eeff', glowOpacity: 0.5 },
      day: { irisTop: '#22384a', irisMid: '#5a7f99', irisBottom: '#bcd6e6', irisGlow: '#eef7fd', pupil: '#0f1c27', lidShade: '#081018', line: '#22384a', glow: '#a9cfe8', glowOpacity: 0.2 },
    },
    mist: {
      label: 'Mist',
      dark: { irisTop: '#4c5578', irisMid: '#a9add2', irisBottom: '#f7f2eb', irisGlow: '#fffaf2', pupil: '#2c3150', lidShade: '#191c30', line: '#ece6f4', glow: '#e6e0f2', glowOpacity: 0.4 },
      day: { irisTop: '#30364f', irisMid: '#6c7396', irisBottom: '#dcd3c8', irisGlow: '#f6f1ea', pupil: '#1b1f33', lidShade: '#0e1020', line: '#30364f', glow: '#cfc8dc', glowOpacity: 0.2 },
    },
    wisteria: {
      label: 'Wisteria',
      dark: { irisTop: '#46326a', irisMid: '#9a80d0', irisBottom: '#f1e8ff', irisGlow: '#fbf8ff', pupil: '#21153a', lidShade: '#150d26', line: '#e2d4ff', glow: '#cdb6ff', glowOpacity: 0.5 },
      day: { irisTop: '#2a1c40', irisMid: '#68519a', irisBottom: '#c3b0e6', irisGlow: '#efe8fb', pupil: '#140c22', lidShade: '#0b0614', line: '#2a1c40', glow: '#b9a2ec', glowOpacity: 0.2 },
    },
    sakura: {
      label: 'Sakura',
      dark: { irisTop: '#6a3448', irisMid: '#e095ad', irisBottom: '#ffeef3', irisGlow: '#fffafb', pupil: '#341522', lidShade: '#220c16', line: '#ffd3e0', glow: '#ffc4d6', glowOpacity: 0.5 },
      day: { irisTop: '#3e1a28', irisMid: '#a4566f', irisBottom: '#efb9c8', irisGlow: '#fde9ef', pupil: '#1c0a12', lidShade: '#10050a', line: '#3e1a28', glow: '#f2a9bf', glowOpacity: 0.2 },
    },
    tide: {
      label: 'Tide',
      dark: { irisTop: '#16424a', irisMid: '#4fb0b8', irisBottom: '#ddfbfb', irisGlow: '#f6ffff', pupil: '#0b2428', lidShade: '#061518', line: '#c4f2f2', glow: '#9eeef0', glowOpacity: 0.45 },
      day: { irisTop: '#0e2c31', irisMid: '#2f7a82', irisBottom: '#9fd8dc', irisGlow: '#e2f7f8', pupil: '#061518', lidShade: '#030b0d', line: '#0e2c31', glow: '#8cd6da', glowOpacity: 0.2 },
    },
    honey: {
      label: 'Honey',
      dark: { irisTop: '#5c4114', irisMid: '#e0aa3e', irisBottom: '#fff3c8', irisGlow: '#fffbea', pupil: '#2a1c06', lidShade: '#1a1104', line: '#ffe4a0', glow: '#ffd982', glowOpacity: 0.5 },
      day: { irisTop: '#3a2a0c', irisMid: '#9a6f1e', irisBottom: '#e8c77a', irisGlow: '#fff3d6', pupil: '#1a1204', lidShade: '#0e0a02', line: '#3a2a0c', glow: '#f0c46a', glowOpacity: 0.2 },
    },
  };

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ss = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const f = (n) => Math.round(n * 100) / 100;
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(lerp(v, rgb(b)[i], t)).toString(16).padStart(2, '0')).join('');
  const pt = (q) => `${f(q[0])} ${f(q[1])}`;

  // Catmull-Rom spline through the points, as cubic Béziers.
  function smooth(pts, closed) {
    const n = pts.length, at = (i) => pts[closed ? (i + n) % n : clamp(i, 0, n - 1)];
    let d = `M${pt(pts[0])}`;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${pt(p2)}`;
    }
    return closed ? d + 'Z' : d;
  }

  // Unit normals of a polyline, all pointing up (−y).
  function normalsUp(pts) {
    return pts.map((_, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let nx = b[1] - a[1], ny = a[0] - b[0];
      const len = Math.hypot(nx, ny) || 1;
      if (ny > 0) { nx = -nx; ny = -ny; }
      return [nx / len, ny / len];
    });
  }

  // A filled stroke whose width follows w(i): reads as one brush mark, not a uniform vector line.
  function ribbon(line, w, up) {
    const nrm = normalsUp(line), a = [], b = [];
    line.forEach((q, i) => {
      const lo = up ? 0 : w[i] / 2, hi = up ? w[i] : w[i] / 2;
      a.push([q[0] - nrm[i][0] * lo, q[1] - nrm[i][1] * lo]);
      b.push([q[0] + nrm[i][0] * hi, q[1] + nrm[i][1] * hi]);
    });
    return { d: smooth(a.concat(b.slice().reverse()), true), upper: b, nrm };
  }

  const us = Array.from({ length: N }, (_, i) => -Math.cos(Math.PI * i / (N - 1)));
  // Squircle-bean outline: rounder dome, fuller cheeks.
  const hTop = us.map((u) => RY * Math.pow(1 - Math.pow(Math.abs(u), 2.1), 1 / 2.1));
  const hBot = us.map((u) => RY * Math.pow(1 - Math.pow(Math.abs(u), 2.05), 1 / 2.05));

  // side: -1 left eye, +1 right eye. Local u runs -1 (inner, nose side) to +1 (outer).
  function eyeShape(p, side) {
    const cx = side * EYE_X;
    const open = clamp(p.open * (1 - p.blink), 0, 1);
    const yC = lerp(0.35 * RY, -RY - 1.5, open);
    const arch = lerp(-0.18 * RY, 0.72 * RY * p.lidArch, open);
    const yL = lerp(RY + 3, 0.2 * RY, p.lowerLift);
    const meet = ss(0, 0.4, open);
    const top = [], bot = [];
    us.forEach((u, i) => {
      const lid = clamp(yC + arch * u * u - p.lidTilt * 0.17 * RY * u, -hTop[i], hBot[i]);
      const b = lerp(lid, Math.min(yL + 0.4 * RY * u * u, hBot[i]), meet);
      const x = cx + side * u * RX;
      top.push([x, Math.min(lid, b)]);
      bot.push([x, b]);
    });
    return { cx, open, top, bot, aperture: smooth(top.concat(bot.slice(1, -1).reverse()), true) };
  }

  // The upper lash: thick across the top, thin at the nose, two soft tufts flicking off the outer end.
  function lashShape(e, side, weight) {
    const idx = us.map((u, i) => i).filter((i) => Math.abs(us[i]) <= 0.97);
    const line = idx.map((i) => e.top[i]);
    const w = idx.map((i) => {
      const t = (us[i] + 1) / 2;
      return weight * (0.5 + 2.7 * Math.pow(t, 1.3) * Math.sqrt(1 - t) / 0.345);
    });
    const r = ribbon(line, w, true);
    let tufts = '';
    for (const [at, len, lean] of [[0.62, 1.5, 1.1], [0.86, 2.1, 1.5]]) {
      const j = idx.reduce((best, i, k) => (Math.abs(us[i] - at) < Math.abs(us[idx[best]] - at) ? k : best), 0);
      const q = r.upper[j], n = r.nrm[j];
      const dir = [n[0] * 0.6 + side * lean, n[1] * 0.6];
      const dl = Math.hypot(dir[0], dir[1]);
      const tip = [q[0] + (dir[0] / dl) * len * weight, q[1] + (dir[1] / dl) * len * weight];
      const a = r.upper[Math.max(0, j - 2)], b = r.upper[Math.min(r.upper.length - 1, j + 1)];
      tufts += `M${pt([a[0] + n[0] * -0.8, a[1] + n[1] * -0.8])}Q${pt([lerp(a[0], tip[0], 0.55) - side * 0.3, lerp(a[1], tip[1], 0.7)])} ${pt(tip)}L${pt([b[0] - n[0] * 0.8, b[1] - n[1] * 0.8])}Z`;
    }
    return { d: r.d, tufts, rim: smooth(r.upper, false) };
  }

  function browPath(p, side, weight) {
    const cx = side * EYE_X, line = [], w = [];
    const by = -RY - 5.8 - p.browLift * 3.5 + p.blink * 0.7;
    for (let i = 0; i < 14; i++) {
      const u = i / 13;
      line.push([cx + side * lerp(-4.8, 6.2, u), by - p.browArch * 1.4 * Math.sin(Math.PI * u) - p.browTilt * (2.2 * (1 - u) - 0.8 * u)]);
      w.push(weight * (0.35 + 2.3 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.9)));
    }
    return ribbon(line, w, false).d;
  }

  function render(params, opts) {
    const p = Object.assign({}, NEUTRAL, params);
    const o = Object.assign({ mode: 'dark', tint: 'lantern', lod: 'full', id: 'wisp', only: null }, opts);
    const m = MODES[o.mode], c = TINTS[o.tint][o.mode], id = o.id, rest = o.lod === 'rest', dark = o.mode === 'dark';
    const show = (layer) => !o.only || o.only === layer;
    const gx = p.gazeX, gy = p.gazeY;
    const lashInk = dark ? c.pupil : c.irisTop;

    let defs = `<linearGradient id="${id}-dome" gradientUnits="userSpaceOnUse" x1="0" y1="${-RY}" x2="0" y2="${RY}">`
      + `<stop offset=".2" stop-color="${c.irisTop}"/><stop offset=".55" stop-color="${mix(c.irisTop, c.irisMid, 0.62)}"/></linearGradient>`
      + `<linearGradient id="${id}-crescent" gradientUnits="userSpaceOnUse" x1="0" y1="-2" x2="0" y2="${RY}">`
      + `<stop offset="0" stop-color="${mix(c.irisMid, c.irisBottom, 0.15)}"/><stop offset=".85" stop-color="${c.irisBottom}"/></linearGradient>`
      + `<radialGradient id="${id}-iglow"><stop offset="0" stop-color="${c.irisGlow}" stop-opacity=".7"/><stop offset="1" stop-color="${c.irisGlow}" stop-opacity="0"/></radialGradient>`
      + `<filter id="${id}-bloom" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="5"/></filter>`
      + `<filter id="${id}-soft" x="-.5" y="-.5" width="2" height="2"><feGaussianBlur stdDeviation="1.4"/></filter>`;

    let eyes = '', brows = '';
    for (const side of [-1, 1]) {
      const e = eyeShape(p, side), name = side < 0 ? 'left' : 'right';
      const lash = lashShape(e, side, rest ? 1.25 : 1);
      defs += `<clipPath id="${id}-ap-${name}"><path d="${e.aperture}"/></clipPath>`
        + `<clipPath id="${id}-cl-${name}"><path d="${e.aperture}"/><path d="${lash.d}"/></clipPath>`;

      let eye = '';
      if (show('glow')) {
        eye += `<ellipse data-part="glow" cx="${e.cx}" cy="4" rx="${RX * 1.5}" ry="${RY * 1.3}" fill="${c.glow}" opacity="${f(c.glowOpacity * p.glow * (0.1 + 0.9 * e.open))}" filter="url(#${id}-bloom)"/>`;
      }

      let inner = '';
      if (show('iris')) {
        const sx = e.cx + gx * 1.2, sy = 1.8 + gy * 1;
        inner += `<g data-part="iris"><rect x="${e.cx - RX - 1}" y="${-RY - 1}" width="${2 * RX + 2}" height="${2 * RY + 2}" fill="url(#${id}-dome)"/>`
          + `<path d="M${f(sx - RX - 3)} ${f(sy - 5)}Q${f(sx)} ${f(sy + 5)} ${f(sx + RX + 3)} ${f(sy - 5)}L${f(sx + RX + 3)} ${RY + 1}L${f(sx - RX - 3)} ${RY + 1}Z" fill="url(#${id}-crescent)"/>`
          + `<ellipse cx="${f(e.cx + gx * 1.5)}" cy="${f(9.5 + gy)}" rx="6.5" ry="3.5" fill="url(#${id}-iglow)"/></g>`;
      }
      // The pupil carries the gaze; the eye itself moves less.
      if (show('pupil')) {
        const px = e.cx + gx * 2.2, py = -0.8 + gy * 2.2, s = p.pupil;
        inner += `<g data-part="pupil"><ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(4.8 * s)}" ry="${f(5.6 * s)}" fill="${c.pupil}"/>`
          + `<ellipse cx="${f(px)}" cy="${f(py + 1.7 * s)}" rx="${f(2.5 * s)}" ry="${f(2.7 * s)}" fill="${mix(c.pupil, c.irisMid, 0.32)}"/></g>`;
      }
      if (show('lidShade') && !rest) {
        inner += `<path data-part="lid-shade" d="${smooth(e.top, false)}" transform="translate(0 1.4)" fill="none" stroke="${c.lidShade}" stroke-width="3" opacity=".4" filter="url(#${id}-soft)"/>`;
      }
      if (inner) eye += `<g clip-path="url(#${id}-ap-${name})">${inner}</g>`;

      if (show('lash')) {
        let ticks = '';
        if (!rest) {
          for (const [at, len] of [[0.78, 1.3], [0.9, 1.7]]) {
            const i = us.findIndex((u) => u >= at), q = e.bot[i];
            ticks += `M${pt(q)}l${f(side * len * 0.75)} ${f(len * 0.55)}`;
          }
          ticks = `<path d="${ticks}" fill="none" stroke="${lashInk}" stroke-width=".9" stroke-linecap="round" opacity=".55"/>`;
        }
        eye += `<g data-part="lash"><path d="${lash.d}${rest ? '' : lash.tufts}" fill="${lashInk}" stroke="${lashInk}" stroke-width=".6" stroke-linejoin="round"/>`
          + (dark ? `<path d="${lash.rim}" fill="none" stroke="${c.line}" stroke-width="${rest ? 1.1 : 0.8}" stroke-linecap="round" opacity=".5"/>` : '')
          + `${ticks}</g>`;
      }

      // Crisp, drawn over the lash edge so it reads as a reflection on glass; it fades as it shrinks so a small one never reads as a second pupil.
      if (show('catchlights') && p.spark > 0.01) {
        const s = p.spark, mx = e.cx - 3.6 + gx * 0.5, my = -5.6 + gy * 0.4;
        const op = ss(0.2, 0.7, s) * ss(0.1, 0.45, e.open);
        eye += `<g data-part="catchlights" fill="${m.catch}" opacity="${f(op)}" clip-path="url(#${id}-cl-${name})">`
          + `<ellipse cx="${f(mx)}" cy="${f(my)}" rx="${f(2.7 * s)}" ry="${f(3.5 * s)}" transform="rotate(-24 ${f(mx)} ${f(my)})"/>`
          + (rest ? '' : `<circle cx="${f(e.cx + 3.9 + gx * 0.5)}" cy="${f(4.2 + gy * 0.4)}" r="${f(1.15 * s)}"/>`
            + `<circle cx="${f(e.cx - 2.4 + gx * 0.5)}" cy="${f(8.6 + gy * 0.4)}" r="${f(0.5 * s)}"/>`
            + `<circle cx="${f(e.cx + 0.8 + gx * 0.5)}" cy="${f(9.8 + gy * 0.4)}" r="${f(0.38 * s)}"/>`)
          + '</g>';
      }
      eyes += `<g data-part="eye-${name}">${eye}</g>`;

      if (show('brow')) {
        brows += `<path data-part="brow-${name}" d="${browPath(p, side, rest ? 1.3 : 1)}" fill="${m.ink}" stroke="${m.ink}" stroke-width=".5" stroke-linejoin="round" opacity="${m.inkOpacity}"/>`;
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX}" overflow="visible" role="img" aria-label="Wisp">`
      + `<defs>${defs}</defs>`
      + `<g data-part="eyes" transform="translate(${f(gx * 1.3)} ${f(gy * 0.9)})">${eyes}</g>`
      + `<g data-part="brows" transform="translate(${f(gx * 1.6)} ${f(gy * 1.1)})">${brows}</g></svg>`;
  }

  const api = { NEUTRAL, RANGES, LAYERS, TINTS, MODES, render };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WispRig = api;
})(typeof window !== 'undefined' ? window : globalThis);
