// Game 4: Recycle sort.
// You stand in a recycling centre. In the middle a clear box stands in front of a long black slot
// in the wall, with a red button above it. Press the button and the slot throws the level's rubbish
// out into the box, a few things at a time: a new batch every five seconds. Pick the things up one at a time (you can carry three), carry them
// to the right ones of ten labelled bins and drop them in. Everything must be binned before the clock runs out. A wrong bin keeps
// the item and tells you where it belonged; three wrong bins end the level. The levels never end.
// Blue, yellow and brown are Hong Kong's paper, metal and plastic bin colours. The other
// seven colours are this game's own choice.
var RECYCLE_NEXT = null;                                 // set by the round buttons: start playing at once
(window.WALL_GAMES = window.WALL_GAMES || []).push({
  id: "recycle-sort",
  name: "Recycle sort",
  tagline: "Walk the recycling centre and bin everything before the clock runs out.",
  how: "Tap the play button to start. You are standing in a recycling centre. In the middle a clear box stands in front of a long black slot in the wall, with a big red button above it, and there are five labelled bins on each side. Tap the red button to start the level: with a boom and a bang the slot throws the first three things out into the clear box, and the clock starts. A new batch of three is thrown out every five seconds (sooner if the box is empty) until everything for the level is out. Tap the box to walk over and pick one thing up; tap a thing in the box to take that one. Each tap takes one more, and you can carry up to three at a time. Then tap the bin a thing belongs in to carry it there and drop it. When you carry more than one, the bigger one with the white ring goes into the bin next: tap another thing in your hands, or press C, to choose that one instead. Tap the floor to walk without doing anything. The four arrow buttons under the picture do the same job, and so do the arrow keys: left and right walk, down presses the red button and then picks things up when you are at the box, and up puts a thing in the bin you are standing in front of, which has a dashed white frame. The number keys 1 to 9 and 0 choose a bin and M or Space chooses the box. The ten bins are paper, metal, plastic, glass, cartons, food waste, batteries, electricals, lamps and other waste. Everything must be sorted before the time at the top runs out. A wrong bin still takes the thing: it counts as one wrong, you are told which bin it should have gone in, and you carry on. Three wrong bins and the level is over. Each level has more items and less time for each one, and the levels never end. The i button shows the rules, and the back arrow leaves the level.",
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
    var H = 370, FLOOR = 200, BASE = 272, SPEED = 260, MAX_WRONG = 3, MAX_HOLD = 3;
    var BOX_Y0 = 40, BOX_Y1 = 110, SLOT_Y = 133, BTN_Y = 219;      // the clear box (bottom and top), the slot in the wall and the red button: heights above the floor
    var BATCH = 3, EVERY = 5;                              // how many things the slot throws out at a time, and how many seconds between batches
    function spots(n) { return n <= 1 ? [0] : (n === 2 ? [-6.5, 6.5] : [-11.5, 0, 11.5]); }      // how far left or right of the middle each thing in your hands is held
    function heldSpot(k) { return { x: 160 + spots(g.hold.length)[k] * 3.84, y: 333 }; }       // and where that is on the picture
    var SAMPLE = { paper: "\uD83D\uDCF0", metal: "\uD83E\uDD6B", plastic: "\uD83E\uDDF4", glass: "\uD83C\uDF7E", carton: "\uD83E\uDDC3", food: "\uD83C\uDF4E", battery: "\uD83D\uDD0B", electric: "\uD83D\uDD0C", lamp: "\uD83D\uDCA1", other: "\uD83D\uDDD1\uFE0F" };
    var EMOJI = "px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif", FONT = "px 'Atkinson Hyperlegible', Arial, sans-serif";
    function binX(i) { return i < 5 ? -520 + i * 100 : 120 + (i - 5) * 100; }     // five bins each side of the machine, which stands at 0
    function sideRoom() { return api.side ? api.side() : 0; }                     // in an expanded window the picture is wider than the game: this much more on each side
    // The hall as a real 3D place (see recycle-3d.js). False if this device cannot draw it: then the flat drawing below is used.
    var dropN = 0, view3 = null;
    function draw3d(ctx) {
      // 3D only (see only-3d.js): if the view cannot be had or fails, it is thrown away and built again shortly.
      var O3 = window.Only3D, view = window.Recycle3D && O3.canTry("recycle") ? window.Recycle3D.get(BINS.map(function (b) { return { label: b.label, colour: b.colour, text: b.text, sample: SAMPLE[b.key] }; }), binX) : null;
      view3 = null;
      if (!view) { if (O3.canTry("recycle")) O3.fail("recycle", window.Recycle3D && window.Recycle3D.reset); return false; }
      var f = g.screen === "play" && !g.done && !g.over ? facing() : null, playing = g.screen === "play";
      var ok = view.draw(ctx, {
        px: g.px, walkT: g.walk ? g.walkT : 0, hold: playing ? g.hold : [], sel: g.sel, spots: spots(g.hold.length),
        box: boxItems().map(function (b) { return { e: b.it.e, x: b.x, y: b.y, back: 1 - b.out }; }), poured: g.poured, pouring: pouring(), more: toCome(), boom: g.boom > 0, press: g.press > 0,
        facing: f && f.kind === "bin" ? f.i : -1, flash: g.flashT > 0 ? g.flash : -1, drop: g.drop,
        dark: !!(window.Stage3D && window.Stage3D.dark()), reduce: api.reduceMotion
      });
      if (ok) { view3 = view; O3.good("recycle"); } else O3.fail("recycle", window.Recycle3D.reset);
      return ok;
    }
    // Where a point of the dispenser (so far across the hall, so far up from the floor) shows on the picture.
    function spot(x, y) { return view3 ? view3.toScreen(x, y, -30) : { x: sx(x), y: BASE - y }; }
    var g = {
      screen: RECYCLE_NEXT ? "play" : "home", info: false,
      queue: queue.slice(0, COUNT), sorted: 0, mistakes: 0,
      poured: false, press: 0, box: [],                    // the red button has been pressed, how much longer it stays in, and what is in the clear box
      hold: [], sel: 0,                                    // what you carry (up to three), and which of them goes into a bin next
      px: 0, target: null, intent: null, walk: 0, keyDir: 0,
      left: LIMIT, flash: -1, flashT: 0, bad: -1, note: "", noteT: 0,
      started: false, done: false, over: ""
    };
    RECYCLE_NEXT = null;
    function labelOf(key) { for (var i = 0; i < BINS.length; i++) if (BINS[i].key === key) return BINS[i].label; return ""; }
    function sfx(name) { if (window.Sfx) window.Sfx.play(name); }
    function begin() { if (!g.started) { g.started = true; api.start(); } }
    // ---- The dispenser. Pressing the red button pours everything for the level into the clear box, and starts the clock.
    function press() {
      if (g.poured) { say(toCome() ? "More is coming: a new batch every " + EVERY + " seconds" : "Everything is out already"); return; }
      begin(); g.poured = true; g.press = 0.3; g.next = 0; g.batchT = 0.25; sfx("confirm");
    }
    function toCome() { return g.queue.length - (g.next || 0); }      // how many things the slot has still to throw out
    function release() {                                   // boom, bang: the slot throws the next few things straight out into the box
      var counts = [0, 0, 0, 0, 0], k, c;
      g.box.forEach(function (b) { counts[b.col]++; });
      for (k = 0; k < BATCH && g.next < g.queue.length; k++) {
        var low = Math.min.apply(null, counts), free = [];
        for (c = 0; c < 5; c++) if (counts[c] === low) free.push(c);
        var col = free[api.rand(free.length)]; counts[col]++;      // each lands where the heap is lowest
        g.box.push({ it: g.queue[g.next++], col: col, jx: api.rand(7) - 3, x: (col - 2) * 23 + api.rand(25) - 12, y: SLOT_Y, vy: 60 + api.rand(80), wait: k * 0.09, out: api.reduceMotion ? 1 : 0, still: false });
      }
      g.batchT = EVERY; g.boom = 0.4; sfx("boom");
    }
    function boxItems() { return g.box.filter(function (b) { return b.wait <= 0; }); }      // what the slot has thrown out so far
    function pouring() { return g.box.some(function (b) { return !b.still; }); }
    function settle(dt) {                                  // things fall to the bottom of the box, or onto what lies under them
      var stack = [0, 0, 0, 0, 0];
      g.box.forEach(function (b) {
        var tx = (b.col - 2) * 23 + b.jx, ty = BOX_Y0 + 17 + stack[b.col] * 20; stack[b.col]++;
        if (b.wait > 0) { b.wait -= dt; return; }
        b.out = Math.min(1, b.out + dt / 0.32);              // out: how far it has come from the wall to the box, 0 to 1
        b.x += (tx - b.x) * Math.min(1, dt * 6);
        if (b.y > ty || b.vy > 0) {
          b.vy -= 900 * dt; b.y += b.vy * dt;
          if (b.y <= ty) { b.y = ty; b.vy = b.vy < -150 && !api.reduceMotion ? -b.vy * 0.22 : 0; if (!b.landed) { b.landed = true; sfx("tick"); } }
        } else { b.y = ty; b.vy = 0; }
        b.still = b.y === ty && b.vy === 0;
      });
    }
    function topOne() {                                    // the thing the down arrow takes: the one lying highest
      var best = null;
      boxItems().forEach(function (b) { if (!best || b.y >= best.y - 0.5) best = b; });
      return best;
    }
    var tipGiven = false;
    function pickUp(entry) {
      if (!g.poured) { say("Press the red button first"); return; }
      if (g.hold.length >= MAX_HOLD) { say("Your hands are full: three is the most you can carry"); return; }
      if (!g.box.length) { say(toCome() ? "Nothing in the box yet: the next batch is coming" : "The box is empty"); return; }
      if (!entry || g.box.indexOf(entry) < 0 || entry.wait > 0) entry = topOne();
      if (!entry) { say("Wait: the things are still coming out"); return; }
      g.box.splice(g.box.indexOf(entry), 1); g.hold.push(entry.it); g.sel = g.hold.length - 1; sfx("tap");
      if (g.hold.length === 2 && !tipGiven) { tipGiven = true; g.note = "The one with the ring goes in next. Tap another to choose it"; g.noteT = 4; }
    }
    function say(text) { g.note = text; g.noteT = 2.4; }
    function dropInto(i) {
      if (!g.hold.length) { say(g.poured ? "Pick something up from the clear box first" : "Press the red button first"); return; }
      var k = Math.min(g.sel, g.hold.length - 1), dx = spots(g.hold.length)[k], it = g.hold.splice(k, 1)[0];      // right or wrong, the thing goes into the bin and you move on
      g.sel = Math.max(0, g.hold.length - 1);
      g.drop = { i: i, e: it.e, n: ++dropN, dx: dx };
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
    // The down arrow presses the red button and then picks up from the box; the up arrow puts a thing in the bin in front of you.
    function arrow(up) {
      var f = facing();
      if (!up) {
        if (g.hold.length >= MAX_HOLD) { say("Your hands are full: walk to a bin and press \u2B06\uFE0F"); return; }
        if (!f || f.kind !== "machine") { say("Walk to the clear box first, then press \u2B07\uFE0F"); return; }
        goTo(g.poured ? "box" : "button");
      } else {
        if (!g.hold.length) { say(g.poured ? "Pick something up at the clear box first, with \u2B07\uFE0F" : "Press the red button first, with \u2B07\uFE0F"); return; }
        if (!f || f.kind !== "bin") { say("Walk in front of a bin first, then press \u2B06\uFE0F"); return; }
        goTo("bin", f.i);
      }
    }
    function goTo(kind, i) { g.intent = { kind: kind, i: i }; g.target = kind === "bin" ? binX(i) : 0; }      // i: the bin, or the thing in the box
    function arrive() {
      var it = g.intent; g.intent = null; g.target = null;
      if (!it) return;
      if (it.kind === "button") press(); else if (it.kind === "box") pickUp(it.i); else dropInto(it.i);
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
      "In the middle of the hall a clear box stands in front of a long black slot in the wall.",
      "Tap the red button above it: the slot throws three things out into the box and the clock starts. A new batch comes every 5 seconds.",
      "Tap the box to pick one thing up. Each tap takes one more: you can carry three.",
      "Tap a bin to walk there and put a thing in. The one with the ring goes in next: tap another in your hands to choose it.",
      "Sort everything before the time runs out.",
      "A wrong bin still takes the thing and tells you where it belonged. Three wrong bins end the level.",
      "Arrows: left and right walk, down presses the button and picks up, up puts a thing in the bin in front of you."
    ];
    function drawInfo(ctx) {
      var col = api.col, y = 60;
      ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = col.card; ctx.fillRect(12, 28, 296, 318); ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.strokeRect(12, 28, 296, 318);
      ctx.textAlign = "left"; ctx.fillStyle = col.ink; ctx.font = "700 15" + FONT; ctx.fillText("How to play", 24, 50);
      ctx.font = "12" + FONT;
      RULES.forEach(function (rule) {
        var words = rule.split(" "), line = "\u2022 ";
        words.forEach(function (wd) { if (ctx.measureText(line + wd).width > 268 && line.length > 2) { ctx.fillText(line, 24, y); y += 15; line = "   "; } line += wd + " "; });
        ctx.fillText(line, 24, y); y += 19;
      });
      ctx.fillStyle = col.muted; ctx.textAlign = "center"; ctx.fillText("Tap anywhere to close", 160, 339);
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
      else if (g.hold.length && g.screen === "play" && !g.done && !g.over) {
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
    // What the down arrow would take now: a ring round it, and its name above the box.
    function nextMark(ctx) {
      var f = facing(), b = g.screen === "play" && !g.done && !g.over && g.poured && g.hold.length < MAX_HOLD && f && f.kind === "machine" && !g.walk ? topOne() : null;
      if (!b) return;
      var at = spot(b.x, b.y), top = spot(0, BOX_Y1 + 13);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(at.x, at.y, 17, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      if (g.noteT <= 0) api.plate(ctx, "Next: " + b.it.n, Math.max(80, Math.min(W - 80, top.x)), top.y, "ink");
    }
    // The dispenser, in the flat drawing: the slot in the wall, the clear box in front of it and the red button.
    function drawDispenser(ctx) {
      var x = sx(0), k;
      if (x < -100 - sideRoom() || x > W + 100 + sideRoom()) return;
      ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.beginPath(); ctx.ellipse(x, BASE + 3, 84, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5c6a70"; ctx.fillRect(x - 76, 76, 9, BASE - 76); ctx.fillRect(x + 67, 76, 9, BASE - 76);       // the two posts
      ctx.fillStyle = "#3f4a4f"; ctx.fillRect(x - 81, 71, 162, 10);                                                    // the beam
      ctx.fillStyle = "#f2b632"; ctx.fillRect(x - 35, 35, 70, 48); ctx.strokeStyle = "#3f4a4f"; ctx.lineWidth = 2; ctx.strokeRect(x - 35, 35, 70, 48);
      ctx.fillStyle = "#1b1b1b"; ctx.textAlign = "center"; ctx.font = "700 10" + FONT; ctx.fillText("START", x, 79);
      ctx.fillStyle = "#8a9296"; ctx.beginPath(); ctx.arc(x, BASE - BTN_Y, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = g.poured ? "#a3271f" : "#e0281e"; ctx.beginPath(); ctx.arc(x, BASE - BTN_Y, g.press > 0 ? 10 : 11.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.beginPath(); ctx.arc(x - 3.5, BASE - BTN_Y - 4, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = g.boom > 0 ? "#3a2a12" : "#0b0d0e"; ctx.fillRect(x - 58, BASE - SLOT_Y - 10, 116, 20);         // the long black slot in the wall
      ctx.strokeStyle = "#4d595f"; ctx.lineWidth = 4; ctx.strokeRect(x - 58, BASE - SLOT_Y - 10, 116, 20);
      ctx.fillStyle = "#f2b632"; ctx.fillRect(x - 62, BASE - SLOT_Y - 18, 124, 4);
      ctx.fillStyle = "#3f4a4f"; ctx.fillRect(x - 68, BASE - BOX_Y0, 136, 4); ctx.fillRect(x - 64, BASE - BOX_Y0 + 4, 5, BOX_Y0 - 4); ctx.fillRect(x + 59, BASE - BOX_Y0 + 4, 5, BOX_Y0 - 4);      // the stand
      ctx.fillStyle = "rgba(214,236,247,0.32)"; ctx.fillRect(x - 64, BASE - BOX_Y1, 128, BOX_Y1 - BOX_Y0);              // the clear box
      ctx.textAlign = "center"; ctx.font = "28" + EMOJI; ctx.fillStyle = "#1b1b1b";
      var list = boxItems(); for (k = 0; k < list.length; k++) ctx.fillText(list[k].it.e, sx(list[k].x), BASE - list[k].y + 10);
      ctx.strokeStyle = "#eef4f6"; ctx.lineWidth = 2.5; ctx.strokeRect(x - 64, BASE - BOX_Y1, 128, BOX_Y1 - BOX_Y0);
    }
    function drawHands(ctx, real) {
      var bob = g.walk ? Math.sin(g.walkT * 11) * 5 : 0, y = H - 34 + bob, skin = "#e8b48c", edge = "#b98360", n = g.hold.length;
      var spread = n ? 44 + 12 * (n - 1) : 118, lift = n ? 0 : 26, front = n ? g.hold[Math.min(g.sel, n - 1)] : null, k;
      if (!real) {
        [-1, 1].forEach(function (side) {                                        // two forearms coming up from the bottom corners
          var hx = 160 + side * spread, hy = y + lift;
          ctx.strokeStyle = edge; ctx.lineWidth = 30; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(160 + side * (spread + 46), H + 30); ctx.lineTo(hx, hy); ctx.stroke();
          ctx.strokeStyle = skin; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(160 + side * (spread + 46), H + 30); ctx.lineTo(hx, hy); ctx.stroke();
          ctx.fillStyle = skin; ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(hx - side * 6, hy - 8, 17, 14, side * 0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
        ctx.lineCap = "butt"; ctx.textAlign = "center"; ctx.fillStyle = "#1b1b1b";
        for (k = 0; k < n; k++) { var hs = heldSpot(k), big = k === g.sel || n === 1; ctx.font = (big ? 46 : 34) + EMOJI; ctx.fillText(g.hold[k].e, hs.x, hs.y + (big ? 16 : 12) + bob * 0.4); }
      }
      if (!n) return;                                      // in 3D your arms and what you carry are part of the hall
      if (n > 1) { var at = heldSpot(Math.min(g.sel, n - 1)); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(at.x, at.y, 27, 0, Math.PI * 2); ctx.stroke(); }
      api.plate(ctx, (n > 1 ? "Next into a bin: " : "Carrying: ") + front.n, 160, H - 88, "ink");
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
      layout: { binX: binX, bins: BINS.map(function (b) { return b.key; }), limit: LIMIT, END: END, END_Y: END_Y, PLAY: PLAY, spot: spot, heldSpot: heldSpot, BTN_Y: BTN_Y },

      step: function (dt) {
        if (g.flashT > 0) g.flashT -= dt;
        if (g.noteT > 0) g.noteT -= dt;
        if (g.screen !== "play" || g.info || g.done || g.over) return;
        if (g.press > 0) g.press -= dt;
        if (g.boom > 0) g.boom -= dt;
        if (g.poured && !g.done && !g.over && toCome() > 0) {      // a new batch every five seconds, or sooner when the box is empty
          if (!g.box.length) g.batchT = Math.min(g.batchT, 0.8);
          g.batchT -= dt; if (g.batchT <= 0) release();
        }
        settle(dt);
        if (g.started) { g.left -= dt; if (g.left <= 0) { g.left = 0; g.over = "Time is up"; g.hold = []; sfx("buzz"); return; } }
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
        if (real) { for (i = 0; i < BINS.length; i++) binFrame(ctx, i); }
        else { var room0 = api.side ? api.side() : 0; window.Only3D.notice(ctx, -room0, 0, W + 2 * room0, H, "recycle", col.paper, col.ink); }      // no picture this moment: never the old flat drawing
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
        nextMark(ctx);
        drawHands(ctx, true);
        topBar(ctx);
        if (g.done || g.over) {
          ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 34, W, H - 34);
          ctx.fillStyle = col.card; ctx.fillRect(60, 120, 200, 44);
          if (g.done) { api.big(ctx, g.mistakes ? "Level done" : "All sorted", 160, 150, "go"); api.plate(ctx, Math.ceil(g.left) + " seconds to spare, " + g.mistakes + " wrong", 160, 186, "ink"); }
          else { api.big(ctx, "Game over", 160, 150, "signal"); api.plate(ctx, g.over + ": " + g.sorted + " of " + g.queue.length + " sorted right", 160, 186, "ink"); }
          endButtons(ctx);
          if (g.noteT > 0) noteCard(ctx, 300);
        }
        else if (g.noteT > 0) noteCard(ctx, g.poured ? 56 : 104);
        if (g.screen === "play" && g.poured && !g.done && !g.over && toCome() > 0) {      // when the next batch comes, written over the slot
          var sl = spot(0, SLOT_Y + 26), txt = "Next batch in " + Math.max(1, Math.ceil(g.batchT)) + " s  \u00B7  " + toCome() + " to come";
          ctx.font = "700 11" + FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          var tw = ctx.measureText(txt).width + 14, tx0 = Math.max(4 + tw / 2 - sideRoom(), Math.min(W - 4 - tw / 2 + sideRoom(), sl.x));
          ctx.fillStyle = "rgba(20,24,26,0.82)"; ctx.fillRect(tx0 - tw / 2, sl.y - 10, tw, 20); ctx.fillStyle = "#ffd166"; ctx.fillText(txt, tx0, sl.y + 1); ctx.textBaseline = "alphabetic";
        }
        else if (!g.poured) { var bt = spot(0, BTN_Y - 30); api.plate(ctx, "\u2B06\uFE0F Tap the red button to start", Math.max(100, Math.min(W - 100, bt.x)), bt.y + 12, "ink"); }
        else if (g.hold.length && !g.walk && (g.hold.length >= MAX_HOLD || !g.box.length || Math.abs(g.px) > 65)) api.plate(ctx, "Tap the bin it belongs in", 160, 56, "ink");
        else if (!g.hold.length && !g.walk && g.box.length && Math.abs(g.px) > 65) api.plate(ctx, "Go back to the clear box for more", 160, 56, "ink");
        else if (!g.hold.length && !g.walk && g.box.length && !pouring() && g.sorted + g.mistakes === 0) api.plate(ctx, "Tap the box to pick things up: up to three", 160, 56, "ink");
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
        var n = g.hold.length, k;
        if (n > 1) for (k = 0; k < n; k++) { var hs = heldSpot(k); if (Math.abs(pos.x - hs.x) < 21 && Math.abs(pos.y - hs.y) < 30) { g.sel = k; sfx("tap"); return; } }      // a thing in your hands: it goes in next
        var wx = g.px + (pos.x - 160), best = -1, far = 46;
        for (var i = 0; i < BINS.length; i++) if (Math.abs(wx - binX(i)) < far) { far = Math.abs(wx - binX(i)); best = i; }
        if (pos.y > BASE + 12) { if (Math.abs(pos.x - 160) > 40 + (n > 1 ? 24 : 0)) { g.intent = null; g.target = api.clamp(wx, -560, 560); } return; }   // the floor: walk only
        if (Math.abs(wx) < 70) {                           // the dispenser: the red button at the top, the box below it
          var btn = spot(0, BTN_Y - 34);
          if (pos.y < btn.y || !g.poured) { goTo("button"); return; }
          var near = null, d2 = 22 * 22;
          boxItems().forEach(function (b) { var at = spot(b.x, b.y), d = Math.pow(at.x - pos.x, 2) + Math.pow(at.y - pos.y, 2); if (d < d2) { d2 = d; near = b; } });
          goTo("box", near);
        }
        else if (best >= 0 && pos.y >= 90) goTo("bin", best);
        else { g.intent = null; g.target = api.clamp(wx, -560, 560); }
      },
      up: function () {},
      cancel: function () { g.keyDir = 0; },
      key: function (key, isDown, e) {
        if (g.info) { if (isDown) g.info = false; return true; }
        if (g.screen === "home") { if (isDown && (key === "Enter" || key === " ")) { g.screen = "play"; return true; } return false; }
        if (key === "ArrowLeft" || key === "ArrowRight") { var dir = key === "ArrowLeft" ? -1 : 1; if (isDown) g.keyDir = dir; else if (g.keyDir === dir) g.keyDir = 0; return true; }
        if (!isDown || (e && e.repeat) || g.done || g.over) return false;
        if (key === "ArrowUp" || key === "ArrowDown") { arrow(key === "ArrowUp"); return true; }
        if (key === "m" || key === "M" || key === " " || key === "Enter") { goTo(g.poured ? "box" : "button"); return true; }
        if (key === "c" || key === "C" || key === "Tab") { if (g.hold.length > 1) { g.sel = (g.sel + 1) % g.hold.length; sfx("tap"); } return true; }
        if (key.length === 1 && key >= "0" && key <= "9") { goTo("bin", key === "0" ? 9 : Number(key) - 1); return true; }
        return false;
      },
      status: function () {
        if (g.screen === "home") return ["Tap play to start", "Level " + (api.level + 1)];
        if (g.over) return [g.over, "Home, play again or next level"];
        if (!g.poured) return ["Tap the red button to start", "Level " + (api.level + 1)];
        return [g.sorted + " of " + g.queue.length + " sorted right", g.mistakes + " of " + MAX_WRONG + " wrong bins"];
      }
    };
  }
});
