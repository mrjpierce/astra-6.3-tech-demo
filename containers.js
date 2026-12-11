import {randomSequence} from './geometry.js';

// Dimensions in metres for standard dry freight boxes.
const WIDTH = 2.438, HEIGHT = 2.591, SHORT = 6.058, LONG = 12.192;
const steel = '#9ba7aa', seal = '#1c2326', ivory = '#efeee0', hazard = '#efb52f';
const lines = [
  // Paint, stencil, shipping line, owner code.
  ['#bd492e', ivory, 'MERIDIAN', 'MDLU'],
  ['#236c74', ivory, 'TIDAL', 'TDCU'],
  ['#264965', ivory, 'NORD', 'NFSU'],
  ['#bfbcb0', '#18446a', 'VELA', 'VLCU'],
  ['#99342b', ivory, 'NORD', 'NFSU'],
  ['#385b55', ivory, 'TIDAL', 'TDCU'],
  ['#be7738', '#1d303c', 'VELA', 'VLCU'],
  ['#41546b', ivory, 'MERIDIAN', 'MDLU']
];

function shade(hex, factor) {
  return '#' + hex.slice(1).match(/../g).map(channel =>
    Math.min(255, Math.round(parseInt(channel, 16) * factor)).toString(16).padStart(2, '0')
  ).join('');
}

