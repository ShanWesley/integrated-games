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
      var GW = 97, CELL = W / (GW - 1), GH = Math.round(H / CELL) + 1, N = GW * GH;
      var h = new Float32Array(N), tmp = new Float32Array(N), rest = new Float32Array(N);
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
          var x = i * CELL, y = j * CELL;
          var bend = smooth(x / 70 + seed, y / 70) * 2.2;
          var fold = 1 - Math.abs(2 * smooth(x / 46 + bend + seed * 3, y / 46 - bend) - 1);     // ridges
          var fine = 1 - Math.abs(2 * smooth(x / 19 + seed, y / 19 + bend) - 1);
          rest[j * GW + i] = fold * fold * 5.5 + fine * 1.4 - 3;
          h[j * GW + i] = 0;
        }
      }
      settle(1);

      // ---- The picture
      var scene = new THREE.Scene();
      var camera = new THREE.OrthographicCamera(0, W, 0, -H, -200, 200);      // straight down, so the screen and the sheet line up
      var pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), index = [];
      for (var j = 0; j < GH; j++) for (var i = 0; i < GW; i++) { var o = (j * GW + i) * 3; pos[o] = i * CELL; pos[o + 1] = -j * CELL; }
      for (j = 0; j < GH - 1; j++) for (i = 0; i < GW - 1; i++) { var a = j * GW + i; index.push(a, a + GW, a + 1, a + 1, a + GW, a + GW + 1); }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setIndex(index);
      var uniforms = { uMid: { value: new THREE.Vector2(W / 2, H / 2) }, uR: { value: 90 }, uCol: { value: new THREE.Color(0xc0308a) }, uGlit: { value: 0.1 }, uT: { value: 0 }, uDim: { value: 1 } };
      var material = new THREE.ShaderMaterial({
        uniforms: uniforms,
        vertexShader: [
          "varying vec3 vN; varying vec2 vP; varying float vH;",
          "void main() { vN = normal; vP = vec2(position.x, -position.y); vH = position.z;",
          "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
        ].join("\n"),
        fragmentShader: [
          "precision highp float;",
          "varying vec3 vN; varying vec2 vP; varying float vH;",
          "uniform vec3 uCol; uniform float uGlit; uniform float uT; uniform float uDim; uniform vec2 uMid; uniform float uR;",
          "float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
          "float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);",
          "  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }",
          "float grain(vec2 p) { return noise(p) * 0.5 + noise(p * 2.3 + 7.0) * 0.3 + noise(p * 5.1 + 3.0) * 0.2; }",
          "void main() {",
          // the fine grain of the surface tilts the light a little at every pixel
          "  vec2 q = vP * 0.42; float e = 0.5;",
          "  float g0 = grain(q), gx = grain(q + vec2(e, 0.0)), gy = grain(q + vec2(0.0, e));",
          "  vec3 N = normalize(vN + vec3(g0 - gx, gy - g0, 0.0) * 0.55);",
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
          // only the round blob is drawn: the edge fades out over a pixel or two so it is smooth
          "  float edge = smoothstep(uR, uR - 1.2, length(vP - uMid));",
          "  if (edge <= 0.0) discard;",
          "  gl_FragColor = vec4(col * uDim * edge, edge);",
          "}"
        ].join("\n")
      });
      scene.add(new THREE.Mesh(geo, material));

      // ---- Your finger
      var finger = null;                                   // { x, y, vx, vy } while pressing
      var sizeW = 0, sizeH = 0, time = 0, pokes = 0;
      function dab(x, y, vx, vy, dt) {
        var R = 15, reach = Math.ceil(R * 3 / CELL), ci = Math.round(x / CELL), cj = Math.round(y / CELL);
        var speed = Math.sqrt(vx * vx + vy * vy), ux = speed > 1 ? vx / speed : 0, uy = speed > 1 ? vy / speed : 0;
        var carry = Math.min(speed * dt, CELL * 2.5);       // how far the surface is dragged this step
        var i, j, k;
        // 1. drag the surface along with the finger: this is what draws out the folds
        if (carry > 0.01) {
          for (j = Math.max(1, cj - reach); j <= Math.min(GH - 2, cj + reach); j++) for (i = Math.max(1, ci - reach); i <= Math.min(GW - 2, ci + reach); i++) {
            var dx = i * CELL - x, dy = j * CELL - y, w = Math.exp(-(dx * dx + dy * dy) / (R * R * 1.6));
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
          dx = i * CELL - x; dy = j * CELL - y;
          var d = Math.sqrt(dx * dx + dy * dy) / R, ahead = d > 0.01 ? (dx * ux + dy * uy) / (d * R) : 0;
          k = j * GW + i;
          var dent = Math.exp(-d * d * 1.4), rim = Math.exp(-(d - 1.55) * (d - 1.55) * 3.2) * (0.55 + 0.6 * ahead);
          h[k] += (-(h[k] + 13) * dent * 0.22 + rim * 0.5) * push;       // the dent stops deepening near 13 units
          if (h[k] > 14) h[k] = 14;
        }
      }
      function ooze(dt) {                                  // left alone, slime slowly levels itself
        var spread = Math.min(0.2, dt * 1.1), back = Math.min(1, dt * 0.07), i, j, k;
        for (j = 1; j < GH - 1; j++) for (i = 1; i < GW - 1; i++) {
          k = j * GW + i;
          tmp[k] = h[k] + (h[k - 1] + h[k + 1] + h[k - GW] + h[k + GW] - 4 * h[k]) * spread - h[k] * back;
        }
        for (j = 1; j < GH - 1; j++) for (i = 1; i < GW - 1; i++) { k = j * GW + i; h[k] = tmp[k]; }
      }
      function shape() {                                   // heights and the slope of the surface at every point
        var i, j, k;
        for (j = 0; j < GH; j++) for (i = 0; i < GW; i++) {    // a dome, with the folds and your dents on top of it
          k = j * GW + i;
          var bx = i * CELL - blob.x, by = j * CELL - blob.y, s2 = (bx * bx + by * by) / (blob.R * blob.R);
          pos[k * 3 + 2] = s2 >= 1 ? 0 : blob.R * 0.3 * Math.sqrt(1 - s2) + (rest[k] + h[k]) * (1 - s2 * s2);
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
          if (hsl.s > 0.08) c.setHSL(hsl.h, Math.min(1, hsl.s * 1.25 + 0.1), Math.min(0.56, hsl.l * 0.92));   // rich, like wet slime
          else c.setHSL(hsl.h, hsl.s, 0.78);
          uniforms.uGlit.value = 0.05 + 0.4 * Math.min(1, glitter);
        },
        fresh: function () { settle(1 + Math.random() * 50); finger = null; },
        // Where the round slime sits and how big it is, in game units.
        round: function (x, y, R) { blob.x = x; blob.y = y; blob.R = R; uniforms.uMid.value.set(x, y); uniforms.uR.value = R; },
        inside: function (x, y) { var dx = x - blob.x, dy = y - blob.y; return dx * dx + dy * dy < blob.R * blob.R; },
        press: function (x, y) { if (this.inside(x, y)) { finger = { x: x, y: y, vx: 0, vy: 0, tx: x, ty: y }; pokes++; } },
        drag: function (x, y) { if (finger) { finger.tx = x; finger.ty = y; } },
        release: function () { finger = null; },
        step: function (dt) {
          dt = Math.min(dt, 0.05); time += dt;
          if (finger) {
            var mx = finger.tx - finger.x, my = finger.ty - finger.y, dist = Math.sqrt(mx * mx + my * my), parts = Math.max(1, Math.min(6, Math.ceil(dist / (CELL * 1.5))));
            finger.vx = mx / dt; finger.vy = my / dt;
            for (var p = 1; p <= parts; p++) dab(finger.x + mx * p / parts, finger.y + my * p / parts, finger.vx, finger.vy, dt / parts);
            finger.x = finger.tx; finger.y = finger.ty;
          }
          ooze(dt);
        },
        // Draws the slime and gives back the canvas holding the picture.
        render: function (pxW, pxH, dark) {
          if (pxW !== sizeW || pxH !== sizeH) { sizeW = pxW; sizeH = pxH; renderer.setSize(pxW, pxH, false); }
          shape();
          uniforms.uT.value = time; uniforms.uDim.value = dark ? 0.86 : 1;
          renderer.render(scene, camera);
          return renderer.domElement;
        },
        info: function () {                                // for looking inside while testing
          var low = 0, high = 0; for (var k = 0; k < N; k++) { if (h[k] < low) low = h[k]; if (h[k] > high) high = h[k]; }
          return { points: N, deepest: low, highest: high, pokes: pokes, pressing: !!finger };
        },
        dispose: function () { try { geo.dispose(); material.dispose(); renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss(); } catch (e) {} }
      };
    }
  };
})();
