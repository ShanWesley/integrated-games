// Game 3: Fill the wall.
// The wall has a gap. Drag the groups of bricks from the tray into it until it is filled.
// Every puzzle is made by cutting the gap into those exact shapes, so it can always be solved.
(window.WALL_GAMES = window.WALL_GAMES || []).push({
  id: "fill-the-wall",
  name: "Fill the wall",
  tagline: "A calm puzzle. Drag groups of bricks into the gap until it is whole.",
  how: "Drag each group of bricks from the bottom into the pale gap in the wall. They do not turn. If one is in the wrong place, drag it back out.",
  width: 320,
  height: 334,
  icon: {
    bg: "#1f7a5c",
    svg: '<rect x="8" y="8" width="9" height="9" fill="#fff"/><rect x="19.5" y="8" width="9" height="9" fill="#fff"/><rect x="31" y="8" width="9" height="9" fill="#fff"/><rect x="8" y="19.5" width="9" height="9" fill="#fff"/><rect x="19.5" y="19.5" width="9" height="9" fill="#fff" opacity=".3"/><rect x="31" y="19.5" width="9" height="9" fill="#fff" opacity=".3"/><rect x="8" y="31" width="9" height="9" fill="#fff"/><rect x="19.5" y="31" width="9" height="9" fill="#fff"/><rect x="31" y="31" width="9" height="9" fill="#fff" opacity=".3"/>'
  },

  create: function (api) {
    var GW = 320;
    var COLS = 8, ROWS = 6, CELL = 30;              // the wall grid
    var WX = 40, WY = 14;                           // top-left corner of the wall
    var TRAY_Y = 204, TRAY_H = 124;                 // where unplaced shapes wait, drawn smaller
    // Each level adds one more shape, and the gap grows to match (about 3 squares a shape).
    // There is no top level, but the wall only has room for 13 shapes, so from level 11
    // the puzzles stay that size.
    var SHAPES = Math.min(13, 3 + api.level);
    var LEVEL = { gap: [3 * SHAPES - 1, 3 * SHAPES], shapes: SHAPES };
    var EDGE = SHAPES > 7 ? 0 : 1;                  // big gaps may reach the edge of the wall
    var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    var rand = api.rand, clamp = api.clamp;

    var g = { gap: [], gapSize: 0, pieces: [], drag: null, cleared: false, started: false, fallback: false };

    // Try to build a random gap and cut it into the level's number of shapes.
    // Returns null if the cut came out badly, and the caller tries again.
    function tryPuzzle() {
      var want = LEVEL.gap[0] + rand(LEVEL.gap[1] - LEVEL.gap[0] + 1), cells = [], inGap = {};
      function key(c, r) { return c + "," + r; }
      function add(c, r) { cells.push([c, r]); inGap[key(c, r)] = true; }
      add(EDGE + rand(COLS - 2 * EDGE), EDGE + rand(ROWS - 2 * EDGE));
      for (var guard = 0; cells.length < want && guard < 20000; guard++) {
        var from = cells[rand(cells.length)], d = DIRS[rand(4)];
        var c = from[0] + d[0], r = from[1] + d[1];
        if (c < EDGE || c > COLS - 1 - EDGE || r < EDGE || r > ROWS - 1 - EDGE || inGap[key(c, r)]) continue;
        add(c, r);
      }
      if (cells.length < want) return null;

      var free = {}, left = cells.length, shapes = [];
      cells.forEach(function (p) { free[key(p[0], p[1])] = true; });
      function freeNeighbours(p) {
        return DIRS.map(function (d) { return [p[0] + d[0], p[1] + d[1]]; })
                   .filter(function (q) { return free[key(q[0], q[1])]; });
      }
      while (left > 0) {
        var seed = null, fewest = 9;                 // start each shape from the most cornered square
        cells.forEach(function (p) {
          if (!free[key(p[0], p[1])]) return;
          var n = freeNeighbours(p).length;
          if (n < fewest) { fewest = n; seed = p; }
        });
        var shape = [seed], size = 2 + rand(3);
        free[key(seed[0], seed[1])] = false; left--;
        while (shape.length < size) {
          var options = [];
          shape.forEach(function (p) { options = options.concat(freeNeighbours(p)); });
          if (!options.length) break;
          var pick = options[rand(options.length)];
          shape.push(pick); free[key(pick[0], pick[1])] = false; left--;
        }
        shapes.push(shape);
      }
      // Small puzzles must have the exact number of shapes; big ones may be one out.
      if (Math.abs(shapes.length - LEVEL.shapes) > (LEVEL.shapes > 7 ? 1 : 0)) return null;
      var pieces = [];
      for (var i = 0; i < shapes.length; i++) {
        var s = shapes[i];
        if (s.length < 2) return null;
        var minC = 99, minR = 99, maxC = -1, maxR = -1;
        s.forEach(function (p) {
          minC = Math.min(minC, p[0]); maxC = Math.max(maxC, p[0]);
          minR = Math.min(minR, p[1]); maxR = Math.max(maxR, p[1]);
        });
        var w = maxC - minC + 1, h = maxR - minR + 1;
        if (w > 4 || h > 4) return null;
        pieces.push({
          cells: s.map(function (p) { return [p[0] - minC, p[1] - minR]; }),
          w: w, h: h, home: { c: minC, r: minR }, at: null, slot: 0
        });
      }
      return { inGap: inGap, size: cells.length, pieces: pieces };
    }
    function fallbackPuzzle() {                      // a fixed puzzle, in case the random cut keeps failing
      var inGap = {};
      [[2,2],[3,2],[2,3],[3,3],[4,3],[4,2],[5,2],[5,3]].forEach(function (p) { inGap[p[0] + "," + p[1]] = true; });
      function piece(cells, w, h, c, r) { return { cells: cells, w: w, h: h, home: { c: c, r: r }, at: null, slot: 0 }; }
      return { inGap: inGap, size: 8, pieces: [
        piece([[0,0],[1,0],[0,1]], 2, 2, 2, 2),
        piece([[0,1],[1,1],[1,0]], 2, 2, 3, 2),
        piece([[0,0],[0,1]], 1, 2, 5, 2)
      ] };
    }

    var puzzle = null;
    for (var tries = 0; tries < 3000 && !puzzle; tries++) puzzle = tryPuzzle();
    g.fallback = !puzzle;
    if (!puzzle) puzzle = fallbackPuzzle();
    for (var r0 = 0; r0 < ROWS; r0++) {
      g.gap.push([]);
      for (var c0 = 0; c0 < COLS; c0++) g.gap[r0].push(!!puzzle.inGap[c0 + "," + r0]);
    }
    g.gapSize = puzzle.size;
    g.pieces = puzzle.pieces;
    for (var j = g.pieces.length - 1; j > 0; j--) {  // shuffle the tray order
      var k = rand(j + 1), t = g.pieces[j]; g.pieces[j] = g.pieces[k]; g.pieces[k] = t;
    }
    // Colours: every shape is one bright colour, and the wall round the gap is a patchwork.
    var PALETTE = ["#e8463a", "#f08a24", "#f2c230", "#3fae5a", "#2f8fe0", "#7a5ae0", "#e05aa8", "#22b8b0"];
    var startAt = rand(PALETTE.length), wallTint = [];
    g.pieces.forEach(function (p, n) { p.slot = n; p.colour = PALETTE[(startAt + n) % PALETTE.length]; });
    for (var w0 = 0; w0 < COLS * ROWS; w0++) wallTint.push(PALETTE[rand(PALETTE.length)]);

    function pieceAt(c, r) {                         // which placed shape covers this wall square?
      for (var i = 0; i < g.pieces.length; i++) {
        var p = g.pieces[i];
        if (!p.at) continue;
        for (var q = 0; q < p.cells.length; q++) {
          if (p.at.c + p.cells[q][0] === c && p.at.r + p.cells[q][1] === r) return p;
        }
      }
      return null;
    }
    function fits(p, c, r) {
      for (var q = 0; q < p.cells.length; q++) {
        var cc = c + p.cells[q][0], rr = r + p.cells[q][1];
        if (cc < 0 || cc >= COLS || rr < 0 || rr >= ROWS) return false;
        if (!g.gap[rr][cc] || pieceAt(cc, rr)) return false;
      }
      return true;
    }
    // Where the dragged shape is drawn, and the wall square its top-left corner is nearest to.
    function dragPlace() {
      var d = g.drag, p = d.piece;
      var left = d.x - p.w * CELL / 2, top = d.y - p.h * CELL / 2 - d.lift;
      return { left: left, top: top, c: Math.round((left - WX) / CELL), r: Math.round((top - WY) / CELL) };
    }
    // The tray holds up to 4 shapes in one row. With more, it uses two or three rows of smaller shapes.
    function trayLayout() {
      var n = g.pieces.length, rows = n <= 4 ? 1 : (n <= 8 ? 2 : 3);
      return { rows: rows, perRow: Math.ceil(n / rows), rowH: TRAY_H / rows, cell: [16, 12, 9][rows - 1] };
    }
    function traySpot(p) {                           // top-left corner and brick size of a waiting shape
      var t = trayLayout(), n = g.pieces.length;
      var row = Math.floor(p.slot / t.perRow), inRow = Math.min(t.perRow, n - row * t.perRow);
      var slotW = GW / inRow, colIdx = p.slot - row * t.perRow;
      return {
        left: colIdx * slotW + (slotW - p.w * t.cell) / 2,
        top: TRAY_Y + row * t.rowH + (t.rowH - p.h * t.cell) / 2,
        cell: t.cell
      };
    }
    function traySlotAt(x, y) {                      // which tray slot is under this point?
      var t = trayLayout(), n = g.pieces.length;
      var row = clamp(Math.floor((y - TRAY_Y) / t.rowH), 0, t.rows - 1);
      var inRow = Math.min(t.perRow, n - row * t.perRow);
      return row * t.perRow + clamp(Math.floor(x / (GW / inRow)), 0, inRow - 1);
    }
    // Shapes are groups of bricks, drawn like the wall. "mark" adds a faint frame to bricks you placed.
    function drawShape(ctx, p, left, top, size, alpha, colourKey, mark) {
      var pad = size > 20 ? 1.5 : 1;
      p.cells.forEach(function (q) {
        var x = left + q[0] * size + pad, y = top + q[1] * size + pad, w = size - 2 * pad;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = colourKey ? api.col[colourKey] : p.colour;
        ctx.fillRect(x, y, w, w);
        if (mark) {
          ctx.globalAlpha = 0.5; ctx.strokeStyle = api.col.card; ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 5, y + 5, w - 10, w - 10);
        }
      });
      ctx.globalAlpha = 1;
    }
    function filledCount() {
      var n = 0;
      g.pieces.forEach(function (p) { if (p.at) n += p.cells.length; });
      return n;
    }
    function drop(place) {
      var p = g.drag.piece;
      g.drag = null;
      if (place && fits(p, place.c, place.r)) { p.at = { c: place.c, r: place.r }; if (window.Sfx) window.Sfx.play("thud"); }
      else if (window.Sfx) window.Sfx.play("tick");
      if (g.pieces.every(function (q) { return q.at; })) { g.cleared = true; api.win(); }
    }

    // ---- The 3D picture (see stage-3d.js). The wall is made of real blocks with a hole you can
    // see into. A shape lifts towards you while you carry it, and drops into place with a
    // thud and a puff of chips.
    var st = null, v3 = { failed: false, wall: [], groups: [], ghost: [] };
    function build3d() {
      st = window.Stage3D ? window.Stage3D.make({ W: GW, H: 334, backZ: -40, floorY: 332 }) : null;
      if (!st) { if (window.THREE) v3.failed = true; return; }
      v3.recess = st.put(st.box(COLS * CELL, ROWS * CELL, 2, st.mat("#888"), false), WX + COLS * CELL / 2, WY + ROWS * CELL / 2, -10);
      v3.tray = st.put(st.box(GW - 10, TRAY_H - 2, 6, st.mat("#888")), GW / 2, TRAY_Y + TRAY_H / 2, -26);
      for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
        if (g.gap[r][c]) continue;
        var wb = st.put(st.box(CELL - 3, CELL - 3, 18, st.mat("#888")), WX + c * CELL + CELL / 2, WY + r * CELL + CELL / 2, 0);
        wb.userData.colour = wallTint[r * COLS + c]; v3.wall.push(wb);
      }
      g.pieces.forEach(function (p) {
        var gp = st.group(); gp.userData = { z: 0, placed: false, boxes: [] };
        p.cells.forEach(function (q) {
          var m = new st.THREE.Mesh(v3.wall.length ? v3.wall[0].geometry : new st.THREE.BoxGeometry(1, 1, 1), st.mat("#888"));
          m.scale.set(CELL - 3, CELL - 3, 18); m.position.set(q[0] * CELL + CELL / 2, -(q[1] * CELL + CELL / 2), 0);
          m.castShadow = true; m.receiveShadow = true; gp.add(m); gp.userData.boxes.push(m);
        });
        v3.groups.push(gp);
      });
      for (var i = 0; i < 5; i++) v3.ghost.push(st.box(CELL - 3, CELL - 3, 4, st.mat("#888"), false));
    }
    function draw3d(ctx) {
      if (v3.failed || !window.Stage3D) return false;
      if (!st) build3d();
      if (!st) return false;
      var col = api.col, dark = window.Stage3D.dark(), dt = st.dt;
      st.backdrop(col.paper);
      v3.recess.material = st.mat(col.ink, "plain", 0.5); v3.tray.material = st.mat(col.line, "rough");
      v3.wall.forEach(function (m) { m.material = st.mat(m.userData.colour, "rough"); });
      var place = g.drag ? dragPlace() : null;
      g.pieces.forEach(function (p, n) {
        var gp = v3.groups[n], u = gp.userData, held = g.drag && g.drag.piece === p, left, top, size = CELL, wantZ = 0;
        if (held) { left = place.left; top = place.top; wantZ = 34; }
        else if (p.at) { left = WX + p.at.c * CELL; top = WY + p.at.r * CELL; wantZ = g.cleared ? 0 : 2.5; }
        else { var spot = traySpot(p); left = spot.left; top = spot.top; size = spot.cell; wantZ = -14; }
        if (!!p.at !== u.placed) {
          u.placed = !!p.at;
          if (p.at) {                                      // just dropped into the wall
            u.z = 26;
            st.burst(left + p.w * CELL / 2, top + p.h * CELL / 2, 12, { n: 8, css: p.colour, size: 3.5, speed: 90, lift: 40, life: 1.1 });
            if (!api.reduceMotion) st.shake(2);
          }
        }
        u.z += (wantZ - u.z) * Math.min(1, dt * (held ? 16 : 11));
        var k = size / CELL;
        gp.scale.set(k, k, k); st.put(gp, left, top, u.z);
        u.boxes.forEach(function (m) { m.material = st.mat(p.colour, held ? "shiny" : "rough"); });
      });
      var show = place && fits(g.drag.piece, place.c, place.r);
      v3.ghost.forEach(function (m, i) {
        var q = show ? g.drag.piece.cells[i] : null; m.visible = !!q;
        if (!q) return;
        m.material = st.mat(col.go, "glow", 0.55);
        st.put(m, WX + (place.c + q[0]) * CELL + CELL / 2, WY + (place.r + q[1]) * CELL + CELL / 2, -7);
      });
      if (g.cleared && !v3.party) {                        // finished: a shower of chips
        v3.party = true;
        [PALETTE[0], PALETTE[2], PALETTE[4]].forEach(function (css, i) { st.burst(GW / 2 + (i - 1) * 70, 60, 30, { n: 14, css: css, kind: "glow", size: 5, speed: 170, lift: 120, life: 2.4 }); });
      }
      if (!st.render(ctx, dark, api.reduceMotion)) { v3.failed = true; return false; }
      return true;
    }

    return {
      state: g,
      traySpot: traySpot,
      view: function () { return { three: !!st && !v3.failed }; },
      destroy: function () { if (st) { st.dispose(); st = null; } },

      draw: function (ctx) {
        if (draw3d(ctx)) { if (g.cleared) api.big(ctx, "Wall filled", GW / 2, TRAY_Y + TRAY_H / 2 + 8); return; }
        var col = api.col;
        for (var r = 0; r < ROWS; r++) {
          for (var c = 0; c < COLS; c++) {
            var hole = g.gap[r][c];
            ctx.globalAlpha = hole ? 0.45 : 1;
            ctx.fillStyle = hole ? col.line : wallTint[r * COLS + c];
            ctx.fillRect(WX + c * CELL + 1.5, WY + r * CELL + 1.5, CELL - 3, CELL - 3);
          }
        }
        ctx.globalAlpha = 1;
        g.pieces.forEach(function (p) {
          if (g.drag && g.drag.piece === p) return;
          if (p.at) drawShape(ctx, p, WX + p.at.c * CELL, WY + p.at.r * CELL, CELL, 1, null, !g.cleared);
          else { var spot = traySpot(p); drawShape(ctx, p, spot.left, spot.top, spot.cell, 1, null, false); }
        });
        if (g.drag) {
          var place = dragPlace(), dp = g.drag.piece;
          if (fits(dp, place.c, place.r)) drawShape(ctx, dp, WX + place.c * CELL, WY + place.r * CELL, CELL, 0.45, "go", false);
          drawShape(ctx, dp, place.left, place.top, CELL, 0.9, null, false);
        }
        if (g.cleared) api.big(ctx, "Wall filled", GW / 2, TRAY_Y + TRAY_H / 2 + 8);
      },

      // Drag a shape from the tray into the gap, or drag a placed shape back out.
      down: function (pos, e) {
        if (g.cleared || g.drag) return;
        var found = null;
        var c = Math.floor((pos.x - WX) / CELL), r = Math.floor((pos.y - WY) / CELL);
        if (c >= 0 && c < COLS && r >= 0 && r < ROWS) found = pieceAt(c, r);
        if (!found && pos.y >= TRAY_Y - 8) {
          var slot = traySlotAt(pos.x, pos.y);
          g.pieces.forEach(function (p) { if (p.slot === slot && !p.at) found = p; });
        }
        if (!found) return;
        if (!g.started) { g.started = true; api.start(); }
        found.at = null; if (window.Sfx) window.Sfx.play("pick");
        // On a touch screen the shape is drawn above the finger so the finger does not hide it.
        g.drag = { piece: found, x: pos.x, y: pos.y, lift: (e && e.pointerType === "mouse") ? 0 : 40 };
      },
      move: function (pos) { if (g.drag) { g.drag.x = pos.x; g.drag.y = pos.y; } },
      up: function (pos) {
        if (!g.drag) return;
        g.drag.x = pos.x; g.drag.y = pos.y;
        drop(dragPlace());
      },
      cancel: function () { if (g.drag) drop(null); },
      status: function () {
        var waiting = g.pieces.filter(function (p) { return !p.at; }).length;
        return [filledCount() + " of " + g.gapSize + " squares filled", waiting + (waiting === 1 ? " shape left" : " shapes left")];
      }
    };
  }
});
