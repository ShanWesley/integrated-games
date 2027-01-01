// Game 5: Marble pipes.
// A marble drops from the funnel at the top and has to roll through the pipes into the cup.
// Levels: a few pipes are on the board already; the rest lie loose in the box. Pick each one up,
// put it where it belongs and turn it, then drop the marble.
// Build: an empty board. Lay your own pipes, then drop the marble to test your run.
// A marble only rolls down or sideways, never uphill.
//
// You see it through your own eyes, in the same room and with the same hands as Pressure wall
// (see wall-pov.js). Every level comes in its own clear plastic box, standing on the floor in
// front of you with the pipes inside. Sit down by it with the down arrow, tap the lid to open
// it, and the board stands up out of the box. Then you lay and turn the pipes by hand.
//
// The game opens on its home page, where you choose the place you play in. They are the same
// six places as in Pressure wall, and here all of them are free.
(function () {
  var seated = false;                                    // once you have sat down you stay sitting, from one level to the next
  var atHome = true;                                     // the home page shows when the game is opened, and again when you go back to it
  var atLevels = false;                                  // the level page: it comes after the home page, and the back arrow returns to it
  var PLACE_KEY = "relaxing-marble-place-v1";            // the place and the hand you chose are remembered in this browser
  var PLACES = [["home", "Home", "#b8905f"], ["plain", "Plain", "#d9d4c8"], ["balcony-summer", "Balcony, summer", "#5aa7e0"], ["balcony-winter", "Balcony, winter", "#b7c6d6"], ["bedroom-summer", "Bedroom, summer", "#7fb0c9"], ["bedroom-winter", "Bedroom, winter", "#b9483c"]];
  // What you hear in each place: a breeze and birds in summer, snow and wind in winter. Indoors it comes through the window.
  var AIR = { "home": "birds-in", "balcony-summer": "birds", "balcony-winter": "snow", "bedroom-summer": "birds-in", "bedroom-winter": "snow-in" };
  // The colours the pipes come in. A pipe keeps its colour on the board; one that is joined to the funnel glows a little.
  var PIPE_COLOURS = ["#2f6fc4", "#d9534f", "#e58a3a", "#e0b21c", "#8a5cc2", "#d2579a", "#1c9fb5", "#5d6b7a"];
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
    tagline: "Open the box, turn the pipes so the marble rolls into the cup, or build your own run.",
    how: "The game opens on its home page. Tap a background to choose the place you play in: all six are free, and your choice is remembered. Tap the Hand button to play with your left or right hand; the i beside it says what it is for. Then tap the round play button and choose a level on the level page: a level opens when the one before it is finished, and a finished level shows your best time. You are then standing in the room, with a clear plastic box on the floor in front of you. Every level has its own box, with that level's pipes inside. Press the down arrow (under the picture, or on the keyboard) to sit down by the box, then tap the lid to open it: the board stands up out of the box. The up arrow stands you up again. Levels: a few grey pipes are already on the board and cannot be moved; there are fewer of them on every level. The other pipes lie jumbled in the box. Tap a pipe in the box to pick it up, then tap a square to put it there; tap the box again to put it back. Tap a pipe on the board and your hand turns it. To take a pipe off the board, tap Take out and then the pipe. You have to work out where each pipe goes so that they lead from the funnel to the cup; on higher levels there are a few spare pipes you do not need. Every pipe keeps its own colour on the board; the ones joined to the funnel glow a little brighter. When they lead all the way to the cup, tap Drop marble. When the marble is in the cup a card shows your time, with round buttons for the home page, the same level again and the next level. Build: tap Build your own run on the level page, open its box, pick Straight, Bend or Erase, and tap squares to lay your own pipes. Tapping a pipe with the same tool turns it. A marble rolls down and sideways but never uphill. Space or Enter starts the game, opens the box, drops the marble, and after a win goes to the next level. The arrow button at the top left goes back to the level page, and Back there goes to the home page; the Escape key does the same. In summer places you hear a breeze and birds, and in winter places the wind and the snow.",
    width: 320,
    height: 430,
    wide: true,                                          // in an expanded window the picture may be made wider than the game: see fitCanvas on the page
    pad: { up: "stand up", down: "sit down" },           // two arrow buttons under the picture
    playAfterWin: true, ownButtons: true,                // when a level is won the game shows its own card, with round buttons for home, again and the next level
    ownLevels: true,                                     // levels are chosen on the game's own level page
    icon: {
      bg: "#b8691a",
      svg: '<path d="M14 5v15a8 8 0 0 0 8 8h4a8 8 0 0 1 8 8v7" stroke="#fff" stroke-width="8" fill="none"/><circle cx="14" cy="13" r="3.4" fill="#b8691a"/>'
    },

    create: function (api) {
      var W = 320, H = 430;
      var TAB_Y = 6, TAB_H = 24;
      var B_BACK = { x: 6, y: 5, w: 26, h: 26 };            // the back arrow, at the top left while you play: to the level page
      // The level page: Back (to the home page), twelve levels at a time, and your own run under them.
      var M_BACK = { x: 8, y: 6, w: 54, h: 24 }, M_PREV = { x: 66, y: 6, w: 62, h: 24 }, M_NEXT = { x: 250, y: 6, w: 62, h: 24 }, M_BUILD = { x: 50, y: 338, w: 220, h: 36 };
      function levelBox(k) { return { x: 12 + (k % 4) * 76, y: 62 + Math.floor(k / 4) * 88, w: 68, h: 74 }; }
      // The home page: the play button, the hand button, and the six places.
      var PLAY = { x: 160, y: 128, r: 36 }, HAND = { x: 88, y: 180, w: 112, h: 26 }, HAND_INFO = { x: 208, y: 180, w: 26, h: 26 }, PLACE_Y = 248, PLACE_W = 148, PLACE_H = 44, PLACE_GAP = 8;
      function placeBox(k) { return { x: 8 + (k % 2) * (PLACE_W + PLACE_GAP), y: PLACE_Y + Math.floor(k / 2) * (PLACE_H + PLACE_GAP), w: PLACE_W, h: PLACE_H }; }
      var GRID_TOP = 58, GRID_MAX = 300;                   // the board sits below the funnel
      var BTN_Y = H - 38, BTN_H = 30;
      var DROP = { x: 222, y: 5, w: 92, h: 26 }, TAKE = { x: 136, y: 5, w: 82, h: 26 };      // at the top, so that the box at the bottom stays clear
      var KINDS = [{ kind: "s", label: "Straight", x: 6, y: BTN_Y, w: 100, h: BTN_H }, { kind: "b", label: "Bend", x: 110, y: BTN_Y, w: 100, h: BTN_H }];      // shown only where the room cannot be drawn
      var FIXED = "#6d7681";                               // the colour of the pipes that are already part of the run
      // When a level is won: round buttons for the home page, the same level again, and the next level, as in Drive around.
      var END_Y = 262, END = [{ what: "home", sign: "\ud83c\udfe0", x: 160 - 62 }, { what: "again", sign: "\u21ba", x: 160 }, { what: "next", sign: "\u27a1\ufe0f", x: 160 + 62 }];
      var TOOLS = [
        { tool: "straight", label: "Straight", x: 6,   y: BTN_Y, w: 54, h: BTN_H },
        { tool: "bend",     label: "Bend",     x: 63,  y: BTN_Y, w: 46, h: BTN_H },
        { tool: "erase",    label: "Erase",    x: 112, y: BTN_Y, w: 48, h: BTN_H },
        { tool: "clear",    label: "Clear all", x: 163, y: BTN_Y, w: 60, h: BTN_H }
      ];
      var rand = api.rand, clamp = api.clamp;
      var n = api.level;                                   // 0 for level 1, with no top level
      var LIDS = ["#d9534f", "#e58a3a", "#e0b21c", "#2f8f5b", "#1c8fa3", "#2f6fc4", "#6b4fa8", "#c2548f"];      // each level's box has its own lid colour
      var FLAT_BOX = { x: 70, y: 196, w: 180, h: 96 };     // where the box is drawn when there is no 3D
      // The place and the hand: your own choice here if you have made one, otherwise the ones from Pressure wall.
      var place = { bg: "home", hand: "right" };
      function isPlace(id) { return PLACES.some(function (q) { return q[0] === id; }); }
      function read(key) { try { return JSON.parse((window.Store ? window.Store.get(key) : localStorage.getItem(key)) || "null"); } catch (e) { return null; } }
      (function () {
        var mine = read(PLACE_KEY), wallSaved = read("relaxing-wall-shop-v1");
        if (wallSaved && typeof wallSaved === "object") {
          if (isPlace(wallSaved.bg) && wallSaved.owned && wallSaved.owned.indexOf(wallSaved.bg) >= 0) place.bg = wallSaved.bg;
          if (wallSaved.hand === "left") place.hand = "left";
        }
        if (mine && typeof mine === "object") { if (isPlace(mine.bg)) place.bg = mine.bg; if (mine.hand === "left" || mine.hand === "right") place.hand = mine.hand; }
      })();
      function keepPlace() { try { var text = JSON.stringify(place); if (window.Store) window.Store.set(PLACE_KEY, text); else localStorage.setItem(PLACE_KEY, text); } catch (e) {} }
      if (api.fresh) { atHome = true; atLevels = false; }  // just opened from the menu: start on the home page

      var g = {
        mode: savedMode, cols: 4, rows: 5, cell: 38, ox: 0, oy: GRID_TOP,
        grid: [], solution: null, startCol: 0, cupCol: 0,
        joined: {},                // squares the marble would pass through right now
        roll: null, fall: null,    // the marble while it rolls, and while it falls off
        tries: 0, tool: "straight", note: "", noteT: 0, noteKey: "signal", cleared: false, started: false, t: 0,
        sit: seated, sitK: seated ? 1 : 0,   // sitting on the floor by the box, and how far down you are (0 standing to 1 sitting)
        lid: false, openK: 0,                // the lid has been lifted, and how far off it is (0 shut to 1 off)
        built: 0, need: 1, ready: false,     // seconds since the run began to build itself, how long that takes, and whether it is done
        aim: null, aimT: 0,                  // what your hand is reaching for, and for how much longer
        home: atHome, lookK: atHome || atLevels ? 1 : 0, // on the home page, and how far your head is up to look round the room (0 down at the box to 1 up)
        pick: atLevels && !atHome, page: Math.floor(n / 12),   // on the level page, and which twelve levels it shows
        tint: [],                            // the colour of the pipe in each square
        pieces: null, who: [], held: -1,     // levels: every pipe (loose in the box, in your hand or on the board), which one is in each square, and the one in your hand
        takeOut: false, moves: 0, clearT: 0, // Take out is switched on, how many pipes you have put on the board, and seconds since the level was won
        token: {}, three: false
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

      // ---- Levels: make a winding path from a funnel to a cup. A few of its pipes are already on the
      // board (fewer on each level); the rest lie loose in the box, with a spare or two on the higher
      // levels, and you put them where they belong. The board grows to 7 by 9.
      function makeLevel() {
        size(Math.min(7, 4 + Math.floor(n / 2)), Math.min(9, 5 + Math.floor((n + 1) / 2)));
        var wind = Math.min(0.65, 0.3 + 0.04 * n);
        var grid = blank(g.rows, g.cols), path = [];
        var c = rand(g.cols), r = 0, from = UP;
        g.startCol = c;
        for (var guard = 0; guard < 400; guard++) {
          var sideways = [];
          if (from !== LEFT && c > 0 && !grid[r][c - 1]) sideways.push(LEFT);
          if (from !== RIGHT && c < g.cols - 1 && !grid[r][c + 1]) sideways.push(RIGHT);
          var out = (sideways.length && Math.random() < wind) ? sideways[rand(sideways.length)] : DOWN;
          grid[r][c] = from | out; path.push([c, r]);
          if (out === DOWN) {
            if (r === g.rows - 1) { g.cupCol = c; break; }
            r++; from = UP;
          } else { c += STEP[out][0]; from = OPPOSITE[out]; }
        }
        g.solution = grid.map(function (row) { return row.slice(); });
        // Which pipes are there from the start: over half of them on level 1, and fewer on every level after it.
        var len = path.length, pre = Math.min(Math.max(0, len - 2), Math.max(1, Math.round(len * Math.max(0.08, 0.6 - 0.04 * n))));
        var order = path.map(function (q, i) { return i; }), i, j, t;
        for (i = order.length - 1; i > 0; i--) { j = rand(i + 1); t = order[i]; order[i] = order[j]; order[j] = t; }
        var isFixed = {}; for (i = 0; i < pre; i++) isFixed[order[i]] = true;
        var loose = PIPE_COLOURS.filter(function (colour) { return colour !== "#5d6b7a"; }), last = -1;
        g.grid = blank(g.rows, g.cols); g.who = blank(g.rows, g.cols).map(function (row) { return row.map(function () { return -1; }); }); g.pieces = [];
        function add(kind, mask, at) {
          var pick = rand(loose.length); if (pick === last) pick = (pick + 1) % loose.length; last = pick;
          var piece = { id: g.pieces.length, kind: kind, fixed: !!at, colour: at ? FIXED : loose[pick], where: at ? "board" : "pile", c: at ? at[0] : -1, r: at ? at[1] : -1, mask: mask, slot: 0 };
          if (at) { g.grid[at[1]][at[0]] = mask; g.who[at[1]][at[0]] = piece.id; }
          g.pieces.push(piece);
        }
        path.forEach(function (q, k) {
          var mask = grid[q[1]][q[0]], straight = STRAIGHTS.indexOf(mask) >= 0;
          if (isFixed[k]) add(straight ? "s" : "b", mask, q); else add(straight ? "s" : "b", straight ? STRAIGHTS[rand(2)] : BENDS[rand(4)], null);
        });
        for (i = Math.min(3, Math.floor(n / 3)); i > 0; i--) { if (rand(2)) add("s", STRAIGHTS[rand(2)], null); else add("b", BENDS[rand(4)], null); }      // spare pipes
        // Where each one lies in the box: the loose ones jumbled at the bottom, the fixed ones on top of them.
        var heap = g.pieces.filter(function (q) { return !q.fixed; });
        for (i = heap.length - 1; i > 0; i--) { j = rand(i + 1); t = heap[i]; heap[i] = heap[j]; heap[j] = t; }
        heap.concat(g.pieces.filter(function (q) { return q.fixed; })).forEach(function (q, k) { q.slot = k; });
      }
      // ---- Build: your own board, 6 by 8, funnel near the left and cup near the right.
      function makeBuild() {
        size(6, 8); g.startCol = 1; g.cupCol = 4; g.solution = null; g.pieces = null; g.who = [];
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
        g.roll = null; g.fall = null; g.note = ""; g.noteT = 0; g.tries = 0; g.cleared = false; g.held = -1; g.takeOut = false; g.moves = 0; g.clearT = 0;
        if (mode === "build") makeBuild(); else makeLevel();
        // Every square has its pipe colour ready: no two neighbours alike, so the run is easy to read.
        g.tint = [];
        for (var tr = 0; tr < g.rows; tr++) { g.tint.push([]); for (var tc = 0; tc < g.cols; tc++) { var pick = rand(PIPE_COLOURS.length); for (var again = 0; again < 6 && ((tc && g.tint[tr][tc - 1] === PIPE_COLOURS[pick]) || (tr && g.tint[tr - 1][tc] === PIPE_COLOURS[pick])); again++) pick = (pick + 1 + rand(PIPE_COLOURS.length - 1)) % PIPE_COLOURS.length; g.tint[tr].push(PIPE_COLOURS[pick]); } }
        if (g.pieces) g.pieces.forEach(function (q) { if (q.fixed) g.tint[q.r][q.c] = FIXED; });
        // A new box, with its lid on.
        g.lid = false; g.openK = 0; g.built = 0; g.ready = false; g.aim = null; g.aimT = 0; g.token = {};
        refresh();
      }
      setMode(savedMode);

      function sfx(name) { if (window.Sfx) window.Sfx.play(name); }
      function say(text, key) { g.note = text; g.noteT = 3; g.noteKey = key || "ink"; }
      function pipeCount() { var k = 0; g.grid.forEach(function (row) { row.forEach(function (m) { if (m) k++; }); }); return k; }
      function pov() { return window.WallPOV && window.Only3D.canTry("pov") ? window.WallPOV.get(320, 296) : null; }      // 3D only (see only-3d.js)
      function sitDown() { if (g.sit) return; g.sit = seated = true; g.note = ""; g.noteT = 0; sfx("tap"); }
      function standUp() { if (!g.sit) return; g.sit = seated = false; g.note = ""; g.noteT = 0; sfx("tap"); }
      function openLid() {
        if (g.lid) return;
        g.lid = true; g.note = ""; g.noteT = 0; g.aim = { kind: "box" }; g.aimT = 0.75; sfx("pop");
        g.need = g.three && window.WallPOV ? window.WallPOV.runTime(pipeCount()) : 0.4;       // how long the run takes to build itself
      }
      // The box, when you tap it. Standing up you cannot reach the lid.
      function boxTap() { if (!g.sit) say("Press \u2B07\uFE0F to sit down by the box first"); else openLid(); }
      function begin() { if (!g.started && g.mode === "levels") { g.started = true; g.startedAt = g.t; api.start(); } }
      function cellAt(pos) {
        if (g.three) { var view = pov(), hit = view && view.hitRun(pos, true); return hit && hit.kind === "cell" ? { c: hit.c, r: hit.r } : null; }
        var c = Math.floor((pos.x - g.ox) / g.cell), r = Math.floor((pos.y - g.oy) / g.cell);
        return (c >= 0 && c < g.cols && r >= 0 && r < g.rows) ? { c: c, r: r } : null;
      }
      function onBox(pos) {
        if (g.three) { var view = pov(), hit = view && view.hitRun(pos, false); return !!hit; }
        return pos.x >= FLAT_BOX.x - 8 && pos.x <= FLAT_BOX.x + FLAT_BOX.w + 8 && pos.y >= FLAT_BOX.y - 30 && pos.y <= FLAT_BOX.y + FLAT_BOX.h + 8;
      }
      function tapCell(at) {
        var mask = g.grid[at.r][at.c];
        if (g.mode === "levels") {
          if (g.cleared) return;
          var here = g.who[at.r][at.c] >= 0 ? g.pieces[g.who[at.r][at.c]] : null;
          if (here && here.fixed) { say(g.takeOut ? "The grey pipes are fixed: they stay where they are" : "The grey pipes are fixed: they cannot be turned"); return; }
          if (g.takeOut) { if (!here) { say("There is no pipe to take out here"); return; } toBox(here); sfx("tap"); }
          else if (g.held >= 0) {                          // put the pipe in your hand here; a pipe that was here goes back into the box
            begin();
            if (here) toBox(here);
            var mine = g.pieces[g.held]; g.held = -1; g.moves++;
            mine.where = "board"; mine.c = at.c; mine.r = at.r; g.grid[at.r][at.c] = mine.mask; g.who[at.r][at.c] = mine.id; g.tint[at.r][at.c] = mine.colour; sfx("tick");
          }
          else if (!here) { say("Pick a pipe up from the box first"); return; }
          else { begin(); here.mask = turn(here.mask); g.grid[at.r][at.c] = here.mask; sfx("tick"); var turned = true; }
        } else if (g.tool === "erase") {
          g.grid[at.r][at.c] = 0; if (window.Sfx) window.Sfx.play("tick");
        } else {
          var family = g.tool === "straight" ? STRAIGHTS : BENDS;
          // The same kind of pipe is already here: turn it. Otherwise put a new one down.
          g.grid[at.r][at.c] = family.indexOf(mask) >= 0 ? family[(family.indexOf(mask) + 1) % family.length] : family[0];
          if (window.Sfx) window.Sfx.play("tick");
        }
        if (g.mode === "build") saveBuild();
        g.aim = { kind: "cell", c: at.c, r: at.r, act: turned ? "turn" : "place" }; g.aimT = 0.55;      // your hand goes to that pipe: a finger to turn it, a flat hand to let it go
        refresh();
      }
      // ---- The loose pipes: back into the box, into your hand, and out of it again.
      function toBox(piece) { if (piece.where === "board") { g.grid[piece.r][piece.c] = 0; g.who[piece.r][piece.c] = -1; } piece.where = "pile"; refresh(); }
      function pileLeft(kind) { return g.pieces ? g.pieces.filter(function (q) { return q.where === "pile" && (!kind || q.kind === kind); }) : []; }
      function pickUp(piece, spot) {
        begin(); g.held = piece.id; piece.where = "hand"; g.takeOut = false; g.note = ""; g.noteT = 0; sfx("tap");
        if (spot) { g.aim = { kind: "pile", x: spot.x, z: spot.z }; g.aimT = api.reduceMotion ? 0.05 : 0.42; }      // your hand dips into the box for it, and closes on it
      }
      function putBack() { if (g.held >= 0) { g.pieces[g.held].where = "pile"; g.held = -1; sfx("tap"); } }
      function pileTap(pos) {                              // a tap on the open box: put back what you hold, or pick up the pipe you tapped
        if (g.held >= 0) { putBack(); return; }
        var left = pileLeft(), near = g.three && pov() ? pov().runPiece(pos) : null;
        if (!left.length) { say("The box is empty: every pipe is on the board"); return; }
        if (near && g.pieces[near.id] && g.pieces[near.id].where === "pile") pickUp(g.pieces[near.id], near); else pickUp(left[left.length - 1], null);
      }
      function kindTap(kind) {                             // the flat drawing has a button for each kind of pipe instead
        var same = g.held >= 0 && g.pieces[g.held].kind === kind, left;
        putBack(); if (same) return;
        left = pileLeft(kind);
        if (!left.length) { say("There are no " + (kind === "s" ? "straight pipes" : "bends") + " left in the box"); return; }
        pickUp(left[left.length - 1], null);
      }
      function nextOpen() { return g.cleared || n + 1 <= api.top; }
      function endTap(pos) {
        if (g.clearT < 0.9) return;                        // a short pause, so a tap meant for the board does nothing by accident
        for (var i = 0; i < END.length; i++) {
          var b = END[i];
          if (Math.pow(pos.x - b.x, 2) + Math.pow(pos.y - END_Y, 2) > 26 * 26) continue;
          sfx("confirm");
          if (b.what === "home") { atHome = true; atLevels = false; api.restart(); }
          else if (b.what === "again") { atHome = false; atLevels = false; api.restart(); }
          else { atHome = false; atLevels = false; api.goto(n + 1); }
          return;
        }
      }
      function endCard(ctx) {                              // the same card as when a drive ends in Drive around
        var best = api.best(n), k = clamp((g.clearT - 0.6) / 0.3, 0, 1);
        if (k <= 0) return;
        ctx.globalAlpha = 0.55 * k; ctx.fillStyle = "#000000"; ctx.fillRect(0, 34, W, H - 34); ctx.globalAlpha = k;
        ctx.fillStyle = api.col.card; ctx.fillRect(50, 142, 220, 44);
        api.big(ctx, "Level " + (n + 1) + " done", W / 2, 172, "go");
        api.plate(ctx, "In the cup in " + timeText(g.wonIn) + " \u00b7 " + g.tries + (g.tries === 1 ? " drop" : " drops"), W / 2, 206, "ink");
        if (typeof best === "number") api.plate(ctx, "Your best: " + timeText(best), W / 2, 232, "ink");
        END.forEach(function (b) {
          ctx.globalAlpha = k; ctx.fillStyle = api.col.card; ctx.beginPath(); ctx.arc(b.x, END_Y + 8, 22, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = api.col.go; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = api.col.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.font = (b.what === "again" ? "700 26px" : "20px") + " 'Atkinson Hyperlegible', 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', Arial, sans-serif";
          ctx.fillText(b.sign, b.x, END_Y + 9);
        });
        ctx.globalAlpha = 1; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      }
      function drop() {
        if (g.roll || g.fall || g.cleared || !g.ready) return;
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

      // ---- The picture, seen through your own eyes (see wall-pov.js).
      function drawPov(ctx) {
        var view = pov(), O3 = window.Only3D;
        if (!view) { if (O3.canTry("pov")) O3.fail("pov", window.WallPOV && window.WallPOV.reset); return false; }
        var col = api.col, at = null;
        if (g.roll) at = marbleAt(g.roll); else if (g.fall) at = g.fall;
        var marble = at ? { gx: (at.x - g.ox) / g.cell, gy: (at.y - g.oy) / g.cell } : (g.cleared ? { gx: g.cupCol + 0.5, gy: g.rows + 0.45 } : { gx: g.startCol + 0.5, gy: -0.45 });
        var ok = view.drawRun(ctx, {
          W: W, H: H, token: g.token, bg: place.bg, paper: col.paper, dark: !!(window.RelaxBackground && window.RelaxBackground.isDark && window.RelaxBackground.isDark()), reduce: api.reduceMotion, hand: place.hand,
          label: g.mode === "build" ? "Build" : "Level " + (n + 1), lid: g.mode === "build" ? "#7d8791" : LIDS[n % LIDS.length],
          cols: g.cols, rows: g.rows, grid: g.grid, joined: g.joined, tint: g.tint, startCol: g.startCol, cupCol: g.cupCol,
          pieces: g.mode === "levels" ? g.pieces : null, held: g.held >= 0,
          sit: g.sitK, look: g.lookK, open: g.openK, built: g.built, marble: marble,
          aim: g.aimT > 0 ? g.aim : null, push: g.aimT > 0 ? clamp((0.55 - g.aimT) / 0.12, 0, 1) * clamp(g.aimT / 0.15, 0, 1) : 0,
          go: col.go, pipe: col.brick, ball: col.signal, ink: col.ink
        });
        if (ok) O3.good("pov"); else O3.fail("pov", window.WallPOV.reset);      // a failed view is thrown away and built again shortly
        return ok;
      }
      // ---- No 3D on this device: the flat drawing. First the box, then the board.
      function flatBox(ctx) {
        var col = api.col, b = FLAT_BOX, lift = g.openK * 46, lid = g.mode === "build" ? "#7d8791" : LIDS[n % LIDS.length];
        ctx.fillStyle = "rgba(0,0,0,0.14)"; ctx.beginPath(); ctx.ellipse(b.x + b.w / 2, b.y + b.h + 4, b.w / 2 + 8, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.55; ctx.fillStyle = "#d9eefb"; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.globalAlpha = 1;
        // a few of the pipes, seen through the side of the box
        ctx.lineCap = "round"; ctx.strokeStyle = col.brick; ctx.lineWidth = 13;
        [[24, 70, 58, 62], [70, 76, 108, 70], [118, 66, 150, 76], [44, 46, 76, 50], [98, 48, 132, 44]].forEach(function (q) { ctx.beginPath(); ctx.moveTo(b.x + q[0], b.y + q[1]); ctx.lineTo(b.x + q[2], b.y + q[3]); ctx.stroke(); });
        ctx.lineCap = "butt";
        ctx.strokeStyle = "#8fb3c7"; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(b.x + b.w / 2 - 44, b.y + 8, 88, 24); ctx.strokeStyle = "#2b2d30"; ctx.lineWidth = 1.5; ctx.strokeRect(b.x + b.w / 2 - 44, b.y + 8, 88, 24);
        ctx.fillStyle = "#1b1c1e"; ctx.font = "700 15px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(g.mode === "build" ? "Build" : "Level " + (n + 1), b.x + b.w / 2, b.y + 21); ctx.textBaseline = "alphabetic";
        ctx.globalAlpha = 1 - g.openK * 0.6; ctx.fillStyle = lid; ctx.fillRect(b.x - 8, b.y - 14 - lift, b.w + 16, 16); ctx.fillRect(b.x - 14, b.y - 8 - lift, 8, 18); ctx.fillRect(b.x + b.w + 6, b.y - 8 - lift, 8, 18); ctx.globalAlpha = 1;
      }
      function flatBoard(ctx) {
        var col = api.col, cell = g.cell;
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
        // Pipes, each in its own colour. Those joined to the funnel have a brighter shine.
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
            ctx.strokeStyle = (g.tint[rr] && g.tint[rr][cc]) || col.brick;
            ctx.lineWidth = cell * 0.46; tube();
            ctx.globalAlpha = g.joined[cc + "," + rr] ? 0.62 : 0.22; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = cell * (g.joined[cc + "," + rr] ? 0.18 : 0.12); tube();   // a shine along the pipe
            ctx.globalAlpha = 1;
          }
        }
        // The marble: waiting in the funnel, rolling, or falling off
        if (g.roll) { var at = marbleAt(g.roll); drawMarble(ctx, at.x, at.y); }
        else if (g.fall) drawMarble(ctx, g.fall.x, g.fall.y);
        else if (g.cleared) drawMarble(ctx, cx, bottom + 17);
        else drawMarble(ctx, fx, g.oy - 20);
      }

      // ---- The home page: the room behind, and over it the play button, the hand and the six places.
      function goHome(on) { g.handNote = false; g.home = atHome = on; g.pick = atLevels = !on; g.page = Math.floor(n / 12); g.note = ""; g.noteT = 0; sfx("tap"); }     // leaving the home page takes you to the level page
      // ---- The level page: choose a level, or your own run. The levels never end; it lists twelve at a time.
      function pages() { return Math.floor(api.top / 12) + 1; }
      function span(pg) { return (pg * 12 + 1) + "\u2013" + (pg * 12 + 12); }
      function wonky(l, c) {                               // the tile's four corners, each pushed a little its own way
        function j(k) { var v = Math.sin(l * 12.9898 + k * 78.233) * 43758.5453; return (v - Math.floor(v) - 0.5) * 11; }
        return [[c.x + j(1), c.y + j(2)], [c.x + c.w + j(3), c.y + j(4)], [c.x + c.w + j(5), c.y + c.h + j(6)], [c.x + j(7), c.y + c.h + j(8)]];
      }
      function tile(ctx, b, text, key, bold) {
        var col = api.col;
        ctx.globalAlpha = 0.9; ctx.fillStyle = col.card; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.globalAlpha = 1;
        ctx.strokeStyle = col[key || "line"]; ctx.lineWidth = 1.5; ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = col.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = (bold ? "700 13" : "400 11") + "px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.fillText(text, b.x + b.w / 2, b.y + b.h / 2 + 1, b.w - 6);
        ctx.textBaseline = "alphabetic";
      }
      function timeText(t) { t = Math.round(t); return t < 60 ? t + "s" : Math.floor(t / 60) + ":" + ("0" + (t % 60)).slice(-2); }
      function openLevels() { g.pick = atLevels = true; g.home = atHome = false; g.page = Math.min(pages() - 1, Math.floor(n / 12)); g.note = ""; g.noteT = 0; sfx("tap"); }
      function playLevel(l) {
        if (l > api.top) { say("Level " + (l + 1) + " is locked: finish level " + (api.top + 1) + " first", "signal"); sfx("tap"); return; }
        atHome = false; atLevels = false; sfx("confirm");
        if (l === n && g.mode === "levels" && !g.cleared) { g.pick = false; g.note = ""; g.noteT = 0; return; }      // the level you were on: carry on with it
        savedMode = "levels"; try { localStorage.setItem(MODE_KEY, "levels"); } catch (e) {}
        api.goto(l);
      }
      function playBuild() { atHome = false; atLevels = false; g.pick = false; g.note = ""; g.noteT = 0; sfx("confirm"); if (g.mode !== "build") setMode("build"); }
      function drawLevels(ctx) {
        var col = api.col, font = "px 'Atkinson Hyperlegible', Arial, sans-serif";
        if (!g.three) { ctx.fillStyle = col.paper; ctx.fillRect(0, 0, W, H); }
        ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, W, H);
        tile(ctx, M_BACK, "Back", "line"); if (g.page > 0) tile(ctx, M_PREV, "\u2190 " + span(g.page - 1), "line"); if (g.page < pages() - 1) tile(ctx, M_NEXT, span(g.page + 1) + " \u2192", "line");
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.font = "700 15" + font; ctx.fillText(pages() > 1 ? "Levels " + span(g.page) : "Choose a level", pages() > 1 ? 189 : 160, 24);
        for (var k = 0; k < 12; k++) {
          var l = g.page * 12 + k, c = levelBox(k), q = wonky(l, c), open = l <= api.top, best = api.best(l), done = typeof best === "number";
          ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); for (var i = 1; i < 4; i++) ctx.lineTo(q[i][0], q[i][1]); ctx.closePath();
          ctx.fillStyle = !open ? "rgba(120,125,130,0.75)" : (done ? col.card : col.go); ctx.fill();
          ctx.strokeStyle = !open ? "rgba(255,255,255,0.35)" : (done ? col.go : "#ffffff"); ctx.lineWidth = l === n && g.mode === "levels" ? 4 : 2; ctx.stroke();
          ctx.textAlign = "center"; ctx.fillStyle = !open ? "rgba(255,255,255,0.7)" : (done ? col.ink : "#ffffff");
          ctx.font = "700 20" + font; ctx.fillText(String(l + 1), c.x + c.w / 2, c.y + 33);
          ctx.font = (done ? "700 13" : "400 11") + font; if (done) ctx.fillStyle = col.go;
          ctx.fillText(done ? timeText(best) : (open ? "play" : "locked"), c.x + c.w / 2, c.y + 55);
        }
        button(ctx, M_BUILD, "Build your own run", g.mode === "build");
        if (g.noteT > 0) api.plate(ctx, g.note, W / 2, 402, g.noteKey);
      }
      function levelsTap(pos) {
        if (inside(pos, M_BACK)) { goHome(true); return; }
        if (g.page > 0 && inside(pos, M_PREV)) { g.page--; sfx("tap"); return; }
        if (g.page < pages() - 1 && inside(pos, M_NEXT)) { g.page++; sfx("tap"); return; }
        if (inside(pos, M_BUILD)) { playBuild(); return; }
        for (var k = 0; k < 12; k++) { var c = levelBox(k); if (pos.x >= c.x && pos.x <= c.x + c.w && pos.y >= c.y && pos.y <= c.y + c.h) { playLevel(g.page * 12 + k); return; } }
      }
      function choosePlace(id) { if (place.bg !== id) { place.bg = id; keepPlace(); } sfx("tap"); }
      function drawHome(ctx) {
        var col = api.col, font = "px 'Atkinson Hyperlegible', Arial, sans-serif";
        if (!g.three) { ctx.fillStyle = col.paper; ctx.fillRect(0, 0, W, H); }
        var shade = ctx.createLinearGradient(0, 0, 0, H); shade.addColorStop(0, "rgba(0,0,0,0.46)"); shade.addColorStop(0.2, "rgba(0,0,0,0.16)"); shade.addColorStop(0.5, "rgba(0,0,0,0.2)"); shade.addColorStop(0.62, "rgba(0,0,0,0.5)"); shade.addColorStop(1, "rgba(0,0,0,0.56)");
        ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#ffffff";
        ctx.font = "700 26px 'Bricolage Grotesque', 'Avenir Next', sans-serif"; ctx.fillText("Marble pipes", W / 2, 58);
        ctx.fillStyle = col.go; ctx.beginPath(); ctx.arc(PLAY.x, PLAY.y, PLAY.r, 0, Math.PI * 2); ctx.fill();          // the play button
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(PLAY.x - 11, PLAY.y - 18); ctx.lineTo(PLAY.x + 20, PLAY.y); ctx.lineTo(PLAY.x - 11, PLAY.y + 18); ctx.closePath(); ctx.fill();
        button(ctx, HAND, "Hand: " + place.hand, false);
        ctx.fillStyle = "#1f7ae0"; ctx.beginPath(); ctx.arc(HAND_INFO.x + 13, HAND_INFO.y + 13, 13, 0, Math.PI * 2); ctx.fill();      // a round blue i, as in Pressure wall
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "italic 700 17px Georgia, 'Times New Roman', serif";
        ctx.fillText("i", HAND_INFO.x + 13, HAND_INFO.y + 14); ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "#ffffff"; ctx.font = "700 14" + font; ctx.textAlign = "left"; ctx.fillText("Background", 10, PLACE_Y - 9);
        ctx.textAlign = "right"; ctx.font = "400 11.5" + font; ctx.fillText("all free", W - 10, PLACE_Y - 9);
        PLACES.forEach(function (q, k) {
          var b = placeBox(k), on = place.bg === q[0];
          ctx.fillStyle = on ? col.paper : col.card; ctx.fillRect(b.x, b.y, b.w, b.h);
          ctx.strokeStyle = on ? col.go : col.line; ctx.lineWidth = on ? 3 : 1.5; ctx.strokeRect(b.x, b.y, b.w, b.h);
          ctx.fillStyle = q[0] === "plain" ? col.paper : q[2]; ctx.fillRect(b.x + 7, b.y + 8, 28, 28); ctx.strokeStyle = col.line; ctx.lineWidth = 1; ctx.strokeRect(b.x + 7, b.y + 8, 28, 28);      // a chip of the place's colour
          if (/winter/.test(q[0])) { ctx.fillStyle = "#ffffff"; [[13, 15], [24, 12], [29, 22], [15, 26], [22, 31]].forEach(function (f) { ctx.beginPath(); ctx.arc(b.x + f[0], b.y + f[1], 1.6, 0, Math.PI * 2); ctx.fill(); }); }
          else if (/summer/.test(q[0])) { ctx.fillStyle = "#ffe08a"; ctx.beginPath(); ctx.arc(b.x + 27, b.y + 16, 5, 0, Math.PI * 2); ctx.fill(); }
          ctx.textAlign = "left"; ctx.fillStyle = col.ink; ctx.font = (on ? "700 " : "400 ") + "12" + font; ctx.fillText(q[1], b.x + 42, b.y + (on ? 20 : 26), b.w - 48);
          if (on) { ctx.fillStyle = col.go; ctx.font = "700 10.5" + font; ctx.fillText("In use", b.x + 42, b.y + 34); }
        });
        if (g.handNote) {                                  // what the Hand button means, on a small card above it
          var lines = ["This is the hand you turn the pipes with.", "Tap the button to switch between your", "left and right hand. It is only for looks:", "the game plays the same with either,", "and your choice is remembered."];
          var cardH = 16 + lines.length * 15, cardY = HAND.y - cardH - 8;
          ctx.globalAlpha = 0.97; ctx.fillStyle = col.card; ctx.fillRect(34, cardY, 252, cardH); ctx.globalAlpha = 1;
          ctx.strokeStyle = "#1f7ae0"; ctx.lineWidth = 2; ctx.strokeRect(34, cardY, 252, cardH);
          ctx.fillStyle = col.ink; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.font = "12.5" + font;
          lines.forEach(function (t, i) { ctx.fillText(t, 160, cardY + 20 + i * 15); });
        }
      }
      function homeTap(pos) {
        var dx = pos.x - PLAY.x, dy = pos.y - PLAY.y;
        if (g.handNote) { g.handNote = false; sfx("tap"); return; }      // any tap closes the note about the Hand button
        if (inside(pos, HAND_INFO)) { g.handNote = true; sfx("tap"); return; }
        if (dx * dx + dy * dy <= (PLAY.r + 6) * (PLAY.r + 6)) { goHome(false); return; }
        if (inside(pos, HAND)) { place.hand = place.hand === "left" ? "right" : "left"; keepPlace(); sfx("tap"); return; }
        for (var k = 0; k < PLACES.length; k++) { var b = placeBox(k); if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) { choosePlace(PLACES[k][0]); return; } }
      }

      return {
        state: g,
        place: place,
        layout: { END: END, END_Y: END_Y + 8, TAKE: TAKE, KINDS: KINDS, BACK: B_BACK, M_BACK: M_BACK, M_BUILD: M_BUILD, levelBox: levelBox, TAB_Y: TAB_Y, DROP: DROP, TOOLS: TOOLS, FLAT_BOX: FLAT_BOX, PLAY: PLAY, HAND: HAND, HAND_INFO: HAND_INFO, placeBox: placeBox, PLACES: PLACES },
        destroy: function () { clearTimeout(window.WALL_AIR_T); window.WALL_AIR_T = setTimeout(function () { if (window.Sfx && window.Sfx.ambient) window.Sfx.ambient(null); }, 400); },      // the sound of the place stops when you leave (not between levels)
        cellCentre: centre,
        solves: function (grid) { return trace(grid).ok; },
        view: function () { return { three: g.three }; },

        step: function (dt) {
          g.t += dt;
          if (g.noteT > 0) g.noteT -= dt;
          if (g.cleared) g.clearT += dt;
          clearTimeout(window.WALL_AIR_T);                 // the sound of the place you are in
          if (window.Sfx && window.Sfx.ambient) window.Sfx.ambient(AIR[place.bg] || null);
          var up = g.home || g.pick;                       // on the home page and the level page you look up, round the room
          g.lookK = api.reduceMotion ? (up ? 1 : 0) : clamp(g.lookK + (up ? 1 : -1) * dt / 0.6, 0, 1);
          // Sitting down and standing up, the lid coming off, and the run building itself.
          g.sitK = api.reduceMotion ? (g.sit ? 1 : 0) : clamp(g.sitK + (g.sit ? 1 : -1) * dt / 0.55, 0, 1);
          if (g.lid && g.openK < 1) g.openK = Math.min(1, g.openK + dt / (api.reduceMotion ? 0.05 : 0.7));
          if (g.lid && g.openK >= 0.6) {
            var before = g.built; g.built += dt;
            if (!g.ready && Math.floor(g.built / 0.11) > Math.floor(before / 0.11) && g.built > 0.5) sfx("tick");      // the pipes click into place
            if (!g.ready && g.built >= g.need) g.ready = true;
          }
          if (g.aimT > 0) { g.aimT -= dt; if (g.aimT <= 0) g.aim = null; }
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
                if (g.mode === "levels") { g.cleared = true; g.clearT = 0; g.wonIn = g.t - (g.startedAt || 0); putBack(); g.takeOut = false; api.win(); }
                else { g.note = "It works! The marble reached the cup"; g.noteT = 4; g.noteKey = "go"; }
              } else {
                g.fall = { x: end.x, y: end.y, vy: 20 };
                g.note = roll.why; g.noteT = 3.5; g.noteKey = "signal";
              }
            }
          }
          if (g.fall) {
            g.fall.vy += 900 * dt; g.fall.y += g.fall.vy * dt;
            if (g.fall.y > H + 20) g.fall = null;
          }
        },

        draw: function (ctx) {
          g.three = drawPov(ctx);
          if (!g.three) { var room0 = api.side ? api.side() : 0; window.Only3D.notice(ctx, -room0, 0, W + 2 * room0, H, "pov", api.col.paper, api.col.ink); g.three = true; }      // no picture this moment: never the old flat drawing
          if (g.home) { drawHome(ctx); return; }
          if (g.pick) { drawLevels(ctx); return; }
          if (!g.three) { if (g.openK < 1) flatBox(ctx); else flatBoard(ctx); }
          tile(ctx, B_BACK, "\u25c0", "line", true);        // back to the level page
          tile(ctx, { x: 36, y: 5, w: g.mode === "build" ? 104 : 70, h: 26 }, g.mode === "build" ? "Your own run" : "Level " + (n + 1), "line", true);
          // Buttons, once the run is built
          if (g.ready) {
            if (g.mode === "build") TOOLS.forEach(function (tb) { button(ctx, tb, tb.label, tb.tool === g.tool); });
            if (!g.cleared) button(ctx, DROP, "Drop marble", false, "go");
            if (g.mode === "levels" && !g.cleared) {
              button(ctx, TAKE, "Take out", g.takeOut);
              if (!g.three) KINDS.forEach(function (kb) { button(ctx, kb, kb.label + " \u00d7 " + pileLeft(kb.kind).length, g.held >= 0 && g.pieces[g.held].kind === kb.kind); });
            }
          }
          var holding = g.held >= 0 ? g.pieces[g.held] : null;
          if (g.cleared) endCard(ctx);
          else if (g.noteT > 0) api.plate(ctx, g.note, W / 2, 48, g.noteKey);
          else if (g.ready && g.sit && g.takeOut) api.plate(ctx, "Tap a pipe to put it back in the box", W / 2, 48, "ink");
          else if (g.ready && g.sit && holding && g.moves < 3) api.plate(ctx, "Tap a square to put the " + (holding.kind === "s" ? "straight pipe" : "bend") + " there", W / 2, 48, "ink");
          else if (g.ready && g.sit && g.mode === "levels" && !holding && !g.moves && !g.roll && !g.fall) api.plate(ctx, g.three ? "Tap a pipe in the box to pick it up" : "Tap Straight or Bend to pick a pipe up", W / 2, 48, "ink");
          else if (!g.lid && !g.sit) api.plate(ctx, "Press \u2B07\uFE0F to sit down by the box", W / 2, 48, "ink");
          else if (!g.lid) { if (g.sitK > 0.9) api.plate(ctx, "Tap the lid to open the box", W / 2, 48, "ink"); }
          else if (g.ready && !g.sit) api.plate(ctx, "Press \u2B07\uFE0F to sit down and reach the pipes", W / 2, 48, "ink");
          else if (g.ready && g.mode === "build" && !g.tries && !Object.keys(g.joined).length) api.plate(ctx, "Tap the squares to lay pipes", W / 2, 48, "ink");
        },

        down: function (pos) {
          if (g.home) { homeTap(pos); return; }
          if (g.pick) { levelsTap(pos); return; }
          if (inside(pos, B_BACK)) { if (!g.roll) openLevels(); return; }
          if (g.cleared) { endTap(pos); return; }
          if (g.roll || g.fall) return;                    // no changes while the marble is moving
          if (!g.lid) { if (pos.y > TAB_Y + TAB_H + 8 && onBox(pos)) boxTap(); return; }      // the box is still shut: tap its lid
          if (!g.ready) return;                            // the run is still building itself
          if (!g.sit) { say("Press \u2B07\uFE0F to sit down and reach the pipes"); return; }
          if (inside(pos, DROP)) { drop(); return; }
          if (g.mode === "levels") {
            if (inside(pos, TAKE)) { g.takeOut = !g.takeOut; if (g.takeOut) putBack(); sfx("tap"); return; }
            if (!g.three) for (var kb = 0; kb < KINDS.length; kb++) if (inside(pos, KINDS[kb])) { kindTap(KINDS[kb].kind); return; }
          }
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
          else if (g.mode === "levels" && pos.y > 40 && onBox(pos)) pileTap(pos);
        },
        key: function (key, isDown, e) {
          if (key === "ArrowDown" || key === "ArrowUp") { if (isDown && !(e && e.repeat) && !g.home && !g.pick) { if (key === "ArrowDown") sitDown(); else standUp(); } return true; }
          if (key === "Escape") { if (isDown && !(e && e.repeat)) { if (g.pick) goHome(true); else if (!g.home && !g.roll) openLevels(); } return !g.home; }
          if (key !== " " && key !== "Enter") return false;
          if (isDown && !(e && e.repeat)) { if (g.home) goHome(false); else if (g.pick) playLevel(Math.min(n, api.top)); else if (g.cleared) { if (g.clearT >= 0.9) { atHome = false; atLevels = false; api.goto(n + 1); } } else if (!g.lid) boxTap(); else if (g.ready && g.sit) drop(); }
          return true;
        },
        status: function () {
          var pipes = 0;
          g.grid.forEach(function (row) { row.forEach(function (m) { if (m) pipes++; }); });
          var joined = Object.keys(g.joined).length;
          if (g.home) return ["Choose a background, then tap play", g.mode === "build" ? "Build your own run" : "Level " + (n + 1)];
          if (g.pick) return ["Choose a level", "Levels 1 to " + (api.top + 1) + " are open"];
          if (g.cleared) return ["In the cup", g.tries + (g.tries === 1 ? " drop" : " drops")];
          if (!g.lid) return [g.sit ? "Tap the lid to open the box" : "Press the down arrow to sit down by the box", g.mode === "build" ? "Build your own run" : "Level " + (n + 1)];
          if (!g.ready) return ["The run is building itself", g.mode === "build" ? "Build your own run" : "Level " + (n + 1)];
          if (g.mode === "build") return [pipes + " pipes laid, " + joined + " joined to the funnel", "Build your own run"];
          var inBox = pileLeft().length + (g.held >= 0 ? 1 : 0);
          return [joined + (joined === 1 ? " pipe" : " pipes") + " joined to the funnel", inBox + (inBox === 1 ? " pipe" : " pipes") + " left in the box"];
        }
      };
    }
  });
})();
