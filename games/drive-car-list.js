// The cars you can choose in Drive around: each model, its versions with their prices, the paint
// colours each version comes in, and how each one is shaped and dressed.
// All sizes are in metres. "u" is measured back from the nose of the car.
//
// The makes and models are made up: the names are changed on purpose from the well-known cars
// whose size and style these follow, but kept close enough that players can tell which is which.
// The version names are made up too. Paint colours are matched by eye.
(function () {
  var D = window.DriveCars, car = D.car;
  // A paint: its name, its colour, and its finish. "metal" has fine metal flakes under the
  // lacquer, "pearl" a soft pearl glow, "solid" is plain gloss, "satin" a soft half-matt.
  function col(name, hex, finish) { return { name: name, hex: hex, finish: finish || "metal" }; }

  // ---- Tezla paint (the same colours across the range; which version gets which is set below).
  var T = {
    grey: col("Stealth Grey", "#45474b"), white: col("Pearl White Multi-Coat", "#f1f1ee", "pearl"), black: col("Diamond Black", "#0e0e11"),
    marine: col("Marine Blue", "#1f4c86"), frost: col("Frost Blue Metallic", "#9db3c6"), glacier: col("Glacier Blue", "#8194a6"),
    quick: col("Quicksilver", "#a9acb0"), red: col("Ultra Red", "#b3101f")
  };
  // A wheel: its size in inches, the tyre's full height and width, and how its face looks.
  function wheelOf(inch, tyreDia, width, look) { return { R: tyreDia / 2, width: width, rimR: inch * 0.0127 + 0.022, look: look }; }

  // What most cars share down their sides: door lines, handles, mirrors and (for some) dark arch trims.
  function sides(p, sh, on, o) {
    if (o.arch) [sh.axF, sh.axR].forEach(function (ax) { on.onArch(p, sh, o.arch, ax, sh.Ra - 0.005, sh.Ra + (o.band || 0.05), 0, o.square); });
    if (o.badge) on.onSide(p, sh, "black", sh.axF + sh.Ra + 0.1, sh.axF + sh.Ra + 0.24, o.badge - 0.022, o.badge + 0.022, 2, 1, 0.008, o.badge - 0.004, o.badge + 0.004);      // the small dark side camera behind the front wheel
    o.seams.forEach(function (u) { on.onSide(p, sh, "seam", u - 0.005, u + 0.005, sh.bot(u) + 0.13, sh.belt(u) - 0.02, 1, 6, 0.003); });
    // Door handles. Flush ones are just a dark line in the door. Pull handles (o.handle names what they are made of)
    // are a bar standing off the door, over a dark cup for the fingers, so they catch the light and show from any side.
    o.handles.forEach(function (h) {
      if (!o.handle) { on.onSide(p, sh, "seam", h[0], h[0] + 0.19, h[1], h[1] + 0.018, 3, 1, 0.004); return; }
      on.onSide(p, sh, "seam", h[0] - 0.01, h[0] + 0.22, h[1] - 0.04, h[1] + 0.034, 3, 1, 0.004);      // the cup shows as a shadow under the bar
      on.onHandle(p, sh, o.handle, h[0], h[0] + 0.21, h[1] + 0.022, 0.046, 0.034);
    });
    on.mirrors(p, sh, o.mirror[0], o.mirror[1], o.cap || "paintParts");
    on.onTop(p, sh, "black", sh.S.cowl - 0.06, sh.S.cowl + 0.02, -sh.hw * 0.76, sh.hw * 0.76, 8, 1, 0.006);      // the dark strip at the foot of the windscreen
    if (o.brow) on.onSide(p, sh, o.brow, sh.S.sg[0], sh.S.sg[1], 0, 0, 14, 1, 0.006, 0, 0);
  }
  // The fine dark gaps round the bonnet (x0: half its width at the nose, x1: at the windscreen) and, at the back, round the boot lid or tailgate.
  function gaps(p, sh, on, o) {
    var S = sh.S;
    if (o.bonnet) [1, -1].forEach(function (sx) { on.onTop(p, sh, "seam", o.bonnet[0], S.cowl - 0.07, sx * o.bonnet[1], sx * (o.bonnet[1] + 0.008), 1, 10, 0.003, sx * o.bonnet[2], sx * (o.bonnet[2] + 0.008)); });
    if (o.bonnet) on.onTop(p, sh, "seam", o.bonnet[0] - 0.008, o.bonnet[0], -o.bonnet[1], o.bonnet[1], 10, 1, 0.003);
    if (o.lid) {                                           // [half width, bottom, top]
      on.onEnds(p, sh, "seam", true, [[o.lid[0], o.lid[1]], [o.lid[0] + 0.008, o.lid[1]], [o.lid[0] + 0.008, o.lid[2]], [o.lid[0], o.lid[2]]], 1, 6, 0.004);
      on.onEnd(p, sh, "seam", true, [[-o.lid[0], o.lid[1] - 0.008], [o.lid[0], o.lid[1] - 0.008], [o.lid[0], o.lid[1]], [-o.lid[0], o.lid[1]]], 10, 1, 0.004);
    }
    if (o.flap) on.onSide(p, sh, "seam", o.flap[0], o.flap[0] + 0.006, o.flap[1], o.flap[1] + 0.13, 1, 2, 0.003);      // the edge of the charging or fuel flap
  }
  // A thin bright or dark line along the foot of the side windows.
  function waist(p, sh, on, name) {
    var S = sh.S, n = 16, rows = { 1: [[], []], "-1": [[], []] };
    for (var i = 0; i <= n; i++) {
      var u = S.sg[0] + (S.sg[1] - S.sg[0]) * i / n, y = sh.belt(u) + 0.004;
      [1, -1].forEach(function (sx) { [0, 0.016].forEach(function (dy, k) { rows[sx][k].push([sx * (sh.sideX(u, y + dy) + 0.005), y + dy, sh.z(u)]); }); });
    }
    p.grid(name, rows[1], true); p.grid(name, rows[-1], false);
  }

  // "top" is a car's top speed in km/h, from its maker's own figures: on the car, or on one version where that one differs.
  // (Tezla: 201, Performance 250 for the Type Y and 261 for the Type 3, over 400 for the Roadstar. Toyoka: held to 180.)
  // ======== Tezla Type Y ========
  car("y", {
    make: "Tezla", name: "Type Y", ev: true, top: 201, colours: T, lampY: 1.03, headY: 0.78,
    trims: [
      { id: "standard", name: "Standard", sub: "Rear-wheel drive", cost: 0, paint: ["black", "grey", "white"], bars: false, lampKey: "plain",
        wheel: wheelOf(18, 0.716, 0.235, { kind: "cover", colour: "#1d2023", blade: "#4c5056", rim: "#2b2e32", spokes: 5, wide: 0.62, tip: 0.34, sweep: 0.55 }) },
      { id: "premium-rwd", name: "Premium", sub: "Rear-wheel drive", cost: 250, paint: ["grey", "white", "black", "marine", "glacier", "quick", "red"], bars: true,
        wheel: wheelOf(19, 0.714, 0.255, { kind: "twin", colour: "#b4b8bd", pocket: "#484b50", hub: "#1b1d20", spokes: 5, wide: 0.1, tip: 0.29, spread: 0.3, sweep: 0.5 }) },      // the 19-inch aero wheel: five pairs of broad silver blades swept round a dark hub, with only narrow gaps between them
      { id: "premium-awd", name: "Premium", sub: "All-wheel drive", cost: 320, paint: ["grey", "white", "black", "marine", "glacier", "quick", "red"], bars: true,
        wheel: wheelOf(20, 0.714, 0.255, { kind: "twin", colour: "#c2c6cb", pocket: "#141517", hub: "#1b1d20", spokes: 5, wide: 0.12, tip: 0.15, spread: 0.23, sweep: 0.4 }) },      // the 20-inch wheel: five twisted pairs of slim bright spokes with black flanks, open between them
      { id: "performance", name: "Performance", sub: "All-wheel drive", cost: 450, paint: ["grey", "white", "black", "marine", "frost", "glacier", "quick", "red"], bars: true, perf: true, drop: 0.014, top: 250,
        wheel: wheelOf(21, 0.72, 0.265, { kind: "spokes", colour: "#34363a", spokes: 10, wide: 0.13, tip: 0.17, caliper: "#c8141c", matt: true, dish: 0.055 }) }
    ],
    // Lamp pictures. Standard: slim lamps at the corners. The others: three small lenses in a dark slot under the light bar.
    lamps: {
      head: function (d, trim) {
        if (trim.bars) { d.shape([[0, 0.12], [0.1, 0.04], [0.92, 0.1], [1, 0.22], [1, 0.96], [0, 0.88]]); d.lens(0.29, 0.52, 0.3, 0.46, 0.7); d.lens(0.69, 0.55, 0.3, 0.46, 0.7); d.line([[0.08, 0.86], [0.92, 0.92]], 0.05, 0.5); }
        else { d.shape([[0, 0.3], [0.55, 0.1], [1, 0.28], [1, 0.95], [0.5, 0.82], [0, 0.6]]); d.line([[0.05, 0.48], [0.5, 0.7], [0.95, 0.84]], 0.13); d.lens(0.56, 0.38, 0.11, 0.24); d.lens(0.74, 0.42, 0.11, 0.24); }
      },
      tail: function (d) {                                 // a C-shaped strip of light round each corner lamp
        d.shape([[0, 0.3], [0.75, 0.08], [1, 0.25], [1, 0.95], [0.6, 0.98], [0, 0.72]], 0.46);
        d.line([[0.06, 0.6], [0.6, 0.82], [0.92, 0.8], [0.92, 0.32], [0.72, 0.24], [0.1, 0.42]], 0.12); d.stripes(0.3, 0.8, [0.5, 0.6], 0.03, 0.7);
      }
    },
    shape: function (trim) {
      return {
        L: 4.79, W: 1.92, wb: 2.89, fo: 0.89, R: trim.wheel.R, tw: trim.wheel.width, track: 1.66, gh: 0.57, roofW: 0.57, archGap: 0.032,
        top: [[0, 0.68], [0.015, 0.765], [0.05, 0.83], [0.12, 0.875], [0.3, 0.935], [0.8, 1.025], [1.15, 1.085], [1.5, 1.3], [1.95, 1.51], [2.25, 1.605], [2.6, 1.624], [3.2, 1.592], [3.75, 1.49], [4.15, 1.35], [4.42, 1.245], [4.52, 1.22], [4.6, 1.14], [4.7, 1.02], [4.765, 0.9], [4.79, 0.78]],
        belt: [[0, 0.66], [0.05, 0.795], [0.4, 0.89], [1, 0.985], [1.3, 1.015], [2.5, 1.045], [3.6, 1.11], [4.2, 1.19], [4.5, 1.21], [4.62, 1.08], [4.79, 0.76]],
        bot: [[0, 0.3], [0.03, 0.245], [0.1, 0.21], [0.3, 0.192], [0.6, 0.19], [4.1, 0.19], [4.45, 0.22], [4.68, 0.27], [4.76, 0.3], [4.79, 0.34]],
        plan: [[0, 0.5], [0.03, 0.62], [0.08, 0.73], [0.16, 0.83], [0.28, 0.905], [0.42, 0.95], [0.6, 0.98], [0.85, 1], [3.85, 1], [4.2, 0.985], [4.45, 0.955], [4.62, 0.905], [4.73, 0.83], [4.79, 0.7]],
        roofPlan: [[0, 1], [2.6, 1], [4, 0.95], [4.6, 0.88]], tuck: 0.04, shoulder: 0.78, glassDrop: 0.1,
        cowl: 1.19, roofA: 2.1, roofB: 3.35, glassEnd: 4.44, sg: [1.5, 4.02], pillars: [[2.47, 2.57, "black"], [3.42, 3.48, "black"]], roof: "glass", clad: "clad"
      };
    },
    dress: function (p, sh, trim, on) {
      var L = sh.L;
      // Front. Standard: slim one-piece lamps. The others: a light bar right across, with the main lamps set lower.
      if (trim.bars) {
        // The light bar: level across the middle, lifting a little towards each end.
        on.onEnd(p, sh, "lamp", false, [[-0.5, 0.758], [0.5, 0.758], [0.5, 0.798], [-0.5, 0.798]], 12, 1, 0.005);
        on.onEnds(p, sh, "lamp", false, [[0.5, 0.758], [0.88, 0.782], [0.88, 0.822], [0.5, 0.798]], 8, 1, 0.005);
        on.onEnd(p, sh, "head", false, [[-0.5, 0.77], [0.5, 0.77], [0.5, 0.787], [-0.5, 0.787]], 12, 1, 0.01);
        on.onEnds(p, sh, "head", false, [[0.5, 0.77], [0.86, 0.793], [0.86, 0.81], [0.5, 0.787]], 8, 1, 0.01);
        // Under each end of it: a tall dark slot down the corner of the bumper, with the main lamp at its top.
        on.onEnds(p, sh, "black", false, [[0.75, 0.32], [0.84, 0.35], [0.85, 0.62], [0.72, 0.6]], 4, 6, 0.006);
        on.onEnds(p, sh, "headUnit", false, [[0.6, 0.59], [0.86, 0.614], [0.86, 0.712], [0.6, 0.684]], 6, 3, 0.011, [0, 0, 1, 1]);
        on.onEnds(p, sh, "blinkR", false, [[0.62, 0.668], [0.85, 0.692], [0.85, 0.706], [0.62, 0.682]], 5, 1, 0.016);      // the front turn signal: a strip along the top of the lamp
      } else {
        on.onEnds(p, sh, "headUnit", false, [[0.36, 0.71], [0.9, 0.742], [0.9, 0.84], [0.36, 0.8]], 9, 3, 0.008, [0, 0, 1, 1]);
        on.onEnds(p, sh, "blinkR", false, [[0.42, 0.749], [0.88, 0.806], [0.88, 0.826], [0.42, 0.769]], 8, 1, 0.014);      // the front turn signal: the strip of light itself turns amber
      }
      on.onEnd(p, sh, "black", false, trim.perf ? [[-0.72, 0.26], [0.72, 0.26], [0.62, 0.45], [-0.62, 0.45]] : [[-0.6, 0.3], [0.6, 0.3], [0.5, 0.43], [-0.5, 0.43]], 12, 3);
      if (trim.perf) p.wing("black", 0, 0.215, sh.z(0.09), { w: 1.56, c: 0.2, t: 0.03, sweep: -0.1 });      // the longer front lip
      // Rear. Premium and Performance: a red band right across the tailgate. Standard: a lamp at each corner, joined by a plain black strip.
      on.onEnd(p, sh, "lamp", true, [[-0.68, 0.99], [0.68, 0.99], [0.68, 1.06], [-0.68, 1.06]], 16, 1, 0.005);
      if (trim.bars) on.onEnd(p, sh, "tail", true, [[-0.66, 1.005], [0.66, 1.005], [0.66, 1.045], [-0.66, 1.045]], 16, 1, 0.01);
      on.onEnds(p, sh, "tailUnit", true, [[0.54, 0.935], [0.93, 0.955], [0.93, 1.12], [0.54, 1.085]], 8, 3, 0.011, [0, 0, 1, 1]);
      on.onEnds(p, sh, "blinkR", true, [[0.74, 0.955], [0.905, 0.968], [0.905, 1.0], [0.74, 0.99]], 5, 1, 0.015);
      on.onEnds(p, sh, "reverse", true, [[0.48, 0.955], [0.6, 0.96], [0.6, 0.995], [0.48, 0.99]], 3, 1, 0.013);
      on.onEnd(p, sh, "black", true, [[-0.8, 0.28], [0.8, 0.28], [0.86, 0.5], [-0.86, 0.5]], 12, 3);
      on.onEnd(p, sh, "plate", true, [[-0.26, 0.72], [0.26, 0.72], [0.26, 0.84], [-0.26, 0.84]], 3, 1, 0.012);
      on.onEnds(p, sh, "tail", true, [[0.6, 0.4], [0.8, 0.4], [0.8, 0.43], [0.6, 0.43]], 3, 1, 0.012);
      on.onTop(p, sh, "high", 4.46, 4.5, -0.3, 0.3, 6, 1, 0.01);
      if (trim.perf) {
        p.wing("black", 0, sh.top(4.5) + 0.035, sh.z(4.53), { w: 1.3, c: 0.15, t: 0.028, tilt: -0.12, bow: 0.03, sweep: 0.05 });      // the carbon-fibre spoiler
        p.wing("black", 0, 0.27, sh.z(L - 0.08), { w: 1.36, c: 0.16, t: 0.05, sweep: 0.08 });
      }
      sides(p, sh, on, { arch: "clad", band: 0.04, seams: [1.5, 2.52, 3.5], handles: [[2.28, 0.95], [3.24, 0.98]], mirror: [1.58, 1.1], badge: 0.86 });
      gaps(p, sh, on, { bonnet: [0.2, 0.62, 0.8], lid: [0.62, 0.56, 0.96], flap: [4.2, 0.9] });
      waist(p, sh, on, "black");
    }
  });

  // ======== Tezla Type 3 ========
  car("3", {
    make: "Tezla", name: "Type 3", ev: true, top: 201, colours: T, lampY: 0.95, headY: 0.65,
    trims: [
      { id: "standard", name: "Standard", sub: "Rear-wheel drive", cost: 180, paint: ["grey", "white", "black"],
        wheel: wheelOf(18, 0.672, 0.235, { kind: "cover", colour: "#1d2023", blade: "#44484d", rim: "#2b2e32", spokes: 9, wide: 0.36, tip: 0.24, sweep: 0.6 }) },
      { id: "premium-rwd", name: "Premium", sub: "Rear-wheel drive", cost: 230, paint: ["grey", "white", "black", "marine", "glacier", "quick", "red"],
        wheel: wheelOf(18, 0.672, 0.235, { kind: "cover", colour: "#1e2124", blade: "#a4a8ad", rim: "#2b2e32", spokes: 10, wide: 0.3, tip: 0.21, sweep: 0.5 }) },      // the 18-inch aero wheel: silver swept blades on a dark cover
      { id: "premium-awd", name: "Premium", sub: "All-wheel drive", cost: 290, paint: ["grey", "white", "black", "marine", "glacier", "quick", "red"],
        wheel: wheelOf(19, 0.672, 0.235, { kind: "twin", colour: "#b6babf", pocket: "#2e3034", hub: "#1b1d20", spokes: 5, wide: 0.11, tip: 0.19, spread: 0.3, sweep: 0.16 }) },      // the 19-inch wheel: five pairs of bright blades that open out to the rim, dark between them
      { id: "performance", name: "Performance", sub: "All-wheel drive", cost: 400, paint: ["grey", "white", "black", "marine", "frost", "glacier", "quick", "red"], perf: true, drop: 0.01, top: 261,
        wheel: wheelOf(20, 0.672, 0.255, { kind: "twin", colour: "#34363a", spokes: 5, wide: 0.13, tip: 0.13, spread: 0.24, caliper: "#c8141c", matt: true, dish: 0.055 }) }
    ],
    lamps: {
      head: function (d) { d.shape([[0, 0.36], [0.7, 0.06], [1, 0.3], [1, 0.94], [0.55, 0.8], [0, 0.58]]); d.line([[0.04, 0.48], [0.55, 0.7], [0.95, 0.84]], 0.12); d.lens(0.58, 0.38, 0.11, 0.24); d.lens(0.76, 0.42, 0.11, 0.24); },
      tail: function (d) { d.shape([[0, 0.14], [0.8, 0.04], [1, 0.16], [1, 0.9], [0.8, 0.98], [0, 0.86]], 0.44); d.line([[0.1, 0.74], [0.86, 0.78], [0.88, 0.24], [0.1, 0.28]], 0.17); d.stripes(0.2, 0.68, [0.51], 0.05, 0.68); }      // the C-shaped strip
    },
    shape: function (trim) {
      return {
        L: 4.72, W: 1.85, wb: 2.875, fo: 0.868, R: trim.wheel.R, tw: trim.wheel.width, track: 1.6, gh: 0.5, roofW: 0.53, archGap: 0.03,
        top: [[0, 0.56], [0.015, 0.62], [0.05, 0.663], [0.12, 0.694], [0.4, 0.765], [0.9, 0.865], [1.28, 0.92], [1.7, 1.2], [2.05, 1.375], [2.4, 1.433], [2.7, 1.441], [3.2, 1.4], [3.7, 1.275], [4.1, 1.125], [4.3, 1.065], [4.62, 1.07], [4.675, 1.01], [4.705, 0.9], [4.72, 0.74]],
        belt: [[0, 0.55], [0.06, 0.635], [0.4, 0.72], [1, 0.83], [1.35, 0.895], [2.5, 0.935], [3.6, 0.985], [4.2, 1.03], [4.6, 1.045], [4.68, 0.95], [4.72, 0.72]],
        bot: [[0, 0.26], [0.03, 0.21], [0.1, 0.176], [0.3, 0.158], [0.6, 0.155], [4.1, 0.16], [4.4, 0.2], [4.62, 0.25], [4.7, 0.28], [4.72, 0.32]],
        plan: [[0, 0.48], [0.03, 0.6], [0.08, 0.71], [0.16, 0.81], [0.28, 0.89], [0.42, 0.94], [0.6, 0.972], [0.9, 0.994], [1.2, 1], [3.75, 1], [4.15, 0.985], [4.4, 0.955], [4.56, 0.905], [4.66, 0.83], [4.72, 0.7]],
        roofPlan: [[0, 1], [2.6, 1], [3.9, 0.95], [4.4, 0.9]], tuck: 0.045, shoulder: 0.78, glassDrop: 0.09,
        cowl: 1.3, roofA: 2.12, roofB: 3.15, glassEnd: 4.28, sg: [1.58, 3.95], pillars: [[2.44, 2.54, "black"], [3.32, 3.38, "black"]], roof: "glass"
      };
    },
    dress: function (p, sh, trim, on) {
      var L = sh.L;
      on.onEnds(p, sh, "headUnit", false, [[0.34, 0.58], [0.86, 0.612], [0.86, 0.72], [0.34, 0.668]], 9, 3, 0.008, [0, 0, 1, 1]);
      on.onEnds(p, sh, "blinkR", false, [[0.4, 0.619], [0.84, 0.684], [0.84, 0.703], [0.4, 0.638]], 8, 1, 0.014);        // the front turn signal: the strip of light itself turns amber
      on.onEnd(p, sh, "black", false, trim.perf ? [[-0.7, 0.22], [0.7, 0.22], [0.6, 0.4], [-0.6, 0.4]] : [[-0.55, 0.25], [0.55, 0.25], [0.45, 0.37], [-0.45, 0.37]], 12, 3);
      if (trim.perf) { p.wing("black", 0, 0.175, sh.z(0.09), { w: 1.5, c: 0.2, t: 0.03, sweep: -0.1 }); on.onEnds(p, sh, "black", false, [[0.62, 0.36], [0.8, 0.38], [0.8, 0.52], [0.62, 0.5]], 4, 3); }
      // Rear: a C-shaped lamp at each corner, and the number plate low in the bumper.
      on.onEnds(p, sh, "tailUnit", true, [[0.42, 0.885], [0.9, 0.885], [0.9, 1.005], [0.42, 0.995]], 8, 3, 0.01, [0, 0, 1, 1]);
      on.onEnds(p, sh, "blinkR", true, [[0.72, 0.905], [0.885, 0.905], [0.885, 0.94], [0.72, 0.94]], 5, 1, 0.018);
      on.onEnds(p, sh, "reverse", true, [[0.52, 0.93], [0.62, 0.93], [0.62, 0.96], [0.52, 0.96]], 3, 1, 0.018);
      on.onEnd(p, sh, "black", true, [[-0.7, 0.24], [0.7, 0.24], [0.76, 0.4], [-0.76, 0.4]], 12, 3);
      on.onEnd(p, sh, "plate", true, [[-0.26, 0.5], [0.26, 0.5], [0.26, 0.62], [-0.26, 0.62]], 3, 1, 0.012);
      on.onTop(p, sh, "high", 4.2, 4.24, -0.28, 0.28, 6, 1, 0.012);
      if (trim.perf) {
        p.wing("black", 0, sh.top(4.62) + 0.028, sh.z(4.63), { w: 1.24, c: 0.12, t: 0.025, tilt: -0.14, bow: 0.02, sweep: 0.04 });      // the carbon-fibre lip on the boot lid
        p.wing("black", 0, 0.24, sh.z(L - 0.08), { w: 1.26, c: 0.16, t: 0.055, sweep: 0.08 });
      }
      sides(p, sh, on, { seams: [1.55, 2.5, 3.45], handles: [[2.25, 0.86], [3.2, 0.89]], mirror: [1.64, 0.97], badge: 0.74 });
      gaps(p, sh, on, { bonnet: [0.2, 0.58, 0.77], lid: [0.6, 0.66, 0.88], flap: [4.15, 0.8] });
      waist(p, sh, on, "black");
    }
  });

  // ======== Tezla Roadstar ========
  // The new design shown in October 2026: a low wedge of flat planes, white over a black lower body.
  car("roadster", {
    make: "Tezla", name: "Roadstar", ev: true, top: 400, colours: { ano: col("Ano White", "#e3e5e4", "satin") }, lampY: 0.75, headY: 0.42,
    trims: [
      { id: "performance", name: "Performance", sub: "Rear-wheel drive", cost: 900, paint: ["ano"],
        wheel: wheelOf(20, 0.69, 0.3, { kind: "spokes", colour: "#2b2d30", spokes: 12, wide: 0.09, tip: 0.13, matt: true, dish: 0.06 }) }
    ],
    lamps: {
      head: function (d) {                                 // a sharp sliver: a hair-line of light over two small lenses
        d.shape([[0, 0.2], [0.6, 0.05], [1, 0.45], [1, 0.98], [0.45, 0.7], [0, 0.45]]);
        d.line([[0.04, 0.36], [0.5, 0.6], [0.95, 0.88]], 0.1); d.lens(0.55, 0.32, 0.12, 0.2); d.lens(0.74, 0.44, 0.12, 0.2);
      },
      tail: function (d) { d.shape([[0, 0.62], [0.7, 0.62], [0.74, 0.05], [1, 0.05], [1, 0.9], [0, 0.9]], 0.4); d.line([[0.03, 0.75], [0.86, 0.75], [0.86, 0.14]], 0.12); }
    },
    shape: function (trim) {
      return {
        L: 4.5, W: 2.0, wb: 2.825, fo: 0.9, R: trim.wheel.R, tw: trim.wheel.width, track: 1.69, gh: 0.34, roofW: 0.5, archGap: 0.028, flare: 0.024,
        top: [[0, 0.46], [0.03, 0.52], [0.5, 0.6], [1.2, 0.73], [1.55, 0.79], [2.1, 1.02], [2.45, 1.13], [2.75, 1.14], [3.2, 1.08], [3.8, 0.95], [4.25, 0.88], [4.42, 0.86], [4.475, 0.8], [4.5, 0.68]],
        belt: [[0, 0.45], [0.45, 0.66], [0.9, 0.775], [1.35, 0.76], [1.7, 0.77], [2.8, 0.82], [3.3, 0.88], [3.72, 0.925], [4.2, 0.89], [4.45, 0.78], [4.5, 0.66]],
        bot: [[0, 0.24], [0.04, 0.17], [0.15, 0.13], [0.5, 0.12], [4, 0.12], [4.3, 0.17], [4.46, 0.24], [4.5, 0.3]],
        plan: [[0, 0.7], [0.1, 0.82], [0.6, 0.92], [1.6, 0.96], [3.2, 1], [4.2, 0.99], [4.45, 0.94], [4.5, 0.88]],
        roofPlan: [[0, 1], [2.8, 1], [3.5, 0.86], [4.1, 0.66]], tuck: 0.06, shoulder: 0.84, shelf: 0.07, crease: [6],
        cowl: 1.56, roofA: 2.35, roofB: 2.95, glassEnd: 4.12, sg: [1.85, 3.15], pillars: [], roof: "glass", clad: "black"
      };
    },
    dress: function (p, sh, trim, on) {
      on.onEnds(p, sh, "headUnit", false, [[0.36, 0.425], [0.86, 0.47], [0.86, 0.575], [0.36, 0.5]], 9, 3, 0.008, [0, 0, 1, 1]);
      on.onEnds(p, sh, "blinkR", false, [[0.4, 0.453], [0.84, 0.541], [0.84, 0.558], [0.4, 0.47]], 8, 1, 0.014);          // the front turn signal
      on.onEnd(p, sh, "black", false, [[-0.8, 0.14], [0.8, 0.14], [0.74, 0.34], [-0.74, 0.34]], 12, 3);
      on.onEnd(p, sh, "lamp", true, [[-0.9, 0.722], [0.9, 0.722], [0.9, 0.778], [-0.9, 0.778]], 18, 1, 0.006);
      on.onEnd(p, sh, "tail", true, [[-0.86, 0.735], [0.86, 0.735], [0.86, 0.765], [-0.86, 0.765]], 18, 1, 0.011);
      on.onEnds(p, sh, "tailUnit", true, [[0.62, 0.63], [0.93, 0.63], [0.93, 0.79], [0.62, 0.79]], 6, 4, 0.013, [0, 0, 1, 1]);      // the strip turns down at each corner
      on.onEnds(p, sh, "blinkR", true, [[0.66, 0.735], [0.88, 0.735], [0.88, 0.765], [0.66, 0.765]], 5, 1, 0.016);
      on.onEnds(p, sh, "reverse", true, [[0.3, 0.68], [0.42, 0.68], [0.42, 0.7], [0.3, 0.7]], 3, 1, 0.014);
      on.onEnd(p, sh, "black", true, [[-0.86, 0.14], [0.86, 0.14], [0.9, 0.62], [-0.9, 0.62]], 12, 4);
      on.onEnd(p, sh, "plate", true, [[-0.26, 0.42], [0.26, 0.42], [0.26, 0.54], [-0.26, 0.54]], 3, 1, 0.014);
      on.onTop(p, sh, "high", 3.8, 3.83, -0.25, 0.25, 6, 1, 0.012);
      // Under the tail: a black diffuser with a row of round nozzles, as on the show car.
      [-0.39, -0.13, 0.13, 0.39].forEach(function (x) { p.tube("silver", [[x, 0.27, sh.z(sh.L) - 0.16], [x, 0.27, sh.z(sh.L) - 0.05], [x, 0.27, sh.z(sh.L) + 0.02]], function (t) { return 0.04 + 0.012 * t; }, true); });
      [-0.62, 0.62].forEach(function (x) { p.wing("black", x, 0.24, sh.z(sh.L) - 0.02, { w: 0.03, c: 0.3, t: 0.2 }); });      // the fins at each side of it
      on.onTop(p, sh, "paintParts", 2.36, 2.96, -0.07, 0.07, 2, 4, 0.008);                         // the spine down the middle of the roof
      sides(p, sh, on, { seams: [1.75, 3.0], handles: [], mirror: [1.95, 0.84], cap: "black" });
      on.onSide(p, sh, "black", 1.0, 3.5, 0.12, 0.3, 10, 3, 0.006, 0.12, 0.42);                    // the black lower body, rising towards the back
    }
  });

  // ---- Toyoka paint. Names differ from country to country; these are the ones used in North
  // America, or the local name for a colour sold only elsewhere.
  var Y = {
    ice: col("Ice Cap", "#f2f3f1", "solid"), pearl: col("Wind Chill Pearl", "#ecede8", "pearl"), black: col("Midnight Black Metallic", "#0f1012"), storm: col("Storm Cloud", "#5a6068", "solid"),
    meteor: col("Meteor Shower", "#6f685e"), blue: col("Blueprint", "#1d2942"), ruby: col("Ruby Flare Pearl", "#9c1b24", "pearl"), everest: col("Everest", "#2f4745"),
    rock: col("Urban Rock", "#8b8678", "solid"), hot: col("Supersonic Red", "#c5161d", "pearl"),
    inked: col("Inked", "#101114"), under: col("Underground", "#3f4144"), celest: col("Celestite", "#8d989f"), silver: col("Classic Silver Metallic", "#b3b6b9"),
    bluem: col("Blue Metallic", "#2a4a7a"), massive: col("Massive Grey", "#5a6068", "solid"), bronze: col("Avant-Garde Bronze", "#6f685e")
  };

  // ======== Toyoka RAW4 ========
  // Toyoka sells three looks under different names in each country. Here they are called Core,
  // Sport (dark trims and a black roof), Trail (the rugged one) and GZ Sport.
  car("rav4", {
    make: "Toyoka", name: "RAW4", ev: false, top: 180, colours: Y, lampY: 1.06, headY: 0.95,
    trims: [
      { id: "core", name: "Core", sub: "Hybrid", cost: 150, paint: ["ice", "pearl", "black", "storm", "meteor", "blue", "ruby"], look: "core",
        wheel: wheelOf(19, 0.74, 0.235, { kind: "twin", colour: "#d6d9dc", pocket: "#17181a", spokes: 5, wide: 0.17, tip: 0.21, spread: 0.29 }) },
      { id: "sport", name: "Sport", sub: "Hybrid, black roof", cost: 200, paint: ["pearl", "storm", "meteor", "blue", "ice", "ruby"], look: "core", blackRoof: true, darkTrim: true,
        wheel: wheelOf(20, 0.742, 0.235, { kind: "spokes", colour: "#2a2c2f", spokes: 10, wide: 0.13, tip: 0.18, sweep: 0.12 }) },
      { id: "trail", name: "Trail", sub: "Hybrid, raised", cost: 240, paint: ["everest", "rock", "pearl", "black", "storm", "ice"], look: "trail", drop: -0.03,
        wheel: wheelOf(18, 0.755, 0.245, { kind: "spokes", colour: "#26282a", spokes: 6, wide: 0.32, tip: 0.38, matt: true, dish: 0.03 }) },
      { id: "gr", name: "GZ Sport", sub: "Plug-in hybrid", cost: 330, paint: ["hot", "pearl", "black", "storm"], look: "gr", blackRoof: true, drop: 0.015,
        wheel: wheelOf(20, 0.742, 0.235, { kind: "twin", colour: "#2a2c2f", spokes: 5, wide: 0.13, tip: 0.14, spread: 0.25, caliper: "#c8141c", dish: 0.055 }) }
    ],
    lamps: {
      head: function (d) {                                 // the light strip runs along the top and hooks down at the outer end
        d.shape([[0, 0.25], [1, 0.12], [1, 0.95], [0, 0.82]]); d.line([[0.04, 0.68], [0.8, 0.8], [0.94, 0.7], [0.94, 0.28]], 0.12);
        d.lens(0.3, 0.42, 0.1, 0.26); d.lens(0.45, 0.42, 0.1, 0.26); d.lens(0.6, 0.42, 0.1, 0.26);
      },
      tail: function (d) {                                 // three fine lines of light, ending in a tall hook at the corner
        d.shape([[0, 0.38], [0.68, 0.34], [0.8, 0.02], [1, 0.02], [1, 0.98], [0.78, 0.98], [0.66, 0.72], [0, 0.68]], 0.42);
        d.stripes(0.03, 0.72, [0.45, 0.53, 0.61], 0.045, 1); d.line([[0.82, 0.9], [0.93, 0.9], [0.93, 0.1], [0.84, 0.1]], 0.09);
      }
    },
    shape: function (trim) {
      var wide = trim.look === "core" ? 0 : 0.025, nose = trim.look === "gr" ? 0.045 : trim.look === "trail" ? 0.02 : 0, L = 4.6 + nose;
      function sl(pts) { return pts.map(function (q) { return [q[0] === 0 ? 0 : q[0] + nose, q[1]]; }); }      // a longer nose moves everything else back
      return {
        L: L, W: 1.855 + wide, wb: 2.69, fo: 0.925 + nose, R: trim.wheel.R, tw: trim.wheel.width, track: 1.62 + wide, gh: 0.56, roofW: 0.6, archGap: 0.04, flare: 0.026,
        top: sl([[0, 0.9], [0.015, 0.975], [0.05, 1.022], [0.14, 1.05], [0.6, 1.095], [1.24, 1.14], [1.55, 1.38], [1.85, 1.57], [2.12, 1.645], [2.6, 1.665], [3.5, 1.655], [4, 1.635], [4.2, 1.612], [4.27, 1.53], [4.4, 1.32], [4.5, 1.16], [4.565, 1.05], [4.59, 0.95], [4.6, 0.84]]),
        belt: sl([[0, 0.88], [0.05, 0.985], [0.2, 1.0], [1.1, 1.06], [2.5, 1.085], [3.3, 1.13], [3.7, 1.2], [4.05, 1.3], [4.3, 1.26], [4.5, 1.1], [4.6, 0.82]]),
        bot: sl([[0, 0.36], [0.03, 0.3], [0.1, 0.262], [0.3, 0.235], [0.7, 0.22], [3.9, 0.22], [4.3, 0.27], [4.5, 0.33], [4.58, 0.37], [4.6, 0.42]]),
        plan: sl([[0, 0.78], [0.03, 0.87], [0.1, 0.94], [0.25, 0.98], [0.5, 1], [3.9, 1], [4.4, 0.99], [4.54, 0.96], [4.58, 0.91], [4.6, 0.84]]),
        roofPlan: [[0, 1], [3.6, 1], [4.6, 0.93]], tuck: 0.035, shoulder: 0.86, shelf: 0.062, glassDrop: 0.09, crease: [6],
        cowl: 1.27 + nose, roofA: 2.02 + nose, roofB: 4.22 + nose, glassEnd: 4.5 + nose, sg: [1.52 + nose, 4.0 + nose],
        pillars: [[2.36 + nose, 2.46 + nose, "black"], [3.26 + nose, 3.32 + nose, "black"], [3.72 + nose, 3.8 + nose, "black"]],
        roof: trim.blackRoof ? "black" : "paint", rail: trim.blackRoof ? "black" : "paint", clad: "clad", nose: nose
      };
    },
    dress: function (p, sh, trim, on) {
      var n = sh.S.nose, hw = sh.hw, look = trim.look;
      // Front: slim lamps set high at the corners of a blunt nose.
      on.onEnds(p, sh, "headUnit", false, [[0.36, 0.895], [hw - 0.03, 0.912], [hw - 0.03, 1.008], [0.36, 0.988]], 9, 3, 0.008, [0, 0, 1, 1]);
      on.onEnds(p, sh, "blinkR", false, [[0.4, 0.953], [hw - 0.12, 0.976], [hw - 0.12, 0.993], [0.4, 0.97]], 8, 1, 0.014);      // the front turn signal: the strip of light itself turns amber
      if (look === "trail") {                              // a split black grille and a tall bumper with a pale plate under it
        on.onEnd(p, sh, "clad", false, [[-0.52, 0.74], [0.52, 0.74], [0.5, 0.9], [-0.5, 0.9]], 12, 3);
        [-0.3, 0.3].forEach(function (x) { on.onEnd(p, sh, "head", false, [[x - 0.1, 0.76], [x + 0.1, 0.76], [x + 0.1, 0.785], [x - 0.1, 0.785]], 2, 1, 0.012); });      // the two light strips in the grille
        on.onEnd(p, sh, "clad", false, [[-0.82, 0.34], [0.82, 0.34], [0.8, 0.66], [-0.8, 0.66]], 12, 4);
        on.onEnd(p, sh, "silver", false, [[-0.42, 0.3], [0.42, 0.3], [0.48, 0.4], [-0.48, 0.4]], 8, 2, 0.014);
      } else if (look === "gr") {                          // a wide honeycomb grille with a duct at each side, and a lip under it
        on.onEnd(p, sh, "black", false, [[-0.62, 0.36], [0.62, 0.36], [0.52, 0.9], [-0.52, 0.9]], 12, 6);
        on.onEnds(p, sh, "black", false, [[0.66, 0.4], [0.84, 0.42], [0.84, 0.66], [0.66, 0.68]], 4, 3);
        p.wing("black", 0, 0.3, sh.z(0.06), { w: 1.66, c: 0.18, t: 0.035, sweep: -0.08 });
      } else {                                             // a grille in the body colour pierced by rows of six-sided slots, over a black lower intake
        [0.7, 0.755, 0.81, 0.865].forEach(function (y, row) {
          for (var k = -5; k <= 5; k++) { var x = (k + (row % 2 ? 0.5 : 0)) * 0.108; if (Math.abs(x) < 0.56) on.onEnd(p, sh, "black", false, [[x - 0.036, y], [x + 0.036, y], [x + 0.046, y + 0.034], [x - 0.046, y + 0.034]], 1, 1, 0.006); }
        });
        on.onEnd(p, sh, "black", false, [[-0.62, 0.36], [0.62, 0.36], [0.56, 0.62], [-0.56, 0.62]], 12, 4);
        on.onEnds(p, sh, "black", false, [[0.64, 0.5], [hw - 0.06, 0.56], [hw - 0.05, 0.8], [0.62, 0.7]], 4, 4);      // a tall vent at each corner, with a small fog lamp in it
        on.onEnds(p, sh, "head", false, [[0.7, 0.6], [0.76, 0.6], [0.76, 0.65], [0.7, 0.65]], 1, 1, 0.012);
        if (!trim.darkTrim) on.onEnd(p, sh, "silver", false, [[-0.5, 0.3], [0.5, 0.3], [0.56, 0.39], [-0.56, 0.39]], 8, 2, 0.014);      // a pale guard plate under the nose
      }
      // Rear: a lamp at each corner with a dark panel between them, under a sloping window.
      on.onEnd(p, sh, "black", true, [[-0.5, 1.03], [0.5, 1.03], [0.5, 1.1], [-0.5, 1.1]], 10, 1);
      on.onEnds(p, sh, "tailUnit", true, [[0.26, 0.975], [hw - 0.03, 0.955], [hw - 0.03, 1.155], [0.26, 1.135]], 9, 3, 0.011, [0, 0, 1, 1]);
      on.onEnds(p, sh, "blinkR", true, [[0.66, 0.985], [hw - 0.03, 0.975], [hw - 0.03, 1.02], [0.66, 1.025]], 5, 1, 0.016);
      on.onEnds(p, sh, "reverse", true, [[0.48, 1.01], [0.6, 1.01], [0.6, 1.04], [0.48, 1.04]], 3, 1, 0.016);
      on.onEnd(p, sh, "clad", true, [[-0.84, 0.34], [0.84, 0.34], [0.86, 0.62], [-0.86, 0.62]], 12, 4);
      if (look === "trail" || (look === "core" && !trim.darkTrim)) on.onEnd(p, sh, "silver", true, [[-0.5, 0.33], [0.5, 0.33], [0.56, 0.44], [-0.56, 0.44]], 8, 2, 0.014);
      if (look === "gr") p.wing("black", 0, 0.37, sh.z(sh.L - 0.05), { w: 1.36, c: 0.16, t: 0.07, sweep: 0.06 });
      on.onEnd(p, sh, "plate", true, [[-0.26, 0.76], [0.26, 0.76], [0.26, 0.88], [-0.26, 0.88]], 3, 1, 0.012);
      on.onEnds(p, sh, "tail", true, [[0.6, 0.5], [0.8, 0.5], [0.8, 0.53], [0.6, 0.53]], 3, 1, 0.014);
      on.onTop(p, sh, "high", 4.17 + n, 4.21 + n, -0.3, 0.3, 6, 1, 0.012);
      // The roof: rails (tall ones with cross bars on Trail), and on GZ Sport a wing over the window instead.
      if (look === "gr") p.wing("black", 0, sh.top(4.2 + n) + 0.04, sh.z(4.28 + n), { w: 1.24, c: 0.22, t: 0.03, tilt: -0.14, bow: 0.02, sweep: 0.03 });
      else on.onRail(p, sh, "black", 1.98 + n, 4.1 + n, 0.52, look === "trail" ? 0.07 : 0.026, look === "trail" ? 0.022 : 0.016);
      if (look === "trail") [2.5, 3.6].forEach(function (u) { p.wing("black", 0, sh.topY(u + n, 0.52) + 0.09, sh.z(u + n), { w: 1.16, c: 0.08, t: 0.028 }); });
      gaps(p, sh, on, { bonnet: [0.16 + n, 0.74, 0.84], lid: [0.66, 0.66, 1.0], flap: [4.05 + n, 0.9] });
      sides(p, sh, on, { arch: "clad", square: true, band: look === "core" ? 0.07 : 0.085, seams: [1.5 + n, 2.42 + n, 3.32 + n], handles: [[2.14 + n, 0.98], [3.04 + n, 1.02]], handle: look === "core" && !trim.darkTrim ? "paintParts" : "black", mirror: [1.62 + n, 1.13], cap: "black" });
      waist(p, sh, on, "black");
    }
  });

  // ======== Toyoka Carolla (saloon) ========
  // Four made-up version names, for the four looks Toyoka sells under other names around the world.
  // Which wheels drive each one is made up too: the two hybrids drive all four, the two petrol ones the front pair.
  car("corolla", {
    make: "Toyoka", name: "Carolla", ev: false, top: 180, colours: Y, lampY: 0.93, headY: 0.67,
    trims: [
      { id: "base", name: "Base", sub: "Front-wheel drive", fuel: "petrol", cost: 80, paint: ["ice", "silver", "celest", "under", "inked", "blue", "bluem", "massive", "bronze"],
        wheel: wheelOf(16, 0.632, 0.205, { kind: "cover", colour: "#b6babe", blade: "#8f9398", spokes: 8, wide: 0.3, tip: 0.3 }) },
      { id: "comfort", name: "Comfort", sub: "All-wheel drive", fuel: "hybrid", cost: 110, paint: ["ice", "pearl", "silver", "celest", "under", "inked", "blue", "ruby", "bluem", "massive", "bronze"], chrome: true,
        wheel: wheelOf(16, 0.632, 0.205, { kind: "spokes", colour: "#c6cace", pocket: "#6d7176", spokes: 10, wide: 0.15, tip: 0.2 }) },
      { id: "sport", name: "Sport", sub: "Front-wheel drive", fuel: "petrol", cost: 140, paint: ["ice", "pearl", "silver", "celest", "under", "inked", "blue", "ruby"], sport: true,
        wheel: wheelOf(18, 0.637, 0.225, { kind: "twin", colour: "#c9cdd1", pocket: "#1b1c1f", spokes: 5, wide: 0.15, tip: 0.18, spread: 0.27 }) },
      { id: "sport-plus", name: "Sport Plus", sub: "All-wheel drive", fuel: "hybrid", cost: 180, paint: ["hot", "ice", "pearl", "silver", "celest", "under", "blue", "ruby"], sport: true, blackRoof: true, wing: true,
        wheel: wheelOf(18, 0.637, 0.225, { kind: "twin", colour: "#2a2c2f", spokes: 5, wide: 0.14, tip: 0.16, spread: 0.26 }) }
    ],
    lamps: {
      head: function (d) {                                 // a J of light along the bottom and up the outer end, over three small lenses
        d.shape([[0, 0.4], [0.6, 0.08], [1, 0.3], [1, 0.95], [0.5, 0.8], [0, 0.62]]); d.line([[0.05, 0.5], [0.6, 0.24], [0.92, 0.4], [0.94, 0.8]], 0.1);
        d.lens(0.5, 0.56, 0.1, 0.22); d.lens(0.65, 0.6, 0.1, 0.22); d.lens(0.8, 0.64, 0.1, 0.22);
      },
      tail: function (d) { d.shape([[0, 0.3], [0.85, 0.06], [1, 0.2], [1, 0.96], [0, 0.78]], 0.44); d.line([[0.05, 0.64], [0.88, 0.8], [0.92, 0.28], [0.55, 0.3]], 0.14); d.stripes(0.1, 0.5, [0.47], 0.05, 0.7); }
    },
    pics: { grille: function (d) { d.mesh([[0.18, 1], [0.82, 1], [1, 0.12], [0.96, 0], [0.04, 0], [0, 0.12]], 0.2, 0.24); d.line([[0.2, 0.985], [0.8, 0.985]], 0.03, 0.02); } },
    shape: function (trim) {
      return {
        L: 4.635, W: 1.78, wb: 2.7, fo: 0.935, R: trim.wheel.R, tw: trim.wheel.width, track: 1.55, gh: 0.5, roofW: 0.5, archGap: 0.03,
        top: [[0, 0.56], [0.015, 0.63], [0.05, 0.675], [0.12, 0.706], [0.4, 0.78], [0.9, 0.87], [1.3, 0.93], [1.7, 1.2], [2.05, 1.375], [2.4, 1.428], [2.7, 1.435], [3.2, 1.39], [3.65, 1.25], [4, 1.105], [4.15, 1.06], [4.55, 1.05], [4.6, 0.99], [4.625, 0.88], [4.635, 0.74]],
        belt: [[0, 0.55], [0.06, 0.655], [0.4, 0.74], [1, 0.84], [1.35, 0.9], [2.5, 0.935], [3.5, 0.975], [4.1, 1.02], [4.5, 1.03], [4.6, 0.95], [4.635, 0.72]],
        bot: [[0, 0.26], [0.03, 0.21], [0.1, 0.18], [0.3, 0.16], [0.7, 0.15], [3.9, 0.155], [4.3, 0.2], [4.53, 0.25], [4.61, 0.28], [4.635, 0.32]],
        plan: [[0, 0.5], [0.03, 0.62], [0.08, 0.73], [0.16, 0.825], [0.28, 0.9], [0.42, 0.945], [0.6, 0.975], [0.9, 0.995], [1.2, 1], [3.75, 1], [4.1, 0.985], [4.33, 0.955], [4.48, 0.905], [4.58, 0.83], [4.635, 0.7]],
        roofPlan: [[0, 1], [2.6, 1], [3.8, 0.95], [4.3, 0.9]], tuck: 0.045, shoulder: 0.82, shelf: 0.055, glassDrop: 0.085, crease: [6],
        cowl: 1.32, roofA: 2.1, roofB: 3.1, glassEnd: 4.13, sg: [1.62, 3.82], pillars: [[2.46, 2.56, "black"], [3.32, 3.38, "black"]],
        roof: trim.blackRoof ? "black" : "paint", rail: trim.blackRoof ? "black" : "paint"
      };
    },
    dress: function (p, sh, trim, on) {
      var L = sh.L;
      // Front: slim swept-back lamps over a wide grille that fills most of the bumper.
      on.onEnds(p, sh, "headUnit", false, [[0.3, 0.605], [0.86, 0.642], [0.86, 0.745], [0.3, 0.695]], 9, 3, 0.008, [0, 0, 1, 1]);
      on.onEnds(p, sh, "blinkR", false, [[0.34, 0.642], [0.66, 0.642], [0.66, 0.66], [0.34, 0.66]], 6, 1, 0.014);          // the front turn signal: the strip of light itself turns amber
      if (trim.sport) {                                    // the sporty versions: a mesh grille the width of the bumper, and a slim slot at each corner
        on.onEnd(p, sh, "grille", false, [[-0.7, 0.21], [0.7, 0.21], [0.7, 0.585], [-0.7, 0.585]], 14, 10, 0.012, [0, 0, 1, 1]);
        on.onEnds(p, sh, "black", false, [[0.74, 0.3], [0.82, 0.33], [0.84, 0.52], [0.78, 0.5]], 3, 6, 0.012);
      } else {
        on.onEnd(p, sh, "black", false, [[-0.56, 0.25], [0.56, 0.25], [0.4, 0.55], [-0.4, 0.55]], 12, 10, 0.012);
        [0.34, 0.42, 0.5].forEach(function (y) { on.onEnd(p, sh, trim.chrome ? "chrome" : "clad", false, [[-0.44, y], [0.44, y], [0.42, y + 0.018], [-0.42, y + 0.018]], 10, 1, 0.018); });
      }
      on.onEnd(p, sh, "black", false, [[-0.3, 0.615], [0.3, 0.615], [0.3, 0.64], [-0.3, 0.64]], 8, 1, 0.01);      // the thin slot between the lamps
      // Rear: slim lamps that wrap round the corners and run on to the boot lid.
      on.onEnds(p, sh, "tailUnit", true, [[0.28, 0.885], [0.88, 0.868], [0.88, 0.99], [0.28, 0.968]], 10, 3, 0.01, [0, 0, 1, 1]);
      on.onEnds(p, sh, "blinkR", true, [[0.68, 0.89], [0.865, 0.885], [0.865, 0.925], [0.68, 0.93]], 5, 1, 0.016);
      on.onEnds(p, sh, "reverse", true, [[0.34, 0.91], [0.46, 0.91], [0.46, 0.94], [0.34, 0.94]], 3, 1, 0.016);
      on.onEnd(p, sh, "plate", true, [[-0.26, 0.7], [0.26, 0.7], [0.26, 0.82], [-0.26, 0.82]], 3, 1, 0.012);
      on.onEnd(p, sh, "black", true, trim.sport ? [[-0.7, 0.23], [0.7, 0.23], [0.74, 0.42], [-0.74, 0.42]] : [[-0.6, 0.24], [0.6, 0.24], [0.64, 0.34], [-0.64, 0.34]], 12, 3);
      if (trim.sport) [-0.52, -0.42].forEach(function (x) { p.tube("chrome", [[x, 0.3, sh.z(L) - 0.1], [x, 0.3, sh.z(L) - 0.02], [x, 0.3, sh.z(L) + 0.025]], function (t) { return 0.03 + 0.006 * t; }, true); });      // twin tailpipes
      if (trim.chrome) on.onEnd(p, sh, "chrome", true, [[-0.3, 0.955], [0.3, 0.955], [0.3, 0.97], [-0.3, 0.97]], 6, 1, 0.014);
      on.onTop(p, sh, "high", 4.06, 4.1, -0.28, 0.28, 6, 1, 0.012);
      if (trim.sport) p.wing(trim.wing ? "black" : "paintParts", 0, sh.top(4.55) + 0.03, sh.z(4.56), { w: 1.2, c: 0.11, t: 0.024, tilt: -0.14, bow: 0.02, sweep: 0.04 });
      if (trim.wing) on.onSide(p, sh, "silver", 1.6, 3.5, 0.17, 0.22, 8, 1, 0.006);                 // grey metallic sills
      gaps(p, sh, on, { bonnet: [0.22, 0.56, 0.74], lid: [0.58, 0.68, 0.9], flap: [4.05, 0.82] });
      sides(p, sh, on, { seams: [1.58, 2.52, 3.42], handles: [[2.26, 0.86], [3.18, 0.89]], handle: trim.chrome ? "chrome" : "paintParts", mirror: [1.66, 0.98], cap: trim.blackRoof ? "black" : "paintParts" });
      waist(p, sh, on, trim.chrome ? "chrome" : "black");
    }
  });

  // What you start with, and what every device has without buying anything.
  D.FIRST = "y/standard"; D.FIRST_PAINT = "black";
  // The other cars on the road: a mix of the everyday versions.
  D.TRAFFIC = ["y/premium-rwd", "corolla/comfort", "rav4/core", "3/premium-rwd", "corolla/sport", "y/standard", "rav4/trail", "3/standard", "corolla/base", "rav4/sport"];
})();
