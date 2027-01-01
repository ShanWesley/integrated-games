// Game 2: Past self.
// You run through a home with two floors, seen from behind, and collect the flag. Each time you
// reach it, it moves somewhere else. Pale copies of you repeat your exact path a few seconds
// behind. Touch one and you lose a flag. More copies join as you collect more, so the thing you
// are dodging is always your own earlier route. On the stairs a yellow line runs down the
// middle, like a road: a copy on the other side of the line cannot catch you.
//
// The home itself (its plan and its 3D picture) is in past-3d.js.
(function () {
  var atHome = true, atLevels = false;                  // which page you are on: kept from one level to the next
  var BG_KEY = "relaxing-past-bg-v1", bg = "day";       // the background: the home by day or by night, remembered
  try { var savedBg = window.Store ? window.Store.get(BG_KEY) : localStorage.getItem(BG_KEY); if (savedBg === "night") bg = "night"; } catch (e) {}
  var graph = null;                                     // the red arrow's map of the home: made once

  (window.WALL_GAMES = window.WALL_GAMES || []).push({
    id: "past-self",
    name: "Past self",
    fresh: true,
    tagline: "Run through the house to the flag while copies of you replay your own path behind you.",
    how: "The home page has a round play button, Levels (choose any level you have opened), How to play, and the background: the home by day or by night. You see yourself from behind. Touch and hold anywhere to run, and slide your finger left or right to turn; slide it down to stop or step back. On a keyboard the up arrow runs, left and right turn, and down steps back. Run to the flag: the red arrow floating in front of you points the way, through doorways and up or down the stairs, and the number at the top is how far it is. When you reach the flag it moves somewhere else in the house, which has a main floor (living room, kitchen and hall) and an upper floor with two bedrooms. Pale copies of you repeat your exact path a few seconds behind, and the faint line on the floor shows where they will go. Touch a copy and you lose a flag; stand still and they catch up. The stairs have a yellow line down the middle, like a road: keep to the right of it, because a copy on the other side of the line cannot catch you. Copies on the other floor cannot catch you either. The arrow at the top left goes back to the home page.",
    width: 320,
    height: 320,
    wide: true,                                          // in an expanded window the picture may be made wider than the game: see fitCanvas on the page
    playAfterWin: true, ownButtons: true,                // when a level is won the game shows its own card, with buttons for home, again and the next level
    ownLevels: true,                                     // levels are chosen on the game's own level page
    icon: {
      bg: "#5b3f8c",
      svg: '<path d="M11 36C15 20 25 31 31 16" stroke="#fff" stroke-width="2.5" fill="none" opacity=".5" stroke-linecap="round"/><circle cx="12" cy="35" r="5" fill="#fff" opacity=".55"/><circle cx="31" cy="15" r="6" fill="#fff"/><rect x="34" y="29" width="8" height="8" transform="rotate(45 38 33)" fill="#ffd166"/>'
    },

    create: function (api) {
      var W = 320, H = 320, PH = window.PastHome, FLOOR = PH.FLOOR, ST = PH.STAIR;
      // Levels come in rounds of twelve (one page of the level page). A round starts at 2 flags and
      // climbs to 7 by its last level; the next round starts at 2 again. What carries on getting
      // harder from round to round is the copies: more of them, sooner, and closer behind you.
      // There is no top level.
      var n = api.level;                                  // 0 for level 1
      var CFG = {
        goal: 2 + Math.round((n % 12) * 5 / 11),          // flags to collect: 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7
        every: n < 3 ? 3 : 2,                             // a new copy every so many flags
        max: Math.min(9, 3 + Math.floor((n + 1) / 2)),    // most copies at once
        delay: Math.max(1.2, 3 - 0.15 * n)                // seconds each copy is behind the one before
      };
      var SPEED = 430;          // how fast you run, in centimetres a second
      var TURN = 2.7;           // how fast you turn, in radians a second
      var R = 30, GR = 27;      // your radius and a copy's radius
      var FADE_IN = 1.0;        // a new copy is harmless for this long
      var SAFE = 1.6;           // after being caught you cannot be caught again for this long
      if (api.fresh) { atHome = true; atLevels = false; }

      var g = {
        x: 330, y: 600, h: 0, hv: 0, a: 0,               // where you are (h: height you stand at, hv: the height your feet are drawn at) and the way you face
        ph: 0, run: 0,                                    // how far through your stride you are, and how hard you are running (0 to 1)
        t: 0, clock: 0, hist: [],                         // the game clock, a clock that never stops (for the pictures), and your recorded path
        sparks: 0, top: 0, caught: 0, safe: 0,            // "sparks" are the flags you hold
        started: false, won: false, wonT: 0,
        flag: null, spot: -1, born: [0],                  // born[i]: when copy i+1 joined
        note: "", noteT: 0, noteKey: "signal",
        left: false, right: false, up: false, down: false,
        joy: null,                                        // the finger on the screen: where it went down and where it is now
        home: atHome, pick: atLevels, page: Math.floor(Math.min(n, api.top) / 12), how: false,
        aim: null, far: 0, aimT: 0, stairTip: false
      };

      function sfx(name) { if (window.Sfx) window.Sfx.play(name); }
      function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
      function say(text, key, secs) { g.note = text; g.noteKey = key || "signal"; g.noteT = secs || 2; }

      // ---- Where you can stand. The home's walkable places are rectangles, each at a height;
      // you can step from one to another only where their heights meet.
      function heightOf(ar, x) { return ar.f === "s" ? PH.ramp(x) : ar.f * FLOOR; }
      function stand(x, y, h, tol) {
        var best = null;
        for (var i = 0; i < PH.AREAS.length; i++) {
          var ar = PH.AREAS[i], r = ar.r;
          if (x < r[0] || x > r[2] || y < r[1] || y > r[3]) continue;
          var hh = heightOf(ar, x);
          if (Math.abs(hh - h) > tol) continue;
          if (ar.f === "s") return hh;                     // on the stairs the slope decides
          if (best === null || Math.abs(hh - h) < Math.abs(best - h)) best = hh;
        }
        return best;
      }
      function blocked(x, y, h, pad, tallOnly) {
        for (var i = 0; i < PH.FURN.length; i++) {
          var it = PH.FURN[i], r = it.r;
          if (tallOnly && !it.tall) continue;
          if (Math.abs(it.f * FLOOR - h) < 40 && x > r[0] - pad && x < r[2] + pad && y > r[1] - pad && y < r[3] + pad) return true;
        }
        return false;
      }
      function walk(x, y, h) { var hh = stand(x, y, h, 36); return hh === null || blocked(x, y, hh, 24) ? null : hh; }
      function roomFor(x, y, h) { var hh = stand(x, y, h, 60); return hh === null || blocked(x, y, hh, 12, true) ? null : hh; }      // for the camera
      function onStairs(x, y, h) { return x > 372 && x < ST.x1 && y > ST.y0 && y < ST.y1 && Math.abs(h - PH.ramp(x)) < 45; }
      function floorOf(h) { return h > FLOOR / 2 ? 1 : 0; }

      // ---- The red arrow's route. On one floor it can lead you straight to anything you could
      // walk to in a straight line; otherwise it leads you from doorway to doorway, and up the
      // right-hand side of the stairs or down the other side.
      function sees(ax, ay, bx, by, f) {
        var d = dist(ax, ay, bx, by), steps = Math.max(1, Math.ceil(d / 15));
        for (var i = 0; i <= steps; i++) {
          var x = ax + (bx - ax) * i / steps, y = ay + (by - ay) * i / steps, ok = false;
          for (var k = 0; k < PH.AREAS.length && !ok; k++) { var ar = PH.AREAS[k], r = ar.r; ok = ar.f === f && x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]; }
          if (!ok || blocked(x, y, f * FLOOR, 22)) return false;
        }
        return true;
      }
      if (!graph) {
        graph = { edges: [] };
        PH.NODES.forEach(function (a, i) {
          PH.NODES.forEach(function (b, j) { if (i !== j && a.f === b.f && sees(a.x, a.y, b.x, b.y, a.f)) graph.edges.push([i, j, dist(a.x, a.y, b.x, b.y)]); });
          if (a.id === "upFoot") graph.upFoot = i; if (a.id === "upHead") graph.upHead = i; if (a.id === "downHead") graph.downHead = i; if (a.id === "downFoot") graph.downFoot = i;
        });
        graph.edges.push([graph.upFoot, graph.upHead, 640], [graph.downHead, graph.downFoot, 640]);      // the stairs: up one side, down the other
      }
      var cost = [];                                      // from each point of the map: how far it still is to the flag
      function routeTo(flag) {
        cost = PH.NODES.map(function (nd) { return nd.f === flag.f && sees(nd.x, nd.y, flag.x, flag.y, flag.f) ? dist(nd.x, nd.y, flag.x, flag.y) : Infinity; });
        for (var pass = 0; pass < PH.NODES.length; pass++) graph.edges.forEach(function (e) { if (e[2] + cost[e[1]] < cost[e[0]]) cost[e[0]] = e[2] + cost[e[1]]; });
      }
      function findAim() {
        var fl = g.flag; if (!fl) { g.aim = null; return; }
        if (onStairs(g.x, g.y, g.h)) {                    // half way between the floors: carry on to the right end
          if (fl.f === 1) { g.aim = { x: ST.x1 + 50, y: 835, h: FLOOR }; g.far = Math.abs(g.aim.x - g.x) + cost[graph.upHead]; }
          else { g.aim = { x: 372 - 40, y: 765, h: 0 }; g.far = Math.abs(g.x - g.aim.x) + cost[graph.downFoot]; }
          return;
        }
        var f = floorOf(g.h), direct = dist(g.x, g.y, fl.x, fl.y);
        if (f === fl.f && sees(g.x, g.y, fl.x, fl.y, f)) { g.aim = { x: fl.x, y: fl.y, h: fl.h, last: true }; g.far = direct; return; }
        var best = -1, bestD = Infinity;
        for (var pass = 0; pass < 2 && best < 0; pass++) {
          PH.NODES.forEach(function (nd, i) {
            if (nd.f !== f || cost[i] === Infinity) return;
            var d = dist(g.x, g.y, nd.x, nd.y);
            if (pass === 0 && d < 50 && i !== graph.upFoot && i !== graph.downHead) return;     // a doorway you are standing in is behind you already
            if (!sees(g.x, g.y, nd.x, nd.y, f)) return;
            if (d + cost[i] < bestD) { bestD = d + cost[i]; best = i; }
          });
        }
        if (best < 0) {                                  // tucked in a corner with nothing in sight: head for the nearest point of the map anyway
          PH.NODES.forEach(function (nd, i) { if (nd.f !== f || cost[i] === Infinity) return; var d = dist(g.x, g.y, nd.x, nd.y); if (d + cost[i] < bestD) { bestD = d + cost[i]; best = i; } });
        }
        if (best < 0) { g.aim = { x: fl.x, y: fl.y, h: fl.h, last: f === fl.f }; g.far = direct; return; }
        var nd = PH.NODES[best]; g.far = bestD;
        // at the foot or the head of the stairs the arrow already points along them
        if (best === graph.upFoot && dist(g.x, g.y, nd.x, nd.y) < 110) g.aim = { x: ST.x1 + 50, y: 835, h: FLOOR };
        else if (best === graph.downHead && dist(g.x, g.y, nd.x, nd.y) < 110) g.aim = { x: 372 - 40, y: 765, h: 0 };
        else g.aim = { x: nd.x, y: nd.y, h: nd.f * FLOOR };
      }

      // ---- The flag
      function newFlag(first) {
        var list = [];
        PH.SPOTS.forEach(function (s, i) {
          if (i === g.spot) return;
          var away = Math.abs(s.x - g.x) + Math.abs(s.y - g.y) + (s.f !== floorOf(g.h) ? 900 : 0);
          if (away > 650) list.push(i);
        });
        var pick = first ? 1 : list[api.rand(list.length)], s = PH.SPOTS[pick];
        g.spot = pick; g.flag = { x: s.x, y: s.y, f: s.f, h: s.f * FLOOR, at: s.at };
        routeTo(g.flag); g.aimT = 0;
      }
      newFlag(true);

      // Where you were at an earlier time, read back from the recording.
      function histAt(time) {
        var hs = g.hist;
        if (!hs.length || time < hs[0].t) return null;
        for (var i = hs.length - 1; i > 0; i--) {
          if (hs[i - 1].t <= time) {
            var a = hs[i - 1], b = hs[i], span = b.t - a.t || 1, f = api.clamp((time - a.t) / span, 0, 1), da = Math.atan2(Math.sin(b.a - a.a), Math.cos(b.a - a.a));
            return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, h: a.h + (b.h - a.h) * f, a: a.a + da * f, ph: a.ph + (b.ph - a.ph) * f, run: a.run + (b.run - a.run) * f, st: a.st };
          }
        }
        return hs[0];
      }
      function copyCount() { return Math.min(CFG.max, 1 + Math.floor(g.top / CFG.every)); }
      // Every copy that exists right now: its place, and whether it can catch you yet.
      function copies() {
        var out = [], count = copyCount();
        for (var i = 0; i < count; i++) {
          if (g.born[i] === undefined) g.born[i] = g.t;
          var at = histAt(g.t - (i + 1) * CFG.delay);
          if (at) out.push({ x: at.x, y: at.y, h: at.h, a: at.a, ph: at.ph, run: at.run, st: at.st, solid: g.t - g.born[i] >= FADE_IN });
        }
        return out;
      }
      function begin() { if (!g.started) { g.started = true; api.start(); } }

      // ---- Pages: home, levels, how to play
      var BACK = { x: 6, y: 6, w: 30, h: 28 };
      var PLAY = { x: 160, y: 120, r: 37 }, B_LEVELS = { x: 26, y: 190, w: 130, h: 34 }, B_HOW = { x: 164, y: 190, w: 130, h: 34 }, B_DAY = { x: 26, y: 258, w: 130, h: 44 }, B_NIGHT = { x: 164, y: 258, w: 130, h: 44 };
      var L_BACK = { x: 8, y: 8, w: 58, h: 26 }, L_PREV = { x: 22, y: 276, w: 124, h: 30 }, L_NEXT = { x: 174, y: 276, w: 124, h: 30 };
      var CARD = { x: 28, y: 84, w: 264, h: 152 }, C_HOME = { x: 44, y: 184, w: 72, h: 36 }, C_AGAIN = { x: 124, y: 184, w: 72, h: 36 }, C_NEXT = { x: 204, y: 184, w: 72, h: 36 }, HOW_DONE = { x: 110, y: 268, w: 100, h: 32 };
      function levelBox(k) { return { x: 22 + (k % 4) * 72, y: 50 + Math.floor(k / 4) * 74, w: 60, h: 62 }; }
      function inside(pos, b) { return pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h; }
      function pages() { return Math.floor(api.top / 12) + 1; }
      function goHome() { g.home = atHome = true; g.pick = atLevels = false; g.how = false; g.joy = null; g.left = g.right = g.up = g.down = false; sfx("tap"); }
      function openLevels() { g.pick = atLevels = true; g.home = atHome = false; g.page = Math.min(pages() - 1, Math.floor(n / 12)); sfx("tap"); }
      function play() { g.home = atHome = false; g.pick = atLevels = false; sfx("confirm"); if (g.won) api.restart(); }
      function playLevel(l) {
        if (l > api.top) { say("Level " + (l + 1) + " is locked: finish level " + (api.top + 1) + " first", "signal", 2.5); sfx("tap"); return; }
        atHome = false; atLevels = false; sfx("confirm");
        if (l === n && !g.won && g.started) { g.pick = false; return; }      // the level you were on: carry on with it
        api.goto(l);
      }
      function setBg(v) { bg = v; try { if (window.Store) window.Store.set(BG_KEY, v); else localStorage.setItem(BG_KEY, v); } catch (e) {} sfx("tap"); }
      function timeText(t) { t = Math.round(t); return t < 60 ? t + "s" : Math.floor(t / 60) + ":" + ("0" + (t % 60)).slice(-2); }

      var FONT = "px 'Atkinson Hyperlegible', Arial, sans-serif";
      function button(ctx, b, text, key, bold) {
        var col = api.col;
        ctx.globalAlpha = 0.93; ctx.fillStyle = col.card; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.globalAlpha = 1;
        ctx.strokeStyle = col[key || "line"]; ctx.lineWidth = key === "go" ? 3 : 1.5; ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = col.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = (bold ? "700 13" : "400 12.5") + FONT;
        ctx.fillText(text, b.x + b.w / 2, b.y + b.h / 2 + 1, b.w - 8); ctx.textBaseline = "alphabetic";
      }
      function drawHome(ctx) {
        var col = api.col;
        ctx.fillStyle = "rgba(0,0,0,0.42)"; ctx.fillRect(-400, 0, W + 800, H);
        ctx.textAlign = "center"; ctx.fillStyle = "#ffffff";
        ctx.font = "700 30px 'Bricolage Grotesque', 'Avenir Next', sans-serif"; ctx.fillText("Past self", W / 2, 46);
        ctx.font = "400 12.5" + FONT; ctx.fillText("Run to the flag. Dodge your own past.", W / 2, 66);
        ctx.beginPath(); ctx.arc(PLAY.x, PLAY.y, PLAY.r, 0, Math.PI * 2); ctx.fillStyle = col.go; ctx.fill(); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(PLAY.x - 11, PLAY.y - 17); ctx.lineTo(PLAY.x + 18, PLAY.y); ctx.lineTo(PLAY.x - 11, PLAY.y + 17); ctx.closePath(); ctx.fillStyle = "#ffffff"; ctx.fill();
        ctx.font = "700 12.5" + FONT; ctx.fillText(g.won ? "Level " + (n + 1) + " again" : (g.started ? "Carry on: level " : "Level ") + (n + 1), W / 2, PLAY.y + PLAY.r + 15);
        button(ctx, B_LEVELS, "Levels", "line", true); button(ctx, B_HOW, "How to play", "line", true);
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "left"; ctx.font = "700 12.5" + FONT; ctx.fillText("Background", B_DAY.x, B_DAY.y - 8);
        button(ctx, B_DAY, "", bg === "day" ? "go" : "line"); button(ctx, B_NIGHT, "", bg === "night" ? "go" : "line");
        // a little sun and a little moon
        ctx.fillStyle = "#f2b01e"; ctx.beginPath(); ctx.arc(B_DAY.x + 24, B_DAY.y + 22, 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#f2b01e"; ctx.lineWidth = 2; for (var r = 0; r < 8; r++) { var a = r * Math.PI / 4; ctx.beginPath(); ctx.moveTo(B_DAY.x + 24 + Math.cos(a) * 11, B_DAY.y + 22 + Math.sin(a) * 11); ctx.lineTo(B_DAY.x + 24 + Math.cos(a) * 15, B_DAY.y + 22 + Math.sin(a) * 15); ctx.stroke(); }
        ctx.fillStyle = "#6f7fc0"; ctx.beginPath(); ctx.arc(B_NIGHT.x + 24, B_NIGHT.y + 22, 11, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = col.card; ctx.beginPath(); ctx.arc(B_NIGHT.x + 29, B_NIGHT.y + 18, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = col.ink; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.font = (bg === "day" ? "700 12.5" : "400 12.5") + FONT; ctx.fillText("Home, day", B_DAY.x + 46, B_DAY.y + 23);
        ctx.font = (bg === "night" ? "700 12.5" : "400 12.5") + FONT; ctx.fillText("Home, night", B_NIGHT.x + 46, B_NIGHT.y + 23); ctx.textBaseline = "alphabetic";
      }
      function homeTap(pos) {
        if (dist(pos.x, pos.y, PLAY.x, PLAY.y) <= PLAY.r + 4) play();
        else if (inside(pos, B_LEVELS)) openLevels();
        else if (inside(pos, B_HOW)) { g.how = true; sfx("tap"); }
        else if (inside(pos, B_DAY)) setBg("day");
        else if (inside(pos, B_NIGHT)) setBg("night");
      }
      var HOW = ["Hold anywhere to run. Slide left or right to turn,", "down to stop. Keys: the arrow keys.", "Follow the red arrow to the flag. It moves each time.", "Pale copies of you repeat your path a few seconds", "behind you. Touch one and you lose a flag.", "Stairs: keep right of the yellow line. A copy on", "the other side of it cannot catch you, and nor can", "a copy on the other floor."];
      function drawHow(ctx) {
        var col = api.col;
        ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(-400, 0, W + 800, H);
        ctx.fillStyle = col.card; ctx.fillRect(12, 40, 296, 270); ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.strokeRect(12, 40, 296, 270);
        ctx.textAlign = "left"; ctx.fillStyle = col.ink; ctx.font = "700 15" + FONT; ctx.fillText("How to play", 26, 66);
        ctx.font = "400 12" + FONT; HOW.forEach(function (line, k) { ctx.fillText(line, 26, 92 + k * 21 + (k > 1 ? 6 : 0) + (k > 2 ? 6 : 0) + (k > 4 ? 6 : 0), 270); });
        button(ctx, HOW_DONE, "Done", "go", true);
      }
      function drawLevels(ctx) {
        var col = api.col;
        ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(-400, 0, W + 800, H);
        button(ctx, L_BACK, "\u25C0 Back", "line"); if (g.page > 0) button(ctx, L_PREV, "\u2190 Levels " + ((g.page - 1) * 12 + 1) + "\u2013" + (g.page * 12), "line"); if (g.page < pages() - 1) button(ctx, L_NEXT, "Levels " + ((g.page + 1) * 12 + 1) + "\u2013" + ((g.page + 2) * 12) + " \u2192", "line");
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.font = "700 15" + FONT; ctx.fillText(pages() > 1 ? "Levels " + (g.page * 12 + 1) + "\u2013" + (g.page * 12 + 12) : "Choose a level", 186, 27);
        for (var k = 0; k < 12; k++) {
          var l = g.page * 12 + k, c = levelBox(k), open = l <= api.top, best = api.best(l), done = typeof best === "number";
          ctx.fillStyle = !open ? "rgba(120,125,130,0.78)" : (done ? col.card : col.go); ctx.fillRect(c.x, c.y, c.w, c.h);
          ctx.strokeStyle = !open ? "rgba(255,255,255,0.35)" : (done ? col.go : "#ffffff"); ctx.lineWidth = l === n ? 4 : 2; ctx.strokeRect(c.x, c.y, c.w, c.h);
          ctx.textAlign = "center"; ctx.fillStyle = !open ? "rgba(255,255,255,0.7)" : (done ? col.ink : "#ffffff");
          ctx.font = "700 20" + FONT; ctx.fillText(String(l + 1), c.x + c.w / 2, c.y + 30);
          ctx.font = (done ? "700 12.5" : "400 11") + FONT; if (done) ctx.fillStyle = col.go;
          ctx.fillText(done ? timeText(best) : (open ? "play" : "locked"), c.x + c.w / 2, c.y + 51);
        }
        if (g.noteT > 0) api.plate(ctx, g.note, W / 2, 292, g.noteKey);
      }
      function levelsTap(pos) {
        if (inside(pos, L_BACK)) { goHome(); return; }
        if (g.page > 0 && inside(pos, L_PREV)) { g.page--; sfx("tap"); return; }
        if (g.page < pages() - 1 && inside(pos, L_NEXT)) { g.page++; sfx("tap"); return; }
        for (var k = 0; k < 12; k++) if (inside(pos, levelBox(k))) { playLevel(g.page * 12 + k); return; }
      }
      function drawWon(ctx) {
        var col = api.col;
        ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.fillRect(-400, 0, W + 800, H);
        ctx.fillStyle = col.card; ctx.fillRect(CARD.x, CARD.y, CARD.w, CARD.h); ctx.strokeStyle = col.go; ctx.lineWidth = 3; ctx.strokeRect(CARD.x, CARD.y, CARD.w, CARD.h);
        ctx.textAlign = "center"; ctx.fillStyle = col.go; ctx.font = "700 22px 'Bricolage Grotesque', 'Avenir Next', sans-serif"; ctx.fillText("You outran yourself", W / 2, CARD.y + 38);
        ctx.fillStyle = col.ink; ctx.font = "400 13" + FONT; ctx.fillText("Level " + (n + 1) + " \u00B7 " + CFG.goal + " flags in " + timeText(g.t) + " \u00B7 caught " + g.caught + (g.caught === 1 ? " time" : " times"), W / 2, CARD.y + 64, CARD.w - 16);
        var best = api.best(n); if (typeof best === "number") { ctx.fillStyle = col.muted; ctx.fillText("Best time " + timeText(best), W / 2, CARD.y + 84); }
        button(ctx, C_HOME, "Home", "line", true); button(ctx, C_AGAIN, "Again", "line", true); button(ctx, C_NEXT, "Next \u25B6", "go", true);
      }
      function wonTap(pos) {
        if (g.wonT < 0.7) return;
        if (inside(pos, C_HOME)) goHome(); else if (inside(pos, C_AGAIN)) { sfx("confirm"); api.restart(); } else if (inside(pos, C_NEXT)) { sfx("confirm"); api.goto(n + 1); }
      }

      // ---- The 3D picture (see past-3d.js)
      var view = null, lastDraw = 0;
      function draw3d(ctx) {
        var O3 = window.Only3D, drop = function () { view = null; if (PH && PH.reset) PH.reset(); };      // 3D only (see only-3d.js)
        if (!PH || !O3.canTry("past")) return false;
        if (!view) view = PH.get();
        if (!view) { O3.fail("past", drop); return false; }
        var now = performance.now(), dt = lastDraw ? Math.min(0.05, (now - lastDraw) / 1000) : 0.016; lastDraw = now;
        var blink = g.safe > 0 && !api.reduceMotion && Math.floor(g.t / 0.12) % 2 === 0;
        var s = { W: W, H: H, side: api.side ? api.side() : 0, dark: bg === "night", reduce: api.reduceMotion, dt: dt, t: g.clock, room: roomFor };
        if (g.home || g.how || g.pick) {
          s.mode = "home"; s.me = { x: 330, y: 250, h: 0, hl: 0, a: 0.75, ph: 0, run: 0 };
          s.ghosts = [{ x: 215, y: 175, h: 0, a: 0.6, ph: 1.2, run: 0.8, solid: true }]; s.flag = { x: 455, y: 320, h: 0 }; s.aim = null; s.trail = [];
        } else {
          s.mode = "play"; s.me = { x: g.x, y: g.y, h: g.hv, hl: g.h, a: g.a, ph: g.ph, run: g.run, blink: blink };
          s.ghosts = copies(); s.flag = g.won ? null : g.flag; s.aim = g.won ? null : g.aim;
          var from = g.t - copyCount() * CFG.delay; s.trail = g.hist.filter(function (p) { return p.t >= from; });
        }
        try { view.draw(ctx, s); } catch (e) { O3.fail("past", drop); return false; }      // thrown away, and built again shortly
        O3.good("past");
        return true;
      }

      // ---- Without 3D: a plan of the floor you are on, seen from above.
      function drawFlat(ctx) {
        var col = api.col, k = 0.25, ox = 10, oy = 52, f = floorOf(g.hv), home = g.home || g.how || g.pick;
        function X(x) { return ox + x * k; } function Y(y) { return oy + y * k; }
        ctx.fillStyle = col.card; ctx.fillRect(X(0), Y(0), 1200 * k, 900 * k);
        ctx.fillStyle = col.line; PH.FURN.forEach(function (it) { if (it.f === f) ctx.fillRect(X(it.r[0]), Y(it.r[1]), (it.r[2] - it.r[0]) * k, (it.r[3] - it.r[1]) * k); });
        // the stairs, with their yellow line
        ctx.strokeStyle = col.line; ctx.lineWidth = 1; for (var sN = 0; sN <= ST.steps; sN++) { ctx.beginPath(); ctx.moveTo(X(ST.x0 + sN * ST.run), Y(ST.y0)); ctx.lineTo(X(ST.x0 + sN * ST.run), Y(ST.y1)); ctx.stroke(); }
        ctx.strokeStyle = "#e8b800"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(X(ST.x0 - 60), Y(ST.mid)); ctx.lineTo(X(ST.x1 + 60), Y(ST.mid)); ctx.stroke();
        ctx.strokeStyle = col.ink; ctx.lineWidth = 3; ctx.lineCap = "butt";
        PH.WALLS.forEach(function (w) {
          if (w.f !== f) return;
          var flat = w.a[1] === w.b[1], cuts = [flat ? w.a[0] : w.a[1]]; (w.gaps || []).forEach(function (gp) { cuts.push(gp[0], gp[1]); }); cuts.push(flat ? w.b[0] : w.b[1]);
          for (var i = 0; i < cuts.length; i += 2) { ctx.beginPath(); if (flat) { ctx.moveTo(X(cuts[i]), Y(w.a[1])); ctx.lineTo(X(cuts[i + 1]), Y(w.a[1])); } else { ctx.moveTo(X(w.a[0]), Y(cuts[i])); ctx.lineTo(X(w.a[0]), Y(cuts[i + 1])); } ctx.stroke(); }
        });
        ctx.lineWidth = 1.5; if (f === 1) PH.RAILS.forEach(function (q) { ctx.beginPath(); ctx.moveTo(X(q[0]), Y(q[1])); ctx.lineTo(X(q[2]), Y(q[3])); ctx.stroke(); });
        ctx.fillStyle = col.muted; ctx.textAlign = "center"; ctx.font = "400 12" + FONT;
        ctx.fillText((f ? "Upper floor" : "Main floor") + (g.flag && !home && !g.won && g.flag.f !== f ? (g.flag.f ? ": the flag is upstairs" : ": the flag is downstairs") : ""), W / 2, Y(900) + 18);
        if (home) return;
        // the faint line, the flag, the copies, you, and the red arrow
        var from = g.t - copyCount() * CFG.delay, begun = false; ctx.beginPath();
        g.hist.forEach(function (p) { if (p.t < from || floorOf(p.h) !== f) { begun = false; return; } if (begun) ctx.lineTo(X(p.x), Y(p.y)); else { ctx.moveTo(X(p.x), Y(p.y)); begun = true; } });
        ctx.strokeStyle = col.line; ctx.lineWidth = 2.5; ctx.lineJoin = "round"; ctx.stroke();
        if (!g.won && g.flag.f === f) { var fx = X(g.flag.x), fy = Y(g.flag.y); ctx.strokeStyle = col.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(fx, fy + 6); ctx.lineTo(fx, fy - 12); ctx.stroke(); ctx.fillStyle = "#e1261c"; ctx.beginPath(); ctx.moveTo(fx, fy - 12); ctx.lineTo(fx + 11, fy - 8); ctx.lineTo(fx, fy - 4); ctx.closePath(); ctx.fill(); }
        copies().forEach(function (c) {
          if (Math.abs(c.h - g.hv) > 150) return;
          ctx.globalAlpha = c.solid ? 0.8 : 0.3; ctx.fillStyle = col.muted; ctx.beginPath(); ctx.arc(X(c.x), Y(c.y), GR * k, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = c.solid ? 1 : 0.4; ctx.strokeStyle = col.ink; ctx.lineWidth = 1.5; ctx.stroke();
        });
        var blink = g.safe > 0 && (api.reduceMotion || Math.floor(g.t / 0.15) % 2 === 0);
        ctx.globalAlpha = blink ? 0.4 : 1; ctx.fillStyle = col.brick; ctx.beginPath(); ctx.arc(X(g.x), Y(g.y), R * k, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = col.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(g.x), Y(g.y)); ctx.lineTo(X(g.x) + Math.cos(g.a) * 12, Y(g.y) + Math.sin(g.a) * 12); ctx.stroke(); ctx.globalAlpha = 1;
        if (g.aim && !g.won && dist(g.x, g.y, g.aim.x, g.aim.y) > 90) {
          var ang = Math.atan2(g.aim.y - g.y, g.aim.x - g.x), ax = X(g.x) + Math.cos(ang) * 16, ay = Y(g.y) + Math.sin(ang) * 16;
          ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang); ctx.fillStyle = "#ff1f1f"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(10, -3); ctx.lineTo(10, -8); ctx.lineTo(20, 0); ctx.lineTo(10, 8); ctx.lineTo(10, 3); ctx.lineTo(0, 3); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
        }
      }

      // ---- What is written over the picture while you play
      function hud(ctx) {
        var col = api.col;
        // the back arrow
        ctx.globalAlpha = 0.92; ctx.fillStyle = col.card; ctx.fillRect(BACK.x, BACK.y, BACK.w, BACK.h); ctx.globalAlpha = 1; ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.strokeRect(BACK.x, BACK.y, BACK.w, BACK.h);
        ctx.fillStyle = col.ink; ctx.beginPath(); ctx.moveTo(BACK.x + 9, BACK.y + 14); ctx.lineTo(BACK.x + 21, BACK.y + 6); ctx.lineTo(BACK.x + 21, BACK.y + 22); ctx.closePath(); ctx.fill();
        // flags and how far the next one is, with a small flag drawn in front
        var text = g.sparks + " of " + CFG.goal + (g.won ? "" : " \u00B7 " + Math.max(1, Math.round(g.far / 100)) + " m"), copiesText = copyCount() + (copyCount() === 1 ? " copy" : " copies");
        ctx.font = "700 14" + FONT; var tw = ctx.measureText(text).width + 40, bx0 = 44;
        ctx.globalAlpha = 0.92; ctx.fillStyle = col.card; ctx.fillRect(bx0, 6, tw, 28); ctx.globalAlpha = 1;
        ctx.strokeStyle = col.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(bx0 + 12, 28); ctx.lineTo(bx0 + 12, 11); ctx.stroke(); ctx.fillStyle = "#e1261c"; ctx.beginPath(); ctx.moveTo(bx0 + 12, 11); ctx.lineTo(bx0 + 24, 15); ctx.lineTo(bx0 + 12, 19); ctx.closePath(); ctx.fill();
        ctx.fillStyle = col.ink; ctx.textAlign = "left"; ctx.fillText(text, bx0 + 30, 25);
        ctx.font = "400 12" + FONT; var cw = ctx.measureText(copiesText).width + 16;
        ctx.globalAlpha = 0.92; ctx.fillStyle = col.card; ctx.fillRect(W - 6 - cw, 6, cw, 28); ctx.globalAlpha = 1; ctx.fillStyle = col.ink; ctx.textAlign = "center"; ctx.fillText(copiesText, W - 6 - cw / 2, 24);
        if (g.joy) {                                      // where your finger went down, and where it is now
          ctx.globalAlpha = 0.5; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g.joy.x0, g.joy.y0, 30, 0, Math.PI * 2); ctx.stroke();
          var jx = api.clamp(g.joy.x - g.joy.x0, -30, 30), jy = api.clamp(g.joy.y - g.joy.y0, -30, 30);
          ctx.globalAlpha = 0.75; ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(g.joy.x0 + jx, g.joy.y0 + jy, 11, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
        }
        if (g.won) return;
        if (g.noteT > 0) api.plate(ctx, g.note, W / 2, 56, g.noteKey);
        else if (!g.started) { api.plate(ctx, "Hold to run, slide to turn", W / 2, 56, "ink"); api.plate(ctx, "Follow the red arrow to the flag", W / 2, 90, "ink"); }
      }

      // ---- Steering: a finger (or the mouse) held down runs; sliding it sideways turns
      function steer() {
        var turn = (g.right ? 1 : 0) - (g.left ? 1 : 0), fwd = g.up ? 1 : (g.down ? -0.5 : 0);
        if (g.joy) {
          var dx = g.joy.x - g.joy.x0, dy = g.joy.y - g.joy.y0;
          turn = api.clamp(dx / 38, -1, 1); if (Math.abs(dx) < 5) turn = 0;
          fwd = dy > 36 ? -0.5 : (dy > 18 ? 0 : 1);
        }
        return { turn: turn, fwd: fwd };
      }

      return {
        state: g,
        config: CFG,
        layout: { PLAY: PLAY, B_LEVELS: B_LEVELS, B_HOW: B_HOW, B_DAY: B_DAY, B_NIGHT: B_NIGHT, BACK: BACK, C_HOME: C_HOME, C_AGAIN: C_AGAIN, C_NEXT: C_NEXT, L_BACK: L_BACK, HOW_DONE: HOW_DONE, levelBox: levelBox },
        view: function () { return { three: !!view, bg: bg, error: PH && PH.error }; },
        walk: walk, copies: copies, sees: sees, route: function () { return { aim: g.aim, far: g.far, cost: cost }; }, onStairs: onStairs,
        destroy: function () { clearTimeout(window.WALL_AIR_T); window.WALL_AIR_T = setTimeout(function () { if (window.Sfx && window.Sfx.ambient) window.Sfx.ambient(null); }, 400); },

        step: function (dt) {
          g.clock += dt;
          clearTimeout(window.WALL_AIR_T);
          if (window.Sfx && window.Sfx.ambient) window.Sfx.ambient(bg === "night" ? "wind-in" : "birds-in");
          if (g.noteT > 0) g.noteT -= dt;
          if (g.won) { g.wonT += dt; g.run += (0 - g.run) * Math.min(1, dt * 8); return; }
          if (g.home || g.pick || g.how) return;
          var st = steer();
          if (!g.started) { if (st.turn || st.fwd) begin(); else { g.aimT -= dt; if (g.aimT <= 0) { g.aimT = 0.3; findAim(); } return; } }
          g.t += dt;
          g.a += st.turn * TURN * dt;
          var v = st.fwd * SPEED, moved = 0;
          if (v) {
            var nx = g.x + Math.cos(g.a) * v * dt, ny = g.y + Math.sin(g.a) * v * dt, hh = walk(nx, ny, g.h);
            if (hh === null) { hh = walk(nx, g.y, g.h); if (hh !== null) ny = g.y; else { hh = walk(g.x, ny, g.h); if (hh !== null) nx = g.x; } }      // slide along a wall
            if (hh !== null) { moved = dist(nx, ny, g.x, g.y); g.x = nx; g.y = ny; g.h = hh; }
          }
          var stairs = onStairs(g.x, g.y, g.h), target = stairs ? Math.max(PH.stepTop(g.x), 0) : g.h;
          g.hv += (target - g.hv) * Math.min(1, dt * 16);
          var pace = moved / Math.max(0.001, dt) / SPEED, was = g.ph;
          g.run += (Math.min(1, pace) - g.run) * Math.min(1, dt * 10);
          g.ph += moved / 52;                              // one stride every 1.6 m or so
          if (moved && Math.floor(g.ph / Math.PI) !== Math.floor(was / Math.PI)) sfx("step");
          g.hist.push({ t: g.t, x: g.x, y: g.y, h: g.hv, a: g.a, ph: g.ph, run: g.run, st: stairs ? (g.y < ST.mid ? -1 : 1) : 0 });
          var keep = g.t - (CFG.max * CFG.delay + 0.5);
          while (g.hist.length > 2 && g.hist[1].t < keep) g.hist.shift();

          if (dist(g.x, g.y, g.flag.x, g.flag.y) < 58 && Math.abs(g.h - g.flag.h) < 60) {
            g.sparks++; g.top = Math.max(g.top, g.sparks); sfx("ping");
            if (g.sparks >= CFG.goal) { g.won = true; g.wonT = 0; g.joy = null; sfx("win"); api.win(); return; }
            newFlag(false); say("Flag " + g.sparks + " of " + CFG.goal + ". Next: the " + g.flag.at, "go", 2.2);
          }
          if (!g.stairTip && dist(g.x, g.y, 340, 800) < 170 && g.h < 40) { g.stairTip = true; say("Stairs: keep right of the yellow line", "ink", 3); }
          if (g.safe > 0) g.safe -= dt;
          else {
            var list = copies(), mySide = stairs ? (g.y < ST.mid ? -1 : 1) : 0;
            for (var i = 0; i < list.length; i++) {
              var c = list[i];
              if (!c.solid || Math.abs(c.h - g.hv) > 110 || dist(g.x, g.y, c.x, c.y) >= R + GR) continue;
              if (mySide && c.st && c.st !== mySide) continue;      // on the stairs, the other side of the yellow line is safe
              g.caught++; g.safe = SAFE; sfx("buzz");
              if (g.sparks > 0) { g.sparks--; say("Caught by your past. Lost a flag", "signal", 1.8); } else say("Caught by your past", "signal", 1.8);
              break;
            }
          }
          g.aimT -= dt; if (g.aimT <= 0) { g.aimT = 0.12; findAim(); }
        },

        draw: function (ctx) {
          if (!draw3d(ctx)) window.Only3D.notice(ctx, -400, 0, W + 800, H, "past", api.col.paper, api.col.ink);      // no picture this moment: never the old flat plan
          if (g.how) drawHow(ctx);
          else if (g.home) drawHome(ctx);
          else if (g.pick) drawLevels(ctx);
          else { hud(ctx); if (g.won) drawWon(ctx); }
        },

        down: function (pos) {
          if (g.how) { g.how = false; sfx("tap"); return; }
          if (g.home) { homeTap(pos); return; }
          if (g.pick) { levelsTap(pos); return; }
          if (inside(pos, BACK)) { goHome(); return; }
          if (g.won) { wonTap(pos); return; }
          begin();
          g.joy = { x0: pos.x, y0: pos.y, x: pos.x, y: pos.y };
        },
        move: function (pos) { if (g.joy) { g.joy.x = pos.x; g.joy.y = pos.y; } },
        up: function () { g.joy = null; },
        cancel: function () { g.joy = null; g.left = g.right = g.up = g.down = false; },
        key: function (key, isDown, e) {
          var first = isDown && !(e && e.repeat);
          if (g.how) { if (first && (key === "Escape" || key === "Enter" || key === " ")) g.how = false; return key === "Escape" || key === "Enter" || key === " "; }
          if (g.home) { if (first && (key === "Enter" || key === " ")) play(); return key === "Enter" || key === " "; }
          if (g.pick) { if (first && key === "Escape") goHome(); else if (first && (key === "Enter" || key === " ")) playLevel(Math.min(n, api.top)); return key === "Escape" || key === "Enter" || key === " "; }
          if (key === "Escape") { if (first) goHome(); return true; }
          if (g.won) { if (first && (key === "Enter" || key === " ") && g.wonT >= 0.7) { sfx("confirm"); api.goto(n + 1); } return key === "Enter" || key === " "; }
          var map = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down", A: "left", D: "right", W: "up", S: "down" };
          if (!map[key]) return false;
          g[map[key]] = isDown;
          if (isDown) begin();
          return true;
        },
        status: function () {
          if (g.home) return ["Past self", "Tap the play button"];
          if (g.pick) return ["Choose a level", "Levels 1 to " + (api.top + 1) + " are open"];
          var count = copyCount();
          return ["Flags " + g.sparks + " of " + CFG.goal, count + (count === 1 ? " copy" : " copies") + ", caught " + g.caught];
        }
      };
    }
  });
})();
