// A small 3D stage, built on three.js, shared by the first five games.
//
// Each game keeps its own rules and simply describes its picture with boxes and balls placed
// in "game coordinates": x pixels from the left, y pixels from the top (the same numbers the
// flat drawing used), plus z for depth, where bigger z is nearer to you. The camera looks
// straight at the playing surface, so a thing at z = 0 appears exactly where the flat drawing
// put it, and taps and drags still land where they should.
//
// The stage also runs simple physics for loose pieces: they are thrown, fall under gravity,
// tumble, bounce on the floor, come to rest and fade away.
//
// If three.js or WebGL is not available, make() returns null and the game draws itself flat.
(function () {
  var shared = null, sharedFailed = false;                 // one renderer for all the games
  function renderer(THREE) {
    if (shared) return shared;
    try {
      shared = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      shared.shadowMap.enabled = true;
      shared.shadowMap.type = THREE.PCFSoftShadowMap;
      shared.setClearColor(0x000000, 0);
    } catch (e) { shared = null; }                            // not for good: it is tried again later (see only-3d.js)
    return shared;
  }
  // A rough, speckled surface with darker edges, so a plain box reads as fired clay or stone.
  var rough = null;
  function roughTexture(THREE) {
    if (rough) return rough;
    var c = document.createElement("canvas"); c.width = c.height = 128;
    var x = c.getContext("2d");
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, 128, 128);
    for (var i = 0; i < 1400; i++) {
      var v = 150 + Math.floor(Math.random() * 105);
      x.fillStyle = "rgba(" + v + "," + v + "," + v + "," + (0.1 + Math.random() * 0.25) + ")";
      x.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3, 1 + Math.random() * 2);
    }
    var edge = x.createRadialGradient(64, 64, 38, 64, 64, 92);
    edge.addColorStop(0, "rgba(0,0,0,0)"); edge.addColorStop(1, "rgba(0,0,0,0.3)");
    x.fillStyle = edge; x.fillRect(0, 0, 128, 128);
    rough = new THREE.CanvasTexture(c);
    return rough;
  }

  // What glossy things on the stage mirror: a small stand-in room made once for each renderer,
  // pale above, warm below, with one bright patch where the light comes from.
  var envOf = null, envTex = null;
  function roomLight(THREE, gl) {
    if (envOf === gl && envTex) return envTex;
    try {
      var sc = new THREE.Scene(), cv = document.createElement("canvas"); cv.width = 4; cv.height = 128;
      var c = cv.getContext("2d"), g = c.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, "#aeb9c2"); g.addColorStop(0.45, "#8e9aa3"); g.addColorStop(0.55, "#6f6555"); g.addColorStop(1, "#3c352c"); c.fillStyle = g; c.fillRect(0, 0, 4, 128);
      var dome = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 12), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.BackSide })); sc.add(dome);
      var bright = new THREE.Mesh(new THREE.SphereGeometry(7, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); bright.position.set(-16, 24, 22); sc.add(bright);
      var pm = new THREE.PMREMGenerator(gl); envTex = pm.fromScene(sc, 0.04).texture; envOf = gl; pm.dispose();
      dome.geometry.dispose(); dome.material.map.dispose(); dome.material.dispose(); bright.geometry.dispose(); bright.material.dispose();
    } catch (e) { envTex = null; envOf = null; }
    return envTex;
  }

  window.Stage3D = {
    // Throw the shared renderer away: the next picture gets a new one (see only-3d.js). The scenes themselves are kept.
    reset: function () { if (shared) { try { shared.dispose(); if (shared.forceContextLoss) shared.forceContextLoss(); } catch (e) {} } shared = null; },
    // o.W, o.H: the game's size. o.backZ: how far back the wall behind everything is.
    // o.down: "y" when loose pieces fall down the screen (a side view), "z" when they fall away
    // from you onto the playing surface (a view from above). o.floorY: where the floor is, for "y".
    make: function (o) {
      var THREE = window.THREE;
      if (!THREE) return null;
      var gl = renderer(THREE);
      if (!gl) return null;
      var W = o.W, H = o.H, down = o.down || "y";
      var scene = new THREE.Scene();
      var DIST = H * 1.5;                                  // nearer means stronger perspective
      var camera = new THREE.PerspectiveCamera(2 * Math.atan(H / 2 / DIST) * 180 / Math.PI, W / H, 10, DIST * 4);
      camera.position.set(0, 0, DIST);
      var topFov = camera.fov, camHome = new THREE.Vector3(0, 0, DIST), camLook = null, viewKey = "";
      var ambient = new THREE.AmbientLight(0xffffff, 0.6), sun = new THREE.DirectionalLight(0xffffff, 0.85);
      sun.position.set(-W * 0.45, H * 0.75, 420);
      sun.castShadow = true;
      var reach = Math.max(W, H) * 0.8, sc = sun.shadow.camera;
      sc.left = -reach; sc.right = reach; sc.top = reach; sc.bottom = -reach; sc.near = 10; sc.far = 1400;
      sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0015; sun.shadow.radius = 3;
      scene.add(ambient); scene.add(sun);

      var mats = {};
      // A material for a CSS colour. kind: "rough" (brick or stone), "shiny" (ball or plastic),
      // "glow" (lit from inside), or "plain". opacity under 1 makes it see-through.
      function mat(css, kind, opacity) {
        var key = css + "|" + (kind || "plain") + "|" + (opacity === undefined ? 1 : opacity);
        if (mats[key]) return mats[key];
        // Everything but rough stone has a clear coat over its own colour, as on the cars in Drive
        // around, and mirrors the light of the room (see roomLight above).
        var m = kind === "rough" ? new THREE.MeshStandardMaterial({ color: new THREE.Color(css), roughness: 0.92, metalness: 0.02, envMapIntensity: 0.12 })
          : new THREE.MeshPhysicalMaterial({ color: new THREE.Color(css), roughness: 0.6, metalness: 0.02, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 0.22 });
        if (kind === "rough") m.map = roughTexture(THREE);
        if (kind === "shiny") { m.roughness = 0.2; m.metalness = 0.12; m.clearcoat = 1; m.clearcoatRoughness = 0.05; m.envMapIntensity = 0.4; }
        if (kind === "glow") { m.emissive = new THREE.Color(css); m.emissiveIntensity = 0.55; m.roughness = 0.4; }
        if (opacity !== undefined && opacity < 1) { m.transparent = true; m.opacity = opacity; m.depthWrite = false; }
        return (mats[key] = m);
      }
      function put(obj, x, y, z) { obj.position.set(x - W / 2, H / 2 - y, z || 0); return obj; }
      function add(mesh, shadow) {
        mesh.castShadow = shadow !== false; mesh.receiveShadow = true;
        scene.add(mesh); return mesh;
      }
      var unitBox = new THREE.BoxGeometry(1, 1, 1), unitBall = new THREE.SphereGeometry(1, 28, 20), unitGem = new THREE.OctahedronGeometry(1, 0);
      var shadowOnly = null;
      var back = new THREE.Mesh(new THREE.PlaneGeometry(W * 4, H * 4), mat("#888888"));
      back.position.z = o.backZ === undefined ? -30 : o.backZ; back.receiveShadow = true; scene.add(back);

      // ---- Loose pieces
      var loose = [], GRAV = o.gravity || 900, floorAt = down === "y" ? H / 2 - (o.floorY === undefined ? H : o.floorY) : (o.floorZ || 0);
      function toss(x, y, z, p) {                          // p: w, h, d, css, kind, v [x, y, z] in game directions, spin, life
        if (loose.length > 150) { var old = loose.shift(); scene.remove(old.mesh); }
        var mesh = new THREE.Mesh(unitBox, mat(p.css, p.kind || "rough"));
        mesh.scale.set(p.w, p.h, p.d); put(mesh, x, y, z);
        mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
        var s = p.spin === undefined ? 6 : p.spin;
        loose.push({
          mesh: mesh, vx: p.v[0], vy: -p.v[1], vz: p.v[2], life: p.life || 2.6, size: [p.w, p.h, p.d],
          wx: (Math.random() - 0.5) * s, wy: (Math.random() - 0.5) * s, wz: (Math.random() - 0.5) * s,
          half: Math.max(p.w, p.h, p.d) * 0.4
        });
      }
      function stepLoose(dt) {
        for (var i = loose.length - 1; i >= 0; i--) {
          var q = loose[i], m = q.mesh, pos = m.position;
          if (down === "y") q.vy -= GRAV * dt; else q.vz -= GRAV * dt;
          pos.x += q.vx * dt; pos.y += q.vy * dt; pos.z += q.vz * dt;
          m.rotation.x += q.wx * dt; m.rotation.y += q.wy * dt; m.rotation.z += q.wz * dt;
          var axis = down === "y" ? "y" : "z", vel = down === "y" ? "vy" : "vz";
          if (pos[axis] - q.half < floorAt && q[vel] < 0) {     // it hit the floor: bounce, lose speed, spin less
            pos[axis] = floorAt + q.half;
            q[vel] = Math.abs(q[vel]) > 60 ? -q[vel] * 0.38 : 0;
            if (down === "y") { q.vx *= 0.72; q.vz *= 0.72; } else { q.vx *= 0.72; q.vy *= 0.72; }
            q.wx *= 0.55; q.wy *= 0.55; q.wz *= 0.55;
          }
          q.life -= dt;
          var k = q.life < 0.45 ? Math.max(0.001, q.life / 0.45) : 1;
          m.scale.set(q.size[0] * k, q.size[1] * k, q.size[2] * k);
          if (q.life <= 0) { scene.remove(m); loose.splice(i, 1); }
        }
      }

      // In an expanded window the page can make the picture wider than the game: "side" is how many
      // game units of extra room there are on each side. The camera sees more to the left and right.
      var last = 0, shake = 0, sizeW = 0, sizeH = 0, side = 0, stage;
      stage = {
        THREE: THREE, scene: scene, dt: 0.016, mat: mat, put: put,
        box: function (w, h, d, material, shadow) { var m = new THREE.Mesh(unitBox, material); m.scale.set(w, h, d); return add(m, shadow); },
        ball: function (r, material) { var m = new THREE.Mesh(unitBall, material); m.scale.set(r, r, r); return add(m); },
        gem: function (r, material) { var m = new THREE.Mesh(unitGem, material); m.scale.set(r, r, r); return add(m); },
        mesh: function (geometry, material, shadow) { return add(new THREE.Mesh(geometry, material), shadow); },
        group: function () { var gp = new THREE.Group(); scene.add(gp); return gp; },
        // The wall or table behind everything: a colour, or null for see-through with only the
        // shadows showing, so a picture already painted underneath shows through.
        backdrop: function (css, bare) { back.visible = !bare;     // bare: nothing behind at all, not even shadows
          back.material = css ? mat(css) : (shadowOnly || (shadowOnly = new THREE.ShadowMaterial({ opacity: 0.32 }))); },
        // The same, but with a painted picture on it (a canvas, stretched over the part of the table you can see and a
        // little more): for light that is painted on. key names the picture, so that each is only turned into a texture once.
        backdropPicture: function (key, paint) {
          var id = "picture|" + key;
          if (!mats[id]) {
            var cv = document.createElement("canvas"); cv.width = cv.height = 512; paint(cv.getContext("2d"), 512, 512);
            var tx = new THREE.CanvasTexture(cv); tx.encoding = THREE.sRGBEncoding;
            tx.repeat.set(2, 2); tx.offset.set(-0.5, -0.5); tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping;      // the picture covers the middle half of the big sheet
            mats[id] = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tx, roughness: 0.78, metalness: 0, envMapIntensity: 0.1 });
          }
          back.visible = true; back.material = mats[id];
        },
        toss: toss,
        // Where you look from. null: straight down from above. Otherwise { pos: [x, y, z],
        // look: [x, y, z], fov }, measured from the middle of the game with z as height.
        view: function (v) {
          var key = v ? v.pos.join() + "|" + v.look.join() + "|" + v.fov + "|" + (v.upright ? 1 : 0) : "";
          if (key === viewKey) return;
          viewKey = key;
          if (v) { camHome.set(v.pos[0], v.pos[1], v.pos[2]); camLook = new THREE.Vector3(v.look[0], v.look[1], v.look[2]); camera.up.set(0, v.upright ? 1 : 0, v.upright ? 0 : 1); camera.fov = v.fov; }     // upright: for a scene that stands up in front of you
          else { camHome.set(0, 0, DIST); camLook = null; camera.up.set(0, 1, 0); camera.rotation.set(0, 0, 0); camera.fov = topFov; }
          camera.position.copy(camHome); if (camLook) camera.lookAt(camLook);
          camera.updateProjectionMatrix(); camera.updateMatrixWorld();
        },
        // The spot on the table (height 0) under a point of the screen, in game units.
        toTable: function (p) {
          var v = new THREE.Vector3((p.x + side) / (W + 2 * side) * 2 - 1, 1 - p.y / H * 2, 0.5).unproject(camera), from = camera.position;
          var dz = v.z - from.z, t = dz ? -from.z / dz : 0;
          return { x: from.x + (v.x - from.x) * t + W / 2, y: H / 2 - (from.y + (v.y - from.y) * t) };
        },
        // Where a point of the game (z: its height) shows on the screen.
        toScreen: function (x, y, z) {
          var v = new THREE.Vector3(x - W / 2, H / 2 - y, z || 0).project(camera);
          return { x: (v.x + 1) / 2 * (W + 2 * side) - side, y: (1 - v.y) / 2 * H };
        },
        // A burst of small chunks thrown outwards from one spot.
        burst: function (x, y, z, p) {
          for (var i = 0; i < (p.n || 6); i++) {
            var a = Math.random() * Math.PI * 2, sp = (p.speed || 120) * (0.4 + Math.random() * 0.8), sz = (p.size || 5) * (0.5 + Math.random() * 0.8);
            var dir = down === "y" ? [Math.cos(a) * sp, Math.sin(a) * sp - (p.lift || 60), (Math.random() - 0.2) * sp * 0.6]
                                   : [Math.cos(a) * sp, Math.sin(a) * sp, (p.lift || 160) * (0.5 + Math.random())];
            if (p.push) { dir[0] += p.push[0]; dir[1] += p.push[1]; }
            toss(x, y, z, { w: sz, h: sz * (0.6 + Math.random() * 0.5), d: sz * 0.8, css: p.css, kind: p.kind, v: dir, spin: 14, life: (p.life || 1.6) * (0.7 + Math.random() * 0.6) });
          }
        },
        shake: function (by) { shake = Math.max(shake, by); },
        // Draw the scene into the game's own canvas. Returns false if it could not, so the game can draw flat.
        render: function (ctx, dark, still) {
          try {
            var now = performance.now(), dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
            last = now; stage.dt = dt;
            var tr = ctx.getTransform ? ctx.getTransform() : null, scale = tr ? tr.a : 1, m = tr && tr.a ? Math.max(0, Math.round(tr.e / tr.a * 100) / 100) : 0;
            if (m !== side) { side = m; camera.aspect = (W + 2 * side) / H; camera.updateProjectionMatrix(); }
            scale = Math.min(scale, Math.sqrt(4200000 / ((W + 2 * side) * H)));
            var pw = Math.round((W + 2 * side) * scale), ph = Math.round(H * scale);
            gl = renderer(THREE);                            // the shared renderer may have been replaced since last time
            if (!gl || gl.getContext().isContextLost()) return false;
            if (pw !== sizeW || ph !== sizeH || gl.domElement.width !== pw || gl.domElement.height !== ph) { sizeW = pw; sizeH = ph; gl.setSize(pw, ph, false); }
            stepLoose(dt);
            ambient.intensity = dark ? 0.38 : 0.55; sun.intensity = dark ? 0.7 : 0.85;      // (a little less than before: the room's own light now adds to it)
            shake = still ? 0 : Math.max(0, shake - 14 * dt);
            camera.position.copy(camHome);
            if (shake) { camera.position.x += (Math.random() - 0.5) * shake; camera.position[camLook ? "z" : "y"] += (Math.random() - 0.5) * shake; }
            if (camLook) camera.lookAt(camLook);
            camera.updateMatrixWorld();
            scene.environment = roomLight(THREE, gl);
            gl.render(scene, camera);
            ctx.drawImage(gl.domElement, -side, 0, W + 2 * side, H);
            return true;
          } catch (e) { return false; }
        },
        dispose: function () {
          loose.forEach(function (q) { scene.remove(q.mesh); }); loose.length = 0;
          scene.traverse(function (obj) { if (obj.geometry && obj.geometry !== unitBox && obj.geometry !== unitBall && obj.geometry !== unitGem) obj.geometry.dispose(); });
          for (var k in mats) mats[k].dispose();
        }
      };
      return stage;
    },
    dark: function () { return !!(window.RelaxBackground && window.RelaxBackground.isDark && window.RelaxBackground.isDark()); }
  };
})();
