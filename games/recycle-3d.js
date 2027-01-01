// Recycle sort's recycling hall as a real 3D place, drawn with three.js.
//
// You stand in the hall and look at the back wall. The dispenser is in the middle (a long black slot in the
// wall, a clear box in front of it that the slot throws things into, and a red button over it) with five wheelie bins on
// each side, each under its own hanging sign. Surfaces have painted
// textures, the bins and the machine have a glossy clear coat that reflects the hall, the sealed
// floor mirrors what stands on it, and the sun through the roof lights casts real shadows.
// The last touch is a soft colour grade over the whole picture.
//
// Sizes are in game units, the same ones the flat drawing used: x runs along the wall (the
// machine is at 0), y is up from the floor and z comes towards you. Anything standing at z = 0,
// which is where the fronts of the bins are, shows at exactly the place the flat drawing put it:
// across the screen at 160 + (x - where you stand), and down the screen at 272 - y. So taps and
// the frames the game draws round the bins still land where they should.
//
// The game asks for one picture at a time: Recycle3D.get().draw(ctx, whatToShow). If three.js or
// WebGL is not there, get() gives null and the game draws itself flat.
(function () {
  var W = 320, H = 370, BASE = 272;
  var D = 280;              // how far you stand from the fronts of the bins
  var EYE = 150;            // how high your eyes are
  var WALL_Z = -86;         // the back wall
  var HALL = 720;           // the end walls are this far to each side
  var one = null, failed = false;

  function rnd(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  var FONT = "'Atkinson Hyperlegible', Arial, sans-serif", EMOJI = "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";

  // The mirror in the floor: the picture of the hall turned upside down, laid over the floor's own
  // colour. It is strongest where you look along the floor and weakest straight down.
  var SHINE = [
    "if (uOn > 0.0) {",
    "  vec2 suv = gl_FragCoord.xy / uRes, px = vec2(uBlur) / uRes;",
    "  vec3 rf = sRGBToLinear(texture2D(tMirror, suv)).rgb * 0.24",
    "    + sRGBToLinear(texture2D(tMirror, suv + px * vec2(1.0, 0.4))).rgb * 0.19 + sRGBToLinear(texture2D(tMirror, suv + px * vec2(-1.0, -0.4))).rgb * 0.19",
    "    + sRGBToLinear(texture2D(tMirror, suv + px * vec2(0.4, -1.0))).rgb * 0.19 + sRGBToLinear(texture2D(tMirror, suv + px * vec2(-0.4, 1.0))).rgb * 0.19;",
    "  float nv = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);",
    "  float f = clamp(uOn * uShine * (uStraight + (1.0 - uStraight) * pow(1.0 - nv, 3.0)), 0.0, 0.92);",
    "  gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - 0.7 * f) + rf * f;",
    "}"
  ].join("\n");

  function make(bins, binX) {
    var THREE = window.THREE;
    var gl = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    gl.outputEncoding = THREE.sRGBEncoding; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    var scene = new THREE.Scene(); scene.background = new THREE.Color(0x1d2327);
    var camera = new THREE.PerspectiveCamera(2 * Math.atan(H / 2 / D) * 180 / Math.PI, W / H, 8, 4000);
    var hemi = new THREE.HemisphereLight(0xf2f7ff, 0x8d9288, 0.7), sun = new THREE.DirectionalLight(0xfff1da, 0.62);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 1024); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.9; sun.shadow.radius = 2.5;
    sun.position.set(-170, 540, 330); sun.target.position.set(0, 0, -30);
    var sc = sun.shadow.camera; sc.left = -930; sc.right = 930; sc.top = 340; sc.bottom = -340; sc.near = 60; sc.far = 1500; sc.updateProjectionMatrix();
    scene.add(hemi, sun, sun.target);

    // ---- Textures, painted once on small canvases.
    function tex(w, h, paint, rx, ry) {
      var c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d"), w, h);
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
      if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry || rx); }
      return t;
    }
    function speck(c, w, h, r, n, tones, a0, a1, big) { for (var i = 0; i < n; i++) { c.fillStyle = "rgba(" + tones[Math.floor(r() * tones.length)] + "," + (a0 + r() * (a1 - a0)) + ")"; var s = 1 + r() * (big || 1.5); c.fillRect(r() * w, r() * h, s, s); } }
    function blot(c, x, y, rad, tone, a) { var g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, "rgba(" + tone + "," + a + ")"); g.addColorStop(1, "rgba(" + tone + ",0)"); c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    // Sealed concrete: fine grit, soft darker and lighter patches, a few hairline cracks.
    var floorTex = tex(512, 512, function (c, w, h) {
      var r = rnd(11); c.fillStyle = "#9fabab"; c.fillRect(0, 0, w, h);
      for (var i = 0; i < 46; i++) { var x = r() * w, y = r() * h, rad = 40 + r() * 110, tone = r() < 0.55 ? "70,84,88" : "214,224,222"; [[0, 0], [-w, 0], [0, -h], [-w, -h], [w, 0], [0, h]].forEach(function (o) { blot(c, x + o[0], y + o[1], rad, tone, 0.1); }); }
      speck(c, w, h, r, 9000, ["60,70,74", "228,236,234", "120,132,134"], 0.08, 0.28);
      c.strokeStyle = "rgba(52,62,66,0.3)"; c.lineWidth = 0.8;
      for (var k = 0; k < 5; k++) { var px = r() * w, py = r() * h; c.beginPath(); c.moveTo(px, py); for (var j = 0; j < 7; j++) { px += (r() - 0.5) * 60; py += (r() - 0.3) * 40; c.lineTo(px, py); } c.stroke(); }
      c.strokeStyle = "rgba(46,56,60,0.42)"; c.lineWidth = 2; c.strokeRect(0, 0, w, h);                    // the saw-cut joint between two slabs
    }, 1500 / 190, 400 / 190);
    // Painted concrete blocks.
    function blocks(base, line) {
      return tex(256, 256, function (c, w, h) {
        var r = rnd(23); c.fillStyle = base; c.fillRect(0, 0, w, h);
        speck(c, w, h, r, 5200, ["255,255,255", "90,100,104"], 0.05, 0.16);
        for (var row = 0; row < 4; row++) {
          var y = row * 64; c.fillStyle = line; c.fillRect(0, y, w, 2); c.fillStyle = "rgba(255,255,255,0.3)"; c.fillRect(0, y + 2, w, 1);
          for (var col = 0; col < 2; col++) { var x = col * 128 + (row % 2) * 64; c.fillStyle = line; c.fillRect(x, y, 2, 64); c.fillStyle = "rgba(255,255,255,0.3)"; c.fillRect(x + 2, y, 1, 64); }
        }
      }, 1500 / 100, 340 / 100);
    }
    var wallTex = blocks("#e7ecea", "rgba(92,104,108,0.34)");
    var wallBump = tex(256, 256, function (c, w, h) {
      var r = rnd(29); c.fillStyle = "#8a8a8a"; c.fillRect(0, 0, w, h); speck(c, w, h, r, 7000, ["40,40,40", "220,220,220"], 0.1, 0.3);
      c.fillStyle = "#2a2a2a"; for (var row = 0; row < 4; row++) { c.fillRect(0, row * 64, w, 3); for (var col = 0; col < 2; col++) c.fillRect(col * 128 + (row % 2) * 64, row * 64, 3, 64); }
    }, 1500 / 100, 340 / 100);
    var brushed = tex(128, 128, function (c, w, h) { var r = rnd(5); c.fillStyle = "#c9cfd2"; c.fillRect(0, 0, w, h); for (var y = 0; y < h; y++) { c.fillStyle = "rgba(" + (r() < 0.5 ? "255,255,255" : "60,70,76") + "," + (0.04 + r() * 0.1) + ")"; c.fillRect(0, y, w, 1); } }, 2, 2);
    function hazardTex(rx, ry) {
      return tex(256, 128, function (c, w, h) {
        c.fillStyle = "#f2b632"; c.fillRect(0, 0, w, h); c.fillStyle = "#1c1f22";
        for (var x = -h; x < w + h; x += 64) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 32, h); c.lineTo(x + 32 + h, 0); c.lineTo(x + h, 0); c.closePath(); c.fill(); }
        var r = rnd(3); speck(c, w, h, r, 900, ["255,255,255", "0,0,0"], 0.05, 0.16, 2.5);
      }, rx, ry);
    }
    // A bale of flattened cardboard, tied with two straps.
    var baleTex = tex(256, 256, function (c, w, h) {
      var r = rnd(41); c.fillStyle = "#b08a5a"; c.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 3 + Math.floor(r() * 5)) { c.fillStyle = "rgba(" + (r() < 0.5 ? "70,46,22" : "236,208,160") + "," + (0.18 + r() * 0.3) + ")"; c.fillRect(0, y, w, 1 + r() * 2); }
      for (var i = 0; i < 26; i++) { c.fillStyle = ["rgba(240,240,236,0.5)", "rgba(60,110,170,0.4)", "rgba(200,70,60,0.35)"][i % 3]; c.fillRect(r() * w, r() * h, 10 + r() * 34, 2 + r() * 4); }
      c.fillStyle = "#23282b"; c.fillRect(70, 0, 7, h); c.fillRect(180, 0, 7, h); c.fillStyle = "rgba(255,255,255,0.25)"; c.fillRect(70, 0, 2, h); c.fillRect(180, 0, 2, h);
    });
    var woodTex = tex(128, 128, function (c, w, h) { var r = rnd(8); c.fillStyle = "#b99564"; c.fillRect(0, 0, w, h); for (var y = 0; y < h; y += 2) { c.fillStyle = "rgba(90,58,26," + (0.06 + r() * 0.16) + ")"; c.fillRect(0, y, w, 1); } c.fillStyle = "rgba(60,38,16,0.5)"; for (var x = 0; x < w; x += 32) c.fillRect(x, 0, 2, h); });
    var knitTex = tex(64, 64, function (c, w, h) { c.fillStyle = "#c2c7cb"; c.fillRect(0, 0, w, h); for (var y = 0; y < h; y += 4) for (var x = 0; x < w; x += 4) { c.fillStyle = (x + y) % 8 ? "rgba(70,78,84,0.28)" : "rgba(255,255,255,0.3)"; c.fillRect(x, y, 2, 3); } }, 3, 3);
    // Hi-vis sleeve: orange cloth with one silver reflective band.
    var sleeveTex = tex(64, 256, function (c, w, h) { var r = rnd(9); c.fillStyle = "#f2761c"; c.fillRect(0, 0, w, h); speck(c, w, h, r, 1500, ["255,200,120", "150,60,10"], 0.08, 0.2); c.fillStyle = "#d9dee2"; c.fillRect(0, 40, w, 40); c.fillStyle = "rgba(255,255,255,0.6)"; for (var x = 0; x < w; x += 6) c.fillRect(x, 40, 2, 40); c.fillStyle = "#f6e23a"; c.fillRect(0, 30, w, 10); c.fillRect(0, 80, w, 10); });
    function skyPaint(night) {
      return tex(256, 128, function (c, w, h) {
        var g = c.createLinearGradient(0, 0, 0, h), r = rnd(night ? 61 : 60);
        if (night) { g.addColorStop(0, "#0d1536"); g.addColorStop(1, "#2a3566"); } else { g.addColorStop(0, "#6fb0e6"); g.addColorStop(1, "#d6ecfa"); }
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        if (night) { c.fillStyle = "#ffffff"; for (var i = 0; i < 40; i++) { c.globalAlpha = 0.3 + r() * 0.7; c.fillRect(r() * w, r() * h * 0.8, 1.4, 1.4); } c.globalAlpha = 1; blot(c, 200, 34, 16, "250,246,220", 1); blot(c, 200, 34, 46, "250,246,220", 0.25); }
        else for (var k = 0; k < 9; k++) { var x = r() * w, y = 14 + r() * 50; for (var j = 0; j < 5; j++) blot(c, x + (r() - 0.5) * 50, y + (r() - 0.5) * 12, 14 + r() * 16, "255,255,255", 0.5); }
        // The land outside, low in the window: hills, a line of trees, and a lake that mirrors the
        // sky and the hills, with the sun or the moon lying on the water.
        var shore = h * 0.8, hillA = night ? "#141d3a" : "#6fa37a", hillB = night ? "#0e1530" : "#4f8a63";
        var hg = c.createLinearGradient(0, h * 0.62, 0, shore); hg.addColorStop(0, hillA); hg.addColorStop(1, hillB); c.fillStyle = hg;
        c.beginPath(); c.moveTo(0, shore); c.lineTo(0, h * 0.72); c.quadraticCurveTo(w * 0.22, h * 0.6, w * 0.45, h * 0.72); c.quadraticCurveTo(w * 0.7, h * 0.64, w, h * 0.7); c.lineTo(w, shore); c.fill();
        for (var t = 0; t < 14; t++) { var tx = (t + 0.3 + r() * 0.5) * w / 14, tr = 4 + r() * 4; blot(c, tx, shore - tr, tr * 1.4, night ? "10,16,34" : "52,110,70", 0.95); if (!night) blot(c, tx + tr * 0.4, shore - tr * 1.5, tr * 0.5, "220,245,210", 0.5); }
        var lake = c.createLinearGradient(0, shore, 0, h); lake.addColorStop(0, night ? "#2a3566" : "#d0e8f8"); lake.addColorStop(0.35, night ? "#1a234c" : "#86bfe8"); lake.addColorStop(1, night ? "#0d1536" : "#5c9fd6"); c.fillStyle = lake; c.fillRect(0, shore, w, h - shore);
        c.fillStyle = night ? "rgba(14,21,48,0.55)" : "rgba(70,130,95,0.45)"; c.fillRect(0, shore, w, (h - shore) * 0.3);                     // the hills, upside down in the water
        for (var q = 0; q < 12; q++) { c.fillStyle = "rgba(255,255,255," + (night ? 0.12 : 0.3) + ")"; c.fillRect(r() * w, shore + 2 + r() * (h - shore - 4), 8 + r() * 22, 1); }
        c.fillStyle = night ? "rgba(250,246,220,0.55)" : "rgba(255,250,225,0.65)"; for (var m2 = 0; m2 < 5; m2++) c.fillRect(200 - 9 + m2 * 1.5, shore + 2 + m2 * 4.4, 18 - m2 * 3, 1.3);
      });
    }
    var skyDay = skyPaint(false), skyNight = skyPaint(true);
    var glowTex = tex(128, 128, function (c, w, h) { blot(c, w / 2, h / 2, w / 2, "255,238,200", 1); });
    var patchTex = tex(128, 128, function (c, w, h) { var g = c.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2); g.addColorStop(0, "rgba(255,246,222,0.9)"); g.addColorStop(0.55, "rgba(255,246,222,0.5)"); g.addColorStop(1, "rgba(255,246,222,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    var blobTex = tex(64, 64, function (c, w, h) { blot(c, w / 2, h / 2, w / 2, "0,0,0", 0.55); });

    // ---- Materials. coat: a glossy clear coat on top, like car paint or moulded plastic.
    function lin(css) { return new THREE.Color(css).convertSRGBToLinear(); }      // a screen colour, as the lighting sums need it
    function M(color, o) {
      o = o || {};
      var p = { color: lin(color), roughness: o.rough === undefined ? 0.7 : o.rough, metalness: o.metal || 0 };
      if (o.map) p.map = o.map;
      if (o.bump) { p.bumpMap = o.bump; p.bumpScale = o.bumpScale || 0.5; }
      var m = o.coat ? new THREE.MeshPhysicalMaterial(p) : new THREE.MeshStandardMaterial(p);
      if (o.coat) { m.clearcoat = o.coat; m.clearcoatRoughness = o.coatRough === undefined ? 0.1 : o.coatRough; }
      if (o.env !== undefined) { m.envMapIntensity = o.env; m.userData.envSet = true; }
      if (o.glow) { m.emissive = lin(o.glow); m.emissiveIntensity = o.glowK === undefined ? 1 : o.glowK; }
      return m;
    }
    var steel = M("#aeb6ba", { map: brushed, rough: 0.34, metal: 0.85 }), darkSteel = M("#4d595f", { rough: 0.4, metal: 0.5, coat: 0.6 }), black = M("#15181a", { rough: 0.6 }), rubberBlack = M("#1d2022", { rough: 0.85 });
    var BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 24), SPH = new THREE.SphereGeometry(1, 20, 14), FLAT = new THREE.PlaneGeometry(1, 1);
    function mesh(geo, mat, parent, shadow) { var m = new THREE.Mesh(geo, mat); m.castShadow = shadow !== false; m.receiveShadow = true; (parent || scene).add(m); return m; }
    function B(w, h, d, mat, x, y, z, parent, shadow) { var m = mesh(BOX, mat, parent, shadow); m.scale.set(w, h, d); m.position.set(x, y, z); return m; }
    function C(r, h, mat, x, y, z, parent, shadow) { var m = mesh(CYL, mat, parent, shadow); m.scale.set(r, h, r); m.position.set(x, y, z); return m; }
    function P(w, h, mat, x, y, z, parent) { var m = mesh(FLAT, mat, parent, false); m.scale.set(w, h, 1); m.position.set(x, y, z); return m; }
    function lie(m) { m.rotation.x = -Math.PI / 2; return m; }           // a flat piece laid on the floor

    // ---- The mirror in the floor.
    var mirrorRT = new THREE.WebGLRenderTarget(256, 256, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    mirrorRT.texture.encoding = THREE.sRGBEncoding;
    var mirrorU = { tMirror: { value: mirrorRT.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uOn: { value: 0 } }, under = [];
    function shiny(m, k, blur, straight) {
      var u = { uShine: { value: k }, uBlur: { value: blur }, uStraight: { value: straight } };
      m.onBeforeCompile = function (sh) {
        sh.uniforms.tMirror = mirrorU.tMirror; sh.uniforms.uRes = mirrorU.uRes; sh.uniforms.uOn = mirrorU.uOn;
        for (var id in u) sh.uniforms[id] = u[id];
        sh.fragmentShader = "uniform sampler2D tMirror;\nuniform vec2 uRes;\nuniform float uOn, uShine, uBlur, uStraight;\n" + sh.fragmentShader.replace("#include <tonemapping_fragment>", SHINE + "\n#include <tonemapping_fragment>");
      };
      return m;
    }
    function reflect() {
      under.forEach(function (m) { m.visible = false; });        // the floor is not in its own reflection
      scene.scale.y = -1; scene.updateMatrixWorld(true);         // everything else is turned over, lights and all
      gl.setRenderTarget(mirrorRT); gl.render(scene, camera); gl.setRenderTarget(null);
      scene.scale.y = 1; scene.updateMatrixWorld(true);
      under.forEach(function (m) { m.visible = !m.userData.dayOnly || !isDark; });
      mirrorU.uOn.value = 1;
    }

    // ================= The hall =================
    var isDark = false, glows = [], panes = [], dayOnly = [];
    var floor = B(HALL * 2 + 60, 2, 400, shiny(M("#dfe5e4", { map: floorTex, rough: 0.3, coat: 0.5, coatRough: 0.2 }), 0.52, 2.4, 0.18), 0, -1, WALL_Z + 200, scene, false);
    floor.userData.under = true;
    var wallMat = M("#ffffff", { map: wallTex, bump: wallBump, bumpScale: 0.5, rough: 0.5, coat: 0.55, coatRough: 0.22, env: 0.34 });      // glazed: it catches the lamps and the windows
    B(HALL * 2 + 60, 340, 10, wallMat, 0, 170, WALL_Z - 5, scene, false);
    [-1, 1].forEach(function (s) { B(10, 340, 400, wallMat, s * (HALL + 5), 170, WALL_Z + 200, scene, false); });
    // The lower part of the wall is painted teal, with a darker line on top of it.
    var dado = M("#2f8d96", { rough: 0.45, coat: 0.5, coatRough: 0.3, bump: wallBump, bumpScale: 0.4 });
    B(HALL * 2, 64, 1, dado, 0, 32, WALL_Z + 0.5, scene, false); B(HALL * 2, 4, 1.4, M("#1c5d64", { rough: 0.45, coat: 0.6 }), 0, 66, WALL_Z + 0.7, scene, false);
    [-1, 1].forEach(function (s) { B(1, 64, 400, dado, s * (HALL - 0.5), 32, WALL_Z + 200, scene, false); });
    B(HALL * 2, 9, 9, M("#ffffff", { map: hazardTex(36, 1), rough: 0.5, coat: 0.6 }), 0, 4.5, WALL_Z + 4.5, scene);      // a striped kerb, so nothing is pushed into the wall
    // A steel channel carrying the cables, and a beam under the roof.
    C(2.6, HALL * 2, steel, 0, 204, WALL_Z + 6, scene).rotation.z = Math.PI / 2;
    for (var bk = -7; bk <= 7; bk++) B(3, 10, 8, darkSteel, bk * 95 + 47, 204, WALL_Z + 4, scene);
    B(HALL * 2, 16, 12, darkSteel, 0, 304, WALL_Z + 6, scene);
    // Windows high in the wall.
    var paneMat = new THREE.MeshBasicMaterial({ map: skyDay }), frameMat = M("#dfe4e6", { rough: 0.3, metal: 0.6, coat: 0.7 });
    // Real glass in front of the view: you see the sky and the lake through it, and the hall's lamps shine on it.
    var windowGlass = new THREE.MeshPhysicalMaterial({ color: lin("#e6f3fa"), roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, transmission: 0.92, transparent: true, depthWrite: false, envMapIntensity: 0.5 }); windowGlass.userData.envSet = true;
    for (var wk = -3; wk <= 3; wk++) {
      var wx = wk * 190;
      B(104, 66, 3, frameMat, wx, 256, WALL_Z + 1.5, scene); panes.push(P(96, 58, paneMat, wx, 256, WALL_Z + 3.2, scene)); P(96, 58, windowGlass, wx, 256, WALL_Z + 3.45, scene).renderOrder = 2; B(2.4, 58, 1.2, frameMat, wx, 256, WALL_Z + 3.6, scene, false);
      B(108, 3, 7, frameMat, wx, 222, WALL_Z + 3.5, scene);                                               // the sill
    }
    // Lamps hanging from the roof between the bins.
    var shadeMat = M("#2c5a4c", { rough: 0.35, coat: 0.9 }); shadeMat.side = THREE.DoubleSide;
    var bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 }), shadeGeo = new THREE.CylinderGeometry(4, 17, 12, 24, 1, true), discGeo = new THREE.CircleGeometry(13, 24);
    [-470, -270, -70, 70, 270, 470].forEach(function (lx) {
      mesh(shadeGeo, shadeMat, scene).position.set(lx, 276, -46);
      var disc = mesh(discGeo, bulbMat, scene, false); disc.rotation.x = Math.PI / 2; disc.position.set(lx, 272, -46);
      C(0.7, 70, darkSteel, lx, 317, -46, scene, false);
      var glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.3 })); glow.scale.set(74, 74, 1); glow.position.set(lx, 270, -44); scene.add(glow); glows.push(glow);
    });
    // Where the sun through the roof lights falls on the floor.
    var patchMat = new THREE.MeshBasicMaterial({ map: patchTex, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false });
    [-560, -340, -150, 60, 250, 450, 640].forEach(function (sx, i) { var p = lie(P(150, 74, patchMat, sx, 0.25, 30 + (i % 2) * 22)); p.rotation.z = 0.2; p.userData.dayOnly = true; p.userData.under = true; });
    // Paint on the floor: a yellow line to stand behind, a numbered bay in front of each bin.
    var paintY = M("#f2c230", { rough: 0.45, coat: 0.6 }), paintW = M("#f4f6f4", { rough: 0.45, coat: 0.6 });      // glossy floor paint
    function mark(w, d, mat, x, z) { var m = lie(P(w, d, mat, x, 0.12, z)); m.userData.under = true; return m; }
    mark(HALL * 2, 4, paintY, 0, 46);
    function digitTex(text) { return tex(64, 96, function (c, w, h) { c.fillStyle = "#f4f6f4"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 84px " + FONT; c.fillText(text, w / 2, h / 2 + 4); c.globalCompositeOperation = "destination-out"; var r = rnd(text.charCodeAt(0)); for (var i = 0; i < 260; i++) { c.globalAlpha = 0.5; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); } }); }

    // ---- A sign or label painted on a canvas.
    function board(w, h, paint) { return tex(w, h, paint); }
    function fitText(c, text, x, y, max, size, weight) { c.font = weight + " " + size + "px " + FONT; var wide = c.measureText(text).width; if (wide > max) c.font = weight + " " + Math.floor(size * max / wide) + "px " + FONT; c.fillText(text, x, y); }

    // ================= The bins =================
    function taper(w, h, d, kx, back) {                    // a box that is narrower at the bottom, with a straight front
      var g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position;
      for (var i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setX(i, p.getX(i) * kx); if (p.getZ(i) < 0) p.setZ(i, p.getZ(i) + back); }
      g.computeVertexNormals(); return g;
    }
    var gripMat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.6, transparent: true, opacity: 0.3 });
    var bodyGeo = taper(78, 82, 58, 0.84, 7), wheelGeo = new THREE.CylinderGeometry(7, 7, 5, 20), rodGeo = new THREE.CylinderGeometry(0.7, 0.7, 1, 8);
    var binParts = bins.map(function (b, i) {
      var g = new THREE.Group(); g.position.set(binX(i), 0, 0); scene.add(g);
      var plastic = M(b.colour, { rough: 0.38, coat: 1, coatRough: 0.1, glow: b.colour, glowK: 0 });
      mesh(bodyGeo, plastic, g).position.set(0, 41, -29);
      B(83, 5, 63, plastic, 0, 81.5, -29.5, g);                                                      // the rim
      B(72, 1, 50, black, 0, 84.2, -29, g, false);                                                   // the dark inside, seen when the lid is up
      B(40, 6.5, 1.2, gripMat, 0, 68.5, 0.1, g, false);                                              // the hand grip moulded in the front
      [-31, 31].forEach(function (x) { var wh = mesh(wheelGeo, rubberBlack, g); wh.rotation.z = Math.PI / 2; wh.position.set(x, 7, -53); });
      // The lid is hinged along the back.
      var lid = new THREE.Group(); lid.position.set(0, 84.5, -61); lid.userData.live = true; g.add(lid);
      B(85, 5.5, 65, plastic, 0, 2.75, 32.5, lid); B(70, 2.4, 50, plastic, 0, 6.4, 32.5, lid); C(1.8, 60, plastic, 0, 3, 67, lid).rotation.z = Math.PI / 2;
      // Its name on the front.
      var label = board(384, 312, function (c, w, h) {
        c.fillStyle = b.text; c.textAlign = "center"; c.textBaseline = "middle"; fitText(c, b.label, w / 2, 70, w - 30, 66, "700");
        c.font = "150px " + EMOJI; c.fillText(b.sample, w / 2, 212);
      });
      var lm = new THREE.MeshStandardMaterial({ map: label, transparent: true, roughness: 0.5, depthWrite: false, emissive: 0xffffff, emissiveMap: label, emissiveIntensity: 0.4 }); P(62, 50, lm, 0, 36, 0.35, g);
      // The hanging sign above it: what goes in here.
      var sign = board(528, 276, function (c, w, h) {
        c.fillStyle = b.colour; c.fillRect(0, 0, w, h); c.strokeStyle = "#ffffff"; c.lineWidth = 12; c.strokeRect(6, 6, w - 12, h - 12);
        c.textBaseline = "middle"; c.textAlign = "center"; c.font = "118px " + EMOJI; c.fillText(b.sample, 96, h / 2 + 6);
        c.fillStyle = b.text; fitText(c, b.label, 336, 108, 330, 74, "700"); c.font = "400 56px " + FONT; c.fillText("bin " + ((i + 1) % 10), 336, 196);
      });
      var face = new THREE.MeshStandardMaterial({ map: sign, roughness: 0.42, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: 0.3 }), edge = frameMat;
      var sb = new THREE.Mesh(BOX, [edge, edge, edge, edge, face, edge]); sb.scale.set(88, 46, 2.4); sb.position.set(0, 153, 0); sb.castShadow = true; g.add(sb);
      [-38, 38].forEach(function (x) { var rod = mesh(rodGeo, steel, g, false); rod.scale.y = 170; rod.position.set(x, 176 + 85, 0); });
      // Its number painted on the floor.
      var num = lie(P(20, 30, new THREE.MeshStandardMaterial({ map: digitTex(String((i + 1) % 10)), transparent: true, roughness: 0.55, depthWrite: false }), binX(i), 0.14, 20, scene)); num.userData.under = true;
      mark(2.5, 40, paintW, binX(i) - 50, 24); if (i === 4 || i === 9) mark(2.5, 40, paintW, binX(i) + 50, 24);
      return { group: g, lid: lid, plastic: plastic, face: face, open: 0, glow: 0 };
    });

    // ================= The dispenser =================
    // A long black slot in the wall, a clear box on a stand in front of it, and over the box a red
    // button. Press the button and the slot throws this level's things into the box, a few at a time.
    var mach = new THREE.Group(); mach.position.set(0, 0, -30); scene.add(mach);
    var yellow = M("#f2b632", { rough: 0.36, coat: 1, coatRough: 0.08 });
    lie(P(176, 74, new THREE.MeshStandardMaterial({ map: hazardTex(2.6, 1), roughness: 0.5 }), 0, 0.2, -28, scene)).userData.under = true;      // the striped plate it stands on
    [-72, 72].forEach(function (x) { B(9, 196, 9, darkSteel, x, 98, 0, mach); B(18, 3, 18, darkSteel, x, 1.5, 0, mach); });
    B(162, 10, 12, darkSteel, 0, 196, 0, mach);
    B(70, 48, 26, yellow, 0, 213, 0, mach);                                  // the yellow housing of the button
    P(60, 12, new THREE.MeshStandardMaterial({ map: board(360, 72, function (c, w, h) { c.fillStyle = "#1b1b1b"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 56px " + FONT; c.fillText("START", w / 2, h / 2 + 4); }), transparent: true, roughness: 0.4, depthWrite: false }), 0, 196.5, 13.3, mach);
    var ring = mesh(new THREE.TorusGeometry(13.2, 1.5, 10, 36), steel, mach); ring.position.set(0, 219, 13.4);
    var redMat = M("#d92b21", { rough: 0.28, coat: 1, coatRough: 0.06, glow: "#ff2a1a", glowK: 0.12 }); redMat.userData.envSet = true; redMat.envMapIntensity = 0.6;
    var knob = new THREE.Group(); knob.userData.live = true; knob.position.set(0, 219, 13.2); mach.add(knob);
    var cap = mesh(SPH, redMat, knob); cap.scale.set(11.5, 11.5, 5.2); cap.position.z = 2.2; var neck = mesh(CYL, redMat, knob, false); neck.rotation.x = Math.PI / 2; neck.scale.set(10.6, 4, 10.6); neck.position.z = 0.6;
    var lampMat = new THREE.MeshBasicMaterial({ color: 0x7a8388 }); var statusLamp = mesh(SPH, lampMat, mach, false); statusLamp.scale.set(3.2, 3.2, 3.2); statusLamp.position.set(26, 241, 6);
    B(8, 4, 8, darkSteel, 26, 238.5, 6, mach, false);
    // The slot in the wall behind the box: long, black and open, in a steel frame under a yellow
    // strip. Things are thrown straight out of it, over a short steel lip, into the box.
    var SLOT_Y = 133, SLOT_W = 118, SLOT_H = 20, wallAt = WALL_Z + 30;
    var slotMat = new THREE.MeshBasicMaterial({ color: 0x050607 });
    B(SLOT_W, SLOT_H, 1, slotMat, 0, SLOT_Y, wallAt + 0.7, mach, false);
    [-1, 1].forEach(function (k) { B(SLOT_W + 12, 4, 5, darkSteel, 0, SLOT_Y + k * (SLOT_H / 2 + 2), wallAt + 2.5, mach); B(5, SLOT_H + 8, 5, darkSteel, k * (SLOT_W / 2 + 3), SLOT_Y, wallAt + 2.5, mach); });
    B(SLOT_W + 12, 5, 2.4, yellow, 0, SLOT_Y + SLOT_H / 2 + 8.5, wallAt + 1.2, mach, false);
    B(SLOT_W - 4, 1.6, 31, steel, 0, 118, wallAt + 14.5, mach).rotation.x = 0.33;      // the lip, sloping down to the back of the box
    var glass = new THREE.MeshPhysicalMaterial({ color: lin("#d6ecf7"), transparent: true, transmission: 0.84, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1 }); glass.userData.envSet = true;      // real glass: see-through, and the hall shines on it
    var edge = M("#eef4f6", { rough: 0.3, coat: 1, coatRough: 0.1 });

    // The clear box on its stand.
    var BX = 128, BY0 = 40, BY1 = 110, BD = 52, bh = BY1 - BY0, bm = (BY0 + BY1) / 2;
    B(BX, 1.6, BD, glass, 0, BY0 + 0.8, 0, mach, false);
    [-1, 1].forEach(function (k) { B(BX, bh, 1.4, glass, 0, bm, k * BD / 2, mach, false); B(1.4, bh, BD, glass, k * BX / 2, bm, 0, mach, false); });
    [-1, 1].forEach(function (kx) { [-1, 1].forEach(function (kz) { B(2.4, bh + 2, 2.4, edge, kx * BX / 2, bm, kz * BD / 2, mach); }); });
    [BY0, BY1].forEach(function (y) { [-1, 1].forEach(function (k) { B(BX + 2.4, 2.4, 2.4, edge, 0, y, k * BD / 2, mach); B(2.4, 2.4, BD + 2.4, edge, k * BX / 2, y, 0, mach); }); });
    B(BX + 8, 3, BD + 6, darkSteel, 0, BY0 - 2.7, 0, mach);
    [-1, 1].forEach(function (kx) { [-1, 1].forEach(function (kz) { B(5, BY0 - 4, 5, darkSteel, kx * (BX / 2 - 2), (BY0 - 4) / 2, kz * (BD / 2 - 2), mach); }); });
    B(BX - 4, 3, 3, darkSteel, 0, 12, BD / 2 - 2, mach, false);

    // ---- The rubbish itself: each thing is its picture, always turned to face you.
    var picture = {};
    function emoji(e) {
      if (picture[e]) return picture[e];
      var t = tex(160, 160, function (c, w, h) { c.textAlign = "center"; c.textBaseline = "middle"; c.font = "124px " + EMOJI; c.fillStyle = "#1b1b1b"; c.fillText(e, w / 2, h / 2 + 8); });
      return (picture[e] = new THREE.SpriteMaterial({ map: t, transparent: true, alphaTest: 0.08 }));
    }
    function thing(size) { var s = new THREE.Sprite(emoji("\u267B\uFE0F")); s.scale.set(size, size, 1); s.visible = false; scene.add(s); return s; }
    var boxThings = [], heldThings = [thing(13.5), thing(13.5), thing(13.5)], flyThing = thing(13.5), fly = null, lastDrop = 0, pressK = 0;
    for (var bt = 0; bt < 16; bt++) boxThings.push(thing(31));

    // ---- Things standing about at the two ends of the hall.
    var bale = M("#ffffff", { map: baleTex, rough: 0.9 }), wood = M("#ffffff", { map: woodTex, rough: 0.8 });
    [[-650, 33, -52, 0.06], [-600, 33, -47, -0.1], [-626, 75, -50, 0.2]].forEach(function (q) { B(46, 42, 46, bale, q[0], q[1], q[2], scene).rotation.y = q[3]; });
    B(104, 4, 54, wood, -624, 10, -50, scene); [-664, -624, -584].forEach(function (x) { B(8, 8, 54, wood, x, 4, -50, scene); });
    var drum = M("#2a63b8", { rough: 0.35, coat: 1, coatRough: 0.12 });
    [[612, -52], [652, -44]].forEach(function (q) { C(17, 50, drum, q[0], 25, q[1], scene); C(17.6, 2, drum, q[0], 17, q[1], scene); C(17.6, 2, drum, q[0], 34, q[1], scene); C(15, 1, darkSteel, q[0], 50.5, q[1], scene, false); });
    var red = M("#c9322c", { rough: 0.3, coat: 1 }); C(5.5, 26, red, 692, 96, -60, scene); C(2, 6, black, 692, 112, -60, scene, false); B(3, 34, 14, steel, 713, 96, -60, scene);

    // ================= Your arms =================
    // You wear work gloves, grey knit with a green rubber palm, and a hi-vis sleeve.
    var arms = new THREE.Group(); scene.add(arms);
    var rubber = M("#2f9e6a", { rough: 0.5, coat: 0.25, coatRough: 0.5 }), knit = M("#ffffff", { map: knitTex, rough: 0.95 }), sleeve = M("#ffffff", { map: sleeveTex, rough: 0.85 });
    var armGeo = new THREE.CylinderGeometry(3.5, 4.9, 1, 20);
    function seg(parent, len, r) { C(r, len, rubber, 0, len / 2, 0, parent); var tip = mesh(SPH, rubber, parent); tip.scale.set(r, r, r); tip.position.y = len; var base = mesh(SPH, rubber, parent); base.scale.set(r, r, r); }
    function hand(sgn) {
      var h = new THREE.Group(); h.userData.live = true; arms.add(h);
      var palm = mesh(SPH, rubber, h); palm.scale.set(4.4, 4.9, 2.1); palm.position.set(0, 4.6, 0);
      var back = mesh(SPH, knit, h); back.scale.set(4.3, 4.7, 1.6); back.position.set(0, 4.5, -0.9);
      var lens = sgn > 0 ? [3.0, 3.7, 4.0, 3.6] : [3.6, 4.0, 3.7, 3.0];
      for (var f = 0; f < 4; f++) {                                                                     // four fingers, a little curled
        var k1 = new THREE.Group(); k1.position.set((f - 1.5) * 2.2, 8.3, 0.2); k1.rotation.x = 0.4; h.add(k1); seg(k1, lens[f], 1.14);
        var k2 = new THREE.Group(); k2.position.y = lens[f]; k2.rotation.x = 0.72; k1.add(k2); seg(k2, lens[f] * 0.82, 1.06);
      }
      var t1 = new THREE.Group(); t1.position.set(sgn * 4.1, 3.2, 0.9); t1.rotation.set(0.45, 0, -sgn * 0.75); h.add(t1); seg(t1, 3.3, 1.36);
      var t2 = new THREE.Group(); t2.position.y = 3.3; t2.rotation.x = 0.5; t1.add(t2); seg(t2, 2.7, 1.26);
      C(3.5, 5, knit, 0, -1.8, 0, h);                                                                   // the cuff of the glove
      var arm = mesh(armGeo, sleeve, h); arm.scale.y = 44; arm.position.y = -26;
      // Which way the hand points: the fingers forward and a little up, the palm turned inwards.
      var Y = new THREE.Vector3(-sgn * 0.2, 0.52, -0.83).normalize(), Zr = new THREE.Vector3(-sgn, 0.2, 0.12), X = new THREE.Vector3().crossVectors(Y, Zr).normalize(), Z = new THREE.Vector3().crossVectors(X, Y);
      h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
      return { group: h, sgn: sgn };
    }
    var hands = [hand(-1), hand(1)], holdK = 0;

    // ---- Something for the shiny things to reflect: a small stand-in for the hall, the bright
    // roof lights above, the pale wall round about and the grey floor below.
    var pmrem = new THREE.PMREMGenerator(gl), envs = {};
    function env(night) {
      var key = night ? "n" : "d"; if (envs[key]) return envs[key];
      var es = new THREE.Scene(), dome = tex(64, 256, function (c, w, h) {
        var g = c.createLinearGradient(0, 0, 0, h);
        if (night) { g.addColorStop(0, "#1b2030"); g.addColorStop(0.45, "#3b4254"); g.addColorStop(0.52, "#2c3136"); g.addColorStop(1, "#16191c"); }
        else { g.addColorStop(0, "#9aa6ad"); g.addColorStop(0.3, "#e9eeee"); g.addColorStop(0.5, "#dfe6e4"); g.addColorStop(0.53, "#8f9b9b"); g.addColorStop(1, "#6f7b7c"); }
        c.fillStyle = g; c.fillRect(0, 0, w, h);
      });
      dome.wrapS = dome.wrapT = THREE.ClampToEdgeWrapping;
      es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: dome, side: THREE.BackSide })));
      var lightMat = new THREE.MeshBasicMaterial({ color: night ? 0xffd9a0 : 0xffffff });
      for (var i = -2; i <= 2; i++) {
        var top = new THREE.Mesh(new THREE.BoxGeometry(night ? 3 : 9, 1, night ? 3 : 20), lightMat); top.position.set(i * 16, 30, night ? -6 : 8); es.add(top);
        if (!night) { var pane = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 1), new THREE.MeshBasicMaterial({ color: 0xbfe0f6 })); pane.position.set(i * 15, 12, -40); es.add(pane); }
      }
      var out = pmrem.fromScene(es, 0.03).texture;
      es.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
      return (envs[key] = out);
    }

    // Many small pieces drawn one at a time are slow. Fixed pieces that share a material are
    // joined into one piece here; the parts that move (marked "live") are joined within themselves.
    function bake(root) {
      root.updateMatrixWorld(true);
      var inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), sets = {}, order = [];
      (function walk(o) {
        if (o !== root && o.userData.live) return;
        if (o.isMesh && !Array.isArray(o.material)) {
          var key = o.material.uuid + (o.castShadow ? "c" : "-") + (o.receiveShadow ? "r" : "-") + (o.userData.under ? "u" : "-") + (o.userData.dayOnly ? "d" : "-");
          if (!sets[key]) { sets[key] = []; order.push(key); }
          sets[key].push(o);
        }
        o.children.slice().forEach(walk);
      })(root);
      var m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3();
      order.forEach(function (key) {
        var list = sets[key], like = list[0];
        if (list.length < 2) return;
        var pos = [], nor = [], uv = [], idx = [];
        list.forEach(function (o) {
          var g = o.geometry, P0 = g.attributes.position, N0 = g.attributes.normal, U0 = g.attributes.uv, base = pos.length / 3, i;
          m4.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(m4);
          for (i = 0; i < P0.count; i++) {
            v.fromBufferAttribute(P0, i).applyMatrix4(m4); pos.push(v.x, v.y, v.z);
            v.fromBufferAttribute(N0, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z);
            uv.push(U0 ? U0.getX(i) : 0, U0 ? U0.getY(i) : 0);
          }
          if (g.index) for (i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (i = 0; i < P0.count; i++) idx.push(base + i);
          o.parent.remove(o);
        });
        var geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
        var out = new THREE.Mesh(geo, like.material); out.castShadow = like.castShadow; out.receiveShadow = like.receiveShadow; out.userData.under = like.userData.under; out.userData.dayOnly = like.userData.dayOnly;
        root.add(out);
      });
    }
    bake(scene);
    binParts.forEach(function (b) { bake(b.lid); }); hands.forEach(function (h) { bake(h.group); });
    scene.traverse(function (o) { if (o.userData.under) under.push(o); if (o.userData.dayOnly) dayOnly.push(o); });
    // The stand-in hall lights everything a little as well; how much is set here for every material.
    scene.traverse(function (o) { var ms = o.material ? (o.material.length ? o.material : [o.material]) : []; ms.forEach(function (m) { if (m.envMapIntensity !== undefined && !m.userData.envSet) { m.envMapIntensity = m.clearcoat ? 0.5 : 0.3; m.userData.envSet = true; } }); });
    function light(dark) {
      isDark = dark;
      scene.environment = env(dark);
      hemi.intensity = dark ? 0.24 : 0.36; hemi.color.set(dark ? 0xaab8e6 : 0xf2f7ff); hemi.groundColor.set(dark ? 0x3a3d44 : 0x8d9288);
      sun.intensity = dark ? 0.46 : 0.58; sun.color.set(dark ? 0xffd6a2 : 0xfff1da);
      paneMat.map = dark ? skyNight : skyDay; paneMat.color.set(dark ? 0xb8c2e6 : 0xffffff); paneMat.needsUpdate = true;
      glows.forEach(function (g) { g.material.opacity = dark ? 0.85 : 0.3; });
      bulbMat.color.set(dark ? 0xffe6b8 : 0xfff3d6);
      dayOnly.forEach(function (p) { p.visible = !dark; });
      binParts.forEach(function (b) { b.face.emissiveIntensity = dark ? 0.55 : 0.3; });
      scene.background.set(dark ? 0x0d1014 : 0x1d2327);
    }

    // In an expanded window the picture can be wider than the game: "wide" game units of extra
    // room on each side. The camera then sees more of the hall to the left and the right.
    var wide = 0, lensKey = "", size = "", wasDark = null, last = 0, t = 0;
    function lens() {
      var key = String(wide); if (key === lensKey) return; lensKey = key;
      var fw = W + 2 * wide; camera.aspect = fw / H;
      camera.setViewOffset(fw, H, 0, EYE - (BASE - H / 2), fw, H);       // you look a little down: your eyes are higher than the middle of the picture
      camera.updateProjectionMatrix();
    }
    var gradeKey = "", gradeTone = null, gradeEdge = null;
    function grade(ctx, dark) {
      var key = wide + (dark ? "n" : "d"), fw = W + 2 * wide;
      if (key !== gradeKey) {
        gradeKey = key;
        gradeTone = ctx.createLinearGradient(0, 0, 0, H);
        if (dark) { gradeTone.addColorStop(0, "rgba(126,146,226,0.16)"); gradeTone.addColorStop(1, "rgba(18,22,58,0.22)"); }
        else { gradeTone.addColorStop(0, "rgba(255,232,190,0.18)"); gradeTone.addColorStop(0.55, "rgba(255,240,220,0.05)"); gradeTone.addColorStop(1, "rgba(44,62,96,0.18)"); }
        gradeEdge = ctx.createRadialGradient(W / 2, H * 0.48, Math.min(fw, H) * 0.36, W / 2, H * 0.5, Math.max(fw, H) * 0.82);
        gradeEdge.addColorStop(0, "rgba(58,60,80,0)"); gradeEdge.addColorStop(1, "rgba(58,60,80,0.34)");
      }
      ctx.save();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "soft-light"; ctx.fillStyle = gradeTone; ctx.fillRect(-wide, 0, fw, H);
      ctx.globalCompositeOperation = "multiply"; ctx.fillStyle = gradeEdge; ctx.fillRect(-wide, 0, fw, H);
      ctx.restore();
    }
    var v3 = new THREE.Vector3();

    return {
      // Throws this view's graphics away (see only-3d.js): the next one is built afresh.
      kill: function () { try { gl.dispose(); if (gl.forceContextLoss) gl.forceContextLoss(); } catch (e) {} },
      // s: px (where you stand), walkT (seconds walking, 0 when still), hold (the things you carry: up to
      // three), sel (which of them goes into a bin next), spots (how far left or right each is held),
      // box (what is in the clear box: [{ e, x, y, back }]), poured (the button has been pressed), pouring
      // (things are still falling in), more (how many are still to come out of the slot), boom (it is firing now), press (the button is held in), facing (the bin you stand at,
      // or -1), flash / bad (bins lit green / red, or -1), drop { i, e, n } (the last thing binned),
      // dark, reduce (less motion).
      draw: function (ctx, s) {
        try {
          if (gl.getContext().isContextLost()) return false;
          var tr = ctx.getTransform ? ctx.getTransform() : null, a = tr ? tr.a : 1;
          wide = tr && tr.a ? Math.max(0, Math.round(tr.e / tr.a * 100) / 100) : 0;
          var now = performance.now(), dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now; t += dt;
          lens();
          if (s.dark !== wasDark) { wasDark = s.dark; light(s.dark); }
          camera.position.set(s.px, EYE, D); camera.updateMatrixWorld();

          var count = s.hold ? s.hold.length : 0;
          // The bins: a lid lifts while you stand at its bin with something to put in.
          var flying = fly ? fly.i : -1;
          binParts.forEach(function (b, i) {
            var want = (count && s.facing === i) || flying === i ? 1 : 0;
            b.open += (want - b.open) * Math.min(1, dt * (want ? 12 : 5)); b.lid.rotation.x = -1.2 * b.open;
            var lit = s.flash === i ? 1 : 0; b.glow += (lit - b.glow) * Math.min(1, dt * 8);
            b.plastic.emissiveIntensity = 0.3 * b.glow;
          });

          // The dispenser: the red button glows until it is pressed, and sinks in when you press it.
          pressK += ((s.press ? 1 : 0) - pressK) * Math.min(1, dt * 22);
          knob.position.z = 13.2 - 3.4 * pressK;
          redMat.emissiveIntensity = s.poured ? 0.05 : 0.22 + (s.reduce ? 0 : 0.2 * Math.sin(t * 4.2));
          lampMat.color.set(!s.poured ? 0x7a8388 : (s.pouring || s.more ? 0xffb020 : 0x35d07f));      // amber while there is more to come
          slotMat.color.set(s.boom ? 0x4a3312 : 0x050607);                                           // a flash inside the slot as it fires
          // What is in the clear box: s.box [{ e, x, y }], measured across the hall and up from the floor.
          for (var bi = 0; bi < boxThings.length; bi++) {
            var item = s.box && s.box[bi], bt2 = boxThings[bi];
            bt2.visible = !!item;
            if (item) { bt2.material = emoji(item.e); bt2.position.set(item.x, item.y, -30 + 9 + (bi % 5) * 2.2 + (bi % 2) * 1.1 - 62 * (item.back || 0)); }      // back: still on its way out from the wall
          }

          // Your arms, and what you carry: up to three things, the one you will bin next held up in the middle.
          holdK += ((count ? 1 : 0) - holdK) * Math.min(1, dt * 9);
          var bob = s.walkT && !s.reduce ? Math.sin(s.walkT * 11) * 1.2 : 0, sway = s.walkT && !s.reduce ? Math.cos(s.walkT * 5.5) * 0.8 : 0;
          arms.position.set(s.px, EYE, D);
          hands.forEach(function (h) {
            var spread = 29 - 17.5 * holdK + 3.2 * Math.max(0, count - 1) * holdK;
            h.group.position.set(h.sgn * spread + sway, -62 + 8.5 * holdK + bob * (h.sgn > 0 ? 1 : -1) * (1 - holdK) + bob * holdK, -69);
          });
          heldThings.forEach(function (ht, k) {
            var it = count > k ? s.hold[k] : null; ht.visible = !!it;
            if (!it) return;
            var front = k === s.sel || count === 1, sz = front ? 13.5 : 10.5;
            ht.material = emoji(it.e); ht.scale.set(sz, sz, 1);
            ht.position.set(s.px + sway + s.spots[k], EYE - 55 + bob + (front ? 0.8 : -1.2), D - 73 + (front ? 0.4 : 0));
          });

          // The thing you have just let go of flies into its bin.
          if (s.drop && s.drop.n !== lastDrop) { lastDrop = s.drop.n; fly = { i: s.drop.i, e: s.drop.e, k: 0, from: [s.px + (s.drop.dx || 0), EYE - 55, D - 73] }; if (s.reduce) fly.k = 0.99; }
          if (fly) {
            fly.k += dt / 0.42;
            if (fly.k >= 1) { fly = null; flyThing.visible = false; }
            else {
              var k = fly.k, e = k * k * (3 - 2 * k), bx = binX(fly.i), top = 118;
              flyThing.visible = true; flyThing.material = emoji(fly.e);
              var x = fly.from[0] + (bx - fly.from[0]) * e, z = fly.from[2] + (-30 - fly.from[2]) * e, y = k < 0.6 ? fly.from[1] + (top - fly.from[1]) * Math.sin(k / 0.6 * Math.PI / 2) : top - (top - 62) * Math.pow((k - 0.6) / 0.4, 2);
              flyThing.position.set(x, y, z); var sz = 13.5 + (30 - 13.5) * e * (k < 0.8 ? 1 : (1 - k) / 0.2 * 0.6 + 0.4); flyThing.scale.set(sz, sz, 1);
            }
          }

          // The picture is made as sharp as the screen needs, up to a limit that keeps it smooth.
          var fw = W + 2 * wide, want = Math.max(1, Math.min(3.5, a, Math.sqrt(2600000 / (fw * H)))), key = fw + "@" + want.toFixed(3);
          if (key !== size) {
            size = key; gl.setPixelRatio(1);
            var bw = Math.round(fw * want), bh = Math.round(H * want); gl.setSize(bw, bh, false);
            mirrorRT.setSize(Math.max(64, Math.round(bw * 0.5)), Math.max(64, Math.round(bh * 0.5))); mirrorU.uRes.value.set(bw, bh);
          }
          reflect();
          gl.render(scene, camera);
          ctx.drawImage(gl.domElement, -wide, 0, fw, H);
          grade(ctx, s.dark);
          return true;
        } catch (e) { if (window.console) console.warn("Recycle sort 3D view failed:", e); return false; }
      },
      // Where a point of the hall shows on the picture.
      toScreen: function (x, y, z) { v3.set(x, y, z).project(camera); return { x: (v3.x + 1) / 2 * (W + 2 * wide) - wide, y: (1 - v3.y) / 2 * H }; }
    };
  }

  window.Recycle3D = {
    // bins: [{ label, colour, text, sample }], binX(i): where bin i stands along the wall.
    get: function (bins, binX) {
      if (failed || !window.THREE) return null;
      if (one) return one;
      try { one = make(bins, binX); } catch (e) { if (window.console) console.warn("Recycle sort 3D view could not start:", e); one = null; }
      return one;
    },
    // Throw the view away, so that the next get() builds a new one (see only-3d.js).
    reset: function () { if (one && one.kill) one.kill(); one = null; },
    ok: function () { return !failed; }
  };
})();
