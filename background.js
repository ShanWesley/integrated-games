// The moving 3D backdrop behind the whole app.
// There are three scenes. Each one is drawn differently in light mode and in dark mode.
// Everything is drawn with simple perspective: a point that is further away (bigger z)
// is drawn closer to the middle of the screen and smaller.
(function () {
  var canvas = document.getElementById("backdrop");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  var SCENES = [
    { id: "green-hills",     name: "Green hills" },
    { id: "floating-bricks", name: "Floating bricks" },
    { id: "wave-field",      name: "Wave field" }
  ];
  var scene = "green-hills";
  var W = 0, H = 0, t = 0;
  var dark = false, paper = [233, 239, 236], brick = [45, 79, 115], go = [31, 122, 92];

  // ---- Small helpers
  function hex(c, fallback) {
    var m = /^#?([0-9a-f]{6})$/i.exec((c || "").trim());
    if (!m) return fallback;
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, k) {                                // k = 0 gives a, k = 1 gives b
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  function rgb(c, alpha) {
    return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + (alpha === undefined ? 1 : alpha) + ")";
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function hash(a, b) {                                  // a repeatable "random" number from 0 to 1
    var n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }
  // Light or dark? Read the page's own colours, so the backdrop always matches the page.
  function readTheme() {
    var cs = getComputedStyle(document.documentElement);
    paper = hex(cs.getPropertyValue("--paper"), paper);
    brick = hex(cs.getPropertyValue("--brick"), brick);
    go = hex(cs.getPropertyValue("--go"), go);
    var wasDark = dark;
    dark = (paper[0] * 0.3 + paper[1] * 0.6 + paper[2] * 0.1) < 110;
    return wasDark !== dark;
  }
  function resize() {
    // The backdrop is a soft picture behind everything, so it is drawn small and stretched to fit.
    // That is about a quarter of the drawing work of drawing it at full sharpness.
    var dpr = 0.75;
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function veil(alpha) {                                 // a thin wash of the page colour, so text stays easy to read
    ctx.globalAlpha = 1;
    ctx.fillStyle = rgb(paper, alpha);
    ctx.fillRect(0, 0, W, H);
  }

  // ================= Scene 1: Green hills =================
  // Light mode: rolling green hills, trees, people out walking, a pale sun and drifting clouds.
  // Dark mode: the same meadow at night, with a moon, stars and fireflies.
  //
  // A tree is a trunk with branches sticking out and oval leaves gathered along them; the tips
  // of the branches show beyond the leaves. Its shade on the grass is a deeper green.
  // "size" is the crown's radius on screen, so far-away trees get a simpler drawing.
  function drawTree(px, py, crown, tall, a, b, trunkCol, leafCols, shadeCol) {
    ctx.fillStyle = shadeCol;                             // the sun is up on the right: shade falls to the left and towards you
    ctx.beginPath(); ctx.ellipse(px - crown * 0.95, py + crown * 0.16, crown * 1.55, crown * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    if (crown < 2.6) {                                    // too far away to see more than a dot of green
      ctx.fillStyle = trunkCol; ctx.fillRect(px - crown * 0.14, py - tall, crown * 0.28, tall);
      ctx.fillStyle = leafCols[0]; ctx.beginPath(); ctx.arc(px, py - tall - crown * 0.6, crown, 0, Math.PI * 2); ctx.fill();
      return;
    }
    var topY = py - tall, n = crown > 9 ? 7 : 5, perBranch = crown > 16 ? 5 : (crown > 7 ? 4 : 3), ends = [], q, l;
    ctx.strokeStyle = trunkCol; ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1, crown * 0.24); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, topY + crown * 0.1); ctx.stroke();
    ctx.lineWidth = Math.max(0.8, crown * 0.085); ctx.beginPath();
    for (q = 0; q < n; q++) {                             // the branches, fanned out from the top of the trunk
      var ang = -Math.PI / 2 + (q / (n - 1) - 0.5) * 2.7 + (hash(a + q, b) - 0.5) * 0.35, len = crown * (0.95 + 0.5 * hash(a, b + q));
      var sx = px, sy = topY + crown * 0.3 * hash(a + q * 3, b + 1), ex = px + Math.cos(ang) * len, ey = topY - crown * 0.3 + Math.sin(ang) * len * 0.8;
      ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ends.push([sx, sy, ex, ey]);
    }
    ctx.stroke();
    for (q = 0; q < n; q++) for (l = 0; l < perBranch; l++) {    // the leaves: ovals, each turned its own way, short of the branch's tip
      var e = ends[q], along = 0.38 + 0.5 * (l + hash(a + q, b + l)) / perBranch;
      var lx = e[0] + (e[2] - e[0]) * along + (hash(a + q * 5, b + l * 3) - 0.5) * crown * 0.55, ly = e[1] + (e[3] - e[1]) * along + (hash(a + l * 7, b + q) - 0.5) * crown * 0.5;
      ctx.fillStyle = leafCols[(q + l) % leafCols.length];
      ctx.beginPath(); ctx.ellipse(lx, ly, crown * 0.36, crown * 0.17, hash(a + q + l, b + 9) * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Someone out walking: 165 to 190 cm tall, in dark or khaki trousers, with a shirt of any colour.
  var TROUSERS = [[43, 51, 64], [31, 35, 41], [59, 74, 99], [75, 59, 47], [52, 80, 122]], KHAKI = [[195, 176, 145], [185, 165, 124], [168, 153, 110]];
  var SKINS = [[241, 211, 182], [214, 167, 127], [185, 134, 96], [141, 95, 63], [107, 69, 43]], HAIRS = [[28, 23, 20], [58, 42, 29], [107, 74, 44], [176, 138, 79], [140, 140, 140]];
  function hue(h) {                                       // a clear colour from its place on the colour wheel (0 to 1)
    function part(o) { var k = (o + h * 12) % 12; return 255 * (0.5 - 0.32 * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }
    return [part(0), part(8), part(4)];
  }
  function drawPerson(px, py, unit, a, b, step, facing, tint, shadeCol) {
    var cm = 165 + 25 * hash(a + 2, b + 6), tallPx = cm / 100 * 4 * unit;
    if (tallPx < 3.2) return;
    function paint(c) { return rgb(tint(c)); }
    var khaki = hash(a + 4, b + 1) < 0.42, pants = khaki ? KHAKI[Math.floor(hash(a, b + 8) * 3)] : TROUSERS[Math.floor(hash(a, b + 8) * 5)];
    var shirt = hash(a + 7, b) < 0.1 ? [240, 240, 234] : hue(hash(a + 1, b + 3)), skin = SKINS[Math.floor(hash(a + 5, b + 5) * 5)], hair = HAIRS[Math.floor(hash(a + 6, b + 2) * 5)];
    var hipY = py - tallPx * 0.5, swing = Math.sin(step) * tallPx * 0.13;
    ctx.fillStyle = shadeCol; ctx.beginPath(); ctx.ellipse(px - tallPx * 0.3, py + tallPx * 0.02, tallPx * 0.42, tallPx * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineCap = "round"; ctx.strokeStyle = paint(pants); ctx.lineWidth = Math.max(1, tallPx * 0.1);
    ctx.beginPath(); ctx.moveTo(px - tallPx * 0.04, hipY); ctx.lineTo(px - tallPx * 0.04 + swing, py); ctx.moveTo(px + tallPx * 0.04, hipY); ctx.lineTo(px + tallPx * 0.04 - swing, py); ctx.stroke();
    ctx.strokeStyle = paint(shirt); ctx.lineWidth = Math.max(1, tallPx * 0.075);    // the arms, swinging against the legs
    ctx.beginPath(); ctx.moveTo(px - tallPx * 0.1, py - tallPx * 0.8); ctx.lineTo(px - tallPx * 0.12 - swing * 0.8, py - tallPx * 0.5); ctx.moveTo(px + tallPx * 0.1, py - tallPx * 0.8); ctx.lineTo(px + tallPx * 0.12 + swing * 0.8, py - tallPx * 0.5); ctx.stroke();
    ctx.fillStyle = paint(shirt); ctx.fillRect(px - tallPx * 0.105, py - tallPx * 0.85, tallPx * 0.21, tallPx * 0.37);
    ctx.fillStyle = paint(skin); ctx.beginPath(); ctx.arc(px, py - tallPx * 0.925, tallPx * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = paint(hair); ctx.beginPath(); ctx.arc(px - facing * tallPx * 0.012, py - tallPx * 0.94, tallPx * 0.072, Math.PI, 0); ctx.fill();
  }
  function hillHeight(x, z) {
    return 26 * Math.sin(x * 0.011 + z * 0.007) + 18 * Math.sin(x * 0.023 - z * 0.013 + 1.7) + 12 * Math.sin(z * 0.021 + x * 0.004);
  }
  function drawHills() {
    var horizon = H * 0.42, f = Math.max(W, H) * 0.7, camH = 78, camZ = t * 14;
    var sky = ctx.createLinearGradient(0, 0, 0, horizon + 40);
    if (dark) { sky.addColorStop(0, "#06130f"); sky.addColorStop(1, "#143229"); }
    else { sky.addColorStop(0, "#cfe8f3"); sky.addColorStop(1, "#eef6e6"); }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    if (dark) {
      for (var s = 0; s < 70; s++) {                     // stars that twinkle
        ctx.globalAlpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.3 + s * 2.1));
        ctx.fillStyle = "#e8f3e0";
        var sr = hash(s, 3) < 0.15 ? 1.6 : 1;
        ctx.fillRect(hash(s, 1) * W, hash(s, 2) * horizon, sr, sr);
      }
      ctx.globalAlpha = 0.12; ctx.fillStyle = "#e8f0d8";  // moon, with a soft glow
      ctx.beginPath(); ctx.arc(W * 0.76, H * 0.13, 46, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(W * 0.76, H * 0.13, 22, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.globalAlpha = 0.35; ctx.fillStyle = "#fff6c9";  // sun, with a soft glow
      ctx.beginPath(); ctx.arc(W * 0.78, H * 0.14, 52, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.fillStyle = "#fff3b0";
      ctx.beginPath(); ctx.arc(W * 0.78, H * 0.14, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";                          // clouds drifting sideways
      for (var c = 0; c < 5; c++) {
        var span = W + 260, cx = ((hash(c, 7) * span + t * (5 + c * 1.6)) % span) - 130;
        var cy = horizon * (0.18 + 0.55 * hash(c, 8)), cs = 0.7 + hash(c, 9) * 0.7;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 46 * cs, 13 * cs, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - 24 * cs, cy + 5 * cs, 26 * cs, 10 * cs, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 22 * cs, cy + 4 * cs, 30 * cs, 11 * cs, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Hills: rows of ground from far to near. Each nearer row is drawn over the one behind it.
    var ROWS = 16, zs = [];
    for (var i = 0; i < ROWS; i++) zs.push(42 * Math.pow(1.23, i));
    var far = dark ? [38, 74, 62] : [205, 228, 208], near = dark ? [9, 26, 17] : [104, 172, 98];
    var leafNear = dark ? [5, 16, 10] : [52, 128, 74], trunk = dark ? [8, 14, 10] : [112, 84, 58];
    var leafLight = dark ? [9, 24, 15] : [84, 160, 96], leafDeep = dark ? [3, 11, 7] : [38, 104, 62], shadeGreen = dark ? [4, 14, 9] : [46, 112, 58];
    function groundY(x, z) { return horizon + (camH - hillHeight(x, camZ + z)) / z * f; }
    for (var r = ROWS - 1; r >= 0; r--) {
      var z = zs[r], k = 1 - r / (ROWS - 1);
      var rowCol = mix(far, near, k * k);
      ctx.fillStyle = rgb(rowCol);
      ctx.beginPath(); ctx.moveTo(-20, H);
      for (var sx = -20; sx <= W + 20; sx += Math.max(14, W / 26)) {
        ctx.lineTo(sx, groundY((sx - W / 2) * z / f, z));
      }
      ctx.lineTo(W + 20, groundY((W + 20 - W / 2) * z / f, z));
      ctx.lineTo(W + 20, H); ctx.closePath(); ctx.fill();

      var zNear = r > 0 ? zs[r - 1] : 30;
      var CELL = 90, reach = (W / 2 + 80) * z / f;
      // The grass runs from a light green to a deep one, by the same amount as the leaves of the
      // trees: patches of each lie across the meadow.
      for (var gz0 = Math.floor((camZ + zNear) / 28); gz0 <= Math.floor((camZ + z) / 28); gz0++) {
        for (var gx0 = Math.floor(-reach / 28); gx0 <= Math.floor(reach / 28); gx0++) {
          var pick = hash(gx0 + 21, gz0 + 4);
          if (pick > 0.62) continue;
          var gx = (gx0 + hash(gx0 + 31, gz0 + 3)) * 28, gz = (gz0 + hash(gx0 + 2, gz0 + 41)) * 28 - camZ;
          if (gz <= zNear || gz > z || gz < 34) continue;
          var gs = f / gz, gw = (5 + 9 * hash(gx0 + 5, gz0 + 8)) * gs;
          if (gw < 2) continue;
          var gpx = W / 2 + gx * gs;
          if (gpx < -gw || gpx > W + gw) continue;
          var gfog = clamp(gz / 900, 0, 1), tone = pick < 0.31 ? 1.17 : 0.8;
          ctx.fillStyle = rgb(mix([Math.min(255, rowCol[0] * tone), Math.min(255, rowCol[1] * tone), Math.min(255, rowCol[2] * tone)], rowCol, gfog * 0.8));
          ctx.beginPath(); ctx.ellipse(gpx, horizon + (camH - hillHeight(gx, camZ + gz)) * gs + gw * 0.1, gw, Math.max(1, gw * 0.24), 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Trees standing between this row and the next nearer one.
      for (var cz = Math.floor((camZ + zNear) / CELL); cz <= Math.floor((camZ + z) / CELL); cz++) {
        for (var cxi = Math.floor(-reach / CELL); cxi <= Math.floor(reach / CELL); cxi++) {
          if (hash(cxi, cz) > 0.3) continue;              // most squares of the meadow have no tree
          var tx = (cxi + hash(cxi + 9, cz)) * CELL, tz = (cz + hash(cxi, cz + 5)) * CELL - camZ;
          if (tz <= zNear || tz > z || tz < 34) continue;
          var size = 0.7 + hash(cxi + 3, cz + 3) * 0.7, scale = f / tz;
          var px = W / 2 + tx * scale, py = horizon + (camH - hillHeight(tx, camZ + tz)) * scale;
          var crown = 13 * size * scale, tall = 16 * size * scale;
          if (crown < 1.2 || px < -60 || px > W + 60) continue;
          var fog = clamp(tz / 900, 0, 1), shadeCol = rgb(mix(rowCol, shadeGreen, 0.62 * (1 - fog * 0.6)));
          drawTree(px, py, crown, tall, cxi, cz, rgb(mix(trunk, far, fog)), [rgb(mix(leafNear, far, fog * 0.85)), rgb(mix(leafLight, far, fog * 0.85)), rgb(mix(leafDeep, far, fog * 0.85))], shadeCol);
        }
      }
      // People between this row and the next nearer one: some squares of the meadow have one
      // or two, strolling to and fro.
      var PCELL = 70, preach = (W / 2 + 40) * z / f;
      if (z < 620) for (var pz = Math.floor((camZ + zNear) / PCELL); pz <= Math.floor((camZ + z) / PCELL); pz++) {
        for (var pxi = Math.floor(-preach / PCELL); pxi <= Math.floor(preach / PCELL); pxi++) {
          if (hash(pxi + 31, pz + 17) > 0.2) continue;
          for (var who = 0; who < (hash(pxi + 3, pz + 41) < 0.45 ? 2 : 1); who++) {
            var stroll = t * 0.13 + hash(pxi + who, pz) * 6.283;
            var wx = (pxi + 0.5) * PCELL + who * 4 + Math.sin(stroll) * 20, wz = (pz + hash(pxi + 11, pz + 5)) * PCELL + who * 3 - camZ;
            if (wz <= zNear || wz > z || wz < 30) continue;
            var ws = f / wz, wpx = W / 2 + wx * ws, wpy = horizon + (camH - hillHeight(wx, camZ + wz)) * ws, wfog = clamp(wz / 900, 0, 1);
            if (wpx < -30 || wpx > W + 30) continue;
            drawPerson(wpx, wpy, ws, pxi * 2 + who, pz, reduceMotion ? 0.6 : wx * 1.1, Math.cos(stroll) >= 0 ? 1 : -1,
              (function (fogNow) { return function (c) { return mix(dark ? mix(c, [6, 16, 11], 0.82) : c, far, fogNow * 0.8); }; })(wfog), rgb(mix(rowCol, shadeGreen, 0.55 * (1 - wfog * 0.6))));
          }
        }
      }
    }
    if (dark) {                                          // fireflies
      for (var q = 0; q < 26; q++) {
        var fx = hash(q, 11) * W + Math.sin(t * 0.3 + q) * 34;
        var fy = horizon + 24 + hash(q, 12) * (H - horizon - 40) + Math.sin(t * 0.7 + q * 2) * 14;
        var glow = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.2 + q * 1.9));
        ctx.fillStyle = "#d8f07a";
        ctx.globalAlpha = 0.14 * glow; ctx.beginPath(); ctx.arc(fx, fy, 8, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.9 * glow; ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }
    veil(dark ? 0.22 : 0.3);
  }

  // ================= Scene 2: Floating bricks =================
  // Brick-shaped blocks drift towards you and turn. Light mode: soft solid blocks.
  // Dark mode: glowing outlines.
  var bricks = [];
  for (var b = 0; b < 22; b++) {
    bricks.push({
      x: (hash(b, 21) - 0.5) * 700, y: (hash(b, 22) - 0.5) * 900, z: 160 + hash(b, 23) * 1300,
      ax: hash(b, 24) * 6, ay: hash(b, 25) * 6, sx: (hash(b, 26) - 0.5) * 0.5, sy: (hash(b, 27) - 0.5) * 0.5
    });
  }
  var CORNERS = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
  var FACES = [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[4,5,1,0],[3,2,6,7]];
  var FACE_LIGHT = [0.75, 0.75, 0.55, 0.9, 1, 0.45];
  function drawBricks() {
    ctx.fillStyle = rgb(dark ? mix(paper, [0, 0, 0], 0.35) : mix(paper, [255, 255, 255], 0.35));
    ctx.fillRect(0, 0, W, H);
    var f = Math.max(W, H) * 0.8;
    var order = bricks.slice().sort(function (p, q) { return q.zNow - p.zNow; });
    bricks.forEach(function (br) { br.zNow = 140 + ((br.z - t * 26) % 1300 + 1300) % 1300; });
    order.forEach(function (br) {
      var z0 = br.zNow, ca = Math.cos(br.ax + t * br.sx), sa = Math.sin(br.ax + t * br.sx);
      var cb = Math.cos(br.ay + t * br.sy), sb = Math.sin(br.ay + t * br.sy), pts = [];
      for (var i = 0; i < 8; i++) {
        var x = CORNERS[i][0] * 34, y = CORNERS[i][1] * 17, z = CORNERS[i][2] * 17;
        var x1 = x * cb + z * sb, z1 = -x * sb + z * cb;         // turn about the up-down axis
        var y2 = y * ca - z1 * sa, z2 = y * sa + z1 * ca;        // then about the left-right axis
        var zz = z0 + z2;
        pts.push([W / 2 + (br.x + x1) / zz * f, H / 2 + (br.y + y2) / zz * f]);
      }
      var fade = clamp(1 - (z0 - 140) / 1300, 0, 1) * clamp((z0 - 140) / 120, 0, 1);   // fades in far away, and out when very near
      for (var fi = 0; fi < 6; fi++) {
        var F = FACES[fi], a = pts[F[0]], b2 = pts[F[1]], c = pts[F[2]];
        if ((b2[0] - a[0]) * (c[1] - a[1]) - (b2[1] - a[1]) * (c[0] - a[0]) <= 0) continue;   // this face points away
        ctx.beginPath(); ctx.moveTo(a[0], a[1]);
        for (var v = 1; v < 4; v++) ctx.lineTo(pts[F[v]][0], pts[F[v]][1]);
        ctx.closePath();
        if (dark) {
          ctx.globalAlpha = 0.1 * fade; ctx.fillStyle = rgb(brick); ctx.fill();
          ctx.globalAlpha = 0.22 * fade; ctx.strokeStyle = rgb(brick); ctx.lineWidth = 5; ctx.stroke();
          ctx.globalAlpha = 0.95 * fade; ctx.lineWidth = 1.3; ctx.stroke();
        } else {
          ctx.globalAlpha = 0.55 * fade;
          ctx.fillStyle = rgb(mix(paper, brick, 0.25 + 0.45 * FACE_LIGHT[fi]));
          ctx.fill();
        }
      }
    });
    veil(dark ? 0.2 : 0.25);
  }

  // ================= Scene 3: Wave field =================
  // A grid that reaches the horizon and rolls like slow water. Light mode: pale lines.
  // Dark mode: glowing lines that brighten as they come closer, over a glow at the horizon.
  function drawWaves() {
    var horizon = H * 0.36, f = Math.max(W, H) * 0.75, camH = 120, camZ = t * 22, STEP = 55, COLS = 15;
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    if (dark) { sky.addColorStop(0, "#050f0d"); sky.addColorStop(0.36, "#123a31"); sky.addColorStop(0.45, "#0b1f1b"); sky.addColorStop(1, "#06110f"); }
    else { sky.addColorStop(0, rgb(mix(paper, [255, 255, 255], 0.5))); sky.addColorStop(0.36, rgb(mix(paper, go, 0.12))); sky.addColorStop(1, rgb(paper)); }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    function point(ix, kz) {
      var X = ix * 60, zw = kz * STEP, z = zw - camZ;
      var y = 22 * Math.sin(X * 0.012 + t * 0.8) * Math.cos(zw * 0.01 - t * 0.5) + 10 * Math.sin(zw * 0.023 + X * 0.02 + t * 0.6);
      return [W / 2 + X / z * f, horizon + (camH - y) / z * f, z];
    }
    var first = Math.ceil((camZ + 50) / STEP), last = first + 22, line = dark ? [120, 235, 190] : go;
    ctx.lineWidth = dark ? 1.4 : 1;
    for (var kz = last; kz >= first; kz--) {
      var z = kz * STEP - camZ, alpha = clamp(1 - z / 1250, 0, 1) * clamp((z - 50) / 60, 0, 1);
      ctx.strokeStyle = rgb(line, (dark ? 0.75 : 0.4) * alpha);
      ctx.beginPath();
      for (var ix = -COLS; ix <= COLS; ix++) {                 // the line across
        var p = point(ix, kz);
        if (ix === -COLS) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
      }
      if (kz < last) {
        for (var jx = -COLS; jx <= COLS; jx++) {               // the short lines joining it to the row behind
          var p1 = point(jx, kz), p2 = point(jx, kz + 1);
          ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]);
        }
      }
      ctx.stroke();
    }
    veil(dark ? 0.15 : 0.25);
  }

  function draw() {
    ctx.globalAlpha = 1;
    if (scene === "floating-bricks") drawBricks();
    else if (scene === "wave-field") drawWaves();
    else drawHills();
  }

  // ---- Run. About 30 pictures a second is plenty for a slow backdrop, and saves battery.
  var last = 0, rate = 20;                                // pictures a second; 0 means stand still
  function frame(ts) {
    requestAnimationFrame(frame);
    if (document.hidden || reduceMotion || !rate || ts - last < 1000 / rate - 3) return;
    t += Math.min(0.05, (ts - last) / 1000);
    last = ts;
    draw();
  }
  window.addEventListener("resize", function () { resize(); draw(); });
  setInterval(function () { if (readTheme() || reduceMotion) draw(); }, 1000);   // notice a switch between light and dark

  // What the rest of the app can use.
  window.RelaxBackground = {
    scenes: SCENES,
    get: function () { return scene; },
    set: function (id) {
      for (var i = 0; i < SCENES.length; i++) if (SCENES[i].id === id) scene = id;
      draw();
    },
    isDark: function () { return dark; },
    // The theme has just been switched: take the new colours and redraw now, not at the next check.
    refresh: function () { readTheme(); draw(); },
    // The app slows the backdrop down while a game is being played, and stops it for a game
    // that draws a whole scene of its own, so the game itself stays smooth.
    rate: function (perSecond) { rate = perSecond; }
  };

  resize(); readTheme();
  t = 40;                                                 // start a little way in, so the first picture is already full
  draw();
  requestAnimationFrame(frame);
})();
