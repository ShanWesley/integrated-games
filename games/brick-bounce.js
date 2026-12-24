// Game 4: Brick bounce.
// A paddle, a ball and a wall of bricks with the sky above it. Break a hole through the
// wall and get the ball up into the sky to win. Miss the ball and some bricks come back.
(window.WALL_GAMES = window.WALL_GAMES || []).push({
  id: "brick-bounce",
  name: "Brick bounce",
  tagline: "Paddle and ball. Break through the wall and send the ball into the sky.",
  how: "Drag to move the paddle and tap to launch the ball. Arrow keys and Space work too. Break a hole through the bricks: as soon as the ball reaches the sky above the wall, the level is won and the next one starts by itself. Where the ball lands on the paddle sets the angle it leaves at. Each miss brings back a few bricks.",
  width: 320,
  height: 260,
  autoNext: true,           // the next level starts by itself once the ball reaches the sky
  icon: {
    bg: "#d2452d",
    svg: '<rect x="6" y="6" width="36" height="8" rx="2" fill="#fff" opacity=".45"/><rect x="6" y="17" width="8" height="5" fill="#fff"/><rect x="15.5" y="17" width="8" height="5" fill="#fff"/><rect x="34" y="17" width="8" height="5" fill="#fff"/><circle cx="29" cy="25" r="3.6" fill="#fff"/><rect x="18" y="37" width="16" height="4" rx="1" fill="#fff"/>'
  },

  create: function (api) {
    var GW = 320, GH = 260;                 // playfield
    var n = api.level;                      // 0 for level 1, and so on with no top level
    var COLS = 6, GAP = 4;
    var ROWS = Math.min(8, 2 + n);          // the wall gets thicker each level, up to 8 rows
    var PENALTY = Math.min(8, 2 + n);       // bricks that come back after a miss
    var BASE = Math.min(320, 180 + 10 * n); // ball speed at the start
    var PW = Math.max(36, 64 - 3 * Math.max(0, n - 6));   // past level 7 the paddle shrinks instead
    var SKY = 26;                           // the sky is everything above this line
    var BW = (GW - (COLS - 1) * GAP) / COLS, BH = 12, BTOP = 30;   // bricks span the full width
    var PH = 8, PY = GH - 22;               // paddle
    var BR = 5;                             // ball radius
    var clamp = api.clamp;

    var g = {
      bricks: [], broken: [], px: (GW - PW) / 2,
      bx: 0, by: 0, vx: 0, vy: 0,
      launched: false, misses: 0, cleared: false,
      left: false, right: false
    };
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        g.bricks.push({ x: c * (BW + GAP), y: BTOP + r * (BH + GAP), row: r, alive: true });
      }
    }

    function ballSpeed() { return BASE + 2 * g.broken.length; }   // a little faster with each brick
    function setPaddle(x) { g.px = clamp(x, 0, GW - PW); }
    function parkBall() {
      g.launched = false; g.vx = 0; g.vy = 0;
      g.bx = g.px + PW / 2; g.by = PY - BR;
    }
    parkBall();
    function launch() {
      if (g.launched || g.cleared) return;
      var a = (Math.random() - 0.5) * Math.PI / 3;   // up to 30 degrees either side of straight up
      var s = ballSpeed();
      g.vx = s * Math.sin(a); g.vy = -s * Math.cos(a);
      g.launched = true;
      api.start();
    }
    function miss() {
      g.misses++;
      for (var i = 0; i < PENALTY && g.broken.length; i++) g.broken.pop().alive = true;
      parkBall();
    }
    // Move the ball a small step; returns false when the ball stopped (miss or win).
    function substep(h) {
      g.bx += g.vx * h; g.by += g.vy * h;
      if (g.bx < BR) { g.bx = BR; g.vx = Math.abs(g.vx); }
      if (g.bx > GW - BR) { g.bx = GW - BR; g.vx = -Math.abs(g.vx); }
      // Paddle: where the ball lands on it sets the angle it leaves at.
      if (g.vy > 0 && g.by + BR >= PY && g.by + BR <= PY + PH + 4 &&
          g.bx >= g.px - BR && g.bx <= g.px + PW + BR) {
        var off = (g.bx - (g.px + PW / 2)) / (PW / 2 + BR);
        var a = off * Math.PI / 3, s = ballSpeed();
        g.vx = s * Math.sin(a); g.vy = -s * Math.cos(a);
        g.by = PY - BR;
      }
      if (g.by - BR > GH) { miss(); return false; }
      for (var i = 0; i < g.bricks.length; i++) {
        var b = g.bricks[i];
        if (!b.alive) continue;
        var nx = clamp(g.bx, b.x, b.x + BW), ny = clamp(g.by, b.y, b.y + BH);
        var dx = g.bx - nx, dy = g.by - ny;
        if (dx * dx + dy * dy > BR * BR) continue;
        b.alive = false; g.broken.push(b);
        var overlapX = Math.min(g.bx + BR - b.x, b.x + BW - (g.bx - BR));
        var overlapY = Math.min(g.by + BR - b.y, b.y + BH - (g.by - BR));
        if (overlapX < overlapY) g.vx = (g.bx < b.x + BW / 2 ? -1 : 1) * Math.abs(g.vx);
        else g.vy = (g.by < b.y + BH / 2 ? -1 : 1) * Math.abs(g.vy);
        break;
      }
      // The ball got above the wall: it is in the sky, and the level is won.
      if (g.by + BR < SKY) { g.cleared = true; api.win(); return false; }
      return true;
    }

    return {
      state: g,
      paddleWidth: PW,
      rows: ROWS,

      step: function (dt) {
        if (g.cleared) return;
        var dir = (g.right ? 1 : 0) - (g.left ? 1 : 0);
        if (dir) setPaddle(g.px + dir * 300 * dt);
        if (!g.launched) { parkBall(); return; }
        var s = ballSpeed();
        var mag = Math.sqrt(g.vx * g.vx + g.vy * g.vy) || 1;
        g.vx *= s / mag; g.vy *= s / mag;
        var steps = Math.max(1, Math.ceil(s * dt / 3));
        for (var i = 0; i < steps; i++) if (!substep(dt / steps)) break;
      },

      draw: function (ctx) {
        var col = api.col;
        // Sky
        ctx.globalAlpha = g.cleared ? 0.5 : 0.22;
        ctx.fillStyle = col.go;
        ctx.fillRect(0, 0, GW, SKY);
        ctx.globalAlpha = 1;
        ctx.fillStyle = col.muted; ctx.textAlign = "center";
        ctx.font = "700 11px 'Atkinson Hyperlegible', Arial, sans-serif";
        ctx.fillText("SKY", GW / 2, 17);

        for (var i = 0; i < g.bricks.length; i++) {
          var b = g.bricks[i];
          if (!b.alive) continue;
          ctx.globalAlpha = 1 - 0.07 * b.row;            // lower rows are a little paler
          ctx.fillStyle = col.brick;
          ctx.fillRect(b.x, b.y, BW, BH);
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = col.ink;
        ctx.fillRect(g.px, PY, PW, PH);
        ctx.fillStyle = col.signal;
        ctx.beginPath(); ctx.arc(g.bx, Math.max(g.by, BR), BR, 0, Math.PI * 2); ctx.fill();
        if (g.cleared) api.big(ctx, "Reached the sky", GW / 2, 200);
        else if (!g.launched) api.plate(ctx, g.misses ? "Missed. Tap to try again" : "Tap to launch", GW / 2, 200, g.misses ? "signal" : "ink");
      },

      down: function (pos) {
        setPaddle(pos.x - PW / 2);
        if (!g.launched) { parkBall(); launch(); }
      },
      move: function (pos) { setPaddle(pos.x - PW / 2); },
      cancel: function () { g.left = false; g.right = false; },
      key: function (key, isDown) {
        if (key === "ArrowLeft") { g.left = isDown; return true; }
        if (key === "ArrowRight") { g.right = isDown; return true; }
        if (key === " " || key === "Enter") { if (isDown) launch(); return true; }
        return false;
      },
      status: function () {
        return [g.cleared ? "Reached the sky" : "Wall " + ROWS + " rows thick", g.misses + (g.misses === 1 ? " miss" : " misses")];
      }
    };
  }
});
