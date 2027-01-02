// Pressure wall seen through your own eyes, drawn with three.js.
//
// You are standing in a room (your home, a bedroom or a balcony). A small wall of tiles floats in
// the air at arm's length. Your body is really there: your arm runs from your shoulder to the
// squared, game-style hand that pushes on the wall, and you cast your own shadow. The room has
// real furniture in it: a beige cloth sofa, a television with no frame round its screen, and a
// clock in the wall that shows the real time.
//
// Sizes are in centimetres. x is left and right, y is up, and you look towards minus z.
// The game asks for one picture at a time: WallPOV.get(320, 296).draw(ctx, whatToShow).
//
// Marble pipes uses the same room, the same body and the same hands. There a clear plastic box
// stands on the floor in front of you. You sit down by it, lift its lid, and the marble run
// builds itself out of what is inside: WallPOV.get(320, 296).drawRun(ctx, whatToShow).
(function () {
  var WALL_Z = -50;         // how far in front of you the tiles float
  var EYE = 160;            // how high your eyes are
  var PITCH = 6.33;         // from the middle of one tile to the middle of the next
  var TILE = 5.3;           // the size of one tile
  var WALL_Y = 152;         // the height of the middle of the wall: a little below your eyes
  var STEP = 8;             // how far you can walk to each side
  var DEPTH = 3.4;          // how thick a brick is
  // The marble run.
  var RUN_Z = -60;          // how far in front of you the box and the run stand
  var BOX_W = 46, BOX_D = 32, BOX_H = 15;      // the plastic box: width, depth and height
  var BOX_Z = RUN_Z + 4;                       // the middle of the box: the frame stands towards its back, and the loose pipes lie in front of it
  var SEAT = 80;            // how far your eyes come down when you sit on the floor
  var RISE = 0.5, FLY = 0.35;                  // seconds for the frame to stand up, and for one pipe to fly from the box to its place
  function gapFor(n) { return Math.min(0.07, 1.6 / Math.max(1, n)); }      // seconds between one pipe leaving the box and the next
  var one = null;

  // ---- A repeatable "random" number maker, so every texture looks the same each time.
  function rnd(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  // ---- Textures, painted once on small canvases. [width, height, painter]
  // Studio light, painted: a backdrop colour, one soft pool of light on it, and the sides falling away into shade.
  // cx, cy: the middle of the pool (0 to 1); rx, ry: how far it reaches; pool and edge are "r,g,b".
  function studioLight(c, w, h, base, pool, k, cx, cy, rx, ry, edge, edgeK) {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    c.save(); c.translate(cx * w, cy * h); c.scale(rx * w, ry * h);
    var g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    [[0, 1], [0.25, 0.86], [0.5, 0.5], [0.75, 0.17], [1, 0]].forEach(function (q) { g.addColorStop(q[0], "rgba(" + pool + "," + (q[1] * k).toFixed(3) + ")"); });
    c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
    var e = c.createLinearGradient(0, 0, w, 0);
    [[0, 1], [0.2, 0.45], [0.36, 0], [0.64, 0], [0.8, 0.45], [1, 1]].forEach(function (q) { e.addColorStop(q[0], "rgba(" + edge + "," + (q[1] * edgeK).toFixed(3) + ")"); });
    c.fillStyle = e; c.fillRect(0, 0, w, h);
  }
  var PAINT = {
    // The studio's floor and its backdrop, by day (light grey paper, a wide soft light) and by night (dark paper, one tight cool spot).
    studioFloorDay: [512, 320, function (c, w, h) { studioLight(c, w, h, "#cfccc7", "255,255,255", 1, 0.5, 0.5, 0.3, 0.46, "52,50,48", 0.42); }],
    studioFloorNight: [512, 320, function (c, w, h) { studioLight(c, w, h, "#24272e", "168,180,214", 0.8, 0.5, 0.5, 0.2, 0.34, "0,0,0", 0.7); }],
    studioWallDay: [512, 256, function (c, w, h) { studioLight(c, w, h, "#cfccc7", "255,255,255", 1, 0.5, 0.45, 0.3, 0.5, "52,50,48", 0.42); }],
    studioWallNight: [512, 256, function (c, w, h) { studioLight(c, w, h, "#24272e", "150,166,214", 0.72, 0.5, 0.45, 0.2, 0.4, "0,0,0", 0.7); }],
    // Skin: a warm tan with the fine criss-cross creases you see on the back of a hand.
    skin: [256, 256, function (c, w, h, r) {
      c.fillStyle = "#c98b58"; c.fillRect(0, 0, w, h);
      for (var i = 0; i < 40; i++) {
        var x = r() * w, y = r() * h, rad = 18 + r() * 40, g = c.createRadialGradient(x, y, 0, x, y, rad), tone = r() < 0.5 ? "228,162,110" : "170,106,64";
        g.addColorStop(0, "rgba(" + tone + ",0.11)"); g.addColorStop(1, "rgba(" + tone + ",0)"); c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      c.lineCap = "round";
      for (var k = 0; k < 1700; k++) {
        var px = r() * w, py = r() * h, a = (r() < 0.5 ? 0.62 : -0.62) + (r() - 0.5) * 0.6, len = 4 + r() * 9, dx = Math.cos(a) * len, dy = Math.sin(a) * len, dark = 0.16 + r() * 0.22, lw = 0.6 + r() * 0.7;
        [[0, 0], [-w, 0], [0, -h]].forEach(function (o) {      // drawn again over the edges, so the texture repeats without a seam
          c.strokeStyle = "rgba(108,60,28," + dark + ")"; c.lineWidth = lw; c.beginPath(); c.moveTo(px + o[0], py + o[1]); c.lineTo(px + o[0] + dx, py + o[1] + dy); c.stroke();
          c.strokeStyle = "rgba(244,196,148,0.1)"; c.beginPath(); c.moveTo(px + o[0] + 0.8, py + o[1] + 0.8); c.lineTo(px + o[0] + dx + 0.8, py + o[1] + dy + 0.8); c.stroke();
        });
      }
      c.fillStyle = "rgba(118,68,34,0.07)"; for (var p = 0; p < 1200; p++) c.fillRect(r() * w, r() * h, 1, 1);
    }],
    // Woven cloth, for the sofa.
    cloth: [128, 128, function (c, w, h, r) {
      c.fillStyle = "#dccdb0"; c.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 2) { c.fillStyle = "rgba(70,50,20," + (0.05 + r() * 0.07) + ")"; c.fillRect(0, y, w, 1); }
      for (var x = 0; x < w; x += 2) { c.fillStyle = "rgba(255,250,235," + (0.06 + r() * 0.08) + ")"; c.fillRect(x, 0, 1, h); }
      c.fillStyle = "rgba(96,74,40,0.09)"; for (var i = 0; i < 1500; i++) c.fillRect(r() * w, r() * h, 1, 1);
      c.fillStyle = "rgba(255,248,230,0.16)"; for (var s = 0; s < 50; s++) c.fillRect(r() * w, Math.floor(r() * h / 2) * 2, 3 + r() * 7, 1);
    }],
    wood: [256, 256, function (c, w, h, r) {
      for (var p = 0; p < 4; p++) {
        var v = Math.round(r() * 22) - 11; c.fillStyle = "rgb(" + (184 + v) + "," + (134 + v) + "," + (84 + v) + ")"; c.fillRect(p * 64, 0, 64, h);
        for (var gI = 0; gI < 26; gI++) { var gx = p * 64 + r() * 64; c.strokeStyle = "rgba(96,58,24," + (0.05 + r() * 0.12) + ")"; c.lineWidth = 0.6 + r(); c.beginPath(); c.moveTo(gx, 0); c.bezierCurveTo(gx + r() * 5 - 2.5, h / 3, gx + r() * 5 - 2.5, h * 2 / 3, gx, h); c.stroke(); }
        c.fillStyle = "rgba(60,36,14,0.55)"; c.fillRect(p * 64, 0, 1, h); c.fillRect(p * 64, Math.floor(r() * h), 64, 1);
      }
    }],
    denim: [64, 64, function (c, w, h, r) {
      c.fillStyle = "#2d3d5c"; c.fillRect(0, 0, w, h);
      c.strokeStyle = "rgba(200,215,240,0.13)"; c.lineWidth = 1; for (var d = -h; d < w; d += 3) { c.beginPath(); c.moveTo(d, 0); c.lineTo(d + h, h); c.stroke(); }
      c.fillStyle = "rgba(10,16,30,0.18)"; for (var i = 0; i < 500; i++) c.fillRect(r() * w, r() * h, 1, 1);
    }],
    knit: [64, 64, function (c, w, h, r) {
      c.fillStyle = "#f1f1f1"; c.fillRect(0, 0, w, h);
      for (var x = 0; x < w; x += 2) { c.fillStyle = "rgba(0,0,0," + (0.04 + r() * 0.05) + ")"; c.fillRect(x, 0, 1, h); }
      c.fillStyle = "rgba(0,0,0,0.05)"; for (var i = 0; i < 500; i++) c.fillRect(r() * w, r() * h, 1, 1);
    }],
    // The back board of the marble run: one pale square, with a fine line round it.
    board: [64, 64, function (c, w, h, r) {
      c.fillStyle = "#f3f0e8"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(90,80,60,0.03)"; for (var i = 0; i < 500; i++) c.fillRect(r() * w, r() * h, 1, 1);
      c.strokeStyle = "rgba(96,86,66,0.3)"; c.lineWidth = 2; c.strokeRect(0, 0, w, h);
      c.fillStyle = "rgba(96,86,66,0.22)"; c.beginPath(); c.arc(w / 2, h / 2, 2.2, 0, Math.PI * 2); c.fill();
    }],
    plaster: [64, 64, function (c, w, h, r) { c.fillStyle = "#ffffff"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(0,0,0,0.035)"; for (var i = 0; i < 900; i++) c.fillRect(r() * w, r() * h, 1, 1); }],
    // The balcony floor: stone slabs with fine chips of darker and paler stone in them, under a clear coat.
    paving: [256, 256, function (c, w, h, r) {
      c.fillStyle = "#c9bfae"; c.fillRect(0, 0, w, h);
      for (var s = 0; s < 4; s++) { var v = Math.round(r() * 14) - 7; c.fillStyle = "rgba(" + (v > 0 ? "255,250,240," : "40,34,28,") + (Math.abs(v) / 90).toFixed(3) + ")"; c.fillRect((s % 2) * w / 2, Math.floor(s / 2) * h / 2, w / 2, h / 2); }      // no two slabs quite the same
      for (var i = 0; i < 5200; i++) { var dark = r() < 0.6, a = 0.06 + r() * 0.16; c.fillStyle = dark ? "rgba(58,50,44," + a + ")" : "rgba(250,246,236," + a + ")"; c.fillRect(r() * w, r() * h, 1 + r() * 1.6, 1 + r() * 1.6); }
      c.fillStyle = "#8d8476"; c.fillRect(0, 0, w, 3); c.fillRect(0, h / 2, w, 3); c.fillRect(0, 0, 3, h); c.fillRect(w / 2, 0, 3, h);
      c.fillStyle = "rgba(255,255,255,0.2)"; c.fillRect(0, 3, w, 1); c.fillRect(0, h / 2 + 3, w, 1); c.fillRect(3, 0, 1, h); c.fillRect(w / 2 + 3, 0, 1, h);
    }],
    // Sunlight through a window, lying on the floor: four bright panes with soft edges.
    sunpatch: [128, 128, function (c, w, h) {
      c.fillStyle = "#000000"; c.fillRect(0, 0, w, h);
      c.shadowColor = "#fff3d6"; c.shadowBlur = 9; c.fillStyle = "#fff3d6";
      [[22, 20], [68, 20], [22, 68], [68, 68]].forEach(function (q) { c.fillRect(q[0], q[1], 38, 40); });
    }],
    // Frost creeping in from the corners of a winter window, and snow lying along the bottom of the glass.
    frost: [128, 128, function (c, w, h, r) {
      [[0, 0, 62], [w, 0, 56], [0, h, 50], [w, h, 54]].forEach(function (q) { var g = c.createRadialGradient(q[0], q[1], 4, q[0], q[1], q[2]); g.addColorStop(0, "rgba(255,255,255,0.92)"); g.addColorStop(0.6, "rgba(240,247,255,0.4)"); g.addColorStop(1, "rgba(240,247,255,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h); });
      c.fillStyle = "rgba(255,255,255,0.75)"; for (var i = 0; i < 260; i++) { var x = r() * w, y = r() * h, edge = Math.min(x, w - x, y, h - y); if (edge < 30 * r()) c.fillRect(x, y, 1.4, 1.4); }
      c.fillStyle = "#ffffff"; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h - 13); for (var bx = 0; bx <= w; bx += 16) c.quadraticCurveTo(bx + 8, h - 15 - r() * 9, bx + 16, h - 12 - r() * 4); c.lineTo(w, h); c.fill();
    }],
    snow: [128, 128, function (c, w, h, r) {
      c.fillStyle = "#f3f6fa"; c.fillRect(0, 0, w, h);
      for (var i = 0; i < 30; i++) { var x = r() * w, y = r() * h, rad = 8 + r() * 22, g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, "rgba(190,206,226,0.3)"); g.addColorStop(1, "rgba(190,206,226,0)"); c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    }],
    // What is on the television: an evening by a lake.
    screen: [320, 180, function (c, w, h) {
      var sky = c.createLinearGradient(0, 0, 0, h * 0.62); sky.addColorStop(0, "#27306b"); sky.addColorStop(0.6, "#d9603f"); sky.addColorStop(1, "#f7c765"); c.fillStyle = sky; c.fillRect(0, 0, w, h * 0.62);
      c.fillStyle = "#fff1c2"; c.beginPath(); c.arc(w * 0.62, h * 0.52, 15, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#3a2a55"; c.beginPath(); c.moveTo(0, h * 0.62); c.lineTo(50, h * 0.36); c.lineTo(105, h * 0.56); c.lineTo(150, h * 0.42); c.lineTo(200, h * 0.62); c.fill();
      c.fillStyle = "#2a1f44"; c.beginPath(); c.moveTo(170, h * 0.62); c.lineTo(250, h * 0.3); c.lineTo(320, h * 0.5); c.lineTo(320, h * 0.62); c.fill();
      var lake = c.createLinearGradient(0, h * 0.62, 0, h); lake.addColorStop(0, "#e08a4c"); lake.addColorStop(1, "#1d2450"); c.fillStyle = lake; c.fillRect(0, h * 0.62, w, h * 0.38);
      c.fillStyle = "rgba(255,236,180,0.5)"; for (var i = 0; i < 9; i++) c.fillRect(w * 0.62 - 20 + i * 2, h * 0.66 + i * 6, 40 - i * 4, 2);
    }],
    clock: [256, 256, function (c, w) {
      var m = w / 2; c.fillStyle = "#fbfaf6"; c.fillRect(0, 0, w, w);
      for (var i = 0; i < 60; i++) { var a = i / 60 * Math.PI * 2, big = i % 5 === 0, r0 = big ? 100 : 108, x = Math.sin(a), y = -Math.cos(a); c.strokeStyle = "#23262a"; c.lineWidth = big ? 5 : 1.6; c.beginPath(); c.moveTo(m + x * r0, m + y * r0); c.lineTo(m + x * 118, m + y * 118); c.stroke(); }
      c.fillStyle = "#23262a"; c.font = "700 30px Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      [[12, 0, -80], [3, 82, 0], [6, 0, 82], [9, -82, 0]].forEach(function (n) { c.fillText(String(n[0]), m + n[1], m + n[2] + 2); });
    }],
    winDay: [256, 256, function (c, w, h) { windowView(c, w, h, ["#9fd2f0", "#e6f5fb"], "#7fb777", "#5e9c62", false); }],
    winNight: [256, 256, function (c, w, h) { windowView(c, w, h, ["#0d1630", "#27335c"], "#16263a", "#101c2c", true); }],
    winSnowDay: [256, 256, function (c, w, h) { windowView(c, w, h, ["#c3ccd6", "#e9eef2"], "#f4f7fa", "#dfe6ec", false); }],
    winSnowNight: [256, 256, function (c, w, h) { windowView(c, w, h, ["#0e1730", "#2a3556"], "#b9c4d6", "#8f9db4", true); }],
    skyDay: [8, 256, function (c, w, h) { sky(c, w, h, "#3f8fdc", "#cfe8fb", "#b8d4c0"); }],
    skyWinter: [8, 256, function (c, w, h) { sky(c, w, h, "#8e9db0", "#dfe6ee", "#e4e9ee"); }],
    skyNight: [8, 256, function (c, w, h) { sky(c, w, h, "#060a1c", "#243055", "#1a2238"); }],
    tower: [64, 128, function (c, w, h, r) { c.fillStyle = "#aab6c4"; c.fillRect(0, 0, w, h); for (var y = 6; y < h - 6; y += 12) for (var x = 5; x < w - 6; x += 10) { c.fillStyle = r() < 0.3 ? "#dfe9f2" : "#8194a8"; c.fillRect(x, y, 6, 7); } }],
    towerNight: [64, 128, function (c, w, h, r) { c.fillStyle = "#000000"; c.fillRect(0, 0, w, h); for (var y = 6; y < h - 6; y += 12) for (var x = 5; x < w - 6; x += 10) { if (r() < 0.4) { c.fillStyle = r() < 0.7 ? "#ffd98a" : "#cfe4ff"; c.fillRect(x, y, 6, 7); } } }],
    // A glass tower's skin: slim pale frames round tinted panes. "glassGaps" says which parts are
    // glass (white) and which are frame (black), so that only the panes are see-through.
    glassDay: [64, 128, function (c, w, h, r) { c.fillStyle = "#a9b8c6"; c.fillRect(0, 0, w, h); for (var y = 1; y < h; y += 12) for (var x = 1; x < w; x += 10) { var q = r(); c.fillStyle = q < 0.2 ? "#bfe3f6" : (q < 0.6 ? "#5f9fcb" : "#3f7fb0"); c.fillRect(x, y, 8, 10); c.fillStyle = "rgba(255,255,255,0.28)"; c.fillRect(x, y, 8, 3); } }],
    glassNight: [64, 128, function (c, w, h, r) { c.fillStyle = "#2b3442"; c.fillRect(0, 0, w, h); for (var y = 1; y < h; y += 12) for (var x = 1; x < w; x += 10) { c.fillStyle = r() < 0.5 ? "#16202e" : "#101826"; c.fillRect(x, y, 8, 10); } }],
    glassGaps: [64, 128, function (c, w, h) { c.fillStyle = "#000000"; c.fillRect(0, 0, w, h); c.fillStyle = "#ffffff"; for (var y = 1; y < h; y += 12) for (var x = 1; x < w; x += 10) c.fillRect(x, y, 8, 10); }],
    // What you see through the glass: the floors inside, one above another, some rooms lighter than others.
    floorsDay: [64, 128, function (c, w, h, r) { c.fillStyle = "#e9e6de"; c.fillRect(0, 0, w, h); for (var y = 1; y < h; y += 12) for (var x = 0; x < w; x += 10) { var q = r(); c.fillStyle = q < 0.3 ? "#6c7a89" : (q < 0.62 ? "#8b98a5" : (q < 0.86 ? "#aab3bb" : "#cbb99c")); c.fillRect(x, y + 1, 10, 9); c.fillStyle = "rgba(20,26,34,0.35)"; c.fillRect(x, y + 7, 10, 3); } }],
    floorsNight: [64, 128, function (c, w, h, r) { c.fillStyle = "#000000"; c.fillRect(0, 0, w, h); for (var y = 1; y < h; y += 12) for (var x = 0; x < w; x += 10) { var q = r(); if (q < 0.46) { c.fillStyle = q < 0.27 ? "#ffd98a" : (q < 0.38 ? "#fff0c8" : "#cfe4ff"); c.fillRect(x, y + 1, 9, 9); c.fillStyle = "rgba(0,0,0,0.35)"; c.fillRect(x, y + 7, 9, 3); } } }],
    flake: [32, 32, function (c) { var g = c.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.5, "rgba(255,255,255,0.8)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }]
  };
  // The view through a window: sky, a hill with trees, and a pond at the foot of the hill that
  // mirrors all of it, so the land outdoors shines like the room does. Everything is shaded from
  // a lit side to a shadowed side, and the leaves and the water carry small bright glints.
  function windowView(c, w, h, skyCols, hill, tree, moon) {
    var k = w / 128, shore = h * 0.8;
    function shadeOf(css, t) { var a = new THREE.Color(css).lerp(new THREE.Color(t > 0 ? "#ffffff" : "#000000"), Math.abs(t)); return "#" + a.getHexString(); }
    function land(c2) {
      var g = c2.createLinearGradient(0, 0, 0, shore); g.addColorStop(0, skyCols[0]); g.addColorStop(1, skyCols[1]); c2.fillStyle = g; c2.fillRect(0, 0, w, shore);
      if (moon) { c2.fillStyle = "#f3efd8"; c2.beginPath(); c2.arc(w * 0.72, h * 0.2, 8 * k, 0, Math.PI * 2); c2.fill(); }
      else { var sunG = c2.createRadialGradient(w * 0.74, h * 0.16, 0, w * 0.74, h * 0.16, 30 * k); sunG.addColorStop(0, "rgba(255,250,225,0.95)"); sunG.addColorStop(0.25, "rgba(255,246,210,0.5)"); sunG.addColorStop(1, "rgba(255,246,210,0)"); c2.fillStyle = sunG; c2.fillRect(0, 0, w, shore); }
      var hg = c2.createLinearGradient(0, h * 0.5, 0, shore); hg.addColorStop(0, shadeOf(hill, 0.2)); hg.addColorStop(1, shadeOf(hill, -0.14)); c2.fillStyle = hg;
      c2.beginPath(); c2.moveTo(0, shore); c2.lineTo(0, h * 0.62); c2.quadraticCurveTo(w * 0.3, h * 0.46, w * 0.6, h * 0.62); c2.quadraticCurveTo(w * 0.8, h * 0.7, w, h * 0.58); c2.lineTo(w, shore); c2.fill();
      [[0.18, 0.62, 15], [0.42, 0.66, 19], [0.8, 0.67, 16]].forEach(function (t) {
        var x = w * t[0], y = h * t[1], r = t[2] * k, tg = c2.createRadialGradient(x + r * 0.35, y - r * 0.4, r * 0.1, x, y, r); tg.addColorStop(0, shadeOf(tree, 0.34)); tg.addColorStop(0.55, tree); tg.addColorStop(1, shadeOf(tree, -0.3));
        c2.fillStyle = shadeOf(tree, -0.45); c2.fillRect(x - 1.2 * k, y + r * 0.6, 2.4 * k, shore - y - r * 0.6);
        c2.fillStyle = tg; c2.beginPath(); c2.arc(x, y, r, 0, Math.PI * 2); c2.fill();
        c2.fillStyle = "rgba(255,255,255," + (moon ? 0.16 : 0.34) + ")"; c2.beginPath(); c2.ellipse(x + r * 0.32, y - r * 0.42, r * 0.3, r * 0.16, -0.6, 0, Math.PI * 2); c2.fill();      // the gloss on the leaves
      });
    }
    land(c);
    // The pond: the same picture turned over, squeezed, a little darker, with ripples across it.
    var cv = document.createElement("canvas"); cv.width = w; cv.height = h; land(cv.getContext("2d"));
    c.save(); c.translate(0, shore); c.scale(1, -(h - shore) / (shore * 0.5)); c.drawImage(cv, 0, shore * 0.5, w, shore * 0.5, 0, -shore * 0.5, w, shore * 0.5); c.restore();
    var wg = c.createLinearGradient(0, shore, 0, h); wg.addColorStop(0, moon ? "rgba(8,14,34,0.3)" : "rgba(40,80,110,0.2)"); wg.addColorStop(1, moon ? "rgba(6,10,26,0.62)" : "rgba(30,70,110,0.5)"); c.fillStyle = wg; c.fillRect(0, shore, w, h - shore);
    for (var i = 0; i < 9; i++) { c.fillStyle = "rgba(255,255,255," + (moon ? 0.1 : 0.22) + ")"; c.fillRect(w * (0.08 + ((i * 37) % 80) / 100), shore + 3 * k + i * (h - shore - 5 * k) / 9, w * (0.06 + (i % 3) * 0.05), 0.9 * k); }
    c.fillStyle = moon ? "rgba(243,239,216,0.5)" : "rgba(255,250,225,0.6)"; for (var j = 0; j < 5; j++) c.fillRect(w * 0.72 - (7 - j) * k, shore + (2 + j * 4.4) * k, (14 - j * 2) * k, 1.1 * k);      // the sun or the moon lying on the water
    c.fillStyle = shadeOf(hill, -0.3); c.fillRect(0, shore - 0.8 * k, w, 1.6 * k);
  }
  function sky(c, w, h, top, horizon, below) { var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(0.5, horizon); g.addColorStop(0.52, below); g.addColorStop(1, below); c.fillStyle = g; c.fillRect(0, 0, w, h); }

  var canvases = {}, textures = {};
  function T(key, rx, ry) {
    var id = key + "|" + (rx || 1) + "|" + (ry || 1);
    if (textures[id]) return textures[id];
    if (!canvases[key]) { var p = PAINT[key], cv = document.createElement("canvas"); cv.width = p[0]; cv.height = p[1]; p[2](cv.getContext("2d"), p[0], p[1], rnd(key.length * 7919 + key.charCodeAt(0) * 131)); canvases[key] = cv; }
    var t = new THREE.CanvasTexture(canvases[key]);
    t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 4;
    return (textures[id] = t);
  }
  function C(css) { return new THREE.Color(css).convertSRGBToLinear(); }
  // A material. o.tex: a texture from the list above; o.bump: how rough it looks; o.glow: its own light.
  // Everything hard (wood, paint, stone, metal, plastic, leaves) gets a clear coat, as on the cars
  // in Drive around: a glossy layer over its own colour that catches the light and mirrors the room.
  // Cloth, knitting, skin, snow and plastered walls stay matt (walls fill most of the picture, and
  // a coat on them would slow every frame for little gain). o.coat sets
  // the coat yourself (0: none). o.glass: real glass, which you see through and which reflects.
  // o.env: how strongly it mirrors the room. Whatever mirrors the room is put on the "sink" list of
  // the picture being built, which gives it the all-round picture of the room once that is taken.
  var SOFT = { cloth: 1, knit: 1, denim: 1, skin: 1, snow: 1, plaster: 1 }, sink = null;
  function M(css, o) {
    o = o || {};
    var rough = o.rough === undefined ? 0.9 : o.rough, m;
    var coat = o.coat !== undefined ? o.coat : (SOFT[o.tex] || o.glow || o.alpha ? 0 : 0.6);
    if (o.glass) m = new THREE.MeshPhysicalMaterial({ color: C(css), roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, transmission: o.glass, transparent: true, depthWrite: false });
    else if (coat) m = new THREE.MeshPhysicalMaterial({ color: C(css), roughness: rough, metalness: o.metal || 0, clearcoat: coat, clearcoatRoughness: 0.08 });
    else m = new THREE.MeshStandardMaterial({ color: C(css), roughness: rough, metalness: o.metal || 0 });
    if (sink && (o.glass || coat || o.metal || o.env)) { m.userData.envK = o.env !== undefined ? o.env : (o.glass ? 0.55 : (o.metal ? 0.9 : 0.28)); sink.push(m); }
    if (o.tex) { m.map = T(o.tex, o.rx, o.ry); if (o.bump) { m.bumpMap = m.map; m.bumpScale = o.bump; } }
    if (o.glow) { m.emissive = C(o.glow); m.emissiveIntensity = o.glowK === undefined ? 1 : o.glowK; }
    if (o.alpha) { m.transparent = true; m.opacity = o.alpha; }
    return m;
  }
  function lit(key, rx, ry) { return new THREE.MeshBasicMaterial({ map: T(key, rx, ry) }); }      // shows its picture at full brightness: a screen, a window
  // ---- Shiny floors. A polished floor shows the room upside down in it. Before each picture the
  // room is drawn once more, turned over, into a small hidden picture ("tMirror"), and the floor
  // mixes that in: strongly at a shallow angle, weakly straight down, the way real polish and
  // wet stone do. uNear makes one part of the floor (by a window) shinier than the rest.
  var SHINE = [
    "if (uOn > 0.0) {",
    "  vec2 suv = gl_FragCoord.xy / uRes, px = vec2(uBlur) / uRes;",
    "  vec3 rf = sRGBToLinear(texture2D(tMirror, suv)).rgb * 0.24",
    "    + sRGBToLinear(texture2D(tMirror, suv + px * vec2(1.0, 0.4))).rgb * 0.19 + sRGBToLinear(texture2D(tMirror, suv + px * vec2(-1.0, -0.4))).rgb * 0.19",
    "    + sRGBToLinear(texture2D(tMirror, suv + px * vec2(0.4, -1.0))).rgb * 0.19 + sRGBToLinear(texture2D(tMirror, suv + px * vec2(-0.4, 1.0))).rgb * 0.19;",
    "  float nv = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);",
    "  float nb = 1.0 - smoothstep(uNear.z, uNear.w, distance(vWPos.xz, uNear.xy));",
    "  float f = clamp(uOn * uShine * mix(uFar, 1.0, nb) * (uStraight + (1.0 - uStraight) * pow(1.0 - nv, 3.0)), 0.0, 0.92);",
    "  gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - 0.75 * f) + rf * f;",
    "}"
  ].join("\n");

  function make(W, H) {
    var THREE = window.THREE;
    var shineMats = [];                                    // everything that mirrors the room or the sky: given the all-round picture when it is taken
    sink = shineMats;
    var gl = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: false });
    gl.outputEncoding = THREE.sRGBEncoding; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(64, W / H, 3, 14000);
    camera.setViewOffset(W, H, 23, -18, W, H);            // the bar of buttons is on top and the pressure bar on the right: straight ahead is a little left and low
    camera.rotation.order = "YXZ";
    var hemi = new THREE.HemisphereLight(0xffffff, 0xb9ad9a, 0.8), sun = new THREE.DirectionalLight(0xffffff, 0.55), lamp = new THREE.PointLight(0xffd9a0, 0, 900, 1.4);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0015; sun.shadow.normalBias = 1.2;
    var sc = sun.shadow.camera; sc.left = -380; sc.right = 380; sc.top = 380; sc.bottom = -380; sc.near = 20; sc.far = 1000; sc.updateProjectionMatrix();
    scene.add(hemi, sun, sun.target, lamp);
    // The hidden upside-down picture that shiny floors show (see SHINE above).
    var mirrorRT = new THREE.WebGLRenderTarget(256, 256, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    mirrorRT.texture.encoding = THREE.sRGBEncoding;
    var mirrorU = { tMirror: { value: mirrorRT.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uOn: { value: 0 } };
    // Make a floor material shiny. k: how strong; blur: how soft the reflection is; straight: how much
    // still shows when you look straight down; near: [x, z, full within, gone by, strength far away].
    function shiny(m, k, blur, straight, near) {
      var n = near || [0, 0, 1e5, 2e5, 1], u = { uShine: { value: k }, uBlur: { value: blur }, uStraight: { value: straight }, uNear: { value: new THREE.Vector4(n[0], n[1], n[2], n[3]) }, uFar: { value: n[4] } };
      m.userData.shine = u;
      m.onBeforeCompile = function (sh) {
        sh.uniforms.tMirror = mirrorU.tMirror; sh.uniforms.uRes = mirrorU.uRes; sh.uniforms.uOn = mirrorU.uOn;
        for (var id in u) sh.uniforms[id] = u[id];
        sh.vertexShader = "varying vec3 vWPos;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
        sh.fragmentShader = "uniform sampler2D tMirror;\nuniform vec2 uRes;\nuniform float uOn, uShine, uBlur, uStraight, uFar;\nuniform vec4 uNear;\nvarying vec3 vWPos;\n" + sh.fragmentShader.replace("#include <tonemapping_fragment>", SHINE + "\n#include <tonemapping_fragment>");
      };
      return m;
    }
    function reflect() {
      if (!room || !room.shine) { mirrorU.uOn.value = 0; return; }
      var hide = room.under, was = hide.map(function (m) { return m.visible; });
      hide.forEach(function (m) { m.visible = false; });         // the floor itself is not in its own reflection
      scene.scale.y = -1;                                        // everything else is turned over, lights and all
      gl.setRenderTarget(mirrorRT); gl.render(scene, camera); gl.setRenderTarget(null);
      scene.scale.y = 1; hide.forEach(function (m, i) { m.visible = was[i]; });
      mirrorU.uOn.value = 1;
    }
    var BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 24), SPH = new THREE.SphereGeometry(1, 20, 14), UP = new THREE.Vector3(0, 1, 0);
    function mesh(geo, mat, parent, shadow) { var m = new THREE.Mesh(geo, mat); m.castShadow = shadow !== false; m.receiveShadow = true; parent.add(m); return m; }
    // Stretch a one-unit-long piece so that it runs from point a to point b.
    function place(m, a, b) { var d = new THREE.Vector3().subVectors(b, a), len = d.length() || 0.001; m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / len)); m.scale.y = len; }

    // ================= The room =================
    var room = null, roomKey = "";
    function buildRoom(id, paper) {
      sink = shineMats;
      var g = new THREE.Group(), R = { group: g, swaps: [], glows: [], shine: false, under: [], dayOnly: [], snow: null, hands: null, lampAt: [0, 250, -180], day: [0.8, 0.55], night: [0.42, 0.1, 0.95], sunAt: [140, 320, 120] };
      var kind = id.indexOf("balcony") === 0 ? "balcony" : (id.indexOf("bedroom") === 0 ? "bedroom" : (id === "plain" ? "plain" : "home")), winter = id.indexOf("winter") > 0;
      R.kind = kind; R.winter = winter;
      function B(w, h, d, mat, x, y, z, parent, shadow) { var m = mesh(BOX, mat, parent || g, shadow); m.scale.set(w, h, d); m.position.set(x, y, z); return m; }
      function shell(w, zBack, zFront, h, floor, wall, ceil) {
        var d = zFront - zBack, zm = (zFront + zBack) / 2;
        R.under.push(B(w, 2, d, floor, 0, -1, zm, g, false)); if (ceil) B(w, 2, d, ceil, 0, h + 1, zm, g, false);
        if (floor.userData.shine) R.shine = true;
        if (wall) { B(w, h, 2, wall, 0, h / 2, zBack - 1, g, false); B(w, h, 2, wall, 0, h / 2, zFront + 1, g, false); B(2, h, d, wall, -w / 2 - 1, h / 2, zm, g, false); B(2, h, d, wall, w / 2 + 1, h / 2, zm, g, false); }
      }
      // A window: a bright picture of outdoors, with a white frame. It has a daytime and a night picture.
      function win(x, y, z, w, h, ry, dayKey, nightKey) {
        var o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = ry || 0; g.add(o);
        var dayM = lit(dayKey), nightM = lit(nightKey), pane = mesh(new THREE.PlaneGeometry(w, h), dayM, o, false); pane.receiveShadow = false; pane.position.z = 0.4;
        R.swaps.push([pane, dayM, nightM]);
        var glassPane = mesh(new THREE.PlaneGeometry(w, h), M("#e6f3fa", { glass: 0.92 }), o, false); glassPane.receiveShadow = false; glassPane.position.z = 0.9; glassPane.renderOrder = 2;      // the glass itself: you see the view through it, and the room shines on it
        var white = M("#f7f6f2", { rough: 0.6 });
        B(w + 8, 4, 5, white, 0, h / 2 + 2, 1, o); B(w + 8, 4, 5, white, 0, -h / 2 - 2, 1, o); B(4, h, 5, white, -w / 2 - 2, 0, 1, o); B(4, h, 5, white, w / 2 + 2, 0, 1, o);
        B(2.5, h, 3, white, 0, 0, 1, o); B(w, 2.5, 3, white, 0, 0, 1, o); B(w + 16, 3, 12, white, 0, -h / 2 - 5, 4, o);
        if (dayKey === "winSnowDay") { var ice = lit("frost"); ice.transparent = true; ice.depthWrite = false; var fr = mesh(new THREE.PlaneGeometry(w, h), ice, o, false); fr.receiveShadow = false; fr.position.z = 0.6; }      // frost on the glass, and snow along the sill outside
        return o;
      }
      // The clock, set into the wall. Its three hands are turned to the real time on every picture.
      function clock(x, y, z, ry) {
        var o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = ry || 0; g.add(o);
        var darkM = M("#24272b", { rough: 0.5 });
        var ring = mesh(new THREE.RingGeometry(19.2, 21.4, 48), darkM, o, false); ring.position.z = 0.9;
        var face = mesh(new THREE.CircleGeometry(19.4, 48), M("#ffffff", { tex: "clock", rough: 0.7 }), o, false); face.position.z = 0.3;
        function hand(w, len, mat, zAt) { var pivot = new THREE.Group(); pivot.position.z = zAt; o.add(pivot); var m = mesh(BOX, mat, pivot, false); m.scale.set(w, len, 0.25); m.position.y = len / 2 - 2; return pivot; }
        R.hands = { h: hand(1.7, 11.5, darkM, 0.55), m: hand(1.2, 16.5, darkM, 0.7), s: hand(0.45, 18, M("#d23b2f"), 0.85) };
        var cap = mesh(CYL, darkM, o, false); cap.scale.set(1.4, 0.5, 1.4); cap.rotation.x = Math.PI / 2; cap.position.z = 1;
      }
      // A three-seat sofa in beige cloth, with a cushion on it.
      function sofa(x, z, ry, k) {
        var o = new THREE.Group(); o.position.set(x, 0, z); o.rotation.y = ry; o.scale.set(k, k, k); g.add(o);
        var cloth = M("#ffffff", { tex: "cloth", rx: 4, ry: 2, bump: 0.3, rough: 1 }), cushion = M("#f6efe0", { tex: "cloth", rx: 2, ry: 2, bump: 0.3, rough: 1 }), leg = M("#6b4a2f");
        B(200, 20, 84, cloth, 0, 19, 0, o); B(200, 50, 18, cloth, 0, 54, -36, o);
        [-64, 0, 64].forEach(function (cx) { B(63, 13, 64, cushion, cx, 35.5, 8, o); B(63, 34, 15, cushion, cx, 59, -23, o).rotation.x = -0.16; });
        [-109, 109].forEach(function (ax) { B(18, 44, 86, cloth, ax, 31, 0, o); });
        [[-100, 34], [100, 34], [-100, -34], [100, -34]].forEach(function (l) { B(5, 9, 5, leg, l[0], 4.5, l[1], o); });
        B(34, 34, 10, M("#c9744f", { tex: "cloth", rx: 1, ry: 1, bump: 0.3, rough: 1 }), -76, 58, -6, o).rotation.set(-0.35, 0.3, 0.1);
        if (winter && kind === "balcony") {                // snow left on the back, the arms and the seat
          var sn = M("#ffffff", { tex: "snow", rx: 1, ry: 1, rough: 1 });
          function heap(x, y, z, w, h, d) { var m = mesh(SPH, sn, o, false); m.scale.set(w, h, d); m.position.set(x, y, z); }
          heap(0, 79, -36, 98, 4, 10); heap(-109, 53, 2, 9, 3.5, 40); heap(109, 53, 2, 9, 3.5, 40); heap(40, 42, 12, 46, 3, 22); heap(-30, 42, 20, 22, 2.2, 14);
        }
      }
      function plant(x, z, k) {
        var o = new THREE.Group(); o.position.set(x, 0, z); o.scale.set(k, k, k); g.add(o);
        var pot = mesh(new THREE.CylinderGeometry(15, 11, 28, 20), M("#d7d0c4", { rough: 0.7 }), o); pot.position.y = 14;
        var leaf = M(winter && kind === "balcony" ? "#7f9a86" : "#3f9a62", { rough: 0.8 });
        for (var i = 0; i < 9; i++) { var a = i / 9 * Math.PI * 2, l = mesh(SPH, leaf, o); l.scale.set(5.5, 26, 2); l.position.set(Math.cos(a) * 11, 50, Math.sin(a) * 11); l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
        if (winter && kind === "balcony") { var cap = mesh(SPH, M("#ffffff", { coat: 0 }), o); cap.scale.set(15, 4, 15); cap.position.y = 29; }
      }
      function floorLamp(x, z) {
        var metal = M("#3a3d41", { rough: 0.4, metal: 0.6 }), shade = M("#f3e9d2", { glow: "#ffd9a0", glowK: 0 });
        var base = mesh(CYL, metal, g); base.scale.set(13, 2, 13); base.position.set(x, 1, z);
        var pole = mesh(CYL, metal, g); pole.scale.set(1.2, 140, 1.2); pole.position.set(x, 70, z);
        var sh = mesh(new THREE.CylinderGeometry(13, 19, 26, 24, 1, true), shade, g); sh.material.side = THREE.DoubleSide; sh.position.set(x, 150, z);
        R.glows.push([shade, 0.15, 1.1]);
      }
      function ceilingLight(x, z, y) { var m = M("#ffffff", { glow: "#fff1cf", glowK: 0.2 }), d = mesh(CYL, m, g, false); d.scale.set(20, 3, 20); d.position.set(x, y - 1.5, z); R.glows.push([m, 0.25, 1.3]); R.lampAt = [x, y - 30, z]; }

      // Summer sun through a window, lying on the floor. It is only there by day.
      function sunPatch(x, z, w, d, ry, skew) {
        var mat = new THREE.MeshBasicMaterial({ map: T("sunpatch"), color: 0xffe9bd, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.42, depthWrite: false });
        var geo = new THREE.PlaneGeometry(w, d); geo.rotateX(-Math.PI / 2); var at = geo.attributes.position; for (var i = 0; i < at.count; i++) at.setX(i, at.getX(i) + at.getZ(i) * skew);
        var m = mesh(geo, mat, g, false); m.receiveShadow = false; m.position.set(x, 1.1, z); m.rotation.y = ry; R.dayOnly.push(m); R.under.push(m);
      }
      // Snow left lying after the fall: low mounds, banked up where nobody walks, and a thin dusting between them.
      function snowResidue(x0, x1, z0, z1, keep) {
        var r = rnd(4127), white = M("#ffffff", { tex: "snow", rx: 1, ry: 1, rough: 1 }), dust = new THREE.MeshStandardMaterial({ color: 0xffffff, map: T("flake"), transparent: true, opacity: 0.8, depthWrite: false, roughness: 1 });
        var DISC = new THREE.PlaneGeometry(1, 1); DISC.rotateX(-Math.PI / 2);
        // One heap is a few low, overlapping humps, so it has an uneven edge and top like real drifted snow.
        function mound(x, z, w, h, d) {
          var turn = r() * 3;
          for (var part = 0; part < 3; part++) { var m = mesh(SPH, white, g, false), k = part ? 0.45 + r() * 0.35 : 1; m.scale.set(w * k, h * (part ? 0.5 + r() * 0.6 : 1), d * k); m.position.set(x + (part ? (r() - 0.5) * w * 1.3 : 0), 0, z + (part ? (r() - 0.5) * d * 1.3 : 0)); m.rotation.y = turn + r(); }
        }
        function clear(x, z, pad) { return x > keep[0] - pad && x < keep[1] + pad && z > keep[2] - pad && z < keep[3] + pad; }
        for (var x = x0 + 10; x < x1; x += 30 + r() * 16) { mound(x, z0 + 7 + r() * 6, 26 + r() * 18, 2.6 + r() * 3.4, 10 + r() * 8); mound(x + 12, z1 - 8 - r() * 6, 22 + r() * 16, 2.5 + r() * 3, 11 + r() * 8); }      // banked against the railing and the house wall
        for (var z = z0 + 20; z < z1; z += 32 + r() * 16) { mound(x0 + 8 + r() * 6, z, 11 + r() * 8, 2.5 + r() * 3.5, 22 + r() * 14); mound(x1 - 8 - r() * 6, z, 11 + r() * 8, 2.5 + r() * 3.5, 22 + r() * 14); }
        for (var i = 0; i < 70; i++) {                                 // patches left on the floor, away from where you stand and sit
          var px = x0 + 20 + r() * (x1 - x0 - 40), pz = z0 + 20 + r() * (z1 - z0 - 40), big = 6 + r() * 15;
          if (clear(px, pz, big * 1.6)) continue;
          mound(px, pz, big, 0.5 + r() * 1.1, big * (0.6 + r() * 0.5));
        }
        for (var k = 0; k < 60; k++) {                                 // the thin dusting: almost melted, the wet floor shows through
          var dx = x0 + 10 + r() * (x1 - x0 - 20), dz = z0 + 10 + r() * (z1 - z0 - 20), ds = 26 + r() * 62;
          if (clear(dx, dz, ds * 0.32)) continue;
          var dm = mesh(DISC, dust, g, false); dm.scale.set(ds, 1, ds * (0.6 + r() * 0.5)); dm.position.set(dx, 0.12 + k * 0.004, dz); dm.rotation.y = r() * 3; dm.receiveShadow = false;
        }
      }
      if (kind === "plain") {                              // a photo studio: one seamless backdrop and the lights on it
        // The floor is glossy, and sweeps up into the back wall through a curve, so there is no corner to see: only light.
        // The light is aimed at what you are working on: the wall of tiles, or the box on the floor under it.
        var SW = 900, ZF = 230, ZC = -330, CR = 90, ZB = ZC - CR, SH = 340;
        var flD = shiny(M("#ffffff", { tex: "studioFloorDay", rough: 0.42, coat: 0 }), 0.5, 2.4, 0.1), flN = shiny(M("#ffffff", { tex: "studioFloorNight", rough: 0.4, coat: 0 }), 0.42, 2.6, 0.1);
        var fl = mesh(new THREE.PlaneGeometry(SW, ZF - ZC), flD, g, false); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, (ZF + ZC) / 2);
        R.under.push(fl); R.shine = true; R.swaps.push([fl, flD, flN]);
        var pos = [], nor = [], uv = [], idx = [], arc = CR * Math.PI / 2, all = arc + SH - CR, N = 14;
        for (var si = 0; si <= N + 1; si++) {
          var th = Math.min(1, si / N) * Math.PI / 2, top = si > N, py = top ? SH : CR - CR * Math.cos(th), pz = ZC - CR * Math.sin(th), pv = top ? 1 : th * CR / all;
          [-SW / 2, SW / 2].forEach(function (px, e) { pos.push(px, py, pz); nor.push(0, Math.cos(th), Math.sin(th)); uv.push(e, pv); });
          if (si) { var a0 = (si - 1) * 2; idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); }
        }
        var sweep = new THREE.BufferGeometry();
        sweep.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); sweep.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); sweep.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); sweep.setIndex(idx);
        var bkD = M("#ffffff", { tex: "studioWallDay", rough: 0.95, coat: 0 }), bkN = M("#ffffff", { tex: "studioWallNight", rough: 0.95, coat: 0 });
        bkD.side = bkN.side = THREE.DoubleSide;
        var bk = mesh(sweep, bkD, g, false); R.swaps.push([bk, bkD, bkN]);
        // What is outside the paper is left in shade: the studio's own dark walls and ceiling.
        var shade = M("#55575c", { rough: 1, coat: 0 });
        B(SW, 2, ZF - ZB, shade, 0, SH + 1, (ZF + ZB) / 2, g, false); B(SW, SH, 2, shade, 0, SH / 2, ZF + 1, g, false);
        B(2, SH, ZF - ZB, shade, -SW / 2 - 1, SH / 2, (ZF + ZB) / 2, g, false); B(2, SH, ZF - ZB, shade, SW / 2 + 1, SH / 2, (ZF + ZB) / 2, g, false);
        // Softboxes: a black housing with a glowing white front, on a stand or hung from a boom. They glow more by night.
        var black = M("#17181a", { rough: 0.7, coat: 0 }), steel = M("#3a3d41", { rough: 0.4, metal: 0.6 });
        function softbox(x, y, z, w, h, ry, rx, stand) {
          var o = new THREE.Group(); o.position.set(x, y, z); o.rotation.order = "YXZ"; o.rotation.y = ry; o.rotation.x = rx; g.add(o);
          var face = M("#ffffff", { glow: "#fff7ea", glowK: 0.85 });
          B(w + 8, h + 8, 24, black, 0, 0, -12.4, o, false); B(w, h, 1, face, 0, 0, 0, o, false); R.glows.push([face, 0.85, 1.35]);
          [-1, 1].forEach(function (e) { B(1.6, h + 8, 3, black, e * (w / 2 + 4.8), 0, 1.5, o, false); B(w + 11.2, 1.6, 3, black, 0, e * (h / 2 + 4.8), 1.5, o, false); });      // the rim round the front
          if (stand) {
            var back = new THREE.Vector3(x - Math.sin(ry) * 26, y, z - Math.cos(ry) * 26), foot = new THREE.Vector3(back.x, 0, back.z);
            var pole = mesh(CYL, steel, g, false); pole.scale.set(1.5, 1, 1.5); place(pole, foot, back);
            [0, 2.1, 4.2].forEach(function (a) { var leg = mesh(CYL, steel, g, false); leg.scale.set(1, 1, 1); place(leg, new THREE.Vector3(foot.x + Math.cos(a) * 34, 0.8, foot.z + Math.sin(a) * 34), new THREE.Vector3(foot.x, 36, foot.z)); });
          } else { var arm = mesh(CYL, steel, g, false); arm.scale.set(1.6, 1, 1.6); place(arm, new THREE.Vector3(x, y + 6, z - 14), new THREE.Vector3(x + 40, SH, z - 60)); }
        }
        softbox(-34, 266, -250, 112, 46, 0.1, 0.5, false);      // the key light, overhead on a boom and tipped towards you
        softbox(-214, 164, -350, 66, 104, 0.55, 0.04, true);    // a tall strip light, back left
        softbox(236, 150, -360, 56, 84, -0.6, 0.04, true);      // a smaller fill light, back right
        R.day = [0.82, 0.5]; R.night = [0.3, 0.1, 1.15]; R.sunAt = [-300, 300, 160]; R.lampAt = [-10, 270, 0]; R.lampCol = 0xdfe8ff;
      } else if (kind === "home") {                        // the living room
        var wall = M("#efe8dc", { tex: "plaster", rx: 8, ry: 4 }), oak = M("#b8905f", { tex: "wood", rx: 1, ry: 1, rough: 0.6 });
        // The floor is polished wood: it shines, most of all over by the window.
        shell(540, -430, 220, 265, shiny(M("#ffffff", { tex: "wood", rx: 5, ry: 6, rough: 0.34 }), 0.72, 2.6, 0.2, [250, -230, 190, 520, 0.6]), wall, M("#f8f6f1", { tex: "plaster", rx: 6, ry: 6 }));
        sunPatch(176, -232, 150, 170, Math.PI / 2, 0.35);
        B(540, 9, 1.5, M("#fbfaf7"), 0, 4.5, -429.2, g, false);                                   // skirting board
        win(269.4, 150, -230, 150, 125, -Math.PI / 2, "winDay", "winNight");
        B(230, 0.8, 160, M("#8fa3ad", { tex: "cloth", rx: 5, ry: 4, rough: 1 }), 0, 0.4, -290, g, false);     // rug
        // The television: one thin slab whose whole front is the screen, with no frame round it.
        B(185, 38, 40, oak, 40, 24, -407); [[-40, 0], [120, 0]].forEach(function (l) { B(6, 5, 30, M("#2b2d30"), l[0], 2.5, -407); });
        B(34, 1.2, 20, M("#1b1c1e", { rough: 0.4 }), 40, 43.6, -405); B(5, 9, 3, M("#1b1c1e", { rough: 0.4 }), 40, 48, -406);
        B(152, 85.5, 1.8, M("#0b0b0c", { rough: 0.35 }), 40, 94, -405);
        var tv = mesh(new THREE.PlaneGeometry(152, 85.5), lit("screen"), g, false); tv.position.set(40, 94, -404.05);
        clock(-190, 214, -430);
        sofa(-118, -300, 0.55, 1);
        B(92, 3, 52, oak, 30, 39, -288); [[-12, -266], [72, -266], [-12, -310], [72, -310]].forEach(function (l) { B(3.5, 37.5, 3.5, M("#2b2d30"), l[0], 18.75, l[1]); });
        B(20, 2.5, 27, M("#b54c3c"), 14, 41.8, -288).rotation.y = 0.3; B(9, 9, 9, M("#f4f4f0", { rough: 0.4 }), 52, 45, -282);       // a book and a mug
        B(74, 54, 2, M("#2b2d30"), 205, 172, -429, g, false); B(66, 46, 0.6, M("#e9dcc3"), 205, 172, -427.8, g, false); B(40, 22, 0.4, M("#c9744f"), 199, 168, -427.4, g, false); B(18, 30, 0.4, M("#5d7f96"), 222, 176, -427.3, g, false);      // a picture
        floorLamp(-244, -396); plant(232, -398, 1.1); ceilingLight(0, -210, 265);
      } else if (kind === "bedroom") {
        var bw = M(winter ? "#eadfd6" : "#e1e9e3", { tex: "plaster", rx: 8, ry: 4 }), pine = M("#a57f58", { tex: "wood", rx: 1, ry: 1, rough: 0.6 });
        // In summer the floor is polished and the sun lies on it under the window. In winter it is left dull.
        shell(450, -400, 220, 260, winter ? M("#ffffff", { tex: "wood", rx: 4, ry: 6, rough: 0.6 }) : shiny(M("#ffffff", { tex: "wood", rx: 4, ry: 6, rough: 0.32 }), 0.74, 2.6, 0.2, [-160, -330, 200, 520, 0.6]), bw, M("#f8f6f1", { tex: "plaster", rx: 6, ry: 6 }));
        if (!winter) sunPatch(-128, -300, 118, 150, 0, -0.3);
        win(-160, 160, -400, 105, 115, 0, winter ? "winSnowDay" : "winDay", winter ? "winSnowNight" : "winNight");
        B(170, 96, 8, pine, 20, 48, -395); B(162, 26, 206, pine, 20, 13, -292);
        B(156, 17, 200, M("#fbfaf6", { tex: "cloth", rx: 3, ry: 4, rough: 1 }), 20, 34.5, -292);
        B(160, 9, 132, M(winter ? "#b9483c" : "#7fb0c9", { tex: "cloth", rx: 3, ry: 3, bump: 0.3, rough: 1 }), 20, 46, -258);
        [-20, 60].forEach(function (px) { B(62, 11, 38, M("#ffffff", { tex: "cloth", rx: 2, ry: 1, rough: 1 }), px, 49, -368).rotation.x = 0.18; });
        B(46, 50, 40, pine, -98, 25, -378); B(8, 3, 8, M("#3a3d41"), -98, 51.5, -378); B(2, 20, 2, M("#3a3d41"), -98, 62, -378);
        var shade = M("#f3e9d2", { glow: "#ffd9a0", glowK: 0 }), sh = mesh(new THREE.CylinderGeometry(8, 12, 15, 20, 1, true), shade, g); sh.material.side = THREE.DoubleSide; sh.position.set(-98, 78, -378); R.glows.push([shade, winter ? 0.6 : 0.1, 1.2]);
        B(105, 225, 60, pine, 170, 112.5, -369); B(1, 215, 1, M("#5f4631"), 170, 112.5, -338.4); [150, 190].forEach(function (hx) { B(2, 16, 2, M("#2b2d30"), hx - 14 * (hx < 170 ? -1 : 1), 112, -338); });
        B(200, 0.8, 130, M(winter ? "#a8503f" : "#9fb7c4", { tex: "cloth", rx: 4, ry: 3, rough: 1 }), 0, 0.4, -170, g, false);
        clock(60, 234, -400); ceilingLight(0, -200, 260); plant(-195, -150, 0.9);
        R.lampAt = [-98, 95, -360];
        if (winter) snow(R, [-210, -110, 104, 216, -399.4, -399.2], 70, 5);
      } else {                                             // the balcony: open air, with the town far away
        // The floor: stone under a clear coat, so it is glossy and shows the sky, the railing and you.
        // In winter it is wet and darker, with the snow that is left lying on it.
        var deck = shiny(M(winter ? "#b3b1ad" : "#ffffff", { tex: "paving", rx: 5, ry: 4, rough: winter ? 0.2 : 0.26, coat: 1, bump: 0.25 }), winter ? 0.8 : 0.8, winter ? 2.6 : 2, winter ? 0.34 : 0.28), render = M("#ded7cb", { tex: "plaster", rx: 4, ry: 4 });
        R.under.push(B(520, 2, 420, deck, 0, -1, 10, g, false)); R.shine = true; B(520, 2, 420, M("#f1eee8"), 0, 266, 10, g, false);
        if (winter) snowResidue(-258, 258, -196, 218, [-62, 62, -112, 46]);
        B(2, 265, 420, render, -261, 132.5, 10, g, false); B(2, 265, 420, render, 261, 132.5, 10, g, false); B(520, 265, 2, render, 0, 132.5, 221, g, false);
        var rail = M("#30373e", { rough: 0.4, metal: 0.5 });
        B(520, 5, 7, rail, 0, 103, -198); B(520, 4, 5, rail, 0, 8, -198); for (var rx = -258; rx <= 258; rx += 86) B(4, 100, 4, rail, rx, 52, -198);
        B(516, 88, 0.8, M("#cfe6f2", { glass: 0.86, env: 0.9 }), 0, 55, -198, g, false).renderOrder = 2;      // the rail is a sheet of real glass
        if (winter) B(520, 2.6, 8, M("#ffffff", { coat: 0 }), 0, 106.5, -198, g, false);
        var skyDay = lit(winter ? "skyWinter" : "skyDay"), skyNight = lit("skyNight"); skyDay.side = skyNight.side = THREE.BackSide; skyDay.fog = skyNight.fog = false;
        var dome = mesh(SPH, skyDay, g, false); dome.scale.set(9000, 9000, 9000); dome.receiveShadow = false; R.swaps.push([dome, skyDay, skyNight]);
        // The land far below is glossy too: wet grass after rain in summer, hard frozen snow in winter. It mirrors the sky and the towers.
        B(20000, 2, 20000, M(winter ? "#e9eef2" : "#7fb07a", { rough: winter ? 0.3 : 0.38, coat: 1, env: winter ? 0.6 : 0.5 }), 0, -900, -3000, g, false);
        // The towers across the city are glass: a clear-coated skin of tinted panes in pale frames that
        // mirrors the sky, and through the panes you see the floors inside. After dark the rooms light up.
        var r = rnd(77), skins = {}, trimM = M("#e3e8ec", { rough: 0.25, metal: 0.7, coat: 1 }), plantM = M("#9aa3ab", { rough: 0.5, metal: 0.4 });
        shineMats.push(trimM);
        function towerSkin(ry) {
          if (skins[ry]) return skins[ry];
          function glass(key, k) {
            var m = new THREE.MeshPhysicalMaterial({ color: C("#ffffff"), map: T(key, 2, ry), roughness: 0.06, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04, transmission: 0.86, transmissionMap: T("glassGaps", 2, ry), transparent: true, envMapIntensity: k });
            shineMats.push(m); return m;
          }
          var coreDay = M("#ffffff", { tex: "floorsDay", rx: 2, ry: ry, rough: 0.85 }), coreNight = M("#1c222c", { rough: 0.85, glow: "#ffffff", glowK: 0 });
          coreNight.emissiveMap = T("floorsNight", 2, ry); R.glows.push([coreNight, 0, 1.05]);
          return (skins[ry] = { day: glass("glassDay", 2.1), night: glass("glassNight", 0.8), coreDay: coreDay, coreNight: coreNight });
        }
        for (var t = 0; t < 22; t++) {
          var th = 500 + r() * 1100, tw = 240 + r() * 220, tx = -3300 + t * 310 + r() * 80, tz = -1500 - r() * 1600, sk = towerSkin(Math.max(2, Math.round(th / 260)));
          var core = B(tw - 26, th - 6, tw - 26, sk.coreDay, tx, -900 + th / 2, tz, g, false); core.receiveShadow = false; R.swaps.push([core, sk.coreDay, sk.coreNight]);
          var b = B(tw, th, tw, sk.day, tx, -900 + th / 2, tz, g, false); b.receiveShadow = false; R.swaps.push([b, sk.day, sk.night]);
          B(tw + 8, 9, tw + 8, trimM, tx, -900 + th + 4.5, tz, g, false).receiveShadow = false;                      // a bright metal edge round the roof
          B(tw * 0.42, 26, tw * 0.36, plantM, tx + tw * 0.12, -900 + th + 22, tz - tw * 0.1, g, false).receiveShadow = false;      // the plant room on top
        }
        if (!winter) { var sunBall = mesh(SPH, new THREE.MeshBasicMaterial({ color: 0xfff3c0 }), g, false); sunBall.scale.set(260, 260, 260); sunBall.position.set(2600, 2300, -7000); R.swaps.push([sunBall, sunBall.material, new THREE.MeshBasicMaterial({ color: 0xe9ecf5 })]); }
        sofa(-150, -120, 0.9, 0.85);
        B(60, 3, 60, M("#8a6a4a", { tex: "wood" }), 150, 45, -130); B(6, 44, 6, M("#30373e"), 150, 22, -130); B(9, 9, 9, M("#f4f4f0", { rough: 0.4 }), 140, 51, -126);
        if (winter) B(58, 2, 58, M("#ffffff", { coat: 0 }), 150, 47.4, -130, g, false);
        plant(226, -160, 1.2); plant(-232, 40, 1);
        ceilingLight(0, 0, 265); R.day = [0.95, 0.6]; R.night = [0.44, 0.14, 0.85]; R.sunAt = [200, 340, -160];
        if (winter) snow(R, [-300, 300, 0, 300, -470, -206], 520, 7);
      }
      // A window in the wall behind you. You never see it directly: it is what the shiny bricks reflect.
      if (kind !== "balcony") win(0, 150, 219.2, 200, 140, Math.PI, winter ? "winSnowDay" : "winDay", winter ? "winSnowNight" : "winNight");
      else win(0, 120, 219.2, 190, 215, Math.PI, "winDay", "winNight");
      return R;
    }
    // Falling snow: many small soft dots inside a box [x0, x1, y0, y1, z0, z1].
    function snow(R, box, n, size) {
      var pos = new Float32Array(n * 3), r = rnd(5);
      for (var i = 0; i < n; i++) { pos[i * 3] = box[0] + r() * (box[1] - box[0]); pos[i * 3 + 1] = box[2] + r() * (box[3] - box[2]); pos[i * 3 + 2] = box[4] + r() * (box[5] - box[4]); }
      var geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      var pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: size, map: T("flake"), transparent: true, depthWrite: false, color: 0xffffff }));
      pts.frustumCulled = false; R.group.add(pts); R.snow = { pts: pts, box: box, n: n };
    }

    // ================= Your body =================
    var skin = M("#ffffff", { tex: "skin", rx: 3, ry: 4, bump: 0.05, rough: 0.72 }), skinHand = M("#ffffff", { tex: "skin", rx: 2, ry: 2, bump: 0.05, rough: 0.72 }), skinFine = M("#ffffff", { tex: "skin", rx: 1, ry: 1, bump: 0.06, rough: 0.72 }), skinBack = M("#ffffff", { tex: "skin", rx: 0.1, ry: 0.1, bump: 0.1, rough: 0.72 });
    var nail = M("#e9c4a8", { rough: 0.35 }), shirt = M("#5d7f96", { tex: "knit", rx: 6, ry: 6, rough: 1 }), jeans = M("#ffffff", { tex: "denim", rx: 4, ry: 10, rough: 1 });
    var shoeTop = M("#4d5a6a", { tex: "knit", rx: 3, ry: 3, rough: 0.9 }), sole = M("#f4f4f1", { rough: 0.7 }), lace = M("#e9e9e6");
    var me = new THREE.Group(); scene.add(me);
    // Your head (it is behind your eyes, so you only ever see its shadow): hair, ears, and your neck.
    var hair = M("#2a1c14", { tex: "knit", rx: 5, ry: 5, rough: 1 });
    var head = mesh(SPH, skinFine, me); head.scale.set(8.8, 10.8, 9.8); head.position.set(0, 163, 9);
    var hairCap = mesh(SPH, hair, me); hairCap.scale.set(9.3, 10.6, 10.2); hairCap.position.set(0, 165.4, 10.8);
    [-1, 1].forEach(function (es) { var ear = mesh(SPH, skinFine, me); ear.scale.set(1.3, 2.8, 1.9); ear.position.set(es * 8.9, 161.5, 9.5); });
    var neck = mesh(CYL, skinFine, me); neck.scale.set(4.6, 12, 4.6); neck.position.set(0, 148, 10);
    var torso = mesh(BOX, shirt, me); torso.scale.set(37, 48, 19); torso.position.set(0, 118, 10);
    var belt = mesh(BOX, jeans, me); belt.scale.set(36, 11, 19.6); belt.position.set(0, 90, 10);
    // One hand, with fingers that bend (see hand-3d.js). Its wrist is at the middle; the fingers point up and the back of the hand faces you.
    function buildHand(s) { var hd = window.Hand3D.build(THREE, s, { back: skinBack, palm: skinHand, fine: skinFine, nail: nail }); me.add(hd.group); return hd; }
    function buildArm(s) {
      var a = { s: s };
      a.upper = mesh(new THREE.CylinderGeometry(3.9, 4.7, 1, 16), skin, me); a.sleeve = mesh(new THREE.CylinderGeometry(4.7, 5.4, 1, 16), shirt, me);
      a.cap = mesh(SPH, shirt, me); a.cap.scale.set(5.6, 5.6, 5.6);
      a.elbow = mesh(SPH, skin, me); a.elbow.scale.set(3.95, 3.95, 3.95);
      a.fore = mesh(new THREE.CylinderGeometry(2.75, 3.85, 1, 16), skin, me);
      a.fingers = buildHand(s); a.hand = a.fingers.group; a.wrist = new THREE.Vector3(s * 17, 120, -30); a.k = 0; a.q = null;      // q: which way the hand is turned now
      return a;
    }
    var arms = { right: buildArm(1), left: buildArm(-1) };
    function buildLeg(s) {
      var l = { s: s, leg: mesh(new THREE.CylinderGeometry(8.4, 5.8, 1, 16), jeans, me), shoe: new THREE.Group() }; me.add(l.shoe);
      var up = mesh(BOX, shoeTop, l.shoe); up.scale.set(9.6, 6.4, 17); up.position.set(0, 5.2, -2);
      var toe = mesh(SPH, shoeTop, l.shoe); toe.scale.set(4.8, 3.5, 6.2); toe.position.set(0, 4.1, -11.5);
      var so = mesh(BOX, sole, l.shoe); so.scale.set(10.4, 2, 27); so.position.set(0, 1, -5);
      var tc = mesh(SPH, sole, l.shoe); tc.scale.set(5.1, 1.4, 4); tc.position.set(0, 1.5, -17);
      for (var i = 0; i < 3; i++) { var lc = mesh(BOX, lace, l.shoe, false); lc.scale.set(5.6, 0.5, 1); lc.position.set(0, 8.5, -3 - i * 2.6); }
      return l;
    }
    var legs = [buildLeg(-1), buildLeg(1)];
    // Bend an arm from the shoulder to where the wrist should be (the elbow drops out to the side).
    var v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), vS = new THREE.Vector3(), vE = new THREE.Vector3(), vM = new THREE.Vector3();
    function poseArm(a, shoulder, wrist, pole, quat) {
      var L1 = 33, L2 = 29, max = (L1 + L2) * 0.985;
      vS.copy(shoulder); var d = vS.distanceTo(wrist);
      if (d > max) { v1.subVectors(wrist, vS).multiplyScalar(Math.min(d - max, 14) / d); vS.add(v1); d = vS.distanceTo(wrist); }      // lean your shoulder into a long reach
      var k = d > max ? d / max : 1, l1 = L1 * k, l2 = L2 * k, dd = Math.min(d, l1 + l2 - 0.01);
      var along = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
      v1.subVectors(wrist, vS).multiplyScalar(1 / d); v2.copy(pole).addScaledVector(v1, -pole.dot(v1)).normalize();
      vE.copy(vS).addScaledVector(v1, along).addScaledVector(v2, out);
      place(a.upper, vS, vE); vM.copy(vS).lerp(vE, 0.55); place(a.sleeve, vS, vM); a.cap.position.copy(vS); a.elbow.position.copy(vE); place(a.fore, vE, wrist); a.fore.scale.z = 0.84;
      a.hand.position.copy(wrist); a.hand.quaternion.copy(quat);
    }
    var qAim = {}, qRest = {}, qHang = {}, qPoint = {}, qDown = {}, qHold = {}, holdOff = {}, E = new THREE.Euler(), qT = new THREE.Quaternion();
    // Turn a hand towards a goal, a little more each frame, and bend its fingers into a shape.
    function turnHand(arm, goal, ease, shape) { if (!arm.q) arm.q = goal.clone(); arm.q.slerp(goal, ease); arm.fingers.pose(shape, Math.min(1, ease * 1.3)); return arm.q; }
    [1, -1].forEach(function (s) {
      qPoint[s] = new THREE.Quaternion().setFromEuler(E.set(-0.55, 0, 0.06 * s));      // one finger out, pressing: tipped forward so that the fingertip leads
      qDown[s] = new THREE.Quaternion().setFromEuler(E.set(-1.35, 0, 0.1 * s));        // palm down, reaching into the box
      qHold[s] = new THREE.Quaternion().setFromEuler(E.set(-0.75, 0, 0.12 * s));       // holding something up in curled fingers
      holdOff[s] = new THREE.Vector3(-0.3 * s, 12.4, -3.7).applyQuaternion(qHold[s]);  // from the wrist to the thing it holds
      qAim[s] = new THREE.Quaternion().setFromEuler(E.set(-0.1, 0, 0.18 * s));
      qRest[s] = new THREE.Quaternion().setFromEuler(E.set(-1.05, 0, 0.12 * s));
      qHang[s] = new THREE.Quaternion().setFromEuler(E.set(0, s * Math.PI / 2, 0)).multiply(new THREE.Quaternion().setFromEuler(E.set(0, 0, Math.PI)));
    });

    // ================= The wall of tiles =================
    var wall = new THREE.Group(); scene.add(wall);
    var tiles = [], tileMats = {}, was = null, token = null, loose = [];
    // One brick: a thick block with rounded corners and bevelled edges, one unit across.
    var sq = new THREE.Shape(), q0 = 0.43, qr = 0.1;
    sq.moveTo(-q0 + qr, -q0); sq.lineTo(q0 - qr, -q0); sq.quadraticCurveTo(q0, -q0, q0, -q0 + qr); sq.lineTo(q0, q0 - qr); sq.quadraticCurveTo(q0, q0, q0 - qr, q0);
    sq.lineTo(-q0 + qr, q0); sq.quadraticCurveTo(-q0, q0, -q0, q0 - qr); sq.lineTo(-q0, -q0 + qr); sq.quadraticCurveTo(-q0, -q0, -q0 + qr, -q0);
    var BRICK = new THREE.ExtrudeGeometry(sq, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.07, bevelSegments: 5, curveSegments: 8 }); BRICK.translate(0, 0, -0.25);
    // What the bricks reflect: a small all-round picture of the room, taken from where the wall is.
    var cubeRT = new THREE.WebGLCubeRenderTarget(128, { format: THREE.RGBFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    var cubeCam = new THREE.CubeCamera(5, 12000, cubeRT), pmrem = new THREE.PMREMGenerator(gl), envRT = null, envTex = null, needEnv = true;
    function bakeEnv() {
      wall.visible = false; me.visible = false; run.visible = false; mirrorU.uOn.value = 0;
      cubeCam.position.set(0, WALL_Y, WALL_Z + 4); cubeCam.update(gl, scene);
      var fresh = pmrem.fromCubemap(cubeRT.texture); if (envRT) envRT.dispose(); envRT = fresh; envTex = fresh.texture;
      wall.visible = true; me.visible = true; needEnv = false;
      for (var id in tileMats) { tileMats[id].envMap = envTex; tileMats[id].needsUpdate = true; }
      for (var rid in runMats) { runMats[rid].envMap = envTex; runMats[rid].needsUpdate = true; }
      shineMats.forEach(function (m) { m.envMap = envTex; if (m.userData.envK !== undefined) m.envMapIntensity = m.userData.envK; m.needsUpdate = true; });
    }
    // A brick's own colouring is never one flat colour: it shades from light to deep across the face,
    // with soft clouds in it like glazed tile, and a pale streak of sheen.
    function brickTex(css) {
      var cv = document.createElement("canvas"), n = 128; cv.width = cv.height = n;
      var c = cv.getContext("2d"), base = new THREE.Color(css), r = rnd(css.charCodeAt(1) * 977 + css.charCodeAt(3) * 131 + css.charCodeAt(5));
      function shade(t) { return "#" + base.clone().lerp(new THREE.Color(t > 0 ? "#ffffff" : "#000000"), Math.abs(t)).getHexString(); }
      var g = c.createLinearGradient(0, 0, n, n); g.addColorStop(0, shade(0.42)); g.addColorStop(0.45, shade(0.04)); g.addColorStop(1, shade(-0.42)); c.fillStyle = g; c.fillRect(0, 0, n, n);
      for (var i = 0; i < 16; i++) { var x = r() * n, y = r() * n, rad = 14 + r() * 34, col = new THREE.Color(shade(r() < 0.5 ? 0.3 : -0.3)), rg = c.createRadialGradient(x, y, 0, x, y, rad), rgb = Math.round(col.r * 255) + "," + Math.round(col.g * 255) + "," + Math.round(col.b * 255); rg.addColorStop(0, "rgba(" + rgb + ",0.3)"); rg.addColorStop(1, "rgba(" + rgb + ",0)"); c.fillStyle = rg; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      var sh = c.createLinearGradient(0, n * 0.2, n * 0.8, n); sh.addColorStop(0.3, "rgba(255,255,255,0)"); sh.addColorStop(0.42, "rgba(255,255,255,0.22)"); sh.addColorStop(0.5, "rgba(255,255,255,0)"); c.fillStyle = sh; c.fillRect(0, 0, n, n);
      var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.offset.set(0.5, 0.5); t.anisotropy = 4;
      return t;
    }
    var brickTexs = {};
    function tileMat(css, glow) {                         // shiny and reflective, with a little light of its own so it still shows at night
      var id = css + (glow ? "*" : "");
      if (!tileMats[id]) {
        var map = brickTexs[css] || (brickTexs[css] = brickTex(css));
        tileMats[id] = new THREE.MeshStandardMaterial({ map: map, roughness: 0.14, metalness: 0.35, envMap: envTex, envMapIntensity: 1.25, emissive: new THREE.Color(0xffffff), emissiveMap: map, emissiveIntensity: glow ? 0.75 : 0.2 });
      }
      return tileMats[id];
    }

    // ================= The marble run (Marble pipes) =================
    var run = new THREE.Group(); scene.add(run); run.visible = false;
    var runMats = {}, labelTexs = {};
    // Shiny plastic in any colour. alpha under 1 makes it see-through.
    function plastic(css, alpha, glow) {
      var id = css + "|" + alpha + "|" + (glow || 0);
      if (!runMats[id]) {
        var c = C(css), m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.16, metalness: 0.05, emissive: c, emissiveIntensity: glow || 0.1, envMap: envTex, envMapIntensity: 0.75 });
        if (alpha < 1) { m.transparent = true; m.opacity = alpha; m.side = THREE.DoubleSide; if (alpha < 0.5) m.depthWrite = false; }
        runMats[id] = m;
      }
      return runMats[id];
    }
    function labelTex(text) {                             // the white sticker on the box
      if (labelTexs[text]) return labelTexs[text];
      var cv = document.createElement("canvas"); cv.width = 256; cv.height = 96;
      var c = cv.getContext("2d"); c.fillStyle = "#ffffff"; c.fillRect(0, 0, 256, 96); c.strokeStyle = "#2b2d30"; c.lineWidth = 6; c.strokeRect(3, 3, 250, 90);
      c.fillStyle = "#1b1c1e"; c.font = "700 50px Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 128, 51, 232);
      var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
      return (labelTexs[text] = t);
    }
    // The pieces, each one square across: a straight pipe (standing up), a bend (from the right
    // side round to the bottom), the collar at a pipe's end, the funnel and the cup.
    var STRAIGHT = new THREE.CylinderGeometry(0.23, 0.23, 1, 18, 1, true), BEND = new THREE.TorusGeometry(0.5, 0.23, 12, 18, Math.PI / 2), COLLAR = new THREE.TorusGeometry(0.25, 0.05, 8, 20);
    var FUNNEL = new THREE.CylinderGeometry(0.52, 0.2, 0.55, 24, 1, true), CUP = new THREE.CylinderGeometry(0.36, 0.3, 0.8, 24, 1, true);
    var R = { tok: null, lid: null, frame: null, pipes: [], marble: null, cols: 0, rows: 0, cell: 5, top: 0, bottom: 0 }, runW = 320, runH = 430;
    var hitRay = new THREE.Ray(), boxBounds = new THREE.Box3(new THREE.Vector3(-BOX_W / 2 - 3, 0, BOX_Z - BOX_D / 2 - 3), new THREE.Vector3(BOX_W / 2 + 3, BOX_H + 6, BOX_Z + BOX_D / 2 + 3));
    function buildRun(s) {
      while (run.children.length) run.remove(run.children[0]);
      R.pipes = []; R.pieces = {};
      var cell = Math.min(5.2, 36 / s.cols, 46 / s.rows), gw = s.cols * cell, gh = s.rows * cell, bottom = BOX_H + 5.5, top = bottom + gh;
      R.cols = s.cols; R.rows = s.rows; R.cell = cell; R.top = top; R.bottom = bottom;
      function P(w, h, d, mat, x, y, z, parent, shadow) { var m = mesh(BOX, mat, parent, shadow); m.scale.set(w, h, d); m.position.set(x, y, z); return m; }
      // The box: clear walls you can see the pieces through, a white rim, and a coloured lid with a handle at each end.
      var b = new THREE.Group(); b.position.set(0, 0, BOX_Z); run.add(b);
      var clear = plastic("#d9eefb", 0.24), rim = plastic("#f3f7f9", 1), lidM = plastic(s.lid, 1), lidTop = plastic("#ffffff", 0.32), t = 0.7;
      P(BOX_W, t, BOX_D, clear, 0, t / 2, 0, b, false);
      [-1, 1].forEach(function (k) {
        P(BOX_W, BOX_H, t, clear, 0, BOX_H / 2, k * BOX_D / 2, b, false); P(t, BOX_H, BOX_D, clear, k * BOX_W / 2, BOX_H / 2, 0, b, false);
        P(BOX_W + 1.8, 1.3, 1.3, rim, 0, BOX_H, k * BOX_D / 2, b); P(1.3, 1.3, BOX_D + 1.8, rim, k * BOX_W / 2, BOX_H, 0, b);
      });
      var sticker = new THREE.MeshBasicMaterial({ map: labelTex(s.label) });
      var front = mesh(new THREE.PlaneGeometry(17, 6.4), sticker, b, false); front.position.set(0, BOX_H * 0.5, BOX_D / 2 + 0.5);
      var lid = new THREE.Group(); b.add(lid); R.lid = lid;
      P(BOX_W + 3.4, 1.7, BOX_D + 3.4, lidM, 0, 0.85, 0, lid); P(BOX_W - 7, 0.7, BOX_D - 7, lidTop, 0, 2.0, 0, lid, false);
      [-1, 1].forEach(function (k) { P(3.2, 3.4, 10, lidM, k * (BOX_W / 2 + 1.8), -0.3, 0, lid); });
      var onLid = mesh(new THREE.PlaneGeometry(20, 7.5), sticker, lid, false); onLid.rotation.x = -Math.PI / 2; onLid.position.set(0, 2.45, 1);
      // The frame that stands in the box: a pale board, a post each side, a bar across the top,
      // the funnel above where the marble starts and the cup below where it must end.
      var f = new THREE.Group(); f.position.set(0, 0, RUN_Z); run.add(f); R.frame = f;
      var white = plastic("#eceae4", 1), ink = new THREE.MeshStandardMaterial({ color: C(s.ink), roughness: 0.35, side: THREE.DoubleSide });
      P(gw + 1.2, gh + 1.2, 0.6, M("#ffffff", { tex: "board", rx: s.cols, ry: s.rows, rough: 0.85 }), 0, (top + bottom) / 2, -1.8, f);
      var barY = top + cell * 0.95;
      [-1, 1].forEach(function (k) { P(1.5, barY + 0.2, 1.6, white, k * (gw / 2 + 1.4), (barY + 1.8) / 2, -1.3, f); });
      P(gw + 4.3, 1.5, 1.6, white, 0, barY + 0.2, -1.3, f); P(gw + 4.3, 1.2, 1.6, white, 0, bottom - 0.9, -1.3, f);
      var fn = mesh(FUNNEL, ink, f); fn.scale.set(cell, cell, cell); fn.position.set((s.startCol + 0.5 - s.cols / 2) * cell, top + cell * 0.3, 0);
      var cx = (s.cupCol + 0.5 - s.cols / 2) * cell, cup = mesh(CUP, ink, f); cup.scale.set(cell, cell, cell); cup.position.set(cx, bottom - cell * 0.45, 0);
      var base = mesh(CYL, ink, f); base.scale.set(cell * 0.3, cell * 0.06, cell * 0.3); base.position.set(cx, bottom - cell * 0.82, 0);
      var glassId = "marble|" + s.ball;
      if (!runMats[glassId]) runMats[glassId] = new THREE.MeshStandardMaterial({ color: C(s.ball), roughness: 0.06, metalness: 0.35, emissive: C(s.ball), emissiveIntensity: 0.18, envMap: envTex, envMapIntensity: 1.3 });
      R.marble = mesh(SPH, runMats[glassId], run);
    }
    function makePipe(kind, idx) {
      var g = new THREE.Group(), turner = new THREE.Group(), parts = [], r = rnd(idx * 7919 + 13); r(); r(); r(); g.add(turner); run.add(g);
      function part(geo) { var m = mesh(geo, plastic("#888888", 0.8), turner); parts.push(m); return m; }
      if (kind === "s") { part(STRAIGHT); [0.45, -0.45].forEach(function (y) { var c = part(COLLAR); c.rotation.x = Math.PI / 2; c.position.y = y; }); }
      else { var bend = part(BEND); bend.position.set(0.5, -0.5, 0); bend.rotation.z = Math.PI / 2; var c1 = part(COLLAR); c1.rotation.y = Math.PI / 2; c1.position.x = 0.45; var c2 = part(COLLAR); c2.rotation.x = Math.PI / 2; c2.position.y = -0.45; }
      // Where it lies in the box before it is used: flat, among the others.
      return { kind: kind, g: g, turner: turner, parts: parts, pile: [(r() - 0.5) * (BOX_W - 13), 2.4 + r() * 6.5, BOX_Z + (r() - 0.5) * (BOX_D - 10)], rx: Math.PI / 2 + (r() - 0.5) * 0.7, ry: r() * 6.2, t0: 0, ang: 0, want: 0, mask: 0 };
    }
    // The turn that shows which sides a pipe is open to (a quarter turn clockwise is minus a quarter circle).
    function angleOf(mask) { return mask === 5 ? 0 : (mask === 10 ? -Math.PI / 2 : -Math.max(0, [6, 12, 9, 3].indexOf(mask)) * Math.PI / 2); }
    function syncPipes(s, first, dt) {
      var cell = R.cell, count = 0, order = 0, r, c;
      for (r = 0; r < s.rows; r++) for (c = 0; c < s.cols; c++) if (s.grid[r][c]) count++;
      var gap = gapFor(count);
      for (r = 0; r < s.rows; r++) for (c = 0; c < s.cols; c++) {
        var i = r * s.cols + c, mask = s.grid[r][c], p = R.pipes[i], kind = !mask ? "" : (mask === 5 || mask === 10 ? "s" : "b");
        if (p && p.kind !== kind) { run.remove(p.g); p = R.pipes[i] = null; }
        if (!kind) continue;
        if (!p) { p = R.pipes[i] = makePipe(kind, i); p.t0 = first ? RISE + order * gap : Math.max(0, s.built); p.mask = mask; p.ang = p.want = angleOf(mask); }
        order++;
        if (p.mask !== mask) { var period = kind === "s" ? Math.PI : Math.PI * 2, to = angleOf(mask); p.want = to + period * Math.floor((p.want - 0.01 - to) / period); p.mask = mask; }     // it was turned: go round clockwise to the new position
        p.ang += (p.want - p.ang) * (s.reduce ? 1 : Math.min(1, dt * 18));
        var e = Math.max(0, Math.min(1, (s.built - p.t0) / FLY)); e = e * e * (3 - 2 * e);
        var cx = (c + 0.5 - s.cols / 2) * cell, cy = R.top - (r + 0.5) * cell;
        p.g.position.set(p.pile[0] + (cx - p.pile[0]) * e, p.pile[1] + (cy - p.pile[1]) * e + Math.sin(Math.PI * e) * 7, p.pile[2] + (RUN_Z - p.pile[2]) * e);
        p.g.rotation.set(p.rx * (1 - e), p.ry * (1 - e), 0); p.g.scale.set(cell, cell, cell); p.turner.rotation.z = p.ang;
        // Every pipe has its own colour, and keeps it. One that is joined to the funnel glows a little.
        var mat = e >= 1 && s.joined[c + "," + r] ? plastic(s.tint ? s.tint[r][c] : s.pipe, 0.88, 0.34) : plastic(s.tint ? s.tint[r][c] : s.pipe, 0.8);
        for (var k = 0; k < p.parts.length; k++) p.parts[k].material = mat;
      }
    }

    // Levels: every pipe is a piece of its own. It lies loose in the box, is in your hand, or is on
    // the board. s.pieces: [{ id, kind "s" or "b", where "pile" / "hand" / "board", c, r, mask, fixed, colour, slot }].
    // The fixed ones are part of the run from the start: they fly out of the box when the lid comes off.
    function holdSpot(side, out) { return out.set(side * 10.5, BOX_H + 15.5, BOX_Z + BOX_D / 2 - 2); }      // where a pipe in your hand is held: over the front corner of the box
    function syncPieces(s, dt) {
      var cell = R.cell, list = s.pieces, fixed = 0, order = 0, side = s.hand === "left" ? -1 : 1, k;
      function to(v, goal, rate) { return s.reduce ? goal : (goal > v ? Math.min(goal, v + dt * rate) : Math.max(goal, v - dt * rate)); }
      function smooth(v) { return v * v * (3 - 2 * v); }
      for (k = 0; k < list.length; k++) if (list[k].fixed) fixed++;
      var gap = gapFor(fixed), across = list.length - fixed <= 10 ? 5 : 7, pitch = across === 5 ? 8.2 : 5.8, grow = across === 5 ? 1.5 : 1.15;      // a few pipes lie well apart and are shown larger; many lie closer
      holdSpot(side, v2);
      for (k = 0; k < list.length; k++) {
        var q = list[k], p = R.pieces[q.id];
        if (!p) {
          p = R.pieces[q.id] = makePipe(q.kind, q.id);
          // Its own place in the heap: five or seven across, two deep, and as many layers as it takes.
          var r = rnd(q.id * 7919 + 31), col = q.slot % across, row = Math.floor(q.slot / across) % 2, layer = Math.floor(q.slot / (across * 2));
          p.pile = [(col - (across - 1) / 2) * pitch + (r() - 0.5) * 1.8, 2.6 * grow + layer * 3.1 * grow + r() * 0.9, BOX_Z + 3.6 + row * (across === 5 ? 7.4 : 6.4) + (r() - 0.5) * 1.6];
          p.rx = -0.95 + (r() - 0.5) * 0.5; p.ry = (r() - 0.5) * 1.1; p.rz = r() * 6.28;      // lying back, so that you can see from above which kind it is, and turned any way round
          p.e = 0; p.h = 0; p.bx = 0; p.by = R.top; p.mask = q.mask; p.ang = p.want = angleOf(q.mask); p.id = q.id;
        }
        if (q.fixed) { p.e = Math.max(0, Math.min(1, (s.built - (RISE + order * gap)) / FLY)); order++; }
        else p.e = to(p.e, q.where === "board" ? 1 : 0, 1 / FLY);
        var dipping = q.where === "hand" && s.aim && s.aim.kind === "pile";      // your hand is still on its way down to it
        p.h = to(p.h, q.where === "hand" ? (dipping ? p.h : 1) : (q.where === "board" && p.e < 1 ? p.h : 0), 1 / 0.24);
        p.where = q.fixed ? "fixed" : q.where;
        if (q.where === "board") { p.bx = (q.c + 0.5 - s.cols / 2) * cell; p.by = R.top - (q.r + 0.5) * cell; }
        if (p.mask !== q.mask) { var period = q.kind === "s" ? Math.PI : Math.PI * 2, goal = angleOf(q.mask); p.want = goal + period * Math.floor((p.want - 0.01 - goal) / period); p.mask = q.mask; }
        p.ang += (p.want - p.ang) * (s.reduce ? 1 : Math.min(1, dt * 18));
        var e = smooth(p.e), h = smooth(p.h);
        var ax = p.pile[0] + (v2.x - p.pile[0]) * h, ay = p.pile[1] + (v2.y - p.pile[1]) * h + Math.sin(Math.PI * h) * 2.5, az = p.pile[2] + (v2.z - p.pile[2]) * h;
        p.g.position.set(ax + (p.bx - ax) * e, ay + (p.by - ay) * e + Math.sin(Math.PI * e) * 7 * (1 - h * 0.6), az + (RUN_Z - az) * e);
        var flat = (1 - e) * (1 - h), loose = grow + (1.4 - grow) * h, big = cell * (loose + (1 - loose) * e);
        p.g.rotation.set(p.rx * flat, p.ry * flat, p.rz * flat); p.g.scale.set(big, big, big); p.turner.rotation.z = p.ang;
        // A fixed pipe is grey. A loose one has its own colour and keeps it on the board. One that is joined to the funnel glows a little.
        var mat = q.where === "board" && p.e >= 1 && s.joined[q.c + "," + q.r] ? plastic(q.colour, 0.88, 0.34) : plastic(q.colour, 0.8);
        for (var m = 0; m < p.parts.length; m++) p.parts[m].material = mat;
      }
    }

    // ---- What both games share: the room and its light, how the picture is framed, and showing it.
    var camMode = "";
    function scenery(s, now, dt) {
      var key = s.bg + "|" + (s.bg === "plain" ? s.paper : "");
      if (key !== roomKey) { if (room) scene.remove(room.group); room = buildRoom(s.bg, s.paper); scene.add(room.group); roomKey = key; wasDark = null; }
      // Light or dark: the lights, the windows, the lamps and the sky all change in the same picture.
      if (wasDark !== s.dark) {
        wasDark = s.dark; needEnv = true;
        var L = s.dark ? room.night : room.day;
        hemi.intensity = L[0]; sun.intensity = L[1]; lamp.intensity = s.dark ? L[2] : 0;
        hemi.color.set(s.dark ? 0x8f9cc4 : 0xffffff); sun.color.set(s.dark ? 0xaebbe6 : 0xfff6e6);
        lamp.position.set(room.lampAt[0], room.lampAt[1], room.lampAt[2]); lamp.color.set(room.lampCol || 0xffd9a0);
        room.swaps.forEach(function (w) { w[0].material = s.dark ? w[2] : w[1]; });
        room.glows.forEach(function (w) { w[0].emissiveIntensity = s.dark ? w[2] : w[1]; });
        room.dayOnly.forEach(function (m) { m.visible = !s.dark; });
        scene.background = C(s.dark ? "#0a0e1c" : "#dfe6ee");
      }
      // The clock in the wall shows the real time.
      if (room.hands) { var d = new Date(), sec = d.getSeconds() + (s.reduce ? 0 : d.getMilliseconds() / 1000), min = d.getMinutes() + sec / 60, hr = (d.getHours() % 12) + min / 60; room.hands.s.rotation.z = -sec / 60 * Math.PI * 2; room.hands.m.rotation.z = -min / 60 * Math.PI * 2; room.hands.h.rotation.z = -hr / 12 * Math.PI * 2; }
      if (room.snow && !s.reduce) {
        var P = room.snow.pts.geometry.attributes.position, b = room.snow.box, arr = P.array;
        for (var i = 0; i < room.snow.n; i++) { arr[i * 3 + 1] -= (26 + (i % 7) * 5) * dt; arr[i * 3] += Math.sin(now / 900 + i) * 5 * dt; if (arr[i * 3 + 1] < b[2]) arr[i * 3 + 1] = b[3]; }
        P.needsUpdate = true;
      }
      sun.position.set(room.sunAt[0], room.sunAt[1], room.sunAt[2]); sun.target.position.set(0, 0, -150); sun.target.updateMatrixWorld();
    }
    // In an expanded window the page can make the picture wider than the game: the game stays in
    // the middle and "wide" is how many game units of extra room there are on each side. The
    // camera then simply sees more of the room to the left and right; the middle does not move.
    var wide = 0;
    function sideOf(ctx) { var t = ctx.getTransform ? ctx.getTransform() : null; return t && t.a ? Math.max(0, Math.round(t.e / t.a * 100) / 100) : 0; }
    function lens(mode, w, h) {                          // each game has its own shape of picture
      var key = mode + "|" + wide;
      if (camMode === key) return;
      camMode = key; camera.aspect = (w + 2 * wide) / h;
      if (mode === "wall") camera.setViewOffset(w + 2 * wide, h, 23, -18, w + 2 * wide, h); else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    }
    // The picture is made as sharp as the screen needs, up to a limit that keeps it smooth.
    function show(ctx, w, h, dark) {
      var a = ctx.getTransform ? ctx.getTransform().a : 1, fw = w + 2 * wide, want = Math.max(1, Math.min(3.5, a, Math.sqrt(2600000 / (fw * h)))), key = fw + "x" + h + "@" + want.toFixed(3);
      if (key !== size) {
        size = key; gl.setPixelRatio(1);
        var bw = Math.round(fw * want), bh = Math.round(h * want); gl.setSize(bw, bh, false);
        mirrorRT.setSize(Math.max(64, Math.round(bw * 0.5)), Math.max(64, Math.round(bh * 0.5))); mirrorU.uRes.value.set(bw, bh);      // the reflection is soft, so half the sharpness is plenty
      }
      reflect();
      gl.render(scene, camera);
      ctx.drawImage(gl.domElement, -wide, 0, fw, h);
      // Colour grading, first step: the picture is laid softly over itself. That deepens the darks,
      // lifts the lights and makes every colour a little richer, like a print with more contrast.
      ctx.save(); ctx.globalCompositeOperation = "soft-light"; ctx.globalAlpha = dark ? 0.22 : 0.34; ctx.drawImage(gl.domElement, -wide, 0, fw, h); ctx.restore();
      grade(ctx, w, h, dark);
    }
    // The last touch, over the whole picture: by day a little warmth from above and cool depth
    // below, by night a cool blue cast, and the corners eased darker so the eye rests in the middle.
    var gradeKey = "", gradeTone = null, gradeEdge = null;
    function grade(ctx, w, h, dark) {
      var key = w + "x" + h + "+" + wide + (dark ? "n" : "d"), fw = w + 2 * wide;
      if (key !== gradeKey) {
        gradeKey = key;
        gradeTone = ctx.createLinearGradient(0, 0, 0, h);
        if (dark) { gradeTone.addColorStop(0, "rgba(126,146,226,0.16)"); gradeTone.addColorStop(1, "rgba(18,22,58,0.22)"); }
        else { gradeTone.addColorStop(0, "rgba(255,230,186,0.2)"); gradeTone.addColorStop(0.55, "rgba(255,240,220,0.05)"); gradeTone.addColorStop(1, "rgba(50,62,104,0.18)"); }
        gradeEdge = ctx.createRadialGradient(w / 2, h * 0.48, Math.min(fw, h) * 0.34, w / 2, h * 0.5, Math.max(fw, h) * 0.8);
        gradeEdge.addColorStop(0, "rgba(66,58,82,0)"); gradeEdge.addColorStop(1, "rgba(66,58,82,0.34)");
      }
      ctx.save();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "soft-light"; ctx.fillStyle = gradeTone; ctx.fillRect(-wide, 0, fw, h);
      ctx.globalCompositeOperation = "multiply"; ctx.fillStyle = gradeEdge; ctx.fillRect(-wide, 0, fw, h);
      ctx.restore();
    }

    var last = 0, aimKey = "", aimAt = null, aimT = 0, size = 0, wasDark = null, ray = new THREE.Vector3(), target = new THREE.Vector3(), shoulder = new THREE.Vector3(), pole = new THREE.Vector3();
    return {
      // Throws this view's graphics away (see only-3d.js): the next one is built afresh.
      kill: function () { try { gl.dispose(); if (gl.forceContextLoss) gl.forceContextLoss(); } catch (e) {} },
      // Draw one picture. s says what to show; see pressure-wall.js for where each value comes from.
      reach: null,
      draw: function (ctx, s) {
        try {
          if (gl.getContext().isContextLost()) return false;
          var now = performance.now(), dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
          wide = sideOf(ctx); scenery(s, now, dt); lens("wall", W, H); wall.visible = true; run.visible = false;
          // Where you stand, and where you look.
          var camX = s.spot * STEP, amp = s.walk || 0, ph = s.phase || 0, bob = s.reduce ? 0 : Math.abs(Math.sin(ph)) * 1.1 * amp;
          // You see through your own eyes, looking straight ahead at the wall.
          var side = s.hand === "left" ? -1 : 1;
          camera.position.set(camX, EYE + bob, 0); camera.rotation.set(0, 0, 0); camera.updateMatrixWorld();
          me.position.set(camX, bob, 0);
          legs.forEach(function (l) {
            var sw = Math.sin(ph) * l.s * 5 * amp, lift = Math.max(0, Math.cos(ph) * l.s) * 4 * amp;      // side steps: one foot out, the other follows
            v1.set(l.s * 10.5 + sw, 6 + lift, 7); v2.set(l.s * 9.6, 94, 11); place(l.leg, v1, v2);
            l.shoe.position.set(l.s * 10.5 + sw, lift, 7); l.shoe.rotation.x = 0;
          });
          // Your pushing hand goes to the place on the wall that you tapped.
          var arm = side < 0 ? arms.left : arms.right, other = side < 0 ? arms.right : arms.left;
          if (s.aim) {
            var k2 = s.aim.x + "," + s.aim.y;
            if (k2 !== aimKey) {
              aimKey = k2; aimT = now;
              ray.set((s.aim.x + wide) / (W + 2 * wide) * 2 - 1, 1 - s.aim.y / H * 2, 0.5).unproject(camera).sub(camera.position);
              var t = (WALL_Z - camera.position.z) / (ray.z || -0.001), hw = s.cols * PITCH / 2 + 2, hh = s.rows * PITCH / 2 + 2;
              aimAt = { x: Math.max(-hw, Math.min(hw, camera.position.x + ray.x * t)), y: Math.max(WALL_Y - hh, Math.min(WALL_Y + hh, camera.position.y + ray.y * t)) };
            }
          } else { aimKey = ""; aimAt = null; }
          var push = s.push || 0;
          // Pressing, the flat hand becomes one pointing finger, and its tip is what touches the wall. Let go and it opens flat again.
          var pressing = !!aimAt && (s.pressing === undefined ? push > 0.05 : !!s.pressing);
          // A moment after you let go, with nothing new to press, the hand goes back down to rest.
          if (pressing) aimT = now;
          var reachTo = aimAt && (pressing || now - aimT < 1200) ? aimAt : null;
          if (pressing) target.set(aimAt.x - camX + side * 3.25, aimAt.y - 13.3, WALL_Z + DEPTH / 2 + 9.3 + (1 - push) * 4.5);      // the fingertip is on the spot you press
          else if (reachTo) target.set(aimAt.x - camX - side * 0.6, aimAt.y - 8.6, WALL_Z + DEPTH / 2 + 8.5);                         // flat, a little back from the wall
          else target.set(side * 23, 86, 6 - Math.sin(ph) * side * 4 * amp);      // nothing to press: it hangs by your side, just as your other arm does
          var ease = s.reduce ? 1 : Math.min(1, dt * 12);
          arm.wrist.lerp(target, ease); arm.k += ((reachTo ? 1 : 0) - arm.k) * ease;
          shoulder.set(side * 19, 141, 5 + (1 - arm.k)); pole.set(side * (0.3 + 0.45 * arm.k), -arm.k, 1 - 0.75 * arm.k);      // (the elbow turns from hanging to reaching as the hand comes up)
          poseArm(arm, shoulder, arm.wrist, pole, turnHand(arm, pressing ? qPoint[side] : reachTo ? qAim[side] : qHang[side], ease, pressing ? "point" : "flat"));
          // Your other arm hangs by your side.
          target.set(-side * 23, 86, 6 + Math.sin(ph) * side * 4 * amp); other.wrist.lerp(target, ease); other.k += (0 - other.k) * ease;
          shoulder.set(-side * 19, 141, 6); pole.set(-side * 0.3, 0, 1);
          poseArm(other, shoulder, other.wrist, pole, turnHand(other, qHang[-side], 1, "flat"));
          // The tiles.
          var n = s.cols * s.rows;
          if (tiles.length !== n) { tiles.forEach(function (m) { wall.remove(m); }); tiles = []; for (var q = 0; q < n; q++) { var tm = mesh(BRICK, tileMat("#888888"), wall); tm.receiveShadow = false; tiles.push(tm); } was = null; }
          if (token !== s.token) { token = s.token; was = null; loose.forEach(function (o) { wall.remove(o.m); }); loose = []; }
          var first = !was; if (first) was = [];
          for (var idx = 0; idx < n; idx++) {
            var info = s.tiles[idx], m = tiles[idx], c = idx % s.cols, r = Math.floor(idx / s.cols);
            var x = (c - (s.cols - 1) / 2) * PITCH, y = WALL_Y + ((s.rows - 1) / 2 - r) * PITCH, on = !!(info && info.on);
            if (!first && was[idx] && !on && loose.length < 40) {          // this tile has just broken off: it is knocked towards you and falls
              var lm = mesh(BRICK, m.material, wall); lm.scale.set(TILE, TILE, DEPTH); lm.position.set(x, y, WALL_Z);
              loose.push({ m: lm, v: [(Math.random() - 0.5) * 50, 10 + Math.random() * 30, -20 - Math.random() * 40], spin: [(Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9], life: 1.5 });
            }
            was[idx] = on; m.visible = on;
            if (!on) continue;
            var k = info.k; m.material = tileMat(info.css, info.glow); m.scale.set(TILE * k, TILE * k, DEPTH * k);
            m.position.set(x + (s.shakeX || 0), y + (s.shakeY || 0), WALL_Z + (info.glow ? 0.4 : 0));
          }
          for (var li = loose.length - 1; li >= 0; li--) {
            var o = loose[li]; o.life -= dt; o.v[1] -= 520 * dt;
            o.m.position.x += o.v[0] * dt; o.m.position.y += o.v[1] * dt; o.m.position.z += o.v[2] * dt; o.m.rotation.x += o.spin[0] * dt; o.m.rotation.z += o.spin[1] * dt;
            if (o.m.position.y < TILE / 2 && o.v[1] < 0) { o.m.position.y = TILE / 2; o.v[1] *= -0.35; o.v[0] *= 0.6; o.v[2] *= 0.6; o.spin[0] *= 0.5; o.spin[1] *= 0.5; }
            var f = Math.min(1, o.life / 0.3); o.m.scale.set(TILE * f, TILE * f, DEPTH * f);
            if (o.life <= 0) { wall.remove(o.m); loose.splice(li, 1); }
          }
          if (needEnv) bakeEnv();
          show(ctx, W, H, s.dark);
          return true;
        } catch (e) { if (window.console) console.warn("Pressure wall 3D view failed:", e); return false; }
      },
      // Draw one picture of the marble run. s says what to show; see marble-pipes.js.
      //   s.sit: 0 standing to 1 sitting on the floor. s.open: 0 lid shut to 1 lid off.
      //   s.built: seconds since the run began to build itself (0 while the lid is shut).
      //   s.grid[row][column]: the pipe in each square. s.joined: the squares joined to the funnel.
      //   s.marble: where the marble is, in squares from the top left of the board.
      //   s.aim: what your hand reaches for: { kind: "cell", c, r } or { kind: "box" }.
      drawRun: function (ctx, s) {
        try {
          if (gl.getContext().isContextLost()) return false;
          var now = performance.now(), dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
          wide = sideOf(ctx); scenery(s, now, dt); lens("run", s.W, s.H); wall.visible = false; run.visible = true; runW = s.W; runH = s.H;
          var first = R.tok !== s.token || R.cols !== s.cols || R.rows !== s.rows;
          if (first) { buildRun(s); R.tok = s.token; }
          if (s.pieces) syncPieces(s, dt); else syncPipes(s, first, dt);
          var cell = R.cell, sit = s.sit, side = s.hand === "left" ? -1 : 1, ease = s.reduce ? 1 : Math.min(1, dt * 12);
          // The lid lifts, slides away behind the box and is laid on the floor there.
          var up = Math.min(1, s.open / 0.35), back = Math.max(0, (s.open - 0.35) / 0.65); up = up * up * (3 - 2 * up); back = back * back * (3 - 2 * back);
          R.lid.position.set(0, (BOX_H + 0.7 + 9 * up) * (1 - back * back) + 0.3 * back, -(BOX_D + 13) * back); R.lid.rotation.x = -0.28 * up * (1 - back);
          // The frame stands up out of the box, and the marble waits in the funnel.
          var rise = Math.max(0, Math.min(1, s.built / RISE)); rise = rise * rise * (3 - 2 * rise);
          R.frame.visible = s.built > 0; R.frame.scale.y = Math.max(0.02, rise);
          var mr = 0.17 * cell;
          if (s.built < RISE || !s.marble) R.marble.position.set(19, 1.2 + mr, BOX_Z - 9);          // still lying in the box
          else R.marble.position.set((s.marble.gx - s.cols / 2) * cell, Math.max(mr + 0.9, R.top - s.marble.gy * cell), RUN_Z);
          R.marble.scale.set(mr, mr, mr);
          // You: standing over the box, or sitting on the floor with a leg either side of it, looking at the run.
          var pitch = 0.98 + (Math.atan2(EYE - SEAT - ((R.top + R.bottom) / 2 - 1.5), -RUN_Z) - 0.98) * sit, lift = SEAT * sit;
          var look = Math.max(0, Math.min(1, s.look || 0)); look = look * look * (3 - 2 * look); pitch += (0.3 - pitch) * look;      // on the home page you look up, round the room
          camera.position.set(0, EYE - lift, 0); camera.rotation.set(-pitch, 0, 0); camera.updateMatrixWorld();
          me.position.set(0, -lift, 0);
          legs.forEach(function (l) {
            v1.set(l.s * (10.5 + 28.5 * sit), 6 + 80.5 * sit, 7 - 61 * sit); v2.set(l.s * 9.6, 94, 11); place(l.leg, v1, v2);
            l.shoe.position.set(l.s * (10.5 + 28.5 * sit), 89 * sit, 7 - 67 * sit); l.shoe.rotation.x = sit * Math.PI / 2;      // sitting: heels on the floor, toes up
          });
          // Your hand shows what it is doing. It reaches into the box palm down with open fingers and
          // closes them round a pipe; it holds the pipe up in curled fingers; it opens flat as it lets the
          // pipe go on the board; and it puts one finger out to turn a pipe. Otherwise it waits, flat.
          var arm = side < 0 ? arms.left : arms.right, other = side < 0 ? arms.right : arms.left, goal = qRest[side], shape = "flat";
          if (s.aim && s.aim.kind === "cell" && s.aim.act === "turn") {
            target.set((s.aim.c + 0.5 - s.cols / 2) * cell + side * 3.25, R.top - (s.aim.r + 0.5) * cell - 13.3 + lift, RUN_Z + 10.2 + (1 - (s.push || 0)) * 3.5); goal = qPoint[side]; shape = "point";
          }
          else if (s.aim && s.aim.kind === "cell") { target.set((s.aim.c + 0.5 - s.cols / 2) * cell + side * 2.2, R.top - (s.aim.r + 0.5) * cell - 8.6 + lift, RUN_Z + 2.6 + (1 - (s.push || 0)) * 4.5); goal = qAim[side]; }
          else if (s.aim && s.aim.kind === "box") { target.set(side * 5, BOX_H + 3 + 8 * Math.min(1, s.open / 0.35) + lift, BOX_Z + BOX_D / 2 + 9); goal = qDown[side]; shape = "grab"; }
          else if (s.aim && s.aim.kind === "pile") {
            target.set(s.aim.x + side * 0.5, 7.5 + lift, s.aim.z + 13.1); goal = qDown[side];
            shape = arm.wrist.distanceTo(target) < 5 ? "grab" : "reach";      // open on the way in, closed when it gets there
          }
          else if (s.held) { holdSpot(side, target).sub(holdOff[side]); target.y += lift; goal = qHold[side]; shape = "hold"; }
          else { target.set(side * (23 + 6 * sit), 86, 6 - 12 * sit); goal = qHang[side]; }      // nothing to do: by your side, or on the floor, just as your other hand is
          arm.wrist.lerp(target, ease); arm.k += ((goal === qHang[side] ? 0 : 1) - arm.k) * ease;
          shoulder.set(side * 19, 141, 5 + (1 - arm.k)); pole.set(side * (0.3 + 0.45 * arm.k), -arm.k, 1 - 0.75 * arm.k);      // (the elbow turns from hanging to reaching as the hand comes up)
          poseArm(arm, shoulder, arm.wrist, pole, turnHand(arm, goal, ease, shape));
          target.set(-side * (23 + 6 * sit), 86, 6 - 12 * sit); other.wrist.lerp(target, ease);     // your other hand: by your side, or on the floor
          shoulder.set(-side * 19, 141, 6); pole.set(-side * 0.3, 0, 1);
          poseArm(other, shoulder, other.wrist, pole, turnHand(other, qHang[-side], 1, "flat"));
          if (needEnv) { bakeEnv(); wall.visible = false; run.visible = true; }
          show(ctx, s.W, s.H, s.dark);
          return true;
        } catch (e) { if (window.console) console.warn("Marble pipes 3D view failed:", e); return false; }
      },
      // What is under a point of the marble run's picture: a square of the board (only looked
      // for when cells is true), the box, or nothing.
      hitRun: function (pos, cells) {
        if (!R.tok) return null;
        ray.set((pos.x + wide) / (runW + 2 * wide) * 2 - 1, 1 - pos.y / runH * 2, 0.5).unproject(camera).sub(camera.position).normalize();
        if (cells) {
          var t = (RUN_Z - camera.position.z) / (ray.z || -0.001), x = camera.position.x + ray.x * t, y = camera.position.y + ray.y * t;
          var c = Math.floor(x / R.cell + R.cols / 2), r = Math.floor((R.top - y) / R.cell);
          if (t > 0 && c >= 0 && c < R.cols && r >= 0 && r < R.rows) return { kind: "cell", c: c, r: r };
        }
        hitRay.set(camera.position, ray);
        return hitRay.intersectsBox(boxBounds) ? { kind: "box" } : null;
      },
      // The loose pipe in the box that is nearest to a point of the picture: { id, x, z }, or null when the box is empty.
      runPiece: function (pos) {
        var best = null, far = 1e9;
        for (var id in R.pieces) {
          var p = R.pieces[id]; if (p.where !== "pile") continue;
          v3.copy(p.g.position).project(camera);
          var dx = (v3.x + 1) / 2 * (runW + 2 * wide) - wide - pos.x, dy = (1 - v3.y) / 2 * runH - pos.y, d = dx * dx + dy * dy;
          if (d < far) { far = d; best = { id: p.id, x: p.pile[0], z: p.pile[2] }; }
        }
        return best;
      },
      // Where a point of the room shows in the marble run's picture.
      runPoint: function (x, y, z) { v3.set(x, y, z).project(camera); return { x: (v3.x + 1) / 2 * (runW + 2 * wide) - wide, y: (1 - v3.y) / 2 * runH }; },
      runSizes: function () { return { z: RUN_Z, boxH: BOX_H, boxW: BOX_W, boxD: BOX_D, cell: R.cell, top: R.top, bottom: R.bottom, cols: R.cols, rows: R.rows }; },
      // For tests: where things are.
      peek: function () { return { room: room, camera: camera, arms: arms, legs: legs, tiles: tiles, loose: loose, scene: scene, run: run, R: R }; }
    };
  }

  window.WallPOV = {
    // The one first-person view the page keeps (it is made the first time, and reused after that,
    // so going to the next level or changing the place shows at once).
    get: function (W, H) {
      if (one) return one;
      if (!window.THREE) return null;
      try { one = make(W, H); } catch (e) { one = null; }
      return one;
    },
    // Throw the view away, so that the next get() builds a new one (see only-3d.js).
    reset: function () { if (one && one.kill) one.kill(); one = null; },
    failed: false,
    // The same paints and materials, for another game that wants rooms with the same look (Past self).
    kit: { T: T, M: M, C: C, lit: lit, sink: function (list) { sink = list || null; } },      // (sink: where another picture's mirroring materials are collected while it is built)
    // How long the marble run takes to build itself from a box of n pipes, in seconds.
    runTime: function (n) { return RISE + n * gapFor(n) + FLY; },
    STEP: STEP
  };
})();
