/* ============================================================
   rs-draw.js — one drawing vocabulary for the whole Membrane Lab (memory: "do not confuse students with different
   animations"). Every picture of a molecule, a membrane or a cell in this lab comes from here, on a canvas, so a water
   molecule, a lipid or a plant cell looks the same in every station.

   TRUE SIZES (memory true-relative-sizes). The molecular pictures are drawn in nanometres, `u` model units to the
   nanometre, so all their parts keep their true sizes beside each other:
     water 0.28 nm · oxygen 0.35 · carbon dioxide 0.5 · urea 0.5 · nitrate ion 0.45 · magnesium ion 0.17 (with its water
     shell about 0.8) · glucose 0.9 · sucrose 1.2 × 0.7 · the cell membrane 5 nm thick · a protein carrier 6 nm long.
   The atoms keep the colours of the Y7 cell game (oxygen coral, hydrogen white, carbon slate, nitrogen blue).
   These pictures are a dark "screen" in the bright and the dark version alike, so their colours are the same in both.
   ============================================================ */
(function (global) {
  'use strict';
  var TAU = Math.PI * 2;
  function lerp(a, b, k) { return a + (b - a) * k; }
  function clamp(k) { return k < 0 ? 0 : k > 1 ? 1 : k; }
  function ease(k) { k = clamp(k); return k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  function seg(t, a, b) { return t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a); }

  var C = {
    /* the screens */
    air0: '#0E1D2E', air1: '#142A40', water0: '#134463', water1: '#0D3350', edge: 'rgba(176,212,240,.28)',
    /* one colour for each liquid, in every picture: a dilute solution is blue, a concentrated solution is brown, the cytoplasm of a close-up is dark cream */
    dilute: ['#1B5476', '#123E5A'], conc: ['#6A4E28', '#4B3519'], cytoDark: ['#3C3524', '#2A2519'],
    /* atoms */
    o: ['#FFD9D2', '#FF7468', '#B83A34'], h: ['#FFFFFF', '#E6EEF5', '#94A6B6'], c: ['#C7D0DF', '#76839C', '#3E4A61'],
    n: ['#D7E7FF', '#6FA5FF', '#2D5FB8'], mg: ['#E9FFE2', '#7EDB6B', '#2F8C3A'], scent: ['#FFE3F1', '#FF7FBF', '#B3307E'],
    air: ['#DCE6F0', '#8FA4B8', '#51667A'],
    sugar: '#FFC95C', sugarLo: '#B9831C', sugarHi: '#FFE9B3',
    /* the membrane */
    head: ['#FFE9C4', '#E9B66D', '#A87533'], tail: 'rgba(247,231,196,.62)', core: 'rgba(120,92,54,.28)',
    /* the protein carrier */
    car: ['#BDF7E9', '#37D3B0', '#0D7A65'],
    energy: '#FFE680',
    /* the cell */
    wallLo: '#54773A', fibre: 'rgba(240,250,214,.5)', memb: '#3A5A72',
    nuc0: '#D6C4EE', nuc1: '#9A7CC7', nucLo: '#5F4689', mito0: '#D9966F', mito1: '#B46B49', mitoLo: '#6E3A26', mitoIn: '#80462C', matrix0: '#FBE6CF', matrix1: '#EABF98',
    gap: '#E3F0F7', soil: ['#8A6A4C', '#6E5239', '#4C3827'], glass: 'rgba(214,236,250,.55)'
  };

  /* ---------- a shaded ball: the atoms ---------- */
  function ball(g, x, y, r, c3) {
    var rg = g.createRadialGradient(x - r * .35, y - r * .4, r * .08, x, y, r);
    rg.addColorStop(0, c3[0]); rg.addColorStop(.48, c3[1]); rg.addColorStop(1, c3[2]);
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }

  /* each molecule, in nanometres: [colour, x, y, radius], drawn from the back */
  var MOL = {
    water: [['h', .09, .064, .074], ['h', -.09, .064, .074], ['o', 0, -.012, .132]],
    oxygen: [['o', -.062, 0, .132], ['o', .062, 0, .132]],
    co2: [['o', -.118, 0, .132], ['o', .118, 0, .132], ['c', 0, 0, .124]],
    urea: [['h', -.205, .108, .07], ['h', -.13, .205, .07], ['h', .205, .108, .07], ['h', .13, .205, .07], ['n', -.122, .07, .118], ['n', .122, .07, .118], ['o', 0, -.142, .13], ['c', 0, 0, .115]],
    nitrate: [['o', 0, -.135, .132], ['o', .117, .068, .132], ['o', -.117, .068, .132], ['n', 0, 0, .105]],
    mg: [['mg', 0, 0, .092]],
    scent: [['scent', 0, 0, .19]],
    air: [['air', -.058, 0, .125], ['air', .058, 0, .125]],
    /* lactic acid C3H6O3 and ethanol C2H5OH, each with its own coloured halo, so a pupil tells them apart at a glance */
    lactic: [['h', -.27, .1, .066], ['h', -.12, -.115, .066], ['h', .03, -.09, .066], ['h', -.255, -.105, .066], ['h', .29, .135, .066], ['h', .03, .225, .066], ['c', -.17, .02, .124], ['c', 0, .05, .124], ['c', .17, -.02, .124], ['o', .19, -.165, .132], ['o', .285, .055, .132], ['o', -.03, .18, .132]],
    ethanol: [['h', -.12, -.115, .066], ['h', .03, .1, .066], ['h', -.285, -.07, .066], ['h', -.24, .125, .066], ['h', .05, -.17, .066], ['h', .275, .13, .066], ['c', -.17, .02, .124], ['c', .01, -.04, .124], ['o', .185, .04, .132]]
  };
  var CACHE = {};
  /* a molecule as a small picture, made once for each size on the screen, so hundreds can move at 60 frames a second */
  function sprite(name, px) {
    var key = name + '@' + Math.round(px);
    if (CACHE[key]) return CACHE[key];
    var R = name === 'sucrose' ? .66 : name === 'glucose' ? .5 : name === 'lactic' || name === 'ethanol' ? .46 : .33, size = Math.ceil(2 * R * px) + 4;
    var cv = document.createElement('canvas'); cv.width = cv.height = size;
    var g = cv.getContext('2d'); g.translate(size / 2, size / 2); g.scale(px, px);
    if (name === 'sucrose' || name === 'glucose') sugarRing(g, name === 'sucrose');
    else {
      if (name === 'lactic' || name === 'ethanol') {
        var halo = name === 'lactic' ? '255,92,150' : '120,226,140', hg = g.createRadialGradient(0, 0, .1, 0, 0, .44);
        hg.addColorStop(0, 'rgba(' + halo + ',.46)'); hg.addColorStop(.72, 'rgba(' + halo + ',.3)'); hg.addColorStop(1, 'rgba(' + halo + ',0)');
        g.fillStyle = hg; g.beginPath(); g.arc(0, 0, .44, 0, TAU); g.fill();
      }
      /* the three small gases and water are told apart by more than their red atoms: carbon dioxide blue, water pale blue, oxygen a white ring */
      var SOFT = { co2: '64,108,255', water: '168,244,255' }[name], SR = name === 'co2' ? .31 : .25;   /* each halo hugs its own molecule, so it adds no size */
      if (SOFT) { var sg = g.createRadialGradient(0, 0, .04, 0, 0, SR); sg.addColorStop(0, 'rgba(' + SOFT + ',.55)'); sg.addColorStop(.74, 'rgba(' + SOFT + ',.34)'); sg.addColorStop(1, 'rgba(' + SOFT + ',0)'); g.fillStyle = sg; g.beginPath(); g.arc(0, 0, SR, 0, TAU); g.fill(); }
      MOL[name].forEach(function (a) {
        ball(g, a[1], a[2], a[3], C[a[0]]);
        /* the hydrogen atoms of water have an edge: white on the pale matrix, they could not be seen, and two waters side by side looked like an oxygen molecule (1 Dec 2026) */
        if (name === 'water' && a[0] === 'h') { g.strokeStyle = 'rgba(36,64,98,.9)'; g.lineWidth = .02; g.beginPath(); g.arc(a[1], a[2], a[3], 0, TAU); g.stroke(); }
      });
      if (name === 'oxygen') { g.strokeStyle = 'rgba(255,255,255,.78)'; g.lineWidth = .018; g.beginPath(); g.ellipse(0, 0, .232, .17, 0, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(72,34,20,.42)'; g.lineWidth = .01; g.beginPath(); g.ellipse(0, 0, .246, .184, 0, 0, TAU); g.stroke(); }
    }
    return (CACHE[key] = { cv: cv, half: (size / 2) / px });
  }
  /* a sugar as its ring(s): six carbon-oxygen corners, in the amber the Y7 cell game gives sugars */
  function ring(g, cx, cy, r, n, rot) {
    g.beginPath();
    for (var i = 0; i < n; i++) { var a = rot + i * TAU / n; g[i ? 'lineTo' : 'moveTo'](cx + r * Math.cos(a), cy + r * Math.sin(a)); }
    g.closePath();
  }
  function sugarRing(g, two) {
    function one(cx, cy, r, n, rot) {
      ring(g, cx, cy, r, n, rot);
      var rg = g.createRadialGradient(cx - r * .3, cy - r * .3, r * .1, cx, cy, r * 1.15);
      rg.addColorStop(0, 'rgba(255,233,179,.46)'); rg.addColorStop(1, 'rgba(255,201,92,.14)');
      g.fillStyle = rg; g.fill();
      g.lineJoin = 'round'; g.strokeStyle = C.sugarLo; g.lineWidth = .15; g.stroke();
      g.strokeStyle = C.sugar; g.lineWidth = .095; g.stroke();
      /* the ring's oxygen */
      var a = rot + TAU / n * 1; ball(g, cx + r * Math.cos(a), cy + r * Math.sin(a), .072, C.o);
    }
    if (two) {
      g.strokeStyle = C.sugar; g.lineWidth = .085; g.beginPath(); g.moveTo(-.1, .03); g.lineTo(.13, -.03); g.stroke();
      one(-.33, .05, .27, 6, .3); one(.36, -.05, .23, 5, -.4);
    } else one(0, 0, .35, 6, .2);
  }
  /* draw molecule `name` at (x, y), turned by a, at u model units to the nanometre */
  function mol(c, name, x, y, a, u, alpha) {
    var T = c.getTransform(), k = T.a, sp = sprite(name, k * u), H = sp.half * u;
    if (alpha != null) c.globalAlpha = alpha;
    var cs = Math.cos(a), sn = Math.sin(a);
    c.transform(cs, sn, -sn, cs, x, y);
    c.drawImage(sp.cv, -H, -H, 2 * H, 2 * H);
    c.setTransform(T);
    if (alpha != null) c.globalAlpha = 1;
  }

  /* ---------- a window: its rounded edge, its ground ---------- */
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r);
    else { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  }
  function ground(c, x, y, w, h, top, bottom) {
    var lg = c.createLinearGradient(0, y, 0, y + h);
    lg.addColorStop(0, top); lg.addColorStop(1, bottom);
    c.fillStyle = lg; c.fillRect(x, y, w, h);
  }
  function frame(c, x, y, w, h, r, paint) {
    c.save(); rr(c, x, y, w, h, r); c.clip(); paint(); c.restore();
    c.save(); rr(c, x, y, w, h, r); c.strokeStyle = C.edge; c.lineWidth = 1.2; c.stroke(); c.restore();
  }

  /* ---------- a movement arrow: one filled shape, a fixed head, the shaft as wide as the rate
     (memory concentration-pictures-equal-volumes: "never line arrows, whose heads scale with the line width") ---------- */
  function arrow(c, x0, y0, x1, y1, w, fill, o) {
    o = o || {};
    var dx = x1 - x0, dy = y1 - y0, L = Math.sqrt(dx * dx + dy * dy); if (L < 1) return;
    var ux = dx / L, uy = dy / L, nx = -uy, ny = ux, hL = o.head || Math.max(13, w * 1.5), hW = o.headW || Math.max(10, w * 1.25);
    if (hL > L * .7) { var q = L * .7 / hL; hL *= q; hW *= q; }
    var bx = x1 - ux * hL, by = y1 - uy * hL, s = w / 2;
    c.beginPath();
    c.moveTo(x0 + nx * s, y0 + ny * s); c.lineTo(bx + nx * s, by + ny * s); c.lineTo(bx + nx * hW, by + ny * hW);
    c.lineTo(x1, y1); c.lineTo(bx - nx * hW, by - ny * hW); c.lineTo(bx - nx * s, by - ny * s); c.lineTo(x0 - nx * s, y0 - ny * s);
    c.closePath();
    if (o.halo !== false) { c.strokeStyle = o.halo || 'rgba(9,18,28,.75)'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke(); }
    c.fillStyle = fill; c.fill();
  }

  /* ---------- the cell membrane: a phospholipid bilayer, 5 nm thick, on its side or upright ----------
     Every lipid is a head and two tails; the heads face the water on each side, the tails meet in the middle. It is drawn
     once for each size and kept, because it does not change. */
  var LAYER = {};
  function lipidLayer(len, u, px) {
    var key = Math.round(len) + '|' + u + '|' + Math.round(px);
    if (LAYER[key]) return LAYER[key];
    var T = 5 * u, pad = 2, cv = document.createElement('canvas');
    cv.width = Math.ceil((T + 2 * pad) * px); cv.height = Math.ceil(len * px);
    var g = cv.getContext('2d'); g.scale(px, px); g.translate(pad + T / 2, 0);
    var r = MemR(11), sp = .76 * u, hR = .36 * u;
    /* the fatty middle: a soft band */
    var lg = g.createLinearGradient(-T / 2, 0, T / 2, 0);
    lg.addColorStop(0, 'rgba(90,68,40,.0)'); lg.addColorStop(.2, 'rgba(120,92,54,.34)'); lg.addColorStop(.5, 'rgba(120,92,54,.5)'); lg.addColorStop(.8, 'rgba(120,92,54,.34)'); lg.addColorStop(1, 'rgba(90,68,40,0)');
    g.fillStyle = lg; g.fillRect(-T / 2, 0, T, len);
    [-1, 1].forEach(function (side) {
      g.lineCap = 'round'; g.lineWidth = .13 * u; g.strokeStyle = C.tail;
      for (var y = -sp + r() * sp * .4; y < len + sp; y += sp) {
        var hx = side * (T / 2 - hR), yy = y + (r() - .5) * .14 * u;
        [-.15, .15].forEach(function (o) {
          var y0 = yy + o * u, w = (r() - .5) * .22 * u;
          g.beginPath(); g.moveTo(hx, y0);
          g.bezierCurveTo(hx - side * .7 * u, y0 + w, hx - side * 1.15 * u, y0 - w, hx - side * (1.9 + r() * .22) * u, y0 + w * .6);
          g.stroke();
        });
        ball(g, hx, yy, hR, C.head);
      }
    });
    return (LAYER[key] = { cv: cv, w: T + 2 * pad });
  }
  function MemR(seed) { return global.RsSim ? global.RsSim.rng(seed) : Math.random; }
  /* an upright membrane centred on x, from y0 to y1 */
  function bilayer(c, x, y0, y1, u) {
    var k = c.getTransform().a, L = lipidLayer(y1 - y0, u, k);
    c.drawImage(L.cv, x - L.w / 2, y0, L.w, y1 - y0);
  }

  /* ---------- a protein carrier, seen cut through, across a membrane ----------
     Two halves round a pocket. `open` 0: the pocket faces the left; 1: it faces the right; the halves swing, the protein
     does not move. `glow` is the energy from respiration, shown as light at the moment the shape changes. */
  function carrier(c, x, y, u, open, glow) {
    var hw = 3.05 * u, hh = 2.5 * u, gap = .62 * u, gL = lerp(gap, .1 * u, ease(open)), gR = lerp(.1 * u, gap, ease(open));
    function half(sgn) {
      c.beginPath();
      c.moveTo(x - hw, y + sgn * gL);
      c.bezierCurveTo(x - hw * .55, y + sgn * (gL * .9 + .15 * u), x - hw * .18, y + sgn * (.52 * u), x, y + sgn * (.56 * u));
      c.bezierCurveTo(x + hw * .18, y + sgn * (.52 * u), x + hw * .55, y + sgn * (gR * .9 + .15 * u), x + hw, y + sgn * gR);
      c.bezierCurveTo(x + hw * 1.08, y + sgn * (hh * .6), x + hw * .78, y + sgn * hh, x + hw * .38, y + sgn * hh);
      c.bezierCurveTo(x + hw * .12, y + sgn * (hh * 1.09), x - hw * .12, y + sgn * (hh * 1.09), x - hw * .38, y + sgn * hh);
      c.bezierCurveTo(x - hw * .78, y + sgn * hh, x - hw * 1.08, y + sgn * (hh * .6), x - hw, y + sgn * gL);
      c.closePath();
    }
    [-1, 1].forEach(function (s) {
      half(s);
      var lg = c.createLinearGradient(x, y + s * hh, x, y + s * .3 * u);
      lg.addColorStop(0, C.car[1]); lg.addColorStop(.55, C.car[1]); lg.addColorStop(1, C.car[2]);
      c.fillStyle = lg; c.fill();
      c.strokeStyle = C.car[0]; c.lineWidth = .1 * u; c.stroke();
      /* the protein's folds, a few soft curves on its surface */
      c.save(); half(s); c.clip(); c.strokeStyle = 'rgba(214,255,245,.3)'; c.lineWidth = .13 * u; c.lineCap = 'round';
      for (var i = -2; i <= 2; i++) {
        c.beginPath(); var bx = x + i * .92 * u;
        c.moveTo(bx - .6 * u, y + s * 2.2 * u); c.bezierCurveTo(bx + .5 * u, y + s * 1.9 * u, bx - .5 * u, y + s * 1.3 * u, bx + .5 * u, y + s * .9 * u); c.stroke();
      }
      c.restore();
      /* the energy from respiration: light in the protein itself, never over the lipids beside it */
      if (glow > .01) {
        c.save(); half(s); c.clip(); c.globalCompositeOperation = 'lighter';
        var rg = c.createRadialGradient(x, y, u * .4, x, y, u * 3.6);
        rg.addColorStop(0, 'rgba(255,226,120,' + (.55 * glow).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(255,226,120,' + (.08 * glow).toFixed(3) + ')');
        c.fillStyle = rg; c.fillRect(x - hw * 1.2, y - hh * 1.2, hw * 2.4, hh * 2.4); c.restore();
      }
    });
  }

  /* ---------- the cell wall in a close-up: a band with a hard edge, its cellulose fibres along it. It lets particles through. ---------- */
  function wallBand(c, x0, x1, y0, y1) {
    var lg = c.createLinearGradient(x0, 0, x1, 0);
    lg.addColorStop(0, '#5C8444'); lg.addColorStop(.5, '#79A154'); lg.addColorStop(1, '#5C8444');
    c.fillStyle = lg; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    c.strokeStyle = C.fibre; c.lineWidth = 1.1; c.lineCap = 'round';
    for (var x = x0 + 5, n = 0; x < x1 - 2; x += 6.4, n++) {
      c.beginPath();
      for (var y = y0; y <= y1; y += 12) { var xx = x + 1.5 * Math.sin(y * .05 + n * 1.7); if (y === y0) c.moveTo(xx, y); else c.lineTo(xx, y); }
      c.stroke();
    }
    c.strokeStyle = C.wallLo; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y1); c.moveTo(x1, y0); c.lineTo(x1, y1); c.stroke();
  }

  /* ---------- a mitochondrion ----------
     Every mitochondrion of this lab, in every picture and film, is this drawing: the same two membranes as in the Membrane Lab (js/mem-draw.js, 30 Nov
     2026), so that a pupil meets one drawing of the organelle. The outer membrane is smooth. The inner membrane is ONE line: it keeps a narrow space
     from the outer one, and it folds inwards from each side in turn; these folds are the cristae. Each is open, at a narrow neck, to the space between
     the membranes, so the inside of a fold has the colour of that space; none is straight, and its end is round (electron tomography: Frey and Mannella
     2000, Trends Biochem Sci 25:319). A real mitochondrion has many more cristae, and they are thinner. (Before, the folds were straight bars, and the
     line of the inner membrane shut each one at its base.)
     MT holds the proportions, in shares of the width: the space between the membranes, a fold, its neck and how far the membrane curves in to it. A small one,
     in a whole cell, is the same drawing with fewer, wider folds (MS; MX for the smallest, 5 to 9 units wide between the myofibrils), so that its two
     membranes and the space between them can still be seen.
     The folds, from the left end to the right end: [where along it, from -1 to 1; from which side, -1 above and 1 below; how deep, a share of the width
     inside; lean and bend, shares of the width]. They are the Membrane Lab's own, for a mitochondrion 2.3 times as long as wide: a shorter one has fewer of
     the same, as far apart. `step` (MX): how far apart, where that is not the list's own. */
  var FOLDS = [[-1, -1, .56, -.07, .02], [-.79, 1, .67, .02, .02], [-.57, -1, .8, -.02, .03], [-.35, 1, .72, .03, -.02], [-.13, -1, .6, .02, .02],
               [.09, 1, .8, -.03, -.03], [.31, -1, .73, .02, -.025], [.54, 1, .61, .02, .03], [.77, -1, .76, -.02, .02], [1, 1, .56, -.07, -.02]],
      FEWER = [[-.84, 1, .58, -.02, .02], [-.5, -1, .74, .02, .02], [-.17, 1, .66, -.02, .02], [.17, -1, .74, .02, -.02], [.5, 1, .72, -.02, .02], [.84, -1, .58, -.02, -.02]];
  var MT = { gap: .066, fold: .094, neck: .05, lip: .078, list: FOLDS }, MS = { gap: .095, fold: .125, neck: .07, lip: .085, list: FEWER }, MX = { gap: .14, fold: .22, neck: .18, lip: .09, list: FEWER, step: .46 };
  /* one crista, as the points of its line: from one side of its neck, round its end, to the other side. (x, y) is the middle of its mouth, (ax, ay) the way
     it goes, d how deep, lean and bend how far its end and its middle stand to the side, T the proportions (all in shares of the width) */
  function crista(x, y, ax, ay, d, lean, bend, T) {
    var w = T.fold, tx = ay, ty = -ax, m = d - w * .52, pts = [], i, s;
    function at(s, h) { var q = s / d, o = lean * q * q + bend * Math.sin(Math.PI * q) + h; pts.push([x + ax * s + tx * o, y + ay * s + ty * o]); }
    function half(s) { return lerp(T.neck, w, ease(seg(s, T.lip, T.lip + d * .5))) / 2; }
    for (i = 0; i <= 7; i++) { s = lerp(T.lip, m, i / 7); at(s, -half(s)); }
    for (i = 1; i < 8; i++) { s = Math.PI * i / 8; at(m + w * .54 * Math.sin(s), -w * .54 * Math.cos(s)); }
    for (i = 7; i >= 0; i--) { s = lerp(T.lip, m, i / 7); at(s, half(s)); }
    return pts;
  }
  /* the line of one fold [where along it, from which side, how deep, lean, bend]: at a round end it turns a little towards the middle of the end */
  function fold(f, R, T) {
    var s = -f[1] * f[0], nx = R.past(s) / R.r * .3;
    return crista(f[0], f[1] * R.y(s), f[1] * nx, -f[1] * Math.sqrt(1 - nx * nx), f[2], f[3], f[4], T);
  }
  function unit(a, b) { var x = b[0] - a[0], y = b[1] - a[1], l = Math.sqrt(x * x + y * y) || 1; return [x / l, y / l]; }
  /* where the membrane turns into a fold it bends, with no corner: from p, going along u, to q, arriving along v */
  function turn(pts, p, u, q, v) {
    var k = u[0] * v[1] - u[1] * v[0], c, i, f;
    k = Math.abs(k) < .2 ? null : ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / k;
    c = k == null || k < 0 ? [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] : [p[0] + u[0] * k, p[1] + u[1] * k];
    for (i = 1; i < 6; i++) { f = i / 6; pts.push([(1 - f) * (1 - f) * p[0] + 2 * f * (1 - f) * c[0] + f * f * q[0], (1 - f) * (1 - f) * p[1] + 2 * f * (1 - f) * c[1] + f * f * q[1]]); }
  }
  /* the inner membrane without its folds: r its half height, xc where its round ends begin, X how far from the middle the last fold stands */
  function rim(ratio, T) {
    var r = .5 - T.gap, xc = ratio / 2 - .5;
    function past(x) { return x < -xc ? x + xc : x > xc ? x - xc : 0; }          /* how far a place is into a round end */
    return { r: r, xc: xc, X: xc + r * .6, past: past, y: function (x) { var o = past(x); return Math.sqrt(Math.max(0, r * r - o * o)); } };
  }
  /* the cristae of a mitochondrion `ratio` long: [where along it, from its middle; from which side; how deep; lean, bend] */
  function cristae(ratio, T) {
    var P = T.list, m = P.length - 1, R = rim(ratio, T), span = P[m][0] - P[0][0], n = Math.max(3, Math.round(span * R.X / (T.step || span * rim(2.3, T).X / m)) + 1), list = P, i, f, sd, turn;
    if (n !== m + 1) for (list = [], i = 0; i < n; i++) {
      sd = i % 2 ? -P[0][1] : P[0][1];
      f = i === 0 ? P[0] : i === n - 1 ? P[m] : P[1 + (i - 1) % (m - 1)];
      turn = f[1] === sd ? 1 : -1;                                        /* the same fold, from the other side, leans the same way */
      list.push([P[0][0] + span * i / (n - 1), sd, f[2], f[3] * turn, f[4] * turn]);
    }
    return list.map(function (q) { var x = q[0] * R.X; return [x, q[1], q[2] * 2 * R.y(x), q[3], q[4]]; });
  }
  /* the inner membrane of a mitochondrion 1 wide and `ratio` long, its middle at (0, 0). folds: [where along it, from which side, how deep, lean, bend] */
  function inner(ratio, T, folds) {
    var R = rim(ratio, T), pts = [], e = T.neck / 2 + T.lip;
    /* one side of it, from end to end: s runs along the line, the top from left to right and the bottom back */
    [-1, 1].forEach(function (sg) {
      var list = folds.filter(function (f) { return f[1] === sg; }).map(function (f) { return { s: -sg * f[0], f: f }; }).sort(function (a, b) { return a.s - b.s; });
      var along = [], k, c = 0;
      function wall(s) { return [-sg * s, sg * R.y(s)]; }
      for (k = 0; k <= 10; k++) along.push(-R.xc - R.r * Math.cos(Math.PI / 2 * k / 10));
      for (k = 1; k < 24; k++) along.push(lerp(-R.xc, R.xc, k / 24));
      for (k = 0; k <= 10; k++) along.push(R.xc + R.r * Math.sin(Math.PI / 2 * k / 10));
      along.forEach(function (s) {
        while (c < list.length && s > list[c].s - e) {
          var q = list[c++], p0 = wall(q.s - e), p1 = wall(q.s + e), F = fold(q.f, R, T), n = F.length;
          pts.push(p0); turn(pts, p0, unit(wall(q.s - e - .01), p0), F[0], unit(F[0], F[1]));
          Array.prototype.push.apply(pts, F);
          turn(pts, F[n - 1], unit(F[n - 2], F[n - 1]), p1, unit(p1, wall(q.s + e + .01))); pts.push(p1);
        }
        if (!list.some(function (q) { return Math.abs(s - q.s) <= e; })) pts.push(wall(s));
      });
    });
    return pts;
  }
  var INNER = {};
  /* a mitochondrion L long and W wide, never a coin. own = { key, folds }: its own folds, where the picture needs room in the matrix for what happens
     there: [where along it, from the middle; from which side, -1 above and 1 below; how deep; lean and bend], in the picture's units */
  function mito(c, x, y, L, W, rot, glow, own) {
    L = Math.max(L, W * 1.6);
    var l = L / W, T = W < 10 ? MX : W < 20 ? MS : MT, q = own ? l : Math.round(l * 20) / 20, key = own ? own.key + '|' + L + '|' + W : T.gap + '|' + q;
    var pts = INNER[key] || (INNER[key] = inner(q, T, own ? own.folds.map(function (f) { return [f[0] / W, f[1], f[2] / W, f[3] / W, f[4] / W]; }) : cristae(q, T)));   /* worked out once for each shape */
    function fill(k0, k1) { var g = c.createLinearGradient(0, -.5, 0, .5); g.addColorStop(0, k0); g.addColorStop(1, k1); return g; }
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(W, W);
    if (glow > .01) {
      c.save(); c.globalCompositeOperation = 'lighter';
      var gl = c.createRadialGradient(0, 0, .2, 0, 0, l * .9);
      gl.addColorStop(0, 'rgba(255,230,128,' + (.55 * glow).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(255,230,128,0)');
      c.fillStyle = gl; c.beginPath(); c.arc(0, 0, l * .9, 0, TAU); c.fill(); c.restore();
    }
    c.lineJoin = 'round';
    /* the outer membrane, and the space between the membranes */
    rr(c, -l / 2, -.5, l, 1, .5); c.fillStyle = fill(C.mito0, C.mito1); c.fill(); c.strokeStyle = C.mitoLo; c.lineWidth = Math.max(.5 / W, .025); c.stroke();
    /* the matrix, within the folded inner membrane */
    c.scale(l / q, 1); polyPath(c, pts); c.fillStyle = fill(C.matrix0, C.matrix1); c.fill(); c.strokeStyle = C.mitoIn; c.lineWidth = Math.max(.36 / W, .021); c.stroke();
    c.restore();
  }
  /* where the line of one of a picture's own folds crosses the height y, on its left (-1) or its right (1), from the mitochondrion's middle: a thing that is IN
     the inner membrane stands there */
  function foldAt(L, W, f, y, side) {
    var P = fold([f[0] / W, f[1], f[2] / W, f[3] / W, f[4] / W], rim(L / W, MT), MT), x = null, i, v;
    for (i = 1; i < P.length; i++) if ((P[i - 1][1] * W - y) * (P[i][1] * W - y) <= 0 && P[i][1] !== P[i - 1][1]) {
      v = W * lerp(P[i - 1][0], P[i][0], (y / W - P[i - 1][1]) / (P[i][1] - P[i - 1][1]));
      if (x == null || (v - x) * side > 0) x = v;
    }
    return x;
  }

  /* ---------- a closed shape through a list of points ---------- */
  function polyPath(c, pts) {
    c.beginPath();
    /* a smooth line through the points */
    var n = pts.length;
    c.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (var i = 0; i < n; i++) { var p = pts[i], q = pts[(i + 1) % n]; c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
    c.closePath();
  }

  /* ---------- a glass beaker: thickness, a lip, the light on it ---------- */
  function beaker(c, o) {
    var x = o.x, y = o.y, w = o.w, h = o.h, lvl = o.level == null ? .72 : o.level, th = 4.5;
    /* the liquid */
    var ly = y + h * (1 - lvl);
    c.save();
    c.beginPath(); c.moveTo(x + th, ly); c.lineTo(x + w - th, ly); c.lineTo(x + w - th, y + h - 14); c.quadraticCurveTo(x + w - th, y + h - th, x + w - 16, y + h - th);
    c.lineTo(x + 16, y + h - th); c.quadraticCurveTo(x + th, y + h - th, x + th, y + h - 14); c.closePath();
    var lg = c.createLinearGradient(0, ly, 0, y + h);
    lg.addColorStop(0, o.liquid0 || 'rgba(120,200,240,.42)'); lg.addColorStop(1, o.liquid1 || 'rgba(60,150,210,.62)');
    c.fillStyle = lg; c.fill();
    c.restore();
    /* the surface */
    c.beginPath(); c.ellipse(x + w / 2, ly, w / 2 - th, 5, 0, 0, TAU);
    c.fillStyle = o.surface || 'rgba(190,232,250,.55)'; c.fill(); c.strokeStyle = 'rgba(225,245,255,.7)'; c.lineWidth = 1; c.stroke();
    return ly;
  }
  /* the beaker's glass goes over what stands in it */
  function beakerGlass(c, o) {
    var x = o.x, y = o.y, w = o.w, h = o.h;
    c.lineCap = 'round'; c.lineJoin = 'round';
    /* the wall of the glass: a band with a bright inner edge */
    c.strokeStyle = 'rgba(205,232,250,.42)'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h - 16); c.quadraticCurveTo(x, y + h, x + 16, y + h); c.lineTo(x + w - 16, y + h); c.quadraticCurveTo(x + w, y + h, x + w, y + h - 16); c.lineTo(x + w, y); c.stroke();
    c.strokeStyle = 'rgba(240,250,255,.9)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(x - 2.3, y); c.lineTo(x - 2.3, y + h - 15); c.quadraticCurveTo(x - 2.3, y + h + 2.3, x + 16, y + h + 2.3); c.lineTo(x + w - 16, y + h + 2.3); c.quadraticCurveTo(x + w + 2.3, y + h + 2.3, x + w + 2.3, y + h - 15); c.lineTo(x + w + 2.3, y); c.stroke();
    /* the lip */
    c.strokeStyle = 'rgba(240,250,255,.95)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x - 7, y - 1); c.lineTo(x + 3, y + 1); c.moveTo(x + w + 7, y - 1); c.lineTo(x + w - 3, y + 1); c.stroke();
    /* a window's reflection, down the left side */
    var lg = c.createLinearGradient(x + 8, 0, x + 26, 0);
    lg.addColorStop(0, 'rgba(255,255,255,.24)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = lg; c.fillRect(x + 8, y + 8, 18, h - 30);
    c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x + w - 16, y + 12, 5, h - 42);
  }

  /* ---------- a tied bag of dialysis tubing ----------
     o = { x, y, L (its length), r (the half width when full), full: 1 firm and swollen … 0 limp, seed }.
     A firm bag is a smooth, round-ended tube; a limp one is thin, creased and bent. */
  function bagPath(o) {
    var f = o.full, n = 44, top = [], bot = [], L = o.L, r = o.r;
    function cx(k) { return lerp(-L / 2, L / 2, k); }
    function sag(k) { return (1 - f) * r * 1.1 * Math.sin(Math.PI * k); }                   /* a limp bag sags in the middle */
    function half(k) {                                                                    /* the bag's half width along it */
      var end = Math.pow(Math.sin(Math.PI * clamp(k)), lerp(.62, .36, f));
      var crease = (1 - f) * (.13 * Math.sin(k * 21 + 1) + .08 * Math.sin(k * 37));
      return r * lerp(.42, 1, f) * end * (1 + crease);
    }
    for (var i = 0; i <= n; i++) { var k = i / n, hw = half(k); top.push([cx(k), sag(k) - hw]); bot.push([cx(k), sag(k) + hw]); }
    return { top: top, bot: bot, cx: cx, sag: sag, half: half };
  }
  function bag(c, o) {
    var P = bagPath(o), L = o.L;
    c.save(); c.translate(o.x, o.y); c.rotate(o.rot || 0);
    c.beginPath();
    P.top.forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
    P.bot.slice().reverse().forEach(function (p) { c.lineTo(p[0], p[1]); });
    c.closePath();
    var lg = c.createLinearGradient(0, -o.r * 1.1, 0, o.r * 1.5);
    lg.addColorStop(0, o.fill0 || 'rgba(255,214,128,.72)'); lg.addColorStop(.55, o.fill1 || 'rgba(245,178,84,.72)'); lg.addColorStop(1, o.fill2 || 'rgba(198,132,54,.82)');
    c.fillStyle = lg; c.fill();
    c.strokeStyle = 'rgba(244,232,206,.95)'; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke();
    /* the shine of a tight, smooth tube, or the creases of a limp one */
    if (o.full > .5) {
      c.strokeStyle = 'rgba(255,255,255,' + (.72 * (o.full - .5) * 2).toFixed(3) + ')'; c.lineWidth = 3.4; c.lineCap = 'round';
      c.beginPath();
      for (var i = 7; i <= 37; i++) { var q = P.top[i]; c[i === 7 ? 'moveTo' : 'lineTo'](q[0], q[1] + o.r * .34 * o.full + 2); }
      c.stroke();
    }
    if (o.full < .92) {
      c.strokeStyle = 'rgba(120,76,28,' + (.62 * (1 - o.full)).toFixed(3) + ')'; c.lineWidth = 1.3;
      for (var j = 5; j < 42; j += 4) {
        var pt = P.top[j], pb = P.bot[j]; c.beginPath(); c.moveTo(pt[0] + 1, pt[1] + 2); c.quadraticCurveTo((pt[0] + pb[0]) / 2 + 5, (pt[1] + pb[1]) / 2, pb[0] - 1, pb[1] - 2); c.stroke();
      }
    }
    /* the knots: the tubing is tied at both ends */
    [[-L / 2, P.sag(0)], [L / 2, P.sag(1)]].forEach(function (e, n) {
      var d = n ? 1 : -1;
      c.fillStyle = 'rgba(232,222,198,.98)'; c.strokeStyle = 'rgba(120,102,72,.9)'; c.lineWidth = 1;
      c.beginPath(); c.ellipse(e[0] + d * 3, e[1], 5, 4.4, 0, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(232,222,198,.95)'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(e[0] + d * 7, e[1] - 1); c.quadraticCurveTo(e[0] + d * 13, e[1] - 4, e[0] + d * 17, e[1] - 2); c.moveTo(e[0] + d * 7, e[1] + 1); c.quadraticCurveTo(e[0] + d * 13, e[1] + 4, e[0] + d * 16, e[1] + 5); c.stroke();
    });
    c.restore();
    return P;
  }

  /* ---------- a young plant in a pot: firm while its cells are turgid, drooping while they are flaccid ----------
     droop 0 upright … 1 wilted. The stem bends from its base, more towards the top; each leaf hangs further. */
  function seedling(c, x, y, s, droop) {
    var d = clamp(droop), H = 150 * s;
    /* the pot */
    var pw = 62 * s, ph = 46 * s;
    var pg = c.createLinearGradient(x - pw, 0, x + pw, 0);
    pg.addColorStop(0, '#8F4E2F'); pg.addColorStop(.42, '#C87A4B'); pg.addColorStop(1, '#7A3F25');
    c.fillStyle = pg; c.beginPath(); c.moveTo(x - pw, y); c.lineTo(x + pw, y); c.lineTo(x + pw * .78, y + ph); c.quadraticCurveTo(x, y + ph + 5 * s, x - pw * .78, y + ph); c.closePath(); c.fill();
    c.fillStyle = '#D18A5C'; D_rr(c, x - pw - 5 * s, y - 8 * s, 2 * pw + 10 * s, 11 * s, 3 * s); c.fill();
    c.fillStyle = '#3A2A1E'; c.beginPath(); c.ellipse(x, y - 7 * s, pw * .96, 5 * s, 0, 0, TAU); c.fill();
    /* the stem, as a curve whose top moves with the droop */
    var tipX = x + d * 98 * s, tipY = y - H + d * 112 * s, c1x = x + d * 6 * s, c1y = y - H * .62, c2x = x + d * 62 * s, c2y = y - H * .98 + d * 8 * s;
    function st(k) {
      var m = 1 - k;
      return [m * m * m * x + 3 * m * m * k * c1x + 3 * m * k * k * c2x + k * k * k * tipX, m * m * m * (y - 7 * s) + 3 * m * m * k * c1y + 3 * m * k * k * c2y + k * k * k * tipY];
    }
    function leaf(k, side, len) {
      var p = st(k), q = st(Math.min(1, k + .03)), base = Math.atan2(q[1] - p[1], q[0] - p[0]);
      var a = base + side * lerp(1.05, 1.35, d) + (side > 0 ? 1 : -1) * 0 + d * (Math.PI / 2 - base) * .86;
      var L = len * s, W2 = L * .34;
      c.save(); c.translate(p[0], p[1]); c.rotate(a);
      var lg = c.createLinearGradient(0, -W2, 0, W2);
      lg.addColorStop(0, lerp(0, 1, d) > .6 ? '#7FA74E' : '#5FB85A'); lg.addColorStop(1, lerp(0, 1, d) > .6 ? '#54793A' : '#2F8540');
      c.fillStyle = lg; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(L * .28, -W2 * 1.15, L * .72, -W2 * .9, L, 0); c.bezierCurveTo(L * .72, W2 * .9, L * .28, W2 * 1.15, 0, 0); c.fill();
      c.strokeStyle = 'rgba(232,248,206,.72)'; c.lineWidth = Math.max(.8, s); c.beginPath(); c.moveTo(0, 0); c.lineTo(L * .94, 0); c.stroke();
      c.restore();
    }
    leaf(.46, -1, 62); leaf(.6, 1, 58); leaf(.76, -1, 50); leaf(.88, 1, 44);
    c.strokeStyle = '#5B9A47'; c.lineWidth = 5 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y - 7 * s); c.bezierCurveTo(c1x, c1y, c2x, c2y, tipX, tipY); c.stroke();
    c.strokeStyle = 'rgba(214,240,180,.55)'; c.lineWidth = 1.6 * s;
    c.beginPath(); c.moveTo(x - 1.2 * s, y - 7 * s); c.bezierCurveTo(c1x - 1.2 * s, c1y, c2x - 1.2 * s, c2y, tipX - 1 * s, tipY); c.stroke();
    leaf(1, 1, 36);
  }
  function D_rr(c, x, y, w, h, r) { rr(c, x, y, w, h, r); }

  global.RsDraw = { C: C, mol: mol, ball: ball, rr: rr, ground: ground, frame: frame, arrow: arrow, bilayer: bilayer, carrier: carrier, mito: mito, foldAt: foldAt, wallBand: wallBand,
                     beaker: beaker, beakerGlass: beakerGlass, bag: bag, seedling: seedling, bagPath: bagPath,
                     lerp: lerp, clamp: clamp, ease: ease, seg: seg, TAU: TAU };
})(window);