export function buildContainers(g) {
  const random = randomSequence(6192);

  function stack(right, front, length, paints, detail, across = false) {
    const x = right - (across ? length : WIDTH) / 2;
    const z = front - (across ? WIDTH : length) / 2;
    paints.forEach((paint, tier) => {
      container(x, tier * (HEIGHT + 0.026) + 0.018, z, length, across, paint, detail);
    });
  }

  function container(cx, cy, cz, length, across, paint, detail) {
    const [base, ink, brand, prefix] = lines[paint];
    const body = shade(base, 0.89 + random() * 0.21);
    if (!detail) {
      g.box([cx, cy + HEIGHT / 2, cz],
        across ? [length, HEIGHT, WIDTH] : [WIDTH, HEIGHT, length], body, 6);
      return;
    }

    const rim = shade(body, 0.82), dark = shade(body, 0.51), light = shade(body, 1.09);
    const serial = String(Math.floor(100000 + random() * 899999));
    const number = prefix + ' ' + serial + ' ' + Math.floor(random() * 10);
    const type = length === LONG ? '42G1' : '22G1';
    const w = WIDTH / 2, h = HEIGHT, d = length / 2;
    // Local +Z is the door end. Rotate the long axis across the lane for some rows.
    const point = (x, y, z) => across ? [cx - z, cy + y, cz + x] : [cx + x, cy + y, cz + z];
    const box = (x, y, z, a, b, c, color, mat = 5) =>
      g.box(point(x, y, z), across ? [c, b, a] : [a, b, c], color, mat);
    const rod = (x, y, z, height, radius, color) =>
      g.rod(point(x, y - height / 2, z), point(x, y + height / 2, z), radius, color, 0, 8);
    const quad = (a, b, c, e, color) => g.quad(point(...a), point(...b), point(...c), point(...e), color, 5);
    const faceText = (x, y, z, label, width, height, color) =>
      g.text(point(x, y, z), label, width, height, color, across ? -Math.PI / 2 : 0);
    const sideText = (y, z, label, width, height, color) =>
      g.text(point(1.192, y, z), label, width, height, color, across ? 0 : Math.PI / 2);

    // Pressed side panel. Each flute has a flat back, two raked edges and a flat crest.
    box(-0.025, h / 2, -0.036, 2.33, h - 0.11, length - 0.13, body, 6);
    const flutes = Math.round((length - 0.31) / 0.26);
    const pitch = (length - 0.31) / flutes;
    const profile = [[0, 1.145], [0.30, 1.145], [0.48, 1.188], [0.82, 1.188], [1, 1.145]];
    for (let i = 0; i < flutes; ++i) {
      const start = -d + 0.155 + i * pitch;
      for (let j = 0; j < 4; ++j) {
        const [u, a] = profile[j], [v, b] = profile[j + 1];
        const z0 = start + u * pitch, z1 = start + v * pitch;
        quad([a, 0.086, z0], [a, h - 0.05, z0], [b, h - 0.05, z1], [b, 0.086, z1],
          j === 0 ? rim : j === 2 ? light : body);
      }
      if (detail === 3 && random() < 0.52) {
        const z = start + pitch * 0.64;
        g.tri(point(1.189, h - 0.075, z - 0.022), point(1.189, h - 0.075, z + 0.022),
          point(1.189, h - 0.22 - random() * 0.59, z + 0.009), shade(body, 0.72), 5);
      }
    }

    // Welded rails, corner posts and twist-lock sockets.
    for (const end of [-1, 1]) {
      box(end * (w - 0.067), h / 2, d - 0.066, 0.128, h - 0.04, 0.124, rim);
      box(end * (w - 0.063), h / 2, -d + 0.072, 0.12, h - 0.04, 0.14, rim);
    }
    for (const top of [false, true]) {
      const y = top ? h - 0.043 : 0.058;
      const thickness = top ? 0.08 : 0.108;
      box(0, y, 0, WIDTH - 0.028, thickness, length - 0.028, rim);
      box(w - 0.016, y, 0, 0.024, thickness, length - 0.27, light);
      for (const end of [-1, 1]) {
        const ey = top ? h - 0.059 : 0.059;
        const ez = end * (d - 0.09);
        box(w - 0.081, ey, ez, 0.162, 0.118, 0.18, dark, 0);
        if (detail >= 2) {
          box(-w + 0.081, ey, ez, 0.162, 0.118, 0.18, dark, 0);
          box(w + 0.001, ey, ez, 0.003, 0.052, 0.067, seal, 3);
          box(w - 0.081, ey, end * (d + 0.001), 0.067, 0.052, 0.003, seal, 3);
          box(w - 0.002, y, end * (d - 0.29), 0.006, 0.038, 0.18, hazard);
        }
      }
    }

    // Painted line emblem and owner number, independent of the camera.
    const signZ = length === LONG ? 0.85 : 0.1;
    const signY = paint % 2 ? 1.63 : 1.49;
    const signWidth = Math.min(brand.length * 0.49, 3.4);
    sideText(signY, signZ - 0.42, brand, signWidth, 0.61, ink);
    const startZ = signZ + signWidth / 2 - 0.27;
    for (let i = 0; i < 3; i++) {
      const y = signY + 0.17 - 0.17 * i;
      const u = startZ + 0.18 * i;
      const stretch = brand === 'MERIDIAN' ? 0.68 - 0.1 * i : 0.47;
      quad([1.192, y, u], [1.192, y + 0.126, u - 0.13],
        [1.192, y + 0.126, u - 0.13 + stretch], [1.192, y, u + stretch], ink);
    }
    if (detail >= 2) {
      sideText(2.312, d - 0.78, number, 1.105, 0.124, ink);
      sideText(2.143, d - 0.43, type, 0.35, 0.105, ink);
      for (const s of [-1, 1]) {
        box(1.216, 0.056, s * 1.025, 0.005, 0.072, 0.352, seal, 3);
        box(1.22, 0.099, s * 1.025, 0.006, 0.01, 0.382, steel, 0);
      }
    }

    if (across) {
      // Closed rear panel on the aisle side of crosswise units.
      box(0, h / 2, -d + 0.034, WIDTH - 0.18, h - 0.18, 0.045, body);
      for (let i = -4; i <= 4; i++)
        box(i * 0.238, h / 2, -d + 0.01, 0.126, h - 0.2, 0.038, rim);
      return;
    }

    box(0, h / 2, d - 0.093, 2.212, h - 0.18, 0.035, seal, 3);
    for (const s of [-1, 1]) {
      const mid = 0.55 * s;
      box(mid, h / 2, d - 0.084, 1.063, h - 0.263, 0.035, body);
      // Embossed horizontal ribs with mitred ends on both door leaves.
      for (let i = 0; i < 4; i++) {
        const y = 0.48 + 0.579 * i;
        const ring = (a, b, z) => [[mid - a, y - b, z], [mid + a, y - b, z],
          [mid + a, y + b, z], [mid - a, y + b, z]];
        const outer = ring(0.488, 0.179, d - 0.066), inner = ring(0.44, 0.13, d - 0.047);
        quad(...inner, body);
        for (let j = 0; j < 4; j++) {
          const k = (j + 1) % 4;
          quad(outer[j], outer[k], inner[k], inner[j], j === 0 ? rim : body);
        }
      }
      for (const offset of [0.193, 0.949]) {
        const x = offset * s;
        if (detail >= 2) rod(x, h / 2, d - 0.023, h - 0.13, 0.017, steel);
        else box(x, h / 2, d - 0.023, 0.036, h - 0.13, 0.037, steel, 0);
        if (detail < 2) continue;
        for (const y of [0.111, 0.626, 1.394, 2.408]) {
          box(x, y, d - 0.03, 0.092, 0.065, 0.075, steel, 0);
          if (detail === 3) box(x, y, d + 0.008, 0.065, 0.032, 0.006, '#64747c', 0);
        }
        const dx = offset < 0.5 ? s : -s;
        const y = offset < 0.5 ? 0.816 : 0.756;
        box(x + dx * 0.16, y, d + 0.015, 0.34, 0.049, 0.021, steel, 0);
        box(x + dx * 0.26, y, d - 0.018, 0.057, 0.121, 0.12, '#78848a', 0);
        if (detail === 3) {
          box(x + dx * 0.26, y - 0.016, d + 0.046, 0.021, 0.033, 0.013, seal, 3);
          box(x, y, d + 0.004, 0.059, 0.061, 0.067, '#626e73', 0);
          box(x, 0.044, d - 0.003, 0.079, 0.071, 0.038, steel, 0);
          box(x, h - 0.056, d - 0.003, 0.079, 0.081, 0.038, steel, 0);
        }
      }
      if (detail >= 2) {
        for (const y of [0.313, 0.913, 1.652, 2.275]) {
          box(1.051 * s, y, d - 0.023, 0.196, 0.084, 0.068, rim);
          rod(1.102 * s, y, d + 0.013, 0.133, 0.025, steel);
          if (detail === 3) {
            box(1.035 * s, y, d + 0.011, 0.025, 0.026, 0.013, steel, 0);
            box(1.177 * s, y, d + 0.001, 0.041, 0.141, 0.015, dark);
          }
        }
      }
    }

    faceText(0.568, 2.24, d - 0.044, number, 0.67, 0.1, ink);
    faceText(-0.565, 2.215, d - 0.044, brand, 0.67, 0.14, ink);
    if (detail < 2) return;

    // Registration plate, load ratings and inspection labels.
    faceText(0.75, 2.134, d - 0.043, type, 0.23, 0.075, ink);
    const tare = length === LONG ? 3750 : 2230;
    const ratings = ['MAX  30480 KG', 'TARE  ' + tare + ' KG', 'NET  ' + (30480 - tare) + ' KG'];
    ratings.forEach((line, i) => faceText(0.553, 1.739 - i * 0.09, d - 0.044, line, 0.54, 0.062, ink));
    box(-0.573, 0.481, d - 0.042, 0.514, 0.209, 0.013, steel, 0);
    box(-0.575, 0.483, d - 0.033, 0.473, 0.171, 0.007, seal, 3);
    faceText(-0.575, 0.536, d - 0.027, 'CSC SAFETY APPROVAL', 0.415, 0.033, ivory);
    for (let i = 0; i < 4; i++)
      box(-0.615, 0.496 - i * 0.022, d - 0.027, 0.32 + 0.05 * random(), 0.009, 0.005, steel, 0);
    box(0.59, 1.049, d - 0.043, 0.282, 0.18, 0.01, hazard);
    faceText(0.59, 1.088, d - 0.036, 'CAUTION', 0.24, 0.056, seal);
    faceText(0.59, 1.012, d - 0.036, 'HEAVY', 0.18, 0.047, seal);
    box(-0.552, 1.08, d - 0.041, 0.26, 0.189, 0.013, ivory);
    if (detail < 3) return;

    for (let i = 0; i < 18; i++)
      box(-0.658 + i * 0.012, 1.099, d - 0.033, 0.002 + random() * 0.007, 0.11, 0.004, seal, 3);
    faceText(-0.552, 1.013, d - 0.032, serial, 0.147, 0.03, seal);
    // Rust collects around the welds and runs down from the top lip.
    for (let i = 0; i < 84; i++) {
      const x = random() * 2.16 - 1.08;
      const y = random() > 0.5 ? h - 0.086 : 0.113;
      const sign = y > 1 ? -1 : 1;
      const z = d - 0.043, dx = 0.004 + random() * 0.019;
      g.tri(point(x - sign * dx, y, z), point(x + sign * dx, y, z),
        point(x, y + sign * (0.04 + 0.19 * random() ** 3), z),
        random() > 0.8 ? '#78402a' : shade(body, 0.63), 5);
    }
  }

  stack(-8.04, 3.8, SHORT, [0, 1], 3);
  stack(-10.64, 3.8, SHORT, [2, 4], 2);
  stack(-13.22, 3.8, SHORT, [3, 1, 2], 1);
  stack(-8.32, -6.8, LONG, [2, 4, 3], 2);
  stack(-10.92, -6.8, LONG, [5, 7], 1);
  stack(-8.07, -21.1, LONG, [6], 2, true);
  stack(-8.07, -24.4, LONG, [4, 2], 1, true);
  stack(-8.97, -30.0, SHORT, [1, 3], 1);
  stack(-8.12, -36.6, LONG, [4, 2, 5], 1);
  stack(-8.44, -53.9, SHORT, [7, 0], 1, true);

  // Bulk storage farther into the terminal uses shader-generated fluting.
  function fill(right, front, rows, tiers, length = LONG) {
    for (let row = 0; row < rows; row++) {
      const count = 1 + Math.floor(random() * tiers);
      const paint = Array.from({length: count}, () => Math.floor(random() * lines.length));
      stack(right - 2.62 * row, front, length, paint, 0);
    }
  }
  fill(-15.84, 3.8, 11, 3, SHORT);
  fill(-13.54, -6.8, 12, 3);
  fill(-21.12, -21.4, 8, 2, SHORT);
  fill(-11.65, -30, 12, 3, SHORT);
  fill(-10.77, -36.6, 13, 3);
  fill(-15.41, -53.9, 11, 2);
  fill(-8.11, -60.1, 2, 3);
  fill(-8.7, -73.4, 13, 3);
}
