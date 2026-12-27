// The three.js view for Drive around.
// Drive around works out where everything is (the road, the cars, the lights) and hands it to this
// file, which builds a real 3D scene from it and renders it with three.js. If three.js or WebGL
// is not available on a device, Drive around falls back to its own flat drawing instead.
//
// Everything arrives in "car coordinates": x metres to the right of your car, z metres ahead of
// it. three.js uses x to the right, y up, and z towards the viewer, so "ahead" becomes minus z.
(function () {
  window.Drive3D = {
    make: function (cfg) {
      var THREE = window.THREE;
      if (!THREE) return null;
      var renderer;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
      catch (e) { return null; }
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;   // soft shadows under everything
      renderer.setClearColor(0x000000, 0);                  // see-through: the sky and hills are painted behind it

      var scene = new THREE.Scene();
      // The camera sits 9 m behind and 5 m above the car, looking slightly down, the same as the flat view.
      var camera = new THREE.PerspectiveCamera(74.7, 320 / 290, 0.5, 700);
      camera.position.set(0, 5, 9);
      camera.rotation.set(-0.192, 0, 0);
      scene.fog = new THREE.Fog(0xdcebe4, 140, 330);        // distance haze by day, darkness at night
      // Light: a soft glow from the sky and the grass, and a sun that casts shadows.
      var ambient = new THREE.HemisphereLight(0xffffff, 0x8fae86, 0.8), sun = new THREE.DirectionalLight(0xfff4e0, 0.7);
      sun.position.set(-45, 70, 30); sun.target.position.set(0, 0, -45);
      sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.radius = 3;
      var sc0 = sun.shadow.camera; sc0.left = -70; sc0.right = 70; sc0.top = 85; sc0.bottom = -75; sc0.near = 10; sc0.far = 260;
      scene.add(ambient); scene.add(sun); scene.add(sun.target);
      // An invisible sheet just above the road that only shows the shadows falling on it.
      var shade = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.ShadowMaterial({ opacity: 0.38, depthWrite: false }));
      shade.rotation.x = -Math.PI / 2; shade.position.set(0, 0.02, -60); shade.receiveShadow = true; shade.renderOrder = 3; scene.add(shade);
      function casts(obj) { obj.traverse(function (o) { if (o.isMesh && o.material.type !== "MeshBasicMaterial") o.castShadow = true; }); return obj; }

      // ---- The ground: grass, then every painted shape of road and marking, in the order given.
      // They all lie flat at height 0, so they are drawn in order without depth testing,
      // exactly like paint on paper. Cars and trees are drawn afterwards, on top.
      var grass = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshBasicMaterial({ color: 0x79b56f, depthTest: false, depthWrite: false }));
      grass.rotation.x = -Math.PI / 2; grass.renderOrder = 0; scene.add(grass);
      var MAX = 36000, pos = new Float32Array(MAX * 3), rgb = new Float32Array(MAX * 3), count = 0;
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute("color", new THREE.BufferAttribute(rgb, 3).setUsage(THREE.DynamicDrawUsage));
      var ground = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
      ground.frustumCulled = false; ground.renderOrder = 1; scene.add(ground);
      // A fine grain laid over the grass and tarmac, so the ground is not flat colour. It slides
      // with the road as you drive.
      var grainTex = (function () {
        var cv = document.createElement("canvas"); cv.width = cv.height = 256; var x = cv.getContext("2d"), img = x.createImageData(256, 256), seed = 7;
        for (var i = 0; i < 256 * 256; i++) {
          seed = (seed * 16807) % 2147483647; var r = seed / 2147483647, v = 222 + r * 33;
          if (r < 0.035) v = 176 + r * 900; else if (r > 0.985) v = 255;
          img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
        }
        x.putImageData(img, 0, 0);
        var t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 70); t.anisotropy = 4; return t;
      })();
      var grain = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshBasicMaterial({ map: grainTex, blending: THREE.MultiplyBlending, depthTest: false, depthWrite: false, fog: false }));
      grain.rotation.x = -Math.PI / 2; grain.position.set(0, 0.01, -200); grain.renderOrder = 2; scene.add(grain);
      var colours = {};
      function colourOf(css) {
        if (!colours[css]) { var c = new THREE.Color(css); colours[css] = [c.r, c.g, c.b]; }
        return colours[css];
      }
      function corner(p, c) {
        if (count >= MAX) return;
        pos[count * 3] = p[0]; pos[count * 3 + 1] = 0; pos[count * 3 + 2] = -p[1];
        rgb[count * 3] = c[0]; rgb[count * 3 + 1] = c[1]; rgb[count * 3 + 2] = c[2];
        count++;
      }

      // ---- Things that stand up. Each kind is built once and reused: a "pool".
      function pool(build) {
        var items = [], used = 0;
        return {
          take: function () {
            if (used >= items.length) { var made = casts(build()); made.renderOrder = 5; scene.add(made); items.push(made); }
            var it = items[used++]; it.visible = true; return it;
          },
          start: function () { used = 0; },
          finish: function () { for (var i = used; i < items.length; i++) items[i].visible = false; }
        };
      }
      function place(obj, at, heading, height) {            // heading: 0 is the way you are facing, positive turns right
        obj.position.set(at[0], height || 0, -at[1]);
        obj.rotation.y = -(heading || 0);
      }
      function box(w, h, d, material, x, y, z) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
        m.position.set(x || 0, y || 0, z || 0); return m;
      }
      // What shiny things reflect: a simple picture of the sky above, a bright horizon and the dark road below.
      var skyCube = (function () {
        function face(kind) {
          var cv = document.createElement("canvas"); cv.width = cv.height = 64; var x = cv.getContext("2d"), gr;
          if (kind === "top") { gr = x.createRadialGradient(40, 24, 2, 32, 32, 46); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.25, "#cfe6f7"); gr.addColorStop(1, "#7fb4e0"); }
          else if (kind === "bottom") { gr = x.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, "#3a3d44"); gr.addColorStop(1, "#3a3d44"); }
          else { gr = x.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, "#86b9e3"); gr.addColorStop(0.42, "#e9f2f6"); gr.addColorStop(0.5, "#f7f3e6"); gr.addColorStop(0.56, "#7d8088"); gr.addColorStop(1, "#3a3d44"); }
          x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return cv;
        }
        var t = new THREE.CubeTexture([face("side"), face("side"), face("top"), face("bottom"), face("side"), face("side")]); t.needsUpdate = true; return t;
      })();
      var glass = new THREE.MeshPhongMaterial({ color: 0x0f1822, shininess: 200, specular: 0xdfe9f2, envMap: skyCube, reflectivity: 0.55 }), tyre = new THREE.MeshLambertMaterial({ color: 0x14171c });
      var rim = new THREE.MeshPhongMaterial({ color: 0xd4d9e0, shininess: 120, specular: 0xffffff, envMap: skyCube, reflectivity: 0.4 });
      var trim = new THREE.MeshPhongMaterial({ color: 0x1b1e24, shininess: 40, specular: 0x555555 }), chrome = new THREE.MeshPhongMaterial({ color: 0xe6eaee, shininess: 200, specular: 0xffffff, envMap: skyCube, reflectivity: 0.7 });
      // The car's shape: a side view drawn as an outline, then pushed out sideways with rounded edges.
      function sideView(points, width, round) {
        var s = new THREE.Shape(); points.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); }); s.closePath();
        var gm = new THREE.ExtrudeGeometry(s, { depth: width - round * 2, bevelEnabled: true, bevelSize: round, bevelThickness: round, bevelSegments: 5, curveSegments: 8 });
        gm.translate(0, 0, -(width - round * 2) / 2); gm.rotateY(Math.PI / 2);      // nose towards minus z
        return gm;
      }
      // A saloon car: long bonnet, a glass cabin that slopes down to a short boot, and a deep rear bumper.
      var shellShape = sideView([[-2.22, 0.42], [-1.72, 0.3], [1.75, 0.3], [2.2, 0.4], [2.28, 0.62], [2.2, 0.8], [1.7, 0.93], [0.95, 1.0], [-1.3, 1.04], [-2.05, 1.03], [-2.26, 0.94], [-2.3, 0.7]], 1.92, 0.17);
      var cabinShape = sideView([[0.98, 0.99], [0.3, 1.43], [-0.62, 1.47], [-1.5, 1.04]], 1.6, 0.1);
      var roofShape = sideView([[0.24, 1.46], [0.3, 1.52], [-0.6, 1.545], [-0.66, 1.49]], 1.4, 0.05);
      var pillarShape = sideView([[-0.56, 1.5], [-0.66, 1.5], [-1.52, 1.06], [-1.38, 1.06]], 1.64, 0.03);       // the rear pillars, in the body colour
      var wheelShape = new THREE.CylinderGeometry(0.36, 0.36, 0.27, 26); wheelShape.rotateZ(Math.PI / 2);
      var rimShape = new THREE.CylinderGeometry(0.23, 0.23, 0.29, 18); rimShape.rotateZ(Math.PI / 2);
      var hubShape = new THREE.CylinderGeometry(0.07, 0.07, 0.31, 10); hubShape.rotateZ(Math.PI / 2);
      var pipeShape = new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12); pipeShape.rotateX(Math.PI / 2);
      var steel = new THREE.MeshLambertMaterial({ color: 0x2a2f38 });
      function buildCar() {                                 // nose towards minus z, so its tail lamps face a camera behind it
        var car = new THREE.Group(), u = car.userData;
        u.body = new THREE.MeshPhongMaterial({ color: 0xc9483b, shininess: 170, specular: 0xbfbfbf, envMap: skyCube, reflectivity: 0.2, combine: THREE.AddOperation });   // deep, glossy paint that mirrors the sky
        u.tail = new THREE.MeshBasicMaterial({ color: 0x8f2019, fog: false });
        u.head = new THREE.MeshBasicMaterial({ color: 0xf4f1dc, fog: false });
        car.add(new THREE.Mesh(shellShape, u.body)); car.add(new THREE.Mesh(cabinShape, glass)); car.add(new THREE.Mesh(roofShape, u.body)); car.add(new THREE.Mesh(pillarShape, u.body));
        u.front = [];                                       // the two front wheels, which turn when the car steers
        [[-0.85, 1.4], [0.85, 1.4], [-0.85, -1.42], [0.85, -1.42]].forEach(function (w) {
          var whole = new THREE.Group(); whole.position.set(w[0], 0.36, w[1]);
          whole.add(new THREE.Mesh(wheelShape, tyre)); whole.add(new THREE.Mesh(rimShape, rim)); whole.add(new THREE.Mesh(hubShape, trim));
          car.add(whole); if (w[1] < 0) u.front.push(whole);
        });
        // Rear: wide lamps joined by a slim strip, a dark lower bumper, twin tailpipes and a number plate.
        car.add(box(0.62, 0.15, 0.08, u.tail, -0.6, 0.9, 2.46)); car.add(box(0.62, 0.15, 0.08, u.tail, 0.6, 0.9, 2.46));
        car.add(box(0.6, 0.05, 0.06, u.tail, 0, 0.93, 2.47));
        car.add(box(1.72, 0.2, 0.1, trim, 0, 0.41, 2.41));
        [-0.58, 0.58].forEach(function (px) { var pipe = new THREE.Mesh(pipeShape, chrome); pipe.position.set(px, 0.37, 2.5); car.add(pipe); });
        car.add(box(0.52, 0.14, 0.04, new THREE.MeshBasicMaterial({ color: 0xf1f1ec }), 0, 0.66, 2.49));       // number plate
        car.add(box(0.3, 0.035, 0.03, chrome, 0, 1.0, 2.46));                                                   // badge strip
        // Front: lamps, a grille and a dark lower lip.
        car.add(box(0.5, 0.14, 0.08, u.head, -0.64, 0.76, -2.42)); car.add(box(0.5, 0.14, 0.08, u.head, 0.64, 0.76, -2.42));
        car.add(box(0.7, 0.16, 0.06, trim, 0, 0.72, -2.44)); car.add(box(1.6, 0.14, 0.08, trim, 0, 0.42, -2.38));
        // Door mirrors, and a dark sill along each side.
        car.add(box(0.2, 0.12, 0.14, u.body, -1.03, 1.06, -0.62)); car.add(box(0.2, 0.12, 0.14, u.body, 1.03, 1.06, -0.62));
        car.add(box(0.04, 0.12, 2.5, trim, -0.95, 0.36, 0)); car.add(box(0.04, 0.12, 2.5, trim, 0.95, 0.36, 0));
        u.blinkL = box(0.2, 0.15, 0.1, new THREE.MeshBasicMaterial({ color: 0xffb52e, fog: false }), -0.88, 0.9, 2.47);
        u.blinkR = box(0.2, 0.15, 0.1, u.blinkL.material, 0.88, 0.9, 2.47);
        u.blinkL.visible = false; u.blinkR.visible = false; car.add(u.blinkL); car.add(u.blinkR);
        // A green frame, shown round the car that cruise is following.
        u.frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.5, 1.9, 5)), new THREE.LineBasicMaterial({ color: 0x3ddc84, fog: false }));
        u.frame.position.y = 0.95; u.frame.visible = false; car.add(u.frame);
        return car;
      }
      function dressCar(car, colour, brake, dark, dim) {
        var u = car.userData;
        u.body.color.set(colour); if (dim) u.body.color.multiplyScalar(1 - dim * 0.8);
        u.body.reflectivity = dark ? 0.03 : 0.2;
        u.tail.color.set(brake ? 0xff3b2f : (dark ? 0xc92d24 : 0x8f2019));
        u.head.color.set(dark ? 0xfff6c9 : 0xe9e6d2);
      }
      var bark = new THREE.MeshLambertMaterial({ color: 0x70543a }), leaf = new THREE.MeshLambertMaterial({ color: 0x3f8f55 }), leaf2 = new THREE.MeshLambertMaterial({ color: 0x4fa463 });
      // A saguaro cactus for the desert: a trunk with two bent arms.
      var cactusSkin = new THREE.MeshLambertMaterial({ color: 0x4f8a4a });
      function buildCactus() {
        var c = new THREE.Group();
        function limb(r, h, x, y, z) { var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), cactusSkin); m.position.set(x, y, z || 0); c.add(m); var cap = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cactusSkin); cap.position.set(x, y + h / 2, z || 0); c.add(cap); }
        limb(0.42, 4.6, 0, 2.3); limb(0.26, 1.7, -1.05, 2.9); limb(0.26, 1.2, 1.0, 2.3);
        var a1 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.05, 10), cactusSkin); a1.rotation.z = Math.PI / 2; a1.position.set(-0.55, 2.1, 0); c.add(a1);
        var a2 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.0, 10), cactusSkin); a2.rotation.z = Math.PI / 2; a2.position.set(0.52, 1.75, 0); c.add(a2);
        return c;
      }
      // A glass tower for the city: a box whose faces are a grid of windows. The picture is
      // made once for day and once for night (lit windows), in a few glass colours.
      var towerSkins = {};
      function towerSkin(kind, night) {
        var key = kind + (night ? "n" : "d");
        if (towerSkins[key]) return towerSkins[key];
        var cv = document.createElement("canvas"); cv.width = 128; cv.height = 256;
        var x = cv.getContext("2d"), base = [["#5f8fa8", "#9cc7d6"], ["#6b7f92", "#b5c7d2"], ["#4f7f8c", "#8fc0c4"], ["#8a8f96", "#c9ced2"]][kind];
        x.fillStyle = night ? "#121b27" : base[0]; x.fillRect(0, 0, 128, 256);
        for (var r = 0; r < 26; r++) for (var q = 0; q < 12; q++) {
          var v = Math.abs(Math.sin((r * 7 + q * 13 + kind * 5) * 12.9898) * 43758.5453) % 1;
          x.fillStyle = night ? (v < 0.38 ? "#ffe29a" : "#1b2634") : (v < 0.5 ? base[1] : base[0]);
          x.fillRect(3 + q * 10.3, 3 + r * 9.8, 8, 6);
        }
        var t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
        return (towerSkins[key] = t);
      }
      function buildTower() {
        var g = new THREE.Group(), u = g.userData;
        u.wall = new THREE.MeshLambertMaterial({ color: 0xffffff, map: towerSkin(0, false), emissive: 0x000000, emissiveMap: towerSkin(0, false) });
        u.body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), u.wall); u.body.position.y = 0.5; g.add(u.body);
        u.base = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.1, 1.08), new THREE.MeshLambertMaterial({ color: 0x8c8f92 })); u.base.position.y = 0.05; g.add(u.base);
        return g;
      }
      function buildTree() {
        var tree = new THREE.Group();
        var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 2.6, 12), bark); trunk.position.y = 1.3; tree.add(trunk);
        // A crown made of several round clumps of leaves, in two greens.
        [[0, 3.7, 0, 1.55], [0.95, 3.3, 0.3, 1.1], [-0.9, 3.4, -0.2, 1.15], [0.2, 4.5, -0.3, 1.05], [-0.2, 3.3, 0.9, 1.0], [0.3, 3.2, -0.95, 1.0]].forEach(function (c, i) {
          var clump = new THREE.Mesh(new THREE.SphereGeometry(c[3], 18, 14), i % 2 ? leaf2 : leaf); clump.position.set(c[0], c[1], c[2]); tree.add(clump);
        });
        return tree;
      }
      // A palm for the city's boulevards: a tall, slightly leaning trunk and a crown of drooping fronds.
      var palmBark = new THREE.MeshLambertMaterial({ color: 0x8a7458 }), frondSkin = new THREE.MeshLambertMaterial({ color: 0x4c9a4f, side: THREE.DoubleSide });
      var frondShape = (function () {
        var pts = [], idx = [], N = 6;
        for (var i = 0; i <= N; i++) {
          var t = i / N, len = t * 3.4, drop = Math.sin(t * 1.5) * 0.7 - t * t * 2.1, w = 0.5 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12));
          pts.push(-w, drop, len, 0, drop + 0.12 * (1 - t), len, w, drop, len);
        }
        for (i = 0; i < N; i++) { var o = i * 3; idx.push(o, o + 3, o + 1, o + 1, o + 3, o + 4, o + 1, o + 4, o + 2, o + 2, o + 4, o + 5); }
        var gm = new THREE.BufferGeometry(); gm.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); gm.setIndex(idx); gm.computeVertexNormals(); return gm;
      })();
      function buildPalm() {
        var palm = new THREE.Group(), y = 0, lean = 0;
        for (var i = 0; i < 5; i++) {                       // the trunk, in five short pieces that lean a little more each time
          var seg = new THREE.Mesh(new THREE.CylinderGeometry(0.17 - i * 0.012, 0.2 - i * 0.012, 1.75, 9), palmBark);
          seg.position.set(lean + 0.035 * (i + 0.5), y + 0.86, 0); seg.rotation.z = -0.04; palm.add(seg); y += 1.7; lean += 0.07;
        }
        for (var f = 0; f < 11; f++) {
          var frond = new THREE.Mesh(frondShape, frondSkin); frond.position.set(lean, y, 0);
          frond.rotation.y = f / 11 * Math.PI * 2; frond.scale.setScalar(0.85 + (f % 3) * 0.12); frond.rotation.x = -0.25 + (f % 2) * 0.3; palm.add(frond);
        }
        var heart = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), palmBark); heart.position.set(lean, y - 0.1, 0); palm.add(heart);
        return palm;
      }
      // A street building for the city: a few storeys of pale stone with rows of windows over a
      // shop front and its awning. The picture is made once for day and once for night.
      var shopSkins = {};
      function shopSkin(kind, night) {
        var key = kind + (night ? "n" : "d");
        if (shopSkins[key]) return shopSkins[key];
        var cv = document.createElement("canvas"); cv.width = 256; cv.height = 256;
        var x = cv.getContext("2d"), look = [["#efe6d2", "#c9b99a", "#b5533f"], ["#f4f1ea", "#bdbab2", "#2f6f7d"], ["#e7d2bd", "#b89b80", "#3f6b45"], ["#dfe3e6", "#a6adb3", "#8a5a2c"], ["#f1dcc8", "#c7a78c", "#3d4f86"]][kind % 5];
        var wall = night ? "#1a1d24" : look[0], edge = night ? "#12141a" : look[1];
        x.fillStyle = wall; x.fillRect(0, 0, 256, 256);
        x.fillStyle = edge; x.fillRect(0, 0, 256, 9); x.fillRect(0, 12, 256, 3);                       // the cornice along the top
        for (var r = 0; r < 3; r++) for (var q = 0; q < 5; q++) {                                      // three rows of tall windows, each with a sill
          var wx = 18 + q * 47, wy = 30 + r * 50, lit = Math.abs(Math.sin((r * 5 + q * 11 + kind * 7) * 12.9898) * 43758.5453) % 1 < 0.45;
          x.fillStyle = edge; x.fillRect(wx - 3, wy - 3, 32, 40);
          x.fillStyle = night ? (lit ? "#ffdf96" : "#0d1118") : "#5f7d93"; x.fillRect(wx, wy, 26, 33);
          if (!night) { x.fillStyle = "#9fc3d6"; x.fillRect(wx, wy, 26, 12); }
          x.fillStyle = edge; x.fillRect(wx + 12, wy, 2, 33); x.fillRect(wx - 5, wy + 35, 36, 3);
        }
        x.fillStyle = edge; x.fillRect(0, 182, 256, 5);                                                // the band above the shop
        x.fillStyle = night ? "#ffe9b0" : "#22303a"; x.fillRect(10, 200, 236, 50);                     // the shop window
        x.fillStyle = night ? "#c9a45e" : "#3c5361"; x.fillRect(10, 200, 236, 14);
        x.fillStyle = edge; for (var d = 0; d < 4; d++) x.fillRect(8 + d * 79, 198, 4, 54);
        x.fillStyle = night ? "#3a2420" : look[2]; x.fillRect(4, 187, 248, 14);                        // the awning, with pale stripes
        x.fillStyle = night ? "#4a3430" : "#f3efe6"; for (var a2 = 0; a2 < 8; a2++) x.fillRect(12 + a2 * 31, 187, 12, 14);
        x.fillStyle = edge; x.fillRect(0, 250, 256, 6);
        var t = new THREE.CanvasTexture(cv); if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
        return (shopSkins[key] = t);
      }
      var roofSkin = new THREE.MeshLambertMaterial({ color: 0x9a968c });
      function buildShop() {
        var g = new THREE.Group(), u = g.userData;
        u.wall = new THREE.MeshLambertMaterial({ color: 0xffffff, map: shopSkin(0, false), emissive: 0x000000, emissiveMap: shopSkin(0, false) });
        u.body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [u.wall, u.wall, roofSkin, roofSkin, u.wall, u.wall]); u.body.position.y = 0.5; g.add(u.body);
        return g;
      }
      // A house: painted walls, a pitched tiled roof, a door and windows on the street side. Windows glow after dark.
      var HOUSE_WALLS = [0xe8dcc4, 0xd9c1a5, 0xc9d6d2, 0xe3cfc9, 0xd6d2b8], HOUSE_ROOFS = [0x8a4b3a, 0x5d6670, 0x7a5a48, 0x6b4a44, 0x4f5c58];
      function buildHouse() {
        var g = new THREE.Group(), u = g.userData;
        u.wall = new THREE.MeshLambertMaterial({ color: 0xe8dcc4 }); u.roof = new THREE.MeshLambertMaterial({ color: 0x8a4b3a });
        u.win = new THREE.MeshBasicMaterial({ color: 0x33434f }); var door = new THREE.MeshLambertMaterial({ color: 0x5a3b2a }), trim = new THREE.MeshLambertMaterial({ color: 0xf4f1ea });
        var body = box(8, 3.2, 10, u.wall, 0, 1.6, 0); body.castShadow = true; g.add(body);
        var roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 7.4, 2.4, 4, 1), u.roof); roof.rotation.y = Math.PI / 4; roof.scale.set(0.82, 1, 1.0); roof.position.y = 4.4; roof.castShadow = true; g.add(roof);
        [-1, 1].forEach(function (sx) {                       // both long sides, so it suits either side of the street
          g.add(box(0.08, 2.0, 1.0, door, sx * 4.02, 1.0, 0));
          g.add(box(0.06, 1.2, 1.7, trim, sx * 4.02, 1.9, -2.9)); g.add(box(0.08, 1.0, 1.5, u.win, sx * 4.04, 1.9, -2.9));
          g.add(box(0.06, 1.2, 1.7, trim, sx * 4.02, 1.9, 2.9)); g.add(box(0.08, 1.0, 1.5, u.win, sx * 4.04, 1.9, 2.9));
        });
        g.add(box(11, 0.5, 0.12, trim, 0, 0.25, 6.6)); g.add(box(11, 0.5, 0.12, trim, 0, 0.25, -6.6));      // low garden fences
        return g;
      }
      // A street lamp: a slim post with an arm over the road. Its lamp glows after dark.
      function buildLamp() {
        var g = new THREE.Group(), u = g.userData;
        var post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 7, 8), steel); post.position.y = 3.5; g.add(post);
        g.add(box(1.7, 0.08, 0.08, steel, 0.8, 6.95, 0));
        u.bulb = new THREE.MeshBasicMaterial({ color: 0xdfe3e6, fog: false });
        g.add(box(0.6, 0.1, 0.24, steel, 1.55, 6.9, 0)); g.add(box(0.5, 0.05, 0.2, u.bulb, 1.55, 6.83, 0));
        return g;
      }
      // A traffic light head: three separate lamps, red on top, amber, green. "dir" makes arrow lamps.
      var LAMP = { red: 0xff3b2f, amber: 0xffb52e, green: 0x3ddc84 };
      function arrowShape() {
        var s = new THREE.Shape();
        s.moveTo(0.42, 0); s.lineTo(0.02, 0.36); s.lineTo(0.02, 0.15); s.lineTo(-0.4, 0.15); s.lineTo(-0.4, -0.15); s.lineTo(0.02, -0.15); s.lineTo(0.02, -0.36); s.closePath();
        return new THREE.ShapeGeometry(s);
      }
      var roundLamp = new THREE.CircleGeometry(0.34, 18), arrowLamp = arrowShape();
      function buildHead(dir) {
        var head = new THREE.Group(); head.userData.lamps = [];
        head.add(box(1.0, 2.9, 0.5, steel));
        ["red", "amber", "green"].forEach(function (name, i) {
          var lamp = new THREE.Mesh(dir ? arrowLamp : roundLamp, new THREE.MeshBasicMaterial({ color: LAMP[name], fog: false, side: THREE.DoubleSide }));
          lamp.position.set(0, 0.9 - i * 0.9, 0.26); if (dir < 0) lamp.rotation.z = Math.PI;
          lamp.userData.name = name; head.userData.lamps.push(lamp); head.add(lamp);
        });
        return head;
      }
      function lightHead(head, state) {
        head.userData.lamps.forEach(function (lamp) {
          lamp.material.color.set(LAMP[lamp.userData.name]);
          if (lamp.userData.name !== state) lamp.material.color.multiplyScalar(0.14);
        });
      }
      function buildPoleLight() {                           // the ordinary junction's light: a pole with one head
        var g = new THREE.Group();
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 5.4, 6), steel); pole.position.y = 2.7; g.add(pole);
        g.userData.head = buildHead(0); g.userData.head.position.y = 6.3; g.userData.head.scale.setScalar(1.7); g.add(g.userData.head);
        return g;
      }
      function buildGantry() {                              // the major junction's lights: a beam with a head over each lane
        var g = new THREE.Group(), from = cfg.centre - 0.07, to = cfg.roadHalf + 0.8;
        var posts = [from, to].map(function (x) { var post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 6.9, 6), steel); post.position.set(x, 3.45, 0); g.add(post); return post; });
        var beam = box(1, 0.25, 0.25, steel, 0, 6.9, 0); g.add(beam);
        g.userData.span = function (lanes) {                 // the beam reaches over as many lanes as the road has here
          var right = 3.5 * lanes - 4.9 + 0.8;
          posts[1].position.x = right; beam.scale.x = right - from; beam.position.x = (from + right) / 2;
        };
        g.userData.span(3);
        // Over each lane hang three heads, one of each kind (left arrow, round, right arrow). Only the
        // one that matches what that lane does at this junction is shown.
        g.userData.heads = (cfg.arrowLanes || cfg.lanes).map(function (lx) {
          return [-1, 0, 1].map(function (d) { var head = buildHead(d); head.position.set(lx, 5.6, 0); head.scale.setScalar(1.45); g.add(head); return head; });
        });
        return g;
      }
      // Speed limit sign: the number is painted onto a small canvas and used as the sign's face.
      var faces = {};
      // The North American sign: an upright white board with a black edge.
      function boardFace(limit, unit) {
        var key = "na" + unit + limit;
        if (faces[key]) return faces[key];
        var c = document.createElement("canvas"); c.width = 192; c.height = 256;
        var x = c.getContext("2d");
        x.fillStyle = "#ffffff"; x.fillRect(0, 0, 192, 256);
        x.strokeStyle = "#111111"; x.lineWidth = 9; x.strokeRect(10, 10, 172, 236);
        x.fillStyle = "#111111"; x.textAlign = "center"; x.textBaseline = "middle";
        if (unit === "mph") { x.font = "700 42px Arial, sans-serif"; x.fillText("SPEED", 96, 50); x.fillText("LIMIT", 96, 94); x.font = "700 118px Arial, sans-serif"; x.fillText(String(limit), 96, 182); }
        else { x.font = "700 31px Arial, sans-serif"; x.fillText("MAXIMUM", 96, 46); x.font = "700 " + (limit >= 100 ? 96 : 116) + "px Arial, sans-serif"; x.fillText(String(limit), 96, 138); x.font = "700 40px Arial, sans-serif"; x.fillText("km/h", 96, 216); }
        return (faces[key] = new THREE.CanvasTexture(c));
      }
      function signFace(limit) {
        if (faces[limit]) return faces[limit];
        var c = document.createElement("canvas"); c.width = c.height = 128;
        var x = c.getContext("2d");
        x.fillStyle = "#ffffff"; x.beginPath(); x.arc(64, 64, 62, 0, Math.PI * 2); x.fill();
        x.strokeStyle = "#d62b20"; x.lineWidth = 14; x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.stroke();
        x.fillStyle = "#111111"; x.textAlign = "center"; x.textBaseline = "middle";
        x.font = "700 " + (limit >= 100 ? 50 : 62) + "px Arial, sans-serif"; x.fillText(String(limit), 64, 68);
        return (faces[limit] = new THREE.CanvasTexture(c));
      }
      function buildSign() {
        var g = new THREE.Group();
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 6), steel); pole.position.y = 1.6; g.add(pole);
        g.userData.face = new THREE.Mesh(new THREE.CircleGeometry(1.25, 24), new THREE.MeshBasicMaterial({ map: signFace(50), fog: false, side: THREE.DoubleSide }));
        g.userData.face.position.set(0, 4.45, 0.02); g.add(g.userData.face);
        g.userData.board = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.8), new THREE.MeshBasicMaterial({ map: boardFace(50, "mph"), fog: false, side: THREE.DoubleSide }));
        g.userData.board.position.set(0, 4.6, 0.02); g.add(g.userData.board);
        return g;
      }
      // Lane arrows painted on the road before a major junction: left, straight on, right.
      function buildArrows() {
        var g = new THREE.Group(), paint = new THREE.MeshBasicMaterial({ color: 0xf2f2ee, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
        g.userData.paint = paint;
        g.userData.marks = [];
        (cfg.arrowLanes || cfg.lanes).forEach(function (lx, lane) { [-1, 0, 1].forEach(function (d) {
          var s = new THREE.Shape();
          if (d === 0) { s.moveTo(-0.14, 0); s.lineTo(0.14, 0); s.lineTo(0.14, 2.3); s.lineTo(0.6, 2.3); s.lineTo(0, 3.4); s.lineTo(-0.6, 2.3); s.lineTo(-0.14, 2.3); }
          else { s.moveTo(-0.14, 0); s.lineTo(0.14, 0); s.lineTo(0.14, 2.24); s.lineTo(d * 0.7, 2.24); s.lineTo(d * 0.7, 2.8); s.lineTo(d * 1.5, 2.1); s.lineTo(d * 0.7, 1.4); s.lineTo(d * 0.7, 1.96); s.lineTo(-0.14 * d * d, 1.96); s.lineTo(-0.14, 1.96); }
          s.closePath();
          var m = new THREE.Mesh(new THREE.ShapeGeometry(s), paint); m.rotation.x = -Math.PI / 2; m.position.set(lx, 0, 0); m.renderOrder = 2; g.add(m);
          g.userData.marks.push({ mesh: m, lane: lane, d: d });
        }); });
        return g;
      }
      // A person: a coloured body, a head, and two legs that swing as they walk.
      var skin = new THREE.MeshLambertMaterial({ color: 0xe8c9a6 }), trousers = new THREE.MeshLambertMaterial({ color: 0x2b3340 });
      function buildPerson() {
        var g = new THREE.Group(), u = g.userData;
        u.coat = new THREE.MeshLambertMaterial({ color: 0xd9534f });
        var body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.85, 10), u.coat); body.position.y = 1.25; g.add(body);
        var head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skin); head.position.y = 1.92; g.add(head);
        u.legs = [-0.13, 0.13].map(function (x) { var leg = new THREE.Group(); leg.position.set(x, 0.85, 0); leg.add(box(0.16, 0.85, 0.18, trousers, 0, -0.42, 0)); g.add(leg); return leg; });
        g.scale.setScalar(1.25);
        return g;
      }
      // A one-way sign: a blue board with a white arrow, on a pole.
      var arrowFace = null;
      function buildOneWay() {
        if (!arrowFace) {
          var c = document.createElement("canvas"); c.width = 192; c.height = 64; var x = c.getContext("2d");
          x.fillStyle = "#1b4fa0"; x.fillRect(0, 0, 192, 64); x.fillStyle = "#ffffff";
          x.beginPath(); x.moveTo(176, 32); x.lineTo(126, 8); x.lineTo(126, 23); x.lineTo(16, 23); x.lineTo(16, 41); x.lineTo(126, 41); x.lineTo(126, 56); x.closePath(); x.fill();
          arrowFace = new THREE.CanvasTexture(c);
        }
        var g = new THREE.Group();
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.4, 6), steel); pole.position.y = 1.7; g.add(pole);
        g.userData.board = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 1.1), new THREE.MeshBasicMaterial({ map: arrowFace, fog: false, side: THREE.DoubleSide }));
        g.userData.board.position.set(0, 3.9, 0.05); g.add(g.userData.board);
        return g;
      }
      var people = pool(buildPerson), oneWays = pool(buildOneWay), cacti = pool(buildCactus), towers = pool(buildTower), palms = pool(buildPalm), shops = pool(buildShop), lamps = pool(buildLamp), houses = pool(buildHouse);
      var cars = pool(buildCar), trees = pool(buildTree), poleLights = pool(buildPoleLight), gantries = pool(buildGantry), signs = pool(buildSign), arrows = pool(buildArrows);
      var me = casts(buildCar()); me.renderOrder = 6; scene.add(me);

      // At night the headlights light a pool of road ahead: a soft glow laid on the ground.
      var glowCanvas = document.createElement("canvas"); glowCanvas.width = glowCanvas.height = 128;
      (function () {
        var x = glowCanvas.getContext("2d"), grad = x.createRadialGradient(64, 64, 4, 64, 64, 62);
        grad.addColorStop(0, "rgba(255,244,206,0.5)"); grad.addColorStop(0.55, "rgba(255,244,206,0.18)"); grad.addColorStop(1, "rgba(255,244,206,0)");
        x.fillStyle = grad; x.fillRect(0, 0, 128, 128);
      })();
      var glow = new THREE.Mesh(new THREE.PlaneGeometry(26, 44), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowCanvas), transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false }));
      glow.rotation.x = -Math.PI / 2; glow.position.set(0, 0.02, -19); glow.renderOrder = 3; scene.add(glow);

      var sizeW = 0, sizeH = 0;
      return {
        begin: function () { count = 0; },
        // A flat shape on the ground, given by its corners in order.
        poly: function (pts, css) {
          var c = colourOf(css);
          for (var i = 1; i < pts.length - 1; i++) { corner(pts[0], c); corner(pts[i], c); corner(pts[i + 1], c); }
        },
        // A ribbon on the ground, given by matching points down its left and right edges.
        strip: function (left, right, css) {
          var c = colourOf(css);
          for (var i = 0; i < left.length - 1; i++) {
            corner(left[i], c); corner(right[i], c); corner(right[i + 1], c);
            corner(left[i], c); corner(right[i + 1], c); corner(left[i + 1], c);
          }
        },
        // Everything standing on the ground this frame, then draw. Returns the canvas holding the picture.
        render: function (things, mine, pxW, pxH, dark, grassCss, L) {
          if (pxW !== sizeW || pxH !== sizeH) { sizeW = pxW; sizeH = pxH; renderer.setSize(pxW, pxH, false); camera.aspect = pxW / pxH; camera.updateProjectionMatrix(); }
          geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.setDrawRange(0, count);
          grass.material.color.set(grassCss);
          // The place, time of day and weather set the haze and the light.
          L = L || { fog: dark ? "#04070c" : "#dcebe4", fogNear: dark ? 16 : 140, fogFar: dark ? 175 : 330, amb: dark ? 0.3 : 0.8, sun: dark ? 0.1 : 0.7, sunCol: "#fff4e0", sunAt: [-45, 70, 30] };
          scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
          ambient.intensity = L.amb; sun.intensity = L.sun; sun.color.set(L.sunCol); sun.position.set(L.sunAt[0], L.sunAt[1], L.sunAt[2]);
          ambient.groundColor.set(grassCss); cactusSkin.color.set(dark ? 0x173020 : 0x4f8a4a);
          sun.castShadow = !dark; shade.visible = !dark;
          leaf2.color.set(dark ? 0x10301c : 0x4fa463);
          leaf.color.set(dark ? 0x0d2616 : 0x3f8f55); bark.color.set(dark ? 0x1a140e : 0x70543a);
          glow.visible = dark;
          if (L.scroll) grainTex.offset.set((L.scroll[0] / 10) % 1, (L.scroll[1] / 10) % 1);   // 10 m of ground for each copy of the grain
          palmBark.color.set(dark ? 0x241d16 : 0x8a7458); frondSkin.color.set(dark ? 0x10301c : 0x4c9a4f); roofSkin.color.set(dark ? 0x15171b : 0x9a968c);
          [cars, trees, poleLights, gantries, signs, arrows, people, oneWays, cacti, towers, palms, shops, lamps, houses].forEach(function (p) { p.start(); });
          things.forEach(function (th) {
            if (th.tree) { var t = trees.take(); place(t, th.at, 0); t.scale.setScalar(th.tree); }
            else if (th.cactus) { var ca = cacti.take(); place(ca, th.at, th.spin); ca.scale.setScalar(th.cactus); }
            else if (th.palm) { var pm = palms.take(); place(pm, th.at, th.spin); pm.scale.setScalar(th.palm); }
            else if (th.lamp) { var lp = lamps.take(); place(lp, th.at, th.th + (th.lamp > 0 ? Math.PI : 0)); lp.userData.bulb.color.set(dark ? 0xfff1c4 : 0xdfe3e6); }
            else if (th.house) { var ho = houses.take(), hu = ho.userData; place(ho, th.at, th.th); hu.wall.color.set(HOUSE_WALLS[th.kind]); hu.roof.color.set(HOUSE_ROOFS[th.kind]); hu.win.color.set(dark ? 0xffd98a : 0x33434f); }
            else if (th.shop) {
              var sh = shops.take(), su = sh.userData; place(sh, th.at, th.th);
              su.body.scale.set(th.w, th.shop, th.d); su.body.position.y = th.shop / 2;
              var face = shopSkin(th.kind, dark); if (su.wall.map !== face) { su.wall.map = face; su.wall.emissiveMap = face; }
              su.wall.emissive.set(dark ? 0x6f6450 : 0x000000);
            }
            else if (th.tower) {
              var tw = towers.take(), tu = tw.userData; place(tw, th.at, th.th);
              tu.body.scale.set(th.w, th.tower, th.d); tu.body.position.y = th.tower / 2; tu.base.scale.set(th.w, 1, th.d);
              var skin = towerSkin(th.kind, dark); if (tu.wall.map !== skin) { tu.wall.map = skin; tu.wall.emissiveMap = skin; }
              tu.wall.emissive.set(dark ? 0x8a7a55 : 0x000000);       // lit windows glow after dark
            }
            else if (th.limit) { var s = signs.take(); place(s, th.at, th.th); s.userData.face.visible = !th.na; s.userData.board.visible = !!th.na; if (th.na) s.userData.board.material.map = boardFace(th.limit, th.unit); else s.userData.face.material.map = signFace(th.limit); }
            else if (th.light) { var l = poleLights.take(); place(l, th.at, th.th); lightHead(l.userData.head, th.light); }
            else if (th.gantry) {
              var gt = gantries.take(); place(gt, th.at, th.th);
              gt.userData.span(th.dirs.filter(function (d) { return d != null; }).length);
              gt.userData.heads.forEach(function (set3, i) { set3.forEach(function (h, d) { h.visible = d - 1 === th.dirs[i]; if (h.visible) lightHead(h, th.gantry[i]); }); });
            }
            else if (th.person) {
              var who = people.take(); place(who, th.at, th.th + (th.person.dir > 0 ? Math.PI / 2 : -Math.PI / 2));
              who.userData.coat.color.set(th.person.colour); if (dark) who.userData.coat.color.multiplyScalar(0.6);
              who.userData.legs[0].rotation.x = Math.sin(th.step) * 0.6; who.userData.legs[1].rotation.x = -Math.sin(th.step) * 0.6;
            }
            else if (th.oneway) { var ow = oneWays.take(); place(ow, th.at, th.th); ow.userData.board.scale.x = th.oneway; }
            else if (th.arrows) { var a = arrows.take(); place(a, th.at, th.th); a.userData.paint.color.set(dark ? 0xd9dde3 : 0xf2f2ee); a.userData.marks.forEach(function (mk) { var c = th.dirs[mk.lane]; mk.mesh.visible = c != null && (c === 3 || mk.d === c || (Math.abs(c) === 2 && (mk.d === 0 || mk.d === c / 2))); }); }
            else if (th.side) { var sc = cars.take(); place(sc, th.at, th.th); dressCar(sc, th.side, false, dark, dark ? 0.4 : 0); sc.userData.frame.visible = false; }
            else if (th.car) {
              var c = cars.take(); place(c, th.at, th.th);
              dressCar(c, th.car.colour, th.braking, dark, dark ? 0.45 : 0); c.userData.frame.visible = !!th.locked;
            }
          });
          [cars, trees, poleLights, gantries, signs, arrows, people, oneWays, cacti, towers, palms, shops, lamps, houses].forEach(function (p) { p.finish(); });
          // Your own car, at the middle of everything.
          me.position.set(0, mine.lift, 0); me.rotation.y = -mine.lean;
          me.userData.front.forEach(function (w) { w.rotation.y = -(mine.wheel || 0); });
          // The camera stays behind the car as the car swings into a corner or a lane change, so
          // it is the road that turns in front of you, as it does from the driving seat.
          var camTurn = (mine.lean || 0) * 0.7;
          camera.position.set(-Math.sin(camTurn) * 9, 5, Math.cos(camTurn) * 9);
          camera.rotation.order = "YXZ"; camera.rotation.set(-0.192, -camTurn, 0);
          dressCar(me, mine.colour, mine.braking, dark, 0);
          me.userData.blinkL.visible = mine.blink && mine.sides.indexOf(-1) >= 0; me.userData.blinkR.visible = mine.blink && mine.sides.indexOf(1) >= 0;
          me.traverse(function (o) { if (o.material && o.material.opacity !== undefined && o !== me.userData.frame) { o.material.transparent = mine.faded; o.material.opacity = mine.faded ? 0.45 : 1; } });
          renderer.render(scene, camera);
          return renderer.domElement;
        },
        dispose: function () { try { renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss(); } catch (e) {} }
      };
    }
  };
})();
