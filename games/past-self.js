// Game 2: Past self.
// You steer a dot and collect sparks. Copies of you repeat your exact path a few seconds
// behind. Touch one and you lose a spark. More copies join as you collect more, so the
// thing you are dodging is always your own earlier route.
(window.WALL_GAMES = window.WALL_GAMES || []).push({
  id: "past-self",
  name: "Past self",
  fresh: true,
  tagline: "Collect sparks while copies of you replay your own path behind you.",
  how: "Drag anywhere to steer the blue dot: it follows the movement of your finger. A mouse or the arrow keys work too. Collect the orange sparks. Grey copies of you repeat your exact path a few seconds behind, and the faint line shows where they will go. Touch a copy and you lose a spark. Stand still and they catch up.",
  width: 320,
  height: 320,
  icon: {
    bg: "#5b3f8c",
    svg: '<path d="M11 36C15 20 25 31 31 16" stroke="#fff" stroke-width="2.5" fill="none" opacity=".5" stroke-linecap="round"/><circle cx="12" cy="35" r="5" fill="#fff" opacity=".55"/><circle cx="31" cy="15" r="6" fill="#fff"/><rect x="34" y="29" width="8" height="8" transform="rotate(45 38 33)" fill="#ffd166"/>'
  },

  create: function (api) {
    var W = 320, H = 320, PAD = 12;
    // Each level asks for more sparks, adds copies sooner, allows more copies, and puts
    // them closer behind you. There is no top level.
    var n = api.level;                                  // 0 for level 1
    var CFG = {
      goal: 8 + 2 * n,                                  // sparks to collect
      every: n < 3 ? 3 : 2,                             // a new copy every so many sparks
      max: Math.min(9, 3 + Math.floor((n + 1) / 2)),    // most copies at once
      delay: Math.max(0.9, 2.2 - 0.15 * n)              // seconds each copy is behind the one before
    };
    var SPEED = 120;          // how fast your dot can travel, in game units per second
    var R = 7, GR = 6;        // your radius and a copy's radius
    var FADE_IN = 1.0;        // a new copy is harmless for this long
    var SAFE = 1.6;           // after being caught you cannot be caught again for this long

    var g = {
      x: W / 2, y: H * 0.7, tx: W / 2, ty: H * 0.7,   // where you are, and where you are heading
      t: 0, hist: [],                                 // the clock, and your recorded path
      sparks: 0, top: 0, caught: 0, safe: 0,
      started: false, won: false,
      spark: null, born: [0],                         // born[i]: when copy i+1 joined
      note: "", noteT: 0,
      left: false, right: false, up: false, down: false,
      lastPtr: null
    };

    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function inside(v, size) { return api.clamp(v, PAD + R, size - PAD - R); }
    function newSpark() {
      var s = null;
      for (var i = 0; i < 40; i++) {
        s = { x: PAD + 24 + Math.random() * (W - 2 * PAD - 48), y: PAD + 24 + Math.random() * (H - 2 * PAD - 48) };
        if (dist(s.x, s.y, g.x, g.y) > 95) break;
      }
      g.spark = s;
    }
    newSpark();

    // Where you were at an earlier time, read back from the recording.
    function histAt(time) {
      var h = g.hist;
      if (!h.length || time < h[0].t) return null;
      for (var i = h.length - 1; i > 0; i--) {
        if (h[i - 1].t <= time) {
          var a = h[i - 1], b = h[i], span = b.t - a.t || 1, f = api.clamp((time - a.t) / span, 0, 1);
          return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
        }
      }
      return { x: h[0].x, y: h[0].y };
    }
    function copyCount() { return Math.min(CFG.max, 1 + Math.floor(g.top / CFG.every)); }
    // Every copy that exists right now: its place, and whether it can catch you yet.
    function copies() {
      var out = [], n = copyCount();
      for (var i = 0; i < n; i++) {
        if (g.born[i] === undefined) g.born[i] = g.t;
        var at = histAt(g.t - (i + 1) * CFG.delay);
        if (at) out.push({ x: at.x, y: at.y, solid: g.t - g.born[i] >= FADE_IN });
      }
      return out;
    }
    function begin() { if (!g.started) { g.started = true; api.start(); } }

    return {
      state: g,
      config: CFG,

      step: function (dt) {
        if (!g.started || g.won) return;
        g.t += dt;
        var kx = (g.right ? 1 : 0) - (g.left ? 1 : 0), ky = (g.down ? 1 : 0) - (g.up ? 1 : 0);
        if (kx || ky) { g.tx = inside(g.x + kx * 40, W); g.ty = inside(g.y + ky * 40, H); }
        // Move towards where you are heading, no faster than SPEED.
        var d = dist(g.tx, g.ty, g.x, g.y);
        if (d > 0.01) {
          var move = Math.min(d, SPEED * dt);
          g.x += (g.tx - g.x) / d * move; g.y += (g.ty - g.y) / d * move;
        }
        g.x = inside(g.x, W); g.y = inside(g.y, H);
        g.hist.push({ t: g.t, x: g.x, y: g.y });
        var keep = g.t - (CFG.max * CFG.delay + 0.5);
        while (g.hist.length > 2 && g.hist[1].t < keep) g.hist.shift();

        if (dist(g.x, g.y, g.spark.x, g.spark.y) < R + 9) {
          g.sparks++; g.top = Math.max(g.top, g.sparks);
          if (g.sparks >= CFG.goal) { g.won = true; api.win(); return; }
          newSpark();
        }
        if (g.safe > 0) g.safe -= dt;
        else {
          var list = copies();
          for (var i = 0; i < list.length; i++) {
            if (list[i].solid && dist(g.x, g.y, list[i].x, list[i].y) < R + GR) {
              g.caught++; g.safe = SAFE;
              if (g.sparks > 0) { g.sparks--; g.note = "Caught by your past. Lost a spark"; }
              else g.note = "Caught by your past";
              g.noteT = 1.6;
              break;
            }
          }
        }
        if (g.noteT > 0) g.noteT -= dt;
      },

      draw: function (ctx) {
        var col = api.col;
        ctx.strokeStyle = col.line; ctx.lineWidth = 2;
        ctx.strokeRect(PAD, PAD, W - 2 * PAD, H - 2 * PAD);

        // The faint line: the stretch of your path the copies still have to travel.
        var from = g.t - copyCount() * CFG.delay;
        ctx.beginPath();
        var begun = false;
        for (var i = 0; i < g.hist.length; i++) {
          var h = g.hist[i];
          if (h.t < from) continue;
          if (begun) ctx.lineTo(h.x, h.y); else { ctx.moveTo(h.x, h.y); begun = true; }
        }
        ctx.strokeStyle = col.line; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.stroke();

        if (!g.won) {                                   // the spark: a small spinning square
          ctx.save();
          ctx.translate(g.spark.x, g.spark.y);
          ctx.rotate(api.reduceMotion ? Math.PI / 4 : g.t * 2 + Math.PI / 4);
          ctx.fillStyle = col.signal;
          ctx.fillRect(-6, -6, 12, 12);
          ctx.restore();
        }
        copies().forEach(function (c) {
          ctx.globalAlpha = c.solid ? 0.8 : 0.3;
          ctx.fillStyle = col.muted;
          ctx.beginPath(); ctx.arc(c.x, c.y, GR, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = c.solid ? 1 : 0.4;
          ctx.strokeStyle = col.ink; ctx.lineWidth = 1.5;
          ctx.stroke();
        });
        // You. While you cannot be caught, the dot blinks.
        var blink = g.safe > 0 && (api.reduceMotion || Math.floor(g.t / 0.15) % 2 === 0);
        ctx.globalAlpha = blink ? 0.4 : 1;
        ctx.fillStyle = col.brick;
        ctx.beginPath(); ctx.arc(g.x, g.y, R, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;

        if (g.won) api.big(ctx, "You outran yourself", W / 2, H / 2 + 8);
        else if (g.noteT > 0) api.plate(ctx, g.note, W / 2, 40, "signal");
        else if (!g.started) api.plate(ctx, "Drag to move. Keep moving", W / 2, H / 2 - 20, "ink");
      },

      // A mouse points at where to go. A finger works like a trackpad, so it never hides the dot.
      down: function (pos, e) {
        begin();
        if (e && e.pointerType === "mouse") { g.tx = inside(pos.x, W); g.ty = inside(pos.y, H); }
        else g.lastPtr = pos;
      },
      move: function (pos, e) {
        if (e && e.pointerType === "mouse") {
          if (g.started) { g.tx = inside(pos.x, W); g.ty = inside(pos.y, H); }
        } else if (g.lastPtr) {
          g.tx = inside(g.tx + pos.x - g.lastPtr.x, W);
          g.ty = inside(g.ty + pos.y - g.lastPtr.y, H);
          g.lastPtr = pos;
        }
      },
      up: function () { g.lastPtr = null; },
      cancel: function () { g.lastPtr = null; g.left = g.right = g.up = g.down = false; },
      key: function (key, isDown) {
        var map = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
        if (!map[key]) return false;
        g[map[key]] = isDown;
        if (isDown) begin();
        else if (!g.left && !g.right && !g.up && !g.down) { g.tx = g.x; g.ty = g.y; }
        return true;
      },
      status: function () {
        var n = copyCount();
        return ["Sparks " + g.sparks + " of " + CFG.goal, n + (n === 1 ? " copy" : " copies") + ", caught " + g.caught];
      }
    };
  }
});
