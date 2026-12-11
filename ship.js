// Local z is measured from the ship's centerline. Positive z is the port side.
export function buildShip(g) {
  const p = (x, y, z) => [x, y, z - 63];
  const box = (x, y, z, w, h, d, color, mat = 5) =>
    g.box(p(x, y, z), [w, h, d], color, mat);
  const beam = (a, b, w, color, mat = 0, d = w) =>
    g.beam(p(...a), p(...b), w, color, mat, d);
  const rod = (x, y, z, h, r, color, mat = 0) =>
    g.rod(p(x, y, z), p(x, y + h, z), r, color, mat);
  const quad = (a, b, c, d, color, mat = 5) =>
    g.quad(p(...a), p(...b), p(...c), p(...d), color, mat);
  const lamp = (x, y, z, color, size = 2, intensity = 1, blink = false) => {
    box(x, y, z, .28, .19, .29, color, 1);
    g.glow(p(x - .08, y, z+.16), color, size*1.48, intensity*1.25, blink);
    g.glow(p(x - .08, y, z+.16), color, size*3.1, intensity*.25, blink);
  };

  const white = '#d6d6c8', rail = '#b3b6ad', navy = '#203245', red = '#a23b29';
  const iron = '#30383d', black = '#111b21', deck = '#525b57', yellow = '#ebaf47';
  const warm = '#ffb85b', cool = '#bde6ff', signal = '#ff3922';

  // The hull is lofted through sections at each change in deck profile.
  // [deck x, half beam, sheer height, aft rake at waterline, loss of beam]
  const stations = [
    [19, 0, 7.1, 4.1, 0], [20.5, 1.78, 6.98, 3.5, .75],
    [23.2, 3.92, 6.74, 2.72, 1.27], [28.8, 6.72, 6.32, 1.25, 1.05],
    [31.9, 7.55, 6.12, .62, .73], [32.05, 7.58, 4.25, .58, .7],
    [34.5, 7.93, 4.25, .18, .32], [37, 8, 4.25, 0, .08],
    [44, 8, 4.25, 0, 0], [68, 8, 4.25, 0, 0], [93, 8, 4.25, 0, .04],
    [100, 7.86, 4.25, -.3, .36], [104, 7.23, 4.25, -.78, .89],
    [106, 5.75, 4.25, -1.28, 1.35]
  ];
  const sections = stations.map(([x, z, y, rake, flare]) => [
    [x + rake, -3.7, (z - flare) * .92],
    [x + rake, -1.2, z - flare],
    [x + .75 * rake, -.38, z - .75 * flare],
    [x + .69 * rake, -.19, z - .69 * flare],
    [x + .22 * rake, 1.85, z - .22 * flare],
    [x + .08 * rake, y - 1.06, z - .08 * flare],
    [x, y - .14, z], [x, y, z]
  ]);
  const plating = ['#783428', red, '#202529', navy, '#24384a', navy, '#b2b4a8'];
  const mirror = ([x, y, z]) => [x, y, -z];
  for (let i = 1; i < sections.length; ++i) {
    const a = sections[i - 1], b = sections[i];
    plating.forEach((color, j) => {
      quad(a[j], b[j], b[j+1], a[j+1], color);
      quad(mirror(b[j]), mirror(a[j]), mirror(a[j+1]), mirror(b[j+1]), color);
    });
    quad(a[7], b[7], mirror(b[7]), mirror(a[7]), deck);
  }
  const stern = sections.at(-1);
  plating.forEach((color, j) =>
    quad(stern[j], mirror(stern[j]), mirror(stern[j+1]), stern[j+1], color));

  // Name and load line markings. The bow inscription follows the angled plating.
  g.text(p(50, 2.08, 8.025), 'ASTRA', 15, 2.18, '#c3cbc9');
  g.text(p(26.3, 4.6, 5.34), 'VESPER', 4.95, .76, white, -Math.atan(.515));
  for (const x of [36.5, 61, 94]) {
    for (let i = 0; i < 10; ++i)
      box(x, -.66 + i * .24, 8.02, i % 3 ? .18 : .36, .068, .028, white);
    box(x, 2.85, 8.02, .79, .08, .028, white);
  }
  // Raised hawse pipe, anchor shank and flukes.
  g.rod(p(22.08, 4.62, 2.2), p(21.86, 4.62, 2.82), .58, iron, 0, 10);
  g.rod(p(21.86, 4.62, 2.82), p(21.81, 4.62, 2.88), .41, black, 0, 10);
  beam([21.85, 4.7, 2.96], [22.65, 3.02, 2.62], .22, iron);
  beam([22.07, 3.62, 2.15], [22.65, 2.97, 2.63], .25, iron);
  beam([22.65, 2.97, 2.63], [23.38, 3.58, 3.22], .25, iron);

  function handrail(a, b, spacing = 2.05, height = .91) {
    const n = Math.ceil(Math.hypot(b[0]-a[0], b[2]-a[2]) / spacing);
    const up = ([x,y,z], h) => [x, y+h, z];
    for (const h of [height * .48, height]) beam(up(a,h), up(b,h), .051, rail);
    for (let j = 0; j < n; ++j) {
      const point = a.map((v, k) => v + (b[k] - v) * j / n);
      beam(point, up(point, height), .06, rail);
    }
  }
  for (let i = 1; i < sections.length; ++i) {
    if (i === 5) continue;
    const a = sections[i-1][7], b = sections[i][7];
    handrail(a, b);
    if (i < 5 || i > 11) handrail(mirror(a), mirror(b));
  }
  handrail(stern[7], mirror(stern[7]));
  // Mooring lines leading aft and out to the quay.
  for (const [start, end] of [
    [[23, 7.1, -3.3], [10, .58, -15]], [[25, 6.9, -4], [11, .58, -15]],
    [[104, 4.6, -6.4], [116, .58, -15]]
  ]) {
    const mid = start.map((v,i) => (v + end[i]) / 2);
    mid[1] -= .72;
    beam(start, mid, .097, rail);
    beam(mid, end, .097, rail);
  }
  for (const s of [-1, 1]) {
    for (const x of [24, 25, 30, 31]) rod(x, x < 26 ? 6.4 : 6.16, s * (x < 26 ? 3 : 6), .86, .22, iron);
    g.rod(p(28.1, 7.1, s*1.3), p(28.1, 7.1, s*3.8), .68, iron);
    for (const z of [1.35, 3.76])
      g.rod(p(28.1, 7.1, s*z), p(28.1, 7.1, s*(z+.12)), .89, yellow);
    beam([22.5, 11.86, 0], [27.45, 6.45, s*4.76], .046, iron);
    beam([22.5, 11.86, 0], [19.35, 7.23, s*.23], .046, iron);
  }
  rod(22.5, 6.45, 0, 6.18, .11, white);
  beam([22.5, 10.8, -1.56], [22.5, 10.8, 1.56], .11, white);
  lamp(22.5, 12.65, 0, warm, 2.2);
  lamp(22.4, 10.68, 1.48, cool, 2.7);

  // Build the cargo manifest by bay and row. Only add hardware to exposed ends.
  const paint = ['#903b2d','#c75831','#315a75','#a9b1aa','#2f6263','#b48939',
    '#883332','#264366','#426863','#a24436','#223748','#687f8e'];
  const stacks = [
    [1,2,2,2,2,1], [2,2,3,3,3,2], [2,3,3,3,3,3],
    [3,3,3,3,2,2], [2,3,3,3,3,3], [2,2,2,2,2,1],
    [3,3,3,3,3,2], [3,3,3,3,3,3], [2,2,2,2,2,2]
  ];
  stacks.forEach((rows, bay) => {
    const x = bay < 5 ? 35.22 + 6.19 * bay : 78.47 + 6.19 * (bay-5);
    rows.forEach((count, row) => {
      const z = (row - 2.5) * 2.46;
      for (let level = 0; level < count; ++level) {
        const y = 5.6 + level * 2.51;
        const color = paint[(bay*11 + row*7 + level*3 + bay*level*2 + row*bay) % paint.length];
        box(x, y, z, 6.05, 2.43, 2.37, color, 6);
        if (row === 5 || level >= rows[row+1]) {
          for (const edge of [-1, 1]) {
            box(x + edge*2.96, y, z+1.19, .13, 2.46, .09, color);
            box(x, y+edge*1.166, z+1.19, 6, .1, .09, color);
          }
          box(x-2.35, y+.7, z+1.25, .77, .27, .02, rail);
        }
        if (bay === 0 || bay === 5 || level >= stacks[bay-1][row]) {
          box(x-3.04, y, z, .04, 2.41, .062, iron);
          for (const edge of [-1, 1]) {
            box(x-3.064, y, z+edge*.49, .065, 2.29, .061, rail);
            box(x-3.056, y+edge*1.16, z, .09, .113, 2.4, color);
          }
        }
      }
    });
  });
  for (const x of [32, 38.33, 50.67, 63.08, 75.39, 87.8, 100.24]) {
    box(x, 5.95, 7.72, .135, 3.46, .14, rail);
    box(x, 7.68, 7.89, .42, .13, .61, iron);
    lamp(x, 7.54, 8.13, x > 63 ? cool : warm, 2.6, .8);
  }

  // Accommodation block, walkways and the projecting wheelhouse.
  box(67.84, 8.48, 0, 8.45, 8.48, 11.75, white);
  for (let level = 0; level < 3; ++level) {
    const y = 4.34 + level*2.77;
    box(67.82, y, 0, 8.85, .22, 13.88, rail);
    handrail([63.44, y+.11, 6.89], [72.26, y+.11, 6.89], 1.5);
    for (let k = 0; k < 6; ++k) {
      const lit = (k + level*3) % 5 < 2;
      box(64.42+k*1.14, y+1.58, 5.91, .67, .74, .094, lit ? warm : black, lit ? 1 : 4);
    }
    box(71.44, y+1.18, 5.94, .95, 2.12, .12, deck);
    for (const x of [63.54, 66.4, 69.2, 72.12]) box(x, y+1.4, 6.82, .102, 2.75, .102, white);
    beam([64.25, y+.11, 7.21], [67.3, y+2.88, 7.21], .74, iron, 0, .22);
    beam([64.25, y+.98, 7.6], [67.3, y+3.75, 7.6], .062, rail);
  }
  box(66.52, 12.77, 0, 9.15, .39, 15.72, white);
  box(65.88, 14.22, 0, 7.34, 2.7, 13.91, white);
  box(65.86, 15.66, 0, 8.16, .22, 14.88, rail);
  box(65.87, 14.61, 0, 7.56, 1.12, 14.01, black);
  for (let j = 0; j < 12; ++j) {
    const color = [cool, '#8495ae', black, warm, '#8baaba', black][j % 6];
    box(62.059, 14.63, -6.24+j*1.13, .1, .94, .92, color, color === black ? 4 : 1);
  }
  for (let j = 0; j < 6; ++j)
    box(62.79+j*1.22, 14.63, 7.016, 1, .94, .096, j === 2 ? warm : cool, 1);
  handrail([61.96, 12.96, 7.8], [71.09, 12.96, 7.8], 1.65);
  handrail([61.96, 12.96, -7.8], [61.96, 12.96, 7.8], 1.65);
  lamp(62.08, 13.37, 7.84, signal, 3.2);
  lamp(70.91, 12.58, 7.83, cool, 4.5);
  lamp(61.99, 15.56, -4.85, warm, 2);

  // Enclosed survival craft and davits.
  const rescue = '#ec6125';
  box(70.96, 8.55, 7.61, 4.88, 1.33, 1.72, rescue);
  box(71.43, 9.36, 7.61, 2.19, .58, 1.5, rescue);
  box(71.37, 9.44, 8.39, 1.56, .28, .05, black);
  for (const s of [-1,1]) {
    beam([70.96+s*2, 7.94, 7.61], [70.96+s*3.14, 9.12, 7.61], 1.64, rescue, 5, .5);
    const x = 70.96+s*1.86;
    beam([x, 7.04, 6.46], [x, 10.82, 7.62], .22, white);
    beam([x, 10.82, 7.62], [x, 8.73, 7.62], .05, iron);
  }

  // Exhaust stack, radar platforms, stays and antennas.
  box(72.49, 10.31, -1.05, 3.86, 11.82, 5.36, red);
  box(72.49, 14.87, -1.05, 3.92, .58, 5.43, white);
  box(72.49, 16.88, -1.05, 3.99, 1.55, 5.5, black);
  for (const z of [-2.62, -.99, .64]) rod(72.98, 17.5, z, .96, .48, iron);
  for (const x of [64.7, 66.5]) {
    beam([x, 15.67, -.93], [65.65, 21.83, 0], .16, white);
    beam([x, 15.67, .93], [65.65, 21.83, 0], .16, white);
  }
  for (const s of [-1, 1]) {
    rod(67.65, 15.7, s*4.72, .9, .21, rail);
    rod(67.65, 16.6, s*4.72, 1.04, .58, white);
    rod(63.52, 15.7, s*5.91, s > 0 ? 4.39 : 3.2, .047, iron);
    beam([65.65, 21.68, 0], [68.6, 15.74, s*6.78], .039, iron);
    beam([65.65, 21.68, 0], [62.1, 15.74, s*5.7], .039, iron);
  }
  box(65.65, 17.94, 0, 2.82, .16, 6.82, rail);
  box(65.65, 20.4, 0, 1.42, .18, 4.93, white);
  rod(65.65, 20.48, 0, 3.14, .097, white);
  rod(65.65, 20.48, -1.64, .81, .22, rail);
  box(65.65, 21.3, -1.64, 3.14, .26, .39, white);
  lamp(65.65, 23.63, 0, signal, 2.78, 1, true);
  lamp(65.65, 20.6, 2.34, warm, 2.3);
}
