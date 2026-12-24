// Game 1: Pressure wall.
// Press and hold to raise the pressure, let go to lower it. Keep the bar inside the moving
// zone to wear the wall down. The wall fights back: it rebuilds while you are outside the
// zone, and rebuilds a chunk if you push the pressure to the top.
(window.WALL_GAMES = window.WALL_GAMES || []).push({
  id: "pressure-wall",
  name: "Pressure wall",
  tagline: "Hold to push. Stay in the green zone and the wall crumbles.",
  how: "Press and hold on the picture to raise the bar on the right, and let go to lower it. Keep the bar inside the green zone to break the wall. Outside the zone the wall slowly rebuilds, and hitting the red top rebuilds 10% of it. Holding Space works too.",
  width: 320,
  height: 260,
  icon: {
    bg: "#2d4f73",
    svg: '<rect x="7" y="13" width="9" height="7" fill="#fff"/><rect x="18" y="13" width="9" height="7" fill="#fff"/><rect x="7" y="22" width="9" height="7" fill="#fff"/><rect x="18" y="22" width="9" height="7" fill="#fff" opacity=".4"/><rect x="7" y="31" width="9" height="7" fill="#fff"/><rect x="34" y="8" width="7" height="32" rx="2" fill="#fff" opacity=".35"/><rect x="34" y="17" width="7" height="11" fill="#fff"/><rect x="31.5" y="21" width="12" height="3" fill="#0d1a26"/>'
  },

  create: function (api) {
    var BS = 30;                                         // size of one brick
    // The wall grows each level until it is 8 by 7 bricks. After that the green zone
    // gets narrower and moves faster instead (EXTRA counts the levels past that point).
    var EXTRA = Math.min(8, Math.max(0, api.level - 4));
    var WX = 10, WY = 20, WW = 240, WH = 220;            // wall area
    var GX = 274, GY = 20, GWID = 30, GHT = 220;         // pressure gauge
    var DAMAGE = 3.4;                                    // bricks broken per second inside the zone
    var REPAIR = 0.45;                                   // bricks rebuilt per second outside it
    var THROWBACK = 10;                                  // percent of the wall rebuilt at the top

    var g = {
      cols: Math.min(8, 4 + api.level), rows: Math.min(7, 3 + api.level), blocks: 0,
      strength: 100, p: 0, v: 0, ph1: 0, ph2: 0,
      holding: false, started: false, inZone: false,
      slips: 0, cleared: false, note: "", noteT: 0, order: []
    };
    g.blocks = g.cols * g.rows;
    // Every brick has its own bright colour, picked so that neighbours rarely match.
    var PALETTE = ["#e8463a", "#f08a24", "#f2c230", "#3fae5a", "#2f8fe0", "#7a5ae0", "#e05aa8", "#22b8b0"], tint = [];
    for (var b0 = 0; b0 < g.blocks; b0++) {
      var pick = api.rand(PALETTE.length);
      if (b0 % g.cols && pick === tint[b0 - 1]) pick = (pick + 1 + api.rand(PALETTE.length - 1)) % PALETTE.length;
      tint.push(pick);
    }
    function brickColour(idx) { return PALETTE[tint[idx]]; }
    for (var i = 0; i < g.blocks; i++) g.order.push(i);
    for (var j = g.blocks - 1; j > 0; j--) {             // shuffle the order bricks fall in
      var k = api.rand(j + 1), t = g.order[j]; g.order[j] = g.order[k]; g.order[k] = t;
    }

    // The zone gets narrower as the wall weakens, so the last stretch is the hardest.
    function zoneHalf() { return (0.07 + 0.06 * g.strength / 100) / (1 + 0.012 * EXTRA); }
    function zoneCentre() {
      var w = zoneHalf();
      var c = 0.5 + 0.3 * Math.sin(g.ph1) + 0.12 * Math.sin(g.ph2 + 1.7);
      return api.clamp(c, w + 0.04, 0.9 - w);
    }
    function sfx(name) { if (window.Sfx) window.Sfx.play(name); }
    g.standing = g.blocks;
    function press() { g.holding = true; g.started = true; api.start(); }
    function letGo() { g.holding = false; }

    // ---- The 3D picture (see stage-3d.js). Bricks are real blocks standing on a ledge. A brick
    // that breaks is knocked out towards you, falls, tumbles and bounces, with chips flying off.
    var st = null, v3 = { failed: false, bricks: [], was: null, grow: [] };
    function build3d() {
      st = window.Stage3D ? window.Stage3D.make({ W: 320, H: 260, backZ: -34, floorY: 244 }) : null;
      if (!st) { if (window.THREE) v3.failed = true; return; }
      v3.ledge = st.box(360, 16, 150, st.mat("#888"));
      st.put(v3.ledge, 160, 252, 30);
      for (var i = 0; i < g.blocks; i++) { v3.bricks.push(st.box(BS - 3, BS - 3, 18, st.mat("#888"))); v3.grow.push(1); }
      v3.track = st.box(GWID, GHT, 6, st.mat("#888")); st.put(v3.track, GX + GWID / 2, GY + GHT / 2, -6);
      v3.cap = st.box(GWID, 5, 8, st.mat("#888")); st.put(v3.cap, GX + GWID / 2, GY + 2.5, -4);
      v3.zone = st.box(GWID, 1, 8, st.mat("#888"), false);
      v3.bar = st.box(GWID + 10, 5, 16, st.mat("#888"));
    }
    function draw3d(ctx) {
      if (v3.failed || !window.Stage3D) return false;
      if (!st) build3d();
      if (!st) return false;
      var col = api.col, dark = window.Stage3D.dark(), dt = st.dt;
      st.backdrop(col.paper);
      v3.ledge.material = st.mat(col.line, "rough");
      var ox = WX + (WW - g.cols * BS) / 2, oy = WY + (WH - g.rows * BS) / 2;
      var exact = g.strength / 100 * g.blocks, shown = Math.ceil(exact - 1e-9);
      var shaking = g.inZone && !api.reduceMotion && !g.cleared;
      var sx = shaking ? (Math.random() - 0.5) * 2.4 : 0, sy = shaking ? (Math.random() - 0.5) * 2.4 : 0;
      var first = !v3.was; if (first) v3.was = [];
      for (var i = 0; i < g.blocks; i++) {
        var idx = g.order[i], c = idx % g.cols, r = Math.floor(idx / g.cols), here = i < shown, m = v3.bricks[idx];
        var bx = ox + c * BS + BS / 2, by = oy + r * BS + BS / 2;
        if (!first && v3.was[idx] && !here) {              // this brick has just broken off
          st.toss(bx, by, 6, { w: BS - 3, h: BS - 3, d: 18, css: brickColour(idx), v: [(Math.random() - 0.5) * 120, -40 - Math.random() * 60, 150 + Math.random() * 120], spin: 7, life: 2.8 });
          st.burst(bx, by, 10, { n: 5, css: brickColour(idx), size: 5, speed: 110, lift: 70 });
          if (!api.reduceMotion) st.shake(2.5);
        }
        if (!first && !v3.was[idx] && here) v3.grow[idx] = 0;    // rebuilt: it grows back into place
        v3.was[idx] = here;
        m.visible = here;
        if (!here) continue;
        v3.grow[idx] = Math.min(1, v3.grow[idx] + dt * 4);
        var lastOne = i === shown - 1, k = (0.35 + 0.65 * v3.grow[idx]) * (lastOne ? 0.6 + 0.4 * Math.max(0, exact - (shown - 1)) : 1);
        m.scale.set((BS - 3) * k, (BS - 3) * k, 18 * k);
        m.material = st.mat(brickColour(idx), lastOne && g.inZone ? "glow" : "rough");
        st.put(m, bx + sx, by + sy, lastOne && g.inZone ? 3 : 0);
      }
      var zc = zoneCentre(), zw = zoneHalf();
      v3.track.material = st.mat(col.line); v3.cap.material = st.mat(col.signal, "glow");
      v3.zone.material = st.mat(col.go, "glow", g.inZone ? 0.95 : 0.6);
      v3.zone.scale.y = GHT * 2 * zw; st.put(v3.zone, GX + GWID / 2, GY + GHT * (1 - zc), -1);
      v3.bar.material = st.mat(col.ink, "shiny"); st.put(v3.bar, GX + GWID / 2, GY + GHT * (1 - g.p), 8);
      if (!st.render(ctx, dark, api.reduceMotion)) { v3.failed = true; return false; }
      return true;
    }
    function words(ctx) {
      var cx = WX + WW / 2, cy = WY + WH / 2;
      if (g.cleared) api.big(ctx, "Wall broken", cx, cy + 8);
      else if (g.noteT > 0) api.plate(ctx, g.note, cx, cy, "signal");
      else if (!g.started) api.plate(ctx, "Press and hold to push", cx, cy, "ink");
    }

    return {
      state: g,
      zone: zoneCentre,
      view: function () { return { three: !!st && !v3.failed }; },
      destroy: function () { if (st) { st.dispose(); st = null; } },

      step: function (dt) {
        if (g.cleared) return;
        // The zone drifts up and down, faster as the wall weakens.
        var drift = (0.7 + 0.9 * (1 - g.strength / 100)) * (1 + 0.02 * EXTRA);
        g.ph1 += drift * dt; g.ph2 += 2.3 * drift * dt;
        // The pressure bar is heavy: it speeds up and slows down gradually.
        g.v += (g.holding ? 1.6 : -1.8) * dt;
        g.v *= Math.max(0, 1 - 2.0 * dt);
        g.p += g.v * dt;
        if (g.p <= 0) { g.p = 0; if (g.v < 0) g.v = 0; }
        if (g.p >= 1) {                                  // too much pressure: thrown back
          g.slips++;
          g.strength = Math.min(100, g.strength + THROWBACK);
          g.p = 0; g.v = 0; g.holding = false;
          g.note = "Too hard. The wall threw you back"; g.noteT = 1.8; sfx("whoosh");
        }
        g.inZone = Math.abs(g.p - zoneCentre()) <= zoneHalf();
        if (g.inZone) g.strength -= DAMAGE / g.blocks * 100 * dt;
        else g.strength = Math.min(100, g.strength + REPAIR / g.blocks * 100 * dt);
        // A brick breaking off cracks; one coming back makes a soft knock.
        var standing = Math.ceil(g.strength / 100 * g.blocks - 1e-9);
        if (standing < g.standing) sfx(standing === 0 ? "crumble" : "crack"); else if (standing > g.standing) sfx("rebuild");
        g.standing = standing;
        if (g.noteT > 0) g.noteT -= dt;
        if (g.strength <= 0) { g.strength = 0; g.cleared = true; g.holding = false; api.win(); }
      },

      draw: function (ctx) {
        if (draw3d(ctx)) { words(ctx); return; }
        var col = api.col, gap = 3;
        var ox = WX + (WW - g.cols * BS) / 2, oy = WY + (WH - g.rows * BS) / 2;
        // Wall: bricks fall away as the strength drops, and come back when it rebuilds.
        var exact = g.strength / 100 * g.blocks;
        var shown = Math.ceil(exact - 1e-9);
        var shake = (g.inZone && !api.reduceMotion && !g.cleared) ? 1.2 : 0;
        var sx = shake ? (Math.random() - 0.5) * 2 * shake : 0;
        var sy = shake ? (Math.random() - 0.5) * 2 * shake : 0;
        for (var i = 0; i < shown; i++) {
          var idx = g.order[i], c = idx % g.cols, r = Math.floor(idx / g.cols);
          var lastOne = i === shown - 1;
          ctx.globalAlpha = lastOne ? Math.max(0.15, exact - (shown - 1)) : 1;
          ctx.fillStyle = brickColour(idx);
          ctx.fillRect(ox + c * BS + gap / 2 + sx, oy + r * BS + gap / 2 + sy, BS - gap, BS - gap);
        }
        ctx.globalAlpha = 1;

        // Gauge: track, danger cap at the top, the zone, and the pressure bar.
        ctx.fillStyle = col.line;
        ctx.fillRect(GX, GY, GWID, GHT);
        ctx.fillStyle = col.signal;
        ctx.fillRect(GX, GY, GWID, 5);
        var zc = zoneCentre(), zw = zoneHalf();
        ctx.globalAlpha = g.inZone ? 0.95 : 0.5;
        ctx.fillStyle = col.go;
        ctx.fillRect(GX, GY + GHT * (1 - (zc + zw)), GWID, GHT * 2 * zw);
        ctx.globalAlpha = 1;
        ctx.fillStyle = col.ink;
        ctx.fillRect(GX - 5, GY + GHT * (1 - g.p) - 2.5, GWID + 10, 5);

        words(ctx);
      },

      down: press,
      up: letGo,
      cancel: letGo,
      key: function (key, isDown, e) {
        if (key !== " " && key !== "Enter") return false;
        if (!isDown) letGo();
        else if (!e || !e.repeat) press();
        return true;
      },
      status: function () {
        return ["Wall strength " + Math.ceil(g.strength) + "%", g.slips + (g.slips === 1 ? " throwback" : " throwbacks")];
      }
    };
  }
});
