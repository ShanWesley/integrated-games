// Game 3: Slime lab.
// Each level asks for a colour and shows its recipe as a ratio of paints, such as 2 red to 1 blue.
// You mix freely: any amounts in that ratio, with some glue and activator, make the level's slime.
// Whatever you make, the finished slime is soft: poke it, fold it, squeeze it and bounce it.
(function () {
  var atHome = true;                                     // the home page shows when the game is opened
  var gotScale = false;                                  // the scale has been taken out of the drawer and stands on the table
  (window.WALL_GAMES = window.WALL_GAMES || []).push({
    id: "slime-lab",
    name: "Slime lab",
    tagline: "Mix your own slime, then poke, bounce, squeeze, stretch and fold it.",
    how: "Tap the round play button to start, and the arrow at the top left to go back to the home page. On the home page, tap the Hand button to work with your left or right hand; the i beside it says what it is for. You make the slime from scratch. First tap Find the scale: you squat down to the drawer under the table, tap the drawer to open it and tap the scale to take it out. The bowl then stands on the scale, which shows the grams in it. The blue i button gives the recipe: 100 grams of glue, 50 grams of water and 4 grams of borax. Press and hold a pot to pour: it pours gram by gram, slowly at first and then faster, and stops when you let go. A short tap pours one gram. The recipe's amount and up to 5 grams more is accepted and turns green; more than that turns red, and you empty the bowl and weigh again. You can only stir a bowl that is weighed right. The gear has a Units button for grams or ounces. When the recipe is in, clear bottles of red, yellow and blue food colouring and glitter slide in from the right: tap one to add a drop, which your hand shoots into the bowl like a basketball into a hoop. The finished slime is handled with two hands: Bounce throws it up and it comes back down, Stretch pulls it apart with a hand on each end, and it stays the shape you left it in when you let go. Pull far enough and it snaps into two pieces: tap a piece to choose it (a dashed ring goes round it), and Stretch pulls that piece further, into two smaller ones, down to eight small pieces. Merge squeezes and rolls the chosen piece back into shape, and then joins it with the piece it came from. Slime lab is free play with no levels. Tap the pots to add what you like, tap Stir it and drag round and round in the bowl. Your mix shows the ratio of paints so far. The blue i button at the top shows how to play and how to mix eight common colours. Finished slime: poke it, drag an edge to fold it, and use the buttons under it or the keys: B throws it up, holding the up and down arrows together squeezes it, holding S stretches the chosen piece (let go and it stays stretched; hold on and it snaps in two), N chooses the next piece, and holding the left and right arrows together slowly merges the pieces again. The gear opens Settings, where you choose the place. Keys 1 to 7 add, E empties, S starts stirring and holding Space stirs.",
    width: 320,
    height: 370,
    wide: true,                                          // in an expanded window the picture may be made wider than the game: see fitCanvas on the page
    playAfterWin: true,
    open: true,                                         // free play: no levels, no clock, nothing to win
    sharp: true,                                        // the slime is drawn by the graphics chip at the screen's full sharpness                                 // the finished slime can still be touched
    icon: {
      bg: "#4f9d2d",
      svg: '<path d="M10 30c0-9 6-18 14-18s14 9 14 18c0 5-3 8-6 8-2 0-3-2-5-2s-3 2-5 2-3-2-5-2-3 0-7-4z" fill="#fff"/><circle cx="19" cy="24" r="2.2" fill="#2e6b14"/><circle cx="29" cy="24" r="2.2" fill="#2e6b14"/>'
    },

    create: function (api) {
      var W = 320;
      var GEAR = { x: 286, y: 4, w: 28, h: 28 };          // opens Settings
      var BACK = { x: 4, y: 4, w: 28, h: 28 };            // back to the home page
      var CX = 160, CY = 182, BOWL = 84;                  // the bowl
      var TILE_Y = 282, TILE_W = 34, TILE_H = 68, TILE_GAP = 2, TILE_X = 34;   // the three pots and the four bottles
      var EMPTY = { x: 224, y: 38, w: 88, h: 24 };        // "Empty bowl"
      var STIR = { x: 8, y: 38, w: 88, h: 24 };           // "Stir it" (DIY only)
      var AGAIN = { x: 95, y: 334, w: 130, h: 28 };       // "Make another" (DIY only)
      var UNFOLD = { x: 232, y: 38, w: 80, h: 24 };       // "Unfold", while the finished slime is folded
      var MAX_DROPS = 20;                                 // how much a DIY bowl holds
      // The place you are making slime in (see slime-scenes.js). Tap the Place button to change it.
      var SCENE_KEY = "relaxing-slime-scene-v1", PLAIN = "#f6f9f7";
      // Studio light for the table, painted: a paper colour, a pool of light on the bowl, and the corners falling into shade.
      // (The picture is twice as wide and as tall as the game, with the game in its middle.)
      function studioTable(c, w, h, base, pool, k, reach, edge, edgeK) {
        var bx = w / 2 + (CX - 160) / 640 * w, by = h / 2 + (CY - 185) / 740 * h;      // the bowl, in the picture
        c.fillStyle = base; c.fillRect(0, 0, w, h);
        var gr = c.createRadialGradient(bx, by - h * 0.012, 0, bx, by, reach * w);
        [[0, 1], [0.28, 0.9], [0.55, 0.5], [0.8, 0.16], [1, 0]].forEach(function (q) { gr.addColorStop(q[0], "rgba(" + pool + "," + (q[1] * k).toFixed(3) + ")"); });
        c.fillStyle = gr; c.fillRect(0, 0, w, h);
        var sh = c.createRadialGradient(bx, by, reach * w * 0.75, bx, by, w * 0.42);
        sh.addColorStop(0, "rgba(" + edge + ",0)"); sh.addColorStop(1, "rgba(" + edge + "," + edgeK + ")");
        c.fillStyle = sh; c.fillRect(0, 0, w, h);
      }
      function studioDay(c, w, h) { studioTable(c, w, h, "#d3d0cb", "255,255,255", 1, 0.26, "58,55,52", 0.5); }
      function studioNight(c, w, h) { studioTable(c, w, h, "#2b2f39", "214,224,255", 1, 0.23, "0,0,0", 0.8); }
      var scenes = window.SlimeScenes || null, sceneId = "home";
      try { var savedScene = window.Store ? window.Store.get(SCENE_KEY) : localStorage.getItem(SCENE_KEY); if (savedScene && scenes && (scenes.has(savedScene) || savedScene === "plain")) sceneId = savedScene; } catch (e) {}
      function placed() { return !!(scenes && scenes.has(sceneId)); }
      function choosePlace(id) {
        sceneId = id;
        try { if (window.Store) window.Store.set(SCENE_KEY, sceneId); else localStorage.setItem(SCENE_KEY, sceneId); } catch (e) {}
        sfx("tap");
      }
      // From your seat at the table (in the 3D rooms): where the eye is and what it looks at,
      // measured in game units from the middle of the game, with z as height above the table.
      // It is the same eye the room was photographed from, so everything lines up.
      var SEAT = { pos: [0, -202, 240], look: [0, 22, 0], fov: 70 }, seated = null;
      function strip(ctx, x, y, w, h) {                   // a soft panel behind words, so they stay readable over a picture
        ctx.globalAlpha = 0.8; ctx.fillStyle = api.col.card; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
      }
      var ING = [
        { key: "glue",      label: "Glue",      colour: "#f1f1ea" },
        { key: "water",     label: "Water",     colour: "#bfe3f4" },
        { key: "activator", label: "Borax",     colour: "#dfe6ea" },
        { key: "red",       label: "Red",       colour: "#e4572e" },
        { key: "yellow",    label: "Yellow",    colour: "#f2c230" },
        { key: "blue",      label: "Blue",      colour: "#3d7dd8" },
        { key: "glitter",   label: "Glitter",   colour: "#c9a0ff" }
      ];
      // Slime from scratch. The first three are weighed into the bowl on the scale; each tap adds this
      // many grams. The recipe is what the i button tells you to weigh in. The last four are the food
      // colouring and glitter, in clear bottles that slide in from the right once the recipe is in.
      var GRAMS = { glue: 25, water: 25, activator: 2, red: 1, yellow: 1, blue: 1, glitter: 1 };
      var RECIPE = [["glue", 100], ["water", 50], ["activator", 4]], BASE = 3;
      var OVER = 5;                                       // the recipe's amount, and up to this many grams more, is accepted
      function grams(key) { return key in g.gr ? g.gr[key] : (g.have[key] || 0) * GRAMS[key]; }
      function weight() { var sum = 0; for (var k in g.have) sum += grams(k); return sum; }
      function inRange(q) { return grams(q[0]) >= q[1] && grams(q[0]) <= q[1] + OVER; }
      function tooMuchOf(q) { return grams(q[0]) > q[1] + OVER; }
      function baseDone() { return RECIPE.every(inRange); }
      // Grams or ounces: your choice in Settings, remembered. Everything is still poured gram by gram.
      var UNITS_KEY = "relaxing-slime-units-v1", units = "g";
      try { var savedUnits = window.Store ? window.Store.get(UNITS_KEY) : localStorage.getItem(UNITS_KEY); if (savedUnits === "oz") units = "oz"; } catch (e) {}
      // The hand you work with: your own choice here if you have made one, otherwise the one from Pressure wall.
      var HAND_KEY = "relaxing-slime-hand-v1", hand = "right";
      try {
        var wallSaved = JSON.parse((window.Store ? window.Store.get("relaxing-wall-shop-v1") : localStorage.getItem("relaxing-wall-shop-v1")) || "null");
        if (wallSaved && wallSaved.hand === "left") hand = "left";
        var savedHand = window.Store ? window.Store.get(HAND_KEY) : localStorage.getItem(HAND_KEY);
        if (savedHand === "left" || savedHand === "right") hand = savedHand;
      } catch (e) {}
      function HS() { return hand === "left" ? -1 : 1; }     // 1 for the right hand, -1 for the left
      function setUnits(u) { units = u; try { if (window.Store) window.Store.set(UNITS_KEY, u); else localStorage.setItem(UNITS_KEY, u); } catch (e) {} sfx("tap"); }
      function amount(gr) { return units === "oz" ? (gr / 28.35).toFixed(2) : String(Math.round(gr)); }
      function show(gr) { return amount(gr) + (units === "oz" ? " oz" : " g"); }
      function recipeWords() { return RECIPE.map(function (q) { return show(q[1]) + " " + byKey(q[0]).label.toLowerCase(); }).join(", "); }
      // Every level has a colour to make. Its recipe is a ratio of paints, which gets harder
      // as the levels go up, with no top level.
      var n = api.rand(16);                               // which idea to show: there are no levels, a new idea comes with every bowl
      var PAINTS = ["red", "yellow", "blue"];
      var PATTERNS = [[1], [1, 1], [2, 1], [3, 1], [1, 1, 1], [3, 2], [2, 1, 1], [4, 1], [2, 2, 1], [5, 2], [3, 2, 1], [4, 3], [3, 1, 1], [5, 1], [3, 3, 1], [5, 3]];
      function gcd(a, b) { return b ? gcd(b, a % b) : a; }
      function pattern() {
        if (n < PATTERNS.length) return PATTERNS[n];
        for (var tries = 0; tries < 40; tries++) {        // past the list: any ratio that cannot be made simpler
          var most = 4 + Math.min(3, Math.floor(n / 12)), pat = [1 + api.rand(most), 1 + api.rand(most)];
          if (api.rand(2)) pat.push(1 + api.rand(3));
          var d = pat.reduce(gcd), sum = pat.reduce(function (a, b) { return a + b; });
          if (d === 1 && sum <= 11 && sum >= 4) return pat;
        }
        return [3, 2];
      }
      var target = { red: 0, yellow: 0, blue: 0 };
      function newIdea() {                                // a fresh colour idea: a ratio of paints
        var order = PAINTS.slice(); n = api.rand(16);
        for (var sh = order.length - 1; sh > 0; sh--) { var pick = api.rand(sh + 1), keep = order[sh]; order[sh] = order[pick]; order[pick] = keep; }
        PAINTS.forEach(function (k) { target[k] = 0; });
        pattern().forEach(function (amount, k) { target[order[k]] = amount; });
      }
      newIdea();
      // A ratio in its simplest form, as [{ key, n }]: 4 red and 2 blue is 2 to 1.
      function ratioOf(o) {
        var d = 0; PAINTS.forEach(function (k) { if (o[k]) d = gcd(d, o[k]); });
        return PAINTS.filter(function (k) { return o[k] > 0; }).map(function (k) { return { key: k, n: o[k] / d }; });
      }
      function words(r) { return r.map(function (q) { return q.n + " " + q.key; }).join(" : "); }
      function matches() { return words(ratioOf(g.have)) === words(ratioOf(target)) && g.have.glue >= 1 && g.have.activator >= 1; }

      if (api.fresh) { atHome = true; gotScale = false; } // just opened from the menu: start on the home page, with the scale still in its drawer
      var HOME_PLAY = { x: 160, y: 168, r: 38 }, HOME_PLACE = { x: 100, y: 224, w: 120, h: 28 }, HOME_HAND = { x: 88, y: 262, w: 112, h: 28 }, HOME_HAND_INFO = { x: 208, y: 263, w: 26, h: 26 };
      var pour = null;                                    // the pot you are pouring from: { i, key, k, held, acc, t, owe, linger, press, flow }
      var g = {
        home: atHome,              // on the home page, before you press play
        drawer: null,              // squatting at the drawer to fetch the scale: { step, t }
        bottleK: 0,                // how far the colouring bottles have slid in from the right, 0 to 1
        mode: "diy",               // you always mix freely
        need: target, have: {}, won: false, matched: false, menu: false,
        drops: [],                 // what is in the bowl, in the order it went in
        phase: "add",              // "add", then "stir", then "done"
        turns: 3, angle: 0,  // angle: how far you have stirred, in radians
        spin: 0, lastA: null, stirring: false, keyStir: false,
        started: false, t: 0, note: "", noteT: 0,
        blob: null                 // the finished slime
      };
      function reset() {
        g.have = { glue: 0, water: 0, activator: 0, red: 0, yellow: 0, blue: 0, glitter: 0 };
        g.gr = { glue: 0, water: 0, activator: 0 };         // what has been poured in of the three that are weighed, in whole grams
        pour = null;
        g.drops = []; g.phase = "add"; g.angle = 0; g.spin = 0; g.lastA = null;
        g.stirring = false; g.keyStir = false; g.note = ""; g.noteT = 0; g.blob = null; g.matched = false;
      }
      reset();

      function byKey(key) { for (var i = 0; i < ING.length; i++) if (ING[i].key === key) return ING[i]; return null; }
      function total(o) { var s = 0; for (var k in o) s += o[k]; return s; }
      function tooMuch() { return null; }
      function begin() { g.started = true; }
      function startStir() {
        if (!baseDone()) {                                 // only a bowl weighed to the recipe (up to 5 g over) is accepted
          var over = RECIPE.filter(tooMuchOf)[0]; sfx("buzz");
          g.note = !gotScale ? "First fetch the scale: tap Find the scale" : over ? "Too much " + byKey(over[0]).label.toLowerCase() + ". Empty the bowl and weigh again" : "Weigh the recipe first: " + recipeWords();
          g.noteT = 3.5; return;
        }
        pour = null; g.phase = "stir"; g.note = "Now stir in circles"; g.noteT = 2.5;
      }
      function add(key) {
        if (g.phase !== "add" || !byKey(key) || g.drawer || ING.indexOf(byKey(key)) < BASE) return;      // the first three are poured, not added by the scoop
        if (!gotScale) { g.note = "First fetch the scale: tap Find the scale"; g.noteT = 2.5; return; }
        if (ING.indexOf(byKey(key)) >= BASE && g.bottleK < 0.9) { g.note = "Weigh in the glue, water and borax first"; g.noteT = 2.5; return; }
        if (g.mode === "diy" && g.drops.length >= MAX_DROPS) { g.note = "The bowl is full. Tap Stir it"; g.noteT = 2; return; }
        begin();
        g.have[key]++; g.drops.push(key); sfx(st && !v3.failed && !api.reduceMotion ? "pop" : (key === "glitter" ? "sparkle" : "splash"));      // thrown in 3D, it splashes when it lands
        for (var i = 0; i < ING.length; i++) if (ING[i].key === key) { var pot = potAt(i); reach = { x: pot.x, y: pot.y, t: 0, i: g.drops.length - 1 }; }      // your hand goes to that pot, takes a scoop and shoots it into the bowl
      }
      function sfx(name) { if (window.Sfx) window.Sfx.play(name); }
      function empty() { if (g.phase === "add") { reset(); sfx("whoosh"); } }
      // ---- Pouring. Hold a pot and it is tipped over the bowl: it pours slowly at first and then
      // faster, a gram at a time, while the scale counts up. Let go to stop. A short tap pours one gram.
      var SLOW = { glue: 5, water: 6, activator: 1.5 }, FAST = { glue: 22, water: 26, activator: 3 };      // grams a second
      function startPour(i) {
        if (g.phase !== "add" || g.drawer || i < 0 || i >= BASE) return;
        if (!gotScale) { g.note = "First fetch the scale: tap Find the scale"; g.noteT = 2.5; return; }
        begin();
        if (pour && pour.i === i) { pour.held = true; pour.t = 0; pour.press = 0; }
        else pour = { i: i, key: ING[i].key, k: 0, held: true, acc: 0, t: 0, owe: 0, linger: 0, press: 0, flow: 0 };
      }
      function stopPour() { if (pour && pour.held) { pour.held = false; if (!pour.press) pour.owe = 1; } }
      function addGram(key) {
        var q = RECIPE.filter(function (r) { return r[0] === key; })[0], was = grams(key);
        g.gr[key] = was + 1; g.have[key] = g.gr[key] / GRAMS[key];
        if (g.gr[key] === q[1]) { sfx("ping"); g.note = show(q[1]) + " of " + byKey(key).label.toLowerCase() + ": stop there"; g.noteT = 2; }
        else if (was <= q[1] + OVER && g.gr[key] > q[1] + OVER) { sfx("buzz"); g.note = "Too much " + byKey(key).label.toLowerCase() + ". Empty the bowl and weigh again"; g.noteT = 4; }
        else if (g.gr[key] % 4 === 0 || key === "activator") sfx("tick");
      }
      function pourStep(dt) {
        if (!pour) return;
        if (g.phase !== "add" || g.drawer) { pour = null; return; }
        var busy = pour.held || pour.owe > 0;
        if (pour.flow > 0) pour.flow -= dt;
        if (busy || pour.linger > 0) pour.k = Math.min(1, pour.k + dt / 0.3);
        else { pour.k -= dt / 0.3; if (pour.k <= 0) { pour = null; return; } }
        if (!busy) { pour.linger -= dt; return; }
        pour.linger = 0.8;                                  // the pot waits over the bowl a moment, so that you can tap again for a gram more
        if (pour.k < 1 && !api.reduceMotion) return;
        if (pour.owe) { pour.acc += pour.owe; pour.owe = 0; }
        if (pour.held) { pour.t += dt; var ramp = Math.min(1, pour.t / 1.6); pour.acc += dt * (SLOW[pour.key] + (FAST[pour.key] - SLOW[pour.key]) * ramp * ramp); }
        while (pour.acc >= 1) {
          pour.acc -= 1;
          if (weight() >= 600) { g.note = "The bowl is full"; g.noteT = 2; pour.held = false; pour.acc = 0; break; }
          addGram(pour.key); pour.press++; pour.flow = 0.22;
        }
      }
      function potPose(i) {                                // where pot i is and how far it is tipped: at home, or over the bowl while you pour
        var home = potAt(i), k = pour && pour.i === i ? ease(pour.k) : 0, tip = pour && pour.i === i ? ease((pour.k - 0.4) / 0.6) : 0;
        return { x: home.x + (CX + (i - 1) * 34 - home.x) * k, y: home.y + (CY + 58 - home.y) * k, z: 62 * Math.sin(Math.PI / 2 * k), tip: 1.8 * tip };
      }
      function inside(pos, box) { return pos.x >= box.x && pos.x <= box.x + box.w && pos.y >= box.y - 5 && pos.y <= box.y + box.h + 5; }

      // ---- Colour: the paints mixed together, lightened by the glue.
      function hex(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
      function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
      function rgb(c, alpha) { return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + (alpha === undefined ? 1 : alpha) + ")"; }
      function colourOf(o) {                              // o: how much of each thing is in the mix
        var sum = [0, 0, 0], count = 0;
        PAINTS.forEach(function (k) {
          var c = hex(byKey(k).colour);
          for (var i = 0; i < (o[k] || 0); i++) { sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2]; count++; }
        });
        if (!count) return [240, 239, 234];               // no paint: the white of the glue
        var pure = [sum[0] / count, sum[1] / count, sum[2] / count];
        // Two or three paints averaged come out greyer than paint really mixes, so the mix is pushed away from grey again.
        var kinds = PAINTS.filter(function (k) { return (o[k] || 0) > 0; }).length, rich = kinds === 2 ? 2.2 : kinds === 3 ? 1.25 : 1, grey = (pure[0] + pure[1] + pure[2]) / 3;
        pure = pure.map(function (v) { return api.clamp(grey + (v - grey) * rich, 0, 255); });
        return mix(pure, [255, 255, 255], api.clamp(0.12 + 0.07 * (o.glue || 0) - 0.03 * count, 0.08, 0.45));
      }
      function slimeColour() {                             // the recipe's 100 g of glue counts as one measure: only more glue than that makes the slime paler
        var o = {}; for (var k in g.have) o[k] = g.have[k];
        o.glue = Math.max(0, o.glue - 3); return colourOf(o);
      }
      var r0, targetColour;
      function showIdea() { r0 = ratioOf(target); var wanted = { glue: 1 }; r0.forEach(function (q) { wanted[q.key] = q.n; }); targetColour = colourOf(wanted); }
      showIdea();

      // ---- The finished slime: a ring of points joined by springs, so it squashes and wobbles.
      function makeBlob() {
        var glue = g.have.glue, act = g.have.activator, all = total(g.have);
        var size = api.clamp(42 + 5 * glue + 1.5 * (all - glue), 44, 78);     // more glue, bigger slime
        var firm = api.clamp(0.3 + 0.55 * act / (glue + 1), 0.22, 1.4);       // more activator, firmer slime
        var soft = 1 - Math.min(1, firm);                                     // runny slime spreads out flatter
        var b = {
          cx: CX, cy: 196, R: size, firm: firm, colour: slimeColour(), glitter: g.have.glitter,
          spring: 12 + 30 * firm, damp: 4.5 + 3 * firm, maxPull: 100 - 40 * Math.min(1, firm),
          pts: [], grab: null, pull: { x: 0, y: 0 }
        };
        for (var i = 0; i < 30; i++) {
          var a = i / 30 * Math.PI * 2;
          var rx = b.cx + Math.cos(a) * size * (1 + 0.22 * soft), ry = b.cy + Math.sin(a) * size * (1 - 0.2 * soft);
          b.pts.push({ x: CX + Math.cos(a) * 58, y: CY + Math.sin(a) * 58, vx: 0, vy: 0, rx: rx, ry: ry, a: a });
        }
        g.blob = b;
      }
      function blobStep(dt) {
        var b = g.blob, P = b.pts, N = P.length, h = dt / 2;
        for (var pass = 0; pass < 2; pass++) {
          for (var i = 0; i < N; i++) {
            var p = P[i], prev = P[(i + N - 1) % N], next = P[(i + 1) % N];
            var breathe = api.reduceMotion ? 1 : 1 + 0.014 * Math.sin(g.t * 1.6 + p.a * 2);
            var tx = b.cx + (p.rx - b.cx) * breathe, ty = b.cy + (p.ry - b.cy) * breathe;
            if (b.grab) { tx += b.grab.w[i] * b.pull.x; ty += b.grab.w[i] * b.pull.y; }
            var ax = (tx - p.x) * b.spring + ((prev.x + next.x) / 2 - p.x) * 70 - p.vx * b.damp;
            var ay = (ty - p.y) * b.spring + ((prev.y + next.y) / 2 - p.y) * 70 - p.vy * b.damp;
            p.vx += ax * h; p.vy += ay * h;
          }
          for (var j = 0; j < N; j++) { P[j].x += P[j].vx * h; P[j].y += P[j].vy * h; }
        }
      }
      function blobPath(ctx) {                            // a smooth outline through the points
        var P = g.blob.pts, N = P.length;
        ctx.beginPath();
        ctx.moveTo((P[N - 1].x + P[0].x) / 2, (P[N - 1].y + P[0].y) / 2);
        for (var i = 0; i < N; i++) {
          var q = P[(i + 1) % N];
          ctx.quadraticCurveTo(P[i].x, P[i].y, (P[i].x + q.x) / 2, (P[i].y + q.y) / 2);
        }
        ctx.closePath();
      }
      function blobDraw(ctx) {
        var b = g.blob, c = b.colour, R = b.R, P = b.pts, mx = 0, my = 0;
        for (var i = 0; i < P.length; i++) { mx += P[i].x; my += P[i].y; }
        mx /= P.length; my /= P.length;                    // the middle of the slime right now
        // Shadow on the table
        ctx.globalAlpha = 0.18; ctx.fillStyle = "#000000";
        ctx.beginPath(); ctx.ellipse(mx, b.cy + R * 0.88, R * 1.08, R * 0.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        // Body: lighter where the light hits it, darker at the far edge
        var body = ctx.createRadialGradient(mx - R * 0.3, my - R * 0.38, R * 0.08, mx, my, R * 1.45);
        body.addColorStop(0, rgb(mix(c, [255, 255, 255], 0.5)));
        body.addColorStop(0.45, rgb(c));
        body.addColorStop(1, rgb(mix(c, [0, 0, 0], 0.3)));
        blobPath(ctx);
        ctx.fillStyle = body; ctx.fill();
        ctx.save();
        ctx.clip();                                        // everything below stays inside the slime
        var under = ctx.createLinearGradient(0, my, 0, my + R * 1.2);     // a darker underside
        under.addColorStop(0, rgb([0, 0, 0], 0)); under.addColorStop(1, rgb([0, 0, 0], 0.22));
        ctx.fillStyle = under; ctx.fillRect(mx - R * 2, my - R * 2, R * 4, R * 4);
        for (var s = 0; s < b.glitter * 9; s++) {          // glitter specks that twinkle
          var ga = s * 2.399, gr = R * 0.92 * Math.sqrt((s * 0.618) % 1);
          var twinkle = api.reduceMotion ? 0.8 : 0.45 + 0.55 * Math.abs(Math.sin(g.t * 2 + s));
          ctx.globalAlpha = twinkle;
          ctx.fillStyle = ["#ffffff", "#ffd166", "#c9a0ff"][s % 3];
          ctx.save(); ctx.translate(mx + Math.cos(ga) * gr, my + Math.sin(ga) * gr * 0.9); ctx.rotate(s);
          ctx.fillRect(-1.8, -1.8, 3.6, 3.6); ctx.restore();
        }
        ctx.globalAlpha = 0.55; ctx.fillStyle = "#ffffff"; // the wet shine
        ctx.beginPath(); ctx.ellipse(mx - R * 0.32 + b.pull.x * 0.12, my - R * 0.44 + b.pull.y * 0.12, R * 0.27, R * 0.11, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.75;
        ctx.beginPath(); ctx.arc(mx - R * 0.02, my - R * 0.6, R * 0.045, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.16;
        ctx.beginPath(); ctx.ellipse(mx + R * 0.3, my + R * 0.42, R * 0.4, R * 0.1, -0.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.globalAlpha = 0.45;                            // a soft dark rim
        blobPath(ctx); ctx.strokeStyle = rgb(mix(c, [0, 0, 0], 0.4)); ctx.lineWidth = 2; ctx.stroke();
        ctx.globalAlpha = 1;
      }
      function blobTouch(pos) {                            // press: grab the part under the finger
        var b = g.blob, dx = pos.x - b.cx, dy = pos.y - b.cy;
        if (Math.sqrt(dx * dx + dy * dy) > b.R * 1.35 + 20) return;
        var w = [];
        b.pts.forEach(function (p) {
          var ex = p.x - pos.x, ey = p.y - pos.y, d = Math.sqrt(ex * ex + ey * ey) || 1;
          var near = Math.exp(-Math.pow(d / (b.R * 0.8), 2));
          w.push(near);
          p.vx += ex / d * 70 * near; p.vy += ey / d * 70 * near;   // the press makes a dent that springs back
        });
        b.grab = { x: pos.x, y: pos.y, w: w }; sfx("squish");
        b.pull = { x: 0, y: 0 };
      }
      function blobDrag(pos) {                             // drag: pull the grabbed part, up to a limit
        var b = g.blob;
        if (!b.grab) return;
        var px = pos.x - b.grab.x, py = pos.y - b.grab.y, d = Math.sqrt(px * px + py * py);
        if (d > b.maxPull) { px *= b.maxPull / d; py *= b.maxPull / d; }
        b.pull = { x: px, y: py };
      }
      function blobRelease() { if (g.blob) { g.blob.grab = null; g.blob.pull = { x: 0, y: 0 }; } }

      // ---- The finished slime fills the whole screen (see slime-3d.js). If that cannot run
      // on this device, the older, smaller slime below is used instead.
      var arrows = { up: false, down: false, left: false, right: false, s: false, both: false };
      // Buttons for the finished slime, so a phone can do what the keys do. Bounce is a tap;
      // the other three work for as long as you hold them.
      var PLAY = [{ id: "bounce", label: "Bounce", x: 4 }, { id: "squeeze", label: "Squeeze", x: 83 }, { id: "stretch", label: "Stretch", x: 162 }, { id: "merge", label: "Merge", x: 241 }];
      var PLAY_Y = 302, PLAY_W = 75, PLAY_H = 26, held = "";
      function playAt(pos) { for (var k = 0; k < PLAY.length; k++) if (pos.x >= PLAY[k].x && pos.x <= PLAY[k].x + PLAY_W && pos.y >= PLAY_Y - 3 && pos.y <= PLAY_Y + PLAY_H + 3) return PLAY[k].id; return ""; }
      function hands() {                                   // tell the slime what the keys and buttons are asking for
        if (!surf || surfFailed) return;
        var squeeze = (arrows.up && arrows.down) || held === "squeeze";
        if (squeeze && !arrows.both) sfx("squish");
        arrows.both = squeeze;
        surf.squeeze(squeeze); surf.stretch(arrows.s || held === "stretch"); surf.merge((arrows.left && arrows.right) || held === "merge");
      }
      function letGoAll() { arrows.up = arrows.down = arrows.left = arrows.right = arrows.s = false; held = ""; hands(); }
      var H = 370, surf = null, surfFailed = false, lastSurfT = 0;
      function surface() {
        if (!window.Slime3D) return null;                   // 3D only (see only-3d.js): a failed slime is thrown away and made again shortly
        if (!surf) {
          if (!window.Only3D.canTry("slime")) return null;
          try { surf = window.Slime3D.make(W, H); } catch (e) { surf = null; }
          if (!surf) { window.Only3D.fail("slime"); return null; }
          if (g.blob && g.phase === "done") { try { surf.fresh(); surf.round(g.blob.cx, g.blob.cy, slimeR()); surf.look(slimeColour(), (g.have.glitter || 0) / 3); } catch (e) {} }      // the slime you made, again
        }
        return surf;
      }
      function onTable(pos) { return st && !v3.failed ? st.toTable(pos) : pos; }            // the spot on the table under a point of the screen
      function onScreen(x, y, z) { return st && !v3.failed ? st.toScreen(x, y, z) : { x: x, y: y }; }
      function slimeR() { return api.clamp(g.blob.R * 1.45, 70, 116); }       // more glue, bigger slime
      function drawSurface(ctx) {
        var s = surface();
        if (!s || !g.blob) return false;
        try {
          // a soft shadow on the table under the slime
          var up = s.lift(), cr = s.crease(), lumps = s.parts();
          lumps.forEach(function (lump) {
            var R = lump.R * (1 - Math.min(0.3, up / 260)), sx = lump.x + 5, sy = lump.y + 9;   // higher up, the shadow is smaller and fainter
            var shade = ctx.createRadialGradient(sx, sy, R * 0.75, sx, sy, R * 1.14);
            shade.addColorStop(0, "rgba(0,0,0," + (0.34 - Math.min(0.16, up / 400)).toFixed(2) + ")"); shade.addColorStop(1, "rgba(0,0,0,0)");
            var c0 = onScreen(sx, sy, 0), c1 = onScreen(sx + R, sy, 0), c2 = onScreen(sx, sy + R, 0);
            ctx.save();
            ctx.translate(c0.x, c0.y); ctx.scale((c1.x - c0.x) / R, (c2.y - c0.y) / R); ctx.translate(-sx, -sy);   // lay the shadow down on the table as you see it
            if (cr && up < 1 && lumps.length === 1) {          // folded: no shadow where the slime has been lifted away
              var far = 600, ax = cr.x + 5 - cr.ny * far, ay = cr.y + 9 + cr.nx * far, bx2 = cr.x + 5 + cr.ny * far, by2 = cr.y + 9 - cr.nx * far;
              ctx.beginPath(); ctx.moveTo(ax + cr.nx * 6, ay + cr.ny * 6); ctx.lineTo(bx2 + cr.nx * 6, by2 + cr.ny * 6); ctx.lineTo(bx2 - cr.nx * far, by2 - cr.ny * far); ctx.lineTo(ax - cr.nx * far, ay - cr.ny * far); ctx.closePath(); ctx.clip();
            }
            ctx.fillStyle = shade; ctx.fillRect(sx - R * 1.2, sy - R * 1.2, R * 2.4, R * 2.4);
            ctx.restore();
          });
          var scale = ctx.getTransform ? ctx.getTransform().a : 1;
          s.view(seated);
          var picture = s.render(Math.round(W * scale), Math.round(H * scale), placed() && window.Stage3D ? window.Stage3D.dark() : false);
          ctx.drawImage(picture, 0, 0, W, H);
          // In pieces: a dashed ring on the table round the piece you have chosen, the one Stretch and Merge work on.
          var ps = s.pieces();
          if (ps.length > 1 && up < 1 && !toss) ps.forEach(function (p) {
            if (!p.chosen) return;
            ctx.save(); ctx.beginPath();
            for (var q = 0; q <= 48; q++) {
              var th = q / 48 * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th), along = (c >= 0 ? p.sep : -p.sep) + (p.r + 6) * c, across = (p.r + 6) * sn;
              var at = onScreen(p.x + along * p.ux - across * p.uy, p.y + along * p.uy + across * p.ux, 0);
              if (q) ctx.lineTo(at.x, at.y); else ctx.moveTo(at.x, at.y);
            }
            ctx.closePath(); ctx.setLineDash([7, 5]); ctx.lineDashOffset = -g.t * 9; ctx.lineJoin = "round";
            ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 4; ctx.stroke();
            ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();
            ctx.restore();
          });
          window.Only3D.good("slime");
          return true;
        } catch (e) { var old = surf; surf = null; window.Only3D.fail("slime", function () { if (old) old.dispose(); }); return false; }
      }
      function finish() {
        g.phase = "done"; g.stirring = false; g.keyStir = false; sfx("squish");
        makeBlob();
        var s = surface();
        if (s) { s.fresh(); s.round(g.blob.cx, g.blob.cy, slimeR()); s.look(slimeColour(), (g.have.glitter || 0) / 3); }
        g.matched = matches();
        // The recipe is only a guide: any slime you make finishes the level.
        g.note = "Slime ready"; g.noteT = 3;
        g.won = true;
      }
      function stirBy(d) {                                 // d: how far the stir moved, in radians
        var half = Math.floor(g.angle / Math.PI);
        g.angle += Math.abs(d); g.spin += d;
        if (Math.floor(g.angle / Math.PI) > half) sfx("swish");      // a soft swish every half turn
        if (g.angle >= g.turns * Math.PI * 2) finish();
      }
      function tileAt(x, y) {
        if (y < TILE_Y || y > TILE_Y + TILE_H) return null;
        var i = Math.floor((x - TILE_X) / (TILE_W + TILE_GAP));
        return (i >= 0 && i < ING.length && x - TILE_X - i * (TILE_W + TILE_GAP) <= TILE_W && (i < BASE || g.bottleK >= 0.9)) ? ING[i] : null;
      }
      function pointerAngle(pos) { return Math.atan2(pos.y - CY, pos.x - CX); }
      function button(ctx, box, text, key) {
        ctx.font = "400 12px 'Atkinson Hyperlegible', Arial, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = api.col.card; ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.strokeStyle = api.col[key || "line"]; ctx.lineWidth = 1.5; ctx.strokeRect(box.x, box.y, box.w, box.h);
        ctx.fillStyle = api.col.ink; ctx.fillText(text, box.x + box.w / 2, box.y + box.h / 2 + 1);
        ctx.textBaseline = "alphabetic";
      }

      // ---- The home page: the game's name and a round play button, over the table you will mix at.
      function drawHome(ctx) {
        var col = api.col, side = api.side ? api.side() : 0;
        var shade = ctx.createLinearGradient(0, 0, 0, H); shade.addColorStop(0, "rgba(0,0,0,0.5)"); shade.addColorStop(0.45, "rgba(0,0,0,0.3)"); shade.addColorStop(1, "rgba(0,0,0,0.55)");
        ctx.fillStyle = shade; ctx.fillRect(-side, 0, W + 2 * side, H);
        ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#ffffff";
        ctx.font = "700 28px 'Bricolage Grotesque', 'Avenir Next', sans-serif"; ctx.fillText("Slime lab", W / 2, 84);
        ctx.font = "400 12.5px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.fillText("Mix your own slime, then poke, fold and squeeze it", W / 2, 106);
        ctx.fillStyle = col.go; ctx.beginPath(); ctx.arc(HOME_PLAY.x, HOME_PLAY.y, HOME_PLAY.r, 0, Math.PI * 2); ctx.fill();          // the play button
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(HOME_PLAY.x - 12, HOME_PLAY.y - 19); ctx.lineTo(HOME_PLAY.x + 21, HOME_PLAY.y); ctx.lineTo(HOME_PLAY.x - 12, HOME_PLAY.y + 19); ctx.closePath(); ctx.fill();
        button(ctx, HOME_PLACE, "Choose a place");
        button(ctx, HOME_HAND, "Hand: " + hand);
        ctx.fillStyle = "#1f7ae0"; ctx.beginPath(); ctx.arc(HOME_HAND_INFO.x + 13, HOME_HAND_INFO.y + 13, 13, 0, Math.PI * 2); ctx.fill();      // a round blue i, as in Pressure wall and Marble pipes
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "italic 700 17px Georgia, 'Times New Roman', serif";
        ctx.fillText("i", HOME_HAND_INFO.x + 13, HOME_HAND_INFO.y + 14); ctx.textBaseline = "alphabetic";
        if (g.handNote) {                                  // what the Hand button means, on a small card above it
          var lines = ["This is the hand you pour, throw in the", "colouring, stir, poke and squeeze with.", "Bounce, Stretch and Merge use both hands.", "Tap the button to switch between your", "left and right hand. It is only for looks:", "the game plays the same with either,", "and your choice is remembered."];
          var cardH = 16 + lines.length * 15, cardY = HOME_HAND.y - cardH - 8;
          ctx.globalAlpha = 0.97; ctx.fillStyle = col.card; ctx.fillRect(34, cardY, 252, cardH); ctx.globalAlpha = 1;
          ctx.strokeStyle = "#1f7ae0"; ctx.lineWidth = 2; ctx.strokeRect(34, cardY, 252, cardH);
          ctx.fillStyle = col.ink; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.font = "12.5px 'Atkinson Hyperlegible', Arial, sans-serif";
          lines.forEach(function (t, i) { ctx.fillText(t, 160, cardY + 20 + i * 15); });
        }
      }
      function setHand(v) {                                // the arms that work alone are made again, as that hand
        hand = v; try { if (window.Store) window.Store.set(HAND_KEY, v); else localStorage.setItem(HAND_KEY, v); } catch (e) {}
        try {
          if (handA && handA.holder.parent) handA.holder.parent.remove(handA.holder);
          if (handD && handD.group.parent) handD.group.parent.remove(handD.group);
        } catch (e) {}
        handA = null; handD = null; sfx("tap");
      }
      function play() { g.handNote = false; g.home = atHome = false; sfx("confirm"); }
      function goHome() { letGoAll(); touch = null; reach = null; toss = null; g.drawer = null; g.stirring = false; g.keyStir = false; g.home = atHome = true; sfx("tap"); }      // your mix is kept for when you come back
      function homeTap(pos) {
        var dx = pos.x - HOME_PLAY.x, dy = pos.y - HOME_PLAY.y;
        if (g.handNote) { g.handNote = false; sfx("tap"); return; }      // any tap closes the note about the Hand button
        if (inside(pos, HOME_HAND_INFO)) { g.handNote = true; sfx("tap"); return; }
        if (inside(pos, HOME_HAND)) { setHand(hand === "left" ? "right" : "left"); return; }
        if (dx * dx + dy * dy <= (HOME_PLAY.r + 6) * (HOME_PLAY.r + 6)) play();
        else if (inside(pos, HOME_PLACE)) { g.menu = true; sfx("tap"); }
      }

      // ---- The words at the top: the level's recipe as a ratio, and the ratio of your own mix.
      function chips(ctx, r, x, y) {                       // "2 : 1" with a dot of each paint
        r.forEach(function (q, k) {
          if (k) { ctx.fillStyle = api.col.muted; ctx.font = "700 12px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.fillText(":", x, y + 4); x += 8; }
          ctx.fillStyle = byKey(q.key).colour; ctx.strokeStyle = api.col.ink; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(x + 6, y, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = api.col.ink; ctx.font = "700 13px 'Atkinson Hyperlegible', Arial, sans-serif";
          ctx.fillText(String(q.n), x + 14, y + 4.5); x += 14 + ctx.measureText(String(q.n)).width + 6;
        });
        return x;
      }
      function drawTop(ctx) {
        var col = api.col, small = "400 10.5px 'Atkinson Hyperlegible', Arial, sans-serif";
        ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
        ctx.fillStyle = col.card; ctx.fillRect(BACK.x, BACK.y, BACK.w, BACK.h); ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.strokeRect(BACK.x, BACK.y, BACK.w, BACK.h);      // the back button
        ctx.fillStyle = col.ink; ctx.beginPath(); ctx.moveTo(BACK.x + 8, BACK.y + 14); ctx.lineTo(BACK.x + 19, BACK.y + 7); ctx.lineTo(BACK.x + 19, BACK.y + 21); ctx.closePath(); ctx.fill();
        strip(ctx, 36, 4, 212, 28);
        ctx.fillStyle = col.muted; ctx.font = small;
        if (g.phase === "done" && surf && !surfFailed) ctx.fillText("B bounce \u00b7 \u2191\u2193 squeeze \u00b7 S stretch \u00b7 \u2190\u2192 merge", 41, 22, 203);
        else {
          ctx.fillText("Your mix", 42, 22);
          var mine = ratioOf(g.have);
          if (!mine.length) ctx.fillText(g.drops.length || weight() ? "no paint yet" : "nothing yet", 92, 22);
          else chips(ctx, mine, 92, 18);
        }
        var b = INFO;                                      // the round blue i: how to play, and colour recipes
        ctx.fillStyle = "#1f7ae0"; ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "italic 700 17px Georgia, 'Times New Roman', serif";
        ctx.fillText("i", b.x + b.w / 2, b.y + b.h / 2 + 1); ctx.textBaseline = "alphabetic";
        gear(ctx);
      }
      // ---- Information: how to play, and how to mix eight common colours.
      var INFO = { x: 254, y: 5, w: 26, h: 26 };
      var COLOURS = [
        ["Red", { red: 1 }, "red only"], ["Orange", { red: 1, yellow: 1 }, "1 red : 1 yellow"],
        ["Yellow", { yellow: 1 }, "yellow only"], ["Green", { yellow: 1, blue: 1 }, "1 yellow : 1 blue"],
        ["Blue", { blue: 1 }, "blue only"], ["Purple", { red: 1, blue: 1 }, "1 red : 1 blue"],
        ["Pink", { red: 1, glue: 5 }, "1 red, and as much glue again"], ["Brown", { red: 1, yellow: 1, blue: 1 }, "1 red : 1 yellow : 1 blue"]
      ];
      function helpLines() {
        return ["1. Find the scale: squat down, open the drawer, take it out.", "2. Pour into the bowl: " + recipeWords() + ".",
                "   Hold a pot to pour, let go to stop. Up to " + show(OVER) + " over is fine.", "3. The colouring bottles slide in: add drops, then Stir it.",
                "4. Poke it, fold an edge, Bounce, Squeeze, Stretch, Merge.", "   Stretched slime stays stretched. In pieces: tap one to choose it.", "The arrow goes back. The gear has the place and the units."];
      }
      function drawInfo(ctx) {
        var col = api.col, font = "px 'Atkinson Hyperlegible', Arial, sans-serif";
        ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(0, 0, W, 370);
        ctx.fillStyle = col.card; ctx.fillRect(CARD.x, CARD.y, CARD.w, CARD.h); ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.strokeRect(CARD.x, CARD.y, CARD.w, CARD.h);
        ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = col.ink;
        ctx.font = "700 14" + font; ctx.fillText("Slime from scratch", 20, 60);
        ctx.font = "400 11.5" + font; helpLines().forEach(function (line, k) { ctx.fillText(line, 20, 77 + k * 13.6, 284); });
        ctx.font = "700 14" + font; ctx.fillText("Eight common colours", 20, 164);
        ctx.font = "400 10.5" + font; ctx.fillStyle = col.muted; ctx.fillText("Drops of colouring, once the recipe is weighed in.", 20, 179);
        COLOURS.forEach(function (c, k) {
          var y = 198 + k * 17.5, glued = { glue: 1 }, key; for (key in c[1]) glued[key] = c[1][key];
          ctx.fillStyle = ["#e4572e", "#f08a24", "#f2c230", "#4fae4a", "#3d7dd8", "#8a55c8", "#f29ab5", "#8a5a3c"][k]; ctx.strokeStyle = col.ink; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(28, y - 4, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = col.ink; ctx.font = "700 12" + font; ctx.fillText(c[0], 42, y);
          ctx.font = "400 12" + font; ctx.fillText(c[2], 100, y);
        });
        button(ctx, DONE, "Done", "go");
      }
      function gear(ctx) {                                 // the Settings button: a grey tile with a cog on it
        var b = GEAR, cx = b.x + b.w / 2, cy = b.y + b.h / 2, i;
        var face = ctx.createLinearGradient(0, b.y, 0, b.y + b.h); face.addColorStop(0, "#a9adb4"); face.addColorStop(1, "#63666d");
        ctx.fillStyle = face; ctx.beginPath();
        var r = 7; ctx.moveTo(b.x + r, b.y); ctx.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + b.h, r); ctx.arcTo(b.x + b.w, b.y + b.h, b.x, b.y + b.h, r); ctx.arcTo(b.x, b.y + b.h, b.x, b.y, r); ctx.arcTo(b.x, b.y, b.x + b.w, b.y, r); ctx.closePath(); ctx.fill();
        ctx.save(); ctx.translate(cx, cy);
        ctx.fillStyle = "#2b2d31"; ctx.beginPath(); ctx.arc(0, 0, 11.2, 0, Math.PI * 2); ctx.fill();          // the dark dial behind the cog
        ctx.fillStyle = "#d9dce1";
        for (i = 0; i < 24; i++) { ctx.save(); ctx.rotate(i / 24 * Math.PI * 2); ctx.fillRect(-0.8, -10.6, 1.6, 2.6); ctx.restore(); }   // fine teeth round the edge
        ctx.beginPath(); ctx.arc(0, 0, 8.6, 0, Math.PI * 2); ctx.arc(0, 0, 6.6, 0, Math.PI * 2, true); ctx.fill();        // the ring
        ctx.strokeStyle = "#d9dce1"; ctx.lineWidth = 1.5;
        for (i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(i * 2.094 - 1.571) * 7, Math.sin(i * 2.094 - 1.571) * 7); ctx.stroke(); }   // three spokes
        ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      // ---- Settings: choose the place, from a picture of each.
      var CARD = { x: 8, y: 38, w: 304, h: 326 }, DONE = { x: 110, y: 334, w: 100, h: 24 };
      function cell(k) { return { x: 20 + (k % 3) * 96, y: 70 + Math.floor(k / 3) * 130, w: 88, h: 102 }; }
      var UNITS = { x: 192, y: 44, w: 112, h: 22 };        // in Settings: grams or ounces
      function drawMenu(ctx) {
        var col = api.col, list = scenes ? scenes.list : [];
        ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(0, 0, W, 370);
        ctx.fillStyle = col.card; ctx.fillRect(CARD.x, CARD.y, CARD.w, CARD.h); ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.strokeRect(CARD.x, CARD.y, CARD.w, CARD.h);
        ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = col.ink;
        ctx.font = "700 14px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.fillText("Settings: place", 20, 60);
        button(ctx, UNITS, units === "oz" ? "Units: ounces" : "Units: grams");
        list.forEach(function (place, k) {
          var b = cell(k), picture = scenes.thumb(place.id), on = place.id === sceneId;
          if (picture) ctx.drawImage(picture, b.x, b.y, b.w, b.h);
          else {
            ctx.fillStyle = place.id === "plain" ? PLAIN : col.line; ctx.fillRect(b.x, b.y, b.w, b.h);
            if (place.id !== "plain") { ctx.fillStyle = col.muted; ctx.textAlign = "center"; ctx.font = "400 10px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.fillText("Loading", b.x + b.w / 2, b.y + b.h / 2); }
          }
          ctx.strokeStyle = on ? col.go : col.line; ctx.lineWidth = on ? 3.5 : 1; ctx.strokeRect(b.x, b.y, b.w, b.h);
          ctx.fillStyle = col.ink; ctx.textAlign = "center"; ctx.font = (on ? "700" : "400") + " 10.5px 'Atkinson Hyperlegible', Arial, sans-serif";
          ctx.fillText(place.name, b.x + b.w / 2, b.y + b.h + 14, 94);
        });
        button(ctx, DONE, "Done", "go");
      }
      function menuTap(pos) {
        var list = scenes ? scenes.list : [];
        if (inside(pos, UNITS)) { setUnits(units === "oz" ? "g" : "oz"); return; }
        for (var k = 0; k < list.length; k++) { var b = cell(k); if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h + 18) { choosePlace(list[k].id); return; } }
        if (inside(pos, DONE) || pos.x < CARD.x || pos.x > CARD.x + CARD.w || pos.y < CARD.y || pos.y > CARD.y + CARD.h) { g.menu = false; sfx("tap"); }
      }

      // ---- The 3D picture (see stage-3d.js): a table seen from above. Each thing you add is thrown
      // from its pot, arcs into the bowl and lands with a splash. The finished slime is a real
      // glossy dome built from the same springy outline, so it bulges, dents and stretches.
      var st = null, v3 = { failed: false, drops: [], pots: [], first: true };
      var RINGS = 8, PTS = 30, RIM = 30;                  // RIM: how tall the bowl is
      function potAt(i) { return { x: TILE_X + i * (TILE_W + TILE_GAP) + TILE_W / 2, y: TILE_Y + 26 }; }
      var LCD = { x: 89, y: 271 }, CAB_X = 4000, FIND = { x: 95, y: 150, w: 130, h: 30 };      // the scale's screen, where the drawer is built, and the "Find the scale" button
      function slideIn() { var k = g.bottleK; return (1 - k * k * (3 - 2 * k)) * (W + 90 + 2 * (api.side ? api.side() : 0)); }      // how far to the right the bottles still are
      // ---- Fetching the scale. You squat down to the drawer under the table, pull it open, take the
      // scale out and stand up again. step: 0 squatting down, 1 waiting at the shut drawer, 2 pulling it
      // open, 3 waiting at the open drawer, 4 taking the scale and standing up.
      function findScale() {
        if (gotScale || g.drawer) return;
        if (!st || v3.failed || !window.Hand3D) { gotScale = true; g.note = "You take the scale out of the drawer"; g.noteT = 3; sfx("pick"); return; }     // no 3D: just take it
        g.drawer = { step: api.reduceMotion ? 1 : 0, t: 0 }; sfx("tap");
      }
      function drawerTap() {
        var d = g.drawer; if (!d) return;
        if (d.step === 1) { d.step = 2; d.t = 0; sfx("roll"); }
        else if (d.step === 3) { d.step = 4; d.t = 0; sfx("pick"); }
      }
      function drawerStep(dt) {
        var d = g.drawer; if (!d) return;
        d.t += dt;
        if (d.step === 0 && d.t >= 0.9) { d.step = 1; d.t = 0; }
        else if (d.step === 2 && d.t >= 0.8) { d.step = 3; d.t = 0; sfx("thud"); }
        else if (d.step === 4 && d.t >= 1.6) { g.drawer = null; gotScale = true; g.note = "The scale is on the table. Tap i for the recipe"; g.noteT = 4; sfx("thud"); }
      }
      function ease(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
      function drawerShow(dt) {                            // the picture of it: where your eye is, how far the drawer is out, the scale and your hand
        var d = g.drawer, squat = d.step === 0 ? ease(d.t / 0.9) : d.step === 4 ? 1 - ease((d.t - 0.7) / 0.9) : 1;
        var out = d.step < 2 ? 0 : d.step === 2 ? ease((d.t - 0.25) / 0.5) : 1, lift = d.step === 4 ? ease((d.t - 0.3) / 0.6) : 0;
        st.view({ pos: [CAB_X, -345 + 50 * squat, 235 - 135 * squat], look: [CAB_X, -10 - 40 * squat, -25 - 40 * squat], fov: 58 });
        v3.drawer.position.y = -132 * out; v3.dScale.position.z = 150 * lift; v3.dScale.position.y = -30 * lift;
        if (!handD) { handD = window.Hand3D.arm(st.THREE, { side: HS(), scale: 4.6, shoulder: [HS() * 120, -480, 60], rest: [HS() * 215, -255, -40] }); v3.cab.add(handD.group); }
        var want = null;
        if (d.step === 2) want = { x: 0, y: -12 - 132 * out, z: -54, pose: d.t < 0.18 ? "claw" : "grab", spot: "grip", tilt: -0.25 };                 // on the handle, pulling
        else if (d.step === 4) want = { x: 0, y: 84 - 132 - 30 * lift, z: -66 + 150 * lift, pose: d.t < 0.2 ? "claw" : "grab", spot: "grip", tilt: -0.3 };      // on the scale, lifting it out
        handD.update(dt, want, api.reduceMotion);
      }
      function drawerWords(ctx) {
        var d = g.drawer, text = d.step === 0 ? "You squat down to the drawer" : d.step === 1 ? "Tap the drawer to open it" : d.step === 2 ? "It slides open" : d.step === 3 ? "Tap the scale to take it out" : "You take the scale and stand up";
        api.plate(ctx, text, W / 2, 44, d.step === 1 || d.step === 3 ? "go" : "ink");
      }
      // ---- Your hand (see hand-3d.js). It shows what you are doing, as in the other games: it waits
      // flat beside the table; it comes down palm first, fingers hanging, and closes on a pot as you
      // take a scoop, then shoots the scoop into the bowl as you would a basketball into a hoop: the
      // wrist bends back with the scoop on the palm, then snaps forward and the scoop flies in a high
      // arc; it mixes palm down too, palm down with its fingers in the bowl, twisting at the
      // wrist as it goes round; it pokes the slime with an open hand, every finger out, pinches its edge to fold or
      // stretch it, and closes on it palm down to squeeze. When you let go it opens flat and goes back.
      var HAND_K = 4.2, handA = null, handB = null, handL = null, handD = null, reach = null, touch = null, ptr = null, toss = null;
      function makeArm(T, parent, centred, side) {
        var holder = new T.Group(); parent.add(holder); side = side || 1;
        if (centred) holder.position.set(-W / 2, 370 / 2, 0);          // so that both pictures can be given the same places: x across, -y down the table, z up
        var a = window.Hand3D.arm(T, { side: side, scale: HAND_K, shoulder: [W / 2 + side * 70, -(370 + 230), 170], rest: [W / 2 + side * (W / 2 - 2), -352, 30] });      // each arm comes from below and a little to its own side, as yours do
        holder.add(a.group); a.holder = holder; return a;
      }
      // Bounce: both hands take the slime by its sides, lift it and throw it up; it comes back down.
      function bounce() {
        if (!surf || surfFailed) return;
        if (!window.Hand3D || api.reduceMotion) { if (surf.bounce()) sfx("bounce"); return; }
        if (!toss) toss = { t: 0, thrown: false };
      }
      // What your two hands do with the finished slime. side: 1 for the right hand, -1 for the left.
      function slimeHands(side) {
        // me: the chosen piece, which Stretch and Merge work on. mid: a circle round everything, for throwing and squeezing.
        var ps = surf.pieces(), me = ps[0], x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        ps.forEach(function (p) {
          if (p.chosen) me = p;
          var ex = p.sep * p.ux + p.r, ey = p.sep * p.uy + p.r;
          x0 = Math.min(x0, p.x - ex); x1 = Math.max(x1, p.x + ex); y0 = Math.min(y0, p.y - ey); y1 = Math.max(y1, p.y + ey);
        });
        var mid = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, R: Math.max(x1 - x0, y1 - y0) / 2 }, lump = mid;
        var grip = me.sep + (me.sep ? me.r * 0.35 : me.r * 0.78);       // from the middle of the chosen piece to where a hand grips its end
        var knead = me.sep ? { x: me.x, y: me.y, R: me.sep + me.r } : mid;      // merging works on the chosen piece while it is stretched, then on everything
        var squeeze = arrows.both || held === "squeeze", stretch = arrows.s || held === "stretch", merge = (arrows.left && arrows.right) || held === "merge";
        if (toss) {                                        // take it by the sides, lift, and let it fly with open hands
          var up = toss.t < 0.2 ? 24 : 84, wide = toss.t < 0.4 ? 0.72 : 1.05;
          return { x: mid.x + side * mid.R * wide, y: -mid.y, z: up, pose: toss.t < 0.4 ? "grab" : "open", spot: "grip", tilt: toss.t < 0.4 ? -0.3 : 0.45, turn: side * 0.7 };
        }
        var own = side === HS();                            // is this the hand you chose to work with?
        if (touch) return !own ? null : (touch.fold ? { x: touch.x, y: -touch.y, z: 20, pose: "pinch", spot: "tip", tilt: -0.8 }
                               : { x: touch.x, y: -touch.y, z: seated ? 13 : 8, pose: "open", spot: "tips", tilt: seated ? -0.3 : -0.6 });      // an open hand, every finger out, pressing its fingertips in
        if (stretch) return me.ux ? { x: me.x + side * grip, y: -me.y, z: 34, pose: "grab", spot: "grip", tilt: -0.3, turn: side * 1.0 }      // a hand on each end, pulling apart
                                  : { x: me.x + side * me.r * 0.3, y: -(me.y + side * HS() * grip), z: 34, pose: "grab", spot: "grip", tilt: -0.3, turn: side * 0.45 };      // this piece stretches away from you: your own hand takes the near end
        if (merge) return own ? { x: knead.x + Math.cos(g.t * 7) * knead.R * 0.22, y: -(knead.y + Math.sin(g.t * 7) * knead.R * 0.22), z: 40, pose: "grab", spot: "grip", tilt: -0.3, twist: 0.5 * Math.sin(g.t * 7) }      // squeezing and rolling it round
                                    : { x: knead.x - HS() * knead.R * 0.8, y: -knead.y, z: 34, pose: "claw", spot: "grip", tilt: -0.3, turn: -HS() * 1.0 };                                                                 // while the other hand holds it in
        if (squeeze) return own ? { x: lump.x, y: -lump.y, z: 40, pose: "grab", spot: "grip", tilt: -0.3 } : null;
        return null;
      }
      // Shooting a scoop: the time to take it from the pot, the moment it leaves the hand, and when the hand is done.
      var TAKE = 0.2, SHOOT = 0.5, AFTER = 0.95, spotV = null;
      function setPoint(r) {                               // where the hand holds the scoop to shoot from a pot, and which way the bowl is from there
        var x = r.x + (CX - r.x) * 0.1, y = r.y - 4, dx = CX - x, dy = CY - y, far = Math.sqrt(dx * dx + dy * dy) || 1;
        return { x: x, y: y, z: 92, dx: dx / far, dy: dy / far, turn: Math.atan2(-dx, -dy) };
      }
      function handWant() {
        if (g.home || g.menu || g.info || g.drawer) return null;
        if (g.phase === "add") {
          if (pour) { var pp = potPose(pour.i); return { x: pp.x + HS() * 15, y: -(pp.y + 4), z: pp.z + 12, pose: "hold", spot: "grip", tilt: -0.3 - 0.35 * pp.tip, turn: HS() * 0.55 }; }      // round the pot, lifting and tipping it
          if (!reach) return null;
          var set = setPoint(reach);
          if (reach.t < TAKE) return { x: reach.x, y: -reach.y, z: 40, pose: reach.t < TAKE * 0.5 ? "claw" : "grab", spot: "cup", tilt: -0.3 };        // down onto the pot
          if (reach.t < SHOOT) return { x: set.x, y: -set.y, z: set.z, pose: "hold", spot: "cup", tilt: 1.95, turn: set.turn };                    // wrist bent back, the scoop on the palm
          return { x: set.x + set.dx * 12, y: -(set.y + set.dy * 12), z: set.z + 16, pose: "flat", spot: "palm", tilt: -0.85, turn: set.turn };    // the wrist has snapped forward: fingers left pointing at the bowl
        }
        if (g.phase === "stir") {
          var sx = null, sy = 0;
          if (g.stirring && ptr) { var dx = ptr.x - CX, dy = ptr.y - CY, far = Math.sqrt(dx * dx + dy * dy) || 1, lim = Math.min(1, (BOWL - 22) / far); sx = CX + dx * lim; sy = CY + dy * lim; }
          else if (g.keyStir) { sx = CX + Math.cos(g.angle) * 42; sy = CY + Math.sin(g.angle) * 42; }
          if (sx === null) return null;
          var round = Math.atan2(sy - CY, sx - CX);         // where round the bowl the hand is: the wrist twists one way and then the other as it goes round
          return { x: sx, y: -sy, z: 30, pose: "claw", spot: "grip", tilt: -0.34, twist: 0.75 * Math.sin(round) };
        }
        if (!surf || surfFailed) return null;
        return slimeHands(1);
      }
      function handStep(dt) {
        if (!window.Hand3D || !st) return;
        if (reach) { reach.t += dt; if (reach.t >= AFTER || g.phase !== "add") reach = null; }
        if (toss) {
          toss.t += dt;
          if (!toss.thrown && toss.t >= 0.2) { toss.thrown = true; if (surf && !surfFailed && surf.bounce()) sfx("bounce"); }
          if (toss.t >= 1.05 || g.phase !== "done") toss = null;
        }
        var mine = g.phase === "done" && surf && !surfFailed && surf.scene ? surf : null;       // the finished slime has a picture of its own, and the hands must be in it to touch the slime
        if (!handA) handA = makeArm(st.THREE, st.scene, true, HS());
        if (mine && (!handB || handB.owner !== mine)) { handB = makeArm(mine.THREE, mine.scene, false, 1); handL = makeArm(mine.THREE, mine.scene, false, -1); handB.owner = mine; }
        handA.holder.visible = !mine && !g.home && !g.drawer;
        if (handB) handB.holder.visible = handL.holder.visible = !!mine && !g.home;
        (mine ? handB : handA).update(dt, handWant(), api.reduceMotion);
        if (mine) handL.update(dt, g.home || g.menu || g.info ? null : slimeHands(-1), api.reduceMotion);
      }
      function build3d() {
        st = window.Stage3D ? window.Stage3D.make({ W: W, H: 370, backZ: 0, down: "z", gravity: 900 }) : null;
        if (!st) return;
        var T = st.THREE;
        // A real bowl standing on the table: a flat floor, sloping sides and a rolled rim.
        var side = [[0, 1.5], [60, 1.5], [BOWL - 3, RIM], [BOWL + 2, RIM], [66, 0], [0, 0]].map(function (q) { return new T.Vector2(q[0], q[1]); });
        var bowlGeo = new T.LatheGeometry(side, 64); bowlGeo.rotateX(Math.PI / 2);
        v3.bowlMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.02, side: T.DoubleSide });
        v3.inner = st.put(st.mesh(bowlGeo, v3.bowlMat), CX, CY, 0);
        v3.rim = st.put(st.mesh(new T.TorusGeometry(BOWL, 3.4, 12, 64), st.mat("#888")), CX, CY, RIM);
        var clear = new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false });
        v3.bottles = [];
        ING.forEach(function (ing, i) {
          var at = potAt(i);
          if (i >= BASE) {                                   // a clear bottle of colouring (or of glitter), standing on the table
            var bottle = new T.Group(); st.scene.add(bottle);
            var part = function (geo, m, z) { var q = new T.Mesh(geo, m); q.rotation.x = Math.PI / 2; q.position.z = z; q.castShadow = true; bottle.add(q); };
            part(new T.CylinderGeometry(8, 8, 21, 20), st.mat(ing.colour, ing.key === "glitter" ? "glow" : "shiny"), 11.5);
            part(new T.CylinderGeometry(9.6, 9.6, 30, 20), clear, 15); part(new T.CylinderGeometry(3.6, 6.5, 7, 16), clear, 33.5);
            part(new T.CylinderGeometry(4.5, 4.5, 5, 16), st.mat("#f4f4f0", "shiny"), 39);
            v3.bottles.push({ group: bottle, at: at }); return;
          }
          var holder = new T.Group(); st.scene.add(holder); st.put(holder, at.x, at.y, 0);
          var pot = st.mesh(new T.CylinderGeometry(14, 12, 16, 24), st.mat("#888"));
          pot.rotation.x = Math.PI / 2; holder.add(pot); pot.position.set(0, 0, 8);
          var top = st.mesh(new T.CircleGeometry(11.2, 24), st.mat(ing.colour, "shiny"), false); holder.add(top); top.position.set(0, 0, 16.4);
          v3.pots.push({ pot: pot, top: top, holder: holder });
        });
        // What you have poured in lies in the bowl as a puddle, and a thin stream runs from the pot while you pour.
        v3.pudMat = new T.MeshPhysicalMaterial({ color: 0xd9e6ea, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1 });
        v3.pud = st.ball(1, v3.pudMat); v3.pud.visible = false;
        v3.stream = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 12), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 })); v3.stream.rotation.x = Math.PI / 2; v3.stream.visible = false; st.scene.add(v3.stream);
        // The kitchen scale the bowl stands on: a thin steel slab with a little screen at the front left.
        v3.scale = new T.Group(); st.scene.add(v3.scale); st.put(v3.scale, CX, CY, 0);
        var slab = new T.Mesh(new T.BoxGeometry(206, 206, 1.2), st.mat("#d5dbdf", "shiny")); slab.position.z = 0.6; slab.receiveShadow = true; v3.scale.add(slab);
        var lcd = new T.Mesh(new T.BoxGeometry(70, 24, 1), st.mat("#17241e")); lcd.position.set(LCD.x - CX, CY - LCD.y, 1.6); v3.scale.add(lcd);
        // The drawer the scale is kept in, far off to one side of the table: you only see it when you squat down to it.
        var cab = v3.cab = new T.Group(); cab.position.set(CAB_X, 0, 0); st.scene.add(cab);
        var wood = st.mat("#b07d46"), woodD = st.mat("#8d6035"), steel = st.mat("#c7ccd0", "shiny");
        var blk = function (w, d, h, m, x, y, z, parent) { var q = new T.Mesh(new T.BoxGeometry(w, d, h), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; (parent || cab).add(q); return q; };
        blk(560, 260, 12, wood, 0, 122, -6); blk(520, 8, 232, woodD, 0, 16, -128);                       // the table top and the front under it
        blk(3000, 3000, 2, st.mat("#77716a"), 0, 300, -245); blk(3000, 4, 1200, st.mat("#ddd6cb"), 0, 430, 200);      // the floor and the wall
        var lamp = new T.PointLight(0xffffff, 0.75, 1100); lamp.position.set(-140, -280, 170); cab.add(lamp);
        v3.drawer = new T.Group(); cab.add(v3.drawer);
        blk(252, 8, 76, wood, 0, 6, -56, v3.drawer); blk(92, 6, 6, steel, 0, -5, -56, v3.drawer); [-40, 40].forEach(function (x) { blk(6, 8, 6, steel, x, 0, -56, v3.drawer); });
        blk(238, 152, 4, woodD, 0, 86, -90, v3.drawer); [-119, 119].forEach(function (x) { blk(4, 152, 60, woodD, x, 86, -62, v3.drawer); }); blk(238, 4, 60, woodD, 0, 162, -62, v3.drawer);
        v3.dScale = new T.Group(); v3.drawer.add(v3.dScale);
        blk(104, 104, 9, st.mat("#eef1f2", "shiny"), 0, 84, -83.5, v3.dScale); blk(36, 13, 1.2, st.mat("#17241e"), 0, 41, -78.6, v3.dScale);
        var plate = new T.Mesh(new T.CylinderGeometry(40, 40, 3, 40), steel); plate.rotation.x = Math.PI / 2; plate.position.set(0, 92, -77.5); plate.castShadow = true; v3.dScale.add(plate);
        v3.goo = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 });
        v3.mix = st.ball(1, v3.goo);
        // The slime: rings of points from the middle out to the springy outline, raised into a dome.
        var geo = new T.BufferGeometry(), count = 1 + RINGS * PTS, index = [], i, j;
        geo.setAttribute("position", new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage));
        for (i = 0; i < PTS; i++) index.push(0, 1 + (i + 1) % PTS, 1 + i);
        for (j = 0; j < RINGS - 1; j++) for (i = 0; i < PTS; i++) {
          var a = 1 + j * PTS + i, b = 1 + j * PTS + (i + 1) % PTS, c = a + PTS, d = b + PTS;
          index.push(a, b, c, b, d, c);
        }
        geo.setIndex(index);
        v3.slime = st.mesh(geo, v3.goo); v3.slime.frustumCulled = false; v3.slime.visible = false;
        v3.glitter = [];
      }
      function drop3d(i) {
        var T = st.THREE, d = v3.drops[i];
        if (!d) {
          d = v3.drops[i] = { ball: st.ball(1, st.mat("#888")), bits: [], key: null, t: 1 };
          for (var q = 0; q < 7; q++) d.bits.push(st.gem(3.2, st.mat("#c9a0ff", "glow")));
        }
        return d;
      }
      function draw3d(ctx) {
        var O3 = window.Only3D;                             // 3D only (see only-3d.js): a failed picture gets new graphics and is tried again shortly
        if (!window.Stage3D || !O3.canTry("stage")) return false;
        if (!st) build3d();
        if (!st) { O3.fail("stage", window.Stage3D.reset); return false; }
        var col = api.col, dark = window.Stage3D.dark(), dt = st.dt, done = g.phase === "done";
        var f = g.phase === "add" ? 0 : Math.min(1, g.angle / (g.turns * Math.PI * 2));
        try { handStep(dt); } catch (e) { if (handA) handA.holder.visible = false; }
        v3.cab.visible = !!g.drawer;
        if (g.drawer) {                                // squatting at the drawer: nothing of the table is in view
          st.backdrop(null, true); drawerShow(dt);
          if (!st.render(ctx, false, api.reduceMotion)) { O3.fail("stage", window.Stage3D.reset); return false; }
          O3.good("stage");
          return true;
        }
        v3.pots.forEach(function (p, i) {              // a pot you are pouring from is lifted over the bowl and tipped
          var at = potPose(i); st.put(p.holder, at.x, at.y, at.z); p.holder.rotation.x = -at.tip;
          if (pour && pour.i === i) {
            var ly = at.y - 16 * Math.sin(at.tip), lz = at.z + 16 * Math.cos(at.tip) - 6, flowing = pour.flow > 0 && !done;
            v3.stream.visible = flowing;
            if (flowing) { var thick = pour.key === "activator" ? 1.1 : 2.4; v3.stream.material.color.set(ING[i].colour); v3.stream.scale.set(thick, Math.max(1, lz - 3), thick); st.put(v3.stream, at.x, ly, (lz + 3) / 2); }
          }
        });
        if (!pour) v3.stream.visible = false;
        var based = g.gr.glue + g.gr.water + g.gr.activator, pr = 8 + 46 * Math.sqrt(Math.min(1, based / 165));
        v3.pud.visible = !done && based > 0 && f < 0.6; v3.pud.scale.set(pr, pr, 2.4); st.put(v3.pud, CX, CY, 2.6);
        var bottlesOff = slideIn();
        v3.bottles.forEach(function (q) { q.group.visible = !done && g.bottleK > 0.01; st.put(q.group, q.at.x + bottlesOff, q.at.y, 0); });
        v3.scale.visible = gotScale && !done;
        // With no place chosen the table stands in a studio: one soft light from above, aimed at the bowl, and shade round it.
        // By night the paper is dark and the light is a tighter, cooler spot.
        if (placed()) st.backdrop(null); else st.backdropPicture(dark ? "studio-night" : "studio-day", dark ? studioNight : studioDay);
        st.view(seated);
        v3.inner.visible = v3.rim.visible = !done;
        v3.bowlMat.color.set(placed() ? "#f4f2ec" : "#e9efec"); v3.rim.material = st.mat(placed() ? "#2f6f62" : "#14312b", "shiny");
        v3.pots.forEach(function (p) { p.pot.visible = p.top.visible = !done; p.pot.material = st.mat(placed() ? col.muted : "#557069", "shiny"); });
        var sc = slimeColour(); v3.goo.color.setRGB(sc[0] / 255, sc[1] / 255, sc[2] / 255);
        // what is in the bowl
        var n = Math.max(g.drops.length, v3.drops.length);
        for (var i = 0; i < n; i++) {
          var key = g.drops[i], d = drop3d(i);
          if (!key || done) { d.ball.visible = false; d.bits.forEach(function (b) { b.visible = false; }); d.key = null; continue; }
          if (d.key !== key) { d.key = key; d.t = v3.first ? 1 : 0; d.fly = -1; d.at = null; }       // newly added: your hand takes it from its pot and shoots it in
          var ing = byKey(key), a = i * 2.399 + g.spin, rad = 11.5 * Math.sqrt(i + 0.5) * (1 - 0.7 * f);
          var tx = CX + Math.cos(a) * rad, ty = CY + Math.sin(a) * rad, x = tx, y = ty, z = 4;
          if (d.t < 1) {
            var from = potAt(ING.indexOf(ing));
            var inHand = d.fly < 0 && !api.reduceMotion && handA && handA.holder.visible && reach && reach.i === i && reach.t < SHOOT;
            if (inHand) {                                    // still in your hand: on the pot until the hand closes on it, then wherever the hand takes it
              if (reach.t > TAKE * 0.6) { spotV = spotV || new st.THREE.Vector3(); handA.at("cup", spotV); d.at = { x: spotV.x, y: -spotV.y, z: spotV.z }; }
              x = d.at ? d.at.x : from.x; y = d.at ? d.at.y : from.y; z = d.at ? d.at.z : 16;
            } else {                                         // it has left the hand: a high arc, down into the bowl
              if (d.fly < 0) { d.fly = 0; d.from = d.at || { x: from.x, y: from.y, z: 16 }; if (!api.reduceMotion) sfx("swish"); }
              d.fly = Math.min(1, d.fly + dt / 0.55); var k = d.fly;
              x = d.from.x + (tx - d.from.x) * k; y = d.from.y + (ty - d.from.y) * k; z = d.from.z + (4 - d.from.z) * k + Math.sin(Math.PI * k) * 58;
              if (k >= 1) {                                  // it lands: a splash of its own colour
                d.t = 1;
                st.burst(tx, ty, 6, { n: key === "glitter" ? 10 : 7, css: ing.colour, kind: key === "glitter" ? "glow" : "shiny", size: 3.5, speed: 90, lift: 150, life: 1.1 });
                if (!api.reduceMotion) { st.shake(1.5); sfx(key === "glitter" ? "sparkle" : "splash"); }
              }
            }
          }
          var size = 1 - f, glitter = key === "glitter";
          d.ball.visible = !glitter && size > 0.03;
          d.ball.material = st.mat(ing.colour, "shiny", key === "activator" ? 0.6 : 1);
          d.ball.scale.set(17 * size, 17 * size, (d.t < 1 ? 13 : 6) * size); st.put(d.ball, x, y, z);
          d.bits.forEach(function (b, q) {
            b.visible = glitter && size > 0.03;
            if (!b.visible) return;
            st.put(b, x + Math.cos(q * 2.1) * 11 * size, y + Math.sin(q * 2.1) * 11 * size, z + 1);
            b.rotation.set(q, g.t * 2 + q, 0);
          });
        }
        v3.first = false;
        // while you stir, the puddles turn into one glossy blob
        v3.mix.visible = !done && f > 0;
        var wob = api.reduceMotion ? 0 : Math.sin(g.t * 3) * 2;
        v3.mix.scale.set((52 + wob) * (0.35 + 0.65 * f), (52 - wob) * (0.35 + 0.65 * f), 4 + 18 * f);
        st.put(v3.mix, CX, CY, 3); v3.mix.rotation.z = -g.spin;
        // the finished slime
        v3.slime.visible = done && !!g.blob && !surface();   // the older slime, only where the glossy one cannot run
        v3.glitter.forEach(function (m) { m.visible = false; });
        if (v3.slime.visible) {
          var b = g.blob, P = b.pts, mx = 0, my = 0, area = 0, j, p;
          for (i = 0; i < PTS; i++) { mx += P[i].x; my += P[i].y; var nx = P[(i + 1) % PTS]; area += P[i].x * nx.y - nx.x * P[i].y; }
          mx /= PTS; my /= PTS; area = Math.abs(area) / 2;
          // The same amount of slime: spread it wider and it gets flatter, squeeze it and it rises.
          var high = b.R * (0.34 + 0.3 * Math.min(1, b.firm)) * api.clamp(Math.PI * b.R * b.R / Math.max(1, area), 0.55, 1.5);
          var arr = v3.slime.geometry.attributes.position.array;
          var press = b.grab ? { x: b.grab.x + b.pull.x * 0.3, y: b.grab.y + b.pull.y * 0.3, deep: Math.max(0, 0.5 - Math.sqrt(b.pull.x * b.pull.x + b.pull.y * b.pull.y) / 80) } : null;
          function height(x, y, s) {
            var h = high * Math.sqrt(Math.max(0, 1 - s * s));
            if (press) { var ex = x - press.x, ey = y - press.y; h *= 1 - press.deep * Math.exp(-(ex * ex + ey * ey) / (b.R * b.R * 0.14)); }
            return h;
          }
          arr[0] = mx - W / 2; arr[1] = 185 - my; arr[2] = height(mx, my, 0);
          for (j = 0; j < RINGS; j++) {
            var s = (j + 1) / RINGS;
            for (i = 0; i < PTS; i++) {
              var q0 = P[(i + PTS - 1) % PTS], q1 = P[i], q2 = P[(i + 1) % PTS];
              var ox = (q0.x + 2 * q1.x + q2.x) / 4, oy = (q0.y + 2 * q1.y + q2.y) / 4;      // smoothed outline
              var x2 = mx + (ox - mx) * s, y2 = my + (oy - my) * s, o = (1 + j * PTS + i) * 3;
              arr[o] = x2 - W / 2; arr[o + 1] = 185 - y2; arr[o + 2] = height(x2, y2, s);
            }
          }
          v3.slime.geometry.attributes.position.needsUpdate = true; v3.slime.geometry.computeVertexNormals();
          var specks = Math.min(45, b.glitter * 9);
          for (i = 0; i < specks; i++) {
            if (!v3.glitter[i]) v3.glitter[i] = st.gem(2.4, st.mat(["#ffffff", "#ffd166", "#c9a0ff"][i % 3], "glow"));
            var m = v3.glitter[i], ga = i * 2.399, gs = 0.9 * Math.sqrt((i * 0.618) % 1), pi = P[Math.floor((ga % (Math.PI * 2)) / (Math.PI * 2) * PTS) % PTS];
            var gx = mx + (pi.x - mx) * gs, gy = my + (pi.y - my) * gs, tw = api.reduceMotion ? 0.8 : 0.5 + 0.5 * Math.abs(Math.sin(g.t * 2 + i));
            m.visible = true; m.castShadow = false; m.scale.set(2.4 * tw, 2.4 * tw, 2.4 * tw); m.rotation.set(i, g.t + i, 0);
            st.put(m, gx, gy, height(gx, gy, gs) + 1.5);
          }
        }
        if (!st.render(ctx, dark, api.reduceMotion)) { O3.fail("stage", window.Stage3D.reset); return false; }
        O3.good("stage");
        return true;
      }

      return {
        state: g,
        view: function () { return { three: !!st && !v3.failed }; },
        destroy: function () {
          if (st) { st.dispose(); st = null; } if (surf) { surf.dispose(); surf = null; }
          handA = handB = handL = handD = null;
          clearTimeout(window.WALL_AIR_T); window.WALL_AIR_T = setTimeout(function () { if (window.Sfx && window.Sfx.ambient) window.Sfx.ambient(null); }, 400);      // the wind stops when you leave
        },
        target: target, matches: matches, toScreen: function (x, y, z) { return onScreen(x, y, z); },
        slime: function () { return surf && !surfFailed ? surf.info() : null; },
        scale: function () { return { got: gotScale, grams: weight(), base: baseDone(), gr: g.gr, units: units, pouring: !!pour }; },
        hand: function () { var a = g.phase === "done" && handB ? (HS() < 0 ? handL : handB) : handA; return a ? { x: a.wrist.x, y: -a.wrist.y, z: a.wrist.z, bend: a.hand.bend(), shown: a.holder.visible, which: hand, side: a.hand.side } : null; },
        layout: { CX: CX, CY: CY, BOWL: BOWL, TILE_X: TILE_X, TILE_Y: TILE_Y, TILE_W: TILE_W, TILE_H: TILE_H, TILE_GAP: TILE_GAP,
                  EMPTY: EMPTY, STIR: STIR, AGAIN: AGAIN, GEAR: GEAR, BACK: BACK, UNFOLD: UNFOLD, HOME_PLAY: HOME_PLAY, HOME_PLACE: HOME_PLACE, HOME_HAND: HOME_HAND, HOME_HAND_INFO: HOME_HAND_INFO, FIND: FIND, BASE: BASE, UNITS: UNITS,
                  keys: ING.map(function (i) { return i.key; }) },

        step: function (dt) {
          g.t += dt;
          if (g.noteT > 0) g.noteT -= dt;
          // The wind of the place you are in: a breeze on the summer balcony, wind and snow in winter, and the same heard through the window indoors.
          clearTimeout(window.WALL_AIR_T);
          if (window.Sfx && window.Sfx.ambient) window.Sfx.ambient({ "balcony-summer": "wind", "balcony-winter": "snow", "bedroom-summer": "wind-in", "bedroom-winter": "snow-in", "home": "wind-in" }[sceneId] || null);
          drawerStep(dt); pourStep(dt);
          var was = g.bottleK, want = g.phase !== "done" && gotScale && baseDone() ? 1 : 0;      // the bottles slide in once the recipe is weighed in
          g.bottleK = want > was ? Math.min(1, was + dt / 0.9) : want < was ? Math.max(0, was - dt / 0.5) : was;      // once there, they stay put
          if (was === 0 && g.bottleK > 0) { sfx("roll"); g.note = "The colouring slides in: add drops, then Stir it"; g.noteT = 3.5; }
          if (g.phase === "stir" && g.keyStir) stirBy(dt * Math.PI * 2 * 0.6);
          if (g.phase === "done" && g.blob) blobStep(dt);
          if (g.phase === "done" && surf && !surfFailed) { surf.step(dt); if (surf.snapped()) { sfx("crack"); g.note = "It snapped in two. Tap a piece to choose it"; g.noteT = 3.5; }
            else if (surf.tooSmall() && g.noteT <= 0) { g.note = "This piece is too small to pull in two"; g.noteT = 2.5; } }
        },

        draw: function (ctx) {
          var col = api.col, f = g.phase === "add" ? 0 : Math.min(1, g.angle / (g.turns * Math.PI * 2));
          if (g.drawer) {                                  // at the drawer: its own picture, and a line saying what to do
            var room = api.side ? api.side() : 0; ctx.fillStyle = "#cfc8bd"; ctx.fillRect(-room, 0, W + 2 * room, 370);
            if (!draw3d(ctx)) window.Only3D.notice(ctx, -room, 0, W + 2 * room, 370, "stage", "#cfc8bd", "#1b2a26");      // no picture this moment: it is tried again
            ctx.textBaseline = "alphabetic"; drawerWords(ctx); return;
          }
          var isDark = !!(window.Stage3D && window.Stage3D.dark());
          var inPlace = placed() && scenes.draw(ctx, sceneId, W, 370, g.t, isDark, api.reduceMotion);    // the room or the view, and the table
          seated = inPlace && scenes.real() ? SEAT : null;  // in a 3D room you look from your seat; otherwise straight down
          var in3d = draw3d(ctx);                          // the bowl and pots in 3D; the words and buttons go on top
          if (g.phase === "done" && drawSurface(ctx)) in3d = true;   // the finished slime, glossy and round, on the table
          if (!in3d) { window.Only3D.notice(ctx, 0, 40, W, 290, g.phase === "done" && window.Only3D.fails("slime") ? "slime" : "stage", false, isDark ? "#ffffff" : "#1b2a26"); in3d = true; }      // no picture this moment: never the old flat bowl
          ctx.textBaseline = "alphabetic";
          if (g.home) { drawHome(ctx); if (g.menu) drawMenu(ctx); return; }
          drawTop(ctx);

          if (g.phase === "done") {                        // just the slime on the table
            if (!in3d) blobDraw(ctx);
            button(ctx, AGAIN, "Make another");
            if (surf && !surfFailed && surf.folded()) button(ctx, UNFOLD, "Unfold");
            if (surf && !surfFailed) PLAY.forEach(function (b) {
              var on = held === b.id || (b.id === "squeeze" && arrows.both) || (b.id === "stretch" && arrows.s) || (b.id === "merge" && arrows.left && arrows.right);
              ctx.globalAlpha = b.id === "merge" && !surf.inTwo() ? 0.45 : 1;       // nothing to merge until it has been stretched
              button(ctx, { x: b.x, y: PLAY_Y, w: PLAY_W, h: PLAY_H }, b.label, on ? "go" : "line"); ctx.globalAlpha = 1;
            });
            if (g.noteT > 0) api.plate(ctx, g.note, W / 2, 84, "go");
            if (g.menu) drawMenu(ctx);
            if (g.info) drawInfo(ctx);
            return;
          }

          if (g.phase === "add" && (g.drops.length || weight())) {
            button(ctx, EMPTY, "Empty bowl");
            button(ctx, STIR, "Stir it", "go");
          }

          // Bowl
          if (!in3d) {
          ctx.fillStyle = col.paper; ctx.strokeStyle = col.ink; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(CX, CY, BOWL, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

          // What is in the bowl. While you stir, the separate puddles fade into one blob.
          var poured = g.gr.glue + g.gr.water + g.gr.activator;      // what you have poured in lies in the bowl as a puddle
          if (poured > 0 && g.phase === "add") { ctx.save(); ctx.fillStyle = "#d9e6ea"; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(CX, CY, 10 + (BOWL - 18) * Math.sqrt(Math.min(1, poured / 165)), 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
          g.drops.forEach(function (key, i) {
            var ing = byKey(key);
            var a = i * 2.399 + g.spin, rad = 13 * Math.sqrt(i + 0.5) * (1 - 0.7 * f);
            var x = CX + Math.cos(a) * rad, y = CY + Math.sin(a) * rad;
            ctx.globalAlpha = (key === "activator" ? 0.55 : 0.92) * (1 - f);
            ctx.fillStyle = ing.colour;
            if (key === "glitter") {
              for (var d = 0; d < 7; d++) ctx.fillRect(x + Math.cos(d * 2.1) * 11 - 2, y + Math.sin(d * 2.1) * 11 - 2, 4, 4);
            } else {
              ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = col.line; ctx.lineWidth = 1; ctx.stroke();
            }
          });
          if (f > 0) {
            var wobble = api.reduceMotion ? 0 : Math.sin(g.t * 3) * 2;
            ctx.globalAlpha = f; ctx.fillStyle = rgb(slimeColour());
            ctx.beginPath(); ctx.ellipse(CX, CY, 58 + wobble, 58 - wobble, g.spin, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 0.35 * f; ctx.fillStyle = "#ffffff";
            ctx.beginPath(); ctx.ellipse(CX - 20, CY - 24, 16, 8, -0.5, 0, Math.PI * 2); ctx.fill();
          }
          }
          ctx.globalAlpha = 1;
          if (g.phase === "stir") {                        // progress ring round the bowl
            ctx.strokeStyle = col.go; ctx.lineWidth = 5; ctx.lineCap = "round";
            ctx.beginPath();
            for (var ra = 0; ra <= 64 * f; ra++) { var rp = onScreen(CX + Math.sin(ra / 64 * Math.PI * 2) * (BOWL + 8), CY - Math.cos(ra / 64 * Math.PI * 2) * (BOWL + 8), in3d ? RIM : 0); if (ra) ctx.lineTo(rp.x, rp.y); else ctx.moveTo(rp.x, rp.y); }
            ctx.stroke();
            ctx.lineCap = "butt";
          }

          // Pots
          var off = slideIn();
          ING.forEach(function (ing, i) {
            if (i >= BASE && g.bottleK < 0.02) return;       // the bottles have not come yet
            var x = TILE_X + i * (TILE_W + TILE_GAP) + (i >= BASE ? off : 0);
            ctx.globalAlpha = g.phase === "add" ? (gotScale ? 1 : 0.5) : 0.35;
            if (!in3d) {
            ctx.fillStyle = col.paper; ctx.strokeStyle = col.line; ctx.lineWidth = 1.5;
            ctx.fillRect(x, TILE_Y, TILE_W, TILE_H); ctx.strokeRect(x, TILE_Y, TILE_W, TILE_H);
            ctx.fillStyle = ing.colour; ctx.strokeStyle = col.ink; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(x + TILE_W / 2, TILE_Y + 26, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
            ctx.textAlign = "center"; ctx.font = "400 9.5px 'Atkinson Hyperlegible', Arial, sans-serif";
            var lp = in3d ? onScreen(x + TILE_W / 2, TILE_Y + 26, i >= BASE ? 50 : 30) : { x: x + TILE_W / 2, y: TILE_Y + 70 };   // the name floats just above its pot
            var lw = ctx.measureText(ing.label).width + 5;
            if (in3d) { ctx.fillStyle = col.card; ctx.fillRect(lp.x - lw / 2, lp.y - 20, lw, 14); }
            ctx.fillStyle = col.ink; ctx.fillText(ing.label, lp.x, lp.y - 9.5);
          });
          ctx.globalAlpha = 1;

          var mid = onScreen(CX, CY, in3d ? RIM : 0), low = onScreen(CX, CY + BOWL + 6, 0);
          if (g.phase === "add" && pour) {                 // what you are pouring, large, so that you can stop in time
            var pq = RECIPE[pour.i], pk = tooMuchOf(pq) ? "signal" : inRange(pq) ? "go" : "ink";
            api.plate(ctx, byKey(pq[0]).label + ": " + amount(grams(pq[0])) + " of " + show(pq[1]), W / 2, 98, pk);
            if (g.noteT > 0 && tooMuchOf(pq)) api.plate(ctx, g.note, W / 2, 122, "signal");
          }
          else if (g.noteT > 0) api.plate(ctx, g.note, W / 2, g.phase === "add" && gotScale ? 98 : Math.min(low.y, 250), "go");      // clear of the scale's screen
          else if (g.phase === "add" && !gotScale) api.plate(ctx, "The scale is in the drawer under the table", W / 2, FIND.y - 18, "ink");
          else if (g.phase === "add" && !g.drops.length && !weight()) api.plate(ctx, "Tap i for the recipe. Hold a pot to pour", W / 2, mid.y, "ink");
          if (g.phase === "add" && !gotScale) button(ctx, FIND, "Find the scale", "go");
          if (g.phase === "add" && gotScale) {             // what the scale reads, on its screen, and how much of the recipe is in
            var sc = in3d ? onScreen(LCD.x, LCD.y, 2) : { x: 40, y: 262 };
            ctx.font = "700 13px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            if (!in3d) { ctx.fillStyle = "#17241e"; ctx.fillRect(sc.x - 32, sc.y - 11, 64, 22); }
            ctx.fillStyle = "#86ffb6"; ctx.fillText(show(weight()), sc.x, sc.y + 1);
            var parts = RECIPE.map(function (q) { return byKey(q[0]).label + " " + amount(grams(q[0])) + "/" + show(q[1]); }), gap = units === "oz" ? 8 : 12, wide = -gap, px;
            ctx.font = "400 10.5px 'Atkinson Hyperlegible', Arial, sans-serif";
            parts.forEach(function (t) { wide += ctx.measureText(t).width + gap; });
            strip(ctx, W / 2 - wide / 2 - 8, 66, wide + 16, 18); px = W / 2 - wide / 2; ctx.textAlign = "left";
            parts.forEach(function (t, k) { ctx.fillStyle = tooMuchOf(RECIPE[k]) ? col.signal : inRange(RECIPE[k]) ? col.go : col.ink; ctx.fillText(t, px, 75.5); px += ctx.measureText(t).width + gap; });      // green: in the accepted range; red: too much
            ctx.textBaseline = "alphabetic";
          }
          if (g.menu) drawMenu(ctx);
          if (g.info) drawInfo(ctx);
        },

        down: function (pos) {
          if (g.menu) { menuTap(pos); return; }
          if (g.home) { homeTap(pos); return; }
          if (g.drawer) { drawerTap(); return; }
          if (g.info) { g.info = false; sfx("tap"); return; }
          if (inside(pos, BACK)) { goHome(); return; }
          if (inside(pos, GEAR)) { g.menu = true; sfx("tap"); return; }
          if (inside(pos, INFO)) { g.info = true; letGoAll(); sfx("tap"); return; }
          var at = onTable(pos);                           // buttons are on the screen; the bowl, pots and slime are on the table
          if (g.phase === "add") {
            if (!gotScale && inside(pos, FIND)) findScale();
            else if ((g.drops.length || weight()) && inside(pos, EMPTY)) empty();
            else if ((g.drops.length || weight()) && inside(pos, STIR)) startStir();
            else { var tile = tileAt(at.x, at.y); if (tile) { if (ING.indexOf(tile) < BASE) startPour(ING.indexOf(tile)); else add(tile.key); } }
          } else if (g.phase === "stir") {
            g.stirring = true; g.lastA = pointerAngle(at); ptr = at;
          } else if (inside(pos, AGAIN)) { letGoAll(); reset(); newIdea(); showIdea(); }
          else if (surf && !surfFailed && playAt(pos)) { var what = playAt(pos); if (what === "bounce") bounce(); else { held = what; hands(); } }
          else if (surf && !surfFailed && surf.folded() && inside(pos, UNFOLD)) { surf.unfold(); sfx("swish"); }
          else {
            blobTouch(at); var did = surf && !surfFailed ? surf.press(at.x, at.y) : "";
            if (did === "fold") sfx("swish");
            touch = { x: at.x, y: at.y, fold: did === "fold" };      // your finger pokes it, or pinches its edge to fold it
          }
        },
        move: function (pos) {
          if (g.menu || g.info || g.home) return;
          pos = onTable(pos);
          if (g.phase === "done") { blobDrag(pos); if (surf) surf.drag(pos.x, pos.y); if (touch) { touch.x = pos.x; touch.y = pos.y; } return; }
          if (g.phase !== "stir" || !g.stirring) return;
          ptr = pos;
          var dx = pos.x - CX, dy = pos.y - CY;
          if (dx * dx + dy * dy < 14 * 14) { g.lastA = null; return; }   // too near the middle to tell the direction
          var a = pointerAngle(pos);
          if (g.lastA !== null) {
            var d = a - g.lastA;
            if (d > Math.PI) d -= Math.PI * 2;
            if (d < -Math.PI) d += Math.PI * 2;
            if (Math.abs(d) < 1) stirBy(d);
          }
          g.lastA = a;
        },
        up: function () { stopPour(); touch = null; g.stirring = false; g.lastA = null; blobRelease(); if (surf) surf.release(); if (held) { held = ""; hands(); } },
        cancel: function () { stopPour(); touch = null; g.stirring = false; g.lastA = null; g.keyStir = false; blobRelease(); if (surf) surf.release(); letGoAll(); },
        key: function (key, isDown, e) {
          if (g.menu) { if (isDown && (key === "Escape" || key === "Enter")) g.menu = false; return true; }
          if (g.home) { if (isDown && (key === "Enter" || key === " ")) play(); return key === "Enter" || key === " "; }
          if (g.drawer) { if (isDown && (key === "Enter" || key === " ")) drawerTap(); else if (isDown && key === "Escape") g.drawer = null; return true; }
          if (isDown && key === "Escape") { goHome(); return true; }      // back to the home page
          if (isDown && key === "Enter" && g.phase === "add" && !gotScale) { findScale(); return true; }
          if (g.info) { if (isDown) g.info = false; return true; }
          if (isDown && (key === "i" || key === "I")) { g.info = true; letGoAll(); return true; }
          // The finished slime: B makes it bounce, and holding the up and down arrows together squeezes it.
          var arrow = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", s: "s", S: "s" }[key];
          if (arrow && g.phase === "done") { arrows[arrow] = isDown; hands(); return true; }
          if (arrow && arrow !== "s") return false;
          if ((key === "b" || key === "B") && g.phase === "done") { if (isDown && !(e && e.repeat)) bounce(); return true; }
          if ((key === "n" || key === "N") && g.phase === "done") { if (isDown && !(e && e.repeat) && surf && !surfFailed) surf.next(); return true; }      // choose the next piece
          if (key === " ") { g.keyStir = isDown; if (isDown) begin(); return true; }
          if (key >= "1" && key <= "3" && g.phase === "add") { if (!isDown) stopPour(); else if (!(e && e.repeat)) startPour(Number(key) - 1); return true; }      // hold to pour
          if (!isDown) return false;
          if (key >= "1" && key <= "7") { add(ING[Number(key) - 1].key); return true; }
          if (key === "e" || key === "E") { empty(); return true; }
          if ((key === "s" || key === "S") && g.phase === "add" && (g.drops.length || weight())) { startStir(); return true; }
          return false;
        },
        status: function () {
          var level = "Mix what you like. Tap i for colour recipes";
          if (g.home) return ["Slime lab", "Press play to start"];
          if (g.drawer) return ["Fetching the scale", g.drawer.step === 1 ? "Tap the drawer to open it" : g.drawer.step === 3 ? "Tap the scale to take it out" : "Squatting at the drawer"];
          if (g.phase === "add" && !gotScale) return ["The scale is in the drawer", "Tap Find the scale"];
          if (g.phase === "add") return [show(weight()) + " in the bowl", baseDone() ? "Add colouring, then Stir it" : "Recipe: " + recipeWords()];
          if (g.phase === "done") return ["Your slime is ready", "Poke, fold, squeeze, stretch or bounce it"];
          if (g.phase === "stir") return ["Stirred " + Math.floor(g.angle / (Math.PI * 2)) + " of " + g.turns + " turns", "Stir in circles"];
          return [g.drops.length + " of " + MAX_DROPS + " scoops in the bowl", level];
        }
      };
    }
  });
})();
