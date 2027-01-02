// Places to make slime in, for Slime lab: a kitchen at home, a balcony and a bedroom, the last
// two in summer and in winter.
//
// Each place is painted by code, not loaded from a photo: a table top seen from above filling
// most of the picture, and the room or the view behind it along the top. The still parts are
// painted once onto a hidden canvas at the screen's full sharpness and then reused, so only
// the moving parts (snow, twinkling lights, leaf shadows) cost anything while you play.
(function () {
  var EDGE = 116;                                         // where the back of the table meets the view behind it
  var LIST = [
    { id: "home", name: "Home" },
    { id: "balcony-summer", name: "Balcony, summer" },
    { id: "balcony-winter", name: "Balcony, winter" },
    { id: "bedroom-summer", name: "Bedroom, summer" },
    { id: "bedroom-winter", name: "Bedroom, winter" },
    { id: "plain", name: "Studio" }
  ];
  function seeded(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function grad(c, x0, y0, x1, y1, stops) { var g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function glow(c, x, y, r, colour, alpha) {              // a soft round light
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(" + colour + "," + alpha + ")"); g.addColorStop(1, "rgba(" + colour + ",0)");
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function blurred(c, px, paint) {                        // out of focus, like the far side of a photograph (where the browser can)
    c.save(); try { c.filter = "blur(" + px + "px)"; } catch (e) {} paint(); c.restore();
  }
  // A wooden top made of boards running across or down, with grain, knots and gaps.
  function wood(c, W, H, top, o) {
    var rnd = seeded(o.seed || 7), size = o.board || 46, down = !!o.down, n, i, at = down ? 0 : top;
    c.fillStyle = o.base; c.fillRect(0, top, W, H - top);
    for (n = 0; at < (down ? W : H); n++) {
      var thick = size * (0.85 + rnd() * 0.3), tone = (rnd() - 0.5) * o.vary;
      c.save(); c.beginPath(); if (down) c.rect(at, top, thick, H - top); else c.rect(0, at, W, thick); c.clip();
      c.fillStyle = tone > 0 ? "rgba(255,240,210," + tone + ")" : "rgba(40,20,5," + (-tone) + ")";
      c.fillRect(0, top, W, H - top);
      for (i = 0; i < 46; i++) {                          // grain: long wavering lines
        var g0 = rnd() * thick, wave = 1 + rnd() * 3, len = down ? H - top : W;
        c.strokeStyle = rnd() < 0.5 ? "rgba(60,32,10," + (0.03 + rnd() * 0.07) + ")" : "rgba(255,235,200," + (0.03 + rnd() * 0.05) + ")";
        c.lineWidth = 0.25 + rnd() * 0.6; c.beginPath();
        for (var s = 0; s <= len; s += 12) {
          var off = g0 + Math.sin(s / (30 + wave * 14) + i) * wave;
          if (down) { if (s) c.lineTo(at + off, top + s); else c.moveTo(at + off, top + s); }
          else { if (s) c.lineTo(s, at + off); else c.moveTo(s, at + off); }
        }
        c.stroke();
      }
      if (rnd() < 0.6) {                                   // a knot, with the grain curving round it
        var kx = down ? at + thick * (0.3 + rnd() * 0.4) : rnd() * W, ky = down ? top + rnd() * (H - top) : at + thick * (0.3 + rnd() * 0.4), kr = 2 + rnd() * 3;
        for (i = 3; i >= 0; i--) { c.strokeStyle = "rgba(50,25,8," + (0.1 + i * 0.05) + ")"; c.lineWidth = 0.6; c.beginPath(); c.ellipse(kx, ky, (kr + i * 1.6) * (down ? 1 : 1.7), (kr + i * 1.6) * (down ? 1.7 : 1), 0, 0, Math.PI * 2); c.stroke(); }
        c.fillStyle = "rgba(45,22,6,0.5)"; c.beginPath(); c.ellipse(kx, ky, kr * 0.7, kr * 0.7, 0, 0, Math.PI * 2); c.fill();
      }
      c.restore();
      at += thick;
      c.fillStyle = o.gap || "rgba(20,10,2,0.55)";          // the gap between boards, with a lit edge beside it
      if (down) { c.fillRect(at - 0.6, top, 1.2, H - top); c.fillStyle = "rgba(255,245,225,0.16)"; c.fillRect(at + 0.6, top, 0.6, H - top); }
      else { c.fillRect(0, at - 0.6, W, 1.2); c.fillStyle = "rgba(255,245,225,0.16)"; c.fillRect(0, at + 0.6, W, 0.6); }
    }
  }
  function edge(c, W, light, dark) {                      // the back edge of the table: a lit lip, and the shadow behind it
    c.fillStyle = grad(c, 0, EDGE - 10, 0, EDGE, [[0, "rgba(0,0,0,0)"], [1, dark]]); c.fillRect(0, EDGE - 10, W, 10);
    c.fillStyle = light; c.fillRect(0, EDGE, W, 1.6);
    c.fillStyle = grad(c, 0, EDGE + 1.6, 0, EDGE + 9, [[0, "rgba(0,0,0,0.22)"], [1, "rgba(0,0,0,0)"]]); c.fillRect(0, EDGE + 1.6, W, 8);
  }
  function finish(c, W, H, seed, warm) {                  // what a camera adds: darker corners and a fine grain
    var v = c.createRadialGradient(W / 2, H * 0.52, H * 0.25, W / 2, H * 0.52, H * 0.82);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, warm ? "rgba(30,12,0,0.42)" : "rgba(4,10,24,0.42)");
    c.fillStyle = v; c.fillRect(0, 0, W, H);
    var rnd = seeded(seed);
    for (var i = 0; i < 9000; i++) { c.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.04)"; c.fillRect(rnd() * W, rnd() * H, 0.5, 0.5); }
  }
  function leaf(c, x, y, len, ang, colour) {
    c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = colour;
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.5, -len * 0.28, len, 0); c.quadraticCurveTo(len * 0.5, len * 0.28, 0, 0); c.fill();
    c.strokeStyle = "rgba(255,255,255,0.18)"; c.lineWidth = 0.3; c.beginPath(); c.moveTo(0, 0); c.lineTo(len, 0); c.stroke(); c.restore();
  }
  function plant(c, x, y, size, seed, greens) {           // a pot plant: many leaves fanning out of a pot
    var rnd = seeded(seed);
    for (var i = 0; i < 26; i++) leaf(c, x + (rnd() - 0.5) * size * 0.3, y - size * 0.1, size * (0.5 + rnd() * 0.6), -Math.PI / 2 + (rnd() - 0.5) * 2.4, greens[i % greens.length]);
    c.fillStyle = grad(c, x - size * 0.3, 0, x + size * 0.3, 0, [[0, "#8a4a2c"], [0.4, "#c97a4e"], [1, "#6f381f"]]);
    c.beginPath(); c.moveTo(x - size * 0.3, y - size * 0.12); c.lineTo(x + size * 0.3, y - size * 0.12); c.lineTo(x + size * 0.22, y + size * 0.3); c.lineTo(x - size * 0.22, y + size * 0.3); c.closePath(); c.fill();
    c.fillStyle = "rgba(255,255,255,0.18)"; c.fillRect(x - size * 0.3, y - size * 0.12, size * 0.6, size * 0.05);
  }
  function windowFrame(c, x, y, w, h, frame, paintGlass) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); paintGlass(); c.restore();
    c.strokeStyle = frame; c.lineWidth = 4; c.strokeRect(x, y, w, h);
    c.lineWidth = 2; c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.moveTo(x, y + h * 0.5); c.lineTo(x + w, y + h * 0.5); c.stroke();
    c.fillStyle = "rgba(0,0,0,0.18)"; c.fillRect(x - 3, y + h + 2, w + 6, 3);       // the sill's shadow
  }

  // ---- The five places. Each paints the still picture; "live" (optional) adds what moves.
  var PAINT = {
    "home": function (c, W, H) {                          // a kitchen: tiles and a shelf behind an oak worktop
      blurred(c, 0.7, function () {
        c.fillStyle = grad(c, 0, 0, 0, EDGE, [[0, "#e9e2d2"], [1, "#d8cfbb"]]); c.fillRect(0, 0, W, EDGE);
        for (var r = 0; r < 6; r++) for (var q = -1; q < 9; q++) {            // glazed tiles, each catching the light a little differently
          var tx = q * 42 + (r % 2 ? 21 : 0), ty = 30 + r * 15, shade = ((q * 7 + r * 13) % 5) * 0.012;
          c.fillStyle = grad(c, 0, ty, 0, ty + 14, [[0, "rgba(255,255,255," + (0.5 - shade * 4) + ")"], [0.5, "rgba(240,236,226,0.2)"], [1, "rgba(160,150,130," + (0.16 + shade) + ")"]]);
          c.fillRect(tx + 0.7, ty + 0.7, 40.6, 13.6);
        }
        c.fillStyle = grad(c, 0, 0, 0, 30, [[0, "#b9916a"], [1, "#8d6a48"]]); c.fillRect(0, 22, W, 7);   // a shelf
        c.fillStyle = "rgba(0,0,0,0.25)"; c.fillRect(0, 29, W, 4);
        [[40, "#d9c7a0", 15, 22], [62, "#b9d4d2", 12, 18], [250, "#e8e0d0", 17, 20], [278, "#c98f6a", 13, 16]].forEach(function (j) {    // jars on the shelf
          c.fillStyle = grad(c, j[0], 0, j[0] + j[2], 0, [[0, "rgba(0,0,0,0.25)"], [0.3, j[1]], [0.7, j[1]], [1, "rgba(0,0,0,0.3)"]]);
          c.fillRect(j[0], 22 - j[3], j[2], j[3]); c.fillStyle = "#7a6248"; c.fillRect(j[0] - 1, 22 - j[3] - 3, j[2] + 2, 4);
          c.fillStyle = "rgba(255,255,255,0.45)"; c.fillRect(j[0] + 2.5, 22 - j[3] + 2, 1.6, j[3] - 4);
        });
        plant(c, 160, 96, 34, 11, ["#2f6b3a", "#3f8a4a", "#57a05a", "#285c32"]);
        // a kettle and a wooden board leaning on the wall
        c.fillStyle = grad(c, 196, 0, 232, 0, [[0, "#5d646d"], [0.35, "#e6ebf0"], [0.6, "#aab2bb"], [1, "#4a5058"]]);
        c.beginPath(); c.moveTo(200, EDGE); c.lineTo(204, 78); c.quadraticCurveTo(216, 68, 228, 78); c.lineTo(232, EDGE); c.closePath(); c.fill();
        c.strokeStyle = "#2b2f35"; c.lineWidth = 3; c.beginPath(); c.arc(216, 78, 13, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
        c.fillStyle = grad(c, 70, 0, 112, 0, [[0, "#a9794b"], [0.5, "#cfa070"], [1, "#96693f"]]); c.fillRect(72, 58, 40, EDGE - 58);
        c.fillStyle = "rgba(0,0,0,0.3)"; c.beginPath(); c.arc(92, 68, 3, 0, Math.PI * 2); c.fill();
      });
      wood(c, W, H, EDGE, { base: "#c9a36f", vary: 0.16, board: 40, seed: 21, gap: "rgba(70,40,14,0.35)" });
      edge(c, W, "rgba(255,240,214,0.7)", "rgba(40,24,8,0.4)");
      glow(c, W * 0.42, 200, 230, "255,236,196", 0.34);     // warm light from the lamp over the worktop
      finish(c, W, H, 5, true);
    },
    "balcony-summer": function (c, W, H) {                // sea, sky and a sunlit teak table
      blurred(c, 0.9, function () {
        c.fillStyle = grad(c, 0, 0, 0, 78, [[0, "#3f8fdc"], [0.7, "#9fd0f2"], [1, "#dff1fb"]]); c.fillRect(0, 0, W, 78);
        glow(c, 252, 22, 70, "255,250,225", 0.95);
        [[30, 30, 46], [96, 20, 34], [150, 40, 54]].forEach(function (cl) {                 // clouds
          for (var i = 0; i < 5; i++) glow(c, cl[0] + i * cl[2] * 0.22, cl[1] + Math.sin(i * 2) * 3, cl[2] * 0.3, "255,255,255", 0.7);
        });
        c.fillStyle = grad(c, 0, 62, 0, 100, [[0, "#2f7fb8"], [1, "#59b5cf"]]); c.fillRect(0, 62, W, 40);     // the sea
        var rnd = seeded(3);
        for (var i = 0; i < 90; i++) { c.fillStyle = "rgba(255,255,255," + (0.15 + rnd() * 0.45) + ")"; c.fillRect(190 + rnd() * 110, 64 + rnd() * 34, 2 + rnd() * 6, 0.5); }
        c.fillStyle = "#5c8d74"; c.beginPath(); c.moveTo(0, 66); c.quadraticCurveTo(50, 44, 110, 62); c.lineTo(110, 68); c.lineTo(0, 70); c.closePath(); c.fill();   // a headland
        c.fillStyle = "#e7d9b4"; c.fillRect(0, 98, W, 6);                                    // the beach
      });
      c.fillStyle = grad(c, 0, 50, 0, 56, [[0, "#f4f6f7"], [1, "#aab3ba"]]); c.fillRect(0, 50, W, 5);   // the rail and its glass
      c.fillStyle = "rgba(210,235,245,0.2)"; c.fillRect(0, 55, W, EDGE - 55);
      for (var p = 0; p <= 4; p++) { c.fillStyle = grad(c, p * 79, 0, p * 79 + 5, 0, [[0, "#f2f4f5"], [1, "#98a2aa"]]); c.fillRect(p * 79, 50, 4, EDGE - 50); }
      c.fillStyle = "rgba(255,255,255,0.22)"; c.beginPath(); c.moveTo(96, 55); c.lineTo(132, 55); c.lineTo(100, EDGE); c.lineTo(64, EDGE); c.closePath(); c.fill();   // light on the glass
      plant(c, 26, 100, 52, 17, ["#2c7a3d", "#49a554", "#6cc06a", "#2a6a34"]);
      plant(c, 298, 104, 40, 29, ["#3c8a52", "#7cc47a", "#2f6f3f"]);
      wood(c, W, H, EDGE, { base: "#b88755", vary: 0.2, board: 34, seed: 9, down: true, gap: "rgba(30,16,4,0.7)" });
      edge(c, W, "rgba(255,244,220,0.8)", "rgba(30,20,10,0.35)");
      c.fillStyle = grad(c, 0, EDGE, W, H, [[0, "rgba(255,246,214,0.05)"], [0.55, "rgba(255,246,214,0.3)"], [1, "rgba(255,246,214,0.08)"]]); c.fillRect(0, EDGE, W, H - EDGE);   // hard sunlight
      finish(c, W, H, 6, true);
    },
    "balcony-winter": function (c, W, H) {                // dusk, snow on the rail, lit windows across the street
      blurred(c, 0.9, function () {
        c.fillStyle = grad(c, 0, 0, 0, EDGE, [[0, "#3b4a6b"], [0.6, "#8d93ad"], [1, "#d8c9c8"]]); c.fillRect(0, 0, W, EDGE);
        var rnd = seeded(12);
        [[0, 44, 70], [66, 30, 56], [118, 52, 60], [174, 36, 64], [234, 48, 90]].forEach(function (b, n) {      // buildings, with snow on the roofs
          c.fillStyle = ["#4a5068", "#3d4359", "#565c74", "#444a61", "#4f556c"][n]; c.fillRect(b[0], b[1], b[2], EDGE - b[1]);
          c.fillStyle = "#eef2f8"; c.fillRect(b[0] - 1, b[1] - 3, b[2] + 2, 4);
          for (var wy = b[1] + 8; wy < EDGE - 8; wy += 11) for (var wx = b[0] + 6; wx < b[0] + b[2] - 6; wx += 10) {
            var lit = rnd() < 0.45; c.fillStyle = lit ? "rgba(255,206,120,0.95)" : "rgba(30,36,54,0.8)"; c.fillRect(wx, wy, 5, 6);
            if (lit) glow(c, wx + 2.5, wy + 3, 7, "255,196,110", 0.35);
          }
        });
        c.strokeStyle = "#2a2430"; c.lineCap = "round";                                          // a bare tree
        (function branch(x, y, len, ang, w) { if (len < 4) return; var x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); branch(x2, y2, len * 0.72, ang - 0.45, w * 0.7); branch(x2, y2, len * 0.68, ang + 0.4, w * 0.7); })(286, EDGE, 30, -Math.PI / 2 - 0.1, 3);
      });
      c.fillStyle = grad(c, 0, 52, 0, 58, [[0, "#3a3f4c"], [1, "#22262f"]]); c.fillRect(0, 52, W, 5);       // iron rail and bars
      for (var p = 0; p < 22; p++) { c.fillStyle = "#2a2e38"; c.fillRect(6 + p * 15, 57, 2, EDGE - 57); }
      c.fillStyle = "#f4f7fb"; c.beginPath(); c.moveTo(0, 53);                                    // snow lying along the rail
      for (var sx = 0; sx <= W; sx += 8) c.lineTo(sx, 48 - Math.abs(Math.sin(sx * 0.11)) * 2.4 - Math.sin(sx * 0.37) * 0.8);
      c.lineTo(W, 53); c.closePath(); c.fill();
      wood(c, W, H, EDGE, { base: "#5d4a3e", vary: 0.16, board: 34, seed: 31, down: true, gap: "rgba(10,8,8,0.75)" });
      edge(c, W, "rgba(225,235,250,0.6)", "rgba(10,14,26,0.45)");
      var rs = seeded(44);                                                                        // snow drifted onto the table, thickest at the edges
      [[0, EDGE + 2, 70, 26], [250, EDGE + 2, 80, 22], [-10, 330, 90, 44], [240, 338, 100, 40], [120, EDGE, 60, 10]].forEach(function (d) {
        for (var i = 0; i < 26; i++) glow(c, d[0] + rs() * d[2], d[1] + rs() * d[3], 9 + rs() * 12, "240,246,255", 0.5);
      });
      for (var f = 0; f < 500; f++) { c.fillStyle = "rgba(235,244,255," + (0.08 + rs() * 0.2) + ")"; c.fillRect(rs() * W, EDGE + rs() * (H - EDGE), 0.7, 0.7); }   // frost
      c.fillStyle = "rgba(60,90,150,0.16)"; c.fillRect(0, 0, W, H);                                 // the cold blue of the evening
      glow(c, 150, 400, 240, "255,190,120", 0.3);                                                  // warm light from the room behind you
      finish(c, W, H, 7, false);
    },
    "bedroom-summer": function (c, W, H) {                // a bright room: window, curtains, the corner of a bed, a white desk
      blurred(c, 0.8, function () {
        c.fillStyle = grad(c, 0, 0, 0, EDGE, [[0, "#cfdccb"], [1, "#b9c9b6"]]); c.fillRect(0, 0, W, EDGE);
        windowFrame(c, 104, 8, 118, 78, "#f7f7f2", function () {
          c.fillStyle = grad(c, 0, 8, 0, 86, [[0, "#7dbdf0"], [0.6, "#d4ecfa"], [1, "#9fd08f"]]); c.fillRect(104, 8, 118, 78);
          glow(c, 190, 26, 46, "255,252,230", 0.95);
          for (var t = 0; t < 22; t++) leaf(c, 100 + (t * 37) % 60, 60 + (t * 13) % 30, 14, -0.6 + (t % 5) * 0.4, ["#3f8f4a", "#5fae5c", "#2f7a3c"][t % 3]);
        });
        [[92, 1], [222, -1]].forEach(function (cu) {                                           // sheer curtains, in folds
          for (var i = 0; i < 7; i++) { c.fillStyle = i % 2 ? "rgba(255,255,255,0.78)" : "rgba(232,238,236,0.7)"; c.fillRect(cu[0] + cu[1] * i * 4 - (cu[1] > 0 ? 0 : 4), 2, 4, 96); }
        });
        c.fillStyle = "#e9e3d6"; c.fillRect(28, 20, 44, 56); c.fillStyle = "#f6c7a8"; c.fillRect(32, 24, 36, 48);     // a framed print
        c.fillStyle = "#e07a5f"; c.beginPath(); c.arc(50, 44, 10, 0, Math.PI * 2); c.fill(); c.fillStyle = "#3d5a80"; c.fillRect(32, 56, 36, 16);
        c.fillStyle = grad(c, 236, 70, 236, EDGE, [[0, "#f3efe8"], [1, "#d5cfc4"]]); c.fillRect(236, 78, 90, EDGE - 78);  // the bed
        c.fillStyle = grad(c, 0, 62, 0, 84, [[0, "#ffffff"], [1, "#d9dfe6"]]); c.beginPath(); c.ellipse(272, 76, 30, 11, -0.1, 0, Math.PI * 2); c.fill();   // pillows
        c.fillStyle = grad(c, 0, 66, 0, 88, [[0, "#f6d7c4"], [1, "#d9a98f"]]); c.beginPath(); c.ellipse(302, 82, 24, 9, 0.1, 0, Math.PI * 2); c.fill();
        plant(c, 18, 102, 38, 23, ["#2f7a3c", "#4c9c55", "#6fbf6e"]);
      });
      c.fillStyle = grad(c, 0, EDGE, 0, H, [[0, "#f1efe9"], [1, "#e2dfd6"]]); c.fillRect(0, EDGE, W, H - EDGE);          // a white desk, faintly speckled
      var rnd = seeded(8); for (var i = 0; i < 1400; i++) { c.fillStyle = "rgba(120,110,95," + (0.03 + rnd() * 0.05) + ")"; c.fillRect(rnd() * W, EDGE + rnd() * (H - EDGE), 0.6, 0.6); }
      edge(c, W, "rgba(255,255,255,0.9)", "rgba(40,40,30,0.3)");
      c.save(); c.beginPath(); c.rect(0, EDGE, W, H - EDGE); c.clip();                                                  // sun through the window, in slanting bars
      for (var b = 0; b < 7; b++) { c.fillStyle = "rgba(255,238,170,0.3)"; c.beginPath(); c.moveTo(60 + b * 34, EDGE); c.lineTo(82 + b * 34, EDGE); c.lineTo(-10 + b * 46, H); c.lineTo(-40 + b * 46, H); c.closePath(); c.fill(); }
      c.restore();
      finish(c, W, H, 9, true);
    },
    "bedroom-winter": function (c, W, H) {                // night: frost on the window, string lights, a lamp on a walnut desk
      blurred(c, 0.8, function () {
        c.fillStyle = grad(c, 0, 0, 0, EDGE, [[0, "#3a3346"], [1, "#4b4152"]]); c.fillRect(0, 0, W, EDGE);
        windowFrame(c, 104, 10, 118, 76, "#d8d2cc", function () {
          c.fillStyle = grad(c, 0, 10, 0, 86, [[0, "#0f1d3c"], [1, "#2c4472"]]); c.fillRect(104, 10, 118, 76);
          var rnd = seeded(5);
          for (var s = 0; s < 40; s++) { c.fillStyle = "rgba(255,255,255," + (0.3 + rnd() * 0.6) + ")"; c.fillRect(106 + rnd() * 114, 12 + rnd() * 50, 0.8, 0.8); }
          glow(c, 130, 30, 16, "235,240,255", 0.9);                                             // the moon
          c.fillStyle = "#e9eef6"; c.beginPath(); c.moveTo(104, 86); for (var x = 104; x <= 222; x += 6) c.lineTo(x, 74 - Math.abs(Math.sin(x * 0.09)) * 6); c.lineTo(222, 86); c.closePath(); c.fill();   // snow on the sill outside
          for (var f = 0; f < 60; f++) glow(c, 104 + (rnd() < 0.5 ? rnd() * 26 : 92 + rnd() * 26), 10 + rnd() * 76, 5 + rnd() * 8, "225,236,255", 0.16);   // frost creeping in from the corners
        });
        c.fillStyle = grad(c, 236, 70, 236, EDGE, [[0, "#8d4f4a"], [1, "#5f3331"]]); c.fillRect(232, 80, 94, EDGE - 80);  // a knitted blanket on the bed
        for (var k = 0; k < 12; k++) { c.strokeStyle = "rgba(255,220,200,0.14)"; c.lineWidth = 1; c.beginPath(); c.moveTo(232 + k * 8, 80); c.lineTo(228 + k * 8, EDGE); c.stroke(); }
        c.fillStyle = grad(c, 0, 62, 0, 86, [[0, "#f1e9df"], [1, "#b9ab9c"]]); c.beginPath(); c.ellipse(276, 76, 30, 11, -0.1, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#2d2733"; c.fillRect(46, 84, 5, EDGE - 84); c.fillStyle = grad(c, 28, 60, 68, 60, [[0, "#f6d79a"], [0.5, "#fff0c8"], [1, "#e0b46a"]]);   // a lamp
        c.beginPath(); c.moveTo(36, 62); c.lineTo(60, 62); c.lineTo(68, 86); c.lineTo(28, 86); c.closePath(); c.fill();
        glow(c, 48, 80, 80, "255,208,130", 0.55);
      });
      wood(c, W, H, EDGE, { base: "#6a4630", vary: 0.18, board: 52, seed: 15, gap: "rgba(20,10,4,0.5)" });
      edge(c, W, "rgba(255,214,160,0.5)", "rgba(10,6,12,0.5)");
      c.fillStyle = "rgba(20,16,44,0.3)"; c.fillRect(0, 0, W, H);                                     // the dark of the room
      glow(c, 70, 190, 250, "255,196,120", 0.42);                                                   // the lamp's pool of light on the desk
      finish(c, W, H, 10, false);
    }
  };
  // String lights for the winter bedroom: where each bulb hangs.
  var BULBS = []; (function () { for (var i = 0; i < 15; i++) { var x = 6 + i * 22; BULBS.push({ x: x, y: 66 + Math.sin(i * 0.9) * 2 + Math.pow((x % 110) / 55 - 1, 2) * -7 + 9, hue: ["255,196,110", "255,150,120", "255,226,160"][i % 3] }); } })();
  var FLAKES = []; (function () { var r = seeded(77); for (var i = 0; i < 70; i++) FLAKES.push({ x: r() * 340, y: r() * 380, s: 0.6 + r() * 1.6, v: 14 + r() * 26, w: r() * 6 }); })();
  var LIVE = {
    "balcony-summer": function (c, W, H, t, info) {       // the shadow of leaves moving on the table
      var EDGE = info.edge;
      c.save(); c.beginPath(); c.rect(0, EDGE, W, H - EDGE); c.clip();
      for (var i = 0; i < 16; i++) {
        var sway = Math.sin(t * 0.8 + i) * 3, x = ((i * 53) % 130) - 20 + sway, y = EDGE + 10 + ((i * 31) % 120) + Math.cos(t * 0.6 + i * 2) * 2;
        c.save(); c.translate(x, y); c.rotate(i * 1.3 + sway * 0.03); c.fillStyle = "rgba(40,30,10,0.16)";
        c.beginPath(); c.ellipse(0, 0, 17, 6, 0, 0, Math.PI * 2); c.fill(); c.restore();
      }
      c.restore();
    },
    "balcony-winter": function (c, W, H, t, info) {       // snow falling, right across a widened picture too
      var more = info && info.side ? Math.ceil(info.side / (W + 10)) : 0;
      FLAKES.forEach(function (f) {
        var y = (f.y + t * f.v) % (H + 10) - 5, x = (f.x + Math.sin(t * 0.7 + f.w) * 8 + t * 4) % (W + 10) - 5;
        c.fillStyle = "rgba(255,255,255," + (0.35 + f.s * 0.25) + ")";
        for (var j = -more; j <= more; j++) { c.beginPath(); c.arc(x + j * (W + 10), (y + j * 97 + H + 10) % (H + 10) - 5, f.s, 0, Math.PI * 2); c.fill(); }
      });
    },
    "bedroom-winter": function (c, W, H, t, info) {       // string lights on the wall, each twinkling in its own time
      var BULBS = info.bulbs, r = info.real ? 7 : 15;
      if (!info.real) c.strokeStyle = "rgba(20,16,24,0.8)"; c.lineWidth = 0.7; c.beginPath();
      if (!info.real) { BULBS.forEach(function (b, i) { if (i) c.lineTo(b.x, b.y - 2); else c.moveTo(b.x, b.y - 2); }); c.stroke(); }
      BULBS.forEach(function (b, i) {
        var on = 0.6 + 0.4 * Math.sin(t * 1.6 + i * 1.9);
        glow(c, b.x, b.y, r, b.hue, 0.5 * on); c.fillStyle = "rgba(255,246,220," + (0.6 + 0.4 * on) + ")"; c.beginPath(); c.arc(b.x, b.y, info.real ? 0.8 : 1.5, 0, Math.PI * 2); c.fill();
      });
    }
  };

  var still = { key: "", canvas: null, info: null }, thumbs = {}, thumbAt = 0, back = { key: "", canvas: null };
  function shade(hex, k) {                                // a colour made lighter or darker
    var n = parseInt(hex.slice(1), 16), f = function (v) { return Math.max(0, Math.min(255, Math.round(v * k))); };
    return "rgb(" + f(n >> 16) + "," + f((n >> 8) & 255) + "," + f(n & 255) + ")";
  }
  window.SlimeScenes = {
    tools: { wood: wood, grad: grad, glow: glow, shade: shade },
    list: LIST,
    name: function (id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i].name; return LIST[0].name; },
    next: function (id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[(i + 1) % LIST.length].id; return LIST[0].id; },
    has: function (id) { return !!PAINT[id]; },
    // A place as a backdrop for another game, seen from the front. Photographed once and reused.
    backdrop: function (ctx, id, W, H, dark, view) {
      if (!PAINT[id]) return false;
      var scale = ctx.getTransform ? ctx.getTransform().a : 1, key = id + "|" + W + "|" + scale.toFixed(3) + "|" + (dark ? 1 : 0) + "|" + (view || "front");
      if (back.key !== key) {
        var cv = back.canvas || (back.canvas = document.createElement("canvas"));
        cv.width = Math.round(W * scale); cv.height = Math.round(H * scale);
        var rooms = window.SlimeRooms, shot = rooms && rooms.ready() && rooms.has(id) ? rooms.shoot(cv, id, cv.width, cv.height, W, H, view || "front") : null;
        var c = cv.getContext("2d");
        c.setTransform(scale, 0, 0, scale, 0, 0);
        if (!shot) { c.fillStyle = dark ? "#1d232b" : "#dfe6e4"; c.fillRect(0, 0, W, H); }      // no photograph yet: a plain wall, and it is tried again next time
        c.fillStyle = dark ? "rgba(6,10,26,0.45)" : "rgba(0,0,0,0.12)"; c.fillRect(0, 0, W, H);     // kept a little dim, so the game in front stands out
        back.key = shot ? key : "";
      }
      ctx.drawImage(back.canvas, 0, 0, W, H);
      return true;
    },
    real: function () { return !!(still.info && still.info.real); },      // is the place on screen a 3D room (seen from your seat)?
    // A small picture of a place, for choosing between them. Made one at a time, so the
    // first look at the list fills in over a moment; null until a picture is ready.
    thumb: function (id) {
      if (thumbs[id]) return thumbs[id];
      if (!PAINT[id]) return null;
      var now = Date.now(); if (now - thumbAt < 150) return null;
      var cv = document.createElement("canvas"); cv.width = 276; cv.height = 319;
      var rooms = window.SlimeRooms, shot = rooms && rooms.ready() && rooms.has(id) ? rooms.shoot(cv, id, cv.width, cv.height, 320, 370) : null;
      thumbAt = Date.now();
      if (!shot) return null;                              // no photograph yet: tried again in a moment
      thumbs[id] = cv; return cv;
    },
    // Paints the place onto ctx. t: seconds, for the moving parts. quiet: leave the moving parts still.
    draw: function (ctx, id, W, H, t, dark, quiet) {
      if (!PAINT[id]) { still.info = null; return false; }
      // In an expanded window the picture can be wider than the game (see fitCanvas on the page):
      // "side" game units of extra room on each side. A 3D room is then photographed wider.
      var tr = ctx.getTransform ? ctx.getTransform() : null, scale = tr ? tr.a : 1, side = tr && tr.a ? Math.max(0, Math.round(tr.e / tr.a * 100) / 100) : 0;
      var rooms = window.SlimeRooms, can3d = !!(rooms && rooms.ready() && rooms.has(id));
      if (!can3d) side = 0;
      var key = id + "|" + scale.toFixed(3) + "|" + (dark ? 1 : 0) + "|" + side;
      if (still.key !== key) {
        var cv = still.canvas || (still.canvas = document.createElement("canvas"));
        cv.width = Math.round((W + 2 * side) * scale); cv.height = Math.round(H * scale);
        var c = cv.getContext("2d"); c.setTransform(scale, 0, 0, scale, 0, 0);
        // A real 3D room where the device can do it; the painted picture otherwise.
        var shot = can3d ? rooms.shoot(cv, id, cv.width, cv.height, W + 2 * side, H) : null;
        if (!shot && side) { side = 0; cv.width = Math.round(W * scale); key = id + "|" + scale.toFixed(3) + "|" + (dark ? 1 : 0) + "|0"; }
        c.setTransform(scale, 0, 0, scale, side * scale, 0);
        if (shot) {
          shot.bulbs.concat(shot.glows).forEach(function (q) { q.x -= side; });
          shot.real = true; shot.side = side; still.info = shot;
          try {                                            // like a camera focused on the table: what is far away goes soft
            var soft = document.createElement("canvas"); soft.width = cv.width; soft.height = cv.height;
            var sc = soft.getContext("2d"); sc.filter = "blur(" + (0.9 * scale).toFixed(1) + "px)"; sc.drawImage(cv, 0, 0); sc.filter = "none";
            sc.globalCompositeOperation = "destination-in"; sc.setTransform(scale, 0, 0, scale, 0, 0);
            sc.fillStyle = grad(sc, 0, 0, 0, shot.edge + 30, [[0, "rgba(0,0,0,1)"], [0.6, "rgba(0,0,0,0.85)"], [1, "rgba(0,0,0,0)"]]); sc.fillRect(0, 0, W + 2 * side, H);
            c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(soft, 0, 0); c.setTransform(scale, 0, 0, scale, side * scale, 0);
          } catch (e) {}
          shot.glows.forEach(function (g) { glow(c, g.x, g.y, g.r, g.hue, 0.55); });     // the haze round each lamp
          var v = c.createRadialGradient(W / 2, H * 0.55, H * 0.3, W / 2, H * 0.55, Math.max(H * 0.85, W / 2 + side));
          v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.3)"); c.fillStyle = v; c.fillRect(-side, 0, W + 2 * side, H);
        } else { still.info = { edge: EDGE, bulbs: [], glows: [], real: false, side: 0 }; c.fillStyle = "#dfe6e4"; c.fillRect(0, 0, W, H); }      // no photograph yet: a plain wall, and it is tried again
        if (dark) { c.fillStyle = "rgba(6,10,26,0.34)"; c.fillRect(-side, 0, W + 2 * side, H); }      // dark mode: evening in every place
        still.key = shot ? key : ""; still.side = side;
      }
      side = still.side || 0;
      ctx.drawImage(still.canvas, -side, 0, W + 2 * side, H);
      if (LIVE[id]) LIVE[id](ctx, W, H, quiet ? 0 : t, still.info);
      return true;
    }
  };
})();
