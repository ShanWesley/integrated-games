// Game 4: Recycle sort.
// One piece of rubbish at a time. Put it in the right one of ten bins. Nothing is timed,
// and a wrong bin just gives you a tip and the item back.
// Blue, yellow and brown are Hong Kong's paper, metal and plastic bin colours. The other
// seven colours are this game's own choice.
(window.WALL_GAMES = window.WALL_GAMES || []).push({
  id: "recycle-sort",
  name: "Recycle sort",
  tagline: "Put each piece of rubbish in the right one of ten bins.",
  how: "Drag the item into the bin it belongs in, or just tap the bin. There are ten bins: paper, metal, plastic, glass, cartons, food waste, batteries, electricals, lamps, and other waste for things that can't be recycled. A wrong bin gives you a tip and the item back. Keys 1 to 9 and 0 pick a bin.",
  width: 320,
  height: 334,
  icon: {
    bg: "#1c8fa3",
    svg: '<g fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"><path d="M24 9a15 15 0 0 1 13 7.5"/><path d="M24 9a15 15 0 0 1 13 7.5" transform="rotate(120 24 24)"/><path d="M24 9a15 15 0 0 1 13 7.5" transform="rotate(240 24 24)"/></g><g fill="#fff"><path d="M40.5 9.5l-1 10-8.5-4z"/><path d="M40.5 9.5l-1 10-8.5-4z" transform="rotate(120 24 24)"/><path d="M40.5 9.5l-1 10-8.5-4z" transform="rotate(240 24 24)"/></g>'
  },

  create: function (api) {
    var W = 320;
    var HOME = { x: 160, y: 70 };                       // where the item waits
    var PER_ROW = 5;                                    // ten bins in two rows of five
    var BIN_W = 60, BIN_H = 62, BIN_GAP = 3, BIN_X = 4, BIN_Y = 194, ROW_GAP = 8;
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
    // tip: shown after a wrong bin. Items without one get a plain "goes in the ... bin" tip.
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
    // Two more items each level, with no top level. On long levels the items come round
    // again, shuffled, never the same one twice in a row.
    var COUNT = 6 + 2 * api.level;
    var pool = ITEMS.filter(function (it) { return api.level > 0 || !it.hard; });
    var queue = [];
    while (queue.length < COUNT) {
      var batch = pool.slice();
      for (var j = batch.length - 1; j > 0; j--) {       // shuffle
        var k = api.rand(j + 1), t = batch[j]; batch[j] = batch[k]; batch[k] = t;
      }
      if (queue.length && batch[0] === queue[queue.length - 1]) batch.push(batch.shift());
      queue = queue.concat(batch);
    }
    var g = {
      queue: queue.slice(0, COUNT), sorted: 0, mistakes: 0,
      drag: null, pendingBin: -1,
      flash: -1, flashT: 0, note: "", noteT: 0,
      started: false, done: false
    };

    function item() { return g.queue[g.sorted] || null; }
    function binRect(i) {
      return { x: BIN_X + (i % PER_ROW) * (BIN_W + BIN_GAP), y: BIN_Y + Math.floor(i / PER_ROW) * (BIN_H + ROW_GAP) };
    }
    function binAt(x, y) {
      if (y < BIN_Y - 14) return -1;
      var row = y < BIN_Y + BIN_H + ROW_GAP / 2 ? 0 : 1;
      var c = api.clamp(Math.floor((x - BIN_X) / (BIN_W + BIN_GAP)), 0, PER_ROW - 1);
      return row * PER_ROW + c;
    }
    function labelOf(key) { for (var i = 0; i < BINS.length; i++) if (BINS[i].key === key) return BINS[i].label; return ""; }
    function sortInto(i) {
      var it = item();
      if (!it || g.done || i < 0 || i >= BINS.length) return;
      if (!g.started) { g.started = true; api.start(); }
      if (BINS[i].key === it.bin) {
        g.sorted++; g.flash = i; g.flashT = 0.45; g.noteT = 0;
        if (window.Sfx) window.Sfx.play(BINS[i].key);                 // each material lands with its own sound
        if (g.sorted >= g.queue.length) { g.done = true; api.win(); }
      } else {
        g.mistakes++; if (window.Sfx) window.Sfx.play("buzz");
        g.note = it.tip || (it.n + " goes in: " + labelOf(it.bin).toLowerCase());
        g.noteT = 2.6;
      }
    }

    return {
      state: g,
      layout: { HOME: HOME, bins: BINS.map(function (b) { return b.key; }), centre: function (i) { var r = binRect(i); return { x: r.x + BIN_W / 2, y: r.y + BIN_H / 2 }; } },

      step: function (dt) {
        if (g.flashT > 0) g.flashT -= dt;
        if (g.noteT > 0) g.noteT -= dt;
      },

      draw: function (ctx) {
        var col = api.col, it = item();
        ctx.fillStyle = col.line;                        // the shelf the item waits on
        ctx.fillRect(60, 122, 200, 4);

        var over = g.drag ? binAt(g.drag.x, g.drag.y - g.drag.lift) : -1;
        BINS.forEach(function (b, i) {
          var r = binRect(i);
          ctx.fillStyle = b.colour;
          ctx.fillRect(r.x, r.y + 7, BIN_W, BIN_H - 7);          // body
          ctx.fillRect(r.x - 1, r.y, BIN_W + 2, 9);              // lid
          ctx.globalAlpha = 0.25; ctx.fillStyle = "#000000";
          ctx.fillRect(r.x - 1, r.y + 7, BIN_W + 2, 2);          // shadow under the lid
          ctx.fillRect(r.x + BIN_W / 2 - 13, r.y + 16, 26, 5);   // the slot
          ctx.globalAlpha = 1;
          ctx.fillStyle = b.text; ctx.textAlign = "center";
          ctx.font = "700 10px 'Atkinson Hyperlegible', Arial, sans-serif";
          ctx.fillText(b.label, r.x + BIN_W / 2, r.y + 40, BIN_W - 4);
          ctx.font = "400 9.5px 'Atkinson Hyperlegible', Arial, sans-serif";
          ctx.globalAlpha = 0.8;
          ctx.fillText(String((i + 1) % 10), r.x + BIN_W / 2, r.y + 54);
          ctx.globalAlpha = 1;
          var lit = i === g.flash && g.flashT > 0;
          if (i === over || lit) {
            ctx.strokeStyle = lit ? col.go : col.ink; ctx.lineWidth = 3;
            ctx.strokeRect(r.x - 2, r.y - 2, BIN_W + 4, BIN_H + 4);
          }
        });

        if (g.done) { api.big(ctx, "All sorted", W / 2, 100); return; }
        if (it) {
          var x = g.drag ? g.drag.x : HOME.x, y = g.drag ? g.drag.y - g.drag.lift : HOME.y;
          ctx.textAlign = "center"; ctx.fillStyle = col.ink;
          ctx.font = "44px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
          ctx.fillText(it.e, x, y + 14);
          ctx.font = "700 15px 'Atkinson Hyperlegible', Arial, sans-serif";
          ctx.fillText(it.n, x, y + 40, W - 16);
        }
        if (g.noteT > 0) api.plate(ctx, g.note, W / 2, 158, "signal");
        else if (!g.started) api.plate(ctx, "Drag it to a bin, or tap the bin", W / 2, 158, "ink");
      },

      // Start a drag from the item, or remember which bin was tapped.
      down: function (pos, e) {
        if (g.done) return;
        if (pos.y < BIN_Y - 14) g.drag = { x: pos.x, y: pos.y, lift: (e && e.pointerType === "mouse") ? 0 : 34 };
        else g.pendingBin = binAt(pos.x, pos.y);
      },
      move: function (pos) { if (g.drag) { g.drag.x = pos.x; g.drag.y = pos.y; } },
      up: function (pos) {
        if (g.drag) {
          var b = binAt(pos.x, pos.y - g.drag.lift);
          g.drag = null;
          if (b >= 0) sortInto(b);
        } else if (g.pendingBin >= 0 && binAt(pos.x, pos.y) === g.pendingBin) sortInto(g.pendingBin);
        g.pendingBin = -1;
      },
      cancel: function () { g.drag = null; g.pendingBin = -1; },
      key: function (key, isDown) {
        if (key.length !== 1 || key < "0" || key > "9") return false;
        if (isDown) sortInto(key === "0" ? 9 : Number(key) - 1);
        return true;
      },
      status: function () {
        return [g.sorted + " of " + g.queue.length + " sorted", g.mistakes + (g.mistakes === 1 ? " wrong bin" : " wrong bins")];
      }
    };
  }
});
