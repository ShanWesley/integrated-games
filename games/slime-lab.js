// Game 3: Slime lab.
// Recipe mode: tap the pots until each amount matches the recipe, then stir in circles.
// DIY mode: put in whatever you like, then stir.
// Either way, the finished slime is soft: you can poke it and pull it, and it wobbles back.
(function () {
  var MODE_KEY = "relaxing-slime-mode-v1";              // the tab you last used is remembered in this browser
  var savedMode = "recipe";
  try { if ((window.Store ? window.Store.get(MODE_KEY) : localStorage.getItem(MODE_KEY)) === "diy") savedMode = "diy"; } catch (e) {}
  if (window.Store) window.Store.onChange(function (key) { if (key === MODE_KEY) savedMode = window.Store.get(MODE_KEY) === "diy" ? "diy" : "recipe"; });

  (window.WALL_GAMES = window.WALL_GAMES || []).push({
    id: "slime-lab",
    name: "Slime lab",
    tagline: "Mix slime from a recipe or your own way, then poke, bounce and fold it.",
    how: "Recipe: tap the pots at the bottom until each number at the top matches. If you add too much, tap Empty bowl. Then drag round and round in the bowl to stir. DIY: tap the DIY tab, add anything you like, tap Stir it, and stir. When the slime is ready, press it and pull it with your finger. More glue makes it bigger and more activator makes it firmer. Keys 1 to 6 add, E empties, S starts stirring and holding Space stirs. Tap Place to change where you are: at home, on a balcony or in a bedroom, in summer or winter. With the finished slime: B makes it bounce, and holding the up and down arrows together squeezes it.",
    width: 320,
    height: 370,
    playAfterWin: true,
    sharp: true,                                        // the slime is drawn by the graphics chip at the screen's full sharpness                                 // the finished slime can still be touched
    icon: {
      bg: "#4f9d2d",
      svg: '<path d="M10 30c0-9 6-18 14-18s14 9 14 18c0 5-3 8-6 8-2 0-3-2-5-2s-3 2-5 2-3-2-5-2-3 0-7-4z" fill="#fff"/><circle cx="19" cy="24" r="2.2" fill="#2e6b14"/><circle cx="29" cy="24" r="2.2" fill="#2e6b14"/>'
    },

    create: function (api) {
      var W = 320;
      var TABS = [{ mode: "recipe", label: "Recipe", x: 8 }, { mode: "diy", label: "DIY", x: 88 }];
      var TAB_Y = 6, TAB_W = 76, TAB_H = 24;
      var CX = 160, CY = 182, BOWL = 84;                  // the bowl
      var TILE_Y = 294, TILE_W = 48, TILE_H = 68, TILE_GAP = 4, TILE_X = 6;   // the pots
      var EMPTY = { x: 224, y: 72, w: 88, h: 24 };        // "Empty bowl"
      var STIR = { x: 8, y: 72, w: 88, h: 24 };           // "Stir it" (DIY only)
      var AGAIN = { x: 95, y: 334, w: 130, h: 28 };       // "Make another" (DIY only)
      var UNFOLD = { x: 232, y: 40, w: 80, h: 24 };       // "Unfold", while the finished slime is folded
      var MAX_DROPS = 16;                                 // how much a DIY bowl holds
      // The place you are making slime in (see slime-scenes.js). Tap the Place button to change it.
      var SCENE_KEY = "relaxing-slime-scene-v1", PLACE = { x: 170, y: 6, w: 142, h: 24 };
      var scenes = window.SlimeScenes || null, sceneId = "home";
      try { var savedScene = window.Store ? window.Store.get(SCENE_KEY) : localStorage.getItem(SCENE_KEY); if (savedScene && scenes && (scenes.has(savedScene) || savedScene === "plain")) sceneId = savedScene; } catch (e) {}
      function placed() { return !!(scenes && scenes.has(sceneId)); }
      function nextPlace() {
        if (!scenes) return;
        sceneId = scenes.next(sceneId);
        try { if (window.Store) window.Store.set(SCENE_KEY, sceneId); else localStorage.setItem(SCENE_KEY, sceneId); } catch (e) {}
        sfx("tap");
      }
      function strip(ctx, x, y, w, h) {                   // a soft panel behind words, so they stay readable over a picture
        ctx.globalAlpha = 0.8; ctx.fillStyle = api.col.card; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
      }
      var ING = [
        { key: "glue",      label: "Glue",      colour: "#f1f1ea" },
        { key: "red",       label: "Red",       colour: "#e4572e" },
        { key: "yellow",    label: "Yellow",    colour: "#f2c230" },
        { key: "blue",      label: "Blue",      colour: "#3d7dd8" },
        { key: "glitter",   label: "Glitter",   colour: "#c9a0ff" },
        { key: "activator", label: "Activator", colour: "#9fd8e8" }
      ];
      // The recipe grows with the level, with no top level: more of everything, a second
      // colour from level 3, glitter from level 4, and one more turn of stirring each level.
      var n = api.level;                                  // 0 for level 1
      var paints = ["red", "yellow", "blue"];
      var c1 = paints.splice(api.rand(3), 1)[0], c2 = paints[api.rand(2)];
      var R = {
        glue: 1 + Math.floor((n + 1) / 2),
        a: 1 + Math.floor(n / 3),
        b: n >= 2 ? 1 + Math.floor((n - 2) / 4) : 0,
        glitter: n >= 3 ? 1 + Math.floor((n - 3) / 3) : 0,
        activator: 1 + Math.floor(n / 3),
        turns: 3 + n
      };
      var recipe = { glue: R.glue, red: 0, yellow: 0, blue: 0, glitter: R.glitter, activator: R.activator };
      recipe[c1] = R.a; recipe[c2] = R.b;

      var g = {
        mode: savedMode,           // "recipe" or "diy"
        need: recipe, have: {},
        drops: [],                 // what is in the bowl, in the order it went in
        phase: "add",              // "add", then "stir", then "done"
        turns: R.turns, angle: 0,  // angle: how far you have stirred, in radians
        spin: 0, lastA: null, stirring: false, keyStir: false,
        started: false, t: 0, note: "", noteT: 0,
        blob: null                 // the finished slime
      };
      function reset(mode) {
        g.mode = mode; savedMode = mode;
        try { if (window.Store) window.Store.set(MODE_KEY, mode); else localStorage.setItem(MODE_KEY, mode); } catch (e) {}
        g.have = { glue: 0, red: 0, yellow: 0, blue: 0, glitter: 0, activator: 0 };
        g.drops = []; g.phase = "add"; g.angle = 0; g.spin = 0; g.lastA = null;
        g.stirring = false; g.keyStir = false; g.note = ""; g.noteT = 0; g.blob = null;
        g.turns = mode === "diy" ? 3 : R.turns;
      }
      reset(savedMode);

      function byKey(key) { for (var i = 0; i < ING.length; i++) if (ING[i].key === key) return ING[i]; return null; }
      function total(o) { var s = 0; for (var k in o) s += o[k]; return s; }
      function tooMuch() {                                // recipe mode: the first thing you added too much of
        if (g.mode !== "recipe") return null;
        for (var i = 0; i < ING.length; i++) if (g.have[ING[i].key] > g.need[ING[i].key]) return ING[i];
        return null;
      }
      function exact() {
        for (var i = 0; i < ING.length; i++) if (g.have[ING[i].key] !== g.need[ING[i].key]) return false;
        return true;
      }
      function begin() { if (!g.started && g.mode === "recipe") { g.started = true; api.start(); } }
      function startStir() { g.phase = "stir"; g.note = "Now stir in circles"; g.noteT = 2.5; }
      function add(key) {
        if (g.phase !== "add" || !byKey(key)) return;
        if (g.mode === "diy" && g.drops.length >= MAX_DROPS) { g.note = "The bowl is full. Tap Stir it"; g.noteT = 2; return; }
        begin();
        g.have[key]++; g.drops.push(key); sfx(key === "glitter" ? "sparkle" : "splash");
        if (g.mode === "recipe" && exact()) startStir();
      }
      function sfx(name) { if (window.Sfx) window.Sfx.play(name); }
      function empty() { if (g.phase === "add") { reset(g.mode); sfx("whoosh"); } }
      function inside(pos, box) { return pos.x >= box.x && pos.x <= box.x + box.w && pos.y >= box.y - 5 && pos.y <= box.y + box.h + 5; }

      // ---- Colour: the paints mixed together, lightened by the glue.
      function hex(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
      function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
      function rgb(c, alpha) { return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + (alpha === undefined ? 1 : alpha) + ")"; }
      function slimeColour() {
        var sum = [0, 0, 0], count = 0;
        ["red", "yellow", "blue"].forEach(function (k) {
          var c = hex(byKey(k).colour);
          for (var i = 0; i < g.have[k]; i++) { sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2]; count++; }
        });
        if (!count) return [240, 239, 234];               // no paint: the white of the glue
        var pure = [sum[0] / count, sum[1] / count, sum[2] / count];
        return mix(pure, [255, 255, 255], api.clamp(0.12 + 0.07 * g.have.glue - 0.03 * count, 0.08, 0.45));
      }

      // ---- The finished slime: a ring of points joined by springs, so it squashes and wobbles.
      function makeBlob() {
        var glue = g.have.glue, act = g.have.activator, all = total(g.have);
        var size = api.clamp(42 + 5 * glue + 1.5 * (all - glue), 44, 78);     // more glue, bigger slime
        var firm = api.clamp(0.3 + 0.55 * act / (glue + 1), 0.22, 1.4);       // more activator, firmer slime
        var soft = 1 - Math.min(1, firm);                                     // runny slime spreads out flatter
        var b = {
          cx: CX, cy: 196, R: size, firm: firm, colour: slimeColour(), glitter: g.have.glitter,
          spring: 12 + 30 * firm, damp: 4.5 + 3 * firm, maxPull: 100 - 40 * Math.min(1, firm),
          pts: [], grab: null, pull: { x: 0, y: 0 }
        };
        for (var i = 0; i < 30; i++) {
          var a = i / 30 * Math.PI * 2;
          var rx = b.cx + Math.cos(a) * size * (1 + 0.22 * soft), ry = b.cy + Math.sin(a) * size * (1 - 0.2 * soft);
          b.pts.push({ x: CX + Math.cos(a) * 58, y: CY + Math.sin(a) * 58, vx: 0, vy: 0, rx: rx, ry: ry, a: a });
        }
        g.blob = b;
      }
      function blobStep(dt) {
        var b = g.blob, P = b.pts, N = P.length, h = dt / 2;
        for (var pass = 0; pass < 2; pass++) {
          for (var i = 0; i < N; i++) {
            var p = P[i], prev = P[(i + N - 1) % N], next = P[(i + 1) % N];
            var breathe = api.reduceMotion ? 1 : 1 + 0.014 * Math.sin(g.t * 1.6 + p.a * 2);
            var tx = b.cx + (p.rx - b.cx) * breathe, ty = b.cy + (p.ry - b.cy) * breathe;
            if (b.grab) { tx += b.grab.w[i] * b.pull.x; ty += b.grab.w[i] * b.pull.y; }
            var ax = (tx - p.x) * b.spring + ((prev.x + next.x) / 2 - p.x) * 70 - p.vx * b.damp;
            var ay = (ty - p.y) * b.spring + ((prev.y + next.y) / 2 - p.y) * 70 - p.vy * b.damp;
            p.vx += ax * h; p.vy += ay * h;
          }
          for (var j = 0; j < N; j++) { P[j].x += P[j].vx * h; P[j].y += P[j].vy * h; }
        }
      }
      function blobPath(ctx) {                            // a smooth outline through the points
        var P = g.blob.pts, N = P.length;
        ctx.beginPath();
        ctx.moveTo((P[N - 1].x + P[0].x) / 2, (P[N - 1].y + P[0].y) / 2);
        for (var i = 0; i < N; i++) {
          var q = P[(i + 1) % N];
          ctx.quadraticCurveTo(P[i].x, P[i].y, (P[i].x + q.x) / 2, (P[i].y + q.y) / 2);
        }
        ctx.closePath();
      }
      function blobDraw(ctx) {
        var b = g.blob, c = b.colour, R = b.R, P = b.pts, mx = 0, my = 0;
        for (var i = 0; i < P.length; i++) { mx += P[i].x; my += P[i].y; }
        mx /= P.length; my /= P.length;                    // the middle of the slime right now
        // Shadow on the table
        ctx.globalAlpha = 0.18; ctx.fillStyle = "#000000";
        ctx.beginPath(); ctx.ellipse(mx, b.cy + R * 0.88, R * 1.08, R * 0.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        // Body: lighter where the light hits it, darker at the far edge
        var body = ctx.createRadialGradient(mx - R * 0.3, my - R * 0.38, R * 0.08, mx, my, R * 1.45);
        body.addColorStop(0, rgb(mix(c, [255, 255, 255], 0.5)));
        body.addColorStop(0.45, rgb(c));
        body.addColorStop(1, rgb(mix(c, [0, 0, 0], 0.3)));
        blobPath(ctx);
        ctx.fillStyle = body; ctx.fill();
        ctx.save();
        ctx.clip();                                        // everything below stays inside the slime
        var under = ctx.createLinearGradient(0, my, 0, my + R * 1.2);     // a darker underside
        under.addColorStop(0, rgb([0, 0, 0], 0)); under.addColorStop(1, rgb([0, 0, 0], 0.22));
        ctx.fillStyle = under; ctx.fillRect(mx - R * 2, my - R * 2, R * 4, R * 4);
        for (var s = 0; s < b.glitter * 9; s++) {          // glitter specks that twinkle
          var ga = s * 2.399, gr = R * 0.92 * Math.sqrt((s * 0.618) % 1);
          var twinkle = api.reduceMotion ? 0.8 : 0.45 + 0.55 * Math.abs(Math.sin(g.t * 2 + s));
          ctx.globalAlpha = twinkle;
          ctx.fillStyle = ["#ffffff", "#ffd166", "#c9a0ff"][s % 3];
          ctx.save(); ctx.translate(mx + Math.cos(ga) * gr, my + Math.sin(ga) * gr * 0.9); ctx.rotate(s);
          ctx.fillRect(-1.8, -1.8, 3.6, 3.6); ctx.restore();
        }
        ctx.globalAlpha = 0.55; ctx.fillStyle = "#ffffff"; // the wet shine
        ctx.beginPath(); ctx.ellipse(mx - R * 0.32 + b.pull.x * 0.12, my - R * 0.44 + b.pull.y * 0.12, R * 0.27, R * 0.11, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.75;
        ctx.beginPath(); ctx.arc(mx - R * 0.02, my - R * 0.6, R * 0.045, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.16;
        ctx.beginPath(); ctx.ellipse(mx + R * 0.3, my + R * 0.42, R * 0.4, R * 0.1, -0.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.globalAlpha = 0.45;                            // a soft dark rim
        blobPath(ctx); ctx.strokeStyle = rgb(mix(c, [0, 0, 0], 0.4)); ctx.lineWidth = 2; ctx.stroke();
        ctx.globalAlpha = 1;
      }
      function blobTouch(pos) {                            // press: grab the part under the finger
        var b = g.blob, dx = pos.x - b.cx, dy = pos.y - b.cy;
        if (Math.sqrt(dx * dx + dy * dy) > b.R * 1.35 + 20) return;
        var w = [];
        b.pts.forEach(function (p) {
          var ex = p.x - pos.x, ey = p.y - pos.y, d = Math.sqrt(ex * ex + ey * ey) || 1;
          var near = Math.exp(-Math.pow(d / (b.R * 0.8), 2));
          w.push(near);
          p.vx += ex / d * 70 * near; p.vy += ey / d * 70 * near;   // the press makes a dent that springs back
        });
        b.grab = { x: pos.x, y: pos.y, w: w }; sfx("squish");
        b.pull = { x: 0, y: 0 };
      }
      function blobDrag(pos) {                             // drag: pull the grabbed part, up to a limit
        var b = g.blob;
        if (!b.grab) return;
        var px = pos.x - b.grab.x, py = pos.y - b.grab.y, d = Math.sqrt(px * px + py * py);
        if (d > b.maxPull) { px *= b.maxPull / d; py *= b.maxPull / d; }
        b.pull = { x: px, y: py };
      }
      function blobRelease() { if (g.blob) { g.blob.grab = null; g.blob.pull = { x: 0, y: 0 }; } }

      // ---- The finished slime fills the whole screen (see slime-3d.js). If that cannot run
      // on this device, the older, smaller slime below is used instead.
      var arrows = { up: false, down: false, both: false };
      var H = 370, surf = null, surfFailed = false, lastSurfT = 0;
      function surface() {
        if (surfFailed || !window.Slime3D) return null;
        if (!surf) {
          try { surf = window.Slime3D.make(W, H); } catch (e) { surf = null; }
          if (!surf) { surfFailed = true; return null; }
        }
        return surf;
      }
      function slimeR() { return api.clamp(g.blob.R * 1.45, 70, 116); }       // more glue, bigger slime
      function drawSurface(ctx) {
        var s = surface();
        if (!s || !g.blob) return false;
        try {
          // a soft shadow on the table under the slime
          var up = s.lift(), R = slimeR() * (1 - Math.min(0.3, up / 260)), sx = g.blob.cx + 5, sy = g.blob.cy + 9;   // higher up, the shadow is smaller and fainter
          var shade = ctx.createRadialGradient(sx, sy, R * 0.75, sx, sy, R * 1.14);
          shade.addColorStop(0, "rgba(0,0,0," + (0.34 - Math.min(0.16, up / 400)).toFixed(2) + ")"); shade.addColorStop(1, "rgba(0,0,0,0)");
          var cr = s.crease();
          ctx.save();
          if (cr && up < 1) {                                // folded: no shadow where the slime has been lifted away
            var far = 600, ax = cr.x + 5 - cr.ny * far, ay = cr.y + 9 + cr.nx * far, bx2 = cr.x + 5 + cr.ny * far, by2 = cr.y + 9 - cr.nx * far;
            ctx.beginPath(); ctx.moveTo(ax + cr.nx * 6, ay + cr.ny * 6); ctx.lineTo(bx2 + cr.nx * 6, by2 + cr.ny * 6); ctx.lineTo(bx2 - cr.nx * far, by2 - cr.ny * far); ctx.lineTo(ax - cr.nx * far, ay - cr.ny * far); ctx.closePath(); ctx.clip();
          }
          ctx.fillStyle = shade; ctx.fillRect(sx - R * 1.2, sy - R * 1.2, R * 2.4, R * 2.4);
          ctx.restore();
          var scale = ctx.getTransform ? ctx.getTransform().a : 1;
          var picture = s.render(Math.round(W * scale), Math.round(H * scale), window.Stage3D ? window.Stage3D.dark() : false);
          ctx.drawImage(picture, 0, 0, W, H);
          return true;
        } catch (e) { surfFailed = true; return false; }
      }
      function finish() {
        g.phase = "done"; g.stirring = false; g.keyStir = false; sfx("squish");
        makeBlob();
        var s = surface();
        if (s) { s.fresh(); s.round(g.blob.cx, g.blob.cy, slimeR()); s.look(slimeColour(), (g.have.glitter || 0) / 3); }
        g.note = "Slime ready. Poke it, or drag an edge to fold it"; g.noteT = 5;
        if (g.mode === "recipe") api.win();
      }
      function stirBy(d) {                                 // d: how far the stir moved, in radians
        var half = Math.floor(g.angle / Math.PI);
        g.angle += Math.abs(d); g.spin += d;
        if (Math.floor(g.angle / Math.PI) > half) sfx("swish");      // a soft swish every half turn
        if (g.angle >= g.turns * Math.PI * 2) finish();
      }
      function tileAt(x, y) {
        if (y < TILE_Y || y > TILE_Y + TILE_H) return null;
        var i = Math.floor((x - TILE_X) / (TILE_W + TILE_GAP));
        return (i >= 0 && i < ING.length && x - TILE_X - i * (TILE_W + TILE_GAP) <= TILE_W) ? ING[i] : null;
      }
      function pointerAngle(pos) { return Math.atan2(pos.y - CY, pos.x - CX); }
      function button(ctx, box, text, key) {
        ctx.font = "400 12px 'Atkinson Hyperlegible', Arial, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = api.col.card; ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.strokeStyle = api.col[key || "line"]; ctx.lineWidth = 1.5; ctx.strokeRect(box.x, box.y, box.w, box.h);
        ctx.fillStyle = api.col.ink; ctx.fillText(text, box.x + box.w / 2, box.y + box.h / 2 + 1);
        ctx.textBaseline = "alphabetic";
      }

      // ---- The 3D picture (see stage-3d.js): a table seen from above. Each thing you add is thrown
      // from its pot, arcs into the bowl and lands with a splash. The finished slime is a real
      // glossy dome built from the same springy outline, so it bulges, dents and stretches.
      var st = null, v3 = { failed: false, drops: [], pots: [], first: true };
      var RINGS = 8, PTS = 30;
      function potAt(i) { return { x: TILE_X + i * (TILE_W + TILE_GAP) + TILE_W / 2, y: TILE_Y + 26 }; }
      function build3d() {
        st = window.Stage3D ? window.Stage3D.make({ W: W, H: 370, backZ: 0, down: "z", gravity: 900 }) : null;
        if (!st) { if (window.THREE) v3.failed = true; return; }
        var T = st.THREE;
        v3.inner = st.put(st.mesh(new T.CircleGeometry(BOWL, 48), st.mat("#888"), false), CX, CY, 0.6);
        v3.rim = st.put(st.mesh(new T.TorusGeometry(BOWL, 6, 12, 56), st.mat("#888")), CX, CY, 6);
        ING.forEach(function (ing, i) {
          var at = potAt(i), pot = st.mesh(new T.CylinderGeometry(17, 15, 16, 24), st.mat("#888"));
          pot.rotation.x = Math.PI / 2; st.put(pot, at.x, at.y, 8);
          var top = st.put(st.mesh(new T.CircleGeometry(14, 24), st.mat(ing.colour, "shiny"), false), at.x, at.y, 16.4);
          v3.pots.push({ pot: pot, top: top });
        });
        v3.goo = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 });
        v3.mix = st.ball(1, v3.goo);
        // The slime: rings of points from the middle out to the springy outline, raised into a dome.
        var geo = new T.BufferGeometry(), count = 1 + RINGS * PTS, index = [], i, j;
        geo.setAttribute("position", new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage));
        for (i = 0; i < PTS; i++) index.push(0, 1 + (i + 1) % PTS, 1 + i);
        for (j = 0; j < RINGS - 1; j++) for (i = 0; i < PTS; i++) {
          var a = 1 + j * PTS + i, b = 1 + j * PTS + (i + 1) % PTS, c = a + PTS, d = b + PTS;
          index.push(a, b, c, b, d, c);
        }
        geo.setIndex(index);
        v3.slime = st.mesh(geo, v3.goo); v3.slime.frustumCulled = false; v3.slime.visible = false;
        v3.glitter = [];
      }
      function drop3d(i) {
        var T = st.THREE, d = v3.drops[i];
        if (!d) {
          d = v3.drops[i] = { ball: st.ball(1, st.mat("#888")), bits: [], key: null, t: 1 };
          for (var q = 0; q < 7; q++) d.bits.push(st.gem(3.2, st.mat("#c9a0ff", "glow")));
        }
        return d;
      }
      function draw3d(ctx) {
        if (v3.failed || !window.Stage3D) return false;
        if (!st) build3d();
        if (!st) return false;
        var col = api.col, dark = window.Stage3D.dark(), dt = st.dt, done = g.phase === "done";
        var f = g.phase === "add" ? 0 : Math.min(1, g.angle / (g.turns * Math.PI * 2));
        st.backdrop(placed() ? null : col.card);
        v3.inner.visible = v3.rim.visible = !done;
        v3.inner.material = st.mat(col.paper, "shiny"); v3.rim.material = st.mat(col.ink, "shiny");
        v3.pots.forEach(function (p) { p.pot.visible = p.top.visible = !done; p.pot.material = st.mat(col.muted, "shiny"); });
        var sc = slimeColour(); v3.goo.color.setRGB(sc[0] / 255, sc[1] / 255, sc[2] / 255);
        // what is in the bowl
        var n = Math.max(g.drops.length, v3.drops.length);
        for (var i = 0; i < n; i++) {
          var key = g.drops[i], d = drop3d(i);
          if (!key || done) { d.ball.visible = false; d.bits.forEach(function (b) { b.visible = false; }); d.key = null; continue; }
          if (d.key !== key) { d.key = key; d.t = v3.first ? 1 : 0; }       // newly added: it is thrown from its pot
          var ing = byKey(key), a = i * 2.399 + g.spin, rad = 13 * Math.sqrt(i + 0.5) * (1 - 0.7 * f);
          var tx = CX + Math.cos(a) * rad, ty = CY + Math.sin(a) * rad, x = tx, y = ty, z = 4;
          if (d.t < 1) {
            var was = d.t; d.t = Math.min(1, d.t + dt / 0.42);
            var from = potAt(ING.indexOf(ing)), k = d.t;
            x = from.x + (tx - from.x) * k; y = from.y + (ty - from.y) * k; z = 16 + Math.sin(Math.PI * k) * 80;
            if (was < 1 && d.t >= 1) {                       // it lands: a splash of its own colour
              st.burst(tx, ty, 6, { n: key === "glitter" ? 10 : 7, css: ing.colour, kind: key === "glitter" ? "glow" : "shiny", size: 3.5, speed: 90, lift: 150, life: 1.1 });
              if (!api.reduceMotion) st.shake(1.5);
            }
          }
          var size = 1 - f, glitter = key === "glitter";
          d.ball.visible = !glitter && size > 0.03;
          d.ball.material = st.mat(ing.colour, "shiny", key === "activator" ? 0.6 : 1);
          d.ball.scale.set(17 * size, 17 * size, (d.t < 1 ? 13 : 6) * size); st.put(d.ball, x, y, z);
          d.bits.forEach(function (b, q) {
            b.visible = glitter && size > 0.03;
            if (!b.visible) return;
            st.put(b, x + Math.cos(q * 2.1) * 11 * size, y + Math.sin(q * 2.1) * 11 * size, z + 1);
            b.rotation.set(q, g.t * 2 + q, 0);
          });
        }
        v3.first = false;
        // while you stir, the puddles turn into one glossy blob
        v3.mix.visible = !done && f > 0;
        var wob = api.reduceMotion ? 0 : Math.sin(g.t * 3) * 2;
        v3.mix.scale.set((58 + wob) * (0.35 + 0.65 * f), (58 - wob) * (0.35 + 0.65 * f), 4 + 20 * f);
        st.put(v3.mix, CX, CY, 3); v3.mix.rotation.z = -g.spin;
        // the finished slime
        v3.slime.visible = done && !!g.blob && !surface();   // the older slime, only where the glossy one cannot run
        v3.glitter.forEach(function (m) { m.visible = false; });
        if (v3.slime.visible) {
          var b = g.blob, P = b.pts, mx = 0, my = 0, area = 0, j, p;
          for (i = 0; i < PTS; i++) { mx += P[i].x; my += P[i].y; var nx = P[(i + 1) % PTS]; area += P[i].x * nx.y - nx.x * P[i].y; }
          mx /= PTS; my /= PTS; area = Math.abs(area) / 2;
          // The same amount of slime: spread it wider and it gets flatter, squeeze it and it rises.
          var high = b.R * (0.34 + 0.3 * Math.min(1, b.firm)) * api.clamp(Math.PI * b.R * b.R / Math.max(1, area), 0.55, 1.5);
          var arr = v3.slime.geometry.attributes.position.array;
          var press = b.grab ? { x: b.grab.x + b.pull.x * 0.3, y: b.grab.y + b.pull.y * 0.3, deep: Math.max(0, 0.5 - Math.sqrt(b.pull.x * b.pull.x + b.pull.y * b.pull.y) / 80) } : null;
          function height(x, y, s) {
            var h = high * Math.sqrt(Math.max(0, 1 - s * s));
            if (press) { var ex = x - press.x, ey = y - press.y; h *= 1 - press.deep * Math.exp(-(ex * ex + ey * ey) / (b.R * b.R * 0.14)); }
            return h;
          }
          arr[0] = mx - W / 2; arr[1] = 185 - my; arr[2] = height(mx, my, 0);
          for (j = 0; j < RINGS; j++) {
            var s = (j + 1) / RINGS;
            for (i = 0; i < PTS; i++) {
              var q0 = P[(i + PTS - 1) % PTS], q1 = P[i], q2 = P[(i + 1) % PTS];
              var ox = (q0.x + 2 * q1.x + q2.x) / 4, oy = (q0.y + 2 * q1.y + q2.y) / 4;      // smoothed outline
              var x2 = mx + (ox - mx) * s, y2 = my + (oy - my) * s, o = (1 + j * PTS + i) * 3;
              arr[o] = x2 - W / 2; arr[o + 1] = 185 - y2; arr[o + 2] = height(x2, y2, s);
            }
          }
          v3.slime.geometry.attributes.position.needsUpdate = true; v3.slime.geometry.computeVertexNormals();
          var specks = Math.min(45, b.glitter * 9);
          for (i = 0; i < specks; i++) {
            if (!v3.glitter[i]) v3.glitter[i] = st.gem(2.4, st.mat(["#ffffff", "#ffd166", "#c9a0ff"][i % 3], "glow"));
            var m = v3.glitter[i], ga = i * 2.399, gs = 0.9 * Math.sqrt((i * 0.618) % 1), pi = P[Math.floor((ga % (Math.PI * 2)) / (Math.PI * 2) * PTS) % PTS];
            var gx = mx + (pi.x - mx) * gs, gy = my + (pi.y - my) * gs, tw = api.reduceMotion ? 0.8 : 0.5 + 0.5 * Math.abs(Math.sin(g.t * 2 + i));
            m.visible = true; m.castShadow = false; m.scale.set(2.4 * tw, 2.4 * tw, 2.4 * tw); m.rotation.set(i, g.t + i, 0);
            st.put(m, gx, gy, height(gx, gy, gs) + 1.5);
          }
        }
        if (!st.render(ctx, dark, api.reduceMotion)) { v3.failed = true; return false; }
        return true;
      }

      return {
        state: g,
        view: function () { return { three: !!st && !v3.failed }; },
        destroy: function () { if (st) { st.dispose(); st = null; } if (surf) { surf.dispose(); surf = null; } },
        slime: function () { return surf && !surfFailed ? surf.info() : null; },
        layout: { CX: CX, CY: CY, BOWL: BOWL, TILE_X: TILE_X, TILE_Y: TILE_Y, TILE_W: TILE_W, TILE_H: TILE_H, TILE_GAP: TILE_GAP,
                  EMPTY: EMPTY, STIR: STIR, AGAIN: AGAIN, TABS: TABS, TAB_Y: TAB_Y, TAB_W: TAB_W, TAB_H: TAB_H,
                  keys: ING.map(function (i) { return i.key; }) },

        step: function (dt) {
          g.t += dt;
          if (g.noteT > 0) g.noteT -= dt;
          if (g.phase === "stir" && g.keyStir) stirBy(dt * Math.PI * 2 * 0.6);
          if (g.phase === "done" && g.blob) blobStep(dt);
          if (g.phase === "done" && surf && !surfFailed) surf.step(dt);
        },

        draw: function (ctx) {
          var col = api.col, f = g.phase === "add" ? 0 : Math.min(1, g.angle / (g.turns * Math.PI * 2));
          var isDark = !!(window.Stage3D && window.Stage3D.dark());
          var inPlace = placed() && scenes.draw(ctx, sceneId, W, 370, g.t, isDark, api.reduceMotion);    // the room or the view, and the table
          var in3d = draw3d(ctx);                          // the bowl and pots in 3D; the words and buttons go on top
          if (inPlace) { if (g.phase === "done") { if (surf && !surfFailed) strip(ctx, 4, 36, 172, 30); } else { strip(ctx, 4, 38, 312, 26); strip(ctx, 4, 341, 312, 24); } }
          if (scenes) button(ctx, PLACE, "Place: " + scenes.name(sceneId));
          if (g.phase === "done" && drawSurface(ctx)) in3d = true;   // the finished slime, glossy and round, on the table

          // Tabs: Recipe or DIY
          TABS.forEach(function (tab) {
            var on = tab.mode === g.mode;
            ctx.fillStyle = on ? col.ink : col.card;
            ctx.fillRect(tab.x, TAB_Y, TAB_W, TAB_H);
            ctx.strokeStyle = on ? col.ink : col.line; ctx.lineWidth = 1.5; ctx.strokeRect(tab.x, TAB_Y, TAB_W, TAB_H);
            ctx.fillStyle = on ? col.paper : col.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.font = (on ? "700" : "400") + " 13px 'Atkinson Hyperlegible', Arial, sans-serif";
            ctx.fillText(tab.label, tab.x + TAB_W / 2, TAB_Y + TAB_H / 2 + 1);
          });
          ctx.textBaseline = "alphabetic";

          if (g.phase === "done") {                        // just the slime on the table
            if (!in3d) blobDraw(ctx);
            if (g.mode === "diy") button(ctx, AGAIN, "Make another");
            if (surf && !surfFailed && surf.folded()) button(ctx, UNFOLD, "Unfold");
            if (surf && !surfFailed) {                         // the keys, listed on screen
              ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = col.muted;
              ctx.font = "400 10.5px 'Atkinson Hyperlegible', Arial, sans-serif";
              ctx.fillText("Keys:  B = bounce", 10, 48);
              ctx.fillText("\u2191 and \u2193 together = squeeze", 10, 61);
            }
            if (g.noteT > 0) api.plate(ctx, g.note, W / 2, 86, "go");
            return;
          }

          // Top line: the recipe to follow, or a reminder that DIY is free.
          ctx.textAlign = "left"; ctx.textBaseline = "middle";
          ctx.font = "400 12px 'Atkinson Hyperlegible', Arial, sans-serif";
          ctx.fillStyle = col.muted;
          if (g.mode === "diy") {
            ctx.fillText("Add anything you like, then tap Stir it.", 8, 52);
          } else {
            ctx.fillText("Recipe", 8, 52);
            var wanted = ING.filter(function (i) { return g.need[i.key] > 0 || g.have[i.key] > 0; });
            var chipW = (W - 62) / Math.max(1, wanted.length);
            wanted.forEach(function (ing, k) {
              var x = 56 + k * chipW, have = g.have[ing.key], want = g.need[ing.key];
              ctx.fillStyle = ing.colour; ctx.strokeStyle = col.ink; ctx.lineWidth = 1;
              ctx.beginPath(); ctx.arc(x + 8, 52, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
              ctx.font = "700 13px 'Atkinson Hyperlegible', Arial, sans-serif";
              ctx.fillStyle = have > want ? col.signal : (have === want ? col.go : col.ink);
              ctx.fillText(have + "/" + want, x + 19, 53);
            });
          }
          ctx.textBaseline = "alphabetic";
          if (g.phase === "add" && g.drops.length) {
            button(ctx, EMPTY, "Empty bowl");
            if (g.mode === "diy") button(ctx, STIR, "Stir it", "go");
          }

          // Bowl
          if (!in3d) {
          ctx.fillStyle = col.paper; ctx.strokeStyle = col.ink; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(CX, CY, BOWL, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

          // What is in the bowl. While you stir, the separate puddles fade into one blob.
          g.drops.forEach(function (key, i) {
            var ing = byKey(key);
            var a = i * 2.399 + g.spin, rad = 13 * Math.sqrt(i + 0.5) * (1 - 0.7 * f);
            var x = CX + Math.cos(a) * rad, y = CY + Math.sin(a) * rad;
            ctx.globalAlpha = (key === "activator" ? 0.55 : 0.92) * (1 - f);
            ctx.fillStyle = ing.colour;
            if (key === "glitter") {
              for (var d = 0; d < 7; d++) ctx.fillRect(x + Math.cos(d * 2.1) * 11 - 2, y + Math.sin(d * 2.1) * 11 - 2, 4, 4);
            } else {
              ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = col.line; ctx.lineWidth = 1; ctx.stroke();
            }
          });
          if (f > 0) {
            var wobble = api.reduceMotion ? 0 : Math.sin(g.t * 3) * 2;
            ctx.globalAlpha = f; ctx.fillStyle = rgb(slimeColour());
            ctx.beginPath(); ctx.ellipse(CX, CY, 58 + wobble, 58 - wobble, g.spin, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 0.35 * f; ctx.fillStyle = "#ffffff";
            ctx.beginPath(); ctx.ellipse(CX - 20, CY - 24, 16, 8, -0.5, 0, Math.PI * 2); ctx.fill();
          }
          }
          ctx.globalAlpha = 1;
          if (g.phase === "stir") {                        // progress ring round the bowl
            ctx.strokeStyle = col.go; ctx.lineWidth = 5; ctx.lineCap = "round";
            ctx.beginPath(); ctx.arc(CX, CY, BOWL + 7, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
            ctx.lineCap = "butt";
          }

          // Pots
          ING.forEach(function (ing, i) {
            var x = TILE_X + i * (TILE_W + TILE_GAP);
            ctx.globalAlpha = g.phase === "add" ? 1 : 0.35;
            if (!in3d) {
            ctx.fillStyle = col.paper; ctx.strokeStyle = col.line; ctx.lineWidth = 1.5;
            ctx.fillRect(x, TILE_Y, TILE_W, TILE_H); ctx.strokeRect(x, TILE_Y, TILE_W, TILE_H);
            ctx.fillStyle = ing.colour; ctx.strokeStyle = col.ink; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(x + TILE_W / 2, TILE_Y + 26, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
            ctx.fillStyle = col.ink; ctx.textAlign = "center";
            ctx.font = "400 10px 'Atkinson Hyperlegible', Arial, sans-serif";
            ctx.fillText(ing.label, x + TILE_W / 2, TILE_Y + 58, TILE_W - 4);
          });
          ctx.globalAlpha = 1;

          var over = tooMuch();
          if (g.phase === "add" && over) api.plate(ctx, "Too much " + over.label.toLowerCase() + ". Tap Empty bowl", W / 2, CY + BOWL + 2, "signal");
          else if (g.noteT > 0) api.plate(ctx, g.note, W / 2, CY + BOWL + 2, "go");
          else if (g.phase === "add" && !g.drops.length) api.plate(ctx, g.mode === "diy" ? "Tap the pots to add what you like" : "Tap the pots to follow the recipe", W / 2, CY, "ink");
        },

        down: function (pos) {
          if (scenes && inside(pos, PLACE)) { nextPlace(); return; }
          for (var i = 0; i < TABS.length; i++) {
            if (pos.x >= TABS[i].x && pos.x <= TABS[i].x + TAB_W && pos.y >= TAB_Y - 4 && pos.y <= TAB_Y + TAB_H + 6) {
              if (TABS[i].mode !== g.mode) reset(TABS[i].mode);
              return;
            }
          }
          if (g.phase === "add") {
            var tile = tileAt(pos.x, pos.y);
            if (tile) add(tile.key);
            else if (g.drops.length && inside(pos, EMPTY)) empty();
            else if (g.drops.length && g.mode === "diy" && inside(pos, STIR)) startStir();
          } else if (g.phase === "stir") {
            g.stirring = true; g.lastA = pointerAngle(pos);
          } else if (g.mode === "diy" && inside(pos, AGAIN)) reset("diy");
          else if (surf && !surfFailed && surf.folded() && inside(pos, UNFOLD)) { surf.unfold(); sfx("swish"); }
          else { blobTouch(pos); if (surf && !surfFailed && surf.press(pos.x, pos.y) === "fold") sfx("swish"); }
        },
        move: function (pos) {
          if (g.phase === "done") { blobDrag(pos); if (surf) surf.drag(pos.x, pos.y); return; }
          if (g.phase !== "stir" || !g.stirring) return;
          var dx = pos.x - CX, dy = pos.y - CY;
          if (dx * dx + dy * dy < 14 * 14) { g.lastA = null; return; }   // too near the middle to tell the direction
          var a = pointerAngle(pos);
          if (g.lastA !== null) {
            var d = a - g.lastA;
            if (d > Math.PI) d -= Math.PI * 2;
            if (d < -Math.PI) d += Math.PI * 2;
            if (Math.abs(d) < 1) stirBy(d);
          }
          g.lastA = a;
        },
        up: function () { g.stirring = false; g.lastA = null; blobRelease(); if (surf) surf.release(); },
        cancel: function () { g.stirring = false; g.lastA = null; g.keyStir = false; blobRelease(); arrows.up = arrows.down = arrows.both = false; if (surf) { surf.release(); surf.squeeze(false); } },
        key: function (key, isDown) {
          // The finished slime: B makes it bounce, and holding the up and down arrows together squeezes it.
          if (key === "ArrowUp" || key === "ArrowDown") {
            if (g.phase !== "done") return false;
            if (key === "ArrowUp") arrows.up = isDown; else arrows.down = isDown;
            var both = arrows.up && arrows.down;
            if (surf && !surfFailed) { if (both && !arrows.both) sfx("squish"); surf.squeeze(both); }
            arrows.both = both;
            return true;
          }
          if ((key === "b" || key === "B") && g.phase === "done") { if (isDown && surf && !surfFailed && surf.bounce()) sfx("bounce"); return true; }
          if (key === " ") { g.keyStir = isDown; if (isDown) begin(); return true; }
          if (!isDown) return false;
          if (key >= "1" && key <= "6") { add(ING[Number(key) - 1].key); return true; }
          if (key === "e" || key === "E") { empty(); return true; }
          if ((key === "s" || key === "S") && g.mode === "diy" && g.phase === "add" && g.drops.length) { startStir(); return true; }
          return false;
        },
        status: function () {
          if (g.phase === "done") return ["Slime ready", "Poke it. Drag an edge to fold it over"];
          if (g.phase === "stir") return ["Stirred " + Math.floor(g.angle / (Math.PI * 2)) + " of " + g.turns + " turns", "Stir in circles"];
          if (g.mode === "diy") return [g.drops.length + " of " + MAX_DROPS + " scoops in the bowl", "DIY: mix what you like"];
          return [total(g.have) + " of " + total(g.need) + " ingredients in", tooMuch() ? "Too much: empty the bowl" : "Follow the recipe"];
        }
      };
    }
  });
})();
