// Game 7: Marble pipes.
// A marble drops from the funnel at the top and has to roll through the pipes into the cup.
// Levels: the pipes are there but turned the wrong way. Tap a pipe to turn it, then drop the marble.
// Build: an empty board. Lay your own pipes, then drop the marble to test your run.
// A marble only rolls down or sideways, never uphill.
(function () {
  var MODE_KEY = "relaxing-marble-mode-v1";              // the tab you last used is remembered in this browser
  var savedMode = "levels";
  try { if (localStorage.getItem(MODE_KEY) === "build") savedMode = "build"; } catch (e) {}
  var BUILD_KEY = "relaxing-marble-build-v1";            // your own run is kept in this browser

  // A pipe piece is a number that says which sides of its square are open.
  var UP = 1, RIGHT = 2, DOWN = 4, LEFT = 8;
  var STEP = {}; STEP[UP] = [0, -1]; STEP[RIGHT] = [1, 0]; STEP[DOWN] = [0, 1]; STEP[LEFT] = [-1, 0];
  var OPPOSITE = {}; OPPOSITE[UP] = DOWN; OPPOSITE[DOWN] = UP; OPPOSITE[LEFT] = RIGHT; OPPOSITE[RIGHT] = LEFT;
  var STRAIGHTS = [UP | DOWN, LEFT | RIGHT];
  var BENDS = [RIGHT | DOWN, DOWN | LEFT, LEFT | UP, UP | RIGHT];
  function turn(mask) { return ((mask << 1) & 15) | (mask >> 3); }   // a quarter turn clockwise

  (window.WALL_GAMES = window.WALL_GAMES || []).push({
    id: "marble-pipes",
    name: "Marble pipes",
    tagline: "Turn the pipes so the marble rolls into the cup, or build your own run.",
    how: "Levels: tap a pipe to turn it. Pipes joined to the funnel turn green. When they lead all the way to the cup, tap Drop marble. Build: tap the Build tab, pick Straight, Bend or Erase, and tap squares to lay your own pipes. Tapping a pipe with the same tool turns it. A marble rolls down and sideways but never uphill. Space or Enter drops the marble.",
    width: 320,
    height: 430,
    playAfterWin: true,                                  // the tabs still work after a level is won
    icon: {
      bg: "#b8691a",
      svg: '<path d="M14 5v15a8 8 0 0 0 8 8h4a8 8 0 0 1 8 8v7" stroke="#fff" stroke-width="8" fill="none"/><circle cx="14" cy="13" r="3.4" fill="#b8691a"/>'
    },

    create: function (api) {
      var W = 320, H = 430;
      var TABS = [{ mode: "levels", label: "Levels", x: 8 }, { mode: "build", label: "Build", x: 88 }];
      var TAB_Y = 6, TAB_W = 76, TAB_H = 24;
      var GRID_TOP = 58, GRID_MAX = 300;                   // the board sits below the funnel
      var BTN_Y = H - 38, BTN_H = 30;
      var DROP = { x: 228, y: BTN_Y, w: 86, h: BTN_H };
      var TOOLS = [
        { tool: "straight", label: "Straight", x: 6,   y: BTN_Y, w: 54, h: BTN_H },
        { tool: "bend",     label: "Bend",     x: 63,  y: BTN_Y, w: 46, h: BTN_H },
        { tool: "erase",    label: "Erase",    x: 112, y: BTN_Y, w: 48, h: BTN_H },
        { tool: "clear",    label: "Clear all", x: 163, y: BTN_Y, w: 60, h: BTN_H }
      ];
      var rand = api.rand, clamp = api.clamp;
      var n = api.level;                                   // 0 for level 1, with no top level

      var g = {
        mode: savedMode, cols: 4, rows: 5, cell: 38, ox: 0, oy: GRID_TOP,
        grid: [], solution: null, startCol: 0, cupCol: 0,
        joined: {},                // squares the marble would pass through right now
        roll: null, fall: null,    // the marble while it rolls, and while it falls off
        tries: 0, tool: "straight", note: "", noteT: 0, cleared: false, started: false, t: 0
      };

      function blank(rows, cols) {
        var out = [];
        for (var r = 0; r < rows; r++) { out.push([]); for (var c = 0; c < cols; c++) out[r].push(0); }
        return out;
      }
      function size(cols, rows) {
        g.cols = cols; g.rows = rows;
        g.cell = Math.min(38, Math.floor(GRID_MAX / cols), Math.floor(GRID_MAX / rows));
        g.ox = (W - cols * g.cell) / 2; g.oy = GRID_TOP;
      }
      function centre(c, r) { return { x: g.ox + (c + 0.5) * g.cell, y: g.oy + (r + 0.5) * g.cell }; }
      function edge(c, r, side) {                          // the middle of one side of a square
        var m = centre(c, r);
        return { x: m.x + STEP[side][0] * g.cell / 2, y: m.y + STEP[side][1] * g.cell / 2 };
      }

      // Follow the marble from the funnel through a board. Returns the squares it passes,
      // the points it travels through, whether it reaches the cup, and if not, why.
      function trace(grid) {
        var c = g.startCol, r = 0, from = UP, cells = {}, pts = [{ x: centre(c, 0).x, y: g.oy - 20 }];
        for (var guard = 0; guard < 200; guard++) {
          var mask = grid[r][c];
          pts.push(edge(c, r, from));
          if (!mask) return { ok: false, cells: cells, pts: pts, why: "There is no pipe here" };
          if (!(mask & from)) return { ok: false, cells: cells, pts: pts, why: "This pipe is turned the wrong way" };
          cells[c + "," + r] = true;
          var out = mask & ~from;
          pts.push(centre(c, r));
          if (out === UP) return { ok: false, cells: cells, pts: pts, why: "A marble can't roll uphill" };
          pts.push(edge(c, r, out));
          var nc = c + STEP[out][0], nr = r + STEP[out][1];
          if (nr >= g.rows) {
            if (c === g.cupCol) { pts.push({ x: centre(c, r).x, y: g.oy + g.rows * g.cell + 17 }); return { ok: true, cells: cells, pts: pts }; }
            return { ok: false, cells: cells, pts: pts, why: "It came out beside the cup" };
          }
          if (nc < 0 || nc >= g.cols) return { ok: false, cells: cells, pts: pts, why: "It rolled off the side" };
          c = nc; r = nr; from = OPPOSITE[out];
        }
        return { ok: false, cells: cells, pts: pts, why: "The marble got lost" };
      }
      function refresh() { g.joined = trace(g.grid).cells; }

      // ---- Levels: make a winding path from a funnel to a cup, add spare pipes, then turn everything.
      // The board grows to 7 by 9. Higher levels wind more and have more spare pipes.
      function makeLevel() {
        size(Math.min(7, 4 + Math.floor(n / 2)), Math.min(9, 5 + Math.floor((n + 1) / 2)));
        var wind = Math.min(0.65, 0.3 + 0.04 * n), spare = Math.min(1, 0.12 * n);
        var grid = blank(g.rows, g.cols);
        var c = rand(g.cols), r = 0, from = UP;
        g.startCol = c;
        for (var guard = 0; guard < 400; guard++) {
          var sideways = [];
          if (from !== LEFT && c > 0 && !grid[r][c - 1]) sideways.push(LEFT);
          if (from !== RIGHT && c < g.cols - 1 && !grid[r][c + 1]) sideways.push(RIGHT);
          var out = (sideways.length && Math.random() < wind) ? sideways[rand(sideways.length)] : DOWN;
          grid[r][c] = from | out;
          if (out === DOWN) {
            if (r === g.rows - 1) { g.cupCol = c; break; }
            r++; from = UP;
          } else { c += STEP[out][0]; from = OPPOSITE[out]; }
        }
        for (var rr = 0; rr < g.rows; rr++) {
          for (var cc = 0; cc < g.cols; cc++) {
            if (!grid[rr][cc] && Math.random() < spare) grid[rr][cc] = Math.random() < 0.4 ? STRAIGHTS[rand(2)] : BENDS[rand(4)];
          }
        }
        g.solution = grid.map(function (row) { return row.slice(); });
        for (var tries = 0; tries < 20; tries++) {         // turn every pipe a random amount
          g.grid = grid.map(function (row) {
            return row.map(function (mask) { for (var k = rand(4); k > 0; k--) mask = turn(mask); return mask; });
          });
          if (!trace(g.grid).ok) break;                    // it must not start out already solved
        }
      }
      // ---- Build: your own board, 6 by 8, funnel near the left and cup near the right.
      function makeBuild() {
        size(6, 8); g.startCol = 1; g.cupCol = 4; g.solution = null;
        g.grid = blank(g.rows, g.cols);
        try {
          var saved = JSON.parse(localStorage.getItem(BUILD_KEY) || "null");
          if (saved && saved.length === g.rows) {
            for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) {
              var m = Number(saved[r] && saved[r][c]);
              if (STRAIGHTS.indexOf(m) >= 0 || BENDS.indexOf(m) >= 0) g.grid[r][c] = m;
            }
          }
        } catch (e) {}
      }
      function saveBuild() { try { localStorage.setItem(BUILD_KEY, JSON.stringify(g.grid)); } catch (e) {} }
      function setMode(mode) {
        g.mode = mode; savedMode = mode;
        try { localStorage.setItem(MODE_KEY, mode); } catch (e) {}
        g.roll = null; g.fall = null; g.note = ""; g.noteT = 0; g.tries = 0; g.cleared = false;
        if (mode === "build") makeBuild(); else makeLevel();
        refresh();
      }
      setMode(savedMode);

      function begin() { if (!g.started && g.mode === "levels") { g.started = true; api.start(); } }
      function cellAt(pos) {
        var c = Math.floor((pos.x - g.ox) / g.cell), r = Math.floor((pos.y - g.oy) / g.cell);
        return (c >= 0 && c < g.cols && r >= 0 && r < g.rows) ? { c: c, r: r } : null;
      }
      function tapCell(at) {
        var mask = g.grid[at.r][at.c];
        if (g.mode === "levels") {
          if (!mask || g.cleared) return;
          begin();
          g.grid[at.r][at.c] = turn(mask); if (window.Sfx) window.Sfx.play("tick");
        } else if (g.tool === "erase") {
          g.grid[at.r][at.c] = 0; if (window.Sfx) window.Sfx.play("tick");
        } else {
          var family = g.tool === "straight" ? STRAIGHTS : BENDS;
          // The same kind of pipe is already here: turn it. Otherwise put a new one down.
          g.grid[at.r][at.c] = family.indexOf(mask) >= 0 ? family[(family.indexOf(mask) + 1) % family.length] : family[0];
        }
        if (g.mode === "build") saveBuild();
        refresh();
      }
      function drop() {
        if (g.roll || g.fall || g.cleared) return;
        begin();
        var path = trace(g.grid), lens = [], total = 0;
        for (var i = 1; i < path.pts.length; i++) {
          var dx = path.pts[i].x - path.pts[i - 1].x, dy = path.pts[i].y - path.pts[i - 1].y;
          lens.push(Math.sqrt(dx * dx + dy * dy)); total += lens[lens.length - 1];
        }
        g.roll = { pts: path.pts, lens: lens, total: total, s: 0, speed: 110, ok: path.ok, why: path.why };
        if (window.Sfx) window.Sfx.play("pop");
        g.note = ""; g.noteT = 0;
      }
      function marbleAt(roll) {                            // where along its route the marble is
        var s = roll.s;
        for (var i = 0; i < roll.lens.length; i++) {
          if (s <= roll.lens[i] || i === roll.lens.length - 1) {
            var f = roll.lens[i] ? clamp(s / roll.lens[i], 0, 1) : 1, a = roll.pts[i], b = roll.pts[i + 1];
            return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
          }
          s -= roll.lens[i];
        }
        return roll.pts[roll.pts.length - 1];
      }
      function inside(pos, box) { return pos.x >= box.x && pos.x <= box.x + box.w && pos.y >= box.y - 4 && pos.y <= box.y + box.h + 4; }
      function button(ctx, box, text, on, key) {
        ctx.fillStyle = on ? api.col.ink : api.col.card;
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.strokeStyle = api.col[key || (on ? "ink" : "line")]; ctx.lineWidth = 1.5;
        ctx.strokeRect(box.x, box.y, box.w, box.h);
        ctx.fillStyle = on ? api.col.paper : api.col.ink;
        ctx.font = (on || key ? "700" : "400") + " 11.5px 'Atkinson Hyperlegible', Arial, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(text, box.x + box.w / 2, box.y + box.h / 2 + 1, box.w - 6);
        ctx.textBaseline = "alphabetic";
      }
      function drawMarble(ctx, x, y) {
        var rad = g.cell * 0.17;
        ctx.fillStyle = api.col.signal;
        ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.7; ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(x - rad * 0.3, y - rad * 0.35, rad * 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }

      return {
        state: g,
        layout: { TABS: TABS, TAB_Y: TAB_Y, DROP: DROP, TOOLS: TOOLS },
        cellCentre: centre,
        solves: function (grid) { return trace(grid).ok; },

        step: function (dt) {
          g.t += dt;
          if (g.noteT > 0) g.noteT -= dt;
          if (g.roll) {
            var roll = g.roll;
            roll.speed = Math.min(420, roll.speed + 240 * dt);      // it picks up speed as it goes
            var clack = Math.floor(roll.s / 34);
            roll.s += roll.speed * dt;
            if (Math.floor(roll.s / 34) > clack) if (window.Sfx) window.Sfx.play("roll");       // a soft rumble as it rolls along
            if (roll.s >= roll.total) {
              var end = roll.pts[roll.pts.length - 1];
              g.roll = null; g.tries++;
              if (window.Sfx) window.Sfx.play(roll.ok ? "ping" : "thud");
              if (roll.ok) {
                if (g.mode === "levels") { g.cleared = true; api.win(); }
                else { g.note = "It works! The marble reached the cup"; g.noteT = 4; }
              } else {
                g.fall = { x: end.x, y: end.y, vy: 20 };
                g.note = roll.why; g.noteT = 3.5;
              }
            }
          }
          if (g.fall) {
            g.fall.vy += 900 * dt; g.fall.y += g.fall.vy * dt;
            if (g.fall.y > H + 20) g.fall = null;
          }
        },

        draw: function (ctx) {
          var col = api.col, cell = g.cell;
          TABS.forEach(function (tab) { button(ctx, { x: tab.x, y: TAB_Y, w: TAB_W, h: TAB_H }, tab.label, tab.mode === g.mode); });

          // Board squares
          for (var r = 0; r < g.rows; r++) {
            for (var c = 0; c < g.cols; c++) {
              ctx.globalAlpha = 0.5; ctx.fillStyle = col.paper;
              ctx.fillRect(g.ox + c * cell + 1, g.oy + r * cell + 1, cell - 2, cell - 2);
            }
          }
          ctx.globalAlpha = 1;
          // Funnel above the start, cup below the end
          var fx = centre(g.startCol, 0).x, cx = centre(g.cupCol, 0).x, bottom = g.oy + g.rows * cell;
          ctx.fillStyle = col.ink;
          ctx.beginPath(); ctx.moveTo(fx - cell * 0.5, g.oy - 26); ctx.lineTo(fx + cell * 0.5, g.oy - 26);
          ctx.lineTo(fx + cell * 0.22, g.oy - 3); ctx.lineTo(fx - cell * 0.22, g.oy - 3); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = col.ink; ctx.lineWidth = 4; ctx.lineJoin = "round";
          ctx.beginPath(); ctx.moveTo(cx - cell * 0.36, bottom + 4); ctx.lineTo(cx - cell * 0.3, bottom + 28);
          ctx.lineTo(cx + cell * 0.3, bottom + 28); ctx.lineTo(cx + cell * 0.36, bottom + 4); ctx.stroke();

          // Pipes. Those joined to the funnel are green, the rest are the wall colour.
          ctx.lineCap = "butt";
          for (var rr = 0; rr < g.rows; rr++) {
            for (var cc = 0; cc < g.cols; cc++) {
              var mask = g.grid[rr][cc];
              if (!mask) continue;
              var m = centre(cc, rr), ends = [];
              [UP, RIGHT, DOWN, LEFT].forEach(function (side) { if (mask & side) ends.push(edge(cc, rr, side)); });
              function tube() {
                ctx.beginPath(); ctx.moveTo(ends[0].x, ends[0].y);
                ctx.quadraticCurveTo(m.x, m.y, ends[1].x, ends[1].y);   // a straight pipe comes out straight, a bend comes out curved
                ctx.stroke();
              }
              ctx.strokeStyle = g.joined[cc + "," + rr] ? col.go : col.brick;
              ctx.lineWidth = cell * 0.46; tube();
              ctx.globalAlpha = 0.28; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = cell * 0.14; tube();   // a shine along the pipe
              ctx.globalAlpha = 1;
            }
          }

          // The marble: waiting in the funnel, rolling, or falling off
          if (g.roll) { var at = marbleAt(g.roll); drawMarble(ctx, at.x, at.y); }
          else if (g.fall) drawMarble(ctx, g.fall.x, g.fall.y);
          else if (g.cleared) drawMarble(ctx, cx, bottom + 17);
          else drawMarble(ctx, fx, g.oy - 20);

          // Buttons
          if (g.mode === "build") TOOLS.forEach(function (tb) { button(ctx, tb, tb.label, tb.tool === g.tool); });
          if (!g.cleared) button(ctx, DROP, "Drop marble", false, "go");

          if (g.cleared) api.big(ctx, "In the cup", W / 2, BTN_Y + 22);
          else if (g.noteT > 0) api.plate(ctx, g.note, W / 2, 44, g.note.indexOf("works") >= 0 ? "go" : "signal");
          else if (g.mode === "build" && !g.tries && !Object.keys(g.joined).length) api.plate(ctx, "Tap the squares to lay pipes", W / 2, g.oy + g.rows * cell / 2, "ink");
        },

        down: function (pos) {
          for (var i = 0; i < TABS.length; i++) {
            if (pos.x >= TABS[i].x && pos.x <= TABS[i].x + TAB_W && pos.y >= TAB_Y - 4 && pos.y <= TAB_Y + TAB_H + 6) {
              if (TABS[i].mode !== g.mode && !g.roll) setMode(TABS[i].mode);
              return;
            }
          }
          if (g.roll || g.fall) return;                    // no changes while the marble is moving
          if (inside(pos, DROP)) { drop(); return; }
          if (g.mode === "build") {
            for (var k = 0; k < TOOLS.length; k++) {
              if (inside(pos, TOOLS[k])) {
                if (TOOLS[k].tool === "clear") { g.grid = blank(g.rows, g.cols); saveBuild(); refresh(); }
                else g.tool = TOOLS[k].tool;
                return;
              }
            }
          }
          var at = cellAt(pos);
          if (at) tapCell(at);
        },
        key: function (key, isDown) {
          if (key !== " " && key !== "Enter") return false;
          if (isDown) drop();
          return true;
        },
        status: function () {
          var pipes = 0;
          g.grid.forEach(function (row) { row.forEach(function (m) { if (m) pipes++; }); });
          var joined = Object.keys(g.joined).length;
          if (g.cleared) return ["In the cup", g.tries + (g.tries === 1 ? " drop" : " drops")];
          if (g.mode === "build") return [pipes + " pipes laid, " + joined + " joined to the funnel", "Build your own run"];
          return [joined + (joined === 1 ? " pipe" : " pipes") + " joined to the funnel", g.tries + (g.tries === 1 ? " drop" : " drops")];
        }
      };
    }
  });
})();
