// The places in Slime lab, built as real 3D rooms with three.js.
//
// Each place is a small film set: a table you look down on, and behind it a wall with a
// window, or a balcony rail with a view. Real lights cast real shadows, and shiny things
// reflect the room around them. Building and lighting a room this carefully is slow, so it
// is photographed once, at more than the screen's sharpness, and the photograph is reused
// while you play. slime-scenes.js asks for the photograph and falls back to its painted
// pictures where a device cannot do 3D.
(function () {
  var T = null;                                           // painting helpers shared by slime-scenes.js
  var gl = null, failed = false;
  function rnd(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  // ---- Surfaces, painted onto canvases and wrapped round the shapes
  function tex(size, rx, ry, paint, plain) {
    var cv = document.createElement("canvas"); cv.width = cv.height = size;
    paint(cv.getContext("2d"), size);
    var t = new THREE.CanvasTexture(cv);
    if (!plain) t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 8;
    return t;
  }
  function woodTex(o, rx, ry) { return tex(1024, rx, ry, function (c, s) { c.scale(s / 340, s / 340); T.wood(c, 340, 340, 0, o); }); }
  function speckle(seed, dark, light, n, rx, ry, base) {   // a fine random grain: fabric, plaster, snow, sand
    return tex(512, rx, ry, function (c, s) {
      var r = rnd(seed); c.fillStyle = base || "#808080"; c.fillRect(0, 0, s, s);
      for (var i = 0; i < n; i++) { c.fillStyle = r() < 0.5 ? dark : light; var d = 0.6 + r() * 2.2; c.fillRect(r() * s, r() * s, d, d); }
    });
  }
  function tileTex(colour, grout, cols, rows, seed) {     // glazed tiles laid like bricks
    return tex(1024, 1, 1, function (c, s) {
      var r = rnd(seed), w = s / cols, h = s / rows; c.fillStyle = grout; c.fillRect(0, 0, s, s);
      for (var y = 0; y < rows; y++) for (var x = -1; x < cols; x++) {
        var tx = x * w + (y % 2 ? w / 2 : 0), g = c.createLinearGradient(0, y * h, 0, y * h + h), k = 0.92 + r() * 0.1;
        g.addColorStop(0, T.shade(colour, k * 1.05)); g.addColorStop(1, T.shade(colour, k * 0.93));
        c.fillStyle = g; c.fillRect(tx + 3, y * h + 3, w - 6, h - 6);
      }
    });
  }
  // The front of a building, in three layers that line up: "wall" is the painted wall with its
  // window glass and sills; "gaps" says where the glass is (white), so that only the windows are
  // see-through; "rooms" is what you see through them, some lit and some dark.
  function windowsTex(seed, wall, lit, share, part) {
    return tex(512, 1, 1, function (c, s) {
      var r = rnd(seed); c.fillStyle = part === "gaps" || part === "rooms" ? "#000000" : wall; c.fillRect(0, 0, s, s);
      for (var y = 0; y < 8; y++) for (var x = 0; x < 6; x++) {
        var on = r() < share, wx = x * 85 + 22, wy = y * 64 + 14;
        if (part === "gaps") { c.fillStyle = "#ffffff"; c.fillRect(wx, wy, 44, 38); continue; }
        if (part === "rooms") {
          c.fillStyle = on ? lit : "#0b0f18"; c.fillRect(wx - 6, wy - 6, 56, 50);
          if (on) { c.fillStyle = "rgba(90,50,20,0.45)"; c.fillRect(wx - 6, wy + 26, 56, 18); c.fillStyle = "rgba(255,255,255,0.35)"; c.fillRect(wx + 6 + (x * 7 + y * 5) % 22, wy - 2, 10, 14); }      // furniture below, a lamp or a picture above
          continue;
        }
        c.fillStyle = "#e9edf2"; c.fillRect(wx - 3, wy - 3, 50, 44);                                   // the window frame
        c.fillStyle = "#7f9bb5"; c.fillRect(wx, wy, 44, 38);                                            // the glass
        c.fillStyle = "#e9edf2"; c.fillRect(wx + 21, wy, 2, 38);
        c.fillStyle = "rgba(255,255,255,0.7)"; c.fillRect(x * 85 + 16, y * 64 + 52, 56, 5);          // snow on the sill
      }
    }, part === "gaps");
  }
  // A wall finish with a hard clear coat over it: it catches the light and mirrors the sky a little.
  function coated(colour, rough, more) {
    var o = { color: colour, roughness: rough, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.12, envMapIntensity: 0.9 }, k;
    for (k in (more || {})) o[k] = more[k];
    return new THREE.MeshPhysicalMaterial(o);
  }
  // Window glass you can see through: almost all the light goes through, and the sky shines on it.
  function pane() { return new THREE.MeshPhysicalMaterial({ color: 0xd8ecf6, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, transmission: 0.88, transparent: true, envMapIntensity: 2.2 }); }
  function skyTex(stops) { var t = tex(512, 1, 1, function (c, s) { c.fillStyle = T.grad(c, 0, 0, 0, s, stops); c.fillRect(0, 0, s, s); }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }

  // The usual material. Anything hard (wood, paint, glazed pots, stone, metal) gets a clear coat over
  // its own colour, as on the cars in Drive around, and mirrors the sky. Cloth, plaster and snow
  // (roughness 0.9 and over) stay matt, and so does anything you can see through this way.
  function std(colour, rough, metal, more) {
    var r = rough === undefined ? 0.8 : rough, o = { color: colour, roughness: r, metalness: metal || 0, envMapIntensity: metal ? 1 : 0.3 }, k;
    for (k in (more || {})) o[k] = more[k];
    if (r >= 0.9 || o.transparent || o.emissiveMap) return new THREE.MeshStandardMaterial(o);
    // (Wood and tiles with a grain get a satin coat: a broad soft sheen, not a hard glint of the sun.)
    if (o.clearcoat === undefined) { o.clearcoat = o.map ? 0.45 : 0.6; o.clearcoatRoughness = o.map ? 0.34 : 0.1; if (!metal && !(more && more.envMapIntensity !== undefined)) o.envMapIntensity = 0.4; }
    return new THREE.MeshPhysicalMaterial(o);
  }
  // Glass you look through: a drinking glass, a lantern, the rail of a balcony. tint: its colour; through: how much light passes.
  function clear(tint, through, shine) { return new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, transmission: through, transparent: true, depthWrite: false, envMapIntensity: shine || 0.8 }); }
  // Things outdoors: lawns, leaves, sand, paving, snow with a frozen crust. They are glossy with
  // dew, rain or ice, so the land outside mirrors the sky the way the room mirrors its window.
  function outdoors(colour, rough, more) {
    var o = { color: colour, roughness: rough, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.16, envMapIntensity: 0.5 }, k;
    for (k in (more || {})) o[k] = more[k];
    return new THREE.MeshPhysicalMaterial(o);
  }
  function add(scene, geo, mat, x, y, z, shadow) {
    var m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    if (shadow !== false) { m.castShadow = true; m.receiveShadow = true; }
    scene.add(m); return m;
  }
  function box(scene, w, h, d, mat, x, y, z, shadow) { return add(scene, new THREE.BoxGeometry(w, h, d), mat, x, y, z, shadow); }
  function cyl(scene, r1, r2, h, mat, x, y, z, shadow) { return add(scene, new THREE.CylinderGeometry(r1, r2, h, 40), mat, x, y, z, shadow); }
  function ball(scene, r, mat, x, y, z, shadow) { return add(scene, new THREE.SphereGeometry(r, 32, 20), mat, x, y, z, shadow); }
  function lumpy(w, d, seg, seed, height) {                // a sheet with soft hills in it: snow, a duvet, the sea
    var g = new THREE.PlaneGeometry(w, d, seg, seg), p = g.attributes.position, r = rnd(seed), a = r() * 9, b = r() * 9;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i);
      p.setZ(i, height * (Math.sin(x * 0.11 + a) * Math.cos(y * 0.09 + b) * 0.6 + Math.sin(x * 0.27 + y * 0.21 + a) * 0.3 + Math.sin(x * 0.6 - y * 0.5) * 0.1));
    }
    g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g;
  }

  // ---- Things to put in a room
  function table(scene, mat, halfW) {                      // its top is at height 0; you sit at the near edge
    box(scene, halfW * 2, 6, 216, mat, 0, -3, -17);
    box(scene, halfW * 2 - 16, 14, 200, mat, 0, -13, -17);
  }
  function plant(scene, x, y, z, size, seed, greens, potColour) {
    var r = rnd(seed);
    cyl(scene, size * 0.3, size * 0.22, size * 0.5, std(potColour || 0xb5623c, 0.75), x, y + size * 0.25, z);
    cyl(scene, size * 0.27, size * 0.27, 1, std(0x2e2118, 1), x, y + size * 0.49, z);
    for (var i = 0; i < 40; i++) {
      var pivot = new THREE.Object3D(), len = size * (0.55 + r() * 0.7);
      var leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), std(greens[i % greens.length], 0.55));
      leaf.scale.set(len / 2, size * 0.018, len * 0.17); leaf.position.x = len / 2; leaf.castShadow = leaf.receiveShadow = true;
      pivot.add(leaf); pivot.position.set(x, y + size * 0.5, z); pivot.rotation.y = r() * Math.PI * 2; pivot.rotation.z = 0.25 + r() * 1.1;
      scene.add(pivot);
    }
  }
  function mug(scene, x, z, colour, drink) {
    cyl(scene, 5.2, 4.6, 10, std(colour, 0.25), x, 5, z);
    cyl(scene, 4.6, 4.6, 0.6, std(drink, 0.3), x, 9.4, z);
    var h = add(scene, new THREE.TorusGeometry(3.2, 0.9, 12, 24), std(colour, 0.25), x + 5.6, 5, z); h.rotation.y = 0;
  }
  function jar(scene, x, z, r, h, glass, inside, lid) {
    cyl(scene, r * 0.86, r * 0.86, h * 0.7, std(inside, 0.9), x, h * 0.36, z);
    cyl(scene, r, r, h, clear(glass, 0.86, 1), x, h / 2, z, false);      // the jar itself is real glass
    cyl(scene, r * 1.04, r * 1.04, h * 0.14, std(lid, 0.45, 0.5), x, h * 1.05, z);
  }
  function books(scene, x, z, turn) {
    [[0x355c7d, 22, 3.4], [0xc06c84, 20, 2.6], [0xf8b195, 21, 3]].reduce(function (y, b, i) {
      var cover = box(scene, b[1], b[2], 15, std(b[0], 0.7), x, y + b[2] / 2, z), pages = box(scene, b[1] - 1, b[2] - 0.8, 15.4, std(0xf3eee2, 0.95), x + 0.6, y + b[2] / 2, z);
      cover.rotation.y = pages.rotation.y = turn + i * 0.12; return y + b[2];
    }, 0);
  }
  function lamp(scene, x, z, aimX, aimZ, colour, power) {  // a desk lamp that really lights the desk
    var metal = std(0x23252b, 0.35, 0.8);
    cyl(scene, 8, 9, 2, metal, x, 1, z);
    var arm = cyl(scene, 0.9, 0.9, 46, metal, x + 4, 22, z); arm.rotation.z = -0.18;
    var shade = add(scene, new THREE.CylinderGeometry(4, 10, 12, 40, 1, true), std(0x2b2e36, 0.4, 0.7, { side: THREE.DoubleSide }), x + 10, 44, z + 2); shade.rotation.z = 0.5;
    ball(scene, 2.6, new THREE.MeshBasicMaterial({ color: 0xfff1cf }), x + 11.5, 41.5, z + 2, false);
    var spot = new THREE.SpotLight(colour, power, 420, 0.95, 0.75, 1.2); spot.position.set(x + 11.5, 41, z + 2);
    spot.target.position.set(aimX, 0, aimZ); spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -0.0006; spot.shadow.radius = 4;
    scene.add(spot); scene.add(spot.target);
  }
  // The wall behind the desk, built round a window so that sunlight really comes through the hole.
  function wall(scene, mat, win, frameMat) {
    var Z = -131, top = 260, left = -420, right = 420, bottom = -120;
    box(scene, right - left, win.y0 - bottom, 8, mat, 0, (win.y0 + bottom) / 2, Z);
    box(scene, right - left, top - win.y1, 8, mat, 0, (top + win.y1) / 2, Z);
    box(scene, win.x0 - left, win.y1 - win.y0, 8, mat, (win.x0 + left) / 2, (win.y0 + win.y1) / 2, Z);
    box(scene, right - win.x1, win.y1 - win.y0, 8, mat, (win.x1 + right) / 2, (win.y0 + win.y1) / 2, Z);
    var w = win.x1 - win.x0, h = win.y1 - win.y0, cx = (win.x0 + win.x1) / 2, cy = (win.y0 + win.y1) / 2;
    box(scene, w + 8, 4, 12, frameMat, cx, win.y0 + 2, Z); box(scene, w + 8, 4, 12, frameMat, cx, win.y1 - 2, Z);
    box(scene, 4, h, 12, frameMat, win.x0 + 2, cy, Z); box(scene, 4, h, 12, frameMat, win.x1 - 2, cy, Z);
    box(scene, 3, h, 6, frameMat, cx, cy, Z); box(scene, w, 3, 6, frameMat, cx, win.y0 + 44, Z);
    box(scene, w + 20, 3, 22, frameMat, cx, win.y0 - 1.5, Z + 8);                                     // the sill
    add(scene, new THREE.PlaneGeometry(w, h), clear(0xe6f3fb, 0.95, 0.35), cx, cy, Z, false);      // the glass: you see the garden through it, and the sky shines on it
    return Z;
  }
  function curtain(scene, x, colour, opacity) {
    var g = new THREE.PlaneGeometry(46, 250, 60, 1), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 0.95) * 3.2 + Math.sin(p.getX(i) * 0.31) * 2);
    g.computeVertexNormals();
    var m = add(scene, g, std(colour, 1, 0, { side: THREE.DoubleSide, transparent: opacity < 1, opacity: opacity }), x, 120, -121, false); m.receiveShadow = true;
  }
  function tree(scene, x, y, z, size, leaf, seed) {
    var r = rnd(seed); cyl(scene, size * 0.08, size * 0.11, size, outdoors(0x5a4030, 0.7, { clearcoat: 0.5 }), x, y + size / 2, z, false);
    for (var i = 0; i < 9; i++) ball(scene, size * (0.3 + r() * 0.22), outdoors(leaf[i % leaf.length], 0.5, { envMapIntensity: 0.28 }), x + (r() - 0.5) * size * 0.7, y + size * (0.85 + r() * 0.5), z + (r() - 0.5) * size * 0.7, false);
  }
  // A house across the way: clear-coated painted walls, a glazed tile roof, and three windows of
  // real glass in white frames. Behind each pane is the room: dim by day, lit ("glow") at night.
  function house(scene, x, y, z, w, h, d, wallC, roofC, glow) {
    box(scene, w, h, d, coated(wallC, 0.5), x, y + h / 2, z, false);
    var roof = add(scene, new THREE.CylinderGeometry(0.01, w * 0.78, h * 0.5, 4), coated(roofC, 0.4), x, y + h * 1.25, z, false); roof.rotation.y = Math.PI / 4; roof.scale.z = d / w;
    var trim = std(0xf4f2ec, 0.5), f = z + d / 2;
    for (var i = 0; i < 3; i++) {
      var wx = x - w * 0.28 + i * w * 0.28, wy = y + h * 0.55, ww = w * 0.15, wh = h * 0.24;
      box(scene, ww + 8, wh + 8, 3, trim, wx, wy, f + 1.5, false);                                                             // the frame
      add(scene, new THREE.PlaneGeometry(ww, wh), glow ? new THREE.MeshBasicMaterial({ color: glow }) : std(0x39444f, 0.9), wx, wy, f + 3.2, false);      // the room inside
      if (!glow) add(scene, new THREE.PlaneGeometry(ww * 0.3, wh), std(0xe9e2d2, 0.9), wx - ww * 0.35, wy, f + 3.4, false);  // a curtain drawn to one side
      add(scene, new THREE.PlaneGeometry(ww, wh), pane(), wx, wy, f + 4.4, false);                                            // the glass
      box(scene, 2, wh, 2, trim, wx, wy, f + 4.8, false);
    }
  }
  function sunLight(scene, colour, power, x, y, z) {
    var sun = new THREE.DirectionalLight(colour, power); sun.position.set(x, y, z); sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; sun.shadow.radius = 3;
    var c = sun.shadow.camera; c.left = -300; c.right = 300; c.top = 300; c.bottom = -300; c.near = 10; c.far = 1600;
    scene.add(sun); scene.add(sun.target); return sun;
  }
  function bed(scene, cover, pillowA, pillowB, seed) {     // beside the desk: you see its corner
    box(scene, 150, 46, 260, std(0xe9e4da, 0.95), 190, -58, -6);
    var duvet = add(scene, lumpy(156, 190, 60, seed, 5), cover, 190, -31, 34);
    duvet.receiveShadow = true;
    var p1 = ball(scene, 1, pillowA, 150, -26, -98); p1.scale.set(34, 9, 22); p1.rotation.y = 0.15;
    var p2 = ball(scene, 1, pillowB, 214, -26, -100); p2.scale.set(34, 9, 22);
    box(scene, 160, 110, 8, std(0x8a6a4c, 0.6), 190, -20, -123);
  }
  function balcony(scene, floorMat) { box(scene, 900, 10, 420, floorMat, 0, -125, -10); }

  // ---- The five places
  var BUILD = {
    "home": function (scene, look) {                      // a kitchen: tiled wall, window, oak worktop
      look.sky = [[0, "#9fcdf2"], [1, "#e6f3fb"]]; look.exposure = 1.0;
      var oak = std(0xffffff, 0.42, 0, { map: woodTex({ base: "#c9a36f", vary: 0.16, board: 56, seed: 21, gap: "rgba(70,40,14,0.35)" }, 2, 1) });
      oak.bumpMap = oak.map; oak.bumpScale = 0.25; table(scene, oak, 420);
      var tiles = std(0xffffff, 0.16, 0, { map: tileTex("#f1ede2", "#b9b2a2", 8, 16, 4) }); tiles.map.repeat.set(6, 3); tiles.bumpMap = tiles.map; tiles.bumpScale = 0.5;
      wall(scene, tiles, { x0: -96, x1: -6, y0: 14, y1: 150 }, std(0xf4f2ec, 0.4));
      box(scene, 3000, 4, 3000, outdoors(0x74a860, 0.48), 0, -420, -1700, false);                           // the garden outside: a lawn wet with dew
      tree(scene, -160, -420, -900, 300, [0x3d8a45, 0x57a55a, 0x2f7438], 3); tree(scene, 40, -420, -1300, 360, [0x4c9a50, 0x327a3c], 5); tree(scene, -380, -420, -1500, 380, [0x3d8a45, 0x61ad5f], 9);
      house(scene, -220, -420, -2000, 420, 300, 300, 0xe8dcc6, 0xa5533a);
      scene.add(new THREE.HemisphereLight(0xfff4e0, 0x8a7a66, 0.34));
      sunLight(scene, 0xfff0d2, 1.5, -260, 330, -520);
      var fill = new THREE.PointLight(0xfff2dd, 0.45, 900, 1.2); fill.position.set(20, 170, 170); scene.add(fill);
      var pendant = new THREE.PointLight(0xffd9a0, 0.7, 700, 1.5); pendant.position.set(40, 170, 20); scene.add(pendant);
      jar(scene, 30, -108, 8, 22, 0xcfe6e4, 0xe8d7a8, 0xa9865c); jar(scene, 52, -104, 7, 17, 0xcfe6e4, 0x9a5a34, 0xa9865c); jar(scene, 70, -110, 9, 26, 0xcfe6e4, 0xf2ead8, 0xa9865c);
      var pts = [[0.1, 0], [11, 0], [11.6, 2], [10.4, 16], [8.4, 23], [6, 25.4], [0.1, 26]].map(function (p) { return new THREE.Vector2(p[0], p[1]); });   // a steel kettle
      add(scene, new THREE.LatheGeometry(pts, 48), std(0xdfe3e8, 0.14, 1, { envMapIntensity: 1.2 }), 112, 0, -98);
      var handle = add(scene, new THREE.TorusGeometry(9, 1.2, 12, 32, Math.PI), std(0x1d1f24, 0.5), 112, 25, -98);
      var spout = cyl(scene, 1.6, 2.6, 12, std(0xdfe3e8, 0.14, 1), 124, 17, -98); spout.rotation.z = -0.9; handle.rotation.y = 0;
      var board = box(scene, 44, 62, 3, std(0xffffff, 0.6, 0, { map: woodTex({ base: "#b98a58", vary: 0.2, board: 90, seed: 3, down: true }, 1, 1) }), -140, 29, -118); board.rotation.x = -0.16;
      plant(scene, -52, 0, -104, 24, 11, [0x2f6b3a, 0x3f8a4a, 0x57a05a], 0xe9e4d8);
      mug(scene, -112, -70, 0xf3efe6, 0x4a2b1a);
      var lemon = std(0xf3cf3a, 0.5); ball(scene, 5.5, lemon, 150, 5.5, -70); ball(scene, 5.2, lemon, 160, 5.2, -80); ball(scene, 5.4, std(0xe08a2c, 0.5), 149, 5.4, -84);
    },
    "balcony-summer": function (scene, look) {            // high above a beach, hard sun, glass rail
      look.sky = [[0, "#3f8fdc"], [0.55, "#a7d6f5"], [1, "#e3f3fb"]]; look.exposure = 1.05; look.fog = [0x9fd0ee, 3500, 16000];
      var teak = std(0xffffff, 0.5, 0, { map: woodTex({ base: "#b88755", vary: 0.2, board: 38, seed: 9, down: true, gap: "rgba(30,16,4,0.8)" }, 1, 1) });
      teak.bumpMap = teak.map; teak.bumpScale = 0.6; table(scene, teak, 112);
      var stone = std(0xffffff, 0.7, 0, { map: tileTex("#d9cdb8", "#9c917f", 6, 6, 8) }); stone.map.repeat.set(5, 3); balcony(scene, stone);
      var steel = std(0xe9edf0, 0.25, 0.9);
      box(scene, 900, 5, 7, steel, 0, 26, -180); box(scene, 900, 5, 7, steel, 0, -112, -180);
      for (var p = -4; p <= 4; p++) box(scene, 5, 140, 5, steel, p * 104, -45, -180);
      add(scene, new THREE.PlaneGeometry(900, 132), clear(0xcfeaf2, 0.9, 0.7), 0, -44, -180, false);      // the rail is a sheet of real glass
      box(scene, 9000, 4, 1500, outdoors(0xffffff, 0.62, { map: speckle(5, "#d9c69a", "#f6ebcd", 9000, 30, 6, "#ead9b2"), clearcoat: 0.55, envMapIntensity: 0.4 }), 0, -900, -1650, false);   // the beach: damp sand that shines a little
      box(scene, 9000, 4.4, 260, outdoors(0xd9c49a, 0.22, { clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1 }), 0, -900, -2280, false);     // the wet strip the waves have just left: it mirrors the sky
      var sea = add(scene, lumpy(14000, 9000, 180, 4, 9), outdoors(0x1272a8, 0.1, { metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.95 }), 0, -902, -6900, false);
      box(scene, 9000, 3, 60, std(0xffffff, 0.9), 0, -899, -2400, false);                                    // foam where the sea meets the sand
      box(scene, 9000, 4, 160, outdoors(0x6f7379, 0.32, { envMapIntensity: 0.6 }), 0, -896, -1040, false);    // the promenade: polished stone
      var r = rnd(6), parasols = [0xe94f37, 0xf6c445, 0x2e86ab, 0xffffff, 0xf08a5d];
      for (var i = 0; i < 26; i++) { var px = (r() - 0.5) * 2600, pz = -1300 - r() * 900; cyl(scene, 0.1, 46, 16, outdoors(parasols[i % 5], 0.5), px, -850, pz, false); box(scene, 50, 4, 22, std(parasols[(i + 2) % 5], 0.9), px + 40, -894, pz + 20, false); }
      for (var t = 0; t < 9; t++) {                                                                           // palms along the promenade
        var tx = -1200 + t * 300 + r() * 80; cyl(scene, 6, 9, 230, std(0x8a6d4e, 1), tx, -785, -1100, false);
        for (var f = 0; f < 9; f++) { var fr = ball(scene, 1, outdoors(0x3f8f43, 0.45), tx + Math.cos(f * 0.7) * 44, -672, -1100 + Math.sin(f * 0.7) * 44, false); fr.scale.set(52, 4, 13); fr.rotation.y = -f * 0.7; fr.rotation.z = -0.35; }
      }
      for (var s = 0; s < 5; s++) { var sx = -1500 + s * 700 + r() * 300, sz = -3600 - r() * 2600; box(scene, 70, 14, 22, std(0xffffff, 0.5), sx, -894, sz, false); add(scene, new THREE.ConeGeometry(30, 110, 3), std(0xffffff, 0.8), sx, -830, sz, false); }
      scene.add(new THREE.HemisphereLight(0xcfe8ff, 0xc8b48a, 0.41));
      sunLight(scene, 0xfff3d6, 1.9, 240, 420, -330);
      plant(scene, -190, -120, -120, 70, 17, [0x2c7a3d, 0x49a554, 0x6cc06a]); plant(scene, 196, -120, -110, 60, 29, [0x3c8a52, 0x7cc47a, 0x2f6f3f], 0xe6e0d2);
      cyl(scene, 5, 4, 15, clear(0xe8f4f6, 0.9, 1.2), -84, 7.5, -100, false);      // a glass of lemonade
      cyl(scene, 4.5, 3.7, 11, std(0xf4d35e, 0.2, 0, { transparent: true, opacity: 0.85 }), -84, 5.8, -100);
      var straw = cyl(scene, 0.5, 0.5, 22, std(0xe94f37, 0.5), -82, 12, -100); straw.rotation.z = 0.3;
      var hat = cyl(scene, 13, 14, 7, std(0xe2c58e, 0.9), 78, 3.5, -96); cyl(scene, 26, 26, 0.8, std(0xe2c58e, 0.9), 78, 0.4, -96); hat.castShadow = true;   // a sun hat
    },
    "balcony-winter": function (scene, look) {            // eight in the evening, downtown: low streets full of lights
      look.sky = [[0, "#070b1c"], [0.6, "#141a36"], [1, "#3a2f48"]]; look.exposure = 1.1; look.fog = [0x1a1f3c, 2200, 9000];
      var dark = std(0xffffff, 0.6, 0, { map: woodTex({ base: "#5d4a3e", vary: 0.16, board: 38, seed: 31, down: true, gap: "rgba(10,8,8,0.8)" }, 1, 1) });
      dark.bumpMap = dark.map; dark.bumpScale = 0.6; table(scene, dark, 112);
      var snow = std(0xf3f7ff, 0.85, 0, { bumpMap: speckle(9, "#606060", "#a0a0a0", 12000, 3, 3), bumpScale: 0.4 });
      balcony(scene, snow);
      var iron = std(0x23262e, 0.5, 0.7);
      box(scene, 900, 6, 6, iron, 0, 26, -180); box(scene, 900, 4, 4, iron, 0, -108, -180);
      for (var p = -30; p <= 30; p++) box(scene, 2.4, 136, 2.4, iron, p * 15, -42, -180);
      var cap = add(scene, lumpy(900, 12, 40, 3, 1.2), snow, 0, 31, -180); cap.scale.z = 1;                 // snow along the rail
      [[-78, -98, 60, 44, 13], [84, -104, 50, 36, 11], [-96, 60, 40, 60, 9], [100, 56, 34, 70, 9], [0, -116, 80, 14, 6]].forEach(function (m, i) {   // drifts on the table
        var d = ball(scene, 1, snow, m[0], 0, m[1]); d.scale.set(m[2] / 2, m[4], m[3] / 2);
        var d2 = ball(scene, 1, snow, m[0] + 9, 0, m[1] + 7); d2.scale.set(m[2] / 3, m[4] * 0.7, m[3] / 3);
      });
      var crust = outdoors(0xf3f7ff, 0.42, { clearcoat: 0.9, clearcoatRoughness: 0.2, envMapIntensity: 0.8 }), wet = outdoors(0x23262e, 0.2, { clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.3 });      // snow with a frozen crust; wet black streets that mirror the lights
      box(scene, 12000, 4, 9000, crust, 0, -900, -4000, false);                                            // the ground far below
      box(scene, 12000, 3, 190, wet, 0, -897, -1500, false);
      var r = rnd(12), walls = ["#3a3f55", "#4a4048", "#454b60", "#56483f", "#3f4558"], lamp = function (c) { return new THREE.MeshBasicMaterial({ color: c }); };
      // Blocks of low buildings, two to four floors, row behind row, with streets between them.
      for (var row = 0; row < 5; row++) {
        var bz = -1750 - row * 620;
        box(scene, 12000, 3, 190, wet, 0, -897, bz + 330, false);                                           // the street in front of this row
        for (var b = -9; b <= 9; b++) {
          var w = 250 + r() * 160, h = 150 + r() * 190, bx = b * 330 + r() * 50;
          // Each block is a clear-coated shell whose windows are real glass, round a core of rooms: you see the lit rooms through the panes.
          var seedB = 20 + row * 19 + b, litB = ["#ffcf7a", "#ffe2a8", "#ffd9c0"][(b + 9) % 3], wallB = walls[(b + 9 + row) % 5];
          var face = windowsTex(seedB, wallB, litB, 0.62, "wall"), gaps = windowsTex(seedB, wallB, litB, 0.62, "gaps"), rooms = windowsTex(seedB, wallB, litB, 0.62, "rooms");
          face.repeat.set(1, h / 420); gaps.repeat.set(1, h / 420); rooms.repeat.set(1, h / 420);
          box(scene, w - 10, h - 2, 290, std(0x000000, 0.9, 0, { emissiveMap: rooms, emissive: 0xffffff, emissiveIntensity: 1.0 }), bx, -900 + h / 2, bz, false);
          box(scene, w, h, 300, coated(0xffffff, 0.38, { map: face, transmission: 0.9, transmissionMap: gaps, transparent: true, envMapIntensity: 1.5 }), bx, -900 + h / 2, bz, false);
          box(scene, w + 12, 10, 312, snow, bx, -900 + h + 5, bz, false);
          var shop = [0xffb347, 0xff6f91, 0x6fd3ff, 0xfff1a8, 0x9dffb0][(b + 9 + row * 2) % 5];                // a lit shop front and its sign
          box(scene, w * 0.8, 46, 4, lamp(shop), bx, -872, bz + 152, false);
          if (row < 2) look.glows.push([bx, -872, bz + 152, 12, ["255,179,71", "255,111,145", "111,211,255", "255,241,168", "157,255,176"][(b + 9 + row * 2) % 5]]);
        }
        for (var l = -14; l <= 14; l++) {                                                                    // street lamps
          var lx = l * 210 + 60; cyl(scene, 3, 3, 120, iron, lx, -840, bz + 250, false); ball(scene, 10, lamp(0xffd18a), lx, -776, bz + 250, false);
          if (row < 2) look.glows.push([lx, -776, bz + 250, 8, "255,200,120"]);
        }
        for (var c = -10; c <= 10; c++) {                                                                     // cars, headlights one way and tail lights the other
          var cx = c * 270 + r() * 160, away = c % 2 === 0, cz = bz + (away ? 300 : 360);
          box(scene, 90, 28, 42, outdoors([0x8a2f2f, 0x2f4a6a, 0x3a3a3a, 0xd9d9d9][(c + 10) % 4], 0.4, { metalness: 0.22, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1 }), cx, -882, cz, false);      // lacquered, like the cars in Drive around
          box(scene, 6, 8, 36, lamp(away ? 0xff3b30 : 0xfff6d8), cx + (away ? -46 : 46), -884, cz, false);
        }
      }
      var lights = [];                                                                                         // a string of warm bulbs along the rail
      for (var q = 0; q <= 40; q++) {
        var qx = -330 + q * 16.5, qy = 20 - Math.pow((qx + 330) % 110 / 55 - 1, 2) * -8 - 8;
        lights.push(new THREE.Vector3(qx, qy + 1.5, -176)); ball(scene, 1.8, lamp(0xfff0c8), qx, qy, -176, false);
        look.glows.push([qx, qy, -176, 7, ["255,196,110", "255,160,120", "255,226,160"][q % 3]]);
      }
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(lights), new THREE.LineBasicMaterial({ color: 0x0c0d12 })));
      var string = new THREE.PointLight(0xffc27a, 0.8, 420, 1.3); string.position.set(0, 30, -150); scene.add(string);
      scene.add(new THREE.HemisphereLight(0x4a5a94, 0x3a2c30, 0.3));                                    // night, with the city's glow from below
      sunLight(scene, 0x8fa4e8, 0.28, -200, 380, -260);
      var room = new THREE.PointLight(0xffb070, 1.5, 900, 1.4); room.position.set(30, 130, 230); scene.add(room);     // warm light from the room behind you
      mug(scene, -72, -64, 0xb03a2e, 0x3a2114);
      cyl(scene, 6, 6, 14, clear(0xdfe6ee, 0.88, 1), 70, 7, -66, false);            // a candle lantern
      cyl(scene, 3, 3, 7, std(0xf6efe0, 0.6), 70, 3.5, -66); ball(scene, 1.5, new THREE.MeshBasicMaterial({ color: 0xffd27a }), 70, 9, -66, false);
      var flame = new THREE.PointLight(0xffa64d, 0.9, 150, 1.6); flame.position.set(70, 10, -66); scene.add(flame); look.glows.push([70, 9, -66, 16, "255,190,110"]);
    },
    "bedroom-summer": function (scene, look) {            // morning sun through the window onto a white desk
      look.sky = [[0, "#7dbdf0"], [1, "#dff0fb"]]; look.exposure = 1.0;
      var desk = std(0xf4f2ec, 0.35, 0, { bumpMap: speckle(8, "#707070", "#909090", 5000, 4, 4), bumpScale: 0.06 }); table(scene, desk, 108);
      var plaster = std(0xc9d8c5, 0.95, 0, { bumpMap: speckle(2, "#606060", "#a0a0a0", 14000, 4, 2), bumpScale: 0.3 });
      wall(scene, plaster, { x0: -74, x1: 74, y0: 12, y1: 170 }, std(0xf7f6f0, 0.4));
      box(scene, 900, 6, 600, std(0xffffff, 0.55, 0, { map: woodTex({ base: "#c8a47a", vary: 0.14, board: 30, seed: 2, down: true }, 3, 2) }), 0, -123, 100);   // floorboards
      box(scene, 4000, 4, 4000, outdoors(0x7fb565, 0.48), 0, -420, -2200, false);                           // the lawn, wet with dew
      var greens = [0x3d8a45, 0x57a55a, 0x2f7438, 0x6ab862];
      tree(scene, -200, -420, -800, 330, greens, 3); tree(scene, 180, -420, -1000, 380, greens, 7); tree(scene, -40, -420, -1500, 420, greens, 11); tree(scene, 420, -420, -1600, 400, greens, 13); tree(scene, -520, -420, -1300, 360, greens, 17);
      house(scene, 120, -420, -2100, 460, 320, 320, 0xefe4cf, 0xb0573c); house(scene, -640, -420, -2300, 420, 300, 300, 0xdfe6ea, 0x59636e);
      scene.add(new THREE.HemisphereLight(0xeaf4ff, 0xb9a98c, 0.39));
      sunLight(scene, 0xfff0cc, 1.7, -110, 300, -470);
      var fill = new THREE.PointLight(0xfff2dd, 0.55, 900, 1.2); fill.position.set(20, 170, 170); scene.add(fill);   // daylight bouncing round the room
      curtain(scene, -96, 0xffffff, 0.8); curtain(scene, 96, 0xffffff, 0.8);
      bed(scene, std(0xf1ede4, 0.95, 0, { bumpMap: speckle(4, "#505050", "#b0b0b0", 16000, 3, 3), bumpScale: 0.5 }), std(0xffffff, 0.95), std(0xf2c9b1, 0.95), 5);
      plant(scene, -168, -120, -96, 86, 23, [0x2f7a3c, 0x4c9c55, 0x6fbf6e], 0xe9e4d8);
      books(scene, -74, -92, 0.2); plant(scene, 76, 0, -100, 22, 31, [0x3f8a4a, 0x6fbf6e], 0xdc8a5a);
      cyl(scene, 5.4, 5, 13, std(0x5b8fb9, 0.4), -34, 6.5, -108);                                           // a pot of pencils
      [0xe94f37, 0xf6c445, 0x2e86ab, 0x3fa35a].forEach(function (c, i) { var pc = cyl(scene, 0.6, 0.6, 19, std(c, 0.5), -36 + i * 1.6, 12, -108 + (i % 2)); pc.rotation.z = (i - 1.5) * 0.12; });
    },
    "bedroom-winter": function (scene, look) {            // a snowy night: lamp, frost, string lights
      look.sky = [[0, "#0b1530"], [1, "#24365e"]]; look.exposure = 1.05; look.fog = [0x1a2748, 1200, 5000];
      var walnut = std(0xffffff, 0.4, 0, { map: woodTex({ base: "#6a4630", vary: 0.18, board: 70, seed: 15, gap: "rgba(20,10,4,0.5)" }, 1, 1) });
      walnut.bumpMap = walnut.map; walnut.bumpScale = 0.3; table(scene, walnut, 108);
      var plaster = std(0x6b6078, 0.95, 0, { bumpMap: speckle(2, "#606060", "#a0a0a0", 14000, 4, 2), bumpScale: 0.3 });
      var Z = wall(scene, plaster, { x0: -74, x1: 74, y0: 12, y1: 170 }, std(0xe6e0d8, 0.45));
      box(scene, 900, 6, 600, std(0xffffff, 0.6, 0, { map: woodTex({ base: "#6f5038", vary: 0.14, board: 30, seed: 2, down: true }, 3, 2) }), 0, -123, 100);
      var snow = std(0xdfe8fb, 0.9);
      add(scene, lumpy(5000, 5000, 60, 8, 14), outdoors(0xdfe8fb, 0.42, { clearcoat: 0.9, clearcoatRoughness: 0.2, envMapIntensity: 0.8 }), 0, -420, -2700, false);      // snow with a frozen crust that catches the moon
      var sill = ball(scene, 1, snow, 0, 13, Z - 8, false); sill.scale.set(78, 5, 9);                        // snow on the sill outside
      house(scene, -260, -420, -1300, 420, 300, 320, 0x3c3f55, 0xe6edf8, 0xffc978); house(scene, 330, -420, -1700, 460, 330, 320, 0x45394a, 0xe6edf8, 0xffd08a); house(scene, -40, -420, -2500, 480, 320, 320, 0x353a52, 0xe6edf8, 0xffc060);
      for (var t = 0; t < 10; t++) add(scene, new THREE.ConeGeometry(90, 330, 9), outdoors(0xcfdaf0, 0.5), -900 + t * 200, -260, -900 - (t % 3) * 260, false);
      var frost = tex(512, 1, 1, function (c, s) {                                                           // frost creeping in from the corners of the glass
        var r = rnd(5); for (var i = 0; i < 900; i++) { var edge = r() < 0.5, x = edge ? (r() < 0.5 ? r() * r() * s * 0.5 : s - r() * r() * s * 0.5) : r() * s, y = edge ? r() * s : s - r() * r() * s * 0.5; T.glow(c, x, y, 6 + r() * 16, "232,241,255", 0.2); }
      });
      add(scene, new THREE.PlaneGeometry(148, 158), new THREE.MeshBasicMaterial({ map: frost, transparent: true, opacity: 0.4, depthWrite: false }), 0, 91, Z + 1, false);
      scene.add(new THREE.HemisphereLight(0x5a6ea8, 0x2a2233, 0.23));
      sunLight(scene, 0x8fa8ff, 0.4, 160, 300, -420);                                                       // moonlight
      lamp(scene, -84, -96, -30, -20, 0xffc680, 1.9); look.glows.push([-72.5, 41.5, -94, 26, "255,214,150"]);
      curtain(scene, -112, 0x8c3f45, 1); curtain(scene, 112, 0x8c3f45, 1);
      bed(scene, std(0x9c4a48, 0.95, 0, { bumpMap: speckle(4, "#404040", "#c0c0c0", 20000, 5, 5), bumpScale: 0.9 }), std(0xf1e9df, 0.95), std(0xd8c7b5, 0.95), 9);
      mug(scene, 80, -84, 0xf3efe6, 0x3a2114); books(scene, 54, -108, -0.15);
      var bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8 }), wire = [];                               // string lights draped along the wall
      for (var i = 0; i <= 26; i++) {
        var x = -200 + i * (400 / 26), sag = Math.pow(((x + 200) % 100) / 50 - 1, 2), y = 44 + sag * 9;
        wire.push(new THREE.Vector3(x, y + 1.5, Z + 5));
        ball(scene, 1.5, bulbMat, x, y, Z + 5.5, false); look.bulbs.push([x, y, Z + 5.5]);
      }
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: 0x15121a })));
      var fairy = new THREE.PointLight(0xffc27a, 0.5, 300, 1.4); fairy.position.set(60, 40, -110); scene.add(fairy);
    }
  };

  window.SlimeRooms = {
    ready: function () { return !!window.THREE && (!window.Only3D || window.Only3D.canTry("rooms")) && !!(window.SlimeScenes && window.SlimeScenes.tools); },
    has: function (id) { return !!BUILD[id]; },
    // Photographs the place onto the canvas "out" (pxW by pxH pixels). W, H: the game's own size.
    // Gives back where things ended up on the picture, for the moving extras, or null if 3D failed.
    // view "front": standing back and looking across the table at the room, for a backdrop.
    shoot: function (out, id, pxW, pxH, W, H, view) {
      if (!this.ready() || !BUILD[id]) return null;
      T = window.SlimeScenes.tools;
      var scene = null, env = null, pmrem = null, envScene = null;
      try {
        if (gl && gl.getContext().isContextLost()) gl = null;      // the browser took the graphics away: start again with new ones
        if (!gl) {
          gl = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
          gl.outputEncoding = THREE.sRGBEncoding; gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }
        var over = Math.max(1, Math.min(2, 3072 / Math.max(pxW, pxH)));   // photograph larger than needed, then shrink: smoother edges
        gl.setPixelRatio(1); gl.setSize(Math.round(pxW * over), Math.round(pxH * over), false);
        scene = new THREE.Scene();
        var look = { exposure: 1, sky: null, fog: null, bulbs: [], glows: [] };
        BUILD[id](scene, look);
        scene.background = skyTex(look.sky);
        if (look.fog) scene.fog = new THREE.Fog(look.fog[0], look.fog[1], look.fog[2]);
        gl.toneMappingExposure = look.exposure;
        // So that shiny things have something to reflect: a small stand-in world, the sky above,
        // the ground colour below and one bright patch where the main light is.
        envScene = new THREE.Scene();
        var dome = tex(256, 1, 1, function (c, s) {
          var g = c.createLinearGradient(0, 0, 0, s); g.addColorStop(0, look.sky[0][1]); g.addColorStop(0.5, look.sky[look.sky.length - 1][1]); g.addColorStop(0.52, look.ground || "#8a7a66"); g.addColorStop(1, look.ground || "#5a4a3a");
          c.fillStyle = g; c.fillRect(0, 0, s, s);
        });
        dome.wrapS = dome.wrapT = THREE.ClampToEdgeWrapping;
        envScene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.MeshBasicMaterial({ map: dome, side: THREE.BackSide })));
        var bright = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 12), new THREE.MeshBasicMaterial({ color: look.lightColour || 0xffffff })); bright.position.set(-14, 22, -28); envScene.add(bright);
        pmrem = new THREE.PMREMGenerator(gl); env = pmrem.fromScene(envScene, 0.03); scene.environment = env.texture;   // so shiny things reflect the room
        var cam = new THREE.PerspectiveCamera(view === "stand" ? 74 : (view === "front" ? 58 : 70), pxW / pxH, 2, 14000);
        if (view === "stand") { cam.position.set(0, 118, 235); cam.lookAt(0, 92, -130); }      // standing in the room at eye height, looking straight across it
        else if (view === "front") { cam.position.set(0, 64, 150); cam.lookAt(0, 52, -130); } else { cam.position.set(0, 120, 95); cam.lookAt(0, 0, -17); }
        cam.updateMatrixWorld();
        gl.render(scene, cam);
        var c = out.getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingQuality = "high";
        c.drawImage(gl.domElement, 0, 0, pxW, pxH);
        // Colour grading: the photograph is laid softly over itself, which deepens the darks, lifts
        // the lights and makes the colours a little richer.
        c.save(); c.globalCompositeOperation = "soft-light"; c.globalAlpha = 0.26; c.drawImage(gl.domElement, 0, 0, pxW, pxH);
        // Then a wash of tone (warm from above and cool below by day, cool blue at night), and the corners eased darker.
        var night = id.indexOf("winter") > 0, tone = c.createLinearGradient(0, 0, 0, pxH);
        if (night) { tone.addColorStop(0, "rgba(126,146,226,0.16)"); tone.addColorStop(1, "rgba(18,22,58,0.2)"); }
        else { tone.addColorStop(0, "rgba(255,230,186,0.2)"); tone.addColorStop(0.55, "rgba(255,240,220,0.05)"); tone.addColorStop(1, "rgba(50,62,104,0.14)"); }
        c.globalAlpha = 1; c.fillStyle = tone; c.fillRect(0, 0, pxW, pxH);
        var rim = c.createRadialGradient(pxW / 2, pxH * 0.48, Math.min(pxW, pxH) * 0.4, pxW / 2, pxH * 0.5, Math.max(pxW, pxH) * 0.85);
        rim.addColorStop(0, "rgba(66,58,82,0)"); rim.addColorStop(1, "rgba(66,58,82,0.26)");
        c.globalCompositeOperation = "multiply"; c.fillStyle = rim; c.fillRect(0, 0, pxW, pxH);
        c.restore();
        var spot = function (p) { var v = new THREE.Vector3(p[0], p[1], p[2]).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H }; };
        var edge = spot([0, 0, -125]).y;
        if (window.Only3D) window.Only3D.good("rooms");
        return {
          edge: edge,
          bulbs: look.bulbs.map(function (b, i) { var s = spot(b); s.hue = ["255,196,110", "255,150,120", "255,226,160"][i % 3]; return s; }),
          glows: look.glows.map(function (g) { var s = spot(g); s.r = g[3]; s.hue = g[4]; return s; })
        };
      } catch (e) {                                        // not for good: the renderer is thrown away and the photograph is tried again shortly
        var old = gl; gl = null;
        if (window.Only3D) window.Only3D.fail("rooms", function () { if (old) { old.dispose(); if (old.forceContextLoss) old.forceContextLoss(); } });
        return null;
      }
      finally {                                            // the set is struck once the photograph is taken
        try {
          if (envScene) envScene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
          if (scene) scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); var m = o.material; if (m) { ["map", "bumpMap", "emissiveMap", "transmissionMap"].forEach(function (k) { if (m[k]) m[k].dispose(); }); m.dispose(); } });
          if (scene && scene.background && scene.background.dispose) scene.background.dispose();
          if (env) env.dispose(); if (pmrem) pmrem.dispose();
        } catch (e2) {}
      }
    }
  };
})();
