// Wisp mascot rig, draft 02. Classic script so preview.html works from file://; also loadable from Node.
(function (root) {
  'use strict';

  const RX = 9, RY = 12, EYE_X = 26, N = 36;
  const VIEWBOX = '-60 -36 120 60';

  const NEUTRAL = Object.freeze({
    open: 1, lidTilt: 0, lidArch: 1, lowerLift: 0,
    size: 1, gazeX: 0, gazeY: 0, spark: 1, glow: 1,
    browLift: 0, browTilt: 0, browArch: 1,
    blink: 0,
  });

  const RANGES = {
    open: [0, 1], lidTilt: [-1.5, 1.5], lidArch: [-1, 2], lowerLift: [0, 1],
    size: [0.75, 1.25], gazeX: [-1, 1], gazeY: [-1, 1], spark: [0, 1.4], glow: [0, 1.5],
    browLift: [-1, 1.5], browTilt: [-1.5, 1.5], browArch: [-1, 2],
  };

  const LAYERS = ['glow', 'eye', 'spark', 'lid', 'brow'];

  const MODES = {
    dark: { brow: '#fbeedd', browOpacity: 0.72, spark: '#fffaf0' },
    day: { brow: '#3a2820', browOpacity: 0.8, spark: '#fffdf8' },
  };

  const TINTS = {
    lantern: {
      label: 'Lantern',
      dark: { top: '#f4aa62', bottom: '#ffdba6', line: '#ffcb8c', glow: '#ffc98a', glowOpacity: 0.4 },
      day: { top: '#3a2820', bottom: '#523829', line: '#3a2820', glow: '#f0b26c', glowOpacity: 0.16 },
    },
    moonlight: {
      label: 'Moonlight',
      dark: { top: '#9fb4ec', bottom: '#e4ecff', line: '#c6d4fb', glow: '#b9ccff', glowOpacity: 0.38 },
      day: { top: '#1f2747', bottom: '#323e68', line: '#1f2747', glow: '#9fb6ee', glowOpacity: 0.16 },
    },
    ember: {
      label: 'Ember',
      dark: { top: '#f0918f', bottom: '#ffdad0', line: '#ffb9ae', glow: '#ffb1a1', glowOpacity: 0.38 },
      day: { top: '#3e1a22', bottom: '#5c2a33', line: '#3e1a22', glow: '#ee9a8c', glowOpacity: 0.16 },
    },
    grove: {
      label: 'Grove',
      dark: { top: '#80c9a2', bottom: '#dbf7e6', line: '#b2e6cb', glow: '#a8f0c8', glowOpacity: 0.36 },
      day: { top: '#14302a', bottom: '#24493e', line: '#14302a', glow: '#8fd6ae', glowOpacity: 0.16 },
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
    const cx = side * EYE_X, rx = RX * p.size, ry = RY * p.size;
    const open = clamp(p.open * (1 - p.blink), 0, 1);
    const yC = lerp(0.35 * ry, -ry - 1.5, open);
    const arch = lerp(-0.18 * ry, 0.35 * ry * p.lidArch, open);
    const yL = lerp(ry + 3, 0.2 * ry, p.lowerLift);
    const meet = ss(0, 0.4, open);
    const top = [], bot = [];
    for (let i = 0; i < N; i++) {
      const u = -Math.cos(Math.PI * i / (N - 1));
      const h = ry * Math.sqrt(Math.max(0, 1 - u * u));
      const lid = clamp(yC + arch * u * u - p.lidTilt * 0.17 * ry * u, -h, h);
      const b = lerp(lid, Math.min(yL + 0.4 * ry * u * u, h), meet);
      const x = cx + side * u * rx;
      top.push([x, Math.min(lid, b)]);
      bot.push([x, b]);
    }
    const mid = (N - 1) >> 1;
    const thickness = (bot[mid][1] - top[mid][1]) / (2 * ry);
    return { cx, rx, ry, open, top, thickness, aperture: smooth(top.concat(bot.slice(1, -1).reverse()), true) };
  }

  function browPath(p, side) {
    const cx = side * EYE_X, pts = [];
    const by = -RY - 8 - p.browLift * 3.5 + p.blink * 0.7;
    for (let i = 0; i < 12; i++) {
      const u = i / 11;
      const y = by - p.browArch * 1.6 * Math.sin(Math.PI * u) - p.browTilt * (2.4 * (1 - u) - 0.9 * u);
      pts.push([cx + side * lerp(-5.5, 7, u), y]);
    }
    return smooth(pts, false);
  }

  function render(params, opts) {
    const p = Object.assign({}, NEUTRAL, params);
    const o = Object.assign({ mode: 'dark', tint: 'lantern', lod: 'full', id: 'wisp', only: null }, opts);
    const m = MODES[o.mode], c = TINTS[o.tint][o.mode], id = o.id, rest = o.lod === 'rest';
    const show = (layer) => !o.only || o.only === layer;
    const gx = p.gazeX, gy = p.gazeY;

    let defs = `<linearGradient id="${id}-eye" gradientUnits="userSpaceOnUse" x1="0" y1="${-RY}" x2="0" y2="${RY}">`
      + `<stop offset="0" stop-color="${c.top}"/><stop offset="1" stop-color="${c.bottom}"/></linearGradient>`
      + `<filter id="${id}-bloom" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="4.5"/></filter>`;

    let eyes = '', brows = '';
    for (const side of [-1, 1]) {
      const e = eyeShape(p, side), name = side < 0 ? 'left' : 'right';
      defs += `<clipPath id="${id}-ap-${name}"><path d="${e.aperture}"/></clipPath>`;

      let eye = '';
      if (show('glow')) {
        eye += `<ellipse data-part="glow" cx="${e.cx}" cy="0" rx="${f(e.rx * 1.5)}" ry="${f(e.ry * 1.35)}" fill="${c.glow}" opacity="${f(c.glowOpacity * p.glow * (0.1 + 0.9 * e.open))}" filter="url(#${id}-bloom)"/>`;
      }
      let inner = '';
      if (show('eye')) inner += `<ellipse data-part="eye" cx="${e.cx}" cy="0" rx="${f(e.rx + 0.5)}" ry="${f(e.ry + 0.5)}" fill="url(#${id}-eye)"/>`;
      if (show('spark') && p.spark > 0.01) {
        inner += `<circle data-part="spark" cx="${f(e.cx - 0.3 * e.rx - gx * 0.6)}" cy="${f(-0.36 * e.ry - gy * 0.5)}" r="${f(0.27 * e.rx * p.spark)}" fill="${m.spark}"/>`;
      }
      if (inner) eye += `<g clip-path="url(#${id}-ap-${name})">${inner}</g>`;

      // A thin aperture would vanish, so the lid edge thickens into a line as the eye closes or squints.
      const lineW = (rest ? 3 : 2.4) * (1 - ss(0.04, 0.3, e.thickness));
      if (show('lid') && lineW > 0.05) {
        eye += `<path data-part="lid" d="${smooth(e.top, false)}" fill="none" stroke="${c.line}" stroke-width="${f(lineW)}" stroke-linecap="round" stroke-linejoin="round"/>`;
      }
      eyes += `<g data-part="eye-${name}">${eye}</g>`;

      if (show('brow')) {
        brows += `<path data-part="brow-${name}" d="${browPath(p, side)}" fill="none" stroke="${m.brow}" stroke-opacity="${m.browOpacity}" stroke-width="${rest ? 2.6 : 2}" stroke-linecap="round"/>`;
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX}" overflow="visible" role="img" aria-label="Wisp">`
      + `<defs>${defs}</defs>`
      + `<g data-part="eyes" transform="translate(${f(gx * 2.4)} ${f(gy * 1.8)})">${eyes}</g>`
      + `<g data-part="brows" transform="translate(${f(gx * 1.6)} ${f(gy * 1.2)})">${brows}</g></svg>`;
  }

  const api = { NEUTRAL, RANGES, LAYERS, TINTS, MODES, render };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WispRig = api;
})(typeof window !== 'undefined' ? window : globalThis);
