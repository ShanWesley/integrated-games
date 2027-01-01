// Past self: the home you run through, and the picture of it drawn with three.js.
//
// The home has two floors. Main floor: a living room, a kitchen and a hall with the stairs in it.
// Upper floor: two bedrooms, a corridor and a landing at the top of the stairs. The stairs have a
// yellow line down the middle, like a road: keep to your own side.
//
// The first half of this file is only the plan of the home (where you can walk, where the walls
// and the furniture are). The game uses it even when there is no 3D picture. The second half
// builds the picture: you are seen from behind, over your shoulder, and your past selves are
// pale see-through copies of you.
//
// Sizes are in centimetres. On the plan x runs to the right and y runs down the page (south).
// In the picture, plan (x, y) at height h is the point (x, h, y).
(function () {
  var FLOOR = 300;          // from one floor up to the next
  var CEIL = 272;           // the main floor's ceiling
  var UP_CEIL = 265;        // the upper floor's ceiling, above its own floor
  var STAIR = { x0: 400, x1: 820, y0: 700, y1: 900, mid: 800, steps: 15, rise: 20, run: 28 };
  // The height you stand at on the stairs: a slope that touches the front edge of every step.
  function ramp(x) { return Math.max(0, Math.min(FLOOR, STAIR.rise + (x - STAIR.x0) * STAIR.rise / STAIR.run)); }
  // The top of the step that is under x (what your feet are drawn on).
  function stepTop(x) { if (x < STAIR.x0) return 0; return Math.min(FLOOR, (Math.floor((x - STAIR.x0) / STAIR.run) + 1) * STAIR.rise); }

  // ---- Where you can walk. Each is [left, top, right, bottom], already kept 30 clear of the walls.
  // f: 0 main floor, 1 upper floor, "s" the stairs.
  var AREAS = [
    { id: "living",   f: 0, r: [30, 30, 670, 470] },
    { id: "kitchen",  f: 0, r: [730, 30, 1170, 470] },
    { id: "hall",     f: 0, r: [30, 530, 1170, 670] },
    { id: "hallWest", f: 0, r: [30, 530, 400, 870] },
    { id: "hallEast", f: 0, r: [850, 530, 1170, 870] },
    { id: "door",     f: 0, r: [230, 470, 370, 530] },      // living room to hall
    { id: "door",     f: 0, r: [810, 470, 970, 530] },      // kitchen to hall
    { id: "door",     f: 0, r: [670, 180, 730, 320] },      // living room to kitchen
    { id: "stairs",   f: "s", r: [372, 730, 820, 870] },
    { id: "bed1",     f: 1, r: [30, 30, 570, 470] },
    { id: "bed2",     f: 1, r: [630, 30, 1170, 470] },
    { id: "corridor", f: 1, r: [30, 530, 1170, 670] },
    { id: "nook",     f: 1, r: [30, 530, 370, 870] },
    { id: "landing",  f: 1, r: [850, 530, 1170, 870] },
    { id: "top",      f: 1, r: [820, 730, 1170, 870] },     // the top of the stairs
    { id: "door",     f: 1, r: [230, 470, 410, 530] },      // bedroom 1
    { id: "door",     f: 1, r: [790, 470, 970, 530] }       // bedroom 2
  ];

  // ---- Walls. a and b are the two ends (always straight along x or along y); gaps are doorways,
  // measured along the wall. c: the paint on its two faces, [north or west face, south or east face].
  var P = { liv: "#efe8dc", kit: "#e3ebe1", hal: "#ece4d6", b1: "#d9e5ef", b2: "#f2e0d8", out: "#e9e4da" };
  var WALLS = [
    { f: 0, a: [0, 0], b: [700, 0], c: [P.out, P.liv] }, { f: 0, a: [700, 0], b: [1200, 0], c: [P.out, P.kit] },
    { f: 0, a: [0, 900], b: [1200, 900], c: [P.hal, P.out] },
    { f: 0, a: [0, 0], b: [0, 500], c: [P.out, P.liv] }, { f: 0, a: [0, 500], b: [0, 900], c: [P.out, P.hal] },
    { f: 0, a: [1200, 0], b: [1200, 500], c: [P.kit, P.out] }, { f: 0, a: [1200, 500], b: [1200, 900], c: [P.hal, P.out] },
    { f: 0, a: [0, 500], b: [700, 500], gaps: [[200, 400]], c: [P.liv, P.hal] }, { f: 0, a: [700, 500], b: [1200, 500], gaps: [[780, 1000]], c: [P.kit, P.hal] },
    { f: 0, a: [700, 0], b: [700, 500], gaps: [[150, 350]], c: [P.liv, P.kit] },
    { f: 1, a: [0, 0], b: [600, 0], c: [P.out, P.b1] }, { f: 1, a: [600, 0], b: [1200, 0], c: [P.out, P.b2] },
    { f: 1, a: [0, 900], b: [1200, 900], c: [P.hal, P.out] },
    { f: 1, a: [0, 0], b: [0, 500], c: [P.out, P.b1] }, { f: 1, a: [0, 500], b: [0, 900], c: [P.out, P.hal] },
    { f: 1, a: [1200, 0], b: [1200, 500], c: [P.b2, P.out] }, { f: 1, a: [1200, 500], b: [1200, 900], c: [P.hal, P.out] },
    { f: 1, a: [0, 500], b: [600, 500], gaps: [[200, 440]], c: [P.b1, P.hal] }, { f: 1, a: [600, 500], b: [1200, 500], gaps: [[760, 1000]], c: [P.b2, P.hal] },
    { f: 1, a: [600, 0], b: [600, 500], c: [P.b1, P.b2] }
  ];
  // The rails round the stairwell upstairs (for the flat drawing; you cannot walk through them).
  var RAILS = [[400, 700, 820, 700], [400, 700, 400, 900]];

  // ---- Furniture. Each piece stands against a wall and cannot be walked through.
  // r is its footprint. "tall" pieces also keep the camera out.
  var FURN = [
    { f: 0, kind: "sofa",      r: [230, 10, 450, 100] },
    { f: 0, kind: "tv",        r: [10, 170, 50, 350] },
    { f: 0, kind: "shelf",     r: [662, 20, 690, 140], tall: true },
    { f: 0, kind: "plant",     r: [630, 410, 690, 470] },
    { f: 0, kind: "lamp",      r: [14, 14, 50, 50] },
    { f: 0, kind: "fridge",    r: [712, 10, 786, 82], tall: true },
    { f: 0, kind: "counterN",  r: [786, 10, 1190, 70] },
    { f: 0, kind: "counterE",  r: [1130, 70, 1190, 320] },
    { f: 0, kind: "table",     r: [1040, 350, 1190, 480] },
    { f: 0, kind: "console",   r: [470, 510, 640, 546] },
    { f: 0, kind: "bench",     r: [10, 580, 46, 700] },
    { f: 0, kind: "plant",     r: [1130, 830, 1190, 890] },
    { f: 1, kind: "bedW",      r: [10, 150, 222, 310] },
    { f: 1, kind: "bedside",   r: [10, 100, 56, 146] },
    { f: 1, kind: "wardrobe",  r: [330, 10, 560, 72], tall: true },
    { f: 1, kind: "deskE",     r: [538, 250, 590, 400] },
    { f: 1, kind: "bedE",      r: [978, 170, 1190, 330] },
    { f: 1, kind: "bedside",   r: [1144, 120, 1190, 166] },
    { f: 1, kind: "wardrobe",  r: [640, 10, 870, 72], tall: true },
    { f: 1, kind: "deskW",     r: [610, 280, 662, 430] },
    { f: 1, kind: "plant",     r: [1130, 830, 1190, 890] },
    { f: 1, kind: "lowshelf",  r: [10, 740, 46, 860] }
  ];

  // ---- Where the flag can stand: open floor, well clear of the walls and the furniture.
  var SPOTS = [
    { f: 0, x: 180, y: 300, at: "living room" }, { f: 0, x: 540, y: 340, at: "living room" }, { f: 0, x: 520, y: 170, at: "living room" },
    { f: 0, x: 880, y: 250, at: "kitchen" }, { f: 0, x: 1030, y: 170, at: "kitchen" },
    { f: 0, x: 150, y: 790, at: "hall" }, { f: 0, x: 1040, y: 780, at: "hall" }, { f: 0, x: 660, y: 610, at: "hall" },
    { f: 1, x: 400, y: 300, at: "bedroom 1" }, { f: 1, x: 150, y: 410, at: "bedroom 1" }, { f: 1, x: 470, y: 160, at: "bedroom 1" },
    { f: 1, x: 780, y: 180, at: "bedroom 2" }, { f: 1, x: 1040, y: 410, at: "bedroom 2" }, { f: 1, x: 860, y: 330, at: "bedroom 2" },
    { f: 1, x: 170, y: 800, at: "upstairs landing" }, { f: 1, x: 1040, y: 790, at: "upstairs landing" }, { f: 1, x: 620, y: 600, at: "upstairs corridor" }
  ];

  // ---- Points the red arrow can lead you through: doorways, the hall, and the two ends of the
  // stairs. Going up you keep to the right of the yellow line (y 835), and coming down too (y 765).
  var NODES = [
    { f: 0, x: 300, y: 500 }, { f: 0, x: 890, y: 500 }, { f: 0, x: 700, y: 250 },
    { f: 0, x: 200, y: 600 }, { f: 0, x: 600, y: 600 }, { f: 0, x: 1000, y: 600 },
    { f: 0, x: 340, y: 835, id: "upFoot" }, { f: 1, x: 860, y: 835, id: "upHead" },
    { f: 1, x: 860, y: 765, id: "downHead" }, { f: 0, x: 340, y: 765, id: "downFoot" },
    { f: 1, x: 320, y: 500 }, { f: 1, x: 880, y: 500 },
    { f: 1, x: 200, y: 600 }, { f: 1, x: 600, y: 600 }, { f: 1, x: 1000, y: 600 }
  ];

  var one = null;

  // ================= The picture =================
  function make() {
    var THREE = window.THREE, K = window.WallPOV.kit, M = K.M, C = K.C, lit = K.lit;
    // Everything hard in the home is clear-coated and mirrors the rooms round it (see M in wall-pov.js).
    // "shine" collects those materials; they are given an all-round picture of the floor you are on.
    var shine = []; K.sink(shine);
    var gl = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    gl.outputEncoding = THREE.sRGBEncoding; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 8, 4000);
    var hemi = new THREE.HemisphereLight(0xffffff, 0xb9ad9a, 0.8), sun = new THREE.DirectionalLight(0xffffff, 0.55);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0015; sun.shadow.normalBias = 1.2;
    var sc = sun.shadow.camera; sc.left = -460; sc.right = 460; sc.top = 460; sc.bottom = -460; sc.near = 20; sc.far = 1400; sc.updateProjectionMatrix();
    var lamps = [0, 1, 2].map(function () { var l = new THREE.PointLight(0xffd9a0, 0, 1100, 1.3); scene.add(l); return l; });
    // Where the three lamps hang, on each floor: the light follows you upstairs and down.
    var LAMP_AT = [[[350, 240, 250], [950, 240, 250], [600, 240, 700]], [[300, 540, 250], [900, 540, 250], [600, 540, 680]]];
    scene.add(hemi, sun, sun.target);
    var house = new THREE.Group(); scene.add(house);
    var BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 18), SPH = new THREE.SphereGeometry(1, 18, 12);
    var swaps = [], glows = [];                           // windows with a day and a night picture; lamps that glow at night
    function mesh(geo, mat, parent, cast) { var m = new THREE.Mesh(geo, mat); m.castShadow = !!cast; m.receiveShadow = true; (parent || house).add(m); return m; }
    // A box that stands on the plan rectangle r, from height h0 up to h1.
    function bx(r, h0, h1, mat, cast, parent) { var m = mesh(BOX, mat, parent, cast); m.scale.set(r[2] - r[0], h1 - h0, r[3] - r[1]); m.position.set((r[0] + r[2]) / 2, (h0 + h1) / 2, (r[1] + r[3]) / 2); return m; }
    function cyl(x, y, rad, h0, h1, mat, cast, rTop) { var m = mesh(rTop === undefined ? CYL : new THREE.CylinderGeometry(rTop, rad, 1, 18), mat, null, cast); if (rTop === undefined) m.scale.set(rad, h1 - h0, rad); else m.scale.y = h1 - h0; m.position.set(x, (h0 + h1) / 2, y); return m; }
    function ball(x, y, h, rx, ry, rz, mat, cast) { var m = mesh(SPH, mat, null, cast); m.scale.set(rx, ry, rz); m.position.set(x, h, y); return m; }
    var paints = {};
    function paint(css) { return paints[css] || (paints[css] = M(css, { tex: "plaster", rx: 5, ry: 3 })); }
    // Two more floors, painted here: pale kitchen tiles and a soft carpet.
    function own(w, h, fn, rx, ry) { var cv = document.createElement("canvas"); cv.width = w; cv.height = h; fn(cv.getContext("2d"), w, h); var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; }
    function tiles(rx, ry) { return own(128, 128, function (c, w, h) { c.fillStyle = "#e9e6de"; c.fillRect(0, 0, w, h); c.fillStyle = "#f6f4ee"; c.fillRect(3, 3, w / 2 - 6, h / 2 - 6); c.fillRect(w / 2 + 3, h / 2 + 3, w / 2 - 6, h / 2 - 6); c.fillStyle = "#dfe5e3"; c.fillRect(w / 2 + 3, 3, w / 2 - 6, h / 2 - 6); c.fillRect(3, h / 2 + 3, w / 2 - 6, h / 2 - 6); c.strokeStyle = "#c9c6bd"; c.lineWidth = 3; c.strokeRect(0, 0, w / 2, h / 2); c.strokeRect(w / 2, h / 2, w / 2, h / 2); c.strokeRect(w / 2, 0, w / 2, h / 2); c.strokeRect(0, h / 2, w / 2, h / 2); }, rx, ry); }
    var white = M("#fbfaf7", { rough: 0.6 }), oak = M("#b8905f", { tex: "wood", rx: 1, ry: 1, rough: 0.6 }), pine = M("#a57f58", { tex: "wood", rx: 1, ry: 1, rough: 0.6 }), dark = M("#2b2d30", { rough: 0.5 }), steel = M("#c9ced2", { rough: 0.32, metal: 0.7 });
    var yellow = M("#ffd21f", { rough: 0.55, glow: "#ffc400", glowK: 0.25 });

    // ---- Floors, ceilings and walls
    function floor(f, r, mat) { var m = bx(r, f * FLOOR - (f ? 28 : 6), f * FLOOR, mat); if (f) bx(r, CEIL - 2, CEIL, paint("#f8f6f1")); return m; }
    var wood = function (r) { return M("#ffffff", { tex: "wood", rx: Math.max(1, Math.round((r[2] - r[0]) / 150)), ry: Math.max(1, Math.round((r[3] - r[1]) / 110)), rough: 0.36, coat: 1, env: 0.4 }); };      // varnished boards
    function carpet(css, r) { return M(css, { tex: "cloth", rx: Math.round((r[2] - r[0]) / 60), ry: Math.round((r[3] - r[1]) / 60), bump: 0.3, rough: 1 }); }
    var tileMat = M("#ffffff", { rough: 0.2, coat: 1, env: 0.4 }); tileMat.map = tiles(8, 8);      // glazed tiles
    [[0, 0, 700, 500], [0, 500, 1200, 900]].forEach(function (r) { floor(0, r, wood(r)); });
    floor(0, [700, 0, 1200, 500], tileMat);
    floor(1, [0, 0, 600, 500], carpet("#9db3c7", [0, 0, 600, 500])); floor(1, [600, 0, 1200, 500], carpet("#d9b3a6", [600, 0, 1200, 500]));
    [[0, 500, 1200, 700], [0, 700, 400, 900], [820, 700, 1200, 900]].forEach(function (r) { floor(1, r, wood(r)); });
    bx([0, 0, 1200, 900], FLOOR + UP_CEIL, FLOOR + UP_CEIL + 4, paint("#f8f6f1"));
    WALLS.forEach(function (w) {
      var base = w.f * FLOOR, top = base + (w.f ? UP_CEIL : FLOOR), flat = w.a[1] === w.b[1], line = flat ? w.a[1] : w.a[0];
      var s0 = flat ? w.a[0] : w.a[1], s1 = flat ? w.b[0] : w.b[1], cuts = [s0];
      (w.gaps || []).forEach(function (gp) { cuts.push(gp[0], gp[1]); }); cuts.push(s1);
      function piece(p, q, h0, h1) {                       // the wall is two thin skins, one for each room's paint
        [[-6, 0, w.c[0]], [0, 6, w.c[1]]].forEach(function (half) {
          var r = flat ? [p, line + half[0], q, line + half[1]] : [line + half[0], p, line + half[1], q];
          bx(r, h0, h1, paint(half[2]));
        });
      }
      for (var i = 0; i < cuts.length; i += 2) {
        if (cuts[i + 1] > cuts[i]) {
          piece(cuts[i], cuts[i + 1], base, top);
          // a white skirting board along the foot of the wall, on both faces
          var sk = flat ? [cuts[i], line - 7.5, cuts[i + 1], line + 7.5] : [line - 7.5, cuts[i], line + 7.5, cuts[i + 1]]; bx(sk, base, base + 9, white);
        }
      }
      (w.gaps || []).forEach(function (gp) {                // over a doorway: the wall carries on, with a white frame round the opening
        piece(gp[0], gp[1], base + 215, top);
        [[gp[0], gp[0] + 5], [gp[1] - 5, gp[1]]].forEach(function (post) { bx(flat ? [post[0], line - 8, post[1], line + 8] : [line - 8, post[0], line + 8, post[1]], base, base + 215, white); });
        bx(flat ? [gp[0], line - 8, gp[1], line + 8] : [line - 8, gp[0], line + 8, gp[1]], base + 210, base + 217, white);
      });
    });

    // ---- The stairs: fifteen white steps with wooden treads, and the yellow line down the middle
    var treadMat = M("#ffffff", { tex: "wood", rx: 1, ry: 2, rough: 0.4, coat: 1, env: 0.35 });
    for (var i = 0; i < STAIR.steps; i++) {
      var sx = STAIR.x0 + i * STAIR.run, top = (i + 1) * STAIR.rise;
      bx([sx, STAIR.y0, sx + STAIR.run, STAIR.y1], 0, top - 3, white);
      bx([sx - 2, STAIR.y0, sx + STAIR.run, STAIR.y1], top - 3, top, treadMat);
      bx([sx - 2.4, STAIR.mid - 3.5, sx + STAIR.run, STAIR.mid + 3.5], top, top + 0.5, yellow);
      bx([sx - 2.6, STAIR.mid - 3.5, sx - 2, STAIR.mid + 3.5], top - STAIR.rise, top, yellow);
    }
    // the line starts on the floor at the foot and carries on a little way at the top
    bx([STAIR.x0 - 70, STAIR.mid - 3.5, STAIR.x0 - 2, STAIR.mid + 3.5], 0, 0.5, yellow);
    bx([STAIR.x1, STAIR.mid - 3.5, STAIR.x1 + 70, STAIR.mid + 3.5], FLOOR, FLOOR + 0.5, yellow);
    // a handrail up the open side, and glass rails round the stairwell upstairs
    var railLen = Math.sqrt(420 * 420 + 300 * 300), rail = mesh(BOX, oak); rail.scale.set(railLen, 5, 6); rail.position.set(610, 95 + 160, STAIR.y0 + 3); rail.rotation.z = Math.atan2(300, 420);
    for (var ps = 0; ps < STAIR.steps; ps += 2) bx([STAIR.x0 + ps * 28 + 11, STAIR.y0 + 1, STAIR.x0 + ps * 28 + 15, STAIR.y0 + 5], (ps + 1) * 20, (ps + 1) * 20 + 86, white);
    var glass = M("#cfe6ee", { glass: 0.84, env: 0.9 });  // real glass: you see through it, and the room shines on it
    RAILS.forEach(function (q) {
      var flat = q[1] === q[3];
      bx(flat ? [q[0], q[1] - 3, q[2], q[1] + 3] : [q[0] - 3, q[1], q[0] + 3, q[3]], FLOOR + 92, FLOOR + 97, oak);
      bx(flat ? [q[0], q[1] - 1, q[2], q[1] + 1] : [q[0] - 1, q[1], q[0] + 1, q[3]], FLOOR + 4, FLOOR + 92, glass);
      [[q[0], q[1]], [q[2], q[3]]].forEach(function (e) { bx([e[0] - 3.5, e[1] - 3.5, e[0] + 3.5, e[1] + 3.5], FLOOR, FLOOR + 97, white); });
    });

    var windowGlass = M("#e6f3fa", { glass: 0.92 });
    // ---- Windows, lamps and pictures
    // side: which wall it is on ("n", "s", "e" or "w"); at: how far along that wall; sill: height of its middle.
    function win(f, side, at, w, h, mid) {
      var o = new THREE.Group(), base = f * FLOOR + mid; house.add(o);
      if (side === "n") { o.position.set(at, base, 6.5); } else if (side === "s") { o.position.set(at, base, 893.5); o.rotation.y = Math.PI; }
      else if (side === "w") { o.position.set(6.5, base, at); o.rotation.y = Math.PI / 2; } else { o.position.set(1193.5, base, at); o.rotation.y = -Math.PI / 2; }
      var dayM = lit("winDay"), nightM = lit("winNight"), pane = mesh(new THREE.PlaneGeometry(w, h), dayM, o); pane.receiveShadow = false; pane.position.z = 0.4;
      swaps.push([pane, dayM, nightM]);
      var sheet = mesh(new THREE.PlaneGeometry(w, h), windowGlass, o); sheet.receiveShadow = false; sheet.position.z = 0.9; sheet.renderOrder = 2;      // the glass in front of the view
      function B(bw, bh, bd, x, y, z) { var m = mesh(BOX, white, o); m.scale.set(bw, bh, bd); m.position.set(x, y, z); }
      B(w + 8, 4, 5, 0, h / 2 + 2, 1); B(w + 8, 4, 5, 0, -h / 2 - 2, 1); B(4, h, 5, -w / 2 - 2, 0, 1); B(4, h, 5, w / 2 + 2, 0, 1); B(2.5, h, 3, 0, 0, 1); B(w + 16, 3, 12, 0, -h / 2 - 5, 4);
    }
    win(0, "n", 340, 160, 120, 165); win(0, "w", 420, 110, 120, 160); win(0, "n", 990, 150, 80, 170); win(0, "e", 400, 110, 110, 160);
    win(0, "s", 610, 150, 90, 420);                       // high in the wall over the stairs
    win(1, "n", 200, 130, 115, 150); win(1, "w", 400, 100, 115, 150); win(1, "n", 1020, 130, 115, 150); win(1, "e", 420, 100, 115, 150); win(1, "e", 700, 110, 115, 150); win(1, "w", 680, 100, 115, 150);
    function ceilingLight(x, y, f) { var m = M("#ffffff", { glow: "#fff1cf", glowK: 0.2 }), top = f ? FLOOR + UP_CEIL : CEIL - 2; cyl(x, y, 20, top - 3, top, m); glows.push([m, 0.25, 1.3]); }
    ceilingLight(350, 250, 0); ceilingLight(950, 250, 0); ceilingLight(200, 700, 0); ceilingLight(1010, 700, 0); ceilingLight(300, 250, 1); ceilingLight(900, 250, 1); ceilingLight(200, 700, 1); ceilingLight(1010, 700, 1);
    function picture(r, h0, h1, a, b) { bx(r, h0, h1, dark); var flat = r[2] - r[0] > r[3] - r[1], in1 = flat ? [r[0] + 4, r[1] - 0.6, r[2] - 4, r[3] + 0.6] : [r[0] - 0.6, r[1] + 4, r[2] + 0.6, r[3] - 4]; bx(in1, h0 + 4, h1 - 4, M(a)); var in2 = flat ? [r[0] + 12, r[1] - 1, r[0] + (r[2] - r[0]) * 0.55, r[3] + 1] : [r[0] - 1, r[1] + 12, r[2] + 1, r[1] + (r[3] - r[1]) * 0.55]; bx(in2, h0 + 12, h1 - 18, M(b)); }
    picture([520, 6, 600, 8.5], 140, 200, "#e9dcc3", "#c9744f"); picture([80, 506, 150, 508.5], 135, 190, "#dfe8ea", "#5d7f96"); picture([1060, 506, 1140, 508.5], 135, 195, "#efe4cf", "#6f9a72");
    picture([60, 306, 110, 308.5].map(function (v, k) { return k % 2 ? v + 200 : v + 40; }), FLOOR + 135, FLOOR + 190, "#e9dcc3", "#b54c3c");
    picture([1191.5, 560, 1194, 640], FLOOR + 130, FLOOR + 190, "#dfe8ea", "#c9a24f");
    // the front door, in the hall's west wall, with a mat in front of it
    bx([6, 745, 10, 845], 0, 208, M("#3f6b5a", { rough: 0.5 })); bx([10, 836, 13, 840], 98, 108, steel); bx([20, 750, 80, 840], 0, 1.2, M("#6b5a45", { tex: "cloth", rx: 2, ry: 3, rough: 1 }));
    // rugs
    bx([150, 150, 520, 400], 0, 0.8, M("#8fa3ad", { tex: "cloth", rx: 5, ry: 4, rough: 1 })); bx([250, 200, 520, 420], FLOOR, FLOOR + 0.8, M("#f1ead8", { tex: "cloth", rx: 4, ry: 3, rough: 1 })); bx([690, 200, 940, 420], FLOOR, FLOOR + 0.8, M("#f6efe0", { tex: "cloth", rx: 4, ry: 3, rough: 1 }));

    // ---- Furniture
    function plant(x, y, base) {
      cyl(x, y, 11, base, base + 28, M("#d7d0c4", { rough: 0.7 }), true, 15);
      var leaf = M("#3f9a62", { rough: 0.8 });
      for (var i = 0; i < 9; i++) { var a = i / 9 * Math.PI * 2, l = ball(x + Math.cos(a) * 11, y + Math.sin(a) * 11, base + 52, 5.5, 26, 2, leaf, true); l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
    }
    function bed(r, base, headWest, css) {
      var x0 = r[0], x1 = r[2], y0 = r[1], y1 = r[3], hx = headWest ? [x0, x0 + 8] : [x1 - 8, x1], dir = headWest ? 1 : -1, hs = headWest ? x0 : x1;
      bx(r, base + 8, base + 30, pine, true); bx([x0 + 4, y0 + 4, x1 - 4, y1 - 4], base + 30, base + 50, M("#fbfaf7", { tex: "cloth", rx: 3, ry: 2, rough: 1 }), true);
      bx([hx[0], y0, hx[1], y1], base, base + 100, pine, true);
      var px = [hs + dir * 16, hs + dir * 58].sort(function (a, b) { return a - b; });
      bx([px[0], y0 + 14, px[1], y0 + 74], base + 50, base + 60, M("#ffffff", { tex: "cloth", rx: 1, ry: 1, rough: 1 }), true); bx([px[0], y1 - 74, px[1], y1 - 14], base + 50, base + 60, M("#ffffff", { tex: "cloth", rx: 1, ry: 1, rough: 1 }), true);
      var dx = [hs + dir * 68, hs + dir * (x1 - x0 - 2)].sort(function (a, b) { return a - b; });
      bx([dx[0], y0 + 1, dx[1], y1 - 1], base + 50, base + 57, M(css, { tex: "cloth", rx: 3, ry: 3, bump: 0.3, rough: 1 }), true);
    }
    function wardrobe(r, base) {
      bx(r, base, base + 212, oak, true);
      var w = (r[2] - r[0]) / 3; for (var k = 1; k < 3; k++) bx([r[0] + k * w - 0.6, r[3], r[0] + k * w + 0.6, r[3] + 0.6], base + 6, base + 206, dark);
      for (var d = 0; d < 3; d++) bx([r[0] + d * w + w - 12, r[3], r[0] + d * w + w - 9, r[3] + 2.5], base + 95, base + 115, steel);
    }
    function desk(r, base, chairEast) {
      bx(r, base + 72, base + 76, oak, true);
      [[r[0] + 2, r[1] + 2], [r[2] - 6, r[1] + 2], [r[0] + 2, r[3] - 6], [r[2] - 6, r[3] - 6]].forEach(function (l) { bx([l[0], l[1], l[0] + 4, l[1] + 4], base, base + 72, dark); });
      var lx = (r[0] + r[2]) / 2, ly = r[1] + 34; bx([lx - 9, ly - 14, lx + 9, ly + 14], base + 76, base + 78, dark); bx([lx - 1, ly - 15, lx + 1, ly + 15], base + 78, base + 100, M("#1b1c1e", { rough: 0.4 }));      // a closed laptop and a screen
      bx([lx - 10, r[3] - 40, lx + 8, r[3] - 26], base + 76, base + 86, M("#b54c3c")); bx([lx - 6, r[3] - 24, lx + 2, r[3] - 16], base + 76, base + 85, M("#f4f4f0", { rough: 0.4 }));
    }
    FURN.forEach(function (it) {
      var r = it.r, base = it.f * FLOOR, x0 = r[0], y0 = r[1], x1 = r[2], y1 = r[3], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      if (it.kind === "sofa") {
        var cloth = M("#ffffff", { tex: "cloth", rx: 4, ry: 2, bump: 0.3, rough: 1 }), cushion = M("#f6efe0", { tex: "cloth", rx: 2, ry: 2, bump: 0.3, rough: 1 });
        bx([x0, y0 + 8, x1, y1], base + 9, base + 30, cloth, true); bx([x0, y0, x1, y0 + 20], base + 9, base + 80, cloth, true);
        bx([x0, y0, x0 + 18, y1], base + 9, base + 54, cloth, true); bx([x1 - 18, y0, x1, y1], base + 9, base + 54, cloth, true);
        for (var s = 0; s < 3; s++) { var wv = (x1 - x0 - 36) / 3, ax = x0 + 18 + s * wv; bx([ax + 1, y0 + 22, ax + wv - 1, y1 - 2], base + 30, base + 42, cushion, true); bx([ax + 1, y0 + 14, ax + wv - 1, y0 + 28], base + 42, base + 74, cushion, true); }
        var pil = bx([x0 + 26, y0 + 30, x0 + 60, y0 + 40], base + 44, base + 76, M("#c9744f", { tex: "cloth", rx: 1, ry: 1, bump: 0.3, rough: 1 }), true); pil.rotation.set(0.3, 0.2, 0.1);
      } else if (it.kind === "tv") {
        bx(r, base, base + 44, oak, true); bx([x0 - 3, y0 + 14, x0 - 1, y1 - 14], base + 66, base + 152, M("#0b0b0c", { rough: 0.35 }));
        var tv = mesh(new THREE.PlaneGeometry(y1 - y0 - 28, 86), lit("screen")); tv.rotation.y = Math.PI / 2; tv.position.set(x0 - 0.9, base + 109, cy); tv.receiveShadow = false;
      } else if (it.kind === "shelf") {
        bx(r, base, base + 190, oak, true);
        var bookCols = ["#b54c3c", "#5d7f96", "#e9dcc3", "#6f9a72", "#c9a24f", "#7a5c8e"];
        for (var row = 0; row < 4; row++) for (var b = 0; b < 7; b++) bx([x0 - 1.5, y0 + 8 + b * 15, x0, y0 + 20 + b * 15], base + 18 + row * 44, base + 44 + row * 44 + ((b * 7 + row * 3) % 5), M(bookCols[(b + row * 2) % 6]));
      } else if (it.kind === "plant") plant(cx, cy, base);
      else if (it.kind === "lamp") {
        var metal = M("#3a3d41", { rough: 0.4, metal: 0.6 }), shade = M("#f3e9d2", { glow: "#ffd9a0", glowK: 0 });
        cyl(cx, cy, 13, base, base + 2, metal, true); cyl(cx, cy, 1.2, base + 2, base + 140, metal, true);
        var sh = mesh(new THREE.CylinderGeometry(13, 19, 26, 24, 1, true), shade); sh.material.side = THREE.DoubleSide; sh.position.set(cx, base + 150, cy); glows.push([shade, 0.15, 1.1]);
      } else if (it.kind === "fridge") { bx(r, base, base + 188, steel, true); bx([x0 + 6, y1, x0 + 9, y1 + 3], base + 70, base + 150, dark); bx([x0, y1, x1, y1 + 0.5], base + 58, base + 59.5, dark); }
      else if (it.kind === "counterN" || it.kind === "counterE") {
        var north = it.kind === "counterN", stone = M("#3c4146", { rough: 0.3 });
        bx(r, base, base + 88, white, true); bx(north ? [x0, y0, x1, y1 + 3] : [x0 - 3, y0, x1, y1], base + 88, base + 92, stone, true);
        if (north) {
          bx([x0 + 60, y0 + 12, x0 + 130, y0 + 52], base + 92, base + 92.8, M("#111214", { rough: 0.2 }));      // the hob
          bx([x0 + 220, y0 + 12, x0 + 300, y0 + 50], base + 90.5, base + 92.6, steel); cyl(x0 + 260, y0 + 8, 1.6, base + 92, base + 118, steel);      // the sink and its tap
          bx([x0, y0, x1, y0 + 34], base + 150, base + 222, white, true);      // the cupboards on the wall
          for (var dr = 1; dr < 6; dr++) { bx([x0 + dr * 67 - 0.5, y1, x0 + dr * 67 + 0.5, y1 + 0.5], base + 6, base + 86, dark); bx([x0 + dr * 67 - 0.5, y0 + 34, x0 + dr * 67 + 0.5, y0 + 34.5], base + 152, base + 220, dark); }
          cyl(x0 + 350, y0 + 30, 9, base + 92, base + 112, M("#d23b2f", { rough: 0.4 }), true);      // a red kettle
        } else { for (var dq = 1; dq < 4; dq++) bx([x0 - 0.5, y0 + dq * 62 - 0.5, x0, y0 + dq * 62 + 0.5], base + 6, base + 86, dark); cyl(cx, y0 + 60, 11, base + 92, base + 98, M("#f4f4f0", { rough: 0.4 }), true); ball(cx - 3, y0 + 58, base + 101, 4.5, 4.5, 4.5, M("#d9542b"), true); ball(cx + 4, y0 + 63, base + 101, 4.5, 4.5, 4.5, M("#e3b23c"), true); }
      } else if (it.kind === "table") {
        bx([x0, y0 + 20, x1 - 10, y1 - 10], base + 72, base + 76, oak, true);
        [[x0 + 4, y0 + 24], [x1 - 18, y0 + 24], [x0 + 4, y1 - 18], [x1 - 18, y1 - 18]].forEach(function (l) { bx([l[0], l[1], l[0] + 5, l[1] + 5], base, base + 72, dark); });
        [x0 + 24, x0 + 84].forEach(function (chx) { bx([chx, y0, chx + 38, y0 + 38], base + 42, base + 46, pine, true); bx([chx, y0, chx + 38, y0 + 4], base + 46, base + 90, pine, true); [[chx, y0], [chx + 34, y0], [chx, y0 + 34], [chx + 34, y0 + 34]].forEach(function (l) { bx([l[0], l[1], l[0] + 4, l[1] + 4], base, base + 42, pine); }); });
        cyl(cx - 10, cy + 10, 12, base + 76, base + 80, M("#f4f4f0", { rough: 0.4 }), true);
      } else if (it.kind === "console") { bx(r, base + 74, base + 78, oak, true); [[x0 + 3, y0 + 3], [x1 - 7, y0 + 3], [x0 + 3, y1 - 7], [x1 - 7, y1 - 7]].forEach(function (l) { bx([l[0], l[1], l[0] + 4, l[1] + 4], base, base + 74, dark); }); cyl(x0 + 30, cy, 7, base + 78, base + 100, M("#5d7f96", { rough: 0.3 }), true); bx([x0 + 60, 506, x1 - 10, 508], base + 100, base + 180, M("#cfe0e6", { rough: 0.08, metal: 0.9 })); }
      else if (it.kind === "bench") { bx(r, base + 36, base + 42, pine, true); bx([x0, y0, x1, y0 + 5], base, base + 36, pine); bx([x0, y1 - 5, x1, y1], base, base + 36, pine); bx([x0 + 6, y0 + 14, x1 - 8, y0 + 40], base + 2, base + 12, M("#f4f4f0")); bx([x0 + 6, y0 + 50, x1 - 8, y0 + 78], base + 2, base + 13, M("#b54c3c")); }
      else if (it.kind === "bedW") bed(r, base, true, "#5d7f96");
      else if (it.kind === "bedE") bed(r, base, false, "#c9744f");
      else if (it.kind === "bedside") { bx(r, base, base + 48, oak, true); cyl(cx, cy, 6, base + 48, base + 62, white, true); var shd = M("#f3e9d2", { glow: "#ffd9a0", glowK: 0 }); cyl(cx, cy, 11, base + 62, base + 80, shd, true, 8); glows.push([shd, 0.15, 1.1]); }
      else if (it.kind === "wardrobe") wardrobe(r, base);
      else if (it.kind === "deskE" || it.kind === "deskW") desk(r, base);
      else if (it.kind === "lowshelf") { bx(r, base, base + 80, oak, true); plant(cx, cy - 30, base + 80); bx([x0 + 6, cy + 10, x1 - 6, cy + 44], base + 80, base + 92, M("#5d7f96")); }
    });

    // ================= People =================
    // One figure, about 165 tall: a knitted jumper, jeans and trainers. "ghost" makes a pale
    // see-through copy (one of your past selves).
    var skin = M("#c98b58", { tex: "skin", rough: 0.65 }), knit = M("#3e7c6a", { tex: "knit", rx: 3, ry: 3, bump: 0.25, rough: 1 }), denim = M("#3d5a86", { tex: "denim", rx: 3, ry: 4, bump: 0.2, rough: 0.95 }), hair = M("#2c1d14", { rough: 0.8 }), shoe = M("#f3f2ee", { rough: 0.6 });
    function person(ghost) {
      var gm = ghost ? new THREE.MeshStandardMaterial({ color: 0xa9c2ea, transparent: true, opacity: 0.55, roughness: 0.5, emissive: 0x4f74c0, emissiveIntensity: 0.5 }) : null;
      function mat(m) { return gm || m; }
      var root = new THREE.Group(), body = new THREE.Group(); root.add(body); scene.add(root);
      function part(geo, m, parent, sx, sy, sz, x, y, z) { var p = new THREE.Mesh(geo, mat(m)); p.castShadow = !ghost; p.receiveShadow = !ghost; p.scale.set(sx, sy, sz); p.position.set(x, y, z); parent.add(p); return p; }
      part(CYL, knit, body, 17, 50, 10.5, 0, 110, 0); part(SPH, knit, body, 19.5, 9, 11.5, 0, 133, 0); part(BOX, denim, body, 31, 14, 19, 0, 84, 0);
      part(CYL, skin, body, 4.6, 8, 4.6, 0, 141, 0); part(SPH, skin, body, 10.5, 12, 11, 0, 153, 0);
      var hr = part(new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hair, body, 11.3, 12.6, 11.8, 0, 154, -0.8); hr.rotation.x = -0.45;
      function limb(x, y, upLen, upR, upMat, lowLen, lowR, lowMat, end) {
        var top = new THREE.Group(); top.position.set(x, y, 0); body.add(top);
        part(CYL, upMat, top, upR, upLen, upR, 0, -upLen / 2, 0); part(SPH, upMat, top, upR, upR, upR, 0, 0, 0);
        var mid = new THREE.Group(); mid.position.y = -upLen; top.add(mid);
        part(CYL, lowMat, mid, lowR, lowLen, lowR, 0, -lowLen / 2, 0); part(SPH, lowMat, mid, lowR * 1.05, lowR * 1.05, lowR * 1.05, 0, 0, 0);
        end(mid, lowLen);
        return { top: top, mid: mid };
      }
      var arms = [-1, 1].map(function (s) { return limb(s * 21.5, 131, 27, 5, knit, 24, 4.3, knit, function (mid, len) { part(SPH, skin, mid, 4.6, 5.6, 4.6, 0, -len - 3, 0); }); });
      var legs = [-1, 1].map(function (s) { return limb(s * 9, 80, 40, 7.2, denim, 37, 5.6, denim, function (mid, len) { part(BOX, shoe, mid, 10, 7, 25, 0, -len - 1, 5); }); });
      return {
        root: root, mat: gm,
        // where it stands, which way it faces, how far through its stride it is (ph), and how hard it is running (0 to 1)
        pose: function (x, y, h, a, ph, run) {
          root.position.set(x, h, y); root.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
          var sw = Math.sin(ph);
          body.position.y = Math.abs(sw) * 3 * run - 2 * run; body.rotation.x = 0.13 * run;
          legs[0].top.rotation.x = -sw * 0.85 * run; legs[1].top.rotation.x = sw * 0.85 * run;
          legs[0].mid.rotation.x = (0.12 + 1.15 * Math.max(0, -Math.cos(ph + 0.5))) * run; legs[1].mid.rotation.x = (0.12 + 1.15 * Math.max(0, Math.cos(ph + 0.5))) * run;
          arms[0].top.rotation.x = sw * 0.75 * run; arms[1].top.rotation.x = -sw * 0.75 * run;
          arms[0].top.rotation.z = -0.07; arms[1].top.rotation.z = 0.07;
          arms[0].mid.rotation.x = arms[1].mid.rotation.x = -(0.12 + 1.25 * run);
        }
      };
    }
    var me = person(false), ghosts = [];
    for (var gi = 0; gi < 9; gi++) ghosts.push(person(true));

    // ================= The flag, the red arrows and the faint line =================
    var flag = new THREE.Group(); scene.add(flag);
    (function () {
      var pole = mesh(CYL, M("#fbfaf7", { rough: 0.4 }), flag, true); pole.scale.set(1.3, 125, 1.3); pole.position.y = 62.5;
      var base = mesh(CYL, M("#3f9a62", { rough: 0.9 }), flag); base.scale.set(26, 1.2, 26); base.position.y = 0.6;
      var hole = mesh(CYL, M("#14161a"), flag); hole.scale.set(6.5, 1.5, 6.5); hole.position.y = 0.8;
      var sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(36, -11); sh.lineTo(0, -22); sh.closePath();
      var cloth = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: 0xe1261c, side: THREE.DoubleSide, roughness: 0.7, emissive: 0x7a0d08, emissiveIntensity: 0.6 }));
      cloth.position.set(1.2, 124, 0); cloth.castShadow = true; flag.add(cloth); flag.userData.cloth = cloth;
    })();
    // "AR" things are drawn over everything else, the way an arrow on a phone screen lies over the room.
    function ar(geo, css, alpha, order) { var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(css), transparent: true, opacity: alpha, depthTest: false, depthWrite: false })); m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m; }
    var arrowShape = new THREE.Shape(); [[-7, -30], [7, -30], [7, 4], [20, 4], [0, 34], [-20, 4], [-7, 4]].forEach(function (p, k) { if (k) arrowShape.lineTo(p[0], p[1]); else arrowShape.moveTo(p[0], p[1]); }); arrowShape.closePath();
    var arrowGeo = new THREE.ExtrudeGeometry(arrowShape, { depth: 4, bevelEnabled: false }); arrowGeo.rotateX(Math.PI / 2);      // flat, pointing forwards
    var arrows = [0, 1].map(function (k) { var rim = ar(arrowGeo, "#ffffff", k ? 0.5 : 0.85, 40), a = ar(arrowGeo, "#ff1f1f", k ? 0.6 : 0.95, 41); rim.rotation.order = a.rotation.order = "YXZ"; return { a: a, rim: rim }; });
    var marker = ar(new THREE.ConeGeometry(11, 24, 4), "#ff1f1f", 0.95, 41); marker.rotation.x = Math.PI;
    var TRAIL_MAX = 420, trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TRAIL_MAX * 18), 3).setUsage(THREE.DynamicDrawUsage));
    var trail = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })); trail.frustumCulled = false; scene.add(trail);

    // ================= What the shiny things mirror =================
    // One small all-round picture of the home is taken from the middle of the hall on each floor,
    // by day and by night (four in all, each taken once and kept). Every clear-coated or glass
    // thing mirrors the one for the floor you are on.
    var cubeRT = new THREE.WebGLCubeRenderTarget(96, { format: THREE.RGBFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    var cubeCam = new THREE.CubeCamera(8, 3000, cubeRT), pmrem = new THREE.PMREMGenerator(gl), envs = {}, envKey = "";
    function mirror(dark, fl) {
      var key = (dark ? "n" : "d") + fl;
      if (key === envKey) return;
      if (!envs[key]) {
        var hide = [me.root, flag, marker, trail].concat(ghosts.map(function (g) { return g.root; }), arrows.map(function (a) { return a.a; }), arrows.map(function (a) { return a.rim; })), was = hide.map(function (o) { return o.visible; });
        hide.forEach(function (o) { o.visible = false; });
        cubeCam.position.set(600, fl * FLOOR + 150, 600); cubeCam.update(gl, scene);
        envs[key] = pmrem.fromCubemap(cubeRT.texture);
        hide.forEach(function (o, i) { o.visible = was[i]; });
      }
      envKey = key;
      shine.forEach(function (m) { m.envMap = envs[key].texture; m.envMapIntensity = m.userData.envK; m.needsUpdate = true; });
    }

    // ================= Light, camera and the finished picture =================
    var wasDark = null, size = "", cam = null, lampFloor = -1;
    function light(dark, h) {
      if (wasDark !== dark) {
        wasDark = dark; lampFloor = -1;
        hemi.intensity = dark ? 0.24 : 0.82; sun.intensity = dark ? 0.05 : 0.55;
        hemi.color.set(dark ? 0x8f9cc4 : 0xffffff); sun.color.set(dark ? 0xaebbe6 : 0xfff6e6);
        swaps.forEach(function (w) { w[0].material = dark ? w[2] : w[1]; });
        glows.forEach(function (w) { w[0].emissiveIntensity = dark ? w[2] : w[1]; });
        scene.background = C(dark ? "#0a0e1c" : "#dfe6ee");
      }
      var fl = h > FLOOR / 2 ? 1 : 0;
      if (fl !== lampFloor) { lampFloor = fl; lamps.forEach(function (l, k) { var at = LAMP_AT[fl][k]; l.position.set(at[0], at[1], at[2]); l.intensity = dark ? 0.8 : 0; }); }
      mirror(dark, fl);
    }
    // The camera stays inside the home: it comes closer when a wall is behind you. "room" asks
    // the game whether a point can be stood on (and gives the floor height there).
    function follow(s, dt) {
      var m = s.me, dx = Math.cos(cam ? cam.a : m.a), dy = Math.sin(cam ? cam.a : m.a);
      if (!cam) cam = { a: m.a, x: m.x, y: m.y, h: m.h + 185, d: 0 };
      var turn = Math.atan2(Math.sin(m.a - cam.a), Math.cos(m.a - cam.a)); cam.a += turn * Math.min(1, dt * 9);
      dx = Math.cos(cam.a); dy = Math.sin(cam.a);
      var want = 250, ok = 0, fh = m.hl, hAt = m.hl;
      for (var d = 20; d <= want; d += 20) { var q = s.room(m.x - dx * d, m.y - dy * d, fh); if (q === null) break; fh = q; ok = d; hAt = q; }
      ok = Math.max(0, ok - 12);
      cam.d += (ok - cam.d) * Math.min(1, dt * (ok < cam.d ? 18 : 5));
      // With a wall close behind you the camera cannot stand back, so it rises and looks down over your head instead.
      var close = Math.max(0, 250 - cam.d), tx = m.x - dx * cam.d, ty = m.y - dy * cam.d, th = hAt + 186 + close * 0.18;
      cam.x = tx; cam.y = ty; cam.h += (th - cam.h) * Math.min(1, dt * 8);
      camera.position.set(cam.x, cam.h, cam.y);
      camera.lookAt(m.x + dx * (130 + close * 0.3), m.h + 118 - close * 0.14, m.y + dy * (130 + close * 0.3));
      return cam.d;
    }
    var wide = 0, gradeKey = "", gradeTone = null, gradeEdge = null;
    K.sink(null);
    return {
      // Throws this view's graphics away (see only-3d.js): the next one is built afresh.
      kill: function () { try { gl.dispose(); if (gl.forceContextLoss) gl.forceContextLoss(); } catch (e) {} },
      // s: { W, H, side, dark, reduce, dt, t, mode ("play" or "home"), me, ghosts, flag, aim, trail, room }
      draw: function (ctx, s) {
        if (gl.getContext().isContextLost()) throw new Error("3D graphics lost");
        var w = s.W, h = s.H; wide = s.side || 0;
        var a = ctx.getTransform ? ctx.getTransform().a : 1, fw = w + 2 * wide, want = Math.max(1, Math.min(3.5, a, Math.sqrt(2400000 / (fw * h)))), key = fw + "x" + h + "@" + want.toFixed(3);
        if (key !== size) { size = key; gl.setPixelRatio(1); gl.setSize(Math.round(fw * want), Math.round(h * want), false); camera.aspect = fw / h; camera.updateProjectionMatrix(); }
        var m = s.me, dt = Math.min(0.05, s.dt || 0.016);
        light(s.dark, m.h);
        me.pose(m.x, m.y, m.h, m.a, m.ph, m.run); me.root.visible = true;
        var near = 250;
        if (s.mode === "home") {                            // the home page: a still view of the living room
          cam = null; camera.position.set(585, 158, 438); camera.lookAt(300, 96, 215);
        } else near = follow(s, dt);
        me.root.visible = near > 38 && !(m.blink);          // with your back to a wall the camera is at your shoulder: you step out of its way
        for (var i = 0; i < ghosts.length; i++) {
          var gh = ghosts[i], c = s.ghosts[i]; gh.root.visible = !!c; if (!c) continue;
          gh.pose(c.x, c.y, c.h, c.a, c.ph, c.run); gh.mat.opacity = c.solid ? 0.6 : 0.2;
        }
        // the flag, with a red marker bobbing over it
        flag.visible = marker.visible = !!s.flag;
        if (s.flag) {
          flag.position.set(s.flag.x, s.flag.h, s.flag.y); flag.userData.cloth.rotation.y = s.reduce ? 0.3 : Math.sin(s.t * 3) * 0.5;
          marker.position.set(s.flag.x, s.flag.h + 172 + (s.reduce ? 0 : Math.sin(s.t * 4) * 7), s.flag.y); marker.rotation.y = s.reduce ? 0 : s.t * 1.6;
        }
        // the red arrows: one a step in front of you and a smaller one beyond it, pointing the way
        // (they float above head height and are tipped up, so that you see their faces from behind)
        var aim = s.mode === "home" ? null : s.aim;
        arrows.forEach(function (ar2, k) {
          var on = false;
          if (aim) {
            var ax = aim.x - m.x, ay = aim.y - m.y, len = Math.sqrt(ax * ax + ay * ay), out = 150 + k * 105;
            var behind = len > 1 && (ax * Math.cos(m.a) + ay * Math.sin(m.a)) / len < -0.3;      // the way is behind you: one arrow, close over your head, so it is not in the camera's face
            if (behind) { if (k) { ar2.a.visible = ar2.rim.visible = false; return; } out = 60; }
            if (len > out + 40 || (k === 0 && len > 110 && !aim.last)) {
              on = true; var ux = ax / len, uy = ay / len, rise = (aim.h - m.h) * Math.min(1, out / len), bob = s.reduce ? 0 : Math.sin(s.t * 5 - k * 1.2) * 5, sc = (k ? 0.72 : 1) * (s.reduce ? 1 : 1 + 0.06 * Math.sin(s.t * 5 - k));
              var out2 = Math.min(out, len - 30) + bob;
              [ar2.a, ar2.rim].forEach(function (o, j) { o.position.set(m.x + ux * out2, m.h + 198 + rise - j * 1.5, m.y + uy * out2); o.rotation.y = Math.atan2(ux, uy); o.rotation.x = (behind ? 0.9 : -0.85) - Math.atan2(aim.h - m.h, Math.max(60, len)); var q = sc * (j ? 1.16 : 1); o.scale.set(q, q, q); });
            }
          }
          ar2.a.visible = ar2.rim.visible = on;
        });
        // the faint line along the floor: the way your past selves still have to come
        var arr = trailGeo.attributes.position.array, n = 0, prev = null, list = s.mode === "home" ? [] : (s.trail || []);
        for (var ti = 0; ti < list.length && n < TRAIL_MAX; ti++) {
          var p = list[ti];
          if (!prev) { prev = p; continue; }
          var ex = p.x - prev.x, ey = p.y - prev.y, el = Math.sqrt(ex * ex + ey * ey);
          if (el < 9) continue;
          var nx = -ey / el * 5, ny = ex / el * 5, o = n * 18, pts = [[prev.x + nx, prev.h, prev.y + ny], [prev.x - nx, prev.h, prev.y - ny], [p.x + nx, p.h, p.y + ny], [prev.x - nx, prev.h, prev.y - ny], [p.x - nx, p.h, p.y - ny], [p.x + nx, p.h, p.y + ny]];
          for (var q = 0; q < 6; q++) { arr[o + q * 3] = pts[q][0]; arr[o + q * 3 + 1] = pts[q][1] + 1.6; arr[o + q * 3 + 2] = pts[q][2]; }
          n++; prev = p;
        }
        trailGeo.setDrawRange(0, n * 6); trailGeo.attributes.position.needsUpdate = true;
        sun.position.set(m.x + 150, m.h + 430, m.y + 130); sun.target.position.set(m.x, m.h, m.y); sun.target.updateMatrixWorld();
        gl.render(scene, camera);
        ctx.drawImage(gl.domElement, -wide, 0, fw, h);
        // Colour grading, as in the other games. First the picture is laid softly over itself, which
        // deepens the darks, lifts the lights and makes every colour richer. Then a wash of tone
        // (warm from above and cool below by day, cool blue at night), and the corners eased darker.
        ctx.save();
        ctx.globalCompositeOperation = "soft-light"; ctx.globalAlpha = s.dark ? 0.22 : 0.32; ctx.drawImage(gl.domElement, -wide, 0, fw, h);
        var gk = fw + "x" + h + (s.dark ? "n" : "d");
        if (gk !== gradeKey) {
          gradeKey = gk; gradeTone = ctx.createLinearGradient(0, 0, 0, h);
          if (s.dark) { gradeTone.addColorStop(0, "rgba(110,130,220,0.3)"); gradeTone.addColorStop(1, "rgba(18,22,58,0.3)"); }
          else { gradeTone.addColorStop(0, "rgba(255,230,186,0.26)"); gradeTone.addColorStop(0.55, "rgba(255,240,220,0.08)"); gradeTone.addColorStop(1, "rgba(50,62,104,0.16)"); }
          gradeEdge = ctx.createRadialGradient(w / 2, h * 0.48, Math.min(fw, h) * 0.36, w / 2, h * 0.5, Math.max(fw, h) * 0.82);
          gradeEdge.addColorStop(0, "rgba(66,58,82,0)"); gradeEdge.addColorStop(1, "rgba(66,58,82,0.3)");
        }
        ctx.globalAlpha = 1; ctx.fillStyle = gradeTone; ctx.fillRect(-wide, 0, fw, h);
        ctx.globalCompositeOperation = "multiply"; ctx.fillStyle = gradeEdge; ctx.fillRect(-wide, 0, fw, h);
        ctx.restore();
        return true;
      },
      resetCamera: function () { cam = null; },
      // Where a point of the home is in the picture (for the game's own labels): game units, or null when it is behind you.
      toScreen: function (x, y, h, W, H) { var v = new THREE.Vector3(x, h, y).project(camera); if (v.z > 1) return null; var fw = W + 2 * wide; return { x: (v.x + 1) / 2 * fw - wide, y: (1 - v.y) / 2 * H }; }
    };
  }

  window.PastHome = {
    FLOOR: FLOOR, STAIR: STAIR, AREAS: AREAS, WALLS: WALLS, RAILS: RAILS, FURN: FURN, SPOTS: SPOTS, NODES: NODES, ramp: ramp, stepTop: stepTop,
    failed: false,
    // The one picture of the home the page keeps (made the first time it is asked for).
    get: function () {
      if (one) return one;
      if (!window.THREE || !window.WallPOV || !window.WallPOV.kit) return null;
      try { one = make(); } catch (e) { one = null; window.PastHome.error = String(e && e.message || e); }
      return one;
    },
    // Throw the picture away, so that the next get() builds a new one (see only-3d.js).
    reset: function () { if (one && one.kill) one.kill(); one = null; }
  };
})();
