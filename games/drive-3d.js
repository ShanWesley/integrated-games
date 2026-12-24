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
      renderer.setClearColor(0x000000, 0);                  // see-through: the sky and hills are painted behind it

      var scene = new THREE.Scene();
      // The camera sits 9 m behind and 5 m above the car, looking slightly down, the same as the flat view.
      var camera = new THREE.PerspectiveCamera(74.7, 320 / 290, 0.5, 700);
      camera.position.set(0, 5, 9);
      camera.rotation.set(-0.192, 0, 0);
      scene.fog = new THREE.Fog(0xdcebe4, 140, 330);        // distance haze by day, darkness at night
      var ambient = new THREE.AmbientLight(0xffffff, 0.8), sun = new THREE.DirectionalLight(0xffffff, 0.55);
      sun.position.set(-30, 60, 20);
      scene.add(ambient); scene.add(sun);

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
            if (used >= items.length) { var made = build(); made.renderOrder = 5; scene.add(made); items.push(made); }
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
      var glass = new THREE.MeshLambertMaterial({ color: 0x1d2733 }), tyre = new THREE.MeshLambertMaterial({ color: 0x11151b });
      var steel = new THREE.MeshLambertMaterial({ color: 0x2a2f38 });
      function buildCar() {                                 // nose towards minus z, so its tail lamps face a camera behind it
        var car = new THREE.Group(), u = car.userData;
        u.body = new THREE.MeshLambertMaterial({ color: 0xc9483b });
        u.tail = new THREE.MeshBasicMaterial({ color: 0x8f2019, fog: false });
        u.head = new THREE.MeshBasicMaterial({ color: 0xf4f1dc, fog: false });
        car.add(box(1.9, 0.7, 4.4, u.body, 0, 0.65, 0));
        car.add(box(1.6, 0.55, 2.2, glass, 0, 1.25, 0.25));
        [[-0.9, 1.35], [0.9, 1.35], [-0.9, -1.35], [0.9, -1.35]].forEach(function (w) { car.add(box(0.24, 0.6, 0.72, tyre, w[0], 0.3, w[1])); });
        car.add(box(0.42, 0.2, 0.08, u.tail, -0.66, 0.78, 2.21)); car.add(box(0.42, 0.2, 0.08, u.tail, 0.66, 0.78, 2.21));
        car.add(box(0.42, 0.2, 0.08, u.head, -0.66, 0.72, -2.21)); car.add(box(0.42, 0.2, 0.08, u.head, 0.66, 0.72, -2.21));
        u.blinkL = box(0.3, 0.24, 0.1, new THREE.MeshBasicMaterial({ color: 0xffb52e, fog: false }), -0.84, 0.8, 2.22);
        u.blinkR = box(0.3, 0.24, 0.1, u.blinkL.material, 0.84, 0.8, 2.22);
        u.blinkL.visible = false; u.blinkR.visible = false; car.add(u.blinkL); car.add(u.blinkR);
        // A green frame, shown round the car that cruise is following.
        u.frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.5, 1.9, 5)), new THREE.LineBasicMaterial({ color: 0x3ddc84, fog: false }));
        u.frame.position.y = 0.95; u.frame.visible = false; car.add(u.frame);
        return car;
      }
      function dressCar(car, colour, brake, dark, dim) {
        var u = car.userData;
        u.body.color.set(colour); if (dim) u.body.color.multiplyScalar(1 - dim * 0.8);
        u.tail.color.set(brake ? 0xff3b2f : (dark ? 0xc92d24 : 0x8f2019));
        u.head.color.set(dark ? 0xfff6c9 : 0xe9e6d2);
      }
      var bark = new THREE.MeshLambertMaterial({ color: 0x70543a }), leaf = new THREE.MeshLambertMaterial({ color: 0x3f8f55 });
      function buildTree() {
        var tree = new THREE.Group();
        var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.4, 6), bark); trunk.position.y = 1.2; tree.add(trunk);
        var crown = new THREE.Mesh(new THREE.SphereGeometry(1.8, 8, 6), leaf); crown.position.y = 3.6; tree.add(crown);
        return tree;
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
        [from, to].forEach(function (x) { var post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 6.9, 6), steel); post.position.set(x, 3.45, 0); g.add(post); });
        g.add(box(to - from, 0.25, 0.25, steel, (from + to) / 2, 6.9, 0));
        // Over each lane hang three heads, one of each kind (left arrow, round, right arrow). Only the
        // one that matches what that lane does at this junction is shown.
        g.userData.heads = cfg.lanes.map(function (lx) {
          return [-1, 0, 1].map(function (d) { var head = buildHead(d); head.position.set(lx, 5.6, 0); head.scale.setScalar(1.45); g.add(head); return head; });
        });
        return g;
      }
      // Speed limit sign: the number is painted onto a small canvas and used as the sign's face.
      var faces = {};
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
        return g;
      }
      // Lane arrows painted on the road before a major junction: left, straight on, right.
      function buildArrows() {
        var g = new THREE.Group(), paint = new THREE.MeshBasicMaterial({ color: 0xf2f2ee, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
        g.userData.paint = paint;
        g.userData.marks = [];
        cfg.lanes.forEach(function (lx, lane) { [-1, 0, 1].forEach(function (d) {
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
      var people = pool(buildPerson), oneWays = pool(buildOneWay);
      var cars = pool(buildCar), trees = pool(buildTree), poleLights = pool(buildPoleLight), gantries = pool(buildGantry), signs = pool(buildSign), arrows = pool(buildArrows);
      var me = buildCar(); me.renderOrder = 6; scene.add(me);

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
        render: function (things, mine, pxW, pxH, dark, grassCss) {
          if (pxW !== sizeW || pxH !== sizeH) { sizeW = pxW; sizeH = pxH; renderer.setSize(pxW, pxH, false); camera.aspect = pxW / pxH; camera.updateProjectionMatrix(); }
          geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.setDrawRange(0, count);
          grass.material.color.set(grassCss);
          scene.fog.color.set(dark ? 0x04070c : 0xdcebe4); scene.fog.near = dark ? 16 : 140; scene.fog.far = dark ? 175 : 330;
          ambient.intensity = dark ? 0.3 : 0.8; sun.intensity = dark ? 0.1 : 0.55;
          leaf.color.set(dark ? 0x0d2616 : 0x3f8f55); bark.color.set(dark ? 0x1a140e : 0x70543a);
          glow.visible = dark;
          [cars, trees, poleLights, gantries, signs, arrows, people, oneWays].forEach(function (p) { p.start(); });
          things.forEach(function (th) {
            if (th.tree) { var t = trees.take(); place(t, th.at, 0); t.scale.setScalar(th.tree); }
            else if (th.limit) { var s = signs.take(); place(s, th.at, th.th); s.userData.face.material.map = signFace(th.limit); }
            else if (th.light) { var l = poleLights.take(); place(l, th.at, th.th); lightHead(l.userData.head, th.light); }
            else if (th.gantry) {
              var gt = gantries.take(); place(gt, th.at, th.th);
              gt.userData.heads.forEach(function (set3, i) { set3.forEach(function (h, d) { h.visible = d - 1 === th.dirs[i]; if (h.visible) lightHead(h, th.gantry[i]); }); });
            }
            else if (th.person) {
              var who = people.take(); place(who, th.at, th.th + (th.person.dir > 0 ? Math.PI / 2 : -Math.PI / 2));
              who.userData.coat.color.set(th.person.colour); if (dark) who.userData.coat.color.multiplyScalar(0.6);
              who.userData.legs[0].rotation.x = Math.sin(th.step) * 0.6; who.userData.legs[1].rotation.x = -Math.sin(th.step) * 0.6;
            }
            else if (th.oneway) { var ow = oneWays.take(); place(ow, th.at, th.th); ow.userData.board.scale.x = th.oneway; }
            else if (th.arrows) { var a = arrows.take(); place(a, th.at, th.th); a.userData.paint.color.set(dark ? 0xd9dde3 : 0xf2f2ee); a.userData.marks.forEach(function (mk) { mk.mesh.visible = mk.d === th.dirs[mk.lane]; }); }
            else if (th.side) { var sc = cars.take(); place(sc, th.at, th.th); dressCar(sc, th.side, false, dark, dark ? 0.4 : 0); sc.userData.frame.visible = false; }
            else if (th.car) {
              var c = cars.take(); place(c, th.at, th.th);
              dressCar(c, th.car.colour, th.braking, dark, dark ? 0.45 : 0); c.userData.frame.visible = !!th.locked;
            }
          });
          [cars, trees, poleLights, gantries, signs, arrows, people, oneWays].forEach(function (p) { p.finish(); });
          // Your own car, at the middle of everything.
          me.position.set(0, mine.lift, 0); me.rotation.y = -mine.lean;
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
