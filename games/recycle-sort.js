// Game 4: Recycle sort.
// You stand in a recycling centre. A fetching machine in the middle brings out one piece of
// rubbish at a time. Walk to it, pick the item up, carry it to the right one of ten labelled
// bins and drop it in. Everything must be binned before the clock runs out. A wrong bin keeps
// the item and tells you where it belonged; three wrong bins end the level. The levels never end.
// Blue, yellow and brown are Hong Kong's paper, metal and plastic bin colours. The other
// seven colours are this game's own choice.
var RECYCLE_NEXT = null;                                 // set by the round buttons: start playing at once
(window.WALL_GAMES = window.WALL_GAMES || []).push({
  id: "recycle-sort",
  name: "Recycle sort",
  tagline: "Walk the recycling centre and bin everything before the clock runs out.",
  how: "Tap the play button to start. You are standing in a recycling centre, looking at a fetching machine with five labelled bins on each side of it. The machine brings out one item at a time. Tap the machine to walk over and pick the item up, then tap the bin it belongs in to carry it there and drop it. Tap the floor to walk without doing anything. The four arrow buttons under the picture do the same job, and so do the arrow keys: left and right walk, down picks the item up when you are at the machine, and up puts it in the bin you are standing in front of, which has a dashed white frame. The number keys 1 to 9 and 0 choose a bin and M or Space chooses the machine. The ten bins are paper, metal, plastic, glass, cartons, food waste, batteries, electricals, lamps and other waste. Everything must be sorted before the time at the top runs out. A wrong bin still takes the item: it counts as one wrong, you are told which bin it should have gone in, and you carry on with the next item. Three wrong bins and the level is over. Each level has more items and less time for each one, and the levels never end. The i button shows the rules, and the back arrow leaves the level.",
  width: 320,
  height: 370,
  wide: true,                                          // in an expanded window the picture may be made wider than the game: see fitCanvas on the page
  pad: { left: "walk left", up: "put in bin", down: "pick up", right: "walk right" },      // four arrow buttons under the picture
  padOver: true,                                       // in an expanded window they may lie over the bottom edge of the picture: it is only floor there
  playAfterWin: true, ownButtons: true,                                    // the round buttons still work after a win
  icon: {
    bg: "#1c8fa3",
    svg: '<g fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"><path d="M24 9a15 15 0 0 1 13 7.5"/><path d="M24 9a15 15 0 0 1 13 7.5" transform="rotate(120 24 24)"/><path d="M24 9a15 15 0 0 1 13 7.5" transform="rotate(240 24 24)"/></g><g fill="#fff"><path d="M40.5 9.5l-1 10-8.5-4z"/><path d="M40.5 9.5l-1 10-8.5-4z" transform="rotate(120 24 24)"/><path d="M40.5 9.5l-1 10-8.5-4z" transform="rotate(240 24 24)"/></g>'
  },

  create: function (api) {
    var W = 320;
    var BINS = [
      { key: "paper",   label: "Paper",       colour: "#2f6fc4", text: "#ffffff" },
      { key: "metal",   label: "Metal",       colour: "#e0b21c", text: "#1b1b1b" },
      { key: "plastic", label: "Plastic",     colour: "#8a5a35", text: "#ffffff" },
      { key: "glass",   label: "Glass",       colour: "#2f8f5b", text: "#ffffff" },
      { key: "carton",  label: "Cartons",     colour: "#e58a3a", text: "#1b1b1b" },
      { key: "food",    label: "Food waste",  colour: "#a9c24a", text: "#1b1b1b" },
      { key: "battery", label: "Batteries",   colour: "#c43d3d", text: "#ffffff" },
      { key: "electric",label: "Electricals", colour: "#6b4fa8", text: "#ffffff" },
      { key: "lamp",    label: "Lamps",       colour: "#1c8fa3", text: "#ffffff" },
      { key: "other",   label: "Other waste", colour: "#6b7480", text: "#ffffff" }
    ];
    // hard: true marks the tricky ones, which only appear from level 2.
    // Each name says what the thing is made of, so the right bin can be worked out.
    // tip: why the item belongs where it does (kept for reference; a wrong bin now names the right bin for every item).
    var ITEMS = [
      { n: "Newspaper",         e: "\uD83D\uDCF0", bin: "paper" },
      { n: "Cardboard box",     e: "\uD83D\uDCE6", bin: "paper" },
      { n: "Paper envelope",          e: "\u2709\uFE0F", bin: "paper" },
      { n: "Paperback book",          e: "\uD83D\uDCD6", bin: "paper" },
      { n: "Aluminium drink can",         e: "\uD83E\uDD6B", bin: "metal" },
      { n: "Metal frying pan",        e: "\uD83C\uDF73", bin: "metal" },
      { n: "Metal spoon",       e: "\uD83E\uDD44", bin: "metal" },
      { n: "Metal keys",          e: "\uD83D\uDD11", bin: "metal" },
      { n: "Plastic shampoo bottle",    e: "\uD83E\uDDF4", bin: "plastic" },
      { n: "Plastic cup",       e: "\uD83E\uDD64", bin: "plastic" },
      { n: "Plastic bucket",    e: "\uD83E\uDEA3", bin: "plastic" },
      { n: "Glass bottle",      e: "\uD83C\uDF7E", bin: "glass" },
      { n: "Glass jam jar",           e: "\uD83C\uDF6F", bin: "glass" },
      { n: "Juice carton",      e: "\uD83E\uDDC3", bin: "carton", tip: "A drink carton has its own bin: cartons" },
      { n: "Milk carton",       e: "\uD83E\uDD5B", bin: "carton", tip: "A drink carton has its own bin: cartons" },
      { n: "Banana peel",       e: "\uD83C\uDF4C", bin: "food" },
      { n: "Apple core",        e: "\uD83C\uDF4E", bin: "food" },
      { n: "Fish bones",        e: "\uD83D\uDC1F", bin: "food" },
      { n: "Leftover rice",     e: "\uD83C\uDF5A", bin: "food" },
      { n: "Rechargeable battery", e: "\uD83D\uDD0B", bin: "battery" },
      { n: "Old mobile phone",         e: "\uD83D\uDCF1", bin: "electric" },
      { n: "Old laptop",        e: "\uD83D\uDCBB", bin: "electric" },
      { n: "Broken headphones", e: "\uD83C\uDFA7", bin: "electric" },
      { n: "Old light bulb",        e: "\uD83D\uDCA1", bin: "lamp" },
      { n: "Used tissue",       e: "\uD83E\uDDFB", bin: "other", tip: "Used tissue can't be recycled", hard: true },
      { n: "Greasy pizza box",  e: "\uD83C\uDF55", bin: "other", tip: "Grease spoils paper: other waste", hard: true },
      { n: "Broken ceramic mug",        e: "\u2615",       bin: "other", tip: "Ceramics are not glass: other waste", hard: true },
      { n: "Dirty takeaway box", e: "\uD83E\uDD61", bin: "other", tip: "Food-soiled boxes can't be recycled", hard: true }
    ];
    // More items each level (up to 14) and less time for each one (down to 6 seconds).
    var COUNT = Math.min(14, 5 + api.level), PER_ITEM = Math.max(6, 10 - 0.25 * api.level), LIMIT = Math.round(COUNT * PER_ITEM);
    var pool = ITEMS.filter(function (it) { return api.level > 0 || !it.hard; });
    var queue = [];
    while (queue.length < COUNT) {
      var batch = pool.slice();
      for (var j = batch.length - 1; j > 0; j--) { var k = api.rand(j + 1), t = batch[j]; batch[j] = batch[k]; batch[k] = t; }   // shuffle
      if (queue.length && batch[0] === queue[queue.length - 1]) batch.push(batch.shift());
      queue = queue.concat(batch);
    }
    var H = 370, FLOOR = 200, BASE = 272, SPEED = 260, MAX_WRONG = 3, FETCH = 1.0;
    var SAMPLE = { paper: "\uD83D\uDCF0", metal: "\uD83E\uDD6B", plastic: "\uD83E\uDDF4", glass: "\uD83C\uDF7E", carton: "\uD83E\uDDC3", food: "\uD83C\uDF4E", battery: "\uD83D\uDD0B", electric: "\uD83D\uDD0C", lamp: "\uD83D\uDCA1", other: "\uD83D\uDDD1\uFE0F" };
    var EMOJI = "px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif", FONT = "px 'Atkinson Hyperlegible', Arial, sans-serif";
    function binX(i) { return i < 5 ? -520 + i * 100 : 120 + (i - 5) * 100; }     // five bins each side of the machine, which stands at 0
    function sideRoom() { return api.side ? api.side() : 0; }                     // in an expanded window the picture is wider than the game: this much more on each side
    // The hall as a real 3D place (see recycle-3d.js). False if this device cannot draw it: then the flat drawing below is used.
    var dropN = 0;
    function draw3d(ctx) {
      var view = window.Recycle3D ? window.Recycle3D.get(BINS.map(function (b) { return { label: b.label, colour: b.colour, text: b.text, sample: SAMPLE[b.key] }; }), binX) : null;
      if (!view) return false;
      var f = g.screen === "play" && !g.done && !g.over ? facing() : null;
      return view.draw(ctx, {
        px: g.px, walkT: g.walk ? g.walkT : 0, hold: g.screen === "play" ? g.hold : null, tray: trayItem(), fetch: Math.max(0, g.fetch) / FETCH,
        facing: f && f.kind === "bin" ? f.i : -1, flash: g.flashT > 0 ? g.flash : -1, drop: g.drop,
        dark: !!(window.Stage3D && window.Stage3D.dark()), reduce: api.reduceMotion
      });
    }
    var g = {
      screen: RECYCLE_NEXT ? "play" : "home", info: false,
      queue: queue.slice(0, COUNT), sorted: 0, mistakes: 0, tray: 0, fetch: FETCH, hold: null,
      px: 0, target: null, intent: null, walk: 0, keyDir: 0,
      left: LIMIT, flash: -1, flashT: 0, bad: -1, note: "", noteT: 0,
      started: false, done: false, over: ""
    };
    RECYCLE_NEXT = null;
    function labelOf(key) { for (var i = 0; i < BINS.length; i++) if (BINS[i].key === key) return BINS[i].label; return ""; }
    function sfx(name) { if (window.Sfx) window.Sfx.play(name); }
    function begin() { if (!g.started) { g.started = true; api.start(); } }
    function trayItem() { return g.tray >= 0 && g.tray < g.queue.length ? g.queue[g.tray] : null; }
    function pickUp() {
      if (g.hold) { say("Your hands are full: bin it first"); return; }
      if (!trayItem()) { say("The machine is empty"); return; }
      if (g.fetch > 0) { say("Wait: the machine is still fetching"); return; }
      g.hold = trayItem(); g.tray++; g.fetch = FETCH; sfx("tap");          // and the machine goes for the next one
    }
    function say(text) { g.note = text; g.noteT = 2.4; }
    function dropInto(i) {
      if (!g.hold) { say("Pick an item up from the machine first"); return; }
      var it = g.hold; g.hold = null;                      // right or wrong, the item goes into the bin and you move on
      g.drop = { i: i, e: it.e, n: ++dropN };
      if (BINS[i].key === it.bin) { g.sorted++; g.flash = i; g.flashT = 0.5; g.bad = -1; g.noteT = 0; sfx(BINS[i].key); }
      else {
        g.mistakes++; g.bad = i; g.flash = binOf(it.bin); g.flashT = 3.2; sfx("buzz");      // the wrong bin shows red, the right one green
        g.note = "Wrong bin. " + it.n + " should go in: " + labelOf(it.bin); g.noteT = 3.2;
        if (g.mistakes >= MAX_WRONG) { g.over = "Three wrong bins"; return; }
      }
      if (g.sorted + g.mistakes >= g.queue.length) { g.done = true; api.win(); }
    }
    function binOf(key) { for (var i = 0; i < BINS.length; i++) if (BINS[i].key === key) return i; return -1; }
    // What you are standing in front of: the machine, a bin, or nothing.
    function facing() {
      if (Math.abs(g.px) <= 65) return { kind: "machine" };
      var best = -1, far = 55;
      for (var i = 0; i < BINS.length; i++) if (Math.abs(g.px - binX(i)) <= far) { far = Math.abs(g.px - binX(i)); best = i; }
      return best >= 0 ? { kind: "bin", i: best } : null;
    }
    // The down arrow picks up from the machine and the up arrow puts the item in the bin in front of you.
    function arrow(up) {
      var f = facing();
      if (!up) {
        if (g.hold) { say("Your hands are full: walk to a bin and press \u2B06\uFE0F"); return; }
        if (!f || f.kind !== "machine") { say("Walk to the machine first, then press \u2B07\uFE0F"); return; }
        goTo("machine");
      } else {
        if (!g.hold) { say("Pick an item up at the machine first, with \u2B07\uFE0F"); return; }
        if (!f || f.kind !== "bin") { say("Walk in front of a bin first, then press \u2B06\uFE0F"); return; }
        goTo("bin", f.i);
      }
    }
    function goTo(kind, i) { begin(); g.intent = { kind: kind, i: i }; g.target = kind === "machine" ? 0 : binX(i); }
    function arrive() {
      var it = g.intent; g.intent = null; g.target = null;
      if (!it) return;
      if (it.kind === "machine") pickUp(); else dropInto(it.i);
    }
    // ---- Buttons.
    var B_BACK = { x: 6, y: 5, w: 26, h: 26 }, B_INFO = { x: 288, y: 5, w: 26, h: 26 }, PLAY = { x: 160, y: 190, r: 40 }, H_INFO = { x: 110, y: 262, w: 100, h: 30 };
    var END_Y = 250, END = [{ what: "home", sign: "\uD83C\uDFE0", x: 98 }, { what: "again", sign: "\u21BA", x: 160 }, { what: "next", sign: "\u27A1\uFE0F", x: 222 }];
    function inBox(pos, b) { return pos.x >= b.x - 3 && pos.x <= b.x + b.w + 3 && pos.y >= b.y - 3 && pos.y <= b.y + b.h + 3; }
    function nextOpen() { return g.done || api.level + 1 <= api.top; }
    function endTap(pos) {
      for (var i = 0; i < END.length; i++) {
        var b = END[i];
        if (Math.pow(pos.x - b.x, 2) + Math.pow(pos.y - END_Y, 2) > 26 * 26) continue;
        if (b.what === "home") api.restart();
        else if (b.what === "again") { RECYCLE_NEXT = true; api.restart(); }
        else if (!nextOpen()) say("Level " + (api.level + 2) + " is locked: finish this one first");
        else { RECYCLE_NEXT = true; api.goto(api.level + 1); }
        return;
      }
    }
    function tile(ctx, b, text, key, bold) {
      var col = api.col;
      ctx.globalAlpha = 0.93; ctx.fillStyle = col.card; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.globalAlpha = 1;
      ctx.strokeStyle = col[key || "line"]; ctx.lineWidth = 1.5; ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = col.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = (bold ? "700 " : "400 ") + "13" + FONT;
      ctx.fillText(text, b.x + b.w / 2, b.y + b.h / 2 + 1, b.w - 6); ctx.textBaseline = "alphabetic";
    }
    var RULES = [
      "You are in a recycling centre. The fetching machine in the middle brings out one item at a time.",
      "Tap the machine to walk over and pick the item up.",
      "Tap a bin to carry the item there and drop it in. Every bin shows its name and an example.",
      "Sort everything before the time runs out.",
      "A wrong bin still takes the item: you are told where it should have gone, and you move on. Three wrong bins end the level.",
      "Each level has more items and less time for each one. The levels never end.",
      "Arrows under the picture: left and right walk, down picks up at the machine, up puts the item in the bin in front of you."
    ];
    function drawInfo(ctx) {
      var col = api.col, y = 62;
      ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = col.card; ctx.fillRect(12, 28, 296, 318); ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.strokeRect(12, 28, 296, 318);
      ctx.textAlign = "left"; ctx.fillStyle = col.ink; ctx.font = "700 15" + FONT; ctx.fillText("How to play", 24, 50);
      ctx.font = "12" + FONT;
      RULES.forEach(function (rule) {
        var words = rule.split(" "), line = "\u2022 ";
        words.forEach(function (wd) { if (ctx.measureText(line + wd).width > 268 && line.length > 2) { ctx.fillText(line, 24, y); y += 15; line = "   "; } line += wd + " "; });
        ctx.fillText(line, 24, y); y += 21;
      });
      ctx.fillStyle = col.muted; ctx.textAlign = "center"; ctx.fillText("Tap anywhere to close", 160, 336);
    }
    // ---- The hall, seen from where you stand. Everything slides sideways as you walk.
    function sx(wx) { return 160 + (wx - g.px); }
    function drawHall(ctx) {
      var k, x;
      ctx.fillStyle = "#d9e3e6"; ctx.fillRect(0, 0, W, FLOOR);                 // back wall
      ctx.fillStyle = "#c3d0d4"; ctx.fillRect(0, FLOOR - 26, W, 26);           // its lower band
      ctx.fillStyle = "#9aa7ac"; ctx.fillRect(0, FLOOR, W, H - FLOOR);         // floor
      ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1.5;
      for (k = -9; k <= 9; k++) {                                              // floor lines running towards you
        x = sx(k * 80);
        ctx.beginPath(); ctx.moveTo(160 + (x - 160) * 0.8, FLOOR); ctx.lineTo(160 + (x - 160) * 2.4, H); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(0, 300); ctx.lineTo(W, 300); ctx.stroke();
      for (k = -3; k <= 3; k++) {                                              // windows high on the wall, further away so they slide less
        x = 160 + (k * 190 - g.px) * 0.7;
        ctx.fillStyle = "#b9d7e6"; ctx.fillRect(x - 34, 40, 68, 40); ctx.strokeStyle = "#8fa3ab"; ctx.lineWidth = 2; ctx.strokeRect(x - 34, 40, 68, 40);
        ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, 80); ctx.stroke();
      }
    }
    // The frame round a bin: green for the right one, red for a wrong one, dashed white for the one you would drop into now.
    function binFrame(ctx, i) {
      var x = sx(binX(i)), w = 78, h = 92, top = BASE - h, lit = i === g.flash && g.flashT > 0;
      if (x < -60 - sideRoom() || x > W + 60 + sideRoom()) return;
      if (lit) { ctx.strokeStyle = api.col.go; ctx.lineWidth = 4; ctx.strokeRect(x - w / 2 - 5, top - 3, w + 10, h + 6); }
      else if (i === g.bad && g.flashT > 0) { ctx.strokeStyle = api.col.signal; ctx.lineWidth = 4; ctx.strokeRect(x - w / 2 - 5, top - 3, w + 10, h + 6); }
      else if (g.hold && g.screen === "play" && !g.done && !g.over) {
        var f = facing();
        if (f && f.kind === "bin" && f.i === i) { ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.setLineDash([7, 5]); ctx.strokeRect(x - w / 2 - 5, top - 3, w + 10, h + 6); ctx.setLineDash([]); }
      }
    }
    function drawBin(ctx, i) {
      var b = BINS[i], x = sx(binX(i)), w = 78, h = 92, top = BASE - h;
      if (x < -60 - sideRoom() || x > W + 60 + sideRoom()) return;
      ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.beginPath(); ctx.ellipse(x, BASE + 3, w / 2 + 6, 7, 0, 0, Math.PI * 2); ctx.fill();
      // The sign on the wall above it: what goes in here.
      ctx.fillStyle = b.colour; ctx.fillRect(x - 44, 96, 88, 46); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.strokeRect(x - 44, 96, 88, 46);
      ctx.fillStyle = b.text; ctx.textAlign = "center"; ctx.font = "700 12" + FONT; ctx.fillText(b.label, x + 10, 114, 60);
      ctx.font = "400 10" + FONT; ctx.fillText("bin " + ((i + 1) % 10), x + 10, 130);
      ctx.font = "20" + EMOJI; ctx.fillText(SAMPLE[b.key], x - 28, 127);
      ctx.strokeStyle = "#8fa3ab"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 142); ctx.lineTo(x, top - 8); ctx.stroke();
      // The bin itself.
      ctx.fillStyle = b.colour;
      ctx.beginPath(); ctx.moveTo(x - w / 2, top + 10); ctx.lineTo(x + w / 2, top + 10); ctx.lineTo(x + w / 2 - 7, BASE); ctx.lineTo(x - w / 2 + 7, BASE); ctx.closePath(); ctx.fill();
      ctx.fillRect(x - w / 2 - 3, top, w + 6, 12);                             // lid
      ctx.globalAlpha = 0.28; ctx.fillStyle = "#000000"; ctx.fillRect(x - w / 2 - 3, top + 10, w + 6, 3); ctx.fillRect(x - 20, top + 20, 40, 7); ctx.globalAlpha = 1;
      ctx.fillStyle = b.text; ctx.font = "700 12" + FONT; ctx.fillText(b.label, x, top + 50, w - 14);
      ctx.font = "22" + EMOJI; ctx.fillText(SAMPLE[b.key], x, top + 78);
      binFrame(ctx, i);
    }
    // The name of what is waiting on the machine's tray.
    function trayName(ctx, y) {
      var it = trayItem(), x = sx(0);
      if (it && g.fetch <= FETCH * 0.2 && !g.hold && x > -90 - sideRoom() && x < W + 90 + sideRoom()) api.plate(ctx, it.n, Math.max(70, Math.min(W - 70, x)), y, "ink");
    }
    function drawMachine(ctx) {
      var x = sx(0), it = trayItem(), f = it ? Math.max(0, g.fetch) / FETCH : 0, down = it ? Math.sin(Math.min(1, (1 - f) * 1.25) * Math.PI / 2) : 0;
      if (x < -90 - sideRoom() || x > W + 90 + sideRoom()) return;
      var clawY = 92 + 112 * (g.fetch > 0 ? down : 0);                       // the claw comes down with the item, lets go, and goes back up
      ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.beginPath(); ctx.ellipse(x, BASE + 3, 70, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5c6a70"; ctx.fillRect(x - 58, 60, 9, BASE - 60); ctx.fillRect(x + 49, 60, 9, BASE - 60);       // the two posts
      ctx.fillStyle = "#3f4a4f"; ctx.fillRect(x - 62, 52, 124, 12);                                                   // the beam
      ctx.fillStyle = "#f2b632"; ctx.fillRect(x - 40, 22, 80, 30); ctx.strokeStyle = "#3f4a4f"; ctx.lineWidth = 2; ctx.strokeRect(x - 40, 22, 80, 30);
      ctx.fillStyle = "#1b1b1b"; ctx.textAlign = "center"; ctx.font = "700 11" + FONT; ctx.fillText("FETCHER", x, 41);
      ctx.strokeStyle = "#3f4a4f"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, 64); ctx.lineTo(x, clawY); ctx.stroke();  // the cable
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 15, clawY + 16); ctx.lineTo(x - 11, clawY); ctx.lineTo(x + 11, clawY); ctx.lineTo(x + 15, clawY + 16); ctx.stroke();   // the claw
      ctx.fillStyle = "#3f4a4f"; ctx.fillRect(x - 44, 236, 88, 8); ctx.fillRect(x - 8, 244, 16, BASE - 244);           // the tray on its stand
      if (it) {
        var onTray = g.fetch <= FETCH * 0.2, iy = onTray ? 232 : clawY + 34;
        ctx.font = "34" + EMOJI; ctx.fillStyle = "#1b1b1b"; ctx.fillText(it.e, x, iy);
      }
      trayName(ctx, 176);
    }
    function drawHands(ctx, real) {
      var bob = g.walk ? Math.sin(g.walkT * 11) * 5 : 0, y = H - 34 + bob, skin = "#e8b48c", edge = "#b98360";
      var spread = g.hold ? 44 : 118, lift = g.hold ? 0 : 26;
      if (real) { if (g.hold) api.plate(ctx, "Carrying: " + g.hold.n, 160, H - 86, "ink"); return; }      // in 3D your arms and what you carry are part of the hall
      [-1, 1].forEach(function (side) {                                        // two forearms coming up from the bottom corners
        var hx = 160 + side * spread, hy = y + lift;
        ctx.strokeStyle = edge; ctx.lineWidth = 30; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(160 + side * (spread + 46), H + 30); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.strokeStyle = skin; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(160 + side * (spread + 46), H + 30); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.fillStyle = skin; ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(hx - side * 6, hy - 8, 17, 14, side * 0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
      ctx.lineCap = "butt";
      if (g.hold) {
        ctx.textAlign = "center"; ctx.font = "50" + EMOJI; ctx.fillStyle = "#1b1b1b"; ctx.fillText(g.hold.e, 160, y - 2);
        api.plate(ctx, "Carrying: " + g.hold.n, 160, H - 86 + bob * 0.4, "ink");
      }
    }
    function topBar(ctx) {
      var secs = Math.ceil(g.left), low = secs <= 10;
      tile(ctx, B_BACK, "\u25C0", "line", true);
      tile(ctx, { x: 36, y: 5, w: 62, h: 26 }, secs + "s", low ? "signal" : "line", true);
      tile(ctx, { x: 102, y: 5, w: 92, h: 26 }, (g.queue.length - g.sorted - g.mistakes) + " to sort", "line");
      tile(ctx, { x: 198, y: 5, w: 86, h: 26 }, "Wrong " + g.mistakes + " of " + MAX_WRONG, g.mistakes ? "signal" : "line");
      ctx.fillStyle = "#1f6fd1"; ctx.beginPath(); ctx.arc(B_INFO.x + 13, B_INFO.y + 13, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.font = "italic 700 17px Georgia, serif"; ctx.fillText("i", B_INFO.x + 13, B_INFO.y + 19);
    }
    // A message for the player; a long one is split over two lines so it always fits.
    function noteCard(ctx, y) {
      ctx.font = "700 14" + FONT;
      var cut = g.note.indexOf(". ");
      if (cut < 0 || ctx.measureText(g.note).width <= 290) { api.plate(ctx, g.note, 160, y, "signal"); return; }
      var a = g.note.slice(0, cut + 1), b = g.note.slice(cut + 2), wide = Math.min(308, Math.max(ctx.measureText(a).width, ctx.measureText(b).width) + 20);
      ctx.globalAlpha = 0.95; ctx.fillStyle = api.col.card; ctx.fillRect(160 - wide / 2, y - 18, wide, 44); ctx.globalAlpha = 1;
      ctx.strokeStyle = api.col.signal; ctx.lineWidth = 2; ctx.strokeRect(160 - wide / 2, y - 18, wide, 44);
      ctx.textAlign = "center"; ctx.fillStyle = api.col.signal; ctx.fillText(a, 160, y, wide - 10);
      ctx.fillStyle = api.col.ink; ctx.fillText(b, 160, y + 18, wide - 10);
    }
    function endButtons(ctx) {
      END.forEach(function (b) {
        var shut = b.what === "next" && !nextOpen();
        ctx.globalAlpha = shut ? 0.45 : 1; ctx.fillStyle = api.col.card; ctx.beginPath(); ctx.arc(b.x, END_Y, 22, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = api.col.go; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = api.col.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = (b.what === "again" ? "700 26px" : "20px") + " 'Atkinson Hyperlegible', 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', Arial, sans-serif";
        ctx.fillText(b.sign, b.x, END_Y + 1); ctx.globalAlpha = 1; ctx.textBaseline = "alphabetic";
      });
    }

    return {
      state: g,
      layout: { binX: binX, bins: BINS.map(function (b) { return b.key; }), limit: LIMIT, END: END, END_Y: END_Y, PLAY: PLAY },

      step: function (dt) {
        if (g.flashT > 0) g.flashT -= dt;
        if (g.noteT > 0) g.noteT -= dt;
        if (g.screen !== "play" || g.info || g.done || g.over) return;
        if (g.fetch > 0 && trayItem()) g.fetch -= dt;
        if (g.started) { g.left -= dt; if (g.left <= 0) { g.left = 0; g.over = "Time is up"; g.hold = null; sfx("buzz"); return; } }
        // Walking: towards what you tapped, or the way an arrow key is held.
        var was = g.px;
        if (g.keyDir) { g.target = null; g.intent = null; g.px = api.clamp(g.px + g.keyDir * SPEED * dt, -560, 560); }
        else if (g.target !== null) {
          var d = g.target - g.px, stepBy = SPEED * dt;
          if (Math.abs(d) <= stepBy) { g.px = g.target; arrive(); } else g.px += d > 0 ? stepBy : -stepBy;
        }
        g.walk = g.px !== was; g.walkT = g.walk ? (g.walkT || 0) + dt : 0;
      },

      draw: function (ctx) {
        var col = api.col, real = draw3d(ctx), i;
        if (real) { for (i = 0; i < BINS.length; i++) binFrame(ctx, i); trayName(ctx, 150); }
        else { drawHall(ctx); for (i = 0; i < BINS.length; i++) drawBin(ctx, i); drawMachine(ctx); }
        if (g.screen === "home") {
          ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = col.card; ctx.fillRect(50, 48, 220, 44);
          api.big(ctx, "Recycle sort", 160, 78, "ink");
          api.plate(ctx, "Level " + (api.level + 1) + ": " + COUNT + " items in " + LIMIT + " seconds", 160, 116, "ink");
          ctx.fillStyle = col.go; ctx.beginPath(); ctx.arc(PLAY.x, PLAY.y, PLAY.r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(PLAY.x - 12, PLAY.y - 19); ctx.lineTo(PLAY.x + 21, PLAY.y); ctx.lineTo(PLAY.x - 12, PLAY.y + 19); ctx.closePath(); ctx.fill();
          tile(ctx, H_INFO, "\u2139\uFE0F  Rules", "line", true);
          if (g.info) drawInfo(ctx);
          return;
        }
        drawHands(ctx, real);
        topBar(ctx);
        if (g.done || g.over) {
          ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 34, W, H - 34);
          ctx.fillStyle = col.card; ctx.fillRect(60, 120, 200, 44);
          if (g.done) { api.big(ctx, g.mistakes ? "Level done" : "All sorted", 160, 150, "go"); api.plate(ctx, Math.ceil(g.left) + " seconds to spare, " + g.mistakes + " wrong", 160, 186, "ink"); }
          else { api.big(ctx, "Game over", 160, 150, "signal"); api.plate(ctx, g.over + ": " + g.sorted + " of " + g.queue.length + " sorted right", 160, 186, "ink"); }
          endButtons(ctx);
          if (g.noteT > 0) noteCard(ctx, 300);
        }
        else if (g.noteT > 0) noteCard(ctx, 56);
        else if (!g.started) api.plate(ctx, "Tap the machine to pick up the item", 160, 56, "ink");
        else if (g.hold && !g.walk) api.plate(ctx, "Tap the bin it belongs in", 160, 56, "ink");
        else if (!g.hold && !g.walk && trayItem() && g.fetch <= 0 && Math.abs(g.px) > 60) api.plate(ctx, "Go back to the machine for the next item", 160, 56, "ink");
        if (g.info) drawInfo(ctx);
      },

      down: function (pos) {
        if (g.info) { g.info = false; return; }
        if (g.screen === "home") {
          if (inBox(pos, H_INFO)) g.info = true;
          else if (Math.pow(pos.x - PLAY.x, 2) + Math.pow(pos.y - PLAY.y, 2) < Math.pow(PLAY.r + 8, 2)) { g.screen = "play"; sfx("confirm"); }
          return;
        }
        if (g.done || g.over) { endTap(pos); return; }
        if (inBox(pos, B_BACK)) { api.restart(); return; }
        if (inBox(pos, B_INFO)) { g.info = true; return; }
        if (pos.y < 36) return;
        var wx = g.px + (pos.x - 160), best = -1, far = 46;
        for (var i = 0; i < BINS.length; i++) if (Math.abs(wx - binX(i)) < far) { far = Math.abs(wx - binX(i)); best = i; }
        if (pos.y > BASE + 12) { if (Math.abs(pos.x - 160) > 40) { begin(); g.intent = null; g.target = api.clamp(wx, -560, 560); } return; }   // the floor: walk only. A tap on what you carry does nothing.
        if (Math.abs(wx) < 64) goTo("machine");
        else if (best >= 0 && pos.y >= 90) goTo("bin", best);
        else { begin(); g.intent = null; g.target = api.clamp(wx, -560, 560); }
      },
      up: function () {},
      cancel: function () { g.keyDir = 0; },
      key: function (key, isDown, e) {
        if (g.info) { if (isDown) g.info = false; return true; }
        if (g.screen === "home") { if (isDown && (key === "Enter" || key === " ")) { g.screen = "play"; return true; } return false; }
        if (key === "ArrowLeft" || key === "ArrowRight") { var dir = key === "ArrowLeft" ? -1 : 1; if (isDown) { begin(); g.keyDir = dir; } else if (g.keyDir === dir) g.keyDir = 0; return true; }
        if (!isDown || (e && e.repeat) || g.done || g.over) return false;
        if (key === "ArrowUp" || key === "ArrowDown") { begin(); arrow(key === "ArrowUp"); return true; }
        if (key === "m" || key === "M" || key === " ") { goTo("machine"); return true; }
        if (key.length === 1 && key >= "0" && key <= "9") { goTo("bin", key === "0" ? 9 : Number(key) - 1); return true; }
        return false;
      },
      status: function () {
        if (g.screen === "home") return ["Tap play to start", "Level " + (api.level + 1)];
        if (g.over) return [g.over, "Home, play again or next level"];
        return [g.sorted + " of " + g.queue.length + " sorted right", g.mistakes + " of " + MAX_WRONG + " wrong bins"];
      }
    };
  }
});
