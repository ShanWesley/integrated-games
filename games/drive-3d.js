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
      function casts(obj) { obj.traverse(function (o) { if (o.isMesh && o.material.type !== "MeshBasicMaterial") o.castShadow = true; }); return obj; }

      // ---- The ground: grass, then every painted shape of road and marking, in the order given.
      // They all lie flat at height 0, so they are drawn in order without depth testing,
      // exactly like paint on paper. Cars and trees are drawn afterwards, on top.
      //
      // The ground has its own small program for the graphics chip (a "shader"). For every dot
      // of ground it works out three things:
      //   shade  - is this spot in something's shadow? Grass in shade turns a deeper green.
      //   sheen  - tarmac shines where the sun glances off it towards you, with a sparkle from
      //            the grit in the surface. Painted lines shine a little less.
      //   mirror - far ahead you see the road at a shallow angle, and it reflects the pale sky.
      var GROUND_VERT = [
        "#ifndef FLAT", "attribute vec3 aCol;", "attribute float aKind;", "#endif",
        "varying vec3 vCol;", "varying float vKind;", "varying vec3 vWorld;",
        "#include <common>", "#include <fog_pars_vertex>", "#include <shadowmap_pars_vertex>",
        "void main() {",
        "  #ifdef FLAT", "    vCol = vec3(1.0); vKind = -1.0;", "  #else", "    vCol = aCol; vKind = aKind;", "  #endif",
        "  #include <begin_vertex>", "  #include <project_vertex>",
        "  vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);",
        "  vec3 transformedNormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);",      // the ground faces straight up
        "  #include <shadowmap_vertex>", "  #include <fog_vertex>",
        "  vWorld = worldPosition.xyz;",
        "}"].join("\n");
      var GROUND_FRAG = [
        "uniform vec3 uFlat;", "uniform vec3 uSunDir;", "uniform vec3 uSunCol;", "uniform float uSheen;", "uniform vec3 uSky;", "uniform float uMirror;",
        "uniform vec3 uShadeGround;", "uniform vec3 uShadeRoad;", "uniform vec2 uScroll;", "uniform float uTuft;", "uniform float uWet;", "uniform float uTime;",
        "varying vec3 vCol;", "varying float vKind;", "varying vec3 vWorld;",
        "#include <common>", "#include <packing>", "#include <fog_pars_fragment>", "#include <bsdfs>", "#include <lights_pars_begin>",
        "#include <shadowmap_pars_fragment>", "#include <shadowmask_pars_fragment>",
        // A repeatable "random" number for each spot. (No sine in it: on phones and tablets a sine of
        // a large number is not exact enough, and the pattern breaks up into bands.)
        "float grit(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }",
        // Smooth blotches: grit blended between neighbouring spots. "wrap" is how many spots the
        // pattern takes to repeat along the road, so it joins up when the road distance starts again from 0.
        "float blotch(vec2 q, float wrap) {",
        "  vec2 c = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);",
        "  float y0 = mod(c.y, wrap), y1 = mod(c.y + 1.0, wrap);",
        "  return mix(mix(grit(vec2(c.x, y0)), grit(vec2(c.x + 1.0, y0)), f.x), mix(grit(vec2(c.x, y1)), grit(vec2(c.x + 1.0, y1)), f.x), f.y);",
        "}",
        // Is this spot in the sun? One look at the sun's shadow picture, blended between its four
        // nearest dots, gives a smooth edge at a fraction of the usual cost. The ground is
        // painted in layers, so a cheap test matters: it runs for every layer.
        "#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0",
        "float look(vec2 uv, float z, vec2 size) {",          // one look, blended between the four nearest dots of the shadow picture
        "  vec2 st = uv * size - 0.5, f = fract(st), at = (floor(st) + 0.5) / size, d = 1.0 / size;",
        "  float a = texture2DCompare(directionalShadowMap[0], at, z), b = texture2DCompare(directionalShadowMap[0], at + vec2(d.x, 0.0), z);",
        "  float c = texture2DCompare(directionalShadowMap[0], at + vec2(0.0, d.y), z), e = texture2DCompare(directionalShadowMap[0], at + d, z);",
        "  return mix(mix(a, b, f.x), mix(c, e, f.x), f.y);",
        "}",
        "#endif",
        "float sunlit() {",
        "  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0",
        "    vec4 sc = vDirectionalShadowCoord[0]; sc.xyz /= sc.w; sc.z += directionalLightShadows[0].shadowBias;",
        "    if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 1.0;",
        "    return look(sc.xy, sc.z, directionalLightShadows[0].shadowMapSize);",
        "  #else",
        "    return 1.0;",
        "  #endif",
        "}",
        "void main() {",
        "  #ifdef FLAT", "    vec3 col = uFlat;", "  #else", "    vec3 col = vCol;", "  #endif",
        "  float lit = sunlit();",                           // 1 in the sun, 0 in shade
        "  float road = step(0.5, vKind);",
        // The ground beside the road has a surface, not one flat colour.
        //   Grass runs from a light green to a deep one, as the leaves of the trees do: fine blades
        //   close to you, patches a few metres wide further off. Here and there a spot is a darker
        //   green, and here and there one has dried out and gone yellowish.
        //   Desert sand has wind ripples and darker, stony stretches. City ground is paving slabs.
        "  vec2 gp = vec2(vWorld.x + uScroll.x, uScroll.y - vWorld.z);",
        "  float away = length(cameraPosition - vWorld);",
        "  if (uTuft > 0.0 && vKind < -0.5) {",
        "    float near = clamp(1.0 - away / 46.0, 0.0, 1.0);",
        "    float wide = blotch(gp * 0.3, 300.0), big = blotch(gp * 0.05 + 3.7, 50.0), dry = blotch(gp * 0.08 + 11.3, 80.0);",
        "    if (uTuft < 1.5) {",
        "      float fine = near > 0.0 ? mix(blotch(gp * vec2(7.0, 4.0), 4000.0), blotch(gp * 2.2, 2200.0), 0.45) : 0.5;",
        "      col *= mix(0.8, 1.17, mix(smoothstep(0.2, 0.8, wide), fine, 0.6 * near));",
        "      col *= mix(vec3(1.0), vec3(0.6, 0.76, 0.58), smoothstep(0.56, 0.8, big));",
        "      col = mix(col, col * vec3(1.45, 1.2, 0.6), smoothstep(0.58, 0.82, dry) * 0.7);",
        "    } else if (uTuft < 2.5) {",
        "      float ripple = 0.5 + 0.5 * sin(gp.y * 3.14159265 + wide * 7.0 + gp.x * 0.6);",
        "      col *= 0.92 + 0.12 * wide + 0.07 * (ripple - 0.5) * near;",
        "      col *= mix(vec3(1.0), vec3(0.84, 0.78, 0.72), smoothstep(0.6, 0.85, big));",
        "      col = mix(col, col * vec3(1.08, 1.04, 0.9), smoothstep(0.62, 0.85, dry) * 0.6);",
        "    } else {",
        "      vec2 slab = fract(gp / 1.25);",
        "      col *= (0.94 + 0.1 * wide) * (1.0 - 0.13 * max(step(slab.x, 0.035), step(slab.y, 0.035)) * near);",
        "      col *= mix(vec3(1.0), vec3(0.88), smoothstep(0.62, 0.85, big));",
        "    }",
        "  }",
        "  col *= mix(mix(uShadeGround, uShadeRoad, road), vec3(1.0), lit);",
        "  #ifndef FLAT",
        "  if (road > 0.5) {",
        "    vec3 toEye = cameraPosition - vWorld; float far = length(toEye); vec3 V = toEye / far;",
        // Tarmac is not one flat grey either: darker and paler blotches, and long streaks where the wheels run.
        "    if (vKind < 1.5) col *= 0.9 + 0.2 * mix(blotch(gp * 0.4, 400.0), blotch(vec2(gp.x * 1.7, gp.y * 0.1), 100.0), 0.45);",
        "    vec2 cell = floor(gp * 22.0); cell.y = mod(cell.y, 22000.0);",       // grains of grit about 5 cm across, fixed to the road
        "    vec3 N = normalize(vec3((grit(cell) - 0.5) * 0.3, 1.0, (grit(cell + 17.0) - 0.5) * 0.3));",
        "    vec3 H = normalize(uSunDir + V);",
        "    float gloss = vKind > 1.5 ? 0.55 : 1.0;",
        "    float sparkle = pow(max(dot(N, H), 0.0), 220.0) * clamp(1.0 - far / 34.0, 0.0, 1.0);",
        "    float glow = pow(max(H.y, 0.0), 34.0);",
        "    float graze = pow(1.0 - max(V.y, 0.0), 5.0);",
        "    col += uSunCol * (sparkle * 0.11 + glow * 0.5) * uSheen * gloss * (0.25 + 0.75 * lit);",
        "    col = mix(col, uSky, graze * uMirror * gloss);",
        // In the rain the road is wet all over: a film of water that mirrors the sky, more so where
        // it lies thicker. Here and there it has gathered into a puddle, a flat mirror with rings
        // spreading where the drops land. Close to you the drops splash up as tiny pale specks.
        "    if (uWet > 0.0) {",
        "      col *= 1.0 - 0.3 * uWet;",                                             // wet tarmac is darker, which is what makes its shine stand out
        "      float film = uWet * (0.5 + 0.4 * blotch(gp * 1.1, 1100.0));",
        "      col = mix(col, uSky, film * (0.05 + 0.85 * graze));",
        // The slick, glassy look of a wet road: long streaks of light lying on it towards the
        // light, and glints off the film of water close to you.
        "      float streak = blotch(vec2(gp.x * 2.6, gp.y * 0.07), 70.0);",
        "      col += uSunCol * (pow(max(H.y, 0.0), 26.0) * (0.12 + 0.75 * streak * streak) + pow(max(dot(N, H), 0.0), 60.0) * 0.15 * clamp(1.0 - far / 60.0, 0.0, 1.0)) * uWet * gloss * min(1.0, uSheen * 1.6 + 0.12);",
        "      float deep = blotch(gp * vec2(0.5, 0.2) + 5.3, 200.0), pud = smoothstep(0.73, 0.76, deep) * uWet;",
        "      vec2 rq = gp * 1.7, rc = floor(rq), rf = fract(rq) - 0.5; rc.y = mod(rc.y, 1700.0);",
        "      float ph = fract(uTime * 1.1 + grit(rc) * 7.0);",
        "      float ring = smoothstep(0.05, 0.0, abs(length(rf) - ph * 0.42)) * (1.0 - ph) * clamp(1.0 - far / 40.0, 0.0, 1.0);",
        "      col *= 1.0 - 0.3 * uWet * smoothstep(0.69, 0.73, deep) * (1.0 - pud);",      // the damp, darker rim round a puddle
        "      col = mix(col, uSky * (0.95 + 0.55 * ring) + uSunCol * glow * 0.25, pud * (0.72 + 0.25 * graze));",
        "      vec2 sq = gp * 7.0, sc2 = floor(sq); sc2.y = mod(sc2.y, 7000.0);",
        "      float splash = step(0.99, grit(sc2 + floor(uTime * 12.0) * 0.37)) * smoothstep(0.3, 0.12, length(fract(sq) - 0.5)) * clamp(1.0 - far / 26.0, 0.0, 1.0);",
        "      col += vec3(0.13) * splash * uWet;",
        "    }",
        "  }",
        "  #endif",
        "  gl_FragColor = vec4(col, 1.0);",
        "  #include <fog_fragment>",
        "}"].join("\n");
      var groundSkins = [];
      function groundSkin(flat) {
        var m = new THREE.ShaderMaterial({
          uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog, {
            uFlat: { value: new THREE.Color(0x79b56f) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(0xfff4e0) },
            uSheen: { value: 1 }, uSky: { value: new THREE.Color(0xdcebe4) }, uMirror: { value: 0.3 },
            uShadeGround: { value: new THREE.Vector3(0.4, 0.6, 0.42) }, uShadeRoad: { value: new THREE.Vector3(0.56, 0.58, 0.65) }, uScroll: { value: new THREE.Vector2(0, 0) }, uTuft: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }
          }]),
          vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, defines: flat ? { FLAT: 1 } : {},
          lights: true, fog: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide
        });
        groundSkins.push(m); return m;
      }
      var grass = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), groundSkin(true));
      grass.rotation.x = -Math.PI / 2; grass.renderOrder = 0; grass.receiveShadow = true; scene.add(grass);
      var MAX = 42000, pos = new Float32Array(MAX * 3), rgb = new Float32Array(MAX * 3), knd = new Float32Array(MAX), count = 0;
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute("aCol", new THREE.BufferAttribute(rgb, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute("aKind", new THREE.BufferAttribute(knd, 1).setUsage(THREE.DynamicDrawUsage));
      var ground = new THREE.Mesh(geo, groundSkin(false));
      ground.frustumCulled = false; ground.renderOrder = 1; ground.receiveShadow = true; scene.add(ground);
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
      // Each colour of ground is one of three kinds: 0 grass and everything else, 1 tarmac, 2 paint.
      // The game says which colours are tarmac and paint each time it starts a picture.
      var colours = {}, kinds = {}, kindsKey = "";
      function colourOf(css) {
        if (!colours[css]) { var c = new THREE.Color(css); colours[css] = [c.r, c.g, c.b, kinds[css] || 0]; }
        return colours[css];
      }
      function corner(p, c) {
        if (count >= MAX) return;
        pos[count * 3] = p[0]; pos[count * 3 + 1] = 0; pos[count * 3 + 2] = -p[1];
        rgb[count * 3] = c[0]; rgb[count * 3 + 1] = c[1]; rgb[count * 3 + 2] = c[2]; knd[count] = c[3];
        count++;
      }

      // ---- Things that stand up. Each kind is built once and reused: a "pool".
      // The ground is painted first and everything standing on it afterwards. A thing made of
      // parts inside parts (a person's arm inside their body, a car's front wheel on its pivot)
      // needs that order set on every inner group, or the ground is painted over those parts.
      function drawAfterGround(obj, order) { obj.traverse(function (o) { if (o.isGroup) o.renderOrder = order; }); obj.renderOrder = order; }
      function pool(build) {
        var items = [], used = 0;
        return {
          take: function () {
            if (used >= items.length) { var made = casts(build()); drawAfterGround(made, 5); scene.add(made); items.push(made); }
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
      // What shiny things reflect: a picture of the sky above, a bright horizon and the dark road
      // below, with the sun and its glare ahead of you, where the real light comes from. Paint,
      // glass and chrome mirror this picture, so a car shows a band of sky and a hot spot of sun.
      var skyCube = (function () {
        var S = 128;
        function face(kind) {
          var cv = document.createElement("canvas"); cv.width = cv.height = S; var x = cv.getContext("2d"), gr;
          if (kind === "top") { gr = x.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, "#1b3a63"); gr.addColorStop(1, "#28507f"); }
          else if (kind === "bottom") { gr = x.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, "#3a3d44"); gr.addColorStop(1, "#3a3d44"); }
          else { gr = x.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, "#28507f"); gr.addColorStop(0.38, "#4f7fae"); gr.addColorStop(0.47, "#dfeaf1"); gr.addColorStop(0.5, "#fbf7ea"); gr.addColorStop(0.53, "#4a4d54"); gr.addColorStop(1, "#1e2126"); }
          x.fillStyle = gr; x.fillRect(0, 0, S, S);
          if (kind === "sun" || kind === "top") {            // the sun, about a third of the way up the sky ahead, and its glare
            var sy = kind === "sun" ? S * 0.17 : -S * 0.2, glare = x.createRadialGradient(S / 2, sy, 2, S / 2, sy, S * 0.62);
            glare.addColorStop(0, "rgba(255,255,255,1)"); glare.addColorStop(0.07, "rgba(255,253,240,1)"); glare.addColorStop(0.2, "rgba(255,246,214,0.6)"); glare.addColorStop(1, "rgba(255,246,214,0)");
            x.fillStyle = glare; x.fillRect(0, 0, S, S * (kind === "sun" ? 0.52 : 1));
          }
          return cv;
        }
        var t = new THREE.CubeTexture([face("side"), face("side"), face("top"), face("bottom"), face("side"), face("sun")]); t.needsUpdate = true; return t;
      })();
      // Surface textures, each painted once onto a small canvas.
      function painted(w, h, draw, rx, ry) {
        var cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d"), w, h);
        var t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 4; return t;
      }
      function rnd(seed) { var v = seed; return function () { v = (v * 16807) % 2147483647; return v / 2147483647; }; }
      // Metallic paint: tiny flakes under the lacquer, each tilted a little, so the paint sparkles.
      var flakeTex = painted(64, 64, function (x) {
        var img = x.createImageData(64, 64), r = rnd(31);
        for (var i = 0; i < 64 * 64; i++) { img.data[i * 4] = 128 + (r() - 0.5) * 90; img.data[i * 4 + 1] = 128 + (r() - 0.5) * 90; img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = 255; }
        x.putImageData(img, 0, 0);
      }, 11, 11);
      // Tyre tread: blocks with grooves between them.
      var treadTex = painted(64, 32, function (x) {
        x.fillStyle = "#3d4249"; x.fillRect(0, 0, 64, 32); x.fillStyle = "#16181c";
        for (var i = 0; i < 4; i++) { x.fillRect(i * 16, 0, 5, 32); }
        x.fillRect(0, 9, 64, 3); x.fillRect(0, 20, 64, 3);
      }, 9, 1);
      // Bark: long dark furrows running up the trunk.
      var barkTex = painted(64, 128, function (x) {
        var r = rnd(5); x.fillStyle = "#e9e2d8"; x.fillRect(0, 0, 64, 128);
        for (var i = 0; i < 46; i++) { x.fillStyle = "rgba(60,40,24," + (0.25 + r() * 0.4).toFixed(2) + ")"; x.fillRect(r() * 64, r() * 128, 1.5 + r() * 2.5, 14 + r() * 50); }
        for (i = 0; i < 20; i++) { x.fillStyle = "rgba(255,244,225,0.3)"; x.fillRect(r() * 64, r() * 128, 1.5, 8 + r() * 20); }
      }, 3, 1);
      // A leaf: a pale rib down the middle, veins running out from it, and a mottled blade.
      var leafTex = painted(64, 64, function (x) {
        var r = rnd(9); x.fillStyle = "#eef3e6"; x.fillRect(0, 0, 64, 64);
        for (var i = 0; i < 90; i++) { x.fillStyle = r() < 0.5 ? "rgba(40,80,40,0.16)" : "rgba(255,255,220,0.2)"; x.fillRect(r() * 64, r() * 64, 2 + r() * 5, 2 + r() * 5); }
        x.fillStyle = "rgba(30,70,36,0.3)"; for (i = 0; i < 8; i++) x.fillRect(i * 8 + 3, 0, 1.6, 64);          // veins, fanning out round the leaf
        x.fillStyle = "rgba(250,255,225,0.55)"; x.fillRect(15, 0, 2.5, 64); x.fillRect(47, 0, 2.5, 64);          // the rib, along the length of the leaf
      });
      // House walls of overlapping boards, and a roof of tiles in rows.
      var boardTex = painted(64, 64, function (x) {
        var r = rnd(3); x.fillStyle = "#ffffff"; x.fillRect(0, 0, 64, 64);
        for (var i = 0; i < 8; i++) { x.fillStyle = "rgba(0,0,0,0.2)"; x.fillRect(0, i * 8 + 6.5, 64, 1.5); x.fillStyle = "rgba(0,0,0," + (r() * 0.07).toFixed(3) + ")"; x.fillRect(0, i * 8, 64, 6.5); }
        for (i = 0; i < 60; i++) { x.fillStyle = "rgba(0,0,0,0.05)"; x.fillRect(r() * 64, r() * 64, 6 + r() * 14, 1); }
      }, 2, 1);
      var tileTex = painted(64, 64, function (x) {
        var r = rnd(13); x.fillStyle = "#ffffff"; x.fillRect(0, 0, 64, 64);
        for (var row = 0; row < 8; row++) for (var c = 0; c < 9; c++) { x.fillStyle = "rgba(0,0,0," + (0.04 + r() * 0.16).toFixed(3) + ")"; x.fillRect(c * 8 - (row % 2) * 4, row * 8, 7, 7); x.fillStyle = "rgba(0,0,0,0.28)"; x.fillRect(c * 8 - (row % 2) * 4, row * 8 + 7, 8, 1); }
      }, 3, 2);
      var glass = new THREE.MeshPhongMaterial({ color: 0x0f1822, shininess: 200, specular: 0xdfe9f2, envMap: skyCube, reflectivity: 0.55 }), tyre = new THREE.MeshLambertMaterial({ color: 0x8b9199, map: treadTex });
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
      // Posts, poles and lamp arms: painted steel with a lacquered shine that picks up the sky.
      var steel = new THREE.MeshPhongMaterial({ color: 0x2a2f38, shininess: 90, specular: 0x8a9098, envMap: skyCube, reflectivity: 0.22 });
      var hazeShape = new THREE.PlaneGeometry(3.4, 1.5), hazeSkin = (function () {
        var cv = document.createElement("canvas"); cv.width = 128; cv.height = 64; var x = cv.getContext("2d");
        [36, 92].forEach(function (cx) { var gr = x.createRadialGradient(cx, 32, 2, cx, 32, 34); gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(0.35, "rgba(255,255,255,0.3)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 128, 64); });
        return new THREE.CanvasTexture(cv);
      })();
      var beamShape = new THREE.PlaneGeometry(6.4, 20), sprayShape = new THREE.PlaneGeometry(3.3, 1.9), beamSkin = (function () {
        var cv = document.createElement("canvas"); cv.width = 64; cv.height = 128; var x = cv.getContext("2d");
        [23, 41].forEach(function (cx) {                      // two lamps: each a long lobe of light, brightest just in front of the car, fading to nothing at every edge
          [[64, 60, 0.3], [96, 28, 0.5]].forEach(function (lobe) {
            x.save(); x.translate(cx, lobe[0]); x.scale(18 / lobe[1], 1);
            var gr = x.createRadialGradient(0, 0, 0, 0, 0, lobe[1]); gr.addColorStop(0, "rgba(255,255,255," + lobe[2] + ")"); gr.addColorStop(0.5, "rgba(255,255,255," + lobe[2] * 0.45 + ")"); gr.addColorStop(1, "rgba(255,255,255,0)");
            x.fillStyle = gr; x.beginPath(); x.arc(0, 0, lobe[1], 0, Math.PI * 2); x.fill(); x.restore();
          });
        });
        return new THREE.CanvasTexture(cv);
      })();
      // Your own headlamps are multi-beam LED: the high beam is a fan of PIX separate strips of light
      // ("pixels"), each of which can be dimmed by itself, so that a car ahead or coming towards you
      // sits in a shadow while the rest of the road stays lit.
      var PIX = 14, PIX_HALF = 0.165, PIX_NEAR = 7, PIX_FAR = 78, PIX_A = [], pixSkin = (function () {
        var cv = document.createElement("canvas"); cv.width = 4; cv.height = 128; var x = cv.getContext("2d");
        var gr = x.createLinearGradient(0, 128, 0, 0);      // along the strip: it fades in past the low beam, and out into the distance
        gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.14, "rgba(255,255,255,0.85)"); gr.addColorStop(0.5, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)");
        x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
        return new THREE.CanvasTexture(cv);
      })();
      for (var pa = 0; pa <= PIX; pa++) PIX_A.push(-PIX_HALF + 2 * PIX_HALF * pa / PIX);
      function buildPixels(car) {
        var list = [];
        for (var i = 0; i < PIX; i++) {
          var a0 = PIX_A[i], a1 = PIX_A[i + 1], geo = new THREE.BufferGeometry(), at = function (r, a) { return [r * Math.sin(a), 0.06, -r * Math.cos(a)]; };      // measured from the nose of the car
          var p = [at(PIX_NEAR, a0), at(PIX_NEAR, a1), at(PIX_FAR, a1), at(PIX_FAR, a0)];
          geo.setAttribute("position", new THREE.Float32BufferAttribute([].concat(p[0], p[1], p[2], p[0], p[2], p[3]), 3));
          geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
          var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: pixSkin, color: 0xfff0cc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
          m.visible = false; m.userData.fx = true; m.frustumCulled = false; car.add(m);
          var mid = (i + 0.5) / PIX * 2 - 1;
          list.push({ mesh: m, k: 1, want: 1, w: 0.5 + 0.5 * Math.cos(mid * Math.PI / 2) });      // k: how far it is lit right now (0 dimmed out, 1 fully on); w: the middle of the beam is the brightest
        }
        return list;
      }
      var lampDark = new THREE.MeshPhongMaterial({ color: 0x1a0d0e, shininess: 90, specular: 0x666666 }), reverseLamp = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
      // Every car is drawn a little larger than life, so it sits well beside the people and trees.
      // It is still narrower than a lane with room to spare: 2.07 m wide in a 3.5 m lane.
      var CAR_SCALE = 1.08;
      function buildCar(mine) {                             // nose towards minus z, so its tail lamps face a camera behind it
        var car = new THREE.Group(), u = car.userData;
        car.scale.setScalar(CAR_SCALE);
        // Metallic paint under a clear coat: the colour and its flakes below, and over them a
        // hard, glass-smooth layer of lacquer that mirrors the sky and throws a sharp glint off the sun.
        u.body = new THREE.MeshPhysicalMaterial({ color: 0xc9483b, metalness: 0.22, roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.075, envMap: skyCube, envMapIntensity: 1, normalMap: flakeTex });
        u.body.normalScale.set(0.07, 0.07);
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
        if (mine) {
          // Your own car's tail lights are split across the back as 20 : 40 : 20, with a gap between
          // each part. The middle 40 is three thin lines of light running left to right. The 20 at
          // each end is a solid lamp with no lines: these are the brake lights, so braking is plain to see.
          car.add(box(1.8, 0.2, 0.05, lampDark, 0, 0.9, 2.44));
          [0.975, 0.905, 0.835].forEach(function (y) { car.add(box(0.72, 0.032, 0.05, u.tail, 0, y, 2.455)); });
          [-0.72, 0.72].forEach(function (x) { car.add(box(0.36, 0.176, 0.05, u.tail, x, 0.905, 2.458)); });
        } else {
          car.add(box(0.62, 0.15, 0.08, u.tail, -0.6, 0.9, 2.46)); car.add(box(0.62, 0.15, 0.08, u.tail, 0.6, 0.9, 2.46));
          car.add(box(0.6, 0.05, 0.06, u.tail, 0, 0.93, 2.47));
        }
        // The high-mount brake light: a slim strip at the foot of the rear window, just above the boot. Lit only when braking.
        u.high = new THREE.MeshBasicMaterial({ color: 0x3a0d0c, fog: false });
        car.add(box(0.5, 0.045, 0.05, u.high, 0, 1.262, 1.325));
        // After dark the tail lights throw a soft red glow, which doubles when the brakes go on.
        u.haze = new THREE.Mesh(hazeShape, new THREE.MeshBasicMaterial({ map: hazeSkin, color: 0xff3020, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        u.haze.position.set(0, 0.88, 2.52); u.haze.visible = false; car.add(u.haze);
        // The reversing lights: white, either side of the number plate, lit only in R.
        u.reverse = new THREE.Group(); car.add(u.reverse); u.reverse.visible = false;
        [-0.4, 0.4].forEach(function (x) { u.reverse.add(box(0.2, 0.09, 0.05, reverseLamp, x, 0.66, 2.49)); });
        car.add(box(1.72, 0.2, 0.1, trim, 0, 0.41, 2.41));
        [-0.58, 0.58].forEach(function (px) { var pipe = new THREE.Mesh(pipeShape, chrome); pipe.position.set(px, 0.37, 2.5); car.add(pipe); });
        car.add(box(0.52, 0.14, 0.04, new THREE.MeshBasicMaterial({ color: 0xf1f1ec }), 0, 0.66, 2.49));       // number plate
        car.add(box(0.3, 0.035, 0.03, chrome, 0, 1.0, 2.46));                                                   // badge strip
        // Front: lamps, a grille and a dark lower lip.
        car.add(box(0.5, 0.14, 0.08, u.head, -0.64, 0.76, -2.42)); car.add(box(0.5, 0.14, 0.08, u.head, 0.64, 0.76, -2.42));
        car.add(box(0.7, 0.16, 0.06, trim, 0, 0.72, -2.44)); car.add(box(1.6, 0.14, 0.08, trim, 0, 0.42, -2.38));
        // Door seams and handles on both sides.
        [-1, 1].forEach(function (sx) {
          [-0.7, 0.28, 1.18].forEach(function (z) { car.add(box(0.012, 0.5, 0.014, trim, sx * 0.963, 0.7, z)); });
          [-0.08, 0.86].forEach(function (z) { car.add(box(0.03, 0.035, 0.17, chrome, sx * 0.968, 0.9, z)); });
        });
        // Headlights: a pool of light on the road ahead, and the dazzle of the two lamps seen from
        // in front. Lit after dark, and dimmed in rain and fog by day.
        u.beam = new THREE.Mesh(beamShape, new THREE.MeshBasicMaterial({ map: beamSkin, color: 0xfff0cc, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        // (The lamps' light sits in a holder at the nose of the car, which your own car turns with the steering: adaptive headlights.)
        u.swivel = new THREE.Group(); u.swivel.position.set(0, 0, -2.3); car.add(u.swivel);
        u.beam.rotation.x = -Math.PI / 2; u.beam.position.set(0, 0.05, -(mine ? 15 : 9)); u.beam.scale.set(mine ? 1.9 : 1, mine ? 1.7 : 1, 1); u.beam.visible = false; u.beam.userData.fx = true; u.swivel.add(u.beam);
        if (mine) u.pixels = buildPixels(u.swivel);
        u.glare = new THREE.Mesh(hazeShape, new THREE.MeshBasicMaterial({ map: hazeSkin, color: 0xfff3d2, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        u.glare.rotation.y = Math.PI; u.glare.position.set(0, 0.76, -2.5); u.glare.visible = false; u.glare.userData.fx = true; car.add(u.glare);
        // Spray: on a wet road the wheels throw up a mist behind the car, more of it the faster it goes.
        u.spray = new THREE.Mesh(sprayShape, new THREE.MeshBasicMaterial({ map: hazeSkin, color: 0xeef2f5, transparent: true, opacity: 0.3, depthWrite: false }));
        u.spray.position.set(0, 0.62, 3.25); u.spray.visible = false; u.spray.userData.fx = true; car.add(u.spray);
        u.spray2 = new THREE.Mesh(sprayShape, u.spray.material); u.spray2.position.set(0, 0.85, 4.7); u.spray2.scale.set(1.45, 1.5, 1); u.spray2.visible = false; u.spray2.userData.fx = true; car.add(u.spray2);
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
      var carShine = 0.4, lampsOn = 0, wetNow = 0, myLamps = 0, highK = 0, seen = [];
      // lamps, high: only for your own car, whose headlights follow its own switch (high: 0 low beam to 1 high beam).
      // tails: only for your own car too: are its tail lights on? (They go with the headlight switch, not with a flash of the high beams.)
      function dressCar(car, colour, brake, dark, dim, speed, lamps, high, tails) {
        var u = car.userData, lampsOn0 = lampsOn, tailsOn = lampsOn > 0;      // headlights and tail lights always come on together, by day as well
        if (lamps !== undefined) {
          lampsOn0 = lamps; tailsOn = tails === undefined ? lamps > 0 : tails > 0; high = high || 0;
          // The low beam stays as it is: the high beam is the fan of pixels on top of it, each as bright as it is lit now.
          u.pixels.forEach(function (px) { var o = lamps * (dark ? 0.62 : 0.22) * high * px.w * px.k; px.mesh.visible = o > 0.004; px.mesh.material.opacity = o; });
        }
        u.body.color.set(colour); if (dim) u.body.color.multiplyScalar(1 - dim * 0.8);
        u.body.envMapIntensity = carShine;                 // how much of the sky the lacquer mirrors: most under a bright sun, hardly any at night
        u.beam.visible = lampsOn0 > 0; u.beam.material.opacity = lampsOn0 * (dark ? 0.55 : 0.3) * (1 + 0.2 * (high || 0));
        u.glare.visible = lampsOn0 > 0; u.glare.material.opacity = lampsOn0 * (dark ? 0.95 : 0.6);
        var mist = wetNow * Math.min(1, (speed || 0) / 22);
        u.spray.visible = u.spray2.visible = mist > 0.08; u.spray.material.opacity = mist * (dark ? 0.3 : 0.6) * (car === me ? 0.6 : 1);
        // With the headlights off the tail lamps are unlit until you brake. With them on, by day or
        // after dark, the tail lamps are on at half strength, and braking takes them to full.
        u.tail.color.set(brake ? 0xff3b2f : (tailsOn ? (dark ? 0x801e18 : 0xc32a20) : 0x8f2019));
        u.high.color.set(brake ? 0xff3b2f : 0x3a0d0c);
        u.haze.visible = tailsOn || !!brake; u.haze.material.opacity = tailsOn ? (dark ? (brake ? 0.9 : 0.45) : (brake ? 0.7 : 0.3)) : 0.55;      // by day the lamps throw a smaller glow
        u.head.color.set(lampsOn0 > 0 ? 0xfff6c9 : 0xe9e6d2);
      }
      var bark = new THREE.MeshLambertMaterial({ color: 0x70543a, map: barkTex }), leaf = new THREE.MeshLambertMaterial({ color: 0x3f8f55, map: leafTex });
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
        // Glass walls with a shine: they pick up the sky and the sun.
        u.wall = new THREE.MeshPhongMaterial({ color: 0xffffff, map: towerSkin(0, false), emissive: 0x000000, emissiveMap: towerSkin(0, false), shininess: 120, specular: 0x9fb0bd, envMap: skyCube, reflectivity: 0.2 });
        u.body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), u.wall); u.body.position.y = 0.5; g.add(u.body);
        u.base = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.1, 1.08), new THREE.MeshLambertMaterial({ color: 0x8c8f92 })); u.base.position.y = 0.05; g.add(u.base);
        return g;
      }
      // Many small shapes joined into one, so a whole tree is drawn in one go. Each part is a
      // shape, where to put it, and (for leaves) its colour.
      function joined(parts) {
        var total = 0, made = parts.map(function (part) { var gm = part.g.index ? part.g.toNonIndexed() : part.g.clone(); gm.applyMatrix4(part.m); total += gm.attributes.position.count; return gm; });
        var P = new Float32Array(total * 3), N = new Float32Array(total * 3), C = new Float32Array(total * 3), U = new Float32Array(total * 2), at = 0;
        made.forEach(function (gm, i) {
          P.set(gm.attributes.position.array, at * 3); N.set(gm.attributes.normal.array, at * 3);
          if (gm.attributes.uv) U.set(gm.attributes.uv.array, at * 2);
          var c = parts[i].c || [1, 1, 1], n = gm.attributes.position.count;
          for (var v = 0; v < n; v++) { C[(at + v) * 3] = c[0]; C[(at + v) * 3 + 1] = c[1]; C[(at + v) * 3 + 2] = c[2]; }
          at += n; gm.dispose();
        });
        var out = new THREE.BufferGeometry();
        out.setAttribute("position", new THREE.BufferAttribute(P, 3)); out.setAttribute("normal", new THREE.BufferAttribute(N, 3)); out.setAttribute("color", new THREE.BufferAttribute(C, 3)); out.setAttribute("uv", new THREE.BufferAttribute(U, 2));
        return out;
      }
      var UP = new THREE.Vector3(0, 1, 0);
      function rodPart(from, to, r0, r1, sides) {            // a tapering rod from one point to another
        var dir = to.clone().sub(from), len = dir.length(), m = new THREE.Matrix4();
        m.compose(from.clone().add(to).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()), new THREE.Vector3(1, 1, 1));
        return { g: new THREE.CylinderGeometry(r1, r0, len, sides || 6, 1), m: m };
      }
      function rod(from, to, r0, r1, material, sides) {      // the same, as a piece ready to add to something
        var part = rodPart(new THREE.Vector3(from[0], from[1], from[2]), new THREE.Vector3(to[0], to[1], to[2]), r0, r1, sides), mesh = new THREE.Mesh(part.g, material);
        mesh.applyMatrix4(part.m); return mesh;
      }
      function dice(seed) { var v = seed; return function () { v = (v * 16807) % 2147483647; return v / 2147483647; }; }    // repeatable "random" numbers
      // A tree: a trunk that splits into branches, each with twigs. Oval leaves gather round
      // the branches and twigs, and the bare tips of the wood stick out beyond them.
      var leafOval = new THREE.SphereGeometry(1, 6, 3), LEAF_GREENS = [[0.25, 0.56, 0.33], [0.31, 0.64, 0.39], [0.19, 0.48, 0.28], [0.39, 0.7, 0.42], [0.28, 0.6, 0.3]];
      leaf.vertexColors = true; leaf.color.set(0xffffff);
      var treeKinds = [11, 47, 83].map(function (seed) {
        var r = dice(seed), wood = [], leaves = [];
        function v3(x, y, z) { return new THREE.Vector3(x, y, z); }
        function cluster(at, spread, n) {
          for (var i = 0; i < n; i++) {
            var long = 0.52 + r() * 0.34, m = new THREE.Matrix4(), turn = new THREE.Euler((r() - 0.5) * 1.5, r() * 6.28, (r() - 0.5) * 1.5);
            var where = at.clone().add(v3((r() - 0.5) * 2 * spread, (r() - 0.5) * 1.5 * spread, (r() - 0.5) * 2 * spread));
            m.compose(where, new THREE.Quaternion().setFromEuler(turn), v3(long * 0.56, long * 0.22, long));
            leaves.push({ g: leafOval, m: m, c: LEAF_GREENS[Math.floor(r() * LEAF_GREENS.length)] });
          }
        }
        var top = v3((r() - 0.5) * 0.3, 2.35, (r() - 0.5) * 0.3);
        wood.push(rodPart(v3(0, 0, 0), top, 0.31, 0.2, 9));
        for (var b = 0; b < 7; b++) {
          var leader = b === 6, ang = b / 6 * 6.283 + r() * 0.6, rise = leader ? 1.45 : 0.3 + r() * 0.75, len = leader ? 2.5 : 1.9 + r() * 0.9;
          var dir = v3(Math.cos(ang) * Math.cos(rise), Math.sin(rise), Math.sin(ang) * Math.cos(rise));
          var from = leader ? top.clone() : v3(top.x * 0.8, 1.55 + r() * 0.75, top.z * 0.8), end = from.clone().add(dir.clone().multiplyScalar(len));
          wood.push(rodPart(from, end, leader ? 0.19 : 0.13, 0.035, 6));
          cluster(from.clone().lerp(end, 0.55), 0.55, 6); cluster(from.clone().lerp(end, 0.8), 0.5, 5);     // the tip itself stays bare
          for (var t = 0; t < 2; t++) {                      // two twigs off each branch
            var base = from.clone().lerp(end, 0.4 + t * 0.25), side = v3(r() - 0.5, 0.25 + r() * 0.6, r() - 0.5).normalize().multiplyScalar(0.55).add(dir).normalize();
            var tip = base.clone().add(side.multiplyScalar(1.0 + r() * 0.7));
            wood.push(rodPart(base, tip, 0.06, 0.02, 5));
            cluster(base.clone().lerp(tip, 0.7), 0.42, 4);
          }
        }
        return { wood: joined(wood), leaves: joined(leaves) };
      });
      function treeBuilder(kind) {
        return function () {
          var tree = new THREE.Group();
          tree.add(new THREE.Mesh(treeKinds[kind].wood, bark)); tree.add(new THREE.Mesh(treeKinds[kind].leaves, leaf));
          return tree;
        };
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
        u.wall = new THREE.MeshLambertMaterial({ color: 0xe8dcc4, map: boardTex }); u.roof = new THREE.MeshLambertMaterial({ color: 0x8a4b3a, map: tileTex });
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
          if (lamp.userData.name !== state && !(state === "ready" && lamp.userData.name !== "green")) lamp.material.color.multiplyScalar(0.14);      // "ready" lights red and amber together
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
      function plateFace(text) {
        var key = "plate" + text;
        if (faces[key]) return faces[key];
        var c = document.createElement("canvas"); c.width = 184; c.height = 64;
        var x = c.getContext("2d");
        x.fillStyle = "#ffffff"; x.fillRect(0, 0, 184, 64); x.strokeStyle = "#111111"; x.lineWidth = 5; x.strokeRect(3, 3, 178, 58);
        x.fillStyle = "#111111"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = "700 40px Arial, sans-serif"; x.fillText(text, 92, 35, 164);
        return (faces[key] = new THREE.CanvasTexture(c));
      }
      function signFace(limit) {
        if (faces[limit]) return faces[limit];
        var c = document.createElement("canvas"); c.width = c.height = 128;
        var x = c.getContext("2d");
        if (limit < 0) {                                    // no limit: a white disc with black stripes across it
          x.fillStyle = "#ffffff"; x.beginPath(); x.arc(64, 64, 62, 0, Math.PI * 2); x.fill();
          // A thin black ring just inside the rim, and five thin lines close together from bottom left to top right.
          x.strokeStyle = "#111111"; x.lineWidth = 4.5; x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.stroke();
          x.save(); x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.clip();
          x.lineWidth = 2.3;
          for (var bar = -2; bar <= 2; bar++) { x.beginPath(); x.moveTo(bar * 3.9, 128 + bar * 3.9); x.lineTo(128 + bar * 3.9, bar * 3.9); x.stroke(); }
          x.restore();
          return (faces[limit] = new THREE.CanvasTexture(c));
        }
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
        // The plate under a "limit ahead" sign: how far off that limit starts.
        g.userData.plate = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.8), new THREE.MeshBasicMaterial({ map: plateFace("250 m"), fog: false, side: THREE.DoubleSide }));
        g.userData.plate.position.set(0, 2.7, 0.03); g.add(g.userData.plate);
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
      // A person, 1.75 m tall before being scaled to their own height: legs that bend at the hip
      // and knee, a shirt, arms that bend at the shoulder and elbow, a head with hair, and an
      // umbrella that is only shown when they hold it. They face away from you (minus z).
      var shoeSkin = new THREE.MeshLambertMaterial({ color: 0x23201e }), poleSkin = new THREE.MeshLambertMaterial({ color: 0x3a3d42 });
      var hairCap = new THREE.SphereGeometry(0.124, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56), headBall = new THREE.SphereGeometry(0.115, 12, 9), handBall = new THREE.SphereGeometry(0.045, 7, 5);
      var canopy = new THREE.ConeGeometry(0.62, 0.2, 10, 1, true);
      function tube(r0, r1, h, material, y) { var m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 8), material); m.position.y = y; return m; }
      function buildPerson() {
        var g = new THREE.Group(), u = g.userData, rig = new THREE.Group(); g.add(rig); u.rig = rig;
        u.shirt = new THREE.MeshLambertMaterial({ color: 0xd9534f }); u.pants = new THREE.MeshLambertMaterial({ color: 0x2b3340 });
        u.skin = new THREE.MeshLambertMaterial({ color: 0xe8c9a6 }); u.hair = new THREE.MeshLambertMaterial({ color: 0x3a2a1d });
        u.cloth = new THREE.MeshLambertMaterial({ color: 0x2e65b8, side: THREE.DoubleSide });
        u.legs = [-1, 1].map(function (sx) {
          var hip = new THREE.Group(); hip.position.set(sx * 0.1, 0.92, 0); rig.add(hip);
          hip.add(tube(0.085, 0.07, 0.46, u.pants, -0.23));
          var knee = new THREE.Group(); knee.position.set(0, -0.46, 0); hip.add(knee);
          knee.add(tube(0.068, 0.055, 0.44, u.pants, -0.22)); knee.add(box(0.1, 0.07, 0.26, shoeSkin, 0, -0.455, -0.06));
          return { hip: hip, knee: knee };
        });
        var top = new THREE.Group(); top.position.set(0, 0.92, 0); rig.add(top); u.top = top;
        top.add(box(0.33, 0.16, 0.2, u.pants, 0, 0.02, 0));
        var chest = tube(0.2, 0.165, 0.5, u.shirt, 0.33); chest.scale.z = 0.62; top.add(chest);
        top.add(tube(0.05, 0.05, 0.1, u.skin, 0.61));
        u.head = new THREE.Group(); u.head.position.set(0, 0.715, 0); top.add(u.head);
        u.head.add(new THREE.Mesh(headBall, u.skin)); var hair = new THREE.Mesh(hairCap, u.hair); hair.position.set(0, 0.012, 0.012); u.head.add(hair);
        u.arms = [-1, 1].map(function (sx) {
          var sh = new THREE.Group(); sh.position.set(sx * 0.235, 0.53, 0); top.add(sh);
          sh.add(tube(0.052, 0.045, 0.3, u.shirt, -0.15));
          var el = new THREE.Group(); el.position.set(0, -0.3, 0); sh.add(el);
          el.add(tube(0.042, 0.036, 0.27, u.skin, -0.135)); var hand = new THREE.Mesh(handBall, u.skin); hand.position.y = -0.29; el.add(hand);
          return { sh: sh, el: el };
        });
        u.brolly = new THREE.Group(); u.brolly.position.set(0.235, 0.47, -0.33); top.add(u.brolly);
        u.brolly.add(tube(0.012, 0.012, 0.68, poleSkin, 0.34)); var cone = new THREE.Mesh(canopy, u.cloth); cone.position.y = 0.66; u.brolly.add(cone);
        u.brolly.visible = false;
        return g;
      }
      // Dress a person from their look (see DrivePlaces.person) and put them in a pose:
      //   walk, run, umbrella (walking with one up), stand, talk, sit (on a seat this high),
      //   pedal (on a bicycle) and astride (on a camel). "ph" is where they are in their stride.
      function dress(person, look, dark) {
        var u = person.userData, dim = dark ? 0.55 : 1;
        u.shirt.color.set(look.shirt).multiplyScalar(dim); u.pants.color.set(look.pants).multiplyScalar(dim); u.skin.color.set(look.skin).multiplyScalar(dim);
        u.hair.color.set(look.hair).multiplyScalar(dim); u.cloth.color.set(look.brolly).multiplyScalar(dim);
        u.rig.scale.setScalar(look.cm / 175);
      }
      function pose(person, kind, ph, seat) {
        var u = person.userData, k = u.rig.scale.x, s = Math.sin(ph), c = Math.cos(ph), L0 = u.legs[0], L1 = u.legs[1], A0 = u.arms[0], A1 = u.arms[1];
        var hip0 = 0, hip1 = 0, knee0 = 0, knee1 = 0, sh0 = 0.04, sh1 = 0.04, el0 = 0.12, el1 = 0.12, lean = 0, lift = 0, spread = 0, nod = 0;
        if (kind === "walk" || kind === "umbrella") {
          hip0 = s * 0.5; hip1 = -s * 0.5; knee0 = Math.max(0, c) * 0.65; knee1 = Math.max(0, -c) * 0.65; sh0 = -s * 0.42; sh1 = s * 0.42;
          lift = Math.abs(c) * 0.02;
          if (kind === "umbrella") { sh1 = 0.5; el1 = 1.9; sh0 *= 0.6; }
        } else if (kind === "run") {
          hip0 = s * 0.95; hip1 = -s * 0.95; knee0 = 0.45 + Math.max(0, c) * 1.1; knee1 = 0.45 + Math.max(0, -c) * 1.1;
          sh0 = -s * 0.95; sh1 = s * 0.95; el0 = el1 = 1.45; lean = 0.24; lift = Math.abs(s) * 0.07;
        } else if (kind === "talk") {
          sh1 = 0.4 + 0.14 * s; el1 = 1.25 + 0.35 * Math.sin(ph * 1.7); nod = 0.08 * Math.sin(ph * 0.8);
        } else if (kind === "sit") {
          hip0 = hip1 = 1.5; knee0 = knee1 = 1.5; sh0 = 0.5; el0 = 1.05; sh1 = 0.5 + 0.12 * Math.max(0, s); el1 = 1.05 + 0.5 * Math.max(0, s); nod = 0.07 * Math.sin(ph * 0.8);
          lift = (seat + 0.09) - 0.92 * k;
        } else if (kind === "pedal") {
          hip0 = 0.95 + 0.42 * s; knee0 = 1.15 - 0.5 * c; hip1 = 0.95 - 0.42 * s; knee1 = 1.15 + 0.5 * c;
          lean = 0.5; sh0 = sh1 = 1.2; el0 = el1 = 0.1; lift = (seat + 0.07) - 0.92 * k;
        } else if (kind === "astride") {
          hip0 = hip1 = 1.05; knee0 = knee1 = 1.0; spread = 0.5; sh0 = sh1 = 0.65; el0 = el1 = 0.55; lean = 0.06 + 0.04 * s;
          lift = (seat + 0.06) - 0.92 * k + 0.03 * Math.abs(c);
        }
        L0.hip.rotation.set(hip0, 0, -spread); L1.hip.rotation.set(hip1, 0, spread); L0.knee.rotation.x = -knee0; L1.knee.rotation.x = -knee1;
        A0.sh.rotation.x = sh0; A1.sh.rotation.x = sh1; A0.el.rotation.x = el0; A1.el.rotation.x = el1;
        u.top.rotation.x = -lean; u.head.rotation.x = nod + (kind === "pedal" ? 0.35 : 0); u.rig.position.y = lift;
        u.brolly.visible = kind === "umbrella";
      }
      // A bicycle with its rider. Nose towards minus z.
      var bikeTyre = new THREE.TorusGeometry(0.33, 0.03, 6, 18); bikeTyre.rotateY(Math.PI / 2);
      var BIKE_PAINTS = [0xc0392b, 0x2f6fb5, 0x2e8b57, 0xe0a526, 0x444b55, 0xf2f2ee];
      function buildBike() {
        var g = new THREE.Group(), u = g.userData;
        u.paint = new THREE.MeshLambertMaterial({ color: 0xc0392b });
        [-0.53, 0.53].forEach(function (z) { var w = new THREE.Mesh(bikeTyre, tyre); w.position.set(0, 0.36, z); g.add(w); g.add(box(0.07, 0.05, 0.05, steel, 0, 0.36, z)); });
        var R = [0, 0.36, 0.53], B = [0, 0.3, 0.08], S = [0, 0.86, 0.22], Hd = [0, 0.88, -0.38], F = [0, 0.36, -0.53];
        [[B, S], [S, Hd], [B, Hd], [R, B], [R, S]].forEach(function (t) { g.add(rod(t[0], t[1], 0.022, 0.022, u.paint, 5)); });
        g.add(rod(Hd, F, 0.02, 0.02, steel, 5)); g.add(rod(Hd, [0, 1.03, -0.36], 0.018, 0.018, steel, 5));
        g.add(box(0.46, 0.03, 0.03, steel, 0, 1.03, -0.36)); g.add(box(0.14, 0.05, 0.26, trim, 0, 0.9, 0.24));
        u.crank = new THREE.Group(); u.crank.position.set(0, 0.3, 0.08); g.add(u.crank);
        u.crank.add(box(0.1, 0.03, 0.09, trim, -0.1, 0.16, 0)); u.crank.add(box(0.1, 0.03, 0.09, trim, 0.1, -0.16, 0));
        u.rider = buildPerson(); u.rider.position.set(0, 0, 0.26); g.add(u.rider);
        return g;
      }
      // A wooden table with a bench at each end, and two friends sitting across it, talking.
      var woodSkin = new THREE.MeshLambertMaterial({ color: 0x9c6b3c }), woodDark = new THREE.MeshLambertMaterial({ color: 0x70492a }), cupSkin = new THREE.MeshLambertMaterial({ color: 0xf2f2ee });
      function buildTable() {
        var g = new THREE.Group(), u = g.userData;
        g.add(box(0.8, 0.05, 1.3, woodSkin, 0, 0.74, 0));
        [-0.34, -0.2, -0.06, 0.08, 0.22, 0.36].forEach(function (x) { g.add(box(0.012, 0.052, 1.3, woodDark, x - 0.01, 0.74, 0)); });       // the gaps between the planks
        [[-0.34, -0.58], [0.34, -0.58], [-0.34, 0.58], [0.34, 0.58]].forEach(function (c) { g.add(box(0.06, 0.72, 0.06, woodDark, c[0], 0.36, c[1])); });
        [-0.98, 0.98].forEach(function (z) {
          g.add(box(0.74, 0.05, 0.3, woodSkin, 0, 0.45, z));
          [-0.3, 0.3].forEach(function (x) { g.add(box(0.05, 0.43, 0.24, woodDark, x, 0.215, z)); });
        });
        [[0.12, 0.3], [-0.14, -0.28]].forEach(function (c) { var cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.09, 8), cupSkin); cup.position.set(c[0], 0.81, c[1]); g.add(cup); });
        u.sitters = [buildPerson(), buildPerson()];
        u.sitters[0].position.set(0, 0, 0.98); u.sitters[1].position.set(0, 0, -0.98); u.sitters[1].rotation.y = Math.PI;
        g.add(u.sitters[0]); g.add(u.sitters[1]);
        return g;
      }
      // A camel with one hump, a saddle blanket and its rider. Nose towards minus z. Camels pace:
      // both legs on one side swing together.
      var camelSkin = new THREE.MeshLambertMaterial({ color: 0xc79d68 }), camelDark = new THREE.MeshLambertMaterial({ color: 0xa57c4c });
      var ballShape = new THREE.SphereGeometry(1, 12, 9);
      var RUG_COLOURS = [0xb5362f, 0x2f6f9c, 0x8a3fa0, 0xd08a1e, 0x2e8b6a];
      function buildCamel() {
        var g = new THREE.Group(), u = g.userData;
        function ball(sx, sy, sz, x, y, z, material) { var m = new THREE.Mesh(ballShape, material || camelSkin); m.scale.set(sx, sy, sz); m.position.set(x, y, z); return m; }
        u.frame = new THREE.Group(); g.add(u.frame);
        var f = u.frame;
        f.add(ball(0.43, 0.46, 0.98, 0, 1.52, 0)); f.add(ball(0.33, 0.38, 0.45, 0, 1.92, 0.08, camelDark));
        u.rug = new THREE.MeshLambertMaterial({ color: 0xb5362f });
        f.add(box(0.74, 0.07, 0.8, u.rug, 0, 2.3, 0.08)); f.add(box(0.8, 0.5, 0.07, u.rug, 0, 2.03, -0.3)); f.add(box(0.8, 0.5, 0.07, u.rug, 0, 2.03, 0.46));
        f.add(box(0.07, 0.5, 0.76, u.rug, -0.37, 2.03, 0.08)); f.add(box(0.07, 0.5, 0.76, u.rug, 0.37, 2.03, 0.08));
        u.neck = new THREE.Group(); u.neck.position.set(0, 1.55, -0.78); f.add(u.neck);
        u.neck.add(rod([0, 0, 0], [0, 0.82, -0.5], 0.19, 0.11, camelSkin, 8));
        u.neck.add(ball(0.13, 0.14, 0.27, 0, 0.9, -0.68)); u.neck.add(ball(0.09, 0.09, 0.13, 0, 0.85, -0.9, camelDark));
        [-0.09, 0.09].forEach(function (x) { u.neck.add(ball(0.035, 0.07, 0.035, x, 1.04, -0.52, camelDark)); });
        f.add(rod([0, 1.62, 0.92], [0, 1.05, 1.08], 0.035, 0.02, camelDark, 5));
        u.legs = [[-0.22, -0.62], [0.22, -0.62], [-0.22, 0.66], [0.22, 0.66]].map(function (at) {
          var hip = new THREE.Group(); hip.position.set(at[0], 1.3, at[1]); g.add(hip);
          hip.add(tube(0.1, 0.065, 0.66, camelSkin, -0.33));
          var knee = new THREE.Group(); knee.position.set(0, -0.66, 0); hip.add(knee);
          knee.add(tube(0.058, 0.045, 0.6, camelSkin, -0.3)); knee.add(ball(0.09, 0.045, 0.11, 0, -0.6, -0.02, camelDark));
          return { hip: hip, knee: knee, side: at[0] < 0 ? 0 : Math.PI, front: at[1] < 0 };
        });
        u.rider = buildPerson(); u.rider.position.set(0, 0, 0.1); g.add(u.rider);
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
      var people = pool(buildPerson), bikes = pool(buildBike), tables = pool(buildTable), camels = pool(buildCamel), oneWays = pool(buildOneWay), cacti = pool(buildCactus), towers = pool(buildTower), palms = pool(buildPalm), shops = pool(buildShop), lamps = pool(buildLamp), houses = pool(buildHouse);
      var cars = pool(buildCar), trees = [pool(treeBuilder(0)), pool(treeBuilder(1)), pool(treeBuilder(2))], poleLights = pool(buildPoleLight), gantries = pool(buildGantry), signs = pool(buildSign), arrows = pool(buildArrows);
      var me = casts(buildCar(true)); drawAfterGround(me, 6); scene.add(me);

      // At night the headlights light a pool of road ahead: a soft glow laid on the ground.
      var glowCanvas = document.createElement("canvas"); glowCanvas.width = glowCanvas.height = 128;
      (function () {
        var x = glowCanvas.getContext("2d"), grad = x.createRadialGradient(64, 64, 4, 64, 64, 62);
        grad.addColorStop(0, "rgba(255,244,206,0.5)"); grad.addColorStop(0.55, "rgba(255,244,206,0.18)"); grad.addColorStop(1, "rgba(255,244,206,0)");
        x.fillStyle = grad; x.fillRect(0, 0, 128, 128);
      })();
      var glow = new THREE.Mesh(new THREE.PlaneGeometry(26, 44), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowCanvas), transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false }));
      glow.rotation.x = -Math.PI / 2; glow.position.set(0, 0.02, -19); glow.renderOrder = 3; scene.add(glow);

      // The light your headlights throw on whatever is ahead of you: signs, trees, the backs of cars.
      var lampLight = new THREE.PointLight(0xfff1cf, 0, 60, 1.4); lampLight.position.set(0, 2.6, -17); scene.add(lampLight);
      // A bank of fog ahead: a pale wall across the road, soft at the top.
      var wallSkin = (function () {
        var cv = document.createElement("canvas"); cv.width = 8; cv.height = 64; var x = cv.getContext("2d"), gr = x.createLinearGradient(0, 0, 0, 64);
        gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.45, "rgba(255,255,255,0.75)"); gr.addColorStop(1, "rgba(255,255,255,1)");
        x.fillStyle = gr; x.fillRect(0, 0, 8, 64); return new THREE.CanvasTexture(cv);
      })();
      var wallShape = new THREE.PlaneGeometry(420, 46); wallShape.translate(0, 23, 0);
      var fogWalls = pool(function () { var m = new THREE.Mesh(wallShape, new THREE.MeshBasicMaterial({ map: wallSkin, transparent: true, opacity: 0.3, depthWrite: false, fog: false })); m.frustumCulled = false; return m; });
      var sizeW = 0, sizeH = 0, checks = 0;
      return {
        begin: function (surface) {                          // surface: which colours are tarmac (1), paint (2) and grass (-1)
          count = 0;
          var key = surface ? JSON.stringify(surface) : "";
          if (key !== kindsKey) { kindsKey = key; kinds = surface || {}; colours = {}; }
        },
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
          if (renderer.getContext().isContextLost()) throw new Error("3D graphics lost");
          if (pxW !== sizeW || pxH !== sizeH) { sizeW = pxW; sizeH = pxH; renderer.setSize(pxW, pxH, false); camera.aspect = pxW / pxH; camera.updateProjectionMatrix(); }
          geo.attributes.position.needsUpdate = true; geo.attributes.aCol.needsUpdate = true; geo.attributes.aKind.needsUpdate = true; geo.setDrawRange(0, count);
          // The place, time of day and weather set the haze and the light.
          L = L || { fog: dark ? "#04070c" : "#dcebe4", fogNear: dark ? 16 : 140, fogFar: dark ? 175 : 330, amb: dark ? 0.3 : 0.8, sun: dark ? 0.1 : 0.7, sunCol: "#fff4e0", sunAt: [-15, 55, -128] };
          scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
          ambient.intensity = L.amb; sun.intensity = L.sun; sun.color.set(L.sunCol); sun.position.set(L.sunAt[0], L.sunAt[1], L.sunAt[2]);
          ambient.groundColor.set(grassCss); cactusSkin.color.set(dark ? 0x173020 : 0x4f8a4a);
          sun.castShadow = !dark;
          carShine = dark ? 0.25 : Math.min(3, 0.9 + 2.4 * L.sun);      // paint, glass and chrome shine with the sun: less under cloud, hardly at all at night
          lampsOn = L.lamps === undefined ? (dark ? 1 : 0) : L.lamps; wetNow = L.wet || 0;
          myLamps = L.myLamps === undefined ? lampsOn : L.myLamps; highK = L.high || 0;      // your own headlights: off, low beam or high beam
          seen.length = 0;                                   // where the other cars are in this picture (x, z, x, z ...), for the headlamp pixels
          lampLight.intensity = dark ? 1.15 * Math.min(1, myLamps) * (1 + 0.8 * highK) : 0; lampLight.distance = 60 + 55 * highK; lampLight.position.z = -17 - 11 * highK;
          steel.reflectivity = dark ? 0.05 : 0.22;
          glass.reflectivity = dark ? 0.2 : Math.min(0.85, 0.4 + 0.5 * L.sun); chrome.reflectivity = dark ? 0.25 : 0.8; rim.reflectivity = dark ? 0.15 : 0.5;
          groundSkins.forEach(function (m) {
            var u = m.uniforms;
            u.uFlat.value.set(grassCss); u.uSunCol.value.set(L.sunCol); u.uSky.value.set(L.fog);
            u.uSunDir.value.copy(sun.position).sub(sun.target.position).normalize();
            u.uSheen.value = L.sheen === undefined ? (dark ? 0.12 : 1) : L.sheen; u.uMirror.value = L.mirror === undefined ? 0.3 : L.mirror; u.uTuft.value = L.tuft || 0; u.uWet.value = L.wet || 0; u.uTime.value = (L.t || 0) % 1000;
            var sg = L.shadeGround || [0.4, 0.6, 0.42], sr = L.shadeRoad || [0.56, 0.58, 0.65];
            u.uShadeGround.value.set(sg[0], sg[1], sg[2]); u.uShadeRoad.value.set(sr[0], sr[1], sr[2]);
            if (L.scroll) u.uScroll.value.set(L.scroll[0] % 1000, L.scroll[1] % 1000);
          });
          leaf.color.set(dark ? 0x364542 : 0xffffff); bark.color.set(dark ? 0x1a140e : 0x70543a);      // the leaves carry their own greens; this only dims them at night
          camelSkin.color.set(dark ? 0x4a3b28 : 0xc79d68); camelDark.color.set(dark ? 0x3c2e1d : 0xa57c4c); woodSkin.color.set(dark ? 0x3e2b18 : 0x9c6b3c); woodDark.color.set(dark ? 0x2c1d11 : 0x70492a);
          glow.visible = false;                              // (the car's own beam does this now)
          if (L.scroll) grainTex.offset.set((L.scroll[0] / 10) % 1, (L.scroll[1] / 10) % 1);   // 10 m of ground for each copy of the grain
          palmBark.color.set(dark ? 0x241d16 : 0x8a7458); frondSkin.color.set(dark ? 0x10301c : 0x4c9a4f); roofSkin.color.set(dark ? 0x15171b : 0x9a968c);
          [cars, trees[0], trees[1], trees[2], poleLights, gantries, signs, arrows, people, bikes, tables, camels, oneWays, cacti, towers, palms, shops, lamps, houses, fogWalls].forEach(function (p) { p.start(); });
          things.forEach(function (th) {
            if (th.tree) { var t = trees[(th.kind || 0) % 3].take(); place(t, th.at, th.spin || 0); t.scale.setScalar(th.tree); }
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
              tu.wall.reflectivity = dark ? 0.04 : 0.2;
            }
            else if (th.limit) { var s = signs.take(); place(s, th.at, th.th); var board = th.na && th.limit > 0; s.userData.face.visible = !board; s.userData.board.visible = board; if (board) s.userData.board.material.map = boardFace(th.limit, th.unit); else s.userData.face.material.map = signFace(th.limit); s.userData.plate.visible = !!th.ahead; if (th.ahead) { s.userData.plate.material.map = plateFace(th.ahead); s.userData.plate.position.y = board ? 2.75 : 2.7; } }
            else if (th.fogWall !== undefined) { var fw = fogWalls.take(); place(fw, th.at, th.th); fw.material.color.set(L.fog); fw.material.opacity = th.fogWall; }
            else if (th.light) { var l = poleLights.take(); place(l, th.at, th.th); lightHead(l.userData.head, th.light); }
            else if (th.gantry) {
              var gt = gantries.take(); place(gt, th.at, th.th);
              gt.userData.span(th.dirs.filter(function (d) { return d != null; }).length);
              gt.userData.heads.forEach(function (set3, i) { set3.forEach(function (h, d) { h.visible = d - 1 === th.dirs[i]; if (h.visible) lightHead(h, th.gantry[i]); }); });
            }
            else if (th.person) {                             // someone on foot: th.person is { look, pose, ph }
              var who = people.take(); place(who, th.at, th.th);
              dress(who, th.person.look, dark); pose(who, th.person.pose, th.person.ph, 0.46);
            }
            else if (th.bike) {
              var bk = bikes.take(), bu = bk.userData; place(bk, th.at, th.th);
              bu.paint.color.set(BIKE_PAINTS[Math.floor(th.bike.look.cm * 7) % BIKE_PAINTS.length]); if (dark) bu.paint.color.multiplyScalar(0.55);
              bu.crank.rotation.x = -th.bike.ph; dress(bu.rider, th.bike.look, dark); pose(bu.rider, "pedal", th.bike.ph, 0.92);
            }
            else if (th.table) {
              var tb = tables.take(); place(tb, th.at, th.th);
              tb.userData.sitters.forEach(function (sitter, n) {
                sitter.visible = !th.table.empty;
                if (!th.table.empty) { dress(sitter, th.table.looks[n], dark); pose(sitter, "sit", th.table.ph + n * 2.4, 0.475); }
              });
            }
            else if (th.camel) {
              var cm = camels.take(), cu = cm.userData, cph = th.camel.ph; place(cm, th.at, th.th);
              cu.rug.color.set(RUG_COLOURS[Math.floor(th.camel.look.cm * 3) % RUG_COLOURS.length]); if (dark) cu.rug.color.multiplyScalar(0.55);
              cu.legs.forEach(function (leg) { var a = cph + leg.side + (leg.front ? 0.5 : 0); leg.hip.rotation.x = Math.sin(a) * 0.34; leg.knee.rotation.x = -Math.max(0, Math.cos(a)) * 0.55; });
              cu.neck.rotation.x = Math.sin(cph * 2) * 0.05; cu.frame.position.y = Math.abs(Math.cos(cph)) * 0.03;
              dress(cu.rider, th.camel.look, dark); pose(cu.rider, "astride", cph, 2.33);
            }
            else if (th.oneway) { var ow = oneWays.take(); place(ow, th.at, th.th); ow.userData.board.scale.x = th.oneway; }
            else if (th.arrows) { var a = arrows.take(); place(a, th.at, th.th); a.userData.paint.color.set(dark ? 0xd9dde3 : 0xf2f2ee); a.userData.marks.forEach(function (mk) { var c = th.dirs[mk.lane]; mk.mesh.visible = c != null && (c === 3 || mk.d === c || (Math.abs(c) === 2 && (mk.d === 0 || mk.d === c / 2))); }); }
            else if (th.side) { var sc = cars.take(); place(sc, th.at, th.th); dressCar(sc, th.side, false, dark, dark ? 0.4 : 0, th.moving ? 8 : 0); sc.userData.frame.visible = false; sc.userData.body.emissive.set(0x000000); sc.userData.blinkL.visible = sc.userData.blinkR.visible = false; }
            else if (th.car) {
              var c = cars.take(); place(c, th.at, th.th); seen.push(c.position.x, c.position.z);
              dressCar(c, th.warn ? "#ff1e14" : th.car.colour, th.braking, dark, th.warn ? 0 : dark ? 0.45 * (1 - 0.85 * (L.flash || 0)) : 0, th.front ? 14 : th.car.v);      // (flashed with the high beams, it lights up)
              // A frame round the car: green for the one cruise is following, red for one that is in the way of your lane change (and that car is shown red all over).
              c.userData.frame.visible = !!th.locked || !!th.warn; c.userData.frame.material.color.set(th.warn ? 0xff2a1c : 0x3ddc84);
              c.userData.body.emissive.set(th.warn ? 0x7a0a06 : 0x000000);
              // Its turn signal: an amber lamp at the back corner, made large so that it shows from a distance.
              c.userData.blinkL.visible = th.sig === -1; c.userData.blinkR.visible = th.sig === 1;
              c.userData.blinkL.scale.set(2, 2.2, 1.5); c.userData.blinkR.scale.set(2, 2.2, 1.5);
            }
          });
          [cars, trees[0], trees[1], trees[2], poleLights, gantries, signs, arrows, people, bikes, tables, camels, oneWays, cacti, towers, palms, shops, lamps, houses, fogWalls].forEach(function (p) { p.finish(); });
          // Your own car, at the middle of everything.
          me.position.set(0, mine.lift, 0); me.rotation.y = -mine.lean - (mine.spin || 0); me.userData.reverse.visible = !!mine.reverse;      // (spin: the car turning round and round after a blowout)
          me.userData.front.forEach(function (w) { w.rotation.y = -(mine.wheel || 0); });
          // The camera stays behind the car as the car swings into a corner or a lane change, so
          // it is the road that turns in front of you, as it does from the driving seat.
          var camTurn = (mine.lean || 0) * 0.7;
          camera.position.set(-Math.sin(camTurn) * 9, 5, Math.cos(camTurn) * 9);
          // A wheel in a pothole dips the car, and the whole picture with it, towards that side.
          var tilt = mine.tilt || 0;
          camera.rotation.order = "YXZ"; camera.rotation.set(-0.192, -camTurn, tilt);
          me.rotation.z = -tilt * 1.3; me.position.y = mine.lift - Math.abs(tilt) * 1.2;
          // The multi-beam headlamps: every pixel that would shine on another car is dimmed out, and
          // comes back once the car has gone. (L.matrix false: a flash, with every pixel lit.)
          // L.swivel: how far the beams are turned with the steering, in radians to the right.
          var pixels = me.userData.pixels, pi, litSum = 0, wSum = 0, swivel = L.swivel || 0;
          me.userData.swivel.rotation.y = -swivel;
          for (pi = 0; pi < PIX; pi++) pixels[pi].want = 1;
          if (L.matrix !== false && highK > 0.01) {
            var ry = me.rotation.y, cosY = Math.cos(ry), sinY = Math.sin(ry);
            for (var si = 0; si < seen.length; si += 2) {
              var lx = seen[si] * cosY - seen[si + 1] * sinY, lz = seen[si] * sinY + seen[si + 1] * cosY, fwd = -lz - 2.3;      // where that car is, seen from your own car
              if (fwd < 3) continue;
              var far = Math.sqrt(lx * lx + fwd * fwd); if (far > PIX_FAR + 8) continue;
              var ang = Math.atan2(lx, fwd) - swivel, half = Math.atan2(1.7, Math.max(4, far - 2.6));
              for (pi = 0; pi < PIX; pi++) if (PIX_A[pi + 1] > ang - half && PIX_A[pi] < ang + half) pixels[pi].want = 0;
            }
          }
          for (pi = 0; pi < PIX; pi++) { var px = pixels[pi]; px.k += (px.want - px.k) * 0.3; if (Math.abs(px.want - px.k) < 0.01) px.k = px.want; litSum += px.k * px.w; wSum += px.w; }
          var litK = highK * litSum / wSum;                  // how much of the high beam is really shining: the lamp's own light on the scenery follows it
          lampLight.intensity = dark ? 1.15 * Math.min(1, myLamps) * (1 + 0.8 * litK) : 0; lampLight.distance = 60 + 55 * litK; lampLight.position.z = -17 - 11 * litK; lampLight.position.x = (17 + 11 * litK) * Math.tan(swivel);
          dressCar(me, mine.colour, mine.braking, dark, 0, mine.speed, myLamps, highK, L.myTails === undefined ? myLamps : L.myTails);
          me.userData.blinkL.visible = mine.blink && mine.sides.indexOf(-1) >= 0; me.userData.blinkR.visible = mine.blink && mine.sides.indexOf(1) >= 0;
          me.traverse(function (o) { if (o.material && o.material.opacity !== undefined && o !== me.userData.frame && o !== me.userData.haze && !o.userData.fx) { o.material.transparent = mine.faded; o.material.opacity = mine.faded ? 0.45 : 1; } });
          renderer.render(scene, camera);
          // If this device could not build one of the drawing programs (the ground would be missing),
          // say so, and the game falls back to its own flat drawing instead of showing a broken road.
          if (checks < 6) { checks++; renderer.info.programs.forEach(function (pr) { if (pr.diagnostics && !pr.diagnostics.runnable) throw new Error("3D drawing program failed"); }); }
          return renderer.domElement;
        },
        pixels: function () { return me.userData.pixels.map(function (p) { return Math.round(p.k * 100) / 100; }); },      // for looking inside while testing: how far each headlamp pixel is lit
        dispose: function () { try { renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss(); } catch (e) {} }
      };
    }
  };
})();
