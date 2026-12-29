// Wisp mascot rig, draft 03. Classic script so preview.html works from file://; also loadable from Node.
(function (root) {
  'use strict';

  const RX = 10, RY = 13, EYE_X = 27, N = 36;
  const VIEWBOX = '-60 -38 120 62';

  const NEUTRAL = Object.freeze({
    open: 0.95, lidTilt: 0.2, lidArch: 1, lowerLift: 0,
    pupil: 1, gazeX: 0, gazeY: 0, spark: 1, glow: 1,
    browLift: 0, browTilt: 0, browArch: 1,
    blink: 0,
  });

  const RANGES = {
    open: [0, 1], lidTilt: [-1.5, 1.5], lidArch: [-1, 2], lowerLift: [0, 1],
    pupil: [0.6, 1.4], gazeX: [-1, 1], gazeY: [-1, 1], spark: [0, 1.4], glow: [0, 1.5],
    browLift: [-1, 1.5], browTilt: [-1.5, 1.5], browArch: [-1, 2],
  };

  const LAYERS = ['glow', 'iris', 'pupil', 'lidShade', 'catchlights', 'lid', 'brow'];

  const MODES = {
    dark: { ink: '#fbeedd', inkOpacity: 0.72, catch: '#fffdf7' },
    day: { ink: '#3a2820', inkOpacity: 0.8, catch: '#ffffff' },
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
      dark: { irisTop: '#474c59', irisMid: '#9aa0ae', irisBottom: '#eef0f5', irisGlow: '#ffffff', pupil: '#1f222b', lidShade: '#13151b', line: '#e6e9f0', glow: '#dfe3ec', glowOpacity: 0.4 },
      day: { irisTop: '#2b2e36', irisMid: '#5f6574', irisBottom: '#b9bec9', irisGlow: '#eceef3', pupil: '#121318', lidShade: '#0a0b0e', line: '#2b2e36', glow: '#c3c8d2', glowOpacity: 0.2 },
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

  // Catmull-Rom spline through the points, as cubic Béziers.
  function smooth(pts, closed) {
    const n = pts.length, at = (i) => pts[closed ? (i + n) % n : clamp(i, 0, n - 1)];
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
    }
    return closed ? d + 'Z' : d;
  }

  // side: -1 left eye, +1 right eye. Local u runs -1 (inner, nose side) to +1 (outer).
  function eyeShape(p, side) {
    const cx = side * EYE_X;
    const open = clamp(p.open * (1 - p.blink), 0, 1);
    const yC = lerp(0.35 * RY, -RY - 1.5, open);
    const arch = lerp(-0.18 * RY, 0.35 * RY * p.lidArch, open);
    const yL = lerp(RY + 3, 0.2 * RY, p.lowerLift);
    const meet = ss(0, 0.4, open);
    const top = [], bot = [], line = [];
    for (let i = 0; i < N; i++) {
      const u = -Math.cos(Math.PI * i / (N - 1));
      const h = RY * Math.sqrt(Math.max(0, 1 - u * u));
      const lid = clamp(yC + arch * u * u - p.lidTilt * 0.17 * RY * u, -h, h);
      const b = lerp(lid, Math.min(yL + 0.4 * RY * u * u, h), meet);
      const x = cx + side * u * RX;
      top.push([x, Math.min(lid, b)]);
      if (Math.abs(u) <= 0.88) line.push(top[i]);
      bot.push([x, b]);
    }
    const mid = (N - 1) >> 1;
    const thickness = (bot[mid][1] - top[mid][1]) / (2 * RY);
    return { cx, open, top, line, thickness, aperture: smooth(top.concat(bot.slice(1, -1).reverse()), true) };
  }

  function browPath(p, side) {
    const cx = side * EYE_X, pts = [];
    const by = -RY - 8.5 - p.browLift * 3.5 + p.blink * 0.7;
    for (let i = 0; i < 12; i++) {
      const u = i / 11;
      const y = by - p.browArch * 1.6 * Math.sin(Math.PI * u) - p.browTilt * (2.4 * (1 - u) - 0.9 * u);
      pts.push([cx + side * lerp(-6, 7.5, u), y]);
    }
    return smooth(pts, false);
  }

  function render(params, opts) {
    const p = Object.assign({}, NEUTRAL, params);
    const o = Object.assign({ mode: 'dark', tint: 'lantern', lod: 'full', id: 'wisp', only: null }, opts);
    const m = MODES[o.mode], c = TINTS[o.tint][o.mode], id = o.id, rest = o.lod === 'rest';
    const show = (layer) => !o.only || o.only === layer;
    const gx = p.gazeX, gy = p.gazeY;

    let defs = `<linearGradient id="${id}-iris" gradientUnits="userSpaceOnUse" x1="0" y1="${-RY}" x2="0" y2="${RY}">`
      + `<stop offset=".08" stop-color="${c.irisTop}"/><stop offset=".55" stop-color="${c.irisMid}"/><stop offset=".95" stop-color="${c.irisBottom}"/></linearGradient>`
      + `<radialGradient id="${id}-iglow"><stop offset="0" stop-color="${c.irisGlow}" stop-opacity=".85"/><stop offset="1" stop-color="${c.irisGlow}" stop-opacity="0"/></radialGradient>`
      + `<radialGradient id="${id}-pupil"><stop offset=".72" stop-color="${c.pupil}"/><stop offset="1" stop-color="${c.pupil}" stop-opacity="0"/></radialGradient>`
      + `<radialGradient id="${id}-catch"><stop offset="0" stop-color="${m.catch}"/><stop offset=".45" stop-color="${m.catch}" stop-opacity=".85"/><stop offset="1" stop-color="${m.catch}" stop-opacity="0"/></radialGradient>`
      + `<filter id="${id}-bloom" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="5"/></filter>`
      + `<filter id="${id}-soft" x="-.5" y="-.5" width="2" height="2"><feGaussianBlur stdDeviation="1.6"/></filter>`;

    let eyes = '', brows = '';
    for (const side of [-1, 1]) {
      const e = eyeShape(p, side), name = side < 0 ? 'left' : 'right';
      defs += `<clipPath id="${id}-ap-${name}"><path d="${e.aperture}"/></clipPath>`;

      let eye = '';
      if (show('glow')) {
        eye += `<ellipse data-part="glow" cx="${e.cx}" cy="1" rx="${RX * 1.5}" ry="${RY * 1.35}" fill="${c.glow}" opacity="${f(c.glowOpacity * p.glow * (0.1 + 0.9 * e.open))}" filter="url(#${id}-bloom)"/>`;
      }

      let inner = '';
      if (show('iris')) {
        inner += `<g data-part="iris"><ellipse cx="${e.cx}" cy="0" rx="${RX + 0.5}" ry="${RY + 0.5}" fill="url(#${id}-iris)"/>`
          + `<ellipse cx="${f(e.cx + gx * 1.5)}" cy="${f(7.5 + gy * 1)}" rx="7.5" ry="5.5" fill="url(#${id}-iglow)"/></g>`;
      }
      // The pupil carries the gaze; the eye itself barely moves.
      if (show('pupil')) {
        const rx = 4.6 * p.pupil, ry = 5.8 * p.pupil;
        inner += `<ellipse data-part="pupil" cx="${f(e.cx + gx * 3.4)}" cy="${f(0.5 + gy * 3.2)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#${id}-pupil)"/>`;
      }
      if (show('lidShade') && !rest) {
        inner += `<path data-part="lid-shade" d="${smooth(e.top, false)}" transform="translate(0 1)" fill="none" stroke="${c.lidShade}" stroke-width="3.5" opacity=".45" filter="url(#${id}-soft)"/>`;
      }
      if (show('catchlights') && p.spark > 0.01) {
        // A small hard-edged highlight reads as a second pupil, so it feathers and fades as it shrinks.
        const mx = e.cx - 3.4 + gx * 0.5, my = -5 + gy * 0.4;
        const softness = (rest ? 0.5 : 0.85) * ss(0.3, 1.1, p.spark);
        inner += `<g data-part="catchlights" fill="${m.catch}">`
          + `<ellipse cx="${f(mx)}" cy="${f(my)}" rx="${f(3.3 * p.spark)}" ry="${f(4 * p.spark)}" transform="rotate(-24 ${f(mx)} ${f(my)})" fill="url(#${id}-catch)" opacity="${f(softness)}"/>`
          + (rest ? '' : `<circle cx="${f(e.cx + 3.4 + gx * 0.5)}" cy="${f(5 + gy * 0.4)}" r="${f(1.1 * p.spark)}" opacity=".85"/>`)
          + '</g>';
      }
      if (inner) eye += `<g clip-path="url(#${id}-ap-${name})">${inner}</g>`;

      // A thin aperture would vanish, so the lid edge thickens into a line as the eye closes or squints.
      const lineW = (rest ? 3 : 2.4) * (1 - ss(0.04, 0.3, e.thickness));
      if (show('lid') && lineW > 0.05) {
        eye += `<path data-part="lid" d="${smooth(e.line, false)}" fill="none" stroke="${c.line}" stroke-width="${f(lineW)}" stroke-linecap="round" stroke-linejoin="round"/>`;
      }
      eyes += `<g data-part="eye-${name}">${eye}</g>`;

      if (show('brow')) {
        brows += `<path data-part="brow-${name}" d="${browPath(p, side)}" fill="none" stroke="${m.ink}" stroke-opacity="${m.inkOpacity}" stroke-width="${rest ? 2.6 : 2}" stroke-linecap="round"/>`;
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX}" overflow="visible" role="img" aria-label="Wisp">`
      + `<defs>${defs}</defs>`
      + `<g data-part="eyes" transform="translate(${f(gx * 0.8)} ${f(gy * 0.6)})">${eyes}</g>`
      + `<g data-part="brows" transform="translate(${f(gx * 1)} ${f(gy * 0.8)})">${brows}</g></svg>`;
  }

  const api = { NEUTRAL, RANGES, LAYERS, TINTS, MODES, render };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WispRig = api;
})(typeof window !== 'undefined' ? window : globalThis);
