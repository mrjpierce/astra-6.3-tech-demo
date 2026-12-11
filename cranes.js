// Ship-to-shore cranes. In crane space +Z points outboard along the boom.
export function buildCranes(g) {
  const white = '#ece8d6', shadow = '#434b4d', wire = '#303538';
  const zinc = '#929c9c', orange = '#ff991e', black = '#172121';
  const degrees = Math.PI / 180;

  function crane(x, z, scale, yaw, lift, red, detail, trolleyAt, number) {
    const angle = yaw * degrees;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const rot = lift * degrees;
    const point = ([u, h, v]) => [
      x + scale * (u * cos + v * sin),
      scale * h,
      z + scale * (v * cos - u * sin)
    ];
    function box(p, size, color = red, mat = 5) {
      g.box(point(p), size.map(d => d * scale), color, mat, angle);
    }
    function span(a, b, width, color = red, depth = width, mat = 5) {
      g.beam(point(a), point(b), width * scale, color, mat, depth * scale);
    }
    function pulley(a, b, r, color) {
      g.rod(point(a), point(b), r * scale, color, 0, 10);
    }
    function beacon(p) {
      const [u,h,v] = p;
      box([u,h-.32,v], [.2,.57,.2], shadow);
      box(p, [.25,.32,.25], '#ff1d0d', 1);
      g.glow(point(p), '#ff210c', 2.9, 1.25, true);
    }
    function flood([u,h,v], warm = false) {
      box([u,h+.21,v], [1.05,.32,.63], shadow);
      const tint = warm ? '#ffb363' : '#c3ebff';
      box([u,h,v], [.94,.22,.54], tint, 1);
      g.glow(point([u,h-.13,v]), tint, 4.2, .84);
    }

    // Rail bogies, portal legs and the clearance for trucks under the crane.
    for (const k of [-1, 1]) {
      const foot = 5.3 * k;
      for (const v of [0, -17]) {
        box([foot,1.1,v], [6.8,1.36,1.58]);
        box([foot,2.07,v], [3.7,.81,1.28], white);
        for (const side of [-1,1]) {
          box([foot+side*2.33,.43,v], [2.78,.83,1.72], shadow);
          if (detail) {
            for (const d of [-.68,.68])
              pulley([foot+side*2.33+d,.5,v-.91], [foot+side*2.33+d,.5,v+.91], .49, black);
          }
        }
        span([foot,1.5,v], [3.3*k,22.75,v], 1.5, red, 1.95);
        span([foot,2.6,v], [4.25*k,11,-8.5], .54, white);
      }
      box([foot,2,-8.5], [1,1.2,17.5]);
      box([4.5*k,10.7,-8.5], [1.3,1.46,18.85]);
      span([4.4*k,11,-16.85], [3.35*k,21.7,-5], .84);
      span([4.4*k,11,-.25], [3.35*k,21.7,-10], .84);
    }
    for (const v of [0,-17]) {
      box([0,10.7,v], [10.9,1.66,1.82]);
      box([0,21.82,v], [9.05,1.25,2.3]);
      for (const k of [-1,1]) span([4.5*k,10.96,v],[0,21.8,v],.46);
    }

    // Rear stairs. The landings and handrails establish the scale of the steelwork.
    box([5.96,11.3,-15.4], [1.56,22.6,1.82], zinc);
    if (detail) {
      for (let i = 0; i < 7; i++) {
        const h = 3.08*i+.62, a = i%2 ? -18.9 : -14.8, b = i%2 ? -14.8 : -18.9;
        box([7.48,h,a], [1.45,.16,1.95], zinc);
        span([7.48,h,a],[7.48,h+3.08,b],1.2,zinc,.22);
        span([8.09,h+1,a],[8.09,h+4.08,b],.075,white);
        span([8.09,h,a],[8.09,h+1,a],.075,white);
      }
      box([8,11.36,-19.77], [.17,22.72,.17], zinc);
      box([8,11.36,-13.92], [.17,22.72,.17], zinc);
    }

    // Backreach, machinery room, ventilators and service platform.
    box([0,22.33,-15.7], [6.43,.54,31.45], shadow);
    for (const k of [-1,1]) {
      box([k*2.87,23.12,-15.77], [.93,1.9,31.63]);
      box([k*3.73,23.85,-16], [1.16,.22,32], zinc);
      box([k*4.24,24.81,-16], [.09,.09,32], white);
      for (let i=0; i<=10; i++) box([k*4.24,24.34,-3.17*i], [.095,1,.095], white);
    }
    box([0,26.05,-18.8], [7.8,4.8,12.66], white);
    box([0,28.52,-18.8], [8.23,.24,13], red);
    box([0,29.13,-21.43], [3.42,1.42,4.74], zinc);
    box([1.87,29.6,-18], [.3,2.23,.3], shadow);
    box([0,22.5,-29.33], [8.3,3.85,5.86], red);
    box([0,24.61,-29.33], [8.55,.45,6], white);
    box([0,26,-13.02],[7.92,1.78,1.29], shadow);
    for (let i=0; i<6; i++) {
      box([3.94,26.84,-14.3-i*1.15], [.11,1.26,.97],
        i===1 || i===4 ? '#ffc676' : '#1b303e', i===1 || i===4 ? 1 : 4);
      box([3.94,25.38+i*.39,-23.04], [.2,.18,3.16], shadow);
    }
    beacon([3.97,25.44,-32]);
    flood([3.82,20.28,-29.7], true);

    // Split A-frame supports, head sheaves and wire stays.
    for (const k of [-1,1]) {
      const top = [k*2.42,41.16,-.82];
      span([k*3.34,22.79,-11.81], top, 1.04, red, 1.37);
      span([k*3.34,22.79,1.24], top, 1.22, red, 1.5);
      span([k*3.1,27.55,.7], [k*3.1,27.55,-9.1],.57);
      span([k*2.76,34,.05], [k*2.76,34,-5.14],.48);
      span([k*3.1,27.55,-9.1], [k*2.76,34,.05],.34);
      span([k*2.76,34,-5.14], [k*2.5,38.4,-.59],.28);
      span(top,[k*3.12,24.73,-31.03],.195,wire);
      span([k*2.46,40.46,-.91],[k*3.12,24.73,-30.27],.114,wire);
      pulley([k*1.69,41.2,-.87], [k*3.02,41.2,-.87], 1.03, white);
      pulley([k*1.63,41.2,-.87], [k*3.12,41.2,-.87], .46, shadow);
      beacon([k*2.38,43.03,-.84]);
    }
    for (const h of [28.3,34,40.5]) box([0,h,-.62], [5.7,.53,.7]);
    box([3.45,35.59,-2.46], [.22,3.28,4.75], red);
    g.text(point([3.575,35.59,-2.46]), number, 3.45*scale, 2.5*scale, white, angle+Math.PI/2);
    box([0,42.31,-.84], [6.35,.27,3.5], red);
    box([0,40.67,-1], [6.88,.15,4.2], zinc);
    flood([3.2,40.22,-.2]);
    if (detail) {
      for (const k of [-1,1]) {
        span([3.83,22.7,-11.22+k*.52],[2.94,40.6,-.65+k*.52],.09,white);
      }
      for (let i=0; i<=36; i++) {
        const f=i/36;
        box([3.83-.89*f,22.7+f*17.9,-11.22+10.57*f], [.15,.086,1.13], zinc);
      }
    }

    // Hinged outreach. All members, lamps and stays follow the lifted boom.
    const boom = (u,h,v) => [u,23+h*Math.cos(rot)+v*Math.sin(rot),
      1+v*Math.cos(rot)-h*Math.sin(rot)];
    for (const k of [-1,1]) {
      const u = k*2.48;
      const girder = (start, end, width, color, depth = width) =>
        span(boom(u,...start), boom(u,...end), width, color, depth);
      girder([-.82,0],[-.82,40],.55,red,.84);
      girder([.84,0],[.84,40],.38,red,.78);
      girder([-1.12,0],[-1.12,40],.12,shadow,.65);
      for (let i=0; i<20; i++) {
        const h = i%2 ? .84 : -.82;
        girder([h,2*i],[-h,2*i+2],.26,i<16 ? red : white);
      }
      for (let v=0; v<=40; v+=4) {
        girder([-.84,v],[.87,v],.37,red);
        span(boom(u,.92,v),boom(0,.92,v),.27,red);
      }
      for (const v of [1,19,34,38]) girder([0,v],[0,v+2],.9,white,1.98);
      pulley([k*1.8,23,1],[k*3.34,23,1],1.28,red);
      pulley([k*1.77,23,1],[k*3.45,23,1],.6,zinc);
      for (const v of [19,35]) {
        if (lift && v===19) continue;
        span([u,41.39,-.63], boom(u,.98,v), .18, wire);
        span([u,40.99,-1.3], boom(u,.98,v-.72), .105, wire);
      }
      span([u,41.91,-.8], boom(u,.96,39.82),.089,wire);
      beacon(boom(u,1.58,39.67));
    }
    if (detail) {
      span(boom(3,1,0),boom(3,1,40),1.36,zinc,.14);
      span(boom(3.6,2,0),boom(3.6,2,40),.08,white);
      for (let v=0; v<=40; v+=2)
        span(boom(3.6,1,v),boom(3.6,2,v),.077,white);
    }
    for (const v of [2,13,24,37]) flood(boom(2.64,-1.6,v));

    // Traveling trolley, glazed operator's cab, four ropes and a spreader.
    const t = trolleyAt, bottom = lift ? 17 : 14.23;
    if (detail) {
      // Sagging power cable suspended from a row of sliding hangers.
      const count = Math.ceil((t+8)/3.5);
      const hanger = (index, f) => [
        2.92, 21.9-1.43*(4*f*(1-f)), -8+(index+f)*(t+8)/count
      ];
      for (let i=0; i<count; i++)
        for (let j=0; j<4; j++) span(hanger(i,j/4),hanger(i,(j+1)/4),.116,wire);
    }
    box([0,21.4,t], [6.3,1.12,4.34], red);
    box([3.08,20.4,t], [2.4,2.94,3.63], white);
    box([3.08,20.1,t], [2.48,1.74,3.69], '#284154', 4);
    for (const v of [-1.77,0,1.77])
      box([4.33,20.1,t+v], [.1,1.86,.14], white);
    flood([3.77,18.54,t], true);
    for (const i of [-1,1]) {
      for (const j of [-1,1])
        span([i*2.08,21.25,t+j*1.68],[i*3.78,bottom+.41,t+j*.88],.089,wire);
      box([i*5.67,bottom,t],[.69,.78,2.66],orange);
    }
    box([0,bottom,t], [11.67,.54,1.81], orange);
    box([0,bottom+.45,t], [5.38,.49,1.83], shadow);
  }

  crane(40,-85,1,-64,0,'#ee501e',true,27.7,'04');
  crane(77,-91,.76,-64,46,'#cc4827',false,-6.5,'05');
  crane(111,-87,.89,-70,0,'#e75c2c',false,22.3,'06');
  crane(6,-113,.68,-64,0,'#bc4621',false,30,'03');
}
