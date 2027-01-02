// The cars of Drive around: how each body is sculpted.
//
// Every car is described from the side and from above, in metres, measured back from the nose:
//   top   the outline along the middle of the car: bonnet, windscreen, roof, rear window, tail
//   belt  the line along the side where the paint ends and the windows begin
//   bot   the underside
//   plan  how wide the car is along its length (1 = full width), which rounds the nose and tail
// From these a smooth skin is stretched over cross-sections all along the car. Lamps, grilles and
// trims are then laid on that skin, so they follow its curves. Mirrors, spoilers, roof rails and
// wheels are sculpted shapes too: nothing on a car is a plain block.
// The list of cars themselves (models, versions, prices, colours) is in drive-car-list.js.
(function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function spow(v, e) { return (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), e); }
  // A smooth line through points that never overshoots them.
  function curve(pts) {
    var n = pts.length, xs = [], ys = [], d = [], m = [], i;
    for (i = 0; i < n; i++) { xs.push(pts[i][0]); ys.push(pts[i][1]); }
    for (i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
    return function (x) {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      var k = 0; while (x > xs[k + 1]) k++;
      var h = xs[k + 1] - xs[k], t = (x - xs[k]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h * m[k + 1];
    };
  }

  var NC = 13, NJ = 2 * NC - 1;                            // 13 shaping points in half a cross-section, rounded off into 25
  var UV = 2.1;                                            // how often the paint's flake pattern repeats, per metre
  // The measured shape of one car, as functions you can ask anywhere along it.
  // lite: for the plainer cars on the road, whose skin has longer, flatter stretches: what is laid on it stands a little further off.
  function shapeOf(S, lite) {
    var L = S.L, top = curve(S.top), belt = curve(S.belt), bot = curve(S.bot), plan = curve(S.plan), skirt = S.skirt ? curve(S.skirt) : null, roofP = curve(S.roofPlan || [[0, 1], [L, 1]]);
    var hw = S.W / 2, axF = S.fo, axR = S.fo + S.wb, Ra = S.R + (S.archGap === undefined ? 0.05 : S.archGap), yc = S.R - 0.02, flare = S.flare === undefined ? 0.016 : S.flare;
    var tuck = S.tuck === undefined ? 0.03 : S.tuck, shoulder = S.shoulder === undefined ? 0.8 : S.shoulder, shelf = S.shelf === undefined ? 0.048 : S.shelf, gd = S.glassDrop === undefined ? 0.06 : S.glassDrop;
    // Towards the back a car may give its own widths, in metres from the middle: cabX, the edge of the roof and then of the
    // boot; backX, the edge of the rear window. They take over smoothly from where each list begins.
    var cabX = S.cabX ? curve(S.cabX) : null, backX = S.backX ? curve(S.backX) : null;
    // lean: how much narrower the side is at the top than lower down (0.08: 8 percent). It starts to lean in at the height
    // leanY and has done so after leanH more; without leanH it leans evenly all the way up to the foot of the windows.
    var lean = S.lean ? curve(S.lean) : null;
    function arch(u) { var d = Math.min(Math.abs(u - axF), Math.abs(u - axR)); return d < Ra ? yc + Math.sqrt(Ra * Ra - d * d) : 0; }
    function ring(u, whole) {                              // one cross-section (whole: as if no wheel arches were cut out)
      var w = hw * plan(u), yt = top(u), ys = Math.min(belt(u), yt + 0.14), yb = Math.max(bot(u), whole ? 0 : arch(u));      // (the wings may stand a little higher than the middle of a low bonnet)
      if (yb > ys - 0.05) yb = ys - 0.05;
      var f = clamp((yt - ys) / S.gh, 0, 1), k = smooth(f / 0.28), wr = S.roofW * roofP(u), side = ys - yb, rise = yt - ys;
      // The wings swell a little over each wheel.
      var near = Math.min(Math.abs(u - axF), Math.abs(u - axR)) / (Ra * 1.7), fl = 1 + flare * (near < 1 ? Math.pow(Math.cos(near * Math.PI / 2), 2) : 0), wf = w * fl;
      var x9 = lerp(0.925 * w, Math.min(0.925 * w, wr + 0.03 + (gd - 0.06) * 0.9), f), x10 = lerp(0.9 * w, Math.min(0.9 * w, wr - 0.02), f);
      if (cabX) x9 = lerp(x9, cabX(u), smooth((u - S.cabX[0][0]) / 0.6));
      if (backX) x10 = lerp(x10, backX(u), smooth((u - S.backX[0][0]) / 0.6));
      var hood = [[0.8 * w, ys + 0.5 * rise], [0.6 * w, ys + 0.82 * rise], [0.4 * w, ys + 0.95 * rise], [0.2 * w, yt]];
      var cab = [[(1 - shelf - 0.024) * w, ys + 0.018], [x9, yt - gd * f], [x10, yt - 0.014 * f], [0.5 * x10, yt + 0.003]];
      // The two points that mark off the black lower edge. A car may give the height where that edge ends ("skirt"; 0: painted all the way down).
      var y3 = yb + Math.min(0.06, side * 0.2), y4 = yb + Math.min(0.16, side * 0.36);
      if (skirt) { y4 = Math.max(yb + 0.035, Math.min(y4, skirt(u))); y3 = Math.min(y3, (yb + y4) / 2); }
      var c = [[0, yb], [0.55 * w, yb], [(0.93 - tuck) * w, yb + Math.min(0.012, (y3 - yb) / 2)], [(1 - tuck) * wf, y3], [(1 - tuck * 0.55) * wf, y4], [(1 - tuck * 0.1 - 0.004) * wf, yb + 0.5 * side], [wf, yb + shoulder * side], [(1 - shelf) * w * (1 + (fl - 1) * 0.5), ys - 0.008]];
      for (var i = 0; i < 4; i++) c.push([lerp(hood[i][0], cab[i][0], k), lerp(hood[i][1], cab[i][1], k)]);
      c.push([0, yt]);
      if (lean) { var much = lean(u); for (var q = 3; q < 9; q++) c[q][0] *= 1 - much * clamp((c[q][1] - S.leanY) / (S.leanH || ys - S.leanY), 0, 1); }
      // Round it off: a point is added half-way along every stretch, on a smooth curve through the shaping points.
      var p = [], at = function (j) { return j < 0 ? [-c[1][0], c[1][1]] : j >= NC ? [-c[NC - 2][0], c[NC - 2][1]] : c[j]; };
      for (var j = 0; j < NC - 1; j++) {
        var a = at(j - 1), b = at(j), d = at(j + 1), e = at(j + 2);
        p.push(b, [(-a[0] + 9 * b[0] + 9 * d[0] - e[0]) / 16, (-a[1] + 9 * b[1] + 9 * d[1] - e[1]) / 16]);
      }
      p.push(c[NC - 1]);
      if (p[1][1] < yb) p[1][1] = yb;
      return p;
    }
    // How far out the skin is at a given height, and how high it is a given distance from the middle.
    function reach(p, y) {                                 // (p: one cross-section)
      var best = -1;
      for (var j = 0; j < NJ - 1; j++) { var a = p[j], b = p[j + 1]; if ((y - a[1]) * (y - b[1]) <= 0 && a[1] !== b[1]) best = Math.max(best, lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1]))); }
      return best;
    }
    function sideX(u, y) { return reach(ring(u), y); }
    function topY(u, x) {
      var p = ring(u), best = -1; x = Math.abs(x);
      for (var j = 10; j < NJ - 1; j++) { var a = p[j], b = p[j + 1]; if ((x - a[0]) * (x - b[0]) <= 0 && a[0] !== b[0]) best = Math.max(best, lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]))); }
      return best;
    }
    // The nose and the tail end in a shallow dome: rings that shrink towards the middle, rounding off into ovals on the
    // way, so that the light runs smoothly over it. DOME: the size of each ring, and how far out it stands.
    var DOME = [[1, 0], [0.93, 0.0075], [0.82, 0.0135], [0.66, 0.0195], [0.45, 0.024], [0.22, 0.0272], [0.001, 0.028]], ends = {};
    function endOf(rear) {
      var e = ends[rear ? 1 : 0];
      if (e) return e;
      var p = ring(rear ? L : 0), mid = (p[0][1] + p[NJ - 1][1]) / 2, a = 0, b = 0;
      p.forEach(function (q) { a = Math.max(a, q[0]); b = Math.max(b, Math.abs(q[1] - mid)); });
      // Each point of the ring as seen from the middle: its direction (the oval's own angle), and how far out it is (1: on the oval).
      var at = p.map(function (q) { var x = q[0] / a, y = (q[1] - mid) / b; return { x: x, y: y, turn: Math.atan2(y, x) }; });
      return (ends[rear ? 1 : 0] = { mid: mid, a: a, b: b, at: at });
    }
    function oval(size) { return smooth((1 - size) / 0.55); }      // how far a ring of this size has rounded off
    function domeRings(rear) {                             // the rings themselves, from the outside in: { p: its points, out: how far it stands out }
      var e = endOf(rear);
      return DOME.slice(1).map(function (d) {
        var m = oval(d[0]);
        return { out: d[1], p: e.at.map(function (q) { return [d[0] * e.a * lerp(q.x, Math.cos(q.turn), m), e.mid + d[0] * e.b * lerp(q.y, Math.sin(q.turn), m)]; }) };
      });
    }
    function endBulge(x, y, rear) {                        // how far the dome stands out at this spot
      var e = endOf(rear), nx = Math.abs(x) / e.a, ny = (y - e.mid) / e.b, r = Math.sqrt(nx * nx + ny * ny), turn = Math.atan2(ny, nx), c = nx / (r || 1), d = ny / (r || 1), edge = 1;
      if (r < 1e-4) return 0.028;
      for (var j = 0; j < NJ - 1; j++) {                   // how far out the edge of the end is, in this direction
        var p = e.at[j], q = e.at[j + 1];
        if (turn <= q.turn || j === NJ - 2) { var k = c * (q.y - p.y) - d * (q.x - p.x); if (Math.abs(k) > 1e-6) edge = (p.x * q.y - p.y * q.x) / k; break; }
      }
      if (r >= edge) return 0;
      for (var i = 1, last = edge; i < DOME.length; i++) {
        var here = DOME[i][0] * lerp(edge, 1, oval(DOME[i][0]));
        if (r >= here) return lerp(DOME[i][1], DOME[i - 1][1], (r - here) / (last - here));
        last = here;
      }
      return 0.028;
    }
    // The nose and the tail, unrolled flat like a paper pattern. s: how far a spot is from the middle of the car,
    // measured along the skin, level, outwards and on round the corner. y: its height. Lamps are drawn in these two
    // measures and laid back on the body here, so their edges stay true however the body curves.
    // The outline of the body seen from above is worked out once for each centimetre of height, and kept.
    var cuts = {}, rings = {}, HUB = 0.8;
    function within(x, d, y, rear) {                       // is this spot inside the body? d: how far it is from the end of the car
      if (d < 0) return -d <= endBulge(x, y, rear);
      var k = Math.floor(d * 100), two = [k, k + 1].map(function (n) { var id = rear ? -1 - n : n; return reach(rings[id] || (rings[id] = ring(rear ? L - n / 100 : n / 100)), y); });
      return lerp(two[0], two[1], d * 100 - k) >= x;
    }
    function outline(k, rear) {                            // at a height of k centimetres: a list of [s, x, d]
      var id = (rear ? "r" : "f") + k, out = cuts[id], run = 0;
      if (out) return out;
      out = cuts[id] = [];
      // We look out from a spot in the middle of the car, a little further round each time. It is HUB from the end, or nearer where a wheel arch is in the way.
      var up = k / 100 - yc, hub = up < Ra ? Math.min(HUB, (rear ? L - axR : axF) - (up > 0 ? Math.sqrt(Ra * Ra - up * up) : Ra) - 0.03) : HUB;
      for (var i = 0; i <= 70; i++) {
        var a = i * 1.6 * Math.PI / 180, sx = Math.sin(a), cx = Math.cos(a), lo = 0, hi = 1.4;
        for (var n = 0; n < 12; n++) { var r = (lo + hi) / 2; if (within(r * sx, hub - r * cx, k / 100, rear)) lo = r; else hi = r; }
        var x = lo * sx, d = hub - lo * cx, was = out[i - 1];
        if (was) run += Math.sqrt((x - was[1]) * (x - was[1]) + (d - was[2]) * (d - was[2]));
        out.push([run, x, d]);
      }
      return out;
    }
    function spot(s, y, rear) {                            // where a spot of the pattern lies in the model: [x, y, z]
      var m = Math.abs(s), k = Math.floor(y * 100), two = [k, k + 1].map(function (n) {
        var c = outline(n, rear), i = 1; while (i < c.length - 1 && c[i][0] < m) i++;
        var a = c[i - 1], b = c[i], w = clamp((m - a[0]) / ((b[0] - a[0]) || 1), 0, 1);
        return [lerp(a[1], b[1], w), lerp(a[2], b[2], w)];
      }), t = y * 100 - k, d = lerp(two[0][1], two[1][1], t);
      return [(s < 0 ? -1 : 1) * lerp(two[0][0], two[1][0], t), y, rear ? L / 2 - d : d - L / 2];
    }
    function off(s, y, rear, lift) {                       // the same spot, lifted straight off the skin
      if (lite) lift *= 1.6;
      var e = 0.012, p = spot(s, y, rear), a = spot(s - e, y, rear), b = spot(s + e, y, rear), c = spot(s, y - e, rear), d = spot(s, y + e, rear);
      var ux = b[0] - a[0], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];      // along the skin, and up it
      var nx = -uz * vy, ny = uz * vx - ux * vz, nz = ux * vy, len = (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1) * (rear ? 1 : -1);
      return [p[0] + nx / len * lift, p[1] + ny / len * lift, p[2] + nz / len * lift];
    }
    return { S: S, L: L, lite: lite, top: top, belt: belt, bot: bot, plan: plan, ring: ring, sideX: sideX, topY: topY, domeRings: domeRings, spot: spot, off: off, arch: arch, axF: axF, axR: axR, Ra: Ra, hw: hw,
      z: function (u) { return u - L / 2; } };               // u (from the nose) to z in the model: the nose points to minus z
  }
  // Which paint or glass covers each patch of the skin. j counts the stretches between shaping points.
  function skinOf(sh, um, j) {
    var S = sh.S, f = clamp((sh.top(um) - sh.belt(um)) / S.gh, 0, 1);
    if (j < 3) return "black";
    if (j === 3) return S.clad || "paint";
    if (j < 8) return "paint";
    if (j === 8) {
      if (f > 0.3 && um > S.sg[0] && um < S.sg[1]) {
        var pl = S.pillars || [];
        for (var i = 0; i < pl.length; i++) if (um > pl[i][0] && um < pl[i][1]) return pl[i][2] || "black";
        return "glass";
      }
      return "paint";
    }
    if (j === 9) return um > S.cowl && um < S.glassEnd ? (S.rail || "paint") : "paint";
    if (um > S.cowl && um < S.roofA) return "glass";
    if (um >= S.roofA && um < S.roofB) return S.roof || "paint";
    if (um >= S.roofB && um < S.glassEnd) return "glass";
    return "paint";
  }

  // A pile of triangles for each kind of surface, built up bit by bit.
  function Pile() { this.pos = {}; this.idx = {}; this.uv = {}; }
  // rows: lines of [x, y, z] points, all the same length. A point may carry a fourth and fifth number: where it lies on a picture (a lamp's pattern).
  Pile.prototype.grid = function (name, rows, flip) {
    var pos = this.pos[name] || (this.pos[name] = []), idx = this.idx[name] || (this.idx[name] = []), base = pos.length / 3, n = rows[0].length, r, c;
    var uvs = rows[0][0].length > 3 ? (this.uv[name] || (this.uv[name] = [])) : null;
    for (r = 0; r < rows.length; r++) for (c = 0; c < n; c++) { pos.push(rows[r][c][0], rows[r][c][1], rows[r][c][2]); if (uvs) uvs.push(rows[r][c][3], rows[r][c][4]); }
    for (r = 0; r < rows.length - 1; r++) for (c = 0; c < n - 1; c++) {
      var a = base + r * n + c, b = a + 1, d = a + n, e = d + 1;
      if (flip) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d);
    }
  };
  // A rounded pod: a ball squashed to size and squared off a little (e below 1 makes it boxier). Mirror housings, hub caps.
  Pile.prototype.pod = function (name, x, y, z, rx, ry, rz, e) {
    var rows = [], N = 8, M = 14; e = e || 1;
    for (var i = 0; i <= N; i++) {
      var row = [], la = Math.PI * (i / N - 0.5);
      for (var j = 0; j <= M; j++) { var lo = 2 * Math.PI * j / M; row.push([x + rx * spow(Math.cos(la), e) * spow(Math.cos(lo), e), y + ry * spow(Math.sin(la), e), z + rz * spow(Math.cos(la), e) * spow(Math.sin(lo), e)]); }
      rows.push(row);
    }
    this.grid(name, rows, true);
  };
  // A wing: a blade with a rounded front edge and a thin back edge, lying across the car and fading out at its tips.
  // o: { w width, c chord (front to back), t thickness, tilt, bow (how far the tips drop), sweep (how far the tips sit forward) }
  Pile.prototype.wing = function (name, x, y, z, o) {
    var rows = [], NS = 12, K = 10, tilt = o.tilt || 0, co = Math.cos(tilt), si = Math.sin(tilt);
    for (var s = 0; s <= NS; s++) {
      var t = s / NS * 2 - 1, a = Math.abs(t), shrink = s === 0 || s === NS ? 0.02 : 1 - 0.55 * Math.pow(a, 6), row = [];
      var cx = x + t * o.w / 2, cy = y - (o.bow || 0) * a * a, cz = z - (o.sweep || 0) * a * a;
      for (var k = 0; k <= K; k++) {
        var an = 2 * Math.PI * k / K, pz = o.c / 2 * Math.cos(an) * shrink, py = o.t / 2 * Math.sin(an) * (0.45 + 0.55 * (1 - Math.cos(an)) / 2) * shrink;
        row.push([cx, cy + py * co - pz * si, cz + py * si + pz * co]);
      }
      rows.push(row);
    }
    this.grid(name, rows, true);
  };
  // A rounded bar along a line of points, closing to a point at each end (roof rails, tailpipes, stalks).
  Pile.prototype.tube = function (name, pts, r, open) {
    var rows = [], K = 8, n = pts.length;
    for (var i = 0; i < n; i++) {
      var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      dx /= len; dy /= len; dz /= len;
      // two directions square to the bar
      var ux = Math.abs(dy) > 0.9 ? 1 : 0, uy = Math.abs(dy) > 0.9 ? 0 : 1, uz = 0;
      var sx = uy * dz - uz * dy, sy = uz * dx - ux * dz, sz = ux * dy - uy * dx, sl = Math.sqrt(sx * sx + sy * sy + sz * sz); sx /= sl; sy /= sl; sz /= sl;
      var tx = dy * sz - dz * sy, ty = dz * sx - dx * sz, tz = dx * sy - dy * sx;
      var rr = (typeof r === "function" ? r(i / (n - 1)) : r) * (!open && (i === 0 || i === n - 1) ? 0.05 : 1), row = [];
      for (var k = 0; k <= K; k++) { var an = 2 * Math.PI * k / K, c = Math.cos(an) * rr, s = Math.sin(an) * rr; row.push([pts[i][0] + sx * c + tx * s, pts[i][1] + sy * c + ty * s, pts[i][2] + sz * c + tz * s]); }
      rows.push(row);
    }
    this.grid(name, rows, false);
  };
  Pile.prototype.make = function (THREE) {
    var out = {}, name;
    for (name in this.pos) {
      var g = new THREE.BufferGeometry(), p = this.pos[name], uv = this.uv[name] || [];
      if (!this.uv[name]) for (var i = 0; i < p.length; i += 3) uv.push((p[i] + p[i + 2]) * UV, p[i + 1] * UV);
      g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(this.idx[name]); g.computeVertexNormals();
      out[name] = g;
    }
    return out;
  };

  // The body: the skin over every cross-section, as one shape with a part for each surface.
  // lite: a plainer skin with fewer cross-sections, for the other cars on the road, which are only ever seen from a distance.
  function bodyGeometry(THREE, sh, lite) {
    var S = sh.S, L = sh.L, us = [], u, i, j, archN = lite ? 8 : 16;
    for (u = 0; u <= L + 1e-6; u += (u < 0.5 || u > L - 0.75) ? (lite ? 0.07 : 0.03) : (lite ? 0.2 : 0.07)) us.push(Math.min(L, u));
    [sh.axF, sh.axR].forEach(function (ax) {
      for (var a = 0; a <= archN; a++) us.push(ax - sh.Ra * Math.cos(Math.PI * a / archN));
      us.push(ax - sh.Ra - 0.004, ax + sh.Ra + 0.004);
    });
    [S.cowl, S.roofA, S.roofB, S.glassEnd, S.sg[0], S.sg[1]].forEach(function (v) { us.push(v); });
    (S.pillars || []).forEach(function (p) { us.push(p[0], p[1]); });
    us.sort(function (a, b) { return a - b; });
    var tight = lite ? 0.012 : 0.0025, kept = [];
    us.forEach(function (v) { if (v >= 0 && v <= L && (!kept.length || v - kept[kept.length - 1] > tight)) kept.push(v); });
    us = kept;
    if (us[us.length - 1] < L - 0.001) us.push(L);
    // The nose and the tail close in a small dome, not a flat end: a few more rings that shrink to a point.
    var rings = us.map(function (v) { return sh.ring(v); }), zs = us.map(function (v) { return sh.z(v); }), CAP = 0;
    [[false, 0, -1, "unshift"], [true, L, 1, "push"]].forEach(function (e) {
      var z0 = e[0] ? zs[zs.length - 1] : zs[0], list = sh.domeRings(e[0]); CAP = list.length;
      list.forEach(function (d) { rings[e[3]](d.p); zs[e[3]](z0 + e[2] * d.out); us[e[3]](e[1]); });
    });
    // A crease is made by giving the skin two sets of points along that line: one for the panel
    // below and one for the panel above, so the light breaks there as it does on pressed steel.
    var full = 2 * NJ - 2, pos = [], uv = [], twin = {}, twins = [], wide = full;
    (S.crease || []).forEach(function (k) { [2 * k, full - 2 * k].forEach(function (col) { twin[col] = wide++; twins.push(col); }); });
    // The side windows (the stretch from shaping point 8 to 9) get points of their own too: each pane then shines as one
    // smooth piece of glass, and does not take on the bend of the paint round it.
    var pane = {};
    [16, 17, 18, full - 18, full - 17, full - 16].forEach(function (col) { pane[col] = wide++; twins.push(col); });
    rings.forEach(function (p, k) {
      var run = 0, row = [];
      for (j = 0; j < full; j++) {
        var q = j < NJ ? p[j] : p[full - j], x = j < NJ ? q[0] : -q[0];
        if (j > 0) { var q0 = j - 1 < NJ ? p[j - 1] : p[full - j + 1], x0 = j - 1 < NJ ? q0[0] : -q0[0]; run += Math.sqrt((x - x0) * (x - x0) + (q[1] - q0[1]) * (q[1] - q0[1])); }
        row.push([x, q[1], run]);
      }
      row.concat(twins.map(function (col) { return row[col]; })).forEach(function (v) { pos.push(v[0], v[1], zs[k]); uv.push(zs[k] * UV, v[2] * UV); });
    });
    var groups = {}, add = function (name, a, b, c) { (groups[name] || (groups[name] = [])).push(a, b, c); };
    for (i = 0; i < rings.length - 1; i++) for (j = 0; j < full; j++) {
      var jn = (j + 1) % full, seg = (j < NJ - 1 ? j : full - 1 - j) >> 1, ended = i < CAP || i >= rings.length - 1 - CAP;
      var name = ended ? "paint" : skinOf(sh, (us[i] + us[i + 1]) / 2, seg);
      var from = twin[j] === undefined ? j : twin[j];       // (a stretch that starts on a crease uses the crease's second set of points)
      if (seg === 8 && name !== "paint") { from = pane[j]; jn = pane[jn]; }
      var a = i * wide + from, b = i * wide + jn, c = (i + 1) * wide + from, d = (i + 1) * wide + jn;
      add(name, a, b, c); add(name, b, d, c);
    }
    var g = new THREE.BufferGeometry(), index = [], names = [], at = 0, nm;
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    for (nm in groups) { g.addGroup(at, groups[nm].length, names.length); names.push(nm); index = index.concat(groups[nm]); at += groups[nm].length; }
    g.setIndex(index); g.computeVertexNormals();
    // Which way the skin faces at each point is then worked out from the shape itself, not from the triangles: those are of
    // very uneven width round the wheel arches, and made the mirrored sky and trees look ragged there.
    var nor = g.attributes.normal, H = 0.02, spots = [], ringAt = function (p, n) { n = (n + full) % full; return n < NJ ? p[n] : [-p[full - n][0], p[full - n][1]]; };
    for (j = 6; j <= full - 6; j++) spots.push([j, j, j - 1, twin[j] === undefined ? j + 1 : j]);      // [its place in the list of points, its place on the ring, the two neighbours it lies between] (not the underside: that is the inside of the wheel arches as well)
    for (j in twin) spots.push([twin[j], +j, +j, +j + 1]);
    for (j in pane) spots.push([pane[j], +j, pane[+j - 1] === undefined ? +j : +j - 1, pane[+j + 1] === undefined ? +j : +j + 1]);
    function gap(p, x, y, nx, ny, n) {                     // from this spot, looking straight out of the skin: how far away the ring p is
      var best = null;
      for (var k = n - 6; k < n + 6; k++) {
        var a = ringAt(p, k), b = ringAt(p, k + 1), da = (a[0] - x) * ny - (a[1] - y) * nx, db = (b[0] - x) * ny - (b[1] - y) * nx;
        if (da * db > 0 || da === db) continue;
        var t = da / (da - db), far = (lerp(a[0], b[0], t) - x) * nx + (lerp(a[1], b[1], t) - y) * ny;
        if (best === null || Math.abs(far) < Math.abs(best)) best = far;
      }
      return best;
    }
    for (i = CAP; i < rings.length - CAP; i++) {
      var much = smooth((Math.min(us[i], L - us[i]) - 0.01) / 0.06);      // (the very ends close in a dome, and keep what the triangles say)
      if (much <= 0) continue;
      var before = sh.ring(us[i] - H, true), after = sh.ring(us[i] + H, true);      // (without the wheel arches: the paint should shine on evenly up to their edge)
      spots.forEach(function (q) {
        var here = rings[i], p = ringAt(here, q[1]), a = ringAt(here, q[2]), b = ringAt(here, q[3]), nx = b[1] - a[1], ny = a[0] - b[0], len = Math.sqrt(nx * nx + ny * ny), at = i * wide + q[0];
        if (len < 1e-6) return;
        nx /= len; ny /= len;
        var s0 = gap(before, p[0], p[1], nx, ny, q[1]), s1 = gap(after, p[0], p[1], nx, ny, q[1]);
        if (s0 === null && s1 === null) return;
        var nz = s0 === null ? -s1 / H : s1 === null ? s0 / H : (s0 - s1) / (2 * H), size = Math.sqrt(1 + nz * nz);
        nx = lerp(nor.getX(at), nx / size, much); ny = lerp(nor.getY(at), ny / size, much); nz = lerp(nor.getZ(at), nz / size, much); size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nor.setXYZ(at, nx / size, ny / size, nz / size);
      });
    }
    return { geometry: g, names: names };
  }

  // Things laid on the skin. Each takes the pile of triangles, the shape, and where to put it.
  var LIFT = 0.007;
  // ---- Lamps, grilles and bumpers, cut from a pattern (see "unrolled" above). Each takes the right-hand side and lays the left one to match.
  function layBoth(pile, name, rows, rear, whole) {
    var left = rows.map(function (row) { return row.map(function (q) { return [-q[0]].concat(q.slice(1)); }).reverse(); });
    if (whole) pile.grid(name, rows.map(function (row, i) { return left[i].slice(0, -1).concat(row); }), !rear);
    else { pile.grid(name, rows, !rear); pile.grid(name, left, !rear); }
  }
  // Any outline: a list of [s, bottom, top] from its inner end to its outer end, in metres. One that starts at s = 0 runs right across the car.
  // pic: the part wears a picture (a grille's mesh), spread evenly from its inner end to its outer end and from its lowest point to its highest.
  function onPanel(pile, sh, name, rear, shape, lift, pic) {
    var cols = [], tall = 0, rows = [], first = shape[0][0], last = shape[shape.length - 1][0], low = 9, high = 0, step = sh.lite ? 0.07 : 0.03;
    shape.forEach(function (a, i) {
      var b = shape[i + 1], n = b ? Math.max(1, Math.ceil((b[0] - a[0]) / step)) : 1;
      tall = Math.max(tall, a[2] - a[1]); low = Math.min(low, a[1]); high = Math.max(high, a[2]);
      for (var c = 0; c < n; c++) cols.push(c ? [lerp(a[0], b[0], c / n), lerp(a[1], b[1], c / n), lerp(a[2], b[2], c / n)] : a);
    });
    for (var r = 0, nr = Math.max(1, Math.ceil(tall / step)); r <= nr; r++) rows.push(cols.map(function (q) {
      var y = lerp(q[1], q[2], r / nr), pt = sh.off(q[0], y, rear, lift || LIFT);
      return pic ? pt.concat((q[0] - first) / (last - first), (y - low) / (high - low)) : pt;
    }));
    layBoth(pile, name, rows, rear, first === 0);
  }
  // A strip of even width along a path of [s, y] points: a line of light, or a dark gap. wide: its width, or [at the start, at the end].
  // bend: how far back from each corner of the path it starts to curve (0: a sharp corner).
  function onStrip(pile, sh, name, rear, path, wide, lift, bend) {
    var pts = [], run = [0], i, k, step = sh.lite ? 0.07 : 0.03, turn = sh.lite ? 2 : 5, far = function (a, b) { return Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])) || 1e-6; };
    path.forEach(function (p, n) {
      var a = path[n - 1], b = path[n + 1];
      if (!a || !b || !bend) { pts.push(p); return; }
      var la = far(a, p), lb = far(p, b), c = Math.min(bend, la / 2, lb / 2);
      for (k = 0; k <= turn; k++) { var t = k / turn, w0 = (1 - t) * (1 - t), w2 = t * t, w1 = 1 - w0 - w2; pts.push([0, 1].map(function (m) { return w0 * (p[m] + (a[m] - p[m]) * c / la) + w1 * p[m] + w2 * (p[m] + (b[m] - p[m]) * c / lb); })); }
    });
    pts = pts.filter(function (p, n) { return !n || far(pts[n - 1], p) > 0.0005; });      // (where two bends meet, the same spot comes twice)
    for (i = 1, k = [pts[0]]; i < pts.length; i++) { var n = Math.ceil(far(pts[i - 1], pts[i]) / step); for (var c = 1; c <= n; c++) k.push([lerp(pts[i - 1][0], pts[i][0], c / n), lerp(pts[i - 1][1], pts[i][1], c / n)]); }
    pts = k;
    for (i = 1; i < pts.length; i++) run.push(run[i - 1] + far(pts[i - 1], pts[i]));
    var w0 = wide.length ? wide[0] : wide, w1 = wide.length ? wide[1] : wide, nr = Math.max(1, Math.ceil(Math.max(w0, w1) / step)), rows = [];
    for (var r = 0; r <= nr; r++) rows.push(pts.map(function (p, n) {
      var a = pts[Math.max(0, n - 1)], b = pts[Math.min(pts.length - 1, n + 1)], la = far(a, p), lb = far(p, b);
      // Square to the path; at a corner, half-way between the two directions and a little longer, so that the strip keeps its width.
      var ax = (p[0] - a[0]) / la, ay = (p[1] - a[1]) / la, bx = (b[0] - p[0]) / lb, by = (b[1] - p[1]) / lb, mx = ax + bx, my = ay + by, ml = Math.sqrt(mx * mx + my * my) || 1, mitre = a === p || b === p ? 1 : 1 / Math.max(0.5, ml / 2);
      var o = (r / nr - 0.5) * lerp(w0, w1, run[n] / run[run.length - 1]) * mitre;
      return sh.off(p[0] - my / ml * o, p[1] + mx / ml * o, rear, lift || LIFT);
    }));
    layBoth(pile, name, rows, rear, false);
  }
  // The headlights themselves: small square lenses, each in a dark frame, soft at the rim and bright in the middle. list: [s, y, width, height] for each.
  function onLenses(pile, sh, list, lift) {
    list.forEach(function (q) {
      [["black", 1, 0.005, 0], ["headSoft", 1, 0, 0.003], ["head", 0.56, 0, 0.005]].forEach(function (k) {
        var w = q[2] / 2 * k[1] + k[2], h = q[3] / 2 * k[1] + k[2];
        onPanel(pile, sh, k[0], false, [[q[0] - w, q[1] - h, q[1] + h], [q[0] + w, q[1] - h, q[1] + h]], lift + k[3]);
      });
    });
  }
  // ---- Pictures, for parts that are too fine to build, such as the mesh in a grille. Drawn in greys.
  // Everything is given in parts of the picture: x from one side (0) to the other (1), y from the bottom (0) to the top (1).
  var pictures = {};
  function picture(THREE, key, draw) {
    if (pictures[key]) return pictures[key];
    var W = 256, H = 128, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    var x = cv.getContext("2d"), grey = function (g) { var v = Math.round(clamp(g, 0, 1) * 255); return "rgb(" + v + "," + v + "," + v + ")"; };
    draw({
      mesh: function (cell, g, bg) {                       // a dark opening filled with a diamond mesh
        x.fillStyle = grey(bg === undefined ? 0.03 : bg); x.fillRect(0, 0, W, H);
        x.strokeStyle = grey(g === undefined ? 0.2 : g); x.lineWidth = 1.6; x.beginPath();
        for (var m = -H * 2; m < W + H * 2; m += cell * H) { x.moveTo(m, 0); x.lineTo(m + H * 1.7, H); x.moveTo(m, 0); x.lineTo(m - H * 1.7, H); }
        x.stroke();
      },
      fade: function (low, high) {                         // a soft change of shade from the bottom to the top
        var run = x.createLinearGradient(0, H, 0, 0); run.addColorStop(0, grey(low)); run.addColorStop(1, grey(high));
        x.fillStyle = run; x.fillRect(0, 0, W, H);
      }
    });
    var t = new THREE.CanvasTexture(cv); t.anisotropy = 4;
    return (pictures[key] = t);
  }
  function onSide(pile, sh, name, u0, u1, y0, y1, nx, ny, lift, y0b, y1b) {   // a patch on both flanks; y0b, y1b: the heights at the far end, if it slants
    [1, -1].forEach(function (sx) {
      var rows = [];
      for (var r = 0; r <= ny; r++) {
        var row = [];
        for (var c = 0; c <= nx; c++) {
          var s = c / nx, u = lerp(u0, u1, s), ya = lerp(y0, y0b === undefined ? y0 : y0b, s), yb2 = lerp(y1, y1b === undefined ? y1 : y1b, s), y = lerp(ya, yb2, r / ny), x = sh.sideX(u, y);
          if (x < 0) x = sh.sideX(u, sh.belt(u) - 0.02);
          row.push([sx * (x + (lift || LIFT)), y, sh.z(u)]);
        }
        rows.push(row);
      }
      pile.grid(name, rows, sx > 0);
    });
  }
  function onTop(pile, sh, name, u0, u1, x0, x1, nx, nu, lift, x0b, x1b) {   // a patch on top, from x0 to x1 across (x0b, x1b at the far end)
    var rows = [];
    for (var r = 0; r <= nu; r++) {
      var row = [], s = r / nu, u = lerp(u0, u1, s), xa = lerp(x0, x0b === undefined ? x0 : x0b, s), xb = lerp(x1, x1b === undefined ? x1 : x1b, s);
      for (var c = 0; c <= nx; c++) { var x = lerp(xa, xb, c / nx), y = sh.topY(u, x); if (y < 0) y = sh.top(u); row.push([x, y + (lift || LIFT), sh.z(u)]); }
      rows.push(row);
    }
    pile.grid(name, rows, true);
  }
  // square: the band's outer edge is angular (a flat top and slanted sides), as on a rugged SUV's arch trims.
  function onArch(pile, sh, name, ax, r0, r1, lift, square) {      // a band round a wheel arch, on both flanks
    [1, -1].forEach(function (sx) {
      var rows = [[], []], yc = sh.S.R - 0.02;
      for (var a = -1; a <= 17; a++) {
        var th = Math.PI * clamp(a, 0, 16) / 16, drop = a < 0 || a > 16 ? 0.09 : 0;
        var edge = square ? Math.min(r1 * 1.1, r1 / Math.max(0.35, Math.sin(th)), r1 * 1.04 / Math.max(0.35, Math.abs(Math.cos(th)) * 0.82 + Math.sin(th) * 0.57)) : r1;
        [r0, edge].forEach(function (r, k) {
          var u = ax - r * Math.cos(th), y = yc + r * Math.sin(th) - drop, x = sh.sideX(u, Math.min(y, sh.belt(u) - 0.03));
          if (x < 0) x = sh.hw * sh.plan(u);
          rows[k].push([sx * (x + (lift || 0.012)), y, sh.z(u)]);
        });
      }
      pile.grid(name, rows, sx > 0);
    });
  }
  // A rail along the roof, following its curve and sinking into it at each end.
  function onRail(pile, sh, name, u0, u1, x, up, r) {
    [1, -1].forEach(function (sx) {
      var pts = [];
      for (var i = 0; i <= 12; i++) { var t = i / 12, u = lerp(u0, u1, t), rise = up * Math.min(1, Math.min(t, 1 - t) / 0.1); pts.push([sx * x, sh.topY(u, x) + rise, sh.z(u)]); }
      pile.tube(name, pts, r);
    });
  }
  // A pull handle standing proud of a door, on both flanks: a rounded bar that is fattest in the middle and
  // runs into the door at each end. out: how far it stands off; tall: its height.
  function onHandle(pile, sh, name, u0, u1, y, tall, out) {
    var sec = [[0, -0.5], [0.62, -0.5], [1, -0.2], [1, 0.2], [0.62, 0.5], [0, 0.5]];      // round the bar: [how far out, how far up], from its lower root to its upper root
    [1, -1].forEach(function (sx) {
      var rows = [], N = 6;
      sec.forEach(function (q) {
        var row = [];
        for (var c = 0; c <= N; c++) {
          var s = c / N, u = lerp(u0, u1, s), fat = Math.pow(Math.sin(Math.PI * s), 0.4), x = sh.sideX(u, y);
          row.push([sx * (x + 0.003 + out * q[0] * fat), y + tall * q[1] * (0.6 + 0.4 * fat), sh.z(u)]);
        }
        rows.push(row);
      });
      pile.grid(name, rows, sx > 0);
    });
  }
  // A door mirror on each side: a rounded housing on a short stalk.
  function mirrors(pile, sh, u, y, cap) {
    [1, -1].forEach(function (sx) {
      var x = sh.sideX(u, y - 0.04);
      pile.tube("black", [[sx * (x - 0.02), y - 0.035, sh.z(u) + 0.01], [sx * (x + 0.05), y - 0.03, sh.z(u) + 0.005], [sx * (x + 0.09), y - 0.01, sh.z(u)]], 0.022);
      pile.pod(cap, sx * (x + 0.125), y, sh.z(u) - 0.005, 0.11, 0.068, 0.066, 0.72);
      pile.pod("glass", sx * (x + 0.128), y, sh.z(u) + 0.042, 0.094, 0.054, 0.03, 0.6);       // the mirror glass, seen from behind
    });
  }

  // ---- Wheels: a tyre, a dished rim, real spokes (or a full cover), a brake disc and, on some, a coloured caliper.
  // Every design is sculpted once and shared by all the cars that wear it. The outer face looks towards plus x.
  var wheelShapes = {};
  function wheelGeometry(THREE, R, width, rimR, look, lite) {
    var key = [R, width, rimR, JSON.stringify(look), lite ? 1 : 0].join();
    if (wheelShapes[key]) return wheelShapes[key];
    var h = width / 2, pile = new Pile(), n = look.spokes || 5, i;
    function lathe(name, prof, seg) {                       // prof: [radius, x] from the outside inwards
      var rows = [];
      for (var a = 0; a <= seg; a++) { var an = 2 * Math.PI * a / seg; rows.push(prof.map(function (q) { return [q[1], q[0] * Math.cos(an), q[0] * Math.sin(an)]; })); }
      pile.grid(name, rows, false);
    }
    lathe("tyre", [[rimR, h - 0.014], [rimR + 0.03, h - 0.004], [R - 0.045, h + 0.003], [R - 0.014, h - 0.004], [R - 0.003, h - 0.02], [R, h - 0.045], [R, -h + 0.045], [R - 0.003, -h + 0.02], [R - 0.014, -h + 0.004], [R - 0.045, -h - 0.003], [rimR + 0.03, -h + 0.004], [rimR, -h + 0.014]], lite ? 16 : 30);
    lathe("rim", [[rimR + 0.004, h - 0.012], [rimR - 0.008, h - 0.004], [rimR - 0.02, h - 0.014], [rimR - 0.028, h - 0.05], [rimR - 0.034, -h + 0.03]], lite ? 16 : 30);
    lathe("dark", [[rimR - 0.034, -h + 0.03], [0.001, -h + 0.03]], 18);                       // the back of the wheel
    if (!lite) lathe("disc", [[rimR * 0.28, h - 0.08], [rimR * 0.3, h - 0.098], [rimR * 0.66, h - 0.098], [rimR * 0.68, h - 0.11]], 24);
    if (look.caliper && !lite) {                           // a caliper gripping the disc, towards the back of the wheel
      var rows = [];
      for (i = 0; i <= 8; i++) { var an = -0.55 + 1.1 * i / 8; rows.push([[rimR * 0.5, h - 0.086], [rimR * 0.5, h - 0.07], [rimR * 0.6, h - 0.062], [rimR * 0.8, h - 0.062], [rimR * 0.86, h - 0.072], [rimR * 0.86, h - 0.1]].map(function (q) { return [q[1], q[0] * Math.sin(an), q[0] * Math.cos(an)]; })); }
      pile.grid("caliper", rows, false);
    }
    var hubX = h - (look.dish === undefined ? 0.034 : look.dish), lipX = h - 0.016;
    if (look.kind === "cover") {
      // A full aero cover: a shallow dome with swept blades standing a little proud of it.
      lathe("spoke", [[0.001, lipX + 0.018], [rimR * 0.4, lipX + 0.016], [rimR * 0.8, lipX + 0.01], [rimR - 0.006, lipX + 0.004]], lite ? 16 : 30);
    }
    // Spokes: each one a smooth arched bar from the hub out to the rim. (On a cover they are its blades.)
    var cover = look.kind === "cover", r0 = rimR * (cover ? 0.3 : 0.14), r1 = rimR - (cover ? 0.02 : 0.016), twin = look.kind === "twin";
    var steps = lite ? 3 : 6;
    for (i = 0; i < n; i++) (twin ? [-1, 1] : [0]).forEach(function (side) {
      var rows = [], base = 2 * Math.PI * i / n;
      for (var s = 0; s <= steps; s++) {
        var t = s / steps, r = lerp(r0, r1, t), wdt = lerp(look.wide || 0.05, look.tip === undefined ? (look.wide || 0.05) * 0.7 : look.tip, t) * rimR * (cover ? 1 : 1.3);
        var ang = base + (look.sweep || 0) * t * t + side * lerp(0.05, look.spread || 0.2, t), x = cover ? lerp(lipX + 0.02, lipX + 0.008, t) : lerp(hubX, lipX, Math.pow(t, 1.6)), row = [];
        (cover ? [[-0.5, -0.03], [-0.36, -0.008], [0, 0], [0.36, -0.008], [0.5, -0.03]] : [[-0.5, -0.02], [-0.45, -0.004], [-0.3, 0], [0.3, 0], [0.45, -0.004], [0.5, -0.02]]).forEach(function (c) {
          var off = c[0] * wdt, cy = Math.cos(ang), sy = Math.sin(ang);
          row.push([x + (cover ? c[1] * 0.25 : c[1]), r * cy - off * sy, r * sy + off * cy]);
        });
        rows.push(row);
      }
      // A spoke is a solid bar: a flat face with a flank down each side. The flanks can be darker than the face, as on a machined wheel.
      if (cover) pile.grid("blade", rows, true);
      else if (lite) pile.grid("spoke", rows.map(function (q) { return [q[1], q[4]]; }), true);
      else { pile.grid("spoke", rows.map(function (q) { return q.slice(1, 5); }), true); pile.grid("pocket", rows.map(function (q) { return q.slice(0, 2); }), true); pile.grid("pocket", rows.map(function (q) { return q.slice(4, 6); }), true); }
    });
    pile.pod(cover ? "spoke" : "hub", hubX + (cover ? 0.066 : 0.004), 0, 0, 0.01, rimR * (cover ? 0.14 : 0.16), rimR * (cover ? 0.14 : 0.16), 0.85);      // the hub
    return (wheelShapes[key] = pile.make(THREE));
  }
  // One wheel. skin(kind, look) gives the material for "tyre", "rim", "spoke", "blade", "disc", "caliper" or "dark".
  function wheel(THREE, w, skin, lite) {
    var shapes = wheelGeometry(THREE, w.R, w.width, w.rimR, w.look, lite), g = new THREE.Group(), spin = new THREE.Group(), name;
    g.add(spin); g.userData.spin = spin;
    for (name in shapes) { var m = new THREE.Mesh(shapes[name], skin(name, w.look)); (name === "caliper" ? g : spin).add(m); }
    return g;
  }

  // ---- The cars.
  var CARS = {}, ORDER = [];
  function car(id, def) { def.id = id; CARS[id] = def; ORDER.push(id); }
  var kits = {};
  var tools = { onPanel: onPanel, onStrip: onStrip, onLenses: onLenses, onSide: onSide, onTop: onTop, onArch: onArch, onRail: onRail, onHandle: onHandle, mirrors: mirrors };
  // Everything needed to put one version of a car in the scene: its shapes, and where its wheels are.
  function kit(THREE, id, trimId, lite) {
    var key = id + "/" + trimId + (lite ? "/lite" : "");
    if (kits[key]) return kits[key];
    var def = CARS[id], trim = def.trims.filter(function (t) { return t.id === trimId; })[0] || def.trims[0];
    var S = def.shape(trim), sh = shapeOf(S, !!lite), pile = new Pile();
    def.dress(pile, sh, trim, tools);
    if (pile.pos.blinkR) {                                 // the turn signals were laid on both sides at once: part them into left and right
      var bp = pile.pos.blinkR, bi = pile.idx.blinkR, keepR = [], keepL = [];
      for (var t = 0; t < bi.length; t += 3) (bp[bi[t] * 3] > 0 ? keepR : keepL).push(bi[t], bi[t + 1], bi[t + 2]);
      pile.idx.blinkR = keepR; pile.pos.blinkL = bp; pile.idx.blinkL = keepL;
    }
    var half = (S.track || S.W - S.tw - 0.03) / 2;
    return (kits[key] = {
      def: def, trim: trim, S: S, sh: sh, body: bodyGeometry(THREE, sh, lite), parts: pile.make(THREE),
      wheels: [[half, sh.z(sh.axF), true], [-half, sh.z(sh.axF), true], [half, sh.z(sh.axR), false], [-half, sh.z(sh.axR), false]],
      drop: trim.drop || 0
    });
  }
  function find(key) {                                     // "y/premium-awd" to its model and version (the first of each if there is no such car)
    var a = String(key || "").split("/"), def = CARS[a[0]] || CARS[ORDER[0]], trim = def.trims.filter(function (t) { return t.id === a[1]; })[0] || def.trims[0];
    return { def: def, trim: trim, key: def.id + "/" + trim.id };
  }

  // ---- Paint, glass and metal.
  // Car paint is built in layers, like the real thing. Underneath is the colour, with tiny metal
  // flakes lying in it at slightly different angles: each flake catches the light by itself, which
  // is what makes metallic paint sparkle. Over that lies a glass-smooth coat of clear lacquer,
  // which mirrors the sky sharply. Each finish mixes these differently.
  var FINISH = {
    metal: { metal: 0.32, rough: 0.3, coat: 1, coatRough: 0.03, flake: 0.1, env: 1, deep: 1.15 },      // metallic: plenty of flake
    pearl: { metal: 0.18, rough: 0.3, coat: 1, coatRough: 0.03, flake: 0.05, env: 1, deep: 1.08 },       // pearl: a finer, softer glow
    solid: { metal: 0.04, rough: 0.4, coat: 1, coatRough: 0.025, flake: 0, env: 1, deep: 1 },           // plain gloss: colour and lacquer only
    satin: { metal: 0.35, rough: 0.42, coat: 0.6, coatRough: 0.16, flake: 0.05, env: 0.7, deep: 1.05 }    // a soft half-matt sheen
  };
  // The lacquer on a real car is thick and polished, and mirrors more than the thin clear coat the
  // 3D library assumes. This makes that top layer over twice as reflective, so the sky, the
  // horizon and the sun show in it as sharp shapes. (A screen cannot show how bright a real sky is
  // next to paint, so the mirror is made stronger than in life to give the same look.)
  function lacquer(shader) {
    var chunk = window.THREE.ShaderChunk.lights_physical_pars_fragment.split("vec3( DEFAULT_SPECULAR_COEFFICIENT ), material.clearcoatRoughness )").join("vec3( 0.09 ), material.clearcoatRoughness )");
    shader.fragmentShader = shader.fragmentShader.replace("#include <lights_physical_pars_fragment>", chunk);
    // The flakes are looked up by where a point is on the car, from three sides at once, and not from a
    // flat unwrapping of the body: an unwrapping stretches on the nose and tail, where it smeared the flakes into streaks.
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFlakeAt;\nvarying vec3 vFlakeFace;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFlakeAt = position * " + UV.toFixed(2) + ";\nvFlakeFace = normal;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vFlakeAt;\nvarying vec3 vFlakeFace;")
      .replace("#include <normal_fragment_maps>", [
        "#ifdef USE_NORMALMAP",
        "  vec3 flakeW = vFlakeFace * vFlakeFace; flakeW /= ( flakeW.x + flakeW.y + flakeW.z + 0.0001 );",
        "  vec2 flake = ( texture2D( normalMap, vFlakeAt.zy ).xy * flakeW.x + texture2D( normalMap, vFlakeAt.xz ).xy * flakeW.y + texture2D( normalMap, vFlakeAt.xy ).xy * flakeW.z ) * 2.0 - 1.0;",
        "  flake *= normalScale;",
        "  vec3 flakeT = cross( normal, abs( normal.y ) < 0.9 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 ) ); flakeT = normalize( flakeT );",
        "  normal = normalize( normal + flakeT * flake.x + cross( normal, flakeT ) * flake.y );",
        "#endif"
      ].join("\n"));
  }
  var skins = null;
  function makeSkins(THREE, env) {
    if (skins) return skins;
    // The flakes: most of the paint lies flat, and about one speck in four is a flake tilted some way.
    function flakes(size, seed, mip) {
      var cv = document.createElement("canvas"); cv.width = cv.height = size;
      var x = cv.getContext("2d"), img = x.createImageData(size, size), v = seed, r = function () { v = (v * 16807) % 2147483647; return v / 2147483647; };
      for (var i = 0; i < size * size; i++) {
        var tilt = r() < 0.26 ? 230 : 26;
        img.data[i * 4] = 128 + (r() - 0.5) * tilt; img.data[i * 4 + 1] = 128 + (r() - 0.5) * tilt; img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = 255;
      }
      x.putImageData(img, 0, 0);
      var t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }      // close up, every flake stays a separate glint
      return t;
    }
    function gloss(colour, shine, mirror, spec) { return new THREE.MeshPhongMaterial({ color: colour, shininess: shine, specular: spec || 0xffffff, envMap: env, combine: THREE.MixOperation, reflectivity: mirror }); }
    skins = {
      env: env, flakeNear: flakes(256, 77, true), alloy: {}, tunnels: {}, pics: {},
      glass: gloss(0x05080b, 220, 0.4, 0xe6eef5),          // dark tinted glass that mirrors the sky
      black: gloss(0x101214, 140, 0.22, 0xb4b9bf),          // gloss black trim
      clad: new THREE.MeshPhongMaterial({ color: 0x24272b, shininess: 12, specular: 0x33363a }),      // grained plastic
      rim: new THREE.MeshPhongMaterial({ color: 0x565a60, shininess: 30, specular: 0x55595e }),      // a lighter grey plastic, for the edges round a dark bumper
      seam: new THREE.MeshBasicMaterial({ color: 0x0a0b0d }),
      lamp: gloss(0x14181d, 220, 0.3, 0xcfd8e4),          // the dark glass over a headlight
      clear: gloss(0x8b9197, 200, 0.3), ruby: gloss(0x5c0f12, 180, 0.16, 0xd8a0a0), orange: gloss(0xc9741a, 150, 0.1, 0xe8c9a0),      // the unlit parts of a lamp: clear glass, a red reflector, and an amber one
      dim: {},                                             // plain greys that hold a lamp's colour down, for its softer parts
      plate: new THREE.MeshPhongMaterial({ color: 0xf1f1ec, shininess: 30, specular: 0x444444 }),
      chrome: gloss(0xdfe4e8, 220, 0.75), silver: gloss(0xb4b8bd, 110, 0.3, 0xcccccc),
      amber: new THREE.MeshBasicMaterial({ color: 0xffb52e, fog: false }), reverse: new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }),
      tyre: new THREE.MeshPhongMaterial({ color: 0x1e1f21, shininess: 22, specular: 0x4a4b4d }),
      disc: gloss(0x60646a, 120, 0.3, 0xdddddd), tunnel: new THREE.MeshBasicMaterial({ color: 0x08090a, side: THREE.DoubleSide })
    };
    return skins;
  }
  function wheelSkin(THREE, sk) {
    return function (kind, look) {
      if (kind === "tyre") return sk.tyre;
      if (kind === "dark") return sk.tunnel;
      if (kind === "disc") return sk.disc;
      var colour = kind === "caliper" ? look.caliper : kind === "blade" ? (look.blade || look.colour) : kind === "rim" ? (look.rim || look.colour) : kind === "hub" ? (look.hub || look.colour) : kind === "pocket" ? (look.pocket || look.colour) : look.colour;
      var matt = look.matt && kind !== "caliper", key = colour + (matt ? "m" : "g");
      if (!sk.alloy[key]) { sk.alloy[key] = new THREE.MeshPhongMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.22, shininess: matt ? 30 : 170, specular: matt ? 0x666666 : 0xffffff, envMap: sk.env, combine: THREE.MixOperation, reflectivity: matt ? 0.07 : 0.3 }); sk.alloy[key].userData.mirror = matt ? 0.07 : 0.3; }
      return sk.alloy[key];
    };
  }
  // Day and night: how strongly glass, chrome and wheels mirror the sky (k: 0 at night to 1 under a bright sun).
  function shine(k) {
    if (!skins) return;
    skins.glass.reflectivity = 0.12 + 0.3 * k; skins.lamp.reflectivity = 0.07 + 0.24 * k; skins.clear.reflectivity = 0.07 + 0.24 * k; skins.chrome.reflectivity = 0.25 + 0.5 * k; skins.black.reflectivity = 0.05 + 0.2 * k;
    skins.silver.reflectivity = 0.08 + 0.24 * k; skins.disc.reflectivity = 0.08 + 0.24 * k;
    for (var key in skins.alloy) skins.alloy[key].reflectivity = skins.alloy[key].userData.mirror * (0.25 + 0.75 * k);
  }
  // One whole car, ready for the scene: nose towards minus z, wheels on the ground at y = 0.
  // o: { env: what shiny things mirror, near: true for a car seen close up (your own) }
  function build(THREE, key, o) {
    var f = find(key), lite = !o.near, k = kit(THREE, f.def.id, f.trim.id, lite), sk = makeSkins(THREE, o.env), S = k.S, w = k.trim.wheel, n;
    var car = new THREE.Group(), u = car.userData, hull = new THREE.Group();
    u.key = f.key; u.kit = k; u.half = S.L / 2; u.hull = hull;
    hull.position.y = -k.drop; car.add(hull);
    u.body = new THREE.MeshPhysicalMaterial({ color: 0x888888, metalness: 0.5, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.03, envMap: o.env, envMapIntensity: 1, normalMap: o.near ? sk.flakeNear : null });      // (metal flakes only on your own car: on the others they are too far away to see)
    u.body.onBeforeCompile = lacquer;
    u.tail = new THREE.MeshBasicMaterial({ color: 0x8f2019, fog: false });
    u.head = new THREE.MeshBasicMaterial({ color: 0xf4f1dc, fog: false });
    u.high = new THREE.MeshBasicMaterial({ color: 0x3a0d0c, fog: false });      // the high-mount brake light, lit only when braking
    // The softer parts of a lamp, such as a glow beside a line of light: the very same colour, held down a little,
    // so that they brighten and dim with the lamp.
    var softer = function (tint, k) {
      var t = sk.dim[k] || (sk.dim[k] = new THREE.DataTexture(new Uint8Array([k, k, k, 255]), 1, 1, THREE.RGBAFormat)), m = new THREE.MeshBasicMaterial({ map: t, fog: false });
      t.needsUpdate = true; m.color = tint.color; return m;
    };
    u.headSoft = softer(u.head, 128); u.tailSoft = softer(u.tail, 138);
    // Some lamps are clear glass until they are switched on. Their light is a layer of its own (the parts "litTail" and
    // "litGlow"), which is only there while the tail lights or the brake lights are on. litGlow fades out downwards.
    if (k.parts.litGlow) { u.tailGlow = new THREE.MeshBasicMaterial({ map: picture(THREE, "glow", function (d) { d.fade(0.2, 0.8); }), fog: false }); u.tailGlow.color = u.tail.color; }
    // Parts with a picture on them (a grille's mesh), lit by the scene like any trim.
    var pics = f.def.pics || {}, pictured = {};
    for (n in pics) (function (nm) {
      var pk = f.def.id + "/" + nm;
      pictured[nm] = sk.pics[pk] || (sk.pics[pk] = new THREE.MeshPhongMaterial({ map: picture(THREE, pk, pics[nm]), color: 0xffffff, shininess: 50, specular: 0x666666, alphaTest: 0.5 }));
    })(n);
    var map = { paint: u.body, paintParts: u.body, glass: sk.glass, black: sk.black, clad: sk.clad, rim: sk.rim, seam: sk.seam, tail: u.tail, head: u.head, tailSoft: u.tailSoft, headSoft: u.headSoft, lamp: sk.lamp, clear: sk.clear, ruby: sk.ruby, orange: sk.orange, high: u.high, plate: sk.plate, chrome: sk.chrome, silver: sk.silver, blinkL: sk.amber, blinkR: sk.amber, reverse: sk.reverse, litTail: u.tail, litGlow: u.tailGlow };
    for (n in pictured) map[n] = pictured[n];
    hull.add(new THREE.Mesh(k.body.geometry, k.body.names.map(function (nm) { return map[nm] || sk.black; })));
    u.blinkL = new THREE.Group(); u.blinkR = new THREE.Group(); u.reverse = new THREE.Group(); u.lit = new THREE.Group();
    [u.blinkL, u.blinkR, u.reverse, u.lit].forEach(function (g) { g.visible = false; hull.add(g); });
    for (n in k.parts) {
      var part = new THREE.Mesh(k.parts[n], map[n] || sk.black);
      if (n === "blinkL" || n === "blinkR" || n === "reverse") u[n].add(part); else (n === "litTail" || n === "litGlow" ? u.lit : hull).add(part);
    }
    // Wheels: the front pair turn with the steering, and all four roll.
    u.front = []; u.rolls = [];
    var skin = wheelSkin(THREE, sk);
    k.wheels.forEach(function (at) {
      var steer = new THREE.Group(), wh = wheel(THREE, w, skin, lite);
      steer.position.set(at[0], w.R, at[1]); if (at[0] < 0) wh.rotation.y = Math.PI;
      steer.add(wh); car.add(steer); if (at[2]) u.front.push(steer);
      u.rolls.push({ spin: wh.userData.spin, way: at[0] < 0 ? 1 : -1, R: w.R });
    });
    // The dark hollow inside each wheel arch.
    var tk = [k.sh.Ra, k.wheels[0][0], S.tw].join();
    if (!sk.tunnels[tk]) { sk.tunnels[tk] = new THREE.CylinderGeometry(k.sh.Ra - 0.012, k.sh.Ra - 0.012, 2 * (k.wheels[0][0] - S.tw / 2) - 0.02, 14, 1, true, -Math.PI / 2, Math.PI); sk.tunnels[tk].rotateZ(Math.PI / 2); }
    [k.sh.axF, k.sh.axR].forEach(function (ax) { var t = new THREE.Mesh(sk.tunnels[tk], sk.tunnel); t.position.set(0, S.R - 0.02, k.sh.z(ax)); hull.add(t); });
    return car;
  }
  // Paint a car. paint: one of the car list's colours ({ hex, finish }), or just a colour.
  // dim: 0 to 1, how far the colour is darkened (at night); sky: how strongly the sky shows in the lacquer.
  function paintCar(car, paint, dim, sky) {
    var u = car.userData, hex = paint && paint.hex ? paint.hex : paint, fin = FINISH[(paint && paint.finish) || "metal"] || FINISH.metal, m = u.body;
    m.color.set(hex);
    var luma = 0.3 * m.color.r + 0.59 * m.color.g + 0.11 * m.color.b;
    // Metal flakes carry the colour in their reflections, so the colour itself is made a little richer to match.
    if (fin.deep !== 1) { var hsl = {}; m.color.getHSL(hsl); m.color.setHSL(hsl.h, Math.min(1, hsl.s * fin.deep), hsl.l); }
    // Very pale paint is held a little below full white, so that it still shows light and shade and does not wash out flat.
    m.color.multiplyScalar(1 - 0.2 * luma * luma);
    if (dim) m.color.multiplyScalar(1 - dim * 0.8);
    m.metalness = fin.metal; m.roughness = fin.rough; m.clearcoat = fin.coat; m.clearcoatRoughness = fin.coatRough; m.normalScale.set(fin.flake, fin.flake);
    m.envMapIntensity = (sky === undefined ? 1 : sky) * fin.env * (0.8 - 0.22 * luma);      // (pale paint is bright already: it needs less of the sky added to it)
  }

  window.DriveCars = { curve: curve, shapeOf: shapeOf, kit: kit, wheel: wheel, build: build, paintCar: paintCar, shine: shine, CARS: CARS, ORDER: ORDER, car: car, find: find, lerp: lerp, clamp: clamp };
})();
