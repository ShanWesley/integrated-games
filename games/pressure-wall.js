// Game 1: Pressure wall.
// Press and hold to raise the pressure, let go to lower it. Keep the bar inside the moving
// zone to wear the wall down. The wall fights back: it rebuilds while you are outside the
// zone, and rebuilds a chunk if you push the pressure to the top.
// Every level has a time limit. Breaking 80% or more of the bricks by then passes and earns coins, and coins buy
// power-ups (break bricks at once, freeze the clock) and backdrops in the Shop.
var WALL_NEXT = null;                                    // set by the level page: how the next round is played ({ mode })
(window.WALL_GAMES = window.WALL_GAMES || []).push({
  id: "pressure-wall",
  name: "Pressure wall",
  tagline: "Hold to push. Break the wall before the time runs out and earn coins for the Shop.",
  how: "Press and hold on the picture to raise the bar on the right, and let go to lower it. After the play button you choose easy, medium or hard; each keeps its own levels, and coins are shared. Medium and hard have 60% less time on levels 1 to 5, easing to 50% less from level 9 on. In hard, each level tile shows the level's score on top and its gate check's score below, and the Official run replays both. Hard also has a gate check before each next level opens: the same wall with a green zone that jumps instead of gliding (Break and Freeze work there too). Its clock turns red for the last 3 seconds. When a round ends, three round buttons appear: the house goes home, the circling arrow plays the level again and the arrow goes to the next level. You are standing in your own home (or on your balcony or in your bedroom, from the Shop), picturing a wall of tiles floating in front of you, seen through your own eyes. Your hand goes to where you tap and pushes there. Walk left and right with A and D or the left and right arrows; reaching across with your hand makes you step that way too. The Hand button on the home page chooses your left or right hand. Keep the bar inside the green zone to break the wall. The two yellow ends of the zone break bricks at half the rate. Outside the zone the wall slowly rebuilds, and hitting the red top rebuilds 10% of it. You pass the level if at least 80% of the bricks are broken when the time at the top left runs out, and the level ends at once if you break them all. You can hold 40 coins at most; coins earned over that are lost. Coins: 4 for 80% to 99%, and 8 for the whole wall. The levels never end. Tapping a locked level opens it for 25 coins, in any order. If the clock runs out and you have not passed, you can pay 15 coins on the spot to skip the level (or, in hard, its gate check) and open the next one. After the play button you choose a level, shown 12 at a time with buttons at the top for the previous and next 12 once level 13 is open; each shows the accuracy you passed it with. Playing a passed level again is either an Official run (it counts: up to 100%, the new score always replaces the old one, a lower score or a time-out under 80% costs 5 coins, and it is closed once the level has 100%) or a Warm-up (for fun: no coins, unlimited). You elect a level for it, once every 48 hours. Until its tutorial is finished, Training opens to that level only, and the tutorial must be finished within 24 hours; the run opens the moment it is done, with a button to start it on the feedback card. If the tutorial is not finished in time, the run is lost and still counts as your one in 48 hours. Training is the first choice on the mode page: it has no clock and four steps that teach accuracy and speed, on any level you like. The home page shows your coins and has the Shop, where coins buy power-ups and backdrops; tap play to start. The i button at the top shows these rules at any time. Break smashes three bricks at once (or press B) and Freeze stops the clock for 5 seconds (or press F). Holding Space pushes too.",
  width: 320,
  playAfterWin: true, ownButtons: true,                                  // the home, again and next buttons still work after a win
  height: 296,
  wide: true,                                          // in an expanded window the picture may be made wider than the game: see fitCanvas on the page
  ownLevels: true,                                     // levels are chosen on the game's own level page
  icon: {
    bg: "#2d4f73",
    svg: '<rect x="7" y="13" width="9" height="7" fill="#fff"/><rect x="18" y="13" width="9" height="7" fill="#fff"/><rect x="7" y="22" width="9" height="7" fill="#fff"/><rect x="18" y="22" width="9" height="7" fill="#fff" opacity=".4"/><rect x="7" y="31" width="9" height="7" fill="#fff"/><rect x="34" y="8" width="7" height="32" rx="2" fill="#fff" opacity=".35"/><rect x="34" y="17" width="7" height="11" fill="#fff"/><rect x="31.5" y="21" width="12" height="3" fill="#0d1a26"/>'
  },

  create: function (api) {
    var BS = 30;                                         // size of one brick
    // The wall grows each level until it is 8 by 7 bricks. After that the green zone
    // gets narrower and moves faster instead (EXTRA counts the levels past that point).
    var EXTRA = Math.min(8, Math.max(0, api.level - 4));
    var H = 296, TOP = 36;                               // TOP: the bar of buttons above the wall
    var WX = 10, WY = 20 + TOP, WW = 240, WH = 220;      // wall area
    var GX = 274, GY = 20 + TOP, GWID = 30, GHT = 220;   // pressure gauge
    // ---- Coins, power-ups and backdrops, remembered between visits.
    var SHOP_KEY = "relaxing-wall-shop-v1";
    var shop = { coins: 0, breaks: 1, freezes: 1, owned: ["plain", "home"], bg: "home", acc: {}, was: {}, open: {}, redoAt: 0, train: {}, apply: null, hand: "right", diff: "easy", m: { acc: {}, was: {}, open: {} }, h: { acc: {}, was: {}, open: {}, gate: {} } };     // open: locked levels bought with coins   // acc: the accuracy each level was passed with     // you start with one of each power-up to try
    (function () {
      try {
        var saved = JSON.parse((window.Store ? window.Store.get(SHOP_KEY) : localStorage.getItem(SHOP_KEY)) || "null");
        if (saved && typeof saved === "object") {
          if (saved.coins >= 0) shop.coins = Math.min(40, Math.floor(saved.coins));     // the wallet holds 40 coins at most
          if (saved.breaks >= 0) shop.breaks = Math.floor(saved.breaks);
          if (saved.freezes >= 0) shop.freezes = Math.floor(saved.freezes);
          if (saved.owned && saved.owned.length) shop.owned = saved.owned.filter(function (x) { return typeof x === "string"; });
          if (shop.owned.indexOf("plain") < 0) shop.owned.push("plain");
          if (shop.owned.indexOf("home") < 0) shop.owned.push("home");      // your own home is free: it is where you stand
          if (shop.owned.indexOf(saved.bg) >= 0) shop.bg = saved.bg;
          if (!saved.pov) { shop.bg = shop.bg === "plain" ? "home" : shop.bg; }
          shop.pov = true;
          if (saved.acc && typeof saved.acc === "object") for (var lv in saved.acc) if (saved.acc[lv] >= 0) shop.acc[lv] = Math.min(100, Math.floor(saved.acc[lv]));
          if (saved.redoAt > 0) shop.redoAt = saved.redoAt;
          if (saved.hand === "left") shop.hand = "left";
          if (saved.train && typeof saved.train === "object") for (var lt in saved.train) if (saved.train[lt] > 0) shop.train[lt] = saved.train[lt];     // when each level's training was last finished
          if (saved.apply && saved.apply.level >= 0 && /^(easy|medium|hard)$/.test(saved.apply.diff)) shop.apply = { diff: saved.apply.diff, level: Math.floor(saved.apply.level), at: saved.apply.at > 0 ? saved.apply.at : (saved.redoAt || Date.now()) };
          if (saved.missed && saved.missed.level >= 0) shop.missed = { diff: String(saved.missed.diff), level: Math.floor(saved.missed.level) };
          if (saved.open && typeof saved.open === "object") for (var lo in saved.open) if (saved.open[lo]) shop.open[lo] = true;
          if (saved.diff === "medium" || saved.diff === "hard") shop.diff = saved.diff;
          ["m", "h"].forEach(function (key) {                 // medium and hard keep their own levels
            var from = saved[key]; if (!from || typeof from !== "object") return;
            ["acc", "was"].forEach(function (part) { if (from[part] && typeof from[part] === "object") for (var lx in from[part]) if (from[part][lx] >= 0) shop[key][part][lx] = Math.min(100, Math.floor(from[part][lx])); });
            if (from.open && typeof from.open === "object") for (var ly in from.open) if (from.open[ly]) shop[key].open[ly] = true;
            if (key === "h" && from.gate && typeof from.gate === "object") for (var lg in from.gate) if (from.gate[lg]) shop.h.gate[lg] = from.gate[lg] === true ? true : Math.max(1, Math.min(100, Math.floor(from.gate[lg])));     // the gate check's score (true: passed before scores were kept)
            if (key === "h" && from.regate >= 0) shop.h.regate = Math.floor(from.regate);
          });
          if (saved.was && typeof saved.was === "object") for (var lw in saved.was) if (saved.was[lw] >= 0) shop.was[lw] = Math.min(100, Math.floor(saved.was[lw]));     // the score before the last counted redo
        }
      } catch (e) {}
    })();
    // ---- Easy, medium and hard. Each keeps its own levels and scores; coins and the Shop are shared.
    //   Easy:   the full clock and the full green zone. 80% of the bricks passes.
    //   Medium: 60% less time (but never less than a near-perfect run needs). 80% passes.
    //   Hard:   the same clock as medium. 80% passes. A gate check comes before each next level.
    var MODES = [["train", "Training", "No clock. Four steps. Any level you like."], ["easy", "Easy", "Full time. 80% passes."], ["medium", "Medium", "50 to 60% less time. 80% passes."], ["hard", "Hard", "50 to 60% less time. 80% passes. A gate check before each next level."]];
    var EXTRA_COST = 3;
    function rec() { return shop.diff === "medium" ? shop.m : (shop.diff === "hard" ? shop.h : shop); }
    function passMark() { return PASS; }
    // Hard only: passing a level is not enough. A gate check comes before the next level opens: the
    // same wall again with no power-ups and no extra time to buy, and the green zone jumps from
    // place to place instead of gliding. It can be tried as often as needed and pays no coins.
    function hard() { return shop.diff === "hard"; }
    function gateDue(l) { return hard() && l >= 0 && passed(l) && !shop.h.gate[l]; }
    // Hard: a counted redo covers both parts. After the level is redone, its gate check waits to be redone too.
    function regateDue(l) { return hard() && shop.h.regate === l; }
    function sumDone() { if (hard()) shop.h.regate = api.level; }
    function gateKeep() { shop.h.gate[api.level] = Math.max(1, broken()); if (shop.h.regate === api.level) shop.h.regate = -1; keep(); }
    function keep() { try { var text = JSON.stringify(shop); if (window.Store) window.Store.set(SHOP_KEY, text); else localStorage.setItem(SHOP_KEY, text); } catch (e) {} }
    // Coins for how much of the wall is down when the level ends. Under 80% does not pass.
    var PASS = 80, PRIZES = [[100, 8], [80, 4]];
    function broken() { return Math.floor((g.blocks - Math.ceil(g.strength / 100 * g.blocks - 1e-9)) / g.blocks * 100 + 1e-9); }   // percent of the bricks broken
    function prize(pct) { for (var k = 0; k < PRIZES.length; k++) if (pct >= PRIZES[k][0]) return PRIZES[k][1]; return 0; }
    var WALLET = 40;                                      // the most coins you can hold, so you have to spend as you go
    var FINE = 5;
    function fine() { g.fined = Math.min(FINE, shop.coins); shop.coins -= g.fined; }     // coins never go below zero
    function finish() {
      g.cleared = true; g.holding = false; g.score = broken();
      if (g.mode === "gate") { g.earned = 0; gateKeep(); sfx("win"); return; }     // the gate check: it opens the next level
      if (g.mode === "form") { g.earned = 0; return; }       // for fun: nothing is counted
      g.counted = g.score;
      if (g.mode === "sum") { rec().was[api.level] = accOf(api.level); sumDone(); }
      if (g.mode === "sum" && g.counted < accOf(api.level)) { g.earned = 0; fine(); }      // a lower score on a counted redo costs coins
      else { g.earned = Math.min(prize(g.counted), WALLET - shop.coins); g.full = shop.coins + g.earned >= WALLET; shop.coins += g.earned; }      // coins over the wallet's limit are lost
      rec().acc[api.level] = g.counted; keep(); if (shop.diff === "easy") api.win(); else sfx("win");           // the newest counted score always replaces the old one
    }
    var REDO_CAP = 100;                                   // a level already at 100% has nothing left to gain, so its counted redo is closed
    function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
    var REDO_WAIT = 48 * 3600 * 1000;                     // one counted redo every 48 hours
    function redoWait() { return Math.max(0, shop.redoAt + REDO_WAIT - Date.now()); }
    function redoUsed() { return redoWait() > 0; }
    function waitWords() { var h = Math.ceil(redoWait() / 3600000); return h > 1 ? h + " hours" : "1 hour"; }
    // The clock: 30% less than the original allowance on every level.
    // Medium and hard keep this share of the easy clock: 40% on levels 1 to 5, rising a step a level to 50% from level 9 on.
    function tight(l) { return 0.4 + 0.025 * Math.max(0, Math.min(4, l - 4)); }
    var COLS = 6, ROWS = 5;                                // every level has the same wall: 30 bricks. Only the clock and the zone get tighter
    function limitOf(l) { return Math.round((COLS * ROWS / 3.4 * Math.max(2.6, 5 - 0.3 * l) + 12) * 0.7); }
    // A level passed before scores were kept: if its best time beat the clock, the whole wall
    // must have been broken, so it is 100%; otherwise all that is known is the pass mark.
    function accOf(l) {
      if (rec().acc[l] !== undefined) return rec().acc[l];
      var t = api.best && shop.diff === "easy" ? api.best(l) : undefined;
      return typeof t === "number" && t < limitOf(l) - 1 ? 100 : PASS;
    }
    function passed(l) { return rec().acc[l] !== undefined || (shop.diff === "easy" && typeof api.best(l) === "number"); }
    var UNLOCK_COST = 25;                                 // coins to open any locked level, in any order
    function isOpen(l) { if (hard()) return l === 0 || passed(l) || (passed(l - 1) && !!shop.h.gate[l - 1]) || !!rec().open[l]; return l === 0 || passed(l) || passed(l - 1) || !!rec().open[l]; }
    function highest() { var h = shop.diff === "easy" ? api.top : 0, k; for (k in rec().open) h = Math.max(h, Number(k)); for (k in rec().acc) h = Math.max(h, Number(k) + (hard() && !shop.h.gate[k] ? 0 : 1)); return h; }      // hard: until a level's gate check is passed, you are still on that level
    function unlock(l) {
      if (shop.coins < UNLOCK_COST) { say(UNLOCK_COST + " coins needed. You have " + shop.coins); return; }
      shop.coins -= UNLOCK_COST; rec().open[l] = true; keep(); g.buy = -1; sfx("confirm"); say("Level " + (l + 1) + " unlocked");
    }
    // ---- The official run. You apply for it, and applying uses the 48-hour slot whether or not you
    // ever play it. It opens as soon as this level's training is finished.
    var TRAIN_WAIT = 24 * 3600 * 1000;
    function tKey(l) { return shop.diff + ":" + l; }
    function trainedAt(l) { return shop.train[tKey(l)] || 0; }
    function applied(l) { return !!shop.apply && shop.apply.diff === shop.diff && shop.apply.level === l; }
    function runWait(l) { return Math.max(0, trainedAt(l) + TRAIN_WAIT - Date.now()); }
    function hoursOf(ms) { var h = Math.ceil(ms / 3600000); return h > 1 ? h + " hours" : "1 hour"; }
    // Applying elects one level of one mode. Until its tutorial is finished, Training opens to that level only,
    // and the tutorial has to be finished inside 24 hours. The run opens the moment it is. If the tutorial was not
    // finished in time the application is spent: it used the 48-hour allowance and nothing was improved.
    function applyEnds() { return shop.apply ? shop.apply.at + TRAIN_WAIT : 0; }
    function applyTrained() { var at = shop.apply ? shop.train[shop.apply.diff + ":" + shop.apply.level] || 0 : 0; return !!shop.apply && at >= shop.apply.at && at <= applyEnds(); }
    function applyCheck() {                                // a lapsed application is closed and remembered as missed
      if (shop.apply && Date.now() >= applyEnds() && !applyTrained()) { shop.missed = { diff: shop.apply.diff, level: shop.apply.level }; shop.apply = null; keep(); }
    }
    function trainLock() { applyCheck(); return !!shop.apply && Date.now() < applyEnds() && !applyTrained(); }
    function runState(l) {                                 // what the Official run box says and does
      applyCheck();
      if (accOf(l) >= REDO_CAP) return { text: "Not open: you already have 100%.", warn: "", off: true };
      if (applied(l)) {
        var left = applyEnds() - Date.now();
        if (!applyTrained()) return { text: "Elected. Finish its training within " + hoursOf(left) + ".", warn: "Not finished in time: the run is lost.", act: "train" };
        return { text: hard() ? "Ready. Level, then gate check." : "Ready. The new score replaces the old one.", warn: "Lower or under 80%: \u22125 coins.", act: "run" };
      }
      var missed = shop.missed && shop.missed.diff === shop.diff && shop.missed.level === l;
      if (redoUsed()) return { text: (missed ? "Missed: training not finished in 24 hours. " : "Used. ") + "Next in " + waitWords() + ".", warn: "", off: true };
      return { text: "Elect this level. Then train it within 24 hours.", warn: "1 every 48 hours. It counts even if you never play.", act: "apply" };
    }
    function runTap(l) {
      var st = runState(l);
      if (st.off) { say(st.text); return; }
      if (st.act === "apply") { shop.apply = { diff: shop.diff, level: l, at: Date.now() }; shop.missed = null; shop.redoAt = Date.now(); keep(); sfx("confirm"); startLevel(l, "train"); return; }
      if (st.act === "train") { startLevel(l, "train"); return; }
      shop.apply = null; keep(); startLevel(l, "sum");
    }
    var B_RUN = { x: 50, y: 271, w: 220, h: 22 };          // on the feedback card after training an elected level: straight into its official run
    function runReady() { return g.cleared && g.mode === "train" && applied(api.level) && applyTrained() && accOf(api.level) < REDO_CAP; }
    function startLevel(l, mode) {
      WALL_NEXT = { mode: mode }; api.goto(l);
    }
    // ---- The level page: every level is an uneven four-sided tile showing the accuracy you passed it with.
    var M_BACK = { x: 8, y: 6, w: 54, h: 24 }, M_PREV = { x: 66, y: 6, w: 62, h: 24 }, M_NEXT = { x: 250, y: 6, w: 62, h: 24 };
    // The levels never end. The page lists 12 at a time; once level 13 is open, buttons at the top go to the previous and next 12.
    function pages() { return Math.floor(highest() / 12) + 1 + (g && g.trainPick ? 40 : 0); }     // training can pick any level, far past the ones you have opened
    function span(pg) { return (pg * 12 + 1) + "\u2013" + (pg * 12 + 12); }
    function cellAt(k) { return { x: 12 + (k % 4) * 76, y: 44 + Math.floor(k / 4) * 82, w: 68, h: 72 }; }
    function wonky(l, c) {                                 // the tile's four corners, each pushed a little its own way
      function j(n) { var v = Math.sin(l * 12.9898 + n * 78.233) * 43758.5453; return (v - Math.floor(v) - 0.5) * 11; }
      return [[c.x + j(1), c.y + j(2)], [c.x + c.w + j(3), c.y + j(4)], [c.x + c.w + j(5), c.y + c.h + j(6)], [c.x + j(7), c.y + c.h + j(8)]];
    }
    function drawMap(ctx) {
      var col = api.col, font = "px 'Atkinson Hyperlegible', Arial, sans-serif";
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, 320, H);
      tile(ctx, M_BACK, "Back", "line"); if (g.page > 0) tile(ctx, M_PREV, "\u2190 " + span(g.page - 1), "line"); if (g.page < pages() - 1) tile(ctx, M_NEXT, span(g.page + 1) + " \u2192", "line");
      ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.font = "700 15" + font; ctx.fillText((g.trainPick ? "Train" : MODES.filter(function (m) { return m[0] === shop.diff; })[0][1]) + ": " + (pages() > 1 ? span(g.page) : "levels"), pages() > 1 ? 189 : 160, 24);
      for (var k = 0; k < 12; k++) {
        var l = g.page * 12 + k, c = cellAt(k), q = wonky(l, c), open = g.trainPick || isOpen(l), done = !g.trainPick && passed(l);
        ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); for (var n = 1; n < 4; n++) ctx.lineTo(q[n][0], q[n][1]); ctx.closePath();
        ctx.fillStyle = !open ? "rgba(120,125,130,0.75)" : (done ? col.card : col.go); ctx.fill();
        ctx.strokeStyle = !open ? "rgba(255,255,255,0.35)" : (done ? col.go : "#ffffff"); ctx.lineWidth = 2; ctx.stroke();
        ctx.textAlign = "center"; ctx.fillStyle = !open ? "rgba(255,255,255,0.7)" : (done ? col.ink : "#ffffff");
        var two = done && hard(), ty = two ? 46 : 54;       // hard: the level's score above, its gate check's score below
        ctx.font = "700 20" + font; ctx.fillText(String(l + 1), c.x + c.w / 2, c.y + (two ? 26 : 32));
        ctx.font = (done ? "700 13" : "400 11") + font;
        if (done) {
          ctx.fillStyle = col.go;
          if (rec().was[l] !== undefined) { ctx.font = "700 10" + font; ctx.fillText(rec().was[l] + "%\u2192" + accOf(l) + "%", c.x + c.w / 2, c.y + ty, c.w - 14); }     // redone: before and after
          else ctx.fillText(accOf(l) + "%", c.x + c.w / 2, c.y + ty);
          if (two) {
            var gs = shop.h.gate[l], gt = regateDue(l) ? "gate: redo" : (!gs ? "gate: play" : "gate " + (gs === true ? PASS + "%+" : gs + "%"));
            ctx.font = "700 10" + font; ctx.fillStyle = regateDue(l) || !gs ? col.signal : col.ink; ctx.fillText(gt, c.x + c.w / 2, c.y + 61, c.w - 14);
          }
        }
        else ctx.fillText(g.trainPick ? (trainedAt(l) ? "trained" : "train") : (open ? "play" : "unlock: " + UNLOCK_COST), c.x + c.w / 2, c.y + 54);
      }
      if (g.choice >= 0) drawChoice(ctx);
      if (g.buy >= 0) drawBuy(ctx);
    }
    // ---- Opening a locked level with coins.
    var U_CARD = { x: 30, y: 78, w: 260, h: 140 }, U_YES = { x: 46, y: 176, w: 110, h: 28 }, U_NO = { x: 164, y: 176, w: 110, h: 28 };
    function drawBuy(ctx) {
      var col = api.col, font = "px 'Atkinson Hyperlegible', Arial, sans-serif";
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, 320, H);
      ctx.fillStyle = col.card; ctx.fillRect(U_CARD.x, U_CARD.y, U_CARD.w, U_CARD.h); ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.strokeRect(U_CARD.x, U_CARD.y, U_CARD.w, U_CARD.h);
      ctx.textAlign = "center"; ctx.fillStyle = col.ink; ctx.font = "700 15" + font; ctx.fillText("Unlock level " + (g.buy + 1) + "?", 160, 106);
      ctx.font = "400 12" + font; ctx.fillText("It costs " + UNLOCK_COST + " coins. You have " + shop.coins + ".", 160, 128);
      ctx.fillStyle = col.muted; ctx.fillText("Or pass level " + g.buy + " to open it for free.", 160, 148);
      tile(ctx, U_YES, "Unlock: " + UNLOCK_COST, shop.coins >= UNLOCK_COST ? "go" : "line", true); tile(ctx, U_NO, "Cancel", "line");
    }
    // ---- Playing a passed level again: for coins (once a day) or for fun.
    var C_CARD = { x: 20, y: 36, w: 280, h: 226 }, C_SUM = { x: 32, y: 70, w: 256, h: 62 }, C_FORM = { x: 32, y: 142, w: 256, h: 62 }, C_NO = { x: 110, y: 222, w: 100, h: 24 };
    function drawChoice(ctx) {
      var col = api.col, font = "px 'Atkinson Hyperlegible', Arial, sans-serif", rs = runState(g.choice);
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, 320, H);
      ctx.fillStyle = col.card; ctx.fillRect(C_CARD.x, C_CARD.y, C_CARD.w, C_CARD.h); ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.strokeRect(C_CARD.x, C_CARD.y, C_CARD.w, C_CARD.h);
      ctx.textAlign = "left"; ctx.fillStyle = col.ink; ctx.font = "700 14" + font; ctx.fillText("Play level " + (g.choice + 1) + " again", 32, 58);
      [[C_SUM, "Official run: it counts", rs.text, rs.warn, !!rs.off], [C_FORM, "Warm-up: for fun", "No coins and nothing is recorded.", "As many as you like.", false]].forEach(function (o) {
        var b = o[0];
        ctx.globalAlpha = o[4] ? 0.5 : 1; ctx.fillStyle = col.paper; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.strokeStyle = o[4] ? col.line : col.go; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = col.ink; ctx.font = "700 13" + font; ctx.fillText(o[1], b.x + 10, b.y + 19);
        ctx.font = "400 11" + font; ctx.fillText(o[2], b.x + 10, b.y + 36, b.w - 20); ctx.fillStyle = col.signal; ctx.fillText(o[3], b.x + 10, b.y + 51, b.w - 20); ctx.globalAlpha = 1;
      });
      tile(ctx, C_NO, "Cancel", "line");
    }
    function mapTap(pos) {
      if (g.choice >= 0) {
        if (hit(pos, C_SUM)) runTap(g.choice);
        else if (hit(pos, C_FORM)) startLevel(g.choice, "form");
        else if (hit(pos, C_NO) || pos.x < C_CARD.x || pos.x > C_CARD.x + C_CARD.w || pos.y < C_CARD.y || pos.y > C_CARD.y + C_CARD.h) { g.choice = -1; sfx("tap"); }
        return;
      }
      if (g.buy >= 0) { if (hit(pos, U_YES)) unlock(g.buy); else { g.buy = -1; sfx("tap"); } return; }
      if (hit(pos, M_BACK)) { g.screen = "modes"; g.trainPick = false; sfx("tap"); return; }
      if (g.page > 0 && hit(pos, M_PREV)) { g.page--; sfx("tap"); return; }
      if (g.page < pages() - 1 && hit(pos, M_NEXT)) { g.page++; sfx("tap"); return; }
      for (var k = 0; k < 12; k++) {
        var c = cellAt(k), l = g.page * 12 + k;
        if (pos.x >= c.x && pos.x <= c.x + c.w && pos.y >= c.y && pos.y <= c.y + c.h) {
          if (g.trainPick) startLevel(l, "train");
          else if (!isOpen(l) && gateDue(l - 1)) startLevel(l - 1, "gate");      // hard: the gate check stands in the way
          else if (!isOpen(l)) { g.buy = l; sfx("tap"); }
          else if (regateDue(l)) startLevel(l, "gate");                   // the second half of a counted redo
          else if (passed(l)) { g.choice = l; sfx("tap"); }
          else startLevel(l, "first");
          return;
        }
      }
    }
    var BREAK_COST = 8, FREEZE_COST = 6, BREAK_BRICKS = 3, FREEZE_SECONDS = 5;
    var BACKDROPS = [["plain", "Studio", 0], ["home", "Home", 0], ["balcony-summer", "Balcony, summer", 25], ["balcony-winter", "Balcony, winter", 25], ["bedroom-summer", "Bedroom, summer", 35], ["bedroom-winter", "Bedroom, winter", 35]];
    // While playing: time, the two power-ups and the i button. On the home page: coins on the
    // left, the i button and the Shop on the right, and a big play button in the middle.
    var B_BACK = { x: 6, y: 5, w: 26, h: 26 }, B_TIME = { x: 36, y: 5, w: 44, h: 26 }, B_BREAK = { x: 84, y: 5, w: 98, h: 26 }, B_FREEZE = { x: 186, y: 5, w: 98, h: 26 }, B_INFO = { x: 288, y: 5, w: 26, h: 26 };
    var B_COINS = { x: 6, y: 5, w: 70, h: 26 }, B_INFO_HOME = { x: 218, y: 5, w: 26, h: 26 }, B_SHOP = { x: 250, y: 5, w: 64, h: 26 }, PLAY = { x: 160, y: 158, r: 38 }, B_HAND = { x: 88, y: 222, w: 112, h: 28 }, B_HAND_INFO = { x: 208, y: 223, w: 26, h: 26 };
    var RULES = [
      "Press and hold to raise the bar on the right. Let go to lower it. Holding Space works too.",
      "Keep the bar inside the green zone to break bricks. Its two yellow ends break them at half the rate. Outside it the wall slowly rebuilds, and hitting the red top rebuilds 10% of it.",
      "When the time runs out you pass if at least 80% of the bricks are broken. Breaking them all ends the level at once.",
      "You can hold 40 coins at most, so spend them as you go. Coins: 80% to 99% gives 4 and 100% gives 8.",
      "A locked level can be opened in any order for 25 coins. If the clock runs out before you pass a level, or its gate check in hard, you can pay 15 coins there to skip it and open the next level. Playing a passed level again: an Official run counts (the new score replaces the old, a lower score or under 80% costs 5 coins, closed once you have 100%). You elect a level for it, once every 48 hours. Until its tutorial is finished, Training opens to that level only, and the tutorial must be finished within 24 hours; the run opens the moment it is done, with a button to start it on the feedback card. If the tutorial is not finished in time, the run is lost and still counts as your one in 48 hours. A Warm-up is for fun (no coins, unlimited). Training is the first choice on the mode page: no clock, four steps for accuracy and speed, on any level you like.",
      "Break (or B) smashes 3 bricks. Freeze (or F) stops the clock for 5 seconds. Buy more, and backdrops, in the Shop on the home page."
    ];
    var TAIL = 0.6, YELLOW = "#f5b000";                  // each tail is three tenths of the zone's length (0.6 of its half)
    var DAMAGE = 3.4;                                    // bricks broken per second inside the zone
    var REPAIR = 0.45;                                   // bricks rebuilt per second outside it
    var THROWBACK = 10;                                  // percent of the wall rebuilt at the top

    var g = {
      cols: COLS, rows: ROWS, blocks: 0,
      strength: 100, p: 0, v: 0, ph1: 0, ph2: 0,
      holding: false, started: false, inZone: false,
      slips: 0, cleared: false, note: "", noteT: 0, order: [],
      limit: 0, left: 0, frozen: 0, over: false, earned: 0, shopOpen: false, infoOpen: false, infoY: 0, infoMax: 0, drag: null,
      screen: WALL_NEXT ? (WALL_NEXT.screen || "play") : "home",
      // mode: "first" (a new level), "sum" (a redo that counts) or "form" (a redo for fun)
      mode: WALL_NEXT && WALL_NEXT.mode ? WALL_NEXT.mode : "first", choice: -1, buy: -1, page: 0
    };
    var WALL_PICK = !!(WALL_NEXT && WALL_NEXT.pick);
    WALL_NEXT = null;
    if (g.screen === "map" && WALL_PICK) g.trainPick = true;
    if (g.screen === "map") g.page = Math.min(pages() - 1, Math.floor(api.level / 12));
    g.blocks = g.cols * g.rows;
    // The time limit: several times what a perfect run needs on the early levels, so there
    // is room to think twice, and tighter as the levels go up.
    g.extra = 0; g.bought = false; g.offer = false; g.gc = 0.5; g.hopTo = 0.5; g.hopT = 1.2;
    // Medium and hard: 60% less than easy, but a level must stay possible: never under 1.15 times a perfect run to the pass mark.
    if (shop.diff === "medium") g.limit = Math.max(2, Math.round(Math.max(limitOf(api.level) * tight(api.level), g.blocks * 0.8 / 3.4 * 1.15)));
    else if (shop.diff === "hard") {
      var whole = Math.max(limitOf(api.level) * tight(api.level), g.blocks * 0.8 / 3.4 * 1.15);     // no extra time to buy
      g.limit = Math.max(2, Math.round(whole)); g.extra = 0;
      if (g.mode === "gate") { g.limit = Math.round(whole * 1.5); g.extra = 0; }       // the gate check: more time, because the zone jumps
    } else g.limit = limitOf(api.level);
    g.left = g.limit;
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
    // It is also 2% shorter with each level (never less than 40% of its first size, so it stays hittable).
    // The zone gets 2% shorter each level, except in training, which always has the standard full-size zone.
    function zoneHalf() { return (0.07 + 0.06 * g.strength / 100) * (g.mode === "train" ? 1 : Math.max(0.4, Math.pow(0.98, api.level))); }
    function zoneCentre() {
      var w = zoneHalf();
      var c = g.mode === "gate" ? g.gc : 0.5 + 0.28 * Math.sin(g.ph1) + 0.05 * Math.sin(g.ph2 + 1.7);
      return api.clamp(c, w + 0.04, 0.9 - w);
    }
    function sfx(name) { if (window.Sfx) window.Sfx.play(name); }
    g.standing = g.blocks;
    function press() { if (g.over || g.cleared || g.offer) return; if (g.mode === "train" && !g.holding) g.fbPress = (g.fbPress || 0) + 1; g.holding = true; g.started = true; api.start(); }
    function hit(pos, b) { return pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y - 3 && pos.y <= b.y + b.h + 3; }
    function say(text) { g.note = text; g.noteT = 1.8; }
    function useBreak() {
      if (g.over || g.cleared) return;
      if (g.mode === "train") { say("No power-ups in training"); return; }
      if (shop.breaks < 1) { say("No Break left. Buy one in the Shop"); return; }
      shop.breaks--; keep(); g.started = true; api.start();
      g.strength = Math.max(0, g.strength - BREAK_BRICKS / g.blocks * 100); sfx("crumble");
    }
    function useFreeze() {
      if (g.over || g.cleared) return;
      if (g.mode === "train") { say("No power-ups in training"); return; }
      if (shop.freezes < 1) { say("No Freeze left. Buy one in the Shop"); return; }
      if (g.frozen > 0) { say("The clock is already frozen"); return; }
      shop.freezes--; keep(); g.frozen = FREEZE_SECONDS; sfx("sparkle");
    }
    // ---- The Shop: one row for each thing you can buy.
    var CARD = { x: 8, y: 6, w: 304, h: 284 }, DONE = { x: 110, y: 262, w: 100, h: 22 };
    function rows() {
      var list = [{ kind: "break", name: "Break: smash " + BREAK_BRICKS + " bricks", have: shop.breaks, cost: BREAK_COST }, { kind: "freeze", name: "Freeze: stop the clock " + FREEZE_SECONDS + "s", have: shop.freezes, cost: FREEZE_COST }];
      BACKDROPS.forEach(function (b) { list.push({ kind: "bg", id: b[0], name: "Backdrop: " + b[1], cost: b[2], owned: shop.owned.indexOf(b[0]) >= 0, on: shop.bg === b[0] }); });
      return list;
    }
    function rowBox(k) { return { x: CARD.x + 8, y: CARD.y + 30 + k * 28, w: CARD.w - 16, h: 25 }; }
    function buy(row) {
      if (row.kind === "bg" && row.owned) { shop.bg = row.id; keep(); sfx("tap"); return; }
      if (shop.coins < row.cost) { g.shopNote = "Not enough coins yet"; g.shopNoteT = 1.6; return; }
      shop.coins -= row.cost;
      if (row.kind === "break") shop.breaks++; else if (row.kind === "freeze") shop.freezes++; else { shop.owned.push(row.id); shop.bg = row.id; }
      keep(); sfx("confirm");
    }
    function drawShop(ctx) {
      var col = api.col, font = "px 'Atkinson Hyperlegible', Arial, sans-serif";
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, 320, H);
      ctx.fillStyle = col.card; ctx.fillRect(CARD.x, CARD.y, CARD.w, CARD.h); ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.strokeRect(CARD.x, CARD.y, CARD.w, CARD.h);
      ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillStyle = col.ink; ctx.font = "700 14" + font; ctx.fillText("Shop", CARD.x + 10, CARD.y + 16);
      ctx.textAlign = "right"; coin(ctx, CARD.x + CARD.w - 14 - ctx.measureText(String(shop.coins)).width - 14, CARD.y + 16); ctx.fillStyle = col.ink; ctx.fillText(String(shop.coins), CARD.x + CARD.w - 12, CARD.y + 17);
      rows().forEach(function (row, k) {
        var b = rowBox(k), can = row.owned || shop.coins >= row.cost;
        ctx.fillStyle = row.on ? col.paper : col.card; ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = row.on ? col.go : col.line; ctx.lineWidth = row.on ? 2.5 : 1; ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.textAlign = "left"; ctx.fillStyle = col.ink; ctx.font = "400 11.5" + font;
        ctx.fillText(row.name + (row.kind === "bg" ? "" : "  (you have " + row.have + ")"), b.x + 8, b.y + b.h / 2 + 1);
        ctx.textAlign = "right"; ctx.font = "700 11.5" + font;
        if (row.kind === "bg" && row.owned) { ctx.fillStyle = row.on ? col.go : col.muted; ctx.fillText(row.on ? "In use" : "Use", b.x + b.w - 8, b.y + b.h / 2 + 1); }
        else { ctx.fillStyle = can ? col.ink : col.muted; ctx.fillText(String(row.cost), b.x + b.w - 8, b.y + b.h / 2 + 1); coin(ctx, b.x + b.w - 14 - ctx.measureText(String(row.cost)).width - 6, b.y + b.h / 2); }
      });
      ctx.textAlign = "center"; ctx.font = "400 12" + font; ctx.fillStyle = col.card; ctx.fillRect(DONE.x, DONE.y, DONE.w, DONE.h); ctx.strokeStyle = col.go; ctx.lineWidth = 1.5; ctx.strokeRect(DONE.x, DONE.y, DONE.w, DONE.h);
      ctx.fillStyle = col.ink; ctx.fillText("Done", DONE.x + DONE.w / 2, DONE.y + DONE.h / 2 + 1);
      if (g.shopNoteT > 0) api.plate(ctx, g.shopNote, 160, CARD.y + CARD.h / 2, "signal");
      ctx.textBaseline = "alphabetic";
    }
    function shopTap(pos) {
      var list = rows();
      for (var k = 0; k < list.length; k++) if (hit(pos, { x: rowBox(k).x, y: rowBox(k).y + 3, w: rowBox(k).w, h: rowBox(k).h - 6 })) { buy(list[k]); return; }
      if (hit(pos, DONE) || pos.x < CARD.x || pos.x > CARD.x + CARD.w || pos.y < CARD.y || pos.y > CARD.y + CARD.h) { g.shopOpen = false; sfx("tap"); }
    }
    function coin(ctx, x, y) {                            // a small gold coin
      ctx.fillStyle = "#f2b824"; ctx.strokeStyle = "#a8760a"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fde9a6"; ctx.beginPath(); ctx.arc(x - 1.6, y - 1.6, 2, 0, Math.PI * 2); ctx.fill();
    }
    // ---- The bar along the top: time left, coins, the two power-ups and the Shop.
    function tile(ctx, b, text, key, bold) {
      var col = api.col;
      ctx.globalAlpha = 0.9; ctx.fillStyle = col.card; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.globalAlpha = 1;
      ctx.strokeStyle = col[key || "line"]; ctx.lineWidth = 1.5; ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = key === "signal" ? col.signal : col.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = (bold ? "700 13" : "400 11") + "px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.fillText(text, b.x + b.w / 2, b.y + b.h / 2 + 1);
      ctx.textBaseline = "alphabetic";
    }
    function infoButton(ctx, b) {                         // a round blue i, as on a phone
      ctx.fillStyle = "#1f7ae0"; ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "italic 700 17px Georgia, 'Times New Roman', serif";
      ctx.fillText("i", b.x + b.w / 2, b.y + b.h / 2 + 1); ctx.textBaseline = "alphabetic";
    }
    function topBar(ctx) {
      if (g.screen === "home") { home(ctx); return; }
      if (g.screen === "modes") { drawModes(ctx); return; }
      if (g.screen === "map") { drawMap(ctx); if (g.noteT > 0) api.plate(ctx, g.note, 160, 280, "signal"); return; }
      var secs = Math.ceil(g.left), low = secs <= (hard() ? 3 : 10) && !g.cleared;      // the clock turns red near the end: the last 3 seconds in hard
      if (!g.cleared && !g.over) tile(ctx, B_BACK, "\u25c0", "line", true);
      if (g.mode === "train") tile(ctx, B_TIME, "\u221e", "line", true); else
      tile(ctx, B_TIME, g.frozen > 0 ? "\u2744 " + secs : secs + "s", g.frozen > 0 ? "brick" : (low ? "signal" : "line"), true);
      tile(ctx, B_BREAK, "Break \u00d7" + shop.breaks, shop.breaks ? "go" : "line");
      tile(ctx, B_FREEZE, "Freeze \u00d7" + shop.freezes, shop.freezes ? "go" : "line");
      infoButton(ctx, B_INFO);
      if (g.infoOpen) drawInfo(ctx);
      if (g.pauseOpen) drawPause(ctx);
    }
    // ---- The home page: coins, the Shop, the rules and a play button.
    function home(ctx) {
      var col = api.col, font = "px 'Atkinson Hyperlegible', Arial, sans-serif";
      ctx.fillStyle = "rgba(0,0,0,0.42)"; ctx.fillRect(0, 0, 320, H);
      tile(ctx, B_COINS, "    " + shop.coins, "line", true); coin(ctx, B_COINS.x + 14, B_COINS.y + 13);
      infoButton(ctx, B_INFO_HOME); tile(ctx, B_SHOP, "Shop", "ink");
      ctx.textAlign = "center"; ctx.fillStyle = "#ffffff";
      ctx.font = "700 24px 'Bricolage Grotesque', 'Avenir Next', sans-serif"; ctx.fillText("Pressure wall", 160, 88);
      ctx.fillStyle = col.go; ctx.beginPath(); ctx.arc(PLAY.x, PLAY.y, PLAY.r, 0, Math.PI * 2); ctx.fill();          // the play button
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(PLAY.x - 11, PLAY.y - 18); ctx.lineTo(PLAY.x + 20, PLAY.y); ctx.lineTo(PLAY.x - 11, PLAY.y + 18); ctx.closePath(); ctx.fill();
      tile(ctx, B_HAND, "Hand: " + (shop.hand === "left" ? "left" : "right"), "line", true);
      infoButton(ctx, B_HAND_INFO);
      if (g.handNote) {                                    // what the Hand button means, on a small card above it
        var lines = ["This is the hand you push the wall with.", "Tap the button to switch between your", "left and right hand. It is only for looks:", "the game plays the same with either,", "and your choice is remembered."];
        var cardH = 16 + lines.length * 15, cardY = B_HAND.y - cardH - 8;
        ctx.globalAlpha = 0.97; ctx.fillStyle = col.card; ctx.fillRect(34, cardY, 252, cardH); ctx.globalAlpha = 1;
        ctx.strokeStyle = "#1f7ae0"; ctx.lineWidth = 2; ctx.strokeRect(34, cardY, 252, cardH);
        ctx.fillStyle = col.ink; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.font = "12.5" + font;
        lines.forEach(function (t, i) { ctx.fillText(t, 160, cardY + 20 + i * 15); });
      }
      if (g.infoOpen) drawInfo(ctx);
    }
    // The rules card scrolls: drag it up and down (or use the arrow keys); Done closes it.
    var VIEW = { top: 44, bottom: 256 };
    function drawInfo(ctx) {                               // how to play, on a card
      var col = api.col, y = VIEW.top + 14 - g.infoY, y0 = y;
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, 320, H);
      ctx.fillStyle = col.card; ctx.fillRect(CARD.x, CARD.y, CARD.w, CARD.h); ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.strokeRect(CARD.x, CARD.y, CARD.w, CARD.h);
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = col.ink;
      ctx.font = "700 14px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.fillText("How to play", CARD.x + 12, CARD.y + 24);
      ctx.fillStyle = col.muted; ctx.font = "400 10.5px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.textAlign = "right"; ctx.fillText("drag to scroll", CARD.x + CARD.w - 14, CARD.y + 24); ctx.textAlign = "left";
      ctx.strokeStyle = col.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(CARD.x + 8, VIEW.top - 4); ctx.lineTo(CARD.x + CARD.w - 8, VIEW.top - 4); ctx.moveTo(CARD.x + 8, VIEW.bottom); ctx.lineTo(CARD.x + CARD.w - 8, VIEW.bottom); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.rect(CARD.x, VIEW.top - 3, CARD.w, VIEW.bottom - VIEW.top + 2); ctx.clip();
      ctx.fillStyle = col.ink; ctx.font = "400 12.5px 'Atkinson Hyperlegible', Arial, sans-serif";
      RULES.forEach(function (rule) {
        var line = "";
        rule.split(" ").forEach(function (word) {
          if (ctx.measureText(line + word).width > CARD.w - 34) { ctx.fillText(line, CARD.x + 12, y); y += 16; line = ""; }
          line += word + " ";
        });
        ctx.fillText(line, CARD.x + 12, y); y += 25;
      });
      ctx.restore();
      var view = VIEW.bottom - VIEW.top, all = y - y0;
      g.infoMax = Math.max(0, all - view); g.infoY = Math.max(0, Math.min(g.infoMax, g.infoY));
      if (g.infoMax > 0) {                                 // a bar on the right shows where you are
        var bar = Math.max(24, view * view / all);
        ctx.fillStyle = col.line; ctx.fillRect(CARD.x + CARD.w - 9, VIEW.top, 4, view);
        ctx.fillStyle = col.go; ctx.fillRect(CARD.x + CARD.w - 9, VIEW.top + (view - bar) * g.infoY / g.infoMax, 4, bar);
      }
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "400 12px 'Atkinson Hyperlegible', Arial, sans-serif";
      ctx.fillStyle = col.card; ctx.fillRect(DONE.x, DONE.y, DONE.w, DONE.h); ctx.strokeStyle = col.go; ctx.lineWidth = 1.5; ctx.strokeRect(DONE.x, DONE.y, DONE.w, DONE.h);
      ctx.fillStyle = col.ink; ctx.fillText("Done", DONE.x + DONE.w / 2, DONE.y + DONE.h / 2 + 1); ctx.textBaseline = "alphabetic";
    }

    function letGo() { g.holding = false; }

    // ---- The picture, seen through your own eyes (see wall-pov.js). This works out what to show:
    // which tiles are standing and how big each is, where you stand and look, and where your hand goes.
    var povWas = null, povGrow = [], povLast = 0;
    function drawPov(ctx) {
      // 3D only (see only-3d.js): if the view cannot be had or fails, it is thrown away and built again shortly.
      var O3 = window.Only3D, pov = window.WallPOV && O3.canTry("pov") ? window.WallPOV.get(320, H) : null;
      if (!pov) { if (O3.canTry("pov")) O3.fail("pov", window.WallPOV && window.WallPOV.reset); return false; }
      var now = performance.now(), dt = povLast ? Math.min(0.05, (now - povLast) / 1000) : 0.016; povLast = now;
      var exact = g.strength / 100 * g.blocks, shown = Math.ceil(exact - 1e-9), tiles = [], first = !povWas; if (first) povWas = [];
      for (var i = 0; i < g.blocks; i++) {
        var idx = g.order[i], here = i < shown, lastOne = i === shown - 1;
        if (first || povGrow[idx] === undefined) povGrow[idx] = 1;
        if (!first && !povWas[idx] && here) povGrow[idx] = 0;          // rebuilt: it grows back into place
        povWas[idx] = here; povGrow[idx] = Math.min(1, povGrow[idx] + dt * 4);
        tiles[idx] = { on: here, css: brickColour(idx), glow: lastOne && g.inZone, k: (0.35 + 0.65 * povGrow[idx]) * (lastOne ? 0.6 + 0.4 * Math.max(0, exact - (shown - 1)) : 1) };
      }
      var onPlay = g.screen === "play", shaking = g.inZone && !api.reduceMotion && !g.cleared && onPlay;
      var ok = pov.draw(ctx, {
        token: g, bg: shop.bg, paper: api.col.paper, dark: !!(window.RelaxBackground && window.RelaxBackground.isDark && window.RelaxBackground.isDark()), reduce: api.reduceMotion,
        cols: g.cols, rows: g.rows, tiles: tiles, shakeX: shaking ? (Math.random() - 0.5) * 0.4 : 0, shakeY: shaking ? (Math.random() - 0.5) * 0.4 : 0,
        spot: onPlay ? (g.spot || 0) : 0, phase: g.phase || 0, walk: onPlay ? (g.walkAmp || 0) : 0,
        hand: shop.hand, aim: onPlay && !g.cleared && !g.over && g.aim ? g.aim : null, push: g.pushT || 0, pressing: !!g.holding
      });
      if (ok) O3.good("pov"); else O3.fail("pov", window.WallPOV.reset);
      return ok;
    }
    function snowy() { return shop.bg === "balcony-winter"; }
    // ---- When a round ends: three round buttons for home, playing the level again, and the next level.
    var E_Y = WY + WH / 2 + 78, END = [{ what: "home", sign: "\ud83c\udfe0", x: WX + WW / 2 - 62 }, { what: "again", sign: "\u21ba", x: WX + WW / 2 }, { what: "next", sign: "\u27a1\ufe0f", x: WX + WW / 2 + 62 }];
    function nextOpen() { return isOpen(api.level + 1) || gateDue(api.level) || regateDue(api.level); }
    // ---- Skipping. When the clock runs out and the level, or its gate check, is not passed, 15 coins open the next level anyway.
    // (Nothing is recorded for the one you skipped: it stays unpassed, and can be played again at any time.)
    var SKIP_COST = 15, B_SKIP = { x: WX + WW / 2 - 100, y: WY + WH / 2 + 6, w: 200, h: 30 };
    function skipOn() { return g.over && !g.skipped && (g.mode === "gate" || (g.mode !== "train" && !passed(api.level))) && !isOpen(api.level + 1); }
    function skip() {
      if (shop.coins < SKIP_COST) { say(SKIP_COST + " coins needed to skip. You have " + shop.coins); return; }
      shop.coins -= SKIP_COST; rec().open[api.level + 1] = true; keep(); g.skipped = true; g.noteT = 0; sfx("confirm");
    }
    function endTap(pos) {
      if (skipOn() && hit(pos, B_SKIP)) { skip(); return; }
      for (var i = 0; i < END.length; i++) {
        var b = END[i];
        if (Math.pow(pos.x - b.x, 2) + Math.pow(pos.y - E_Y, 2) > 26 * 26) continue;
        if (b.what === "home") { sfx("tap"); api.restart(); }
        else if (b.what === "again") { WALL_NEXT = { mode: g.mode === "gate" || g.mode === "train" ? g.mode : (passed(api.level) ? "form" : "first") }; api.restart(); }     // a level already passed is replayed for fun
        else if (g.skipped) startLevel(api.level + 1, passed(api.level + 1) ? "form" : "first");      // paid to skip: straight on to the next level, past any gate check
        else if (!nextOpen()) say("Level " + (api.level + 2) + " is locked: pass this one first");
        else if (gateDue(api.level) || regateDue(api.level)) { WALL_NEXT = { mode: "gate" }; api.restart(); }      // hard: the gate check comes before the next level
        else startLevel(api.level + 1, passed(api.level + 1) ? "form" : "first");
        return;
      }
    }
    // ---- The back button at the top left. It pauses the round and offers: keep playing, back one step
    // (the level page), start this level again, or quit to the home page.
    var PAUSE = [["keep", "Keep playing"], ["back", "Back to levels"], ["again", "Restart level"], ["quit", "Quit to home"]].map(function (row, i) { return { what: row[0], text: row[1], x: 70, y: 84 + i * 40, w: 180, h: 32 }; });
    function drawPause(ctx) {
      ctx.globalAlpha = 0.6; ctx.fillStyle = "#000000"; ctx.fillRect(0, 0, 320, 296); ctx.globalAlpha = 1;
      api.plate(ctx, "Paused", 160, 56, "ink");
      PAUSE.forEach(function (b) { tile(ctx, b, b.text, b.what === "keep" ? "go" : "line", b.what === "keep"); });
    }
    function pauseTap(pos) {
      for (var i = 0; i < PAUSE.length; i++) {
        var b = PAUSE[i];
        if (!hit(pos, b)) continue;
        sfx("tap");
        if (b.what === "keep") g.pauseOpen = false;
        else if (b.what === "back") { WALL_NEXT = { screen: "map", pick: g.mode === "train" && !trainLock() }; api.restart(); }
        else if (b.what === "again") { WALL_NEXT = { mode: g.mode === "sum" ? "form" : g.mode }; api.restart(); }    // a counted redo is used once it starts: again is for fun
        else api.restart();
        return;
      }
    }
    // ---- Training: no clock, four steps. It teaches staying in the zone, keeping off the yellow ends,
    // accuracy, and then speed against the level's own clock.
    var T_HOLD = 3, T_ACC = 70, T_PART = 30;
    function trainNext() { g.tStep = (g.tStep || 0) + 1; trainReset(); sfx("confirm"); }
    function trainReset() { g.tHold = 0; g.tIn = 0; g.tAll = 0; g.tTime = 0; g.strength = 100; g.standing = g.blocks; }
    function trainStep(dt) {
      var s = g.tStep || 0;
      if (!g.started) return;
      // What the feedback at the end is made from: where the bar was, all through the four steps.
      var fb = g.fb || (g.fb = { t: 0, inZ: 0, tail: 0, above: 0, below: 0, redo: 0 });
      fb.t += dt;
      if (g.inZone) { fb.inZ += dt; if (g.inTail) fb.tail += dt; } else if (g.p > zoneCentre()) fb.above += dt; else fb.below += dt;
      if (s === 0) { g.tHold = g.inZone ? (g.tHold || 0) + dt : 0; if (g.tHold >= T_HOLD) trainNext(); }
      else if (s === 1) { g.tHold = g.inZone && !g.inTail ? (g.tHold || 0) + dt : 0; if (g.tHold >= T_HOLD) trainNext(); }
      else if (s === 2) {
        g.tAll = (g.tAll || 0) + dt; if (g.inZone) g.tIn = (g.tIn || 0) + dt;
        if (100 - g.strength >= T_PART) {
          g.tAcc = Math.round(g.tIn / g.tAll * 100);
          if (g.tAcc >= T_ACC) trainNext(); else { say("Accuracy " + g.tAcc + "%: " + T_ACC + "% needed. Again"); g.fb.redo++; trainReset(); }
        }
      } else {
        g.tTime = (g.tTime || 0) + dt;
        if (broken() >= PASS) {                            // done: this level's training is on record
          shop.train[tKey(api.level)] = Date.now(); keep();
          g.cleared = true; g.holding = false; g.score = broken(); sfx("win");
        }
        return;
      }
      if (g.strength < 12) { g.strength = 100; g.standing = g.blocks; }      // the wall is only practice here: it stands back up
    }
    // The feedback: a few lines made from how this training actually went.
    function feedback() {
      var fb = g.fb || { t: 1, inZ: 0, tail: 0, above: 0, below: 0, redo: 0 }, out = [];
      var rate = (g.fbPress || 0) / Math.max(1, fb.t), zone = Math.round(fb.inZ / Math.max(0.1, fb.t) * 100), tail = Math.round(fb.tail / Math.max(0.1, fb.inZ) * 100);
      if (rate >= 1.5) out.push(["go", "Tapping: " + rate.toFixed(1) + " taps a second. Rapid tapping keeps the heavy bar steady, which is how you stayed in the zone " + zone + "% of the time."]);
      else out.push(["signal", "Tapping: only " + rate.toFixed(1) + " presses a second. Long holds make the bar swing past the zone. Rapid short taps hold it steady and raise your accuracy."]);
      if (zone >= 75) out.push(["go", "Focus: " + zone + "% of the time in the zone. Keep your eyes on the zone, not the timer, and this holds when the clock is running."]);
      else out.push(["signal", "Focus: " + zone + "% of the time in the zone. Watch the green zone, not the timer: every second outside rebuilds the wall and costs you twice."]);
      if (tail > 35) out.push(["signal", "Centre: " + tail + "% of your zone time was on the yellow ends, which break at half speed. Aiming for the middle can make you much faster."]);
      else out.push(["go", "Centre: only " + tail + "% of your zone time was on the yellow ends. Staying in the middle is what gives you speed."]);
      if (g.slips > 0) out.push(["signal", "Red top: you hit it " + g.slips + (g.slips === 1 ? " time" : " times") + ". Each hit rebuilds 10% of the wall. Let go sooner when the zone is high."]);
      else if (fb.above > fb.below * 1.5 && fb.above > 1) out.push(["signal", "Misses: mostly too high. Let go a little earlier; the bar keeps rising after you release."]);
      else if (fb.below > fb.above * 1.5 && fb.below > 1) out.push(["signal", "Misses: mostly too low. Press a little sooner; the bar is heavy and starts slowly."]);
      if (fb.redo > 0) out.push(["signal", "Accuracy step: repeated " + fb.redo + (fb.redo === 1 ? " time" : " times") + ". Follow the zone first and let the bricks take care of themselves."]);
      var spare = g.limit - g.tTime;
      out.push(spare >= 0 ? ["go", "Speed: " + g.tTime.toFixed(1) + "s against a clock of " + g.limit + "s, so " + spare.toFixed(1) + "s to spare."] : ["signal", "Speed: " + g.tTime.toFixed(1) + "s, but the clock allows " + g.limit + "s. More time in the middle of the zone is what closes that gap."]);
      return out.slice(0, 5);
    }
    function drawFeedback(ctx) {
      var col = api.col, font = "px 'Atkinson Hyperlegible', Arial, sans-serif", x = 8, y = 40, w = 304, yy;
      if (!g.fbLines) g.fbLines = feedback();
      ctx.font = "700 11" + font;                          // measured in bold, the wider of the two
      var rows = [];                                        // wrap each line to the card's width
      g.fbLines.forEach(function (item) {
        var words = item[1].split(" "), line = "", first = true;
        words.forEach(function (wd) { if (ctx.measureText(line + wd).width > w - 20 && line) { rows.push([item[0], line, first]); first = false; line = ""; } line += wd + " "; });
        rows.push([item[0], line, first]);
      });
      var h = 26 + rows.length * 12.5 + g.fbLines.length * 3 + 6;
      ctx.globalAlpha = 0.96; ctx.fillStyle = col.card; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1; ctx.strokeStyle = col.go; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      ctx.textAlign = "left"; ctx.fillStyle = col.go; ctx.font = "700 14" + font; ctx.fillText("Training done: your feedback", x + 10, y + 18);
      yy = y + 22;
      rows.forEach(function (r) { if (r[2]) yy += 3; yy += 12.5; ctx.font = (r[2] ? "700 11" : "11") + font; ctx.fillStyle = r[2] ? col[r[0]] : col.ink; ctx.fillText(r[1], x + 10, yy); });
    }
    function trainWords(ctx, cx) {
      var s = g.tStep || 0, hold = (g.tHold || 0).toFixed(1), top = WY + 16;
      var line = s === 0 ? "Step 1/4: hold the zone 3 s (" + hold + ")"
        : (s === 1 ? "Step 2/4: off the yellow 3 s (" + hold + ")"
        : (s === 2 ? "Step 3/4: break " + T_PART + "%, " + T_ACC + "% accurate (" + (g.tAll ? Math.round(g.tIn / g.tAll * 100) : 0) + "%)"
        : "Step 4/4: break 80% fast: " + (g.tTime || 0).toFixed(1) + "s of " + g.limit + "s"));
      api.plate(ctx, line, cx, top, "ink");
      if (!g.started || g.noteT > 0) return;
      var hint = !g.inZone ? (g.p > zoneCentre() ? "Too high: let go" : "Too low: hold") : (g.inTail ? "Yellow breaks at half speed: aim for the middle" : "Good. Short taps keep the bar steady");
      api.plate(ctx, hint, cx, WY + WH - 6, g.inZone && !g.inTail ? "go" : "signal");
    }
    function endButtons(ctx) {
      END.forEach(function (b) {
        var dim = b.what === "next" && !nextOpen();
        ctx.globalAlpha = dim ? 0.45 : 1;
        ctx.fillStyle = api.col.card; ctx.beginPath(); ctx.arc(b.x, E_Y, 22, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = api.col.go; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = api.col.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = (b.what === "again" ? "700 26px" : "20px") + " 'Atkinson Hyperlegible', 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', Arial, sans-serif";
        ctx.fillText(b.sign, b.x, E_Y + 1);
        ctx.globalAlpha = 1; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      });
      if (g.noteT > 0) api.plate(ctx, g.note, WX + WW / 2, E_Y + 40, "signal");
      else if (!g.skipped && (gateDue(api.level) || regateDue(api.level))) api.plate(ctx, regateDue(api.level) ? "Next: redo the gate check" : "Next: the gate check", WX + WW / 2, E_Y + 40, "ink");
    }
    // Hard, when the given time runs out: buy the last fifth, or stop there.
    var O_BUY = { x: WX + WW / 2 - 104, y: WY + WH / 2 + 8, w: 120, h: 30 }, O_STOP = { x: WX + WW / 2 + 24, y: WY + WH / 2 + 8, w: 80, h: 30 };
    function offerTap(pos) {
      if (hit(pos, O_BUY)) { shop.coins -= EXTRA_COST; keep(); g.bought = true; g.offer = false; g.left = g.extra; g.limit += g.extra; sfx("confirm"); }
      else if (hit(pos, O_STOP)) {
        g.offer = false; g.over = true; sfx("whoosh");
        if (g.mode === "sum") { fine(); rec().was[api.level] = accOf(api.level); rec().acc[api.level] = broken(); sumDone(); keep(); }
      }
    }
    // The page between the play button and the levels: pick easy, medium or hard.
    var D_BACK = { x: 8, y: 6, w: 54, h: 24 }, D_ROWS = MODES.map(function (m, i) { return { x: 24, y: 58 + i * 58, w: 272, h: 60, id: m[0] }; });
    function drawModes(ctx) {
      var col = api.col, font = "px 'Atkinson Hyperlegible', Arial, sans-serif";
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, 320, H);
      tile(ctx, D_BACK, "Back", "line");
      ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.font = "700 15" + font; ctx.fillText("Choose how hard", 175, 24);
      ctx.font = "12" + font; ctx.fillText("Each one keeps its own levels.", 160, 48);
      D_ROWS.forEach(function (b, i) {
        var was = shop.diff, at = trainLock() ? shop.apply.level : api.level; if (b.id !== "train") { shop.diff = b.id; at = highest(); shop.diff = was; }
        ctx.globalAlpha = 0.94; ctx.fillStyle = col.card; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.globalAlpha = 1;
        ctx.strokeStyle = shop.diff === b.id ? col.go : col.line; ctx.lineWidth = shop.diff === b.id ? 3 : 1.5; ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = col.ink; ctx.textAlign = "left"; ctx.font = "700 17" + font; ctx.fillText(MODES[i][1], b.x + 12, b.y + 21);
        ctx.textAlign = "right"; ctx.font = "700 12" + font; ctx.fillStyle = col.go; ctx.fillText((b.id === "train" ? (trainLock() ? "Only your run: level " + (at + 1) : "Any level") : "Level " + (at + 1)), b.x + b.w - 12, b.y + 20);
        ctx.textAlign = "left"; ctx.font = "11.5" + font; ctx.fillStyle = col.ink; ctx.fillText(b.id === "train" && trainLock() ? "Only your elected level, until its training is done." : MODES[i][2], b.x + 12, b.y + 40, b.w - 24);
      });
      ctx.textAlign = "left";
    }
    function modesTap(pos) {
      if (hit(pos, D_BACK)) { g.screen = "home"; sfx("tap"); return; }
      for (var i = 0; i < D_ROWS.length; i++) if (hit(pos, D_ROWS[i])) {
        if (D_ROWS[i].id === "train") {                    // training follows the run you applied for; otherwise the level you are on
          if (trainLock()) {
            if (shop.apply.diff !== shop.diff) { shop.diff = shop.apply.diff; keep(); }
            startLevel(shop.apply.level, "train"); return;
          }
          g.trainPick = true; g.screen = "map"; g.page = Math.floor(api.level / 12); sfx("confirm"); return;      // any level, in the mode you last chose
        }
        if (shop.diff !== D_ROWS[i].id) { shop.diff = D_ROWS[i].id; keep(); }
        g.trainPick = false;
        g.screen = "map"; g.page = Math.min(pages() - 1, Math.floor(highest() / 12)); sfx("confirm"); return;
      }
    }
    // ---- You see the wall through your own eyes. Your hand (left or right, chosen on the home page)
    // goes to where you tap and pushes there. Reaching across the wall makes you step sideways, so
    // the wall slides the other way.
    function handRest() { return { x: shop.hand === "left" ? 52 : 208, y: H + 6 }; }
    function handAim(pos) { g.reach = true; g.aim = { x: Math.max(WX + 8, Math.min(WX + WW - 8, pos.x)), y: Math.max(WY + 6, Math.min(H - 30, pos.y)) }; }
    var WALK = 46, WALL_Z = 300;                           // how far you can step to each side, and how far in front of you the wall floats
    function viewShift() { return (g.spot || 0) * WALK * 250 / WALL_Z; }
    function handStep(dt) {
      var to = g.aim || handRest(), k = Math.min(1, dt * 12);
      if (!g.hand) g.hand = handRest();
      g.hand.x += (to.x - g.hand.x) * k; g.hand.y += (to.y - g.hand.y) * k;
      // Walking: A and D or the arrow keys step you left and right along the wall. Reaching across with
      // your hand makes you step that way too.
      if (g.walkKey) { g.want = Math.max(-1, Math.min(1, (g.want || 0) + g.walkKey * 1.4 * dt)); g.reach = false; }
      else if (g.reach && g.aim) g.want = (g.aim.x - (WX + WW / 2)) / (WW / 2);
      var before = g.spot || 0;
      g.spot = before + ((g.want || 0) - before) * Math.min(1, dt * 4);
      // Your steps: while you are moving your legs swing, and each time a foot lands you hear your shoe
      // (on the floor, or crunching in the snow on the winter balcony).
      var moving = Math.abs((g.want || 0) - g.spot) > 0.04;
      if (moving && !g.walking) { g.phase = 0; sfx(snowy() ? "snowstep" : "step"); }
      g.walking = moving;
      if (moving) { var foot = Math.floor((g.phase || 0) / Math.PI); g.phase = (g.phase || 0) + dt * 7.6; if (Math.floor(g.phase / Math.PI) !== foot) sfx(snowy() ? "snowstep" : "step"); }
      g.walkAmp = (g.walkAmp || 0) + ((moving ? 1 : 0) - (g.walkAmp || 0)) * Math.min(1, dt * 8);
      g.pushT = g.holding ? Math.min(1, (g.pushT || 0) + dt * 10) : Math.max(0, (g.pushT || 0) - dt * 8);
    }
    function drawHand(ctx) {
      if (!g.hand) return;
      var left = shop.hand === "left", side = left ? -1 : 1, skin = "#e8b48c", edge = "#b98360";
      var hx = g.hand.x, hy = g.hand.y + 10 * (1 - (g.pushT || 0)), sc = 1 - 0.1 * (g.pushT || 0);      // pulled back a little until it pushes
      var ex = left ? -24 : 244 + 20, ey = H + 40;                              // the elbow, below the bottom corner on that side
      ctx.save(); ctx.lineCap = "round";
      ctx.strokeStyle = edge; ctx.lineWidth = 34; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(hx + side * 4, hy + 22); ctx.stroke();
      ctx.strokeStyle = skin; ctx.lineWidth = 30; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(hx + side * 4, hy + 22); ctx.stroke();
      ctx.translate(hx, hy); ctx.scale(sc, sc);
      ctx.strokeStyle = edge; ctx.lineWidth = 11; [-13.5, -4.5, 4.5, 13.5].forEach(function (fx, i) { var len = [20, 25, 24, 18][left ? 3 - i : i]; ctx.beginPath(); ctx.moveTo(fx, -8); ctx.lineTo(fx * 1.12, -8 - len); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(-side * 17, 6); ctx.lineTo(-side * 29, -6); ctx.stroke();                                   // the thumb, on the inside
      ctx.fillStyle = skin; ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 6, 20, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = skin; ctx.lineWidth = 8; [-13.5, -4.5, 4.5, 13.5].forEach(function (fx, i) { var len = [20, 25, 24, 18][left ? 3 - i : i]; ctx.beginPath(); ctx.moveTo(fx, -6); ctx.lineTo(fx * 1.12, -8 - len); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(-side * 16, 6); ctx.lineTo(-side * 29, -6); ctx.stroke();
      ctx.restore();
      if (g.holding) { ctx.strokeStyle = g.inZone ? api.col.go : api.col.signal; ctx.globalAlpha = 0.7; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hx, hy + 4, 34 + 3 * Math.sin(Date.now() / 90), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    // ---- The place you are standing in, drawn with real depth: the floor runs away from you to a back
    // wall, with walls at the sides and a ceiling above, all seen from eye height. Things nearer to you
    // slide further as you walk (camX), the way they do in a real room.
    function room(ctx, id, camX, bob, dark) {
      var F = 250, HOR = 150 + bob, EYE = 150, HW = 330, HT = 330, NEAR = 60;
      var kind = id.indexOf("balcony") === 0 ? "balcony" : (id.indexOf("bedroom") === 0 ? "bedroom" : "home"), winter = id.indexOf("winter") > 0;
      var FAR = kind === "home" ? 620 : (kind === "bedroom" ? 540 : 430);
      function P(x, y, z) { return [160 + (x - camX) * F / z, HOR + (EYE - y) * F / z]; }
      function quad(fill, a, b, c, d) { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill(); }
      function line(stroke, w, a, b) { ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      // A box standing on the floor: front face, top, and the side that faces you.
      function box(x0, x1, y0, y1, z0, z1, front, top, side) {
        quad(top, P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1));
        if (x0 > camX) quad(side, P(x0, y0, z0), P(x0, y1, z0), P(x0, y1, z1), P(x0, y0, z1));
        if (x1 < camX) quad(side, P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1));
        quad(front, P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0));
      }
      function floor(base, seam, step) {
        quad(base, P(-HW * 3, 0, NEAR), P(HW * 3, 0, NEAR), P(HW * 3, 0, FAR), P(-HW * 3, 0, FAR));
        for (var x = -HW; x <= HW; x += step) line(seam, 1, P(x, 0, NEAR), P(x, 0, FAR));
        for (var z = 120; z < FAR; z += 100) line(seam, 0.7, P(-HW, 0, z), P(HW, 0, z));
      }
      function lamp(x, z, shade) {
        line("#2a2a2a", 1.2, P(x, HT, z), P(x, 262, z));
        var a = P(x - 9, 262, z), b = P(x + 9, 262, z), c = P(x + 30, 236, z), d = P(x - 30, 236, z); quad(shade, a, b, c, d);
        ctx.fillStyle = "rgba(255,236,170,0.9)"; ctx.beginPath(); ctx.ellipse((c[0] + d[0]) / 2, c[1], (c[0] - d[0]) / 2, 2.2, 0, 0, Math.PI * 2); ctx.fill();
      }
      function plant(x, z, s) {
        box(x - 14 * s, x + 14 * s, 0, 30 * s, z, z + 24 * s, "#c9c3b8", "#a9a295", "#b5aea2");
        var b = P(x, 30 * s, z + 12 * s); ctx.strokeStyle = winter && kind === "balcony" ? "#6f8f7a" : "#3f9a62"; ctx.lineWidth = 3.2 * s * F / z; ctx.lineCap = "round";
        [-1.1, -0.55, 0, 0.55, 1.1].forEach(function (t) { var e = P(x + t * 34 * s, (30 + 62 - Math.abs(t) * 22) * s, z + 12 * s); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.quadraticCurveTo(b[0], e[1], e[0], e[1]); ctx.stroke(); });
        ctx.lineCap = "butt";
      }
      ctx.save();
      if (kind === "balcony") {
        // Open air: sky, the town far away, then the balcony floor and its railing.
        var sky = ctx.createLinearGradient(0, 0, 0, HOR + 20);
        if (winter) { sky.addColorStop(0, "#9fb0c2"); sky.addColorStop(1, "#dfe6ee"); } else { sky.addColorStop(0, "#6fb6ee"); sky.addColorStop(1, "#d8eefc"); }
        ctx.fillStyle = sky; ctx.fillRect(-40, -40, 400, 400);
        if (!winter) { ctx.fillStyle = "rgba(255,244,190,0.95)"; ctx.beginPath(); ctx.arc(250 - camX * 0.02, 62 + bob, 13, 0, Math.PI * 2); ctx.fill(); }
        quad(winter ? "#e9eef2" : "#8fbf86", P(-9000, 0, 3000), P(9000, 0, 3000), P(9000, -400, 700), P(-9000, -400, 700));
        var towers = [[-2600, 520, 300], [-2150, 760, 260], [-1700, 430, 340], [-1200, 900, 240], [-800, 560, 300], [-300, 700, 280], [150, 470, 360], [650, 840, 250], [1050, 600, 300], [1500, 950, 260], [1950, 520, 330], [2400, 700, 280]];
        towers.forEach(function (t, i) {
          box(t[0], t[0] + t[2], -400, t[1], 3000, 3200, winter ? ["#aab4c0", "#98a4b2", "#b6bfca"][i % 3] : ["#9fb4c8", "#8aa3ba", "#b3c4d4"][i % 3], "#c9d4de", "#7f95aa");
          ctx.fillStyle = "rgba(255,255,255,0.35)"; for (var wy = 80; wy < t[1] - 60; wy += 110) for (var wx = 40; wx < t[2] - 40; wx += 80) { var w0 = P(t[0] + wx, wy + 50, 3000), w1 = P(t[0] + wx + 36, wy, 3000); ctx.fillRect(w0[0], w0[1], w1[0] - w0[0], w1[1] - w0[1]); }
        });
        floor(winter ? "#c9cdd2" : "#c8b79f", winter ? "#aeb4ba" : "#a8977f", 110);
        quad("#d9d2c6", P(-HW, 0, NEAR), P(-HW, 210, NEAR), P(-HW, 210, FAR), P(-HW, 0, FAR)); quad("#cfc8bb", P(HW, 0, NEAR), P(HW, 210, NEAR), P(HW, 210, FAR), P(HW, 0, FAR));
        plant(-250, 330, 1.5); plant(245, 350, 1.2);
        box(110, 210, 0, 62, 250, 320, "#8a6a4a", "#a5805c", "#7a5c40");                 // a small table, with a cup
        box(150, 166, 62, 78, 276, 290, "#f2f2ee", "#ffffff", "#dcdcd6");
        quad("rgba(200,230,245,0.28)", P(-HW, 12, FAR), P(HW, 12, FAR), P(HW, 100, FAR), P(-HW, 100, FAR));     // the glass under the rail
        for (var rx = -HW; rx <= HW; rx += 110) line("#3c4650", 2.2, P(rx, 0, FAR), P(rx, 106, FAR));
        line("#2f3840", 4, P(-HW, 106, FAR), P(HW, 106, FAR)); line("#3c4650", 2, P(-HW, 12, FAR), P(HW, 12, FAR));
        if (winter) { line("#ffffff", 2.4, P(-HW, 110, FAR), P(HW, 110, FAR)); ctx.fillStyle = "rgba(255,255,255,0.85)"; for (var sn = 0; sn < 26; sn++) ctx.fillRect((sn * 53 + (Date.now() / 60) * (api.reduceMotion ? 0 : 1) * (0.2 + sn % 3 * 0.1)) % 320, (sn * 97 + (api.reduceMotion ? 0 : Date.now() / 22)) % 300, 1.6, 1.6); }
      } else {
        var bed = kind === "bedroom";
        var wallBack = bed ? (winter ? "#c9b9b0" : "#d9e2dc") : "#c7beb2", wallL = bed ? (winter ? "#b9a89f" : "#c6d1ca") : "#b0a69a", wallR = bed ? (winter ? "#c0afa6" : "#cfd9d3") : "#b8aea2";
        quad(bed ? "#ece8e1" : "#5b5d60", P(-HW, HT, NEAR), P(HW, HT, NEAR), P(HW, HT, FAR), P(-HW, HT, FAR));              // ceiling
        if (!bed) { for (var bz = 140; bz < FAR; bz += 120) line("#3f4144", 3 * F / bz * 2, P(-HW, HT, bz), P(HW, HT, bz)); quad("#8e9296", P(-90, HT - 4, NEAR), P(-50, HT - 4, NEAR), P(-50, HT - 4, FAR), P(-90, HT - 4, FAR)); quad("#74787c", P(-90, HT - 4, NEAR), P(-90, HT - 30, NEAR), P(-90, HT - 30, FAR), P(-90, HT - 4, FAR)); quad("#a3a7ab", P(-90, HT - 30, NEAR), P(-50, HT - 30, NEAR), P(-50, HT - 30, FAR), P(-90, HT - 30, FAR)); }
        floor(bed ? "#b9926b" : "#a8743f", bed ? "#9c7a57" : "#8c5f31", 55);
        quad(wallBack, P(-HW, 0, FAR), P(HW, 0, FAR), P(HW, HT, FAR), P(-HW, HT, FAR));
        if (!bed) { for (var by = 14; by < HT; by += 14) line("rgba(120,108,96,0.35)", 0.6, P(-HW, by, FAR), P(HW, by, FAR)); quad("#4a4038", P(-HW, 232, FAR), P(HW, 232, FAR), P(HW, HT, FAR), P(-HW, HT, FAR)); }
        quad(wallL, P(-HW, 0, NEAR), P(-HW, HT, NEAR), P(-HW, HT, FAR), P(-HW, 0, FAR)); quad(wallR, P(HW, 0, NEAR), P(HW, HT, NEAR), P(HW, HT, FAR), P(HW, 0, FAR));
        var glass = bed && winter ? "#2c3a5c" : "#cfe9f7";
        if (bed) {                                         // a window on the back wall, with curtains
          quad("#ffffff", P(-105, 95, FAR), P(105, 95, FAR), P(105, 255, FAR), P(-105, 255, FAR)); quad(glass, P(-97, 103, FAR), P(97, 103, FAR), P(97, 247, FAR), P(-97, 247, FAR));
          if (!winter) quad("#8cc58f", P(-97, 103, FAR), P(97, 103, FAR), P(97, 150, FAR), P(-97, 150, FAR)); else { ctx.fillStyle = "#f4f0d8"; var mo = P(50, 215, FAR); ctx.beginPath(); ctx.arc(mo[0], mo[1], 5, 0, Math.PI * 2); ctx.fill(); }
          line("#ffffff", 2, P(0, 103, FAR), P(0, 247, FAR)); line("#ffffff", 2, P(-97, 175, FAR), P(97, 175, FAR));
          quad(winter ? "#9c5a4a" : "#e6b86a", P(-140, 80, FAR - 6), P(-92, 80, FAR - 6), P(-100, 268, FAR - 6), P(-140, 268, FAR - 6)); quad(winter ? "#9c5a4a" : "#e6b86a", P(92, 80, FAR - 6), P(140, 80, FAR - 6), P(140, 268, FAR - 6), P(100, 268, FAR - 6));
          quad(winter ? "#a8503f" : "#7fb0c9", P(-170, 0.5, 200), P(170, 0.5, 200), P(170, 0.5, 350), P(-170, 0.5, 350));      // rug
          box(190, HW, 0, 250, 380, FAR, "#8d6b4d", "#a17d5c", "#7a5b40"); line("#5f4631", 1, P(190 + 70, 0, 380), P(190 + 70, 250, 380));     // wardrobe
          box(-150, 150, 0, 120, FAR - 14, FAR, "#7a5b40", "#8d6b4d", "#6b4f37");                                       // headboard
          box(-140, 140, 0, 52, 370, FAR - 14, winter ? "#b9483c" : "#f1efe9", winter ? "#cf5a4c" : "#fbfaf6", winter ? "#a03d33" : "#dedbd2");
          box(-120, -20, 52, 68, FAR - 70, FAR - 18, "#ffffff", "#ffffff", "#e4e4e0"); box(20, 120, 52, 68, FAR - 70, FAR - 18, "#ffffff", "#ffffff", "#e4e4e0");
          box(-240, -175, 0, 58, FAR - 60, FAR, "#8d6b4d", "#a17d5c", "#7a5b40");                                     // bedside table and its lamp
          box(-213, -203, 58, 88, FAR - 34, FAR - 26, "#444", "#555", "#333"); quad(winter ? "#ffd98a" : "#f1e6c8", P(-226, 88, FAR - 30), P(-190, 88, FAR - 30), P(-198, 118, FAR - 30), P(-218, 118, FAR - 30));
          if (winter) { var gl = P(-208, 100, FAR - 30), gr = ctx.createRadialGradient(gl[0], gl[1], 2, gl[0], gl[1], 70); gr.addColorStop(0, "rgba(255,214,130,0.5)"); gr.addColorStop(1, "rgba(255,214,130,0)"); ctx.fillStyle = gr; ctx.fillRect(gl[0] - 70, gl[1] - 70, 140, 140); }
          plant(250, 300, 1.2);
        } else {
          [[-250, -150], [-90, 10], [90, 190]].forEach(function (w, i) { if (i === 1) return; quad("#e9f3f7", P(w[0], 110, FAR), P(w[1], 110, FAR), P(w[1], 215, FAR), P(w[0], 215, FAR)); line("#4a4038", 1, P((w[0] + w[1]) / 2, 110, FAR), P((w[0] + w[1]) / 2, 215, FAR)); });
          [[170, 290], [340, 460]].forEach(function (w) { quad("#3b3f43", P(-HW, 95, w[0]), P(-HW, 250, w[0]), P(-HW, 250, w[1]), P(-HW, 95, w[1])); quad("#d6ecf6", P(-HW, 103, w[0] + 8), P(-HW, 242, w[0] + 8), P(-HW, 242, w[1] - 8), P(-HW, 103, w[1] - 8)); line("#3b3f43", 1.2, P(-HW, 172, w[0]), P(-HW, 172, w[1])); });
          quad("#6f5a46", P(HW, 0, 380), P(HW, 215, 380), P(HW, 215, 470), P(HW, 0, 470));                                // a door on the right
          box(-HW, -HW + 46, 0, 190, 480, 600, "#7d6248", "#96785a", "#6a523c");                                          // shelves at the back on the left
          [48, 96, 144].forEach(function (sy) { line("#5a4532", 1, P(-HW + 46, sy, 480), P(-HW + 46, sy, 600)); });
          [-200, 200].forEach(function (cx) { box(cx - 9, cx + 9, 0, HT, 470, 488, "#2d2f31", "#2d2f31", "#232526"); });    // two posts
          box(-HW + 120, HW - 120, 0, 74, FAR - 44, FAR - 6, "#d7d2c8", "#ebe7de", "#bcb6aa");                           // a counter along the back wall
          box(60, 84, 74, 100, FAR - 34, FAR - 16, "#b9bcc0", "#d5d8db", "#9da1a5"); plant(-120, FAR - 40, 0.55);
          lamp(-150, 400, "#3f8f86"); lamp(150, 400, "#3f8f86");
          var TZ0 = 250, TZ1 = 400, TX = 190;                                                                             // the long table, and two stools
          [[-TX + 8, TZ1 - 8], [TX - 8, TZ1 - 8], [-TX + 8, TZ0 + 8], [TX - 8, TZ0 + 8]].forEach(function (l) { box(l[0] - 4, l[0] + 4, 0, 72, l[1] - 4, l[1] + 4, "#2f7d5b", "#2f7d5b", "#27694c"); });
          box(-TX, TX, 72, 79, TZ0, TZ1, "#b98a55", "#d9ad77", "#a57a49");
          box(-120, -70, 79, 83, 290, 330, "#f4f4f0", "#ffffff", "#deded8"); box(40, 110, 79, 81, 300, 350, "#3a3d41", "#4a4e53", "#2c2f32");
          [-95, 95].forEach(function (sx) { [[-14, -10], [14, -10], [-14, 10], [14, 10]].forEach(function (l) { line("#2a2c2e", 1.6, P(sx + l[0], 0, 200 + l[1]), P(sx + l[0] * 0.6, 46, 200 + l[1] * 0.6)); }); box(sx - 17, sx + 17, 46, 50, 188, 212, "#3a3d41", "#55595e", "#2c2f32"); });
        }
      }
      ctx.restore();
      ctx.fillStyle = dark ? "rgba(6,10,26,0.5)" : "rgba(0,0,0,0.1)"; ctx.fillRect(0, 0, 320, H);           // kept a little dim, so the wall in front stands out
    }
    // The bar on the right: the track, the red top, the zone with its yellow ends, and where you are now.
    // It is drawn flat on the glass in front of you, so it stays upright however you look at the wall.
    function gauge2d(ctx) {
      var col = api.col, zc = zoneCentre(), zw = zoneHalf();
      ctx.globalAlpha = 0.95; ctx.fillStyle = col.card; ctx.fillRect(GX, GY, GWID, GHT); ctx.globalAlpha = 1;
      ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.strokeRect(GX, GY, GWID, GHT);
      ctx.fillStyle = col.signal; ctx.fillRect(GX, GY, GWID, 5);
      ctx.globalAlpha = g.inZone ? 0.95 : 0.6;
      ctx.fillStyle = col.go; ctx.fillRect(GX, GY + GHT * (1 - (zc + zw * (1 - TAIL))), GWID, GHT * 2 * zw * (1 - TAIL));
      ctx.fillStyle = YELLOW;                                // the half-rate tails at both ends
      ctx.fillRect(GX, GY + GHT * (1 - (zc + zw)), GWID, GHT * zw * TAIL); ctx.fillRect(GX, GY + GHT * (1 - (zc - zw * (1 - TAIL))), GWID, GHT * zw * TAIL);
      ctx.globalAlpha = 1;
      ctx.fillStyle = col.ink; ctx.fillRect(GX - 5, GY + GHT * (1 - g.p) - 2.5, GWID + 10, 5);
    }
    function words(ctx) {
      var cx = WX + WW / 2, cy = WY + WH / 2;
      if (g.screen === "play" && !g.cleared && !g.over && !g.pov) drawHand(ctx);
      if (g.offer) {
        api.plate(ctx, "Time is up: " + broken() + "% broken, " + passMark() + "% needed", cx, cy - 24, "signal");
        tile(ctx, O_BUY, "+" + g.extra + "s for " + EXTRA_COST + " coins", "go", true); tile(ctx, O_STOP, "Stop", "line");
        return;
      }
      if (g.mode === "train" && !g.cleared) trainWords(ctx, cx);
      if (g.cleared && g.mode === "train") {
        drawFeedback(ctx);
        endButtons(ctx);
        if (runReady()) tile(ctx, B_RUN, "Start your official run \u25b6", "go", true);
      }
      else if (g.cleared && g.mode === "gate") { api.big(ctx, "Gate passed: " + g.score + "%", cx, cy); api.plate(ctx, "Level " + (api.level + 2) + " is open", cx, cy + 34, "go"); endButtons(ctx); }
      else if (g.cleared) { api.big(ctx, g.score >= 100 ? "Wall broken" : g.score + "% broken", cx, cy);
        if (g.fined !== undefined) api.plate(ctx, "Lower than before: \u2212" + g.fined + " coins", cx, cy + 34, "signal");
        else api.plate(ctx, g.mode === "form" ? "For fun: no coins" : "+" + g.earned + " coins" + (g.full ? " (wallet full: " + WALLET + ")" : ""), cx, cy + 34, "go"); endButtons(ctx); }
      else if (false) { }
      else if (g.over) { api.plate(ctx, "Time is up: " + broken() + "% broken, " + passMark() + "% needed", cx, cy - 16, "signal"); if (g.mode === "sum") api.plate(ctx, "\u2212" + g.fined + " coins", cx, cy + 18, "signal");
        if (skipOn()) tile(ctx, B_SKIP, "Skip " + (g.mode === "gate" ? "the gate check" : "this level") + ": " + SKIP_COST + " coins", shop.coins >= SKIP_COST ? "go" : "line", true);
        else if (g.skipped) api.plate(ctx, "Skipped: level " + (api.level + 2) + " is open \u27a1\ufe0f", cx, cy + 20, "go");
        endButtons(ctx); }
      else if (g.noteT > 0) api.plate(ctx, g.note, cx, cy, "signal");
      else if (!g.started && g.screen === "play" && !g.infoOpen) api.plate(ctx, g.mode === "gate" ? "Gate check: the zone jumps" : "Press and hold to push", cx, cy, "ink");
    }

    return {
      state: g,
      zone: zoneCentre, zoneHalf: zoneHalf, passMark: passMark, prize: prize,
      view: function () { return { three: !!g.pov }; },
      destroy: function () { clearTimeout(window.WALL_AIR_T); window.WALL_AIR_T = setTimeout(function () { if (window.Sfx && window.Sfx.ambient) window.Sfx.ambient(null); }, 400); },      // the snow sound stops when you leave (not between levels)

      shop: shop, buttons: { B_RUN: B_RUN, B_BREAK: B_BREAK, B_FREEZE: B_FREEZE, B_SHOP: B_SHOP, rowBox: rowBox, DONE: DONE },
      step: function (dt) {
        if (g.shopNoteT > 0) g.shopNoteT -= dt;
        clearTimeout(window.WALL_AIR_T);                             // winter places have the sound of snow: falling outside on the balcony, muffled from the bedroom
        if (window.Sfx && window.Sfx.ambient) window.Sfx.ambient(shop.bg === "balcony-winter" ? "snow" : (shop.bg === "bedroom-winter" ? "snow-in" : null));
        if (g.screen === "play") handStep(dt);
        if ((g.screen === "map" || g.cleared || g.over) && g.noteT > 0) g.noteT -= dt;
        if (g.cleared || g.over || g.offer || g.shopOpen || g.infoOpen || g.pauseOpen || g.screen !== "play") return;     // the home page, the Shop and the rules pause the game
        if (g.started && g.mode !== "train") {             // the clock, unless it is frozen; training has none
          if (g.frozen > 0) g.frozen -= dt; else g.left -= dt;
          if (g.left <= 0) {                               // time is up: 80% or more of the bricks broken passes the level
            g.left = 0;
            if (broken() >= passMark()) finish();
            else if (g.extra > 0 && !g.bought && shop.coins >= EXTRA_COST) { g.offer = true; g.holding = false; sfx("tap"); }     // hard: the last fifth of the time can be bought
            else {
              g.over = true; g.holding = false; sfx("whoosh");
              if (g.mode === "sum") { fine(); rec().was[api.level] = accOf(api.level); rec().acc[api.level] = broken(); sumDone(); keep(); }
              if (g.mode === "gate" && regateDue(api.level)) gateKeep();      // a redone gate check counts even when it falls short     // a failed counted redo: the new score stays and it costs coins
            }
            return;
          }
        }
        // The zone drifts up and down, faster as the wall weakens.
        var drift = (0.38 + 0.34 * (1 - g.strength / 100)) * (1 + 0.02 * EXTRA);      // a calm glide, not a bounce
        g.ph1 += drift * dt; g.ph2 += 1.6 * drift * dt;
        if (g.mode === "gate") {                           // the gate check: the zone hops to a new place every couple of seconds
          g.hopT -= dt;
          if (g.hopT <= 0) { g.hopT = 2.2; var to = 0.18 + Math.random() * 0.6; g.hopTo = Math.abs(to - g.hopTo) < 0.2 ? (to + 0.3) % 0.6 + 0.18 : to; }
          g.gc += (g.hopTo - g.gc) * Math.min(1, dt * 7);
        }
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
        // The two ends of the zone are yellow tails: still inside, but bricks break at half the rate there.
        g.inTail = g.inZone && Math.abs(g.p - zoneCentre()) > zoneHalf() * (1 - TAIL);
        if (g.inZone) g.strength -= DAMAGE * (g.inTail ? 0.5 : 1) / g.blocks * 100 * dt;
        else g.strength = Math.min(100, g.strength + REPAIR / g.blocks * 100 * dt);
        // A brick breaking off cracks; one coming back makes a soft knock.
        var standing = Math.ceil(g.strength / 100 * g.blocks - 1e-9);
        if (standing < g.standing) sfx(standing === 0 ? "crumble" : "crack"); else if (standing > g.standing) sfx("rebuild");
        g.standing = standing;
        if (g.noteT > 0) g.noteT -= dt;
        if (g.mode === "train") { trainStep(dt); return; }
        if (g.strength <= 0) { g.strength = 0; finish(); }
      },

      draw: function (ctx) {
        var onPlay = g.screen === "play", bob = onPlay && g.walking && !api.reduceMotion ? Math.sin(Date.now() / 70) * 1.5 : 0;
        g.pov = drawPov(ctx);
        if (!g.pov) { var room0 = api.side ? api.side() : 0; window.Only3D.notice(ctx, -room0, 0, 320 + 2 * room0, H, "pov", api.col.paper, api.col.ink); g.pov = true; }      // no picture this moment: never the old flat drawing
        if (g.pov) {
          if (onPlay) gauge2d(ctx);
          words(ctx); topBar(ctx); if (g.shopOpen) drawShop(ctx); return;
        }
        // No 3D on this device: the flat drawing of the room and the wall.
        g.scenery = shop.bg !== "plain";
        if (g.scenery) room(ctx, shop.bg, onPlay ? (g.spot || 0) * WALK : 0, bob, !!(window.Stage3D && window.Stage3D.dark()));
        var col = api.col, gap = 3;
        var ox = WX + (WW - g.cols * BS) / 2 - viewShift(), oy = WY + (WH - g.rows * BS) / 2;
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

        gauge2d(ctx);

        words(ctx); topBar(ctx); if (g.shopOpen) drawShop(ctx);
      },

      down: function (pos) {
        if (g.shopOpen) { shopTap(pos); return; }
        if (g.infoOpen) { if (hit(pos, DONE)) { g.infoOpen = false; sfx("tap"); } else g.drag = pos.y; return; }
        if (g.screen === "home") {
          if (g.handNote) { g.handNote = false; sfx("tap"); }      // any tap closes the note about the Hand button
          else if (hit(pos, B_SHOP)) { g.shopOpen = true; sfx("tap"); }
          else if (hit(pos, B_INFO_HOME)) { g.infoOpen = true; g.infoY = 0; sfx("tap"); }
          else if (hit(pos, B_HAND_INFO)) { g.handNote = true; sfx("tap"); }
          else if (hit(pos, B_HAND)) { shop.hand = shop.hand === "left" ? "right" : "left"; keep(); sfx("tap"); }
          else if (Math.pow(pos.x - PLAY.x, 2) + Math.pow(pos.y - PLAY.y, 2) < Math.pow(PLAY.r + 8, 2)) { g.screen = "modes"; sfx("confirm"); }
          return;
        }
        if (g.screen === "modes") { modesTap(pos); return; }
        if (g.screen === "map") { mapTap(pos); return; }
        if (g.offer) { offerTap(pos); return; }
        if (runReady() && hit(pos, B_RUN)) { sfx("confirm"); runTap(api.level); return; }      // training done: the run is open at once
        if (g.cleared || g.over) { endTap(pos); return; }    // the round is over: only the three round buttons do anything
        if (g.pauseOpen) { pauseTap(pos); return; }
        if (hit(pos, B_BACK)) { g.pauseOpen = true; letGo(); sfx("tap"); return; }
        if (hit(pos, B_INFO)) { g.infoOpen = true; g.infoY = 0; g.holding = false; sfx("tap"); return; }
        if (hit(pos, B_BREAK)) { useBreak(); return; }
        if (hit(pos, B_FREEZE)) { useFreeze(); return; }
        if (pos.y < TOP) return;
        handAim(pos); press();
      },
      move: function (pos) { if (g.holding && g.screen === "play" && !g.infoOpen) handAim(pos); if (g.infoOpen && g.drag !== null) { g.infoY = Math.max(0, Math.min(g.infoMax, g.infoY - (pos.y - g.drag))); g.drag = pos.y; } },
      up: function () { g.drag = null; letGo(); },
      cancel: function () { g.drag = null; g.walkKey = 0; letGo(); },
      key: function (key, isDown, e) {
        if (g.shopOpen) { if (isDown && (key === "Escape" || key === "Enter")) g.shopOpen = false; return true; }
        if (g.infoOpen) {
          if (isDown && (key === "ArrowDown" || key === "ArrowUp" || key === "PageDown" || key === "PageUp" || key === " ")) g.infoY = Math.max(0, Math.min(g.infoMax, g.infoY + (key === "ArrowUp" || key === "PageUp" ? -40 : 40)));
          else if (isDown && (!e || !e.repeat)) g.infoOpen = false;
          return true;
        }
        if (isDown && (key === "i" || key === "I")) { g.infoOpen = true; g.infoY = 0; g.holding = false; return true; }
        if (g.screen === "home") { if (isDown && (key === " " || key === "Enter") && (!e || !e.repeat)) { g.screen = "modes"; sfx("confirm"); } return key === " " || key === "Enter"; }
        if (g.screen === "map") { if (isDown && key === "Escape") { if (g.buy >= 0) g.buy = -1; else if (g.choice >= 0) g.choice = -1; else g.screen = "modes"; } return true; }
        if (g.screen === "modes") { if (isDown && key === "Escape") g.screen = "home"; return true; }
        if (key === "a" || key === "A" || key === "d" || key === "D" || key === "ArrowLeft" || key === "ArrowRight") {      // walk along the wall
          var wd = key === "a" || key === "A" || key === "ArrowLeft" ? -1 : 1;
          if (isDown) g.walkKey = wd; else if (g.walkKey === wd) g.walkKey = 0;
          return true;
        }
        if (isDown && (key === "b" || key === "B")) { if (!e || !e.repeat) useBreak(); return true; }
        if (isDown && (key === "f" || key === "F")) { if (!e || !e.repeat) useFreeze(); return true; }
        if (g.over && (key === "s" || key === "S") && skipOn()) { if (isDown && (!e || !e.repeat)) skip(); return true; }      // S: pay to skip
        if (g.over) { if (isDown && (!e || !e.repeat)) { if (g.mode !== "sum") WALL_NEXT = { mode: g.mode }; api.restart(); } return true; }
        if (key !== " " && key !== "Enter") return false;
        if (!isDown) letGo();
        else if (!e || !e.repeat) press();
        return true;
      },
      status: function () {
        if (g.over && skipOn()) return ["Time is up", "Play again, or skip for " + SKIP_COST + " coins (S)"];
        if (g.over) return ["Time is up", "Home, play again or next level"];
        if (g.screen === "home") return ["Tap play to start", shop.coins + " coins"];
        if (g.screen === "map") return ["Choose a level", "Passed levels show your accuracy"];
        if (g.mode === "train") return ["Training: step " + Math.min(4, (g.tStep || 0) + 1) + " of 4", "No time limit"];
        return [broken() + "% of the bricks broken (" + passMark() + "% passes)", Math.ceil(g.left) + "s left of " + g.limit + "s"];
      }
    };
  }
});
