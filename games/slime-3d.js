// The finished slime for Slime lab: a round blob of glossy slime you can press and drag.
//
// The slime is a sheet of points, each with a height. Your finger pushes a dent into it, piles
// slime up round the dent, and drags the surface along as it moves, which makes folds and
// streaks. Left alone, the slime slowly oozes flat again. three.js draws the sheet with a small
// shader (a program run by the graphics chip for every pixel) that adds the wet shine, the fine
// grain and the glitter. If three.js or WebGL is missing, Slime lab uses its older picture instead.
(function () {
  window.Slime3D = {
    make: function (W, H) {
      var THREE = window.THREE;
      if (!THREE) return null;
      var renderer;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return null; }
      renderer.setClearColor(0x000000, 0);                  // see-through round the slime, so the table shows
      var blob = { x: W / 2, y: H / 2, R: 90 };             // the slime is a round dome: its middle and how far it reaches

      // ---- The sheet: GW by GH points, CELL game units apart.
      // The sheet is wider than the picture (PAD points more on each side), so pieces of slime that
      // have been pulled out to the sides are still there when you look from your seat.
      var PAD = 20, CELL = W / 96, GW = 97 + 2 * PAD, X0 = -PAD * CELL, GH = Math.round(H / CELL) + 1, N = GW * GH;
      var h = new Float32Array(N), vel = new Float32Array(N), tmp = new Float32Array(N), rest = new Float32Array(N);
      function rnd(x, y) { var v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }
      function smooth(x, y) {                               // gentle random hills
        var xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        var a = rnd(xi, yi), b = rnd(xi + 1, yi), c = rnd(xi, yi + 1), d = rnd(xi + 1, yi + 1);
        return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
      }
      // How the slime lies when left alone: soft folds, like a sheet that was poured out.
      function settle(seed) {
        for (var j = 0; j < GH; j++) for (var i = 0; i < GW; i++) {
          var x = X0 + i * CELL, y = j * CELL;
          var bend = smooth(x / 70 + seed, y / 70) * 2.2;
          var fold = 1 - Math.abs(2 * smooth(x / 46 + bend + seed * 3, y / 46 - bend) - 1);     // ridges
          var fine = 1 - Math.abs(2 * smooth(x / 19 + seed, y / 19 + bend) - 1);
          rest[j * GW + i] = fold * fold * 1.3 + fine * 0.2 - 0.7;       // nearly smooth: fresh slime, with only a hint of a ripple
          h[j * GW + i] = 0; vel[j * GW + i] = 0;
        }
      }
      settle(1);

      // ---- The picture
      var scene = new THREE.Scene();
      var above = new THREE.OrthographicCamera(0, W, 0, -H, -200, 200);      // straight down, so the screen and the sheet line up
      var seat = new THREE.PerspectiveCamera(70, W / H, 5, 4000), camera = above, pov = false, viewKey = "";   // or from where you sit
      var pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), index = [];
      for (var j = 0; j < GH; j++) for (var i = 0; i < GW; i++) { var o = (j * GW + i) * 3; pos[o] = X0 + i * CELL; pos[o + 1] = -j * CELL; }
      for (j = 0; j < GH - 1; j++) for (i = 0; i < GW - 1; i++) { var a = j * GW + i; index.push(a, a + GW, a + 1, a + 1, a + GW, a + GW + 1); }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setIndex(index);
      var uniforms = { uMid: { value: new THREE.Vector2(W / 2, H / 2) }, uR: { value: 90 }, uCol: { value: new THREE.Color(0xc0308a) }, uGlit: { value: 0.1 }, uT: { value: 0 }, uDim: { value: 1 },
        uPart: { value: [] }, uShape: { value: [] }, uCount: { value: 1 },      // the pieces of the slime (see "Stretching" below): middle and half-stretch of each; its lump size and how its two lumps blend
        uFold: { value: new THREE.Vector4(0, 0, 1, 0) }, uFoldOn: { value: 0 }, uFlap: { value: 0 } };   // uFold: a point on the fold line, and which way the folded side lies
      for (var pk = 0; pk < 8; pk++) { uniforms.uPart.value.push(new THREE.Vector4(W / 2, H / 2, 0, 0)); uniforms.uShape.value.push(new THREE.Vector2(60, 1)); }
      // The slime is drawn twice when it is folded: once as it lies, with the folded part cut
      // away, and once more for the flap, which is that part flipped over the fold line.
      function makeMaterial(flap) {
        var mine = {}; for (var name in uniforms) mine[name] = uniforms[name];
        mine.uFlap = { value: flap ? 1 : 0 };
        return new THREE.ShaderMaterial({
        uniforms: mine, depthTest: !flap, side: THREE.DoubleSide,
        vertexShader: [
          "varying vec3 vN; varying vec2 vP; varying float vH; varying float vSide;",
          "uniform vec4 uFold; uniform float uFlap;",
          "void main() { vec3 nn = normal; vec3 p = position; vP = vec2(position.x, -position.y); vH = position.z;",
          "  vSide = dot(vP - uFold.xy, uFold.zw);",                      // how far this point is past the fold line
          "  if (uFlap > 0.5) {",                                          // the flap: mirror the point, and its slope, in the fold line
          "    vec2 r = vP - 2.0 * vSide * uFold.zw; p = vec3(r.x, -r.y, position.z);",
          "    vec2 nw = vec2(uFold.z, -uFold.w); nn.xy = nn.xy - 2.0 * dot(nn.xy, nw) * nw;",
          "  }",
          "  vN = nn; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }"
        ].join("\n"),
        fragmentShader: [
          "precision highp float;",
          "varying vec3 vN; varying vec2 vP; varying float vH; varying float vSide;",
          "uniform vec4 uFold; uniform float uFoldOn; uniform float uFlap;",
          "uniform vec3 uCol; uniform float uGlit; uniform float uT; uniform float uDim; uniform vec2 uMid; uniform float uR;",
          "uniform vec4 uPart[8]; uniform vec2 uShape[8]; uniform float uCount;",
          // The slime is up to eight pieces. Each piece is two round lumps blended together. Sitting
          // on the same spot they make one circle; pulled apart they make a neck between them.
          // within: how far inside the outline of the nearest piece this point is (below 0: outside).
          "float within(vec2 p) { float m = -1000.0;",
          "  for (int i = 0; i < 8; i++) { if (float(i) < uCount) { vec4 q = uPart[i]; float a = length(p - q.xy - q.zw), b = length(p - q.xy + q.zw), k = max(uShape[i].y, 0.001);",
          "    float t = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); m = max(m, uShape[i].x - (mix(b, a, t) - k * t * (1.0 - t))); } }",
          "  return m; }",
          "float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
          "float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);",
          "  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }",
          "float grain(vec2 p) { return noise(p) * 0.5 + noise(p * 2.3 + 7.0) * 0.3 + noise(p * 5.1 + 3.0) * 0.2; }",
          "void main() {",
          "  if (uFlap > 0.5 && (uFoldOn < 0.5 || vSide <= 0.0)) discard;",   // the flap is only the folded part
          "  if (uFlap < 0.5 && uFoldOn > 0.5 && vSide > 0.0) discard;",      // and that part is gone from underneath
          // the fine grain of the surface tilts the light a little at every pixel
          "  vec2 q = vP * 0.42; float e = 0.5;",
          "  float g0 = grain(q), gx = grain(q + vec2(e, 0.0)), gy = grain(q + vec2(0.0, e));",
          "  vec3 N = normalize(vN + vec3(g0 - gx, gy - g0, 0.0) * 0.045);",
          "  vec3 V = vec3(0.0, 0.0, 1.0);",
          "  vec3 L = normalize(vec3(-0.5, 0.6, 0.62)), L2 = normalize(vec3(0.7, -0.4, 0.6));",
          "  vec3 Hh = normalize(L + V), H2 = normalize(L2 + V);",
          "  float lit = smoothstep(0.25, 1.0, max(dot(N, L), 0.0) * 0.8 + 0.2);",
          // colour: deep in the dents and shaded sides, bright and a little milky on the ridges
          "  vec3 deep = uCol * uCol * 0.55, bright = mix(uCol, vec3(1.0), 0.16);",
          "  vec3 col = mix(deep, bright, lit);",
          "  col *= 1.0 - 0.4 * smoothstep(0.0, -9.0, vH);",
          "  col += uCol * 0.22 * smoothstep(1.0, 8.0, vH);",
          // the wet shine: a sharp highlight, a soft glow round it, and a fainter one from a second light
          "  float s1 = max(dot(N, Hh), 0.0), s2 = max(dot(N, H2), 0.0);",
          "  col += vec3(1.0) * (pow(s1, 120.0) * 1.0 + pow(s1, 26.0) * 0.2 + pow(s2, 80.0) * 0.3);",
          "  col += mix(uCol, vec3(1.0), 0.5) * pow(1.0 - N.z, 2.0) * 0.5;",
          // glitter: tiny flakes, each tilted its own way, that flash when they catch the light
          "  vec2 cell = floor(vP * 1.9), inCell = fract(vP * 1.9) - 0.5;",
          "  float r = hash(cell);",
          "  vec3 flake = normalize(N + vec3(hash(cell + 1.3) - 0.5, hash(cell + 7.7) - 0.5, 0.0) * 1.3);",
          "  float flash = pow(max(dot(flake, Hh), 0.0), 26.0) + 0.6 * pow(max(dot(flake, H2), 0.0), 26.0);",
          "  float twinkle = 0.65 + 0.35 * sin(uT * 2.5 + r * 60.0);",
          "  float dotShape = smoothstep(0.5, 0.12, length(inCell + vec2(hash(cell + 3.1), hash(cell + 5.9)) * 0.4 - 0.2));",
          "  col += step(1.0 - uGlit, r) * flash * twinkle * dotShape * mix(vec3(1.0), bright, 0.25) * 1.8;",
          // folded: the flap is a touch darker by its crease, and casts a soft shadow on the slime under it
          "  if (uFlap > 0.5) col *= 0.82 + 0.18 * smoothstep(0.0, 7.0, vSide);",
          "  else if (uFoldOn > 0.5) { vec2 r = vP - 2.0 * vSide * uFold.zw; col *= 1.0 - 0.38 * smoothstep(uR + 8.0, uR - 3.0, length(r - uMid)) * smoothstep(0.0, -2.0, vSide); }",
          // only the round blob is drawn: the edge fades out over a pixel or two so it is smooth
          "  float edge = smoothstep(0.0, 1.2, within(vP));",
          "  if (edge <= 0.0) discard;",
          "  gl_FragColor = vec4(col * uDim * edge, edge);",
          "}"
        ].join("\n")
        });
      }
      var material = makeMaterial(false), flapMaterial = makeMaterial(true);
      var base = new THREE.Mesh(geo, material), flap = new THREE.Mesh(geo, flapMaterial);
      base.frustumCulled = false; flap.frustumCulled = false; flap.renderOrder = 2; flap.visible = false;
      scene.add(base); scene.add(flap);
      // Light for your hand (see hand-3d.js), which is shown in this picture too. The slime has its own shine and takes no notice of it.
      scene.add(new THREE.AmbientLight(0xffffff, 0.78)); var lamp = new THREE.DirectionalLight(0xffffff, 0.62); lamp.position.set(-140, 180, 320); scene.add(lamp);

      // ---- Your finger
      var finger = null;                                   // { x, y, vx, vy } while pressing
      var sizeW = 0, sizeH = 0, time = 0, pokes = 0;
      function dab(x, y, vx, vy, dt) {
        var R = 15, reach = Math.ceil(R * 3 / CELL), ci = Math.round((x - X0) / CELL), cj = Math.round(y / CELL);
        var speed = Math.sqrt(vx * vx + vy * vy), ux = speed > 1 ? vx / speed : 0, uy = speed > 1 ? vy / speed : 0;
        var carry = Math.min(speed * dt, CELL * 2.5);       // how far the surface is dragged this step
        var i, j, k;
        // 1. drag the surface along with the finger: this is what draws out the folds
        if (carry > 0.01) {
          for (j = Math.max(1, cj - reach); j <= Math.min(GH - 2, cj + reach); j++) for (i = Math.max(1, ci - reach); i <= Math.min(GW - 2, ci + reach); i++) {
            var dx = X0 + i * CELL - x, dy = j * CELL - y, w = Math.exp(-(dx * dx + dy * dy) / (R * R * 1.6));
            var sx = i - ux * carry * w / CELL, sy = j - uy * carry * w / CELL;
            var x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
            x0 = Math.max(0, Math.min(GW - 2, x0)); y0 = Math.max(0, Math.min(GH - 2, y0)); k = y0 * GW + x0;
            tmp[j * GW + i] = (h[k] * (1 - fx) + h[k + 1] * fx) * (1 - fy) + (h[k + GW] * (1 - fx) + h[k + GW + 1] * fx) * fy;
          }
          for (j = Math.max(1, cj - reach); j <= Math.min(GH - 2, cj + reach); j++) for (i = Math.max(1, ci - reach); i <= Math.min(GW - 2, ci + reach); i++) h[j * GW + i] = tmp[j * GW + i];
        }
        // 2. push a dent under the finger, and pile the slime it pushed out round the edge (more in front)
        var push = (26 + speed * 0.25) * dt;
        for (j = Math.max(0, cj - reach); j <= Math.min(GH - 1, cj + reach); j++) for (i = Math.max(0, ci - reach); i <= Math.min(GW - 1, ci + reach); i++) {
          dx = X0 + i * CELL - x; dy = j * CELL - y;
          var d = Math.sqrt(dx * dx + dy * dy) / R, ahead = d > 0.01 ? (dx * ux + dy * uy) / (d * R) : 0;
          k = j * GW + i;
          var dent = Math.exp(-d * d * 1.4), rim = Math.exp(-(d - 1.55) * (d - 1.55) * 3.2) * (0.55 + 0.6 * ahead);
          h[k] += (-13 - h[k]) * dent * Math.min(1, 14 * dt) + rim * 0.5 * push;   // pressed down to about 13 units deep
          vel[k] *= 1 - dent;                                // held still under the finger
          if (h[k] > 14) h[k] = 14;
        }
      }
      // Slime is springy: let go and a dent bounces back up, overshoots, and sends a wobble across
      // the surface that dies away. Each point has a height and a speed, like a weight on a spring
      // that is also tied to its four neighbours.
      function ooze(dt) {
        var i, j, k, part = dt / 2;
        for (var twice = 0; twice < 2; twice++) {
          for (j = 1; j < GH - 1; j++) for (i = 1; i < GW - 1; i++) {
            k = j * GW + i;
            vel[k] += ((h[k - 1] + h[k + 1] + h[k - GW] + h[k + GW] - 4 * h[k]) * 85 - h[k] * 16) * part;
            vel[k] *= 1 - 2.4 * part;
            tmp[k] = h[k] + vel[k] * part;
          }
          for (j = 1; j < GH - 1; j++) for (i = 1; i < GW - 1; i++) { k = j * GW + i; h[k] = tmp[k]; }
        }
      }
      // The whole blob bounces too: "squash" swings above and below 0 after every press and let-go.
      var squash = 0, squashV = 0, size = 90;
      // Bouncing (the B key) throws the blob up off the table: lift is how high it is, home is where it rests.
      // Squeezing (holding the up and down arrows together) presses it flat and wide until you let go.
      var lift = 0, liftV = 0, home = { x: W / 2, y: H / 2 }, squeezed = false, hops = 0, pinch = 0, pinchV = 0;
      // Folding. Drag from the edge and that edge comes with your finger, folding the slime over
      // along a straight crease. from: the point on the edge you took. at: where it is now (it
      // follows "to" on a spring, so the flap wobbles). Drag it back, or let go early, to unfold.
      var fold = { on: false, held: false, from: { x: 0, y: 0 }, at: { x: 0, y: 0 }, v: { x: 0, y: 0 }, to: { x: 0, y: 0 } }, folds = 0;
      function foldStep(dt) {
        if (!fold.on) { uniforms.uFoldOn.value = 0; flap.visible = false; return; }
        fold.v.x += ((fold.to.x - fold.at.x) * 150 - fold.v.x * 9) * dt; fold.v.y += ((fold.to.y - fold.at.y) * 150 - fold.v.y * 9) * dt;
        fold.at.x += fold.v.x * dt; fold.at.y += fold.v.y * dt;
        var dx = fold.from.x - fold.at.x, dy = fold.from.y - fold.at.y, d = Math.sqrt(dx * dx + dy * dy);
        var home = fold.to.x === fold.from.x && fold.to.y === fold.from.y;
        if (!fold.held && home && d < 1.2 && Math.abs(fold.v.x) + Math.abs(fold.v.y) < 8) { fold.on = false; uniforms.uFoldOn.value = 0; flap.visible = false; return; }   // fully open again
        // Past the edge (the spring overshoots as it opens) nothing is folded.
        var ox = fold.at.x - blob.x, oy = fold.at.y - blob.y, showing = d > 0.6 && ox * ox + oy * oy < size * size;
        uniforms.uFoldOn.value = showing ? 1 : 0; flap.visible = showing;
        if (showing) uniforms.uFold.value.set((fold.from.x + fold.at.x) / 2, (fold.from.y + fold.at.y) / 2, dx / d, dy / d);
      }
      // ---- Stretching. The slime is a family of pieces. It starts as one piece. A piece is two
      // lumps, "sep" apart from its middle along its own direction (across the table, or away from
      // you); normally they sit on the same spot and make one round blob. Hold stretch and the
      // lumps of the chosen piece move apart with a neck between them. Let go and the piece
      // STAYS as it is. Pulled too far, the neck snaps: the piece becomes two smaller round
      // pieces, which you can choose (touch one) and stretch again, the other way. Hold merge and
      // the chosen piece is pushed back together, and then joined with the piece it came from.
      // A piece: cx, cy (its middle, from the middle of the whole slime), full (its radius as one
      // round blob), ax (0: its lumps part sideways; 1: away from you), sep, k (how strongly its
      // lumps blend), apart (its neck has just snapped), up (the piece it came from), kids (the
      // two pieces it became, or null while it is one piece).
      var MOST = 8, SMALLEST = 40;                          // never more pieces than this; a piece smaller than this cannot be pulled in two
      var root = null, sel = null, bits = [], shapes = [], lobe = 60, pulling = false, merging = false, snaps = 0, joins = 0, snapped = false, tooSmall = false, letGo = false;      // letGo: it has just snapped, and nothing is pulled until you let go of Stretch
      function piece(cx, cy, full, ax, up) { return { cx: cx, cy: cy, full: full, ax: ax, sep: 0, k: 1.1 * full, apart: false, up: up, kids: null }; }
      function gather(n, out) { if (n.kids) { gather(n.kids[0], out); gather(n.kids[1], out); } else out.push(n); return out; }
      function isRound(n) { return !n.kids && !n.apart && n.sep < 0.5; }
      function holds(n, m) { while (m) { if (m === n) return true; m = m.up; } return false; }      // is piece m part of what n became?
      function blend(a, b, k) { k = Math.max(k, 0.001); var t = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b + (a - b) * t - k * t * (1 - t); }
      // Each piece as it is drawn right now: squashing and squeezing make the whole slime a little bigger or smaller.
      function measure() {
        var f = blob.R / Math.max(1, size);
        bits = gather(root, []); shapes.length = 0;
        for (var i = 0; i < bits.length; i++) {
          var n = bits[i], s = n.sep * f, l = n.full * 0.725 * f, k = n.k * f;
          var q = { x: blob.x + n.cx, y: blob.y + n.cy, sx: n.ax ? 0 : s, sy: n.ax ? s : 0, sep: s, lobe: l, k: k, full: n.full * f, deep: l - blend(0, 2 * s, k), n: n };
          shapes.push(q);
          uniforms.uPart.value[i].set(q.x, q.y, q.sx, q.sy); uniforms.uShape.value[i].set(l, k);
        }
        uniforms.uCount.value = bits.length;
        lobe = root.full * 0.725 * f; uniforms.uR.value = lobe;
      }
      function inPiece(q, x, y) {                          // how far inside the outline of piece q the point is (below 0: outside)
        var ax = x - q.x - q.sx, ay = y - q.y - q.sy, bx = x - q.x + q.sx, by = y - q.y + q.sy;
        return q.lobe - blend(Math.sqrt(ax * ax + ay * ay), Math.sqrt(bx * bx + by * by), q.k);
      }
      function pieceAt(x, y) { for (var i = 0; i < shapes.length; i++) if (inPiece(shapes[i], x, y) > 0) return shapes[i].n; return null; }
      function whole() { return bits.length === 1 && !root.apart && root.sep <= 2; }      // one piece, not stretched: it can be folded
      // The neck has gone and the two halves have come to rest: from now on they are two pieces.
      function part(n) {
        var ux = n.ax ? 0 : 1, uy = n.ax ? 1 : 0, f = n.full * 0.725;
        n.kids = [piece(n.cx - n.sep * ux, n.cy - n.sep * uy, f, 1 - n.ax, n), piece(n.cx + n.sep * ux, n.cy + n.sep * uy, f, 1 - n.ax, n)];
        n.apart = false;
        if (sel === n) {                                   // the half nearer the middle of the picture is the chosen one
          var a = n.kids[0], b = n.kids[1], mx = W / 2 - home.x, my = H / 2 - home.y;
          sel = (a.cx - mx) * (a.cx - mx) + (a.cy - my) * (a.cy - my) <= (b.cx - mx) * (b.cx - mx) + (b.cy - my) * (b.cy - my) ? a : b;
        }
      }
      // What holding merge works on: the chosen piece if it is stretched; if it is round, the
      // piece it came from (after anything its other half became has been joined up first).
      function mergeWhat() {
        if (!sel) return null;
        if (!isRound(sel)) return sel;
        var n = sel.up;
        while (n) {
          var a = n.kids[0], b = n.kids[1];
          if (isRound(a) && isRound(b)) {                  // two round halves side by side: they are one piece again, with its neck still broken
            n.kids = null; n.apart = true; n.k = 0;
            if (holds(n, sel)) sel = n;
            return n;
          }
          var t = isRound(a) ? b : a;
          if (!t.kids) return t;
          n = t;
        }
        return null;
      }
      function stretchStep(dt) {
        var i, n;
        bits = gather(root, []);
        if (!sel || sel.kids) sel = bits[0];
        if (!pulling) letGo = false;
        if (pulling && !letGo && !fold.on && !sel.apart) {  // only the chosen piece is pulled
          var can = sel.full >= SMALLEST && bits.length < MOST, most = can ? sel.full : sel.full * 0.8;
          sel.sep += Math.max(14, sel.full / 3) * dt;
          if (sel.sep > most) { sel.sep = most; if (dt > 0) tooSmall = true; }
          if (can && sel.sep > sel.full * 0.95) { sel.apart = true; letGo = true; snaps++; snapped = true; squashV += 2; }      // stretched too far: it snaps
        }
        var m = merging ? mergeWhat() : null;
        if (m) bits = gather(root, []);
        for (i = 0; i < bits.length; i++) {
          n = bits[i];
          if (n.apart) {
            if (n === m) n.sep -= Math.max(6, 13 * n.full / 90) * dt; else n.sep += (n.full * 1.02 - n.sep) * Math.min(1, 6 * dt);      // apart they settle side by side
            if (n.sep < n.full * 0.9) { n.apart = false; joins++; squashV += 1.5; }                                                 // close enough: they stick together again
            else if (n !== m && n.k < n.full * 0.02 && Math.abs(n.sep - n.full * 1.02) < 0.4) part(n);
          } else if (n === m) n.sep = Math.max(0, n.sep - (n.sep * 2 + 8) * dt);                                                   // pushed back into one round blob
          if (!n.kids) n.k += ((n.apart ? 0 : 1.1 * n.full) - n.k) * Math.min(1, (n.apart ? 22 : 5) * dt);
        }
        measure();
      }
      function shape() {                                   // heights and the slope of the surface at every point
        var i, j, k, p, q, best, v, x, y, np = shapes.length;
        var flat = Math.max(0.25, 1 - 0.42 * squash) * (1 + 1.1 * pinch);
        for (j = 0; j < GH; j++) for (i = 0; i < GW; i++) {    // a dome over every piece, with the folds and your dents on top of it
          k = j * GW + i; x = X0 + i * CELL; y = j * CELL; best = -1e9; q = shapes[0];
          for (p = 0; p < np; p++) { v = inPiece(shapes[p], x, y) / shapes[p].deep; if (v > best) { best = v; q = shapes[p]; } }      // deep: how far inside the outline the middle of a lump is
          var away = Math.max(0, 1 - best), s2 = away * away;
          pos[k * 3 + 2] = s2 >= 1 ? 0 : q.n.full * 0.3 * (q.deep / Math.max(1, q.full)) * flat * Math.sqrt(1 - s2) + (rest[k] + h[k]) * (1 - s2 * s2);
        }
        for (j = 0; j < GH; j++) for (i = 0; i < GW; i++) {
          k = j * GW + i;
          var l = pos[(j * GW + Math.max(0, i - 1)) * 3 + 2], r = pos[(j * GW + Math.min(GW - 1, i + 1)) * 3 + 2];
          var u = pos[(Math.max(0, j - 1) * GW + i) * 3 + 2], d = pos[(Math.min(GH - 1, j + 1) * GW + i) * 3 + 2];
          var nx = -(r - l) / (2 * CELL) * 1.25, ny = (d - u) / (2 * CELL) * 1.25, len = Math.sqrt(nx * nx + ny * ny + 1);
          nor[k * 3] = nx / len; nor[k * 3 + 1] = ny / len; nor[k * 3 + 2] = 1 / len;
        }
        geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true;
      }

      return {
        // colour: [r, g, b] from 0 to 255. glitter: 0 (none) to 1 (lots).
        look: function (colour, glitter) {
          var c = uniforms.uCol.value; c.setRGB(colour[0] / 255, colour[1] / 255, colour[2] / 255);
          var hsl = {}; c.getHSL(hsl);
          // Painted slime is made rich, like wet slime. Slime with no paint in it stays white:
          // it must not pick up a tint of its own.
          if (hsl.s > 0.22 && hsl.l < 0.9) c.setHSL(hsl.h, Math.min(1, hsl.s * 1.25 + 0.1), Math.min(0.56, hsl.l * 0.92));
          else c.setRGB(0.83, 0.83, 0.82);
          uniforms.uGlit.value = 0.05 + 0.4 * Math.min(1, glitter);
        },
        fresh: function () { settle(1 + Math.random() * 50); finger = null; fold.on = false; fold.held = false; squash = 0; squashV = 2.5; },
        // Where the round slime sits and how big it is, in game units.
        round: function (x, y, R) { home.x = x; home.y = y; lift = 0; liftV = 0; blob.x = x; blob.y = y; blob.R = R; size = R; uniforms.uMid.value.set(x, y); root = piece(0, 0, R, 0, null); sel = root; pulling = merging = false; snapped = tooSmall = false; stretchStep(0); },
        inside: function (x, y) { return !!pieceAt(x, y); },
        // Says what the press did: "fold" (took hold of an edge or the flap), "poke", or "" (missed).
        press: function (x, y) {
          var dx = x - blob.x, dy = y - blob.y, d = Math.sqrt(dx * dx + dy * dy);
          var ax = x - fold.at.x, ay = y - fold.at.y;
          if (!whole()) {                                       // stretched or in pieces: it can be poked but not folded, and the piece you touch is the chosen one
            var got = pieceAt(x, y);
            if (got) { sel = got; finger = { x: x, y: y, vx: 0, vy: 0, tx: x, ty: y }; pokes++; squashV += 2.4; return "poke"; }
            return "";
          }
          if (fold.on && ax * ax + ay * ay < 30 * 30) { fold.held = true; fold.to.x = x; fold.to.y = y; squashV += 1.2; return "fold"; }   // took the flap again
          if (d > size * 0.7 && d < size + 12) {                // took hold of the edge: a new fold starts here
            fold.on = true; fold.held = true; folds++;
            fold.from.x = blob.x + dx / d * size; fold.from.y = blob.y + dy / d * size;
            fold.at.x = fold.from.x; fold.at.y = fold.from.y; fold.v.x = fold.v.y = 0; fold.to.x = x; fold.to.y = y;
            squashV += 1.2; return "fold";
          }
          if (d < size) { finger = { x: x, y: y, vx: 0, vy: 0, tx: x, ty: y }; pokes++; squashV += 2.4; return "poke"; }
          return "";
        },
        drag: function (x, y) {
          if (fold.held) {                                      // the edge goes where your finger goes, but stays on the slime
            var dx = x - blob.x, dy = y - blob.y, d = Math.sqrt(dx * dx + dy * dy), most = size * 0.97;
            if (d > most) { x = blob.x + dx / d * most; y = blob.y + dy / d * most; }
            fold.to.x = x; fold.to.y = y;
          } else if (finger) { finger.tx = x; finger.ty = y; }
        },
        release: function () {
          if (fold.held) {
            fold.held = false;
            var dx = fold.to.x - fold.from.x, dy = fold.to.y - fold.from.y;
            if (Math.sqrt(dx * dx + dy * dy) < size * 0.3) { fold.to.x = fold.from.x; fold.to.y = fold.from.y; }   // barely folded, or put back: it springs open
            squashV -= 1.4;
          } else if (finger) squashV -= 1.8;
          finger = null;
        },
        // Thrown up about two feet and caught by the table again.
        bounce: function () { if (lift < 2) { liftV = pov ? 400 : 280; lift = 0.01; squashV -= 2.5; hops++; return true; } return false; },
        squeeze: function (on) { squeezed = !!on; },
        stretch: function (on) { pulling = !!on; if (pulling && fold.on) { fold.held = false; fold.to.x = fold.from.x; fold.to.y = fold.from.y; } },   // a folded slime opens out first
        merge: function (on) { merging = !!on; },
        inTwo: function () { return !whole(); },           // is there anything for merge to do? (stretched, or in pieces)
        tooSmall: function () { var was = tooSmall; tooSmall = false; return was; },      // true once, after pulling a piece that is too small to go in two
        // Every piece, for the ring round the chosen one and for your hands: its middle, which way
        // its two lumps lie (ux, uy), how far each is from the middle, and the radius of a lump.
        pieces: function () {
          return shapes.map(function (q) {
            var r = q.sep < 2 ? q.lobe + 0.25 * q.k : (q.n.apart ? q.lobe : q.lobe + (q.full - q.lobe) * Math.max(0, 1 - q.sep / (q.full * 0.6)));
            return { x: q.x, y: q.y, ux: q.n.ax ? 0 : 1, uy: q.n.ax ? 1 : 0, sep: q.sep < 2 ? 0 : q.sep, r: r, chosen: q.n === sel };
          });
        },
        // Choose the next piece round (for the keyboard).
        next: function () { if (bits.length > 1) { sel = bits[(bits.indexOf(sel) + 1) % bits.length]; squashV += 0.8; } },
        snapped: function () { var was = snapped; snapped = false; return was; },     // true once, just after the slime snaps in two
        // The round lumps the slime is made of right now, for its shadow: one for a round piece, two for a stretched one.
        parts: function () {
          var out = [];
          this.pieces().forEach(function (p) {
            if (!p.sep) out.push({ x: p.x, y: p.y, R: p.r });
            else { out.push({ x: p.x - p.sep * p.ux, y: p.y - p.sep * p.uy, R: p.r }); out.push({ x: p.x + p.sep * p.ux, y: p.y + p.sep * p.uy, R: p.r }); }
          });
          return out;
        },
        // Where you look from: null for straight down, or { pos, look, fov } as in stage-3d.js.
        view: function (v) {
          var key = v ? v.pos.join() + "|" + v.look.join() + "|" + v.fov : "";
          if (key === viewKey) return;
          viewKey = key; pov = !!v; camera = v ? seat : above;
          if (v) {
            seat.fov = v.fov; seat.up.set(0, 0, 1); seat.position.set(W / 2 + v.pos[0], v.pos[1] - H / 2, v.pos[2]);
            seat.lookAt(W / 2 + v.look[0], v.look[1] - H / 2, v.look[2]); seat.updateProjectionMatrix();
          }
        },
        lift: function () { return lift; },
        scene: scene, THREE: THREE,
        unfold: function () { if (fold.on) { fold.held = false; fold.to.x = fold.from.x; fold.to.y = fold.from.y; squashV -= 1.4; } },
        // The crease while folded: a point on it and the direction of the part that was folded away. Otherwise null.
        crease: function () { var f = uniforms.uFold.value; return uniforms.uFoldOn.value ? { x: f.x, y: f.y, nx: f.z, ny: f.w } : null; },
        folded: function () { return fold.on && !(fold.to.x === fold.from.x && fold.to.y === fold.from.y); },
        step: function (dt) {
          dt = Math.min(dt, 0.05); time += dt;
          if (finger) {
            var mx = finger.tx - finger.x, my = finger.ty - finger.y, dist = Math.sqrt(mx * mx + my * my), parts = Math.max(1, Math.min(6, Math.ceil(dist / (CELL * 1.5))));
            finger.vx = mx / dt; finger.vy = my / dt;
            for (var p = 1; p <= parts; p++) dab(finger.x + mx * p / parts, finger.y + my * p / parts, finger.vx, finger.vy, dt / parts);
            finger.x = finger.tx; finger.y = finger.ty;
          }
          ooze(dt);
          squashV += (-150 * squash - 7 * squashV) * dt; squash += squashV * dt;      // the blob's own bounce
          pinchV += (-170 * (pinch - (squeezed ? 1 : 0)) - 9 * pinchV) * dt; pinch += pinchV * dt;   // squeezed: pressed inwards from the sides, so it stands taller
          if (lift > 0 || liftV > 0) {                         // in the air: up, then down under gravity, landing with a squash and a smaller bounce
            liftV -= 640 * dt; lift += liftV * dt;
            if (lift <= 0) { lift = 0; squashV += Math.min(7, -liftV / 28); liftV = liftV < -90 ? -liftV * 0.45 : 0; }
          }
          blob.y = pov ? home.y : home.y - lift; uniforms.uMid.value.set(blob.x, blob.y);
          base.position.z = flap.position.z = pov ? lift : 0;      // from your seat it really leaves the table
          blob.R = size * (1 + 0.08 * squash) * (1 - 0.32 * pinch);
          stretchStep(dt);
          foldStep(dt);
        },
        // Draws the slime and gives back the canvas holding the picture.
        render: function (pxW, pxH, dark) {
          if (renderer.getContext().isContextLost()) throw new Error("3D graphics lost");
          if (pxW !== sizeW || pxH !== sizeH) { sizeW = pxW; sizeH = pxH; renderer.setSize(pxW, pxH, false); }
          shape();
          uniforms.uT.value = time; uniforms.uDim.value = dark ? 0.86 : 1;
          renderer.render(scene, camera);
          return renderer.domElement;
        },
        info: function () {                                // for looking inside while testing
          var low = 0, high = 0; for (var k = 0; k < N; k++) { if (h[k] < low) low = h[k]; if (h[k] > high) high = h[k]; }
          return { points: N, deepest: low, highest: high, pokes: pokes, pressing: !!finger, folded: fold.on, folds: folds, squash: squash, lift: lift, hops: hops, squeezed: squeezed, pinch: pinch, R: blob.R, sep: sel ? sel.sep : 0, apart: sel ? sel.apart : false, snaps: snaps, joins: joins, flapShown: flap.visible, pieces: bits.length, chosen: bits.indexOf(sel),
            list: bits.map(function (n) { return { x: Math.round(n.cx), y: Math.round(n.cy), full: Math.round(n.full), sep: Math.round(n.sep), ax: n.ax, apart: n.apart }; }) };
        },
        dispose: function () { try { geo.dispose(); material.dispose(); flapMaterial.dispose(); renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss(); } catch (e) {} }
      };
    }
  };
})();
