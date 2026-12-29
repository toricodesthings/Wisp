// Wisp mascot rig, draft 01. Classic script so preview.html works from file://; also loadable from Node.
(function (root) {
  'use strict';

  const RX = 11, RY = 15, EYE_X = 28, N = 36;
  const VIEWBOX = '-60 -40 120 64';

  const NEUTRAL = Object.freeze({
    open: 0.86, lidTilt: 0.3, lidArch: 1, lowerLift: 0.06,
    pupil: 1, gazeX: 0, gazeY: 0, lash: 1, glow: 1,
    browLift: 0, browTilt: 0, browArch: 1,
    blink: 0,
  });

  const RANGES = {
    open: [0, 1], lidTilt: [-1.5, 1.5], lidArch: [-1, 2], lowerLift: [0, 1],
    pupil: [0.6, 1.35], gazeX: [-1, 1], gazeY: [-1, 1], lash: [0.3, 1.6], glow: [0, 1.5],
    browLift: [-1, 1.5], browTilt: [-1.5, 1.5], browArch: [-1, 2],
  };

  const LAYERS = ['glow', 'iris', 'pupil', 'lidShade', 'catchlights', 'lash', 'lowerLine', 'brow'];

  const MODES = {
    dark: { ink: '#fbeedd', inkOpacity: 0.92, catch: '#fffdf7' },
    day: { ink: '#3a2820', inkOpacity: 0.9, catch: '#ffffff' },
  };

  const TINTS = {
    lantern: {
      label: 'Lantern',
      dark: { irisTop: '#3e2124', irisMid: '#c27a43', irisBottom: '#ffe6b0', irisGlow: '#fff6e0', pupilCore: '#140a0e', pupilEdge: '#2e171a', lidShade: '#12080a', glow: '#ffc98a', glowOpacity: 0.6 },
      day: { irisTop: '#2a1712', irisMid: '#8a4f2c', irisBottom: '#e8b178', irisGlow: '#ffe3b8', pupilCore: '#120a0a', pupilEdge: '#2a1612', lidShade: '#0e0706', glow: '#f0b26c', glowOpacity: 0.22 },
    },
    moonlight: {
      label: 'Moonlight',
      dark: { irisTop: '#1c2244', irisMid: '#5f78b8', irisBottom: '#dfe9ff', irisGlow: '#f6f9ff', pupilCore: '#0b0d1c', pupilEdge: '#1a1f3a', lidShade: '#080a18', glow: '#b9ccff', glowOpacity: 0.55 },
      day: { irisTop: '#141a33', irisMid: '#3f548a', irisBottom: '#a9bde8', irisGlow: '#e3ebff', pupilCore: '#080a16', pupilEdge: '#161b33', lidShade: '#06070f', glow: '#9fb6ee', glowOpacity: 0.22 },
    },
    ember: {
      label: 'Ember',
      dark: { irisTop: '#3e1a24', irisMid: '#c0606a', irisBottom: '#ffd8cf', irisGlow: '#fff4f1', pupilCore: '#16080c', pupilEdge: '#2e1218', lidShade: '#12060a', glow: '#ffb1a1', glowOpacity: 0.55 },
      day: { irisTop: '#2a0f15', irisMid: '#8e3a44', irisBottom: '#eaa59e', irisGlow: '#ffdcd6', pupilCore: '#12060a', pupilEdge: '#2a0e14', lidShade: '#0c0406', glow: '#ee9a8c', glowOpacity: 0.22 },
    },
    grove: {
      label: 'Grove',
      dark: { irisTop: '#12302a', irisMid: '#4f9a7a', irisBottom: '#d8f8e4', irisGlow: '#f4fff8', pupilCore: '#06120e', pupilEdge: '#12261f', lidShade: '#040c09', glow: '#a8f0c8', glowOpacity: 0.5 },
      day: { irisTop: '#0b1d17', irisMid: '#2f6a52', irisBottom: '#9fd6b6', irisGlow: '#dcf5e6', pupilCore: '#050d0a', pupilEdge: '#10201a', lidShade: '#030806', glow: '#8fd6ae', glowOpacity: 0.22 },
    },
  };

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ss = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const f = (n) => Math.round(n * 100) / 100;

  // Closed Catmull-Rom spline through the points, as cubic Béziers.
  function smooth(pts) {
    const n = pts.length;
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
    }
    return d + 'Z';
  }

  // Tapered stroke as a filled outline; normals point away from `c`.
  function ribbon(pts, wOut, wIn, c) {
    const outer = [], inner = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)];
      let nx = a[1] - b[1], ny = b[0] - a[0];
      const len = Math.hypot(nx, ny) || 1;
      nx /= len; ny /= len;
      if (nx * (pts[i][0] - c[0]) + ny * (pts[i][1] - c[1]) < 0) { nx = -nx; ny = -ny; }
      outer.push([pts[i][0] + nx * wOut[i], pts[i][1] + ny * wOut[i]]);
      inner.push([pts[i][0] - nx * wIn[i], pts[i][1] - ny * wIn[i]]);
    }
    return smooth(outer.concat(inner.reverse().slice(1, -1)));
  }

  // side: -1 left eye, +1 right eye. Local u runs -1 (inner, nose side) to +1 (outer).
  function eyeShape(p, side, lod) {
    const cx = side * EYE_X;
    const open = clamp(p.open * (1 - p.blink), 0, 1);
    const yC = lerp(6, -RY - 1.5, open);
    const arch = lerp(-2.5, 5 * p.lidArch, open);
    const yL = lerp(RY + 3, 3, p.lowerLift);
    const meet = ss(0, 0.4, open);
    const top = [], bot = [], ts = [];
    for (let i = 0; i < N; i++) {
      const u = -Math.cos(Math.PI * i / (N - 1));
      const h = RY * Math.sqrt(Math.max(0, 1 - u * u));
      const lid = clamp(yC + arch * u * u - p.lidTilt * 2.5 * u, -h, h);
      const b = lerp(lid, Math.min(yL + 6 * u * u, h), meet);
      const x = cx + side * u * RX;
      top.push([x, Math.min(lid, b)]);
      bot.push([x, b]);
      ts.push((u + 1) / 2);
    }

    const base = 1.2 * p.lash * (lod === 'rest' ? 1.35 : 1);
    const wOut = ts.map((t) => base * (0.5 + 1.3 * Math.pow(t, 1.6)) * ss(0, 0.12, t) * ss(1, 0.84, t));
    const lash = ribbon(top, wOut, wOut.map((w) => w * 0.3), [cx, 12]);

    const k = ts.findIndex((t) => t >= 0.86);
    const s0 = top[k], dy = lerp(1, -1.1, open) * p.lash, reach = 2.6 * p.lash;
    const fp = [], fw = [];
    for (let i = 0; i <= 10; i++) {
      const s = i / 10;
      const qx = 2 * (1 - s) * s * (side * reach * 0.55) + s * s * (side * reach);
      const qy = 2 * (1 - s) * s * 0.2 + s * s * dy;
      fp.push([s0[0] + qx, s0[1] + qy]);
      fw.push(wOut[k] * 0.6 * Math.pow(1 - s, 1.5));
    }
    const flick = ribbon(fp, fw.map((w) => w * 0.5), fw.map((w) => w * 0.5), [cx, 12]);

    let lower = '';
    if (lod === 'full') {
      const idx = ts.map((_, i) => i).filter((i) => ts[i] >= 0.5 && ts[i] <= 0.98);
      const w = idx.map((i) => 0.7 * p.lash * ss(0.15, 0.5, open) * ss(0.5, 0.66, ts[i]) * ss(0.98, 0.86, ts[i]));
      lower = ribbon(idx.map((i) => bot[i]), w, w.map((x) => x * 0.2), [cx, -12]);
    }

    return { cx, open, aperture: smooth(top.concat(bot.slice(1, -1).reverse())), lash, flick, lower };
  }

  function browShape(p, side, lod) {
    const cx = side * EYE_X;
    const by = -RY - 10.5 - p.browLift * 4 + p.blink * 0.8;
    const pts = [], w = [];
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const y = by - p.browArch * 2.2 * Math.sin(Math.PI * Math.pow(u, 0.85)) - p.browTilt * (3.2 * (1 - u) - 1.2 * u);
      pts.push([cx + side * lerp(-7, 12, u), y]);
      w.push(0.8 * (1 - 0.4 * u) * ss(0, 0.14, u) * ss(1, 0.7, u) * (lod === 'rest' ? 1.3 : 1));
    }
    return ribbon(pts, w, w, [cx, 0]);
  }

  function render(params, opts) {
    const p = Object.assign({}, NEUTRAL, params);
    const o = Object.assign({ mode: 'dark', tint: 'lantern', lod: 'full', id: 'wisp', only: null }, opts);
    const m = MODES[o.mode], c = TINTS[o.tint][o.mode], id = o.id, full = o.lod === 'full';
    const show = (layer) => !o.only || o.only === layer;
    const gx = p.gazeX, gy = p.gazeY;

    let defs = `<linearGradient id="${id}-iris" gradientUnits="userSpaceOnUse" x1="0" y1="${-RY}" x2="0" y2="${RY}">`
      + `<stop offset=".1" stop-color="${c.irisTop}"/><stop offset=".55" stop-color="${c.irisMid}"/><stop offset=".95" stop-color="${c.irisBottom}"/></linearGradient>`
      + `<radialGradient id="${id}-iglow"><stop offset="0" stop-color="${c.irisGlow}" stop-opacity=".9"/><stop offset="1" stop-color="${c.irisGlow}" stop-opacity="0"/></radialGradient>`
      + `<radialGradient id="${id}-pupil" cx=".5" cy=".42" r=".62"><stop offset="0" stop-color="${c.pupilCore}"/><stop offset="1" stop-color="${c.pupilEdge}"/></radialGradient>`
      + `<filter id="${id}-bloom" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="5"/></filter>`
      + `<filter id="${id}-soft" x="-.5" y="-.5" width="2" height="2"><feGaussianBlur stdDeviation="1.4"/></filter>`;

    let eyes = '', brows = '';
    for (const side of [-1, 1]) {
      const e = eyeShape(p, side, o.lod), name = side < 0 ? 'left' : 'right';
      defs += `<clipPath id="${id}-ap-${name}"><path d="${e.aperture}"/></clipPath>`;

      let inner = '';
      if (show('iris')) {
        inner += `<g data-part="iris"><ellipse cx="${e.cx}" cy="0" rx="${RX + 1}" ry="${RY + 1}" fill="url(#${id}-iris)"/>`
          + `<ellipse cx="${f(e.cx + gx * 1.2)}" cy="8.5" rx="8" ry="6" fill="url(#${id}-iglow)"/></g>`;
      }
      if (show('pupil')) {
        const rx = 3.9 * p.pupil, ry = 6.4 * p.pupil;
        inner += `<g data-part="pupil" transform="translate(${f(gx * 2.6)} ${f(gy * 2.4)})">`
          + `<ellipse cx="${e.cx}" cy="0.5" rx="${f(rx)}" ry="${f(ry)}" fill="url(#${id}-pupil)"/></g>`;
      }
      if (show('lidShade') && full) {
        inner += `<path data-part="lid-shade" d="${e.lash}" transform="translate(0 1.4)" fill="${c.lidShade}" opacity=".55" filter="url(#${id}-soft)"/>`;
      }
      if (show('catchlights')) {
        const mx = e.cx - 3.4, my = -5.6;
        inner += `<g data-part="catchlights" fill="${m.catch}" transform="translate(${f(gx)} ${f(gy * 0.9)})">`
          + `<ellipse cx="${mx}" cy="${my}" rx="3" ry="3.8" transform="rotate(-28 ${mx} ${my})"/>`
          + (full ? `<circle cx="${e.cx + 3.6}" cy="5.4" r="1.3" opacity=".9"/>` : '') + '</g>';
      }

      let eye = '';
      if (show('glow')) {
        eye += `<ellipse data-part="glow" cx="${e.cx}" cy="1" rx="15" ry="18" fill="${c.glow}" opacity="${f(c.glowOpacity * p.glow * (0.1 + 0.9 * e.open))}" filter="url(#${id}-bloom)"/>`;
      }
      if (inner) eye += `<g clip-path="url(#${id}-ap-${name})">${inner}</g>`;
      if (show('lash')) {
        eye += `<g data-part="lash" fill="${m.ink}" opacity="${m.inkOpacity}"><path d="${e.lash}"/><path d="${e.flick}"/></g>`;
      }
      if (show('lowerLine') && e.lower) {
        eye += `<path data-part="lower-line" d="${e.lower}" fill="${m.ink}" opacity=".35"/>`;
      }
      eyes += `<g data-part="eye-${name}">${eye}</g>`;

      if (show('brow')) {
        brows += `<path data-part="brow-${name}" d="${browShape(p, side, o.lod)}" fill="${m.ink}" opacity="${f(m.inkOpacity * 0.88)}"/>`;
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX}" overflow="visible" role="img" aria-label="Wisp">`
      + `<defs>${defs}</defs>`
      + `<g data-part="eyes" transform="translate(${f(gx * 1.2)} ${f(gy * 0.9)})">${eyes}</g>`
      + `<g data-part="brows" transform="translate(${f(gx * 1.5)} ${f(gy * 1.1)})">${brows}</g></svg>`;
  }

  const api = { NEUTRAL, RANGES, LAYERS, TINTS, MODES, render };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WispRig = api;
})(typeof window !== 'undefined' ? window : globalThis);
