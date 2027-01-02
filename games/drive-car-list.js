// The cars you can choose in Drive around: each model, its versions with their prices, the paint
// colours each version comes in, and how each one is shaped and dressed.
// All sizes are in metres. "u" is measured back from the nose of the car.
//
// The lamps were measured from photographs by the makers and are laid on the nose and tail like a
// paper pattern. Each spot is [s, y]: s is how far it is from the middle of the car, measured along
// the skin and on round the corner, and y is its height. An outline is a list of [s, bottom, top],
// from its inner end to its outer end; one that starts at s = 0 runs right across the car. Each piece
// of a lamp sits a few millimetres in front of the last: the dark housing, the soft parts, the light
// itself, and the amber turn signal over that, which only shows while it is flashing.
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
    o.seams.forEach(function (u) { on.onSide(p, sh, "seam", u - 0.005, u + 0.005, sh.bot(u) + 0.13, sh.belt(u) - 0.02, 1, 10, 0.005); });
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
  // The fine dark gaps between the panels. nose: the front edge of the bonnet, as [how far out it goes, its height];
  // bonnet: the line back from there to the windscreen, as [distance from the nose, distance from the middle];
  // lid: round the boot lid or tailgate, as spots on the pattern of the tail.
  function gaps(p, sh, on, o) {
    if (o.nose) on.onStrip(p, sh, "seam", false, [[0, o.nose[1]], o.nose], 0.006, 0.005);
    (o.bonnet || []).forEach(function (a, i, all) {
      var b = all[i + 1];
      if (b) [0, -0.008].forEach(function (left) { var sx = left ? -1 : 1; on.onTop(p, sh, "seam", a[0], b[0], sx * a[1] + left, sx * a[1] + left + 0.008, 1, 5, 0.003, sx * b[1] + left, sx * b[1] + left + 0.008); });
    });
    if (o.lid) on.onStrip(p, sh, "seam", true, o.lid, 0.006, 0.006, 0.03);
    if (o.flap) p.grid("seam", [0.075, 0.07].map(function (r) {      // the fuel flap: a rounded square on the left-hand side
      var row = [];
      for (var k = 0; k <= 24; k++) {
        var a = Math.PI * 2 * k / 24, c = Math.cos(a), d = Math.sin(a), far = r / Math.pow(Math.pow(c, 4) + Math.pow(d, 4), 0.25), u = o.flap[0] + far * c, y = o.flap[1] + far * d;
        row.push([-sh.sideX(u, y) - 0.004, y, sh.z(u)]);
      }
      return row;
    }), false);
  }
  // The number plate at the back: a flat plate in a thin dark frame. y: the height of its middle; w, h: its width and its height.
  function plate(p, sh, y, w, h) {
    [["black", 0.007, 0.012], ["plate", 0, 0.015]].forEach(function (k) {
      p.grid(k[0], [y - h / 2 - k[1], y + h / 2 + k[1]].map(function (at) { var q = sh.off(0, at, true, k[2]), half = w / 2 + k[1]; return [[-half, q[1], q[2]], [half, q[1], q[2]]]; }), false);
    });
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
    make: "Tezla", name: "Type Y", ev: true, top: 201, colours: T, lampY: 1.06, headY: 0.62,
    pics: { shade: function (d) { d.fade(0.85, 0.07); } },      // (the panel between the tail lights: it darkens towards the top, where it lies back under the band)
    trims: [
      { id: "standard", name: "Standard", sub: "Rear-wheel drive", cost: 0, paint: ["black", "grey", "white"], bars: false, headY: 0.8,
        wheel: wheelOf(18, 0.716, 0.235, { kind: "cover", colour: "#1d2023", blade: "#4c5056", rim: "#2b2e32", spokes: 5, wide: 0.62, tip: 0.34, sweep: 0.55 }) },
      { id: "premium-rwd", name: "Premium", sub: "Rear-wheel drive", cost: 250, paint: ["grey", "white", "black", "marine", "glacier", "quick", "red"], bars: true,
        wheel: wheelOf(19, 0.714, 0.255, { kind: "twin", colour: "#b4b8bd", pocket: "#484b50", hub: "#1b1d20", spokes: 5, wide: 0.1, tip: 0.29, spread: 0.3, sweep: 0.5 }) },      // the 19-inch aero wheel: five pairs of broad silver blades swept round a dark hub, with only narrow gaps between them
      { id: "premium-awd", name: "Premium", sub: "All-wheel drive", cost: 320, paint: ["grey", "white", "black", "marine", "glacier", "quick", "red"], bars: true,
        wheel: wheelOf(20, 0.714, 0.255, { kind: "twin", colour: "#c2c6cb", pocket: "#141517", hub: "#1b1d20", spokes: 5, wide: 0.12, tip: 0.15, spread: 0.23, sweep: 0.4 }) },      // the 20-inch wheel: five twisted pairs of slim bright spokes with black flanks, open between them
      { id: "performance", name: "Performance", sub: "All-wheel drive", cost: 450, paint: ["grey", "white", "black", "marine", "frost", "glacier", "quick", "red"], bars: true, perf: true, drop: 0.014, top: 250,
        wheel: wheelOf(21, 0.72, 0.265, { kind: "spokes", colour: "#34363a", spokes: 10, wide: 0.13, tip: 0.17, caliper: "#c8141c", matt: true, dish: 0.055 }) }
    ],
    shape: function (trim) {
      return {
        L: 4.79, W: 1.92, wb: 2.89, fo: 0.89, R: trim.wheel.R, tw: trim.wheel.width, track: 1.66, gh: 0.57, roofW: 0.57, archGap: 0.032,
        top: [[0, 0.68], [0.015, 0.765], [0.05, 0.83], [0.12, 0.875], [0.3, 0.935], [0.8, 1.025], [1.15, 1.085], [1.5, 1.3], [1.95, 1.51], [2.25, 1.605], [2.6, 1.624], [3.2, 1.592], [3.75, 1.49], [4.15, 1.375], [4.45, 1.27], [4.58, 1.233], [4.64, 1.19], [4.69, 1.1], [4.74, 0.96], [4.775, 0.85], [4.79, 0.74]],
        belt: [[0, 0.66], [0.05, 0.795], [0.4, 0.89], [1, 0.985], [1.3, 1.015], [2.5, 1.045], [3.6, 1.11], [4, 1.13], [4.3, 1.135], [4.5, 1.125], [4.6, 1.09], [4.7, 0.95], [4.79, 0.71]],
        bot: [[0, 0.3], [0.03, 0.245], [0.1, 0.21], [0.3, 0.192], [0.6, 0.19], [4.1, 0.19], [4.45, 0.22], [4.68, 0.27], [4.76, 0.3], [4.79, 0.34]],
        plan: [[0, 0.5], [0.03, 0.62], [0.08, 0.73], [0.16, 0.83], [0.28, 0.905], [0.42, 0.95], [0.6, 0.98], [0.85, 1], [3.6, 1], [3.85, 0.992], [4.1, 0.97], [4.3, 0.938], [4.45, 0.908], [4.58, 0.873], [4.67, 0.818], [4.735, 0.705], [4.79, 0.535]],
        cabX: [[2.3, 0.6], [2.8, 0.622], [3.3, 0.632], [3.8, 0.632], [4.2, 0.632], [4.5, 0.635], [4.62, 0.62], [4.79, 0.5]], backX: [[2.6, 0.55], [3.35, 0.54], [4.47, 0.5], [4.62, 0.48], [4.79, 0.42]],
        lean: [[2.6, 0], [3.2, 0.05], [3.8, 0.115], [4.2, 0.09], [4.5, 0.022], [4.79, 0.015]], leanY: 0.74,
        roofPlan: [[0, 1], [2.6, 1], [4, 0.95], [4.6, 0.88]], tuck: 0.04, shoulder: 0.78, glassDrop: 0.1,
        cowl: 1.19, roofA: 2.1, roofB: 3.35, glassEnd: 4.47, sg: [1.5, 4.02], pillars: [[2.47, 2.57, "black"], [3.42, 3.48, "black"]], roof: "glass", clad: "clad",
        skirt: [[0, 0.283], [0.45, 0.283], [1.5, 0.31], [3.3, 0.33], [4.3, 0.35], [4.79, 0.4]]
      };
    },
    dress: function (p, sh, trim, on) {
      var L = sh.L, fine = !sh.lite;
      // ---- The front. Every version has one slim black blade at each corner, sweeping up and back to a sharp tip.
      var blade = [[0.592, 0.7385, 0.772], [0.7, 0.743, 0.7885], [0.82, 0.753, 0.805], [0.912, 0.76, 0.8175], [1, 0.7655, 0.829], [1.06, 0.77, 0.836], [1.104, 0.777, 0.841], [1.128, 0.788, 0.8445], [1.14, 0.808, 0.8465], [1.15, 0.838, 0.849]];
      if (trim.bars) {
        // The others: a bar of white light right across under the bonnet, a slanted gap, and the blades lit white all the way.
        on.onPanel(p, sh, "black", false, [[0, 0.7335, 0.7745], [0.5, 0.735, 0.7745]].concat(blade), 0.006);
        on.onPanel(p, sh, "head", false, [[0, 0.7455, 0.7675], [0.516, 0.7465, 0.7685], [0.5385, 0.7475, 0.7485]], 0.012);
        on.onPanel(p, sh, "head", false, [[0.535, 0.7635, 0.7645], [0.558, 0.7465, 0.765], [0.69, 0.7515, 0.7795], [0.82, 0.7615, 0.7965], [0.9, 0.768, 0.807], [1, 0.7745, 0.819], [1.06, 0.779, 0.8255], [1.085, 0.79, 0.828], [1.096, 0.814, 0.829]], 0.012);
        on.onPanel(p, sh, "blinkR", false, [[0.8, 0.7595, 0.7945], [0.9, 0.7675, 0.8075], [1, 0.774, 0.8195], [1.06, 0.7785, 0.826], [1.085, 0.7895, 0.8285], [1.098, 0.814, 0.8295]], 0.016);
        // The headlights sit lower, in a dark slot, with a thin dark line that runs down from it and in under the bumper.
        on.onPanel(p, sh, "black", false, [[0.668, 0.6365, 0.6375], [0.716, 0.594, 0.638], [0.748, 0.583, 0.6385], [0.884, 0.581, 0.643], [0.996, 0.58, 0.651], [1.095, 0.58, 0.655], [1.108, 0.652, 0.656]], 0.006);
        on.onStrip(p, sh, "black", false, trim.perf ? [[1.064, 0.585], [1.032, 0.47]] : [[1.068, 0.585], [1.038, 0.456], [1.005, 0.35], [0.85, 0.343], [0.7, 0.337]], trim.perf ? 0.048 : [0.05, 0.003], 0.006, 0.075);
        on.onLenses(p, sh, [[0.945, 0.613, 0.056, 0.042]], 0.009);
        if (fine) on.onPanel(p, sh, "headSoft", false, [[0.815, 0.595, 0.63], [0.865, 0.594, 0.632]], 0.01);
        // The opening under the bumper. Performance has a big duct at each side of it as well.
        on.onPanel(p, sh, "black", false, [[0, 0.275, 0.411], [0.5, 0.276, 0.412], [0.545, 0.277, 0.404], [0.58, 0.278, 0.386], [0.655, 0.283, 0.292]], 0.006);
        if (trim.perf) on.onPanel(p, sh, "black", false, [[0.7, 0.418, 0.422], [0.74, 0.375, 0.43], [0.78, 0.35, 0.437], [0.83, 0.335, 0.447], [0.93, 0.33, 0.463], [1, 0.335, 0.475], [1.02, 0.37, 0.48], [1.045, 0.455, 0.485]], 0.006);
      } else {
        // Standard: no bar. Seen from in front, the inner three quarters of the blade is the white light and the
        // outer quarter is the headlight, with a slanted amber strip between them.
        on.onPanel(p, sh, "black", false, [[0.545, 0.7365, 0.739]].concat(blade), 0.006);
        on.onPanel(p, sh, "head", false, [[0.583, 0.745, 0.748], [0.612, 0.747, 0.765], [0.7, 0.7515, 0.7795], [0.82, 0.7615, 0.7955], [0.862, 0.765, 0.8015], [0.884, 0.794, 0.8045]], 0.012);
        if (fine) on.onPanel(p, sh, "headSoft", false, [[0.65, 0.7605, 0.7645], [0.72, 0.764, 0.7765], [0.8, 0.771, 0.787], [0.83, 0.788, 0.791]], 0.014);
        on.onPanel(p, sh, "lamp", false, [[0.9, 0.7675, 0.7725], [0.932, 0.77, 0.8125], [1, 0.7735, 0.824], [1.06, 0.778, 0.831], [1.1, 0.785, 0.836], [1.122, 0.797, 0.8385], [1.134, 0.815, 0.84], [1.141, 0.835, 0.8425]], 0.009);
        on.onLenses(p, sh, [[0.975, 0.798, 0.036, 0.029], [1.05, 0.805, 0.036, 0.029]], 0.012);
        on.onStrip(p, sh, "orange", false, [[0.878, 0.7645], [0.9145, 0.8105]], 0.015, 0.012);
        on.onPanel(p, sh, "blinkR", false, [[0.8, 0.7595, 0.7935], [0.89, 0.7665, 0.807], [0.926, 0.795, 0.8125]], 0.018);
        // The wide black opening under the bumper, with its flat side panels and the slats in the middle.
        on.onPanel(p, sh, "black", false, [[0, 0.283, 0.4225], [0.5, 0.283, 0.42], [0.835, 0.283, 0.416], [0.925, 0.283, 0.412], [0.946, 0.283, 0.403], [0.973, 0.284, 0.357], [0.995, 0.284, 0.287]], 0.006);
        if (fine) [0.318, 0.343, 0.368, 0.393].forEach(function (y) { on.onPanel(p, sh, "clad", false, [[0, y, y + 0.009], [0.42, y, y + 0.009]], 0.009); });
      }
      if (trim.perf) p.wing("black", 0, 0.215, sh.z(0.09), { w: 1.56, c: 0.2, t: 0.03, sweep: -0.1 });      // the longer front lip
      // ---- The back. A black lamp at each corner runs forward along the wing to a sharp tip, and a black band joins the
      // two right across the tailgate. The band is slim on Standard and twice as tall on the others.
      var wing = [[0.83, 0.958, 1.1155], [0.864, 0.956, 1.1145], [0.9, 0.958, 1.113], [0.924, 0.965, 1.1125], [0.948, 0.976, 1.112], [0.976, 0.99, 1.111], [1, 1.009, 1.1095], [1.028, 1.028, 1.1085], [1.052, 1.047, 1.1075], [1.084, 1.069, 1.105], [1.108, 1.089, 1.103], [1.122, 1.1005, 1.102]];
      if (trim.bars) {
        on.onPanel(p, sh, "black", true, [[0, 0.983, 1.099], [0.184, 0.984, 1.101], [0.34, 0.987, 1.104], [0.46, 0.991, 1.107], [0.505, 0.9935, 1.108], [0.518, 0.992, 1.1085], [0.53, 0.984, 1.109], [0.541, 0.973, 1.109], [0.556, 0.965, 1.1095], [0.572, 0.961, 1.11], [0.59, 0.9585, 1.1105], [0.65, 0.957, 1.112], [0.72, 0.957, 1.1135], [0.775, 0.957, 1.116]].concat(wing), 0.006);
        // The light is a square bracket lying round each end: level along the top, a rounded corner, a broad leg straight
        // down, then a slim foot turning in again. Switched off it is smoky clear glass.
        var arm = [[0.464, 1.0845, 1.09], [0.472, 1.084, 1.092], [0.556, 1.086, 1.097], [0.624, 1.087, 1.0995], [0.692, 1.086, 1.102], [0.74, 1.085, 1.1025], [0.76, 1.0835, 1.1025], [0.768, 1.081, 1.102], [0.776, 1.074, 1.1015], [0.784, 1.057, 1.1005], [0.79, 1.025, 1.1], [0.795, 0.9885, 1.099], [0.82, 0.979, 1.095], [0.838, 0.979, 1.09], [0.856, 0.979, 1.082], [0.866, 0.9815, 1.0755], [0.873, 1, 1.069], [0.88, 1.03, 1.06], [0.882, 1.044, 1.052]];
        var foot = [[0.652, 0.9755, 0.9775], [0.664, 0.975, 0.984], [0.7, 0.9765, 0.9865], [0.756, 0.978, 0.988], [0.796, 0.979, 0.989], [0.822, 0.979, 0.989]];
        var panel = [[0, 0.985, 1.037], [0.184, 0.986, 1.038], [0.308, 0.988, 1.039], [0.464, 0.992, 1.042], [0.556, 0.996, 1.0445], [0.62, 0.998, 1.046], [0.684, 1.002, 1.043], [0.72, 1.004, 1.037], [0.74, 1.005, 1.027], [0.754, 1.0065, 1.012]];
        [arm, foot].forEach(function (q) { on.onPanel(p, sh, "clear", true, q, 0.009); on.onPanel(p, sh, "litTail", true, q, 0.012); });
        // Between the brackets a smooth panel lies back under the band. The light falls on it from above, so it glows red from edge to edge.
        on.onPanel(p, sh, "shade", true, panel, 0.0085, true);
        on.onPanel(p, sh, "litGlow", true, panel.map(function (q, i) { return [q[0], q[1], q[2] + (i < 6 ? 0.03 : i < 9 ? 0.025 : 0)]; }), 0.0115, true);
        on.onStrip(p, sh, "litTail", true, [[0, 1.0775], [0.2, 1.079], [0.34, 1.0825], [0.48, 1.088]], 0.008, 0.0125);
        if (fine) on.onStrip(p, sh, "silver", true, [[0, 1.0925], [0.188, 1.0945], [0.34, 1.0975], [0.464, 1.101], [0.66, 1.1065]], 0.003, 0.009);
        // The inner end of the foot is clear: the reversing light.
        var back = [[0.524, 0.9905, 0.992], [0.532, 0.984, 0.992], [0.544, 0.9755, 0.992], [0.572, 0.975, 0.992], [0.608, 0.975, 0.99], [0.628, 0.9755, 0.986], [0.647, 0.976, 0.981]];
        on.onPanel(p, sh, "silver", true, back, 0.0095); on.onPanel(p, sh, "reverse", true, back, 0.015);
        [arm, foot].forEach(function (q) { on.onPanel(p, sh, "blinkR", true, q, 0.017); });      // the turn signal: the whole bracket turns amber
      } else {
        on.onPanel(p, sh, "black", true, [[0, 1.0505, 1.098], [0.28, 1.0465, 1.101], [0.47, 1.0465, 1.106], [0.58, 1.044, 1.1125], [0.64, 1.0415, 1.1155], [0.7, 1.04, 1.117], [0.755, 1.039, 1.118], [0.775, 1.037, 1.1175], [0.781, 1.023, 1.117], [0.792, 0.992, 1.1168], [0.801, 0.964, 1.1165]].concat(wing), 0.006);
        // The light: level along the top, then round the corner and straight down in a broad leg, cut off flat at the foot.
        var hook = [[0.664, 1.081, 1.092], [0.684, 1.081, 1.0975], [0.704, 1.081, 1.1005], [0.724, 1.079, 1.102], [0.744, 1.075, 1.103], [0.76, 1.069, 1.1025], [0.768, 1.061, 1.102], [0.776, 1.046, 1.101], [0.788, 1.023, 1.0985], [0.8, 0.996, 1.094], [0.808, 0.971, 1.09], [0.82, 0.9705, 1.083], [0.832, 0.97, 1.07], [0.844, 0.9695, 1.051], [0.852, 0.9695, 1.032], [0.864, 0.969, 1.013], [0.876, 0.969, 0.993], [0.884, 0.969, 0.9705]];
        var lens = [[0.676, 1.0515, 1.063], [0.762, 1.0515, 1.063]];
        on.onPanel(p, sh, "tail", true, hook, 0.012);
        on.onPanel(p, sh, "clear", true, lens, 0.0085); on.onPanel(p, sh, "reverse", true, lens, 0.014);      // a slim clear glass under the arm: the reversing light
        on.onPanel(p, sh, "blinkR", true, hook.map(function (q) { return [q[0], q[1] - 0.001, q[2] + 0.001]; }), 0.017);      // the turn signal: the whole light turns amber
      }
      if (fine) on.onPanel(p, sh, "ruby", true, [[0.915, 1.005, 1.006], [0.93, 1.005, 1.046], [0.985, 1.022, 1.05], [1.003, 1.049, 1.0505]], 0.009);      // a dark red reflector on the wing
      // Under the tailgate: a tall black bumper in a grey frame, with a raised panel at its foot, the number plate and two slim reflectors.
      on.onPanel(p, sh, "black", true, [[0, 0.35, 0.6385], [0.3, 0.35, 0.64], [0.46, 0.35, 0.6425], [0.62, 0.35, 0.6425], [0.68, 0.35, 0.639], [0.71, 0.35, 0.629], [0.736, 0.35, 0.612], [0.756, 0.35, 0.59], [0.785, 0.35, 0.549], [0.81, 0.35, 0.51], [0.84, 0.35, 0.458], [0.87, 0.35, 0.415], [0.9, 0.35, 0.375], [0.915, 0.35, 0.355]], 0.006);
      on.onPanel(p, sh, "rim", true, [[0, 0.35, 0.623], [0.3, 0.35, 0.6245], [0.46, 0.35, 0.627], [0.62, 0.35, 0.629], [0.668, 0.35, 0.627], [0.7, 0.35, 0.618], [0.728, 0.35, 0.599], [0.752, 0.35, 0.566], [0.772, 0.35, 0.524], [0.792, 0.35, 0.475], [0.804, 0.35, 0.42], [0.814, 0.35, 0.36]], 0.009);
      on.onPanel(p, sh, "clad", true, [[0, 0.35, 0.591], [0.3, 0.35, 0.595], [0.46, 0.35, 0.599], [0.62, 0.35, 0.601], [0.672, 0.35, 0.598], [0.7, 0.35, 0.588], [0.72, 0.35, 0.565], [0.74, 0.35, 0.526], [0.76, 0.35, 0.478], [0.776, 0.35, 0.432], [0.786, 0.35, 0.365]], 0.012);
      on.onPanel(p, sh, "rim", true, [[0, 0.35, 0.414], [0.336, 0.35, 0.414], [0.368, 0.35, 0.405], [0.4, 0.35, 0.39], [0.424, 0.35, 0.369], [0.444, 0.35, 0.352]], 0.015);
      plate(p, sh, 0.5, 0.52, 0.12);
      on.onPanel(p, sh, "ruby", true, [[0.476, 0.586, 0.5885], [0.492, 0.579, 0.5905], [0.572, 0.5765, 0.592], [0.61, 0.578, 0.592], [0.656, 0.584, 0.589], [0.668, 0.585, 0.5865]], 0.015);
      on.onTop(p, sh, "high", 4.46, 4.5, -0.3, 0.3, 6, 1, 0.01);
      if (trim.perf) {
        p.wing("black", 0, sh.top(4.58) + 0.02, sh.z(4.585), { w: 1.24, c: 0.14, t: 0.026, tilt: -0.1, bow: 0.035, sweep: 0.06 });      // the carbon-fibre spoiler
        p.wing("black", 0, 0.27, sh.z(L - 0.08), { w: 1.36, c: 0.16, t: 0.05, sweep: 0.08 });
      }
      sides(p, sh, on, { arch: "clad", band: 0.04, seams: [1.5, 2.52, 3.5], handles: [[2.28, 0.95], [3.24, 0.98]], mirror: [1.58, 1.1], badge: 0.86 });
      gaps(p, sh, on, { nose: [0.55, 0.7705], bonnet: [[0.055, 0.56], [0.16, 0.645], [0.35, 0.705], [0.7, 0.76], [1.12, 0.8]], lid: trim.bars ? [[0.656, 0.96], [0.652, 0.9], [0.646, 0.8], [0.64, 0.73], [0.632, 0.638]] : [[0.668, 1.045], [0.667, 1], [0.66, 0.95], [0.65, 0.885], [0.638, 0.81], [0.612, 0.735], [0.588, 0.68], [0.57, 0.64]] });
      waist(p, sh, on, "black");
    }
  });

  // ======== Tezla Type 3 ========
  car("3", {
    make: "Tezla", name: "Type 3", ev: true, top: 201, colours: T, lampY: 0.94, headY: 0.69,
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
    shape: function (trim) {
      return {
        L: 4.72, W: 1.85, wb: 2.875, fo: 0.868, R: trim.wheel.R, tw: trim.wheel.width, track: 1.6, gh: 0.5, roofW: 0.53, archGap: 0.03,
        top: [[0, 0.56], [0.015, 0.62], [0.05, 0.663], [0.12, 0.694], [0.4, 0.765], [0.9, 0.865], [1.28, 0.92], [1.7, 1.2], [2.05, 1.375], [2.4, 1.433], [2.7, 1.441], [3.2, 1.4], [3.7, 1.275], [4.1, 1.125], [4.25, 1.093], [4.45, 1.073], [4.62, 1.068], [4.675, 1.01], [4.705, 0.9], [4.72, 0.74]],
        belt: [[0, 0.55], [0.06, 0.635], [0.4, 0.72], [1, 0.83], [1.35, 0.895], [2.5, 0.935], [3.6, 0.985], [4.2, 1.03], [4.5, 1.035], [4.6, 1.02], [4.68, 0.93], [4.72, 0.72]],
        bot: [[0, 0.215], [0.03, 0.188], [0.1, 0.168], [0.3, 0.157], [0.6, 0.155], [4.1, 0.16], [4.4, 0.2], [4.62, 0.25], [4.7, 0.28], [4.72, 0.32]], skirt: [[0, 0], [5, 0]],
        plan: [[0, 0.48], [0.03, 0.6], [0.08, 0.71], [0.16, 0.81], [0.28, 0.89], [0.42, 0.94], [0.6, 0.972], [0.9, 0.994], [1.2, 1], [3.8, 1], [4.05, 0.993], [4.2, 0.974], [4.35, 0.932], [4.47, 0.88], [4.58, 0.815], [4.655, 0.737], [4.7, 0.645], [4.72, 0.565]],
        lean: [[2.8, 0], [3.5, 0.06], [3.9, 0.105], [4.2, 0.095], [4.45, 0.04], [4.72, 0.02]], leanY: 0.79, leanH: 0.1,
        cabX: [[2.6, 0.59], [3.2, 0.62], [3.7, 0.655], [4.1, 0.675], [4.35, 0.69], [4.55, 0.69], [4.64, 0.66], [4.72, 0.5]], backX: [[2.6, 0.51], [3.2, 0.52], [3.6, 0.535], [3.95, 0.545], [4.03, 0.535], [4.08, 0.51], [4.11, 0.46], [4.2, 0.49], [4.5, 0.5], [4.72, 0.42]],
        roofPlan: [[0, 1], [2.6, 1], [3.9, 0.95], [4.4, 0.9]], tuck: 0.045, shoulder: 0.78, glassDrop: 0.09,
        cowl: 1.3, roofA: 2.12, roofB: 3.15, glassEnd: 4.11, sg: [1.58, 3.95], pillars: [[2.44, 2.54, "black"], [3.32, 3.38, "black"]], roof: "glass"
      };
    },
    dress: function (p, sh, trim, on) {
      var L = sh.L, fine = !sh.lite;
      // ---- The front: a long black lamp at each corner that rises from a low inner tip, with a J of white light in it.
      // The J runs along the foot of the lamp and curls up round its outer end. The headlights look out over it.
      on.onPanel(p, sh, "black", false, [[0.496, 0.619, 0.621], [0.542, 0.622, 0.654], [0.58, 0.625, 0.677], [0.648, 0.629, 0.701], [0.716, 0.634, 0.72], [0.794, 0.638, 0.731], [0.892, 0.643, 0.737], [0.95, 0.646, 0.7385], [0.976, 0.649, 0.739], [1, 0.659, 0.727], [1.015, 0.67, 0.705], [1.021, 0.682, 0.69]], 0.006);
      on.onPanel(p, sh, "lamp", false, [[0.58, 0.666, 0.6725], [0.65, 0.669, 0.696], [0.716, 0.673, 0.715], [0.794, 0.674, 0.7255], [0.89, 0.674, 0.731], [0.93, 0.679, 0.725], [0.955, 0.686, 0.708]], 0.009);
      on.onLenses(p, sh, [[0.768, 0.699, 0.044, 0.032], [0.858, 0.703, 0.05, 0.036]], 0.012);
      var hook = [[0.555, 0.648], [0.669, 0.652], [0.773, 0.6575], [0.81, 0.653], [0.931, 0.655], [0.982, 0.663], [0.996, 0.688], [0.96, 0.733]];
      on.onStrip(p, sh, "head", false, hook, [0.008, 0.021], 0.014, 0.014);
      on.onStrip(p, sh, "blinkR", false, hook.slice(3), [0.015, 0.024], 0.018, 0.014);      // the turn signal: the outer part of the J turns amber
      if (trim.perf) {                                     // a black duct down each corner of the bumper, and a taller opening in the middle
        on.onPanel(p, sh, "black", false, [[0, 0.235, 0.337], [0.3, 0.23, 0.335], [0.45, 0.225, 0.325], [0.564, 0.215, 0.297], [0.62, 0.205, 0.25], [0.652, 0.192, 0.2]], 0.006);
        on.onPanel(p, sh, "black", false, [[0.915, 0.457, 0.46], [0.965, 0.425, 0.465], [1.012, 0.372, 0.4675], [1.052, 0.462, 0.4695]], 0.006);
        on.onStrip(p, sh, "black", false, [[0.995, 0.42], [0.974, 0.36], [0.93, 0.289], [0.87, 0.258], [0.8, 0.25], [0.69, 0.236]], [0.064, 0.003], 0.006, 0.03);
        p.wing("black", 0, 0.175, sh.z(0.09), { w: 1.5, c: 0.2, t: 0.03, sweep: -0.1 });
      } else {                                             // one slim black slot low down, pointed at each end
        on.onPanel(p, sh, "black", false, [[0, 0.2525, 0.311], [0.3, 0.2585, 0.317], [0.47, 0.262, 0.319], [0.556, 0.262, 0.302], [0.622, 0.259, 0.261]], 0.006);
        if (fine) [0.276, 0.294].forEach(function (y) { on.onPanel(p, sh, "clad", false, [[0, y - 0.004, y + 0.002], [0.5, y, y + 0.006]], 0.009); });
      }
      // ---- The back: a black lamp at each corner. Its deep outer half sits on the wing and its slim inner half reaches
      // in across the boot lid to a sharp tip. In it lies a C of red light: a long upper arm that thins out towards
      // the tip, a broad leg round the corner, and a short foot with a slanted end.
      on.onPanel(p, sh, "black", true, [[0.38, 0.932, 0.934], [0.396, 0.926, 0.951], [0.42, 0.925, 0.971], [0.444, 0.925, 0.981], [0.464, 0.925, 0.985], [0.512, 0.924, 0.99], [0.532, 0.922, 0.992], [0.544, 0.919, 0.993], [0.556, 0.911, 0.994], [0.568, 0.899, 0.995], [0.58, 0.887, 0.996], [0.594, 0.871, 0.9965], [0.656, 0.868, 1.001], [0.72, 0.867, 1.004], [0.772, 0.866, 1.005], [0.86, 0.864, 1.0045], [0.93, 0.865, 1.002], [0.955, 0.869, 1], [0.975, 0.9, 0.999], [0.995, 0.94, 0.998], [1.015, 0.985, 0.996]], 0.006);
      var arm = [[0.42, 0.953, 0.954], [0.428, 0.9545, 0.959], [0.44, 0.956, 0.967], [0.456, 0.9582, 0.973], [0.488, 0.96, 0.976], [0.512, 0.962, 0.978], [0.556, 0.963, 0.981], [0.612, 0.964, 0.984], [0.684, 0.964, 0.985], [0.716, 0.963, 0.984], [0.74, 0.958, 0.983], [0.752, 0.947, 0.9825], [0.764, 0.931, 0.981], [0.776, 0.8965, 0.9795], [0.792, 0.8965, 0.973], [0.804, 0.8965, 0.962], [0.82, 0.8965, 0.946], [0.832, 0.8965, 0.927], [0.844, 0.8965, 0.909], [0.852, 0.8965, 0.897]];
      var foot = [[0.584, 0.895, 0.8955], [0.592, 0.888, 0.896], [0.6, 0.881, 0.8965], [0.652, 0.88, 0.897], [0.716, 0.879, 0.897], [0.776, 0.877, 0.897], [0.848, 0.876, 0.897], [0.853, 0.878, 0.895]];
      var band = [[0.403, 0.936, 0.938], [0.415, 0.932, 0.946], [0.464, 0.9315, 0.946], [0.512, 0.931, 0.949], [0.604, 0.9295, 0.952], [0.7, 0.9295, 0.9495], [0.71, 0.9295, 0.943], [0.718, 0.9295, 0.931]];
      [arm, foot].forEach(function (q) { on.onPanel(p, sh, "tail", true, q, 0.012); });
      if (fine) on.onPanel(p, sh, "ruby", true, [[0.69, 0.9605, 0.9635], [0.716, 0.956, 0.963], [0.728, 0.946, 0.961], [0.74, 0.926, 0.958], [0.752, 0.903, 0.947], [0.757, 0.897, 0.941], [0.764, 0.897, 0.931], [0.776, 0.897, 0.913]], 0.01);      // the dark inner wall of the C
      on.onPanel(p, sh, "clear", true, band, 0.009); on.onPanel(p, sh, "reverse", true, band, 0.015);      // across the middle: clear glass, the reversing light
      on.onPanel(p, sh, "ruby", true, [[0.548, 0.9235, 0.925], [0.564, 0.912, 0.9255], [0.572, 0.904, 0.926], [0.604, 0.904, 0.926], [0.728, 0.904, 0.925], [0.738, 0.904, 0.9055]], 0.009);      // and under it dark red glass
      if (fine) on.onPanel(p, sh, "ruby", true, [[0.872, 0.914, 0.917], [0.88, 0.914, 0.951], [0.93, 0.914, 0.951], [0.948, 0.945, 0.951]], 0.009);      // a small red reflector on the wing
      on.onStrip(p, sh, "seam", true, [[0.616, 0.996], [0.612, 0.965], [0.604, 0.93], [0.597, 0.872]], 0.004, 0.0165);      // the edge of the boot lid runs down through the lamp
      [arm.slice(7), foot.slice(2)].forEach(function (q) { on.onPanel(p, sh, "blinkR", true, [[0.62, q[0][1], q[0][2]]].concat(q.slice(1)), 0.018); });      // the turn signal: the part on the wing turns amber
      plate(p, sh, 0.785, 0.52, 0.12);
      // A black lower bumper with rounded shoulders in a slim grey rim, a reflector under each shoulder, and a stepped line across it.
      on.onPanel(p, sh, "black", true, [[0, 0.285, 0.489], [0.216, 0.285, 0.489], [0.444, 0.285, 0.486], [0.512, 0.285, 0.483], [0.56, 0.285, 0.477], [0.596, 0.285, 0.466], [0.62, 0.283, 0.452], [0.648, 0.278, 0.428], [0.672, 0.272, 0.397], [0.692, 0.268, 0.357], [0.712, 0.264, 0.317], [0.724, 0.264, 0.29]], 0.006);
      on.onPanel(p, sh, "black", true, [[0.44, 0.285, 0.32], [0.62, 0.281, 0.318], [0.66, 0.272, 0.31], [0.7, 0.265, 0.3]], 0.0085);      // (the foot of the bumper curls under quickly: a second, closer-fitting strip there)
      on.onStrip(p, sh, "rim", true, [[0, 0.479], [0.444, 0.477], [0.512, 0.4745], [0.56, 0.468], [0.596, 0.455], [0.622, 0.436], [0.648, 0.406], [0.669, 0.368], [0.688, 0.324], [0.7, 0.294]], 0.012, 0.009);
      on.onStrip(p, sh, "rim", true, [[0, 0.3545], [0.2, 0.3545], [0.234, 0.3525], [0.282, 0.3395], [0.314, 0.331], [0.668, 0.3255]], 0.016, 0.009);
      on.onPanel(p, sh, "ruby", true, [[0.332, 0.4585, 0.46], [0.34, 0.45, 0.46], [0.352, 0.4405, 0.46], [0.464, 0.439, 0.461], [0.512, 0.438, 0.461], [0.548, 0.4375, 0.457], [0.572, 0.437, 0.449], [0.586, 0.4365, 0.438]], 0.011);
      on.onTop(p, sh, "high", 4.045, 4.08, -0.28, 0.28, 6, 1, 0.012);
      if (trim.perf) {
        p.wing("black", 0, sh.top(4.62) + 0.028, sh.z(4.63), { w: 1.24, c: 0.12, t: 0.025, tilt: -0.14, bow: 0.02, sweep: 0.04 });      // the carbon-fibre lip on the boot lid
        p.wing("black", 0, 0.24, sh.z(L - 0.08), { w: 1.26, c: 0.16, t: 0.055, sweep: 0.08 });
      }
      sides(p, sh, on, { seams: [1.55, 2.5, 3.45], handles: [[2.25, 0.86], [3.2, 0.89]], mirror: [1.64, 0.97], badge: 0.74 });
      gaps(p, sh, on, { nose: [0.47, 0.645], bonnet: [[0.06, 0.49], [0.16, 0.6], [0.35, 0.67], [0.7, 0.73], [1.23, 0.77]], lid: [[0.597, 0.868], [0.588, 0.836], [0.58, 0.803], [0.571, 0.768], [0.56, 0.743], [0.544, 0.723], [0.52, 0.709], [0.488, 0.702], [0.44, 0.7], [0.216, 0.695], [0, 0.693]] });
      waist(p, sh, on, "black");
    }
  });

  // ======== Tezla Roadstar ========
  // The new design shown in October 2026: a low wedge of flat planes, white over a black lower body.
  car("roadster", {
    make: "Tezla", name: "Roadstar", ev: true, top: 400, colours: { ano: col("Ano White", "#e3e5e4", "satin") }, lampY: 0.75, headY: 0.36,
    trims: [
      { id: "performance", name: "Performance", sub: "Rear-wheel drive", cost: 900, paint: ["ano"],
        wheel: wheelOf(20, 0.69, 0.3, { kind: "spokes", colour: "#2b2d30", spokes: 12, wide: 0.09, tip: 0.13, matt: true, dish: 0.06 }) }
    ],
    shape: function (trim) {
      return {
        L: 4.5, W: 2.0, wb: 2.825, fo: 0.9, R: trim.wheel.R, tw: trim.wheel.width, track: 1.69, gh: 0.34, roofW: 0.5, archGap: 0.028, flare: 0.024,
        top: [[0, 0.46], [0.03, 0.52], [0.5, 0.6], [1.2, 0.73], [1.55, 0.79], [2.1, 1.02], [2.45, 1.13], [2.75, 1.14], [3.2, 1.08], [3.8, 0.95], [4.25, 0.88], [4.42, 0.86], [4.475, 0.8], [4.5, 0.68]],
        belt: [[0, 0.45], [0.45, 0.66], [0.9, 0.775], [1.35, 0.76], [1.7, 0.77], [2.8, 0.82], [3.3, 0.88], [3.72, 0.925], [4.2, 0.89], [4.45, 0.78], [4.5, 0.66]],
        bot: [[0, 0.24], [0.04, 0.17], [0.15, 0.13], [0.5, 0.12], [4, 0.12], [4.3, 0.17], [4.46, 0.24], [4.5, 0.3]],
        plan: [[0, 0.7], [0.1, 0.82], [0.6, 0.92], [1.6, 0.96], [3.2, 1], [4.2, 0.99], [4.45, 0.94], [4.5, 0.88]],
        roofPlan: [[0, 1], [2.8, 1], [3.5, 0.86], [4.1, 0.66]], tuck: 0.06, shoulder: 0.84, shelf: 0.07, crease: [6],
        cowl: 1.56, roofA: 2.35, roofB: 2.95, glassEnd: 4.12, sg: [1.85, 3.15], pillars: [], roof: "glass", clad: "black", skirt: [[0, 0.27], [0.6, 0.27], [1.3, 0.4], [4.5, 0.6]]
      };
    },
    dress: function (p, sh, trim, on) {
      // ---- The front: one hair-line of white light low across the nose, and a small dark opening under each end of it
      // that the headlights look out of.
      on.onPanel(p, sh, "black", false, [[0, 0.215, 0.273], [0.78, 0.215, 0.273]], 0.006);
      on.onPanel(p, sh, "black", false, [[0, 0.392, 0.422], [0.84, 0.398, 0.428], [0.93, 0.412, 0.43]], 0.006);
      on.onStrip(p, sh, "head", false, [[0, 0.407], [0.84, 0.413], [0.905, 0.42]], 0.012, 0.012);
      on.onStrip(p, sh, "blinkR", false, [[0.56, 0.411], [0.84, 0.413], [0.905, 0.42]], 0.018, 0.016);      // the turn signal: each end of the line turns amber
      on.onPanel(p, sh, "black", false, [[0.56, 0.362, 0.364], [0.62, 0.318, 0.37], [0.84, 0.322, 0.378], [0.92, 0.37, 0.384]], 0.006);
      on.onLenses(p, sh, [[0.69, 0.345, 0.05, 0.026], [0.78, 0.348, 0.05, 0.026]], 0.009);
      // ---- The back: a black recess right across under the sharp edge of the tail, with one thin straight line of red in it.
      on.onPanel(p, sh, "black", true, [[0, 0.712, 0.784], [0.86, 0.712, 0.784], [0.95, 0.722, 0.78]], 0.006);
      on.onStrip(p, sh, "tail", true, [[0, 0.757], [0.925, 0.757]], 0.015, 0.012);
      on.onPanel(p, sh, "tailSoft", true, [[0.5, 0.721, 0.734], [0.915, 0.721, 0.734]], 0.01);
      on.onStrip(p, sh, "blinkR", true, [[0.6, 0.757], [0.925, 0.757]], 0.02, 0.016);
      on.onPanel(p, sh, "reverse", true, [[0.3, 0.72, 0.736], [0.44, 0.72, 0.736]], 0.014);
      // Below that a band of the body colour, and then black right down to the ground, reaching higher at the corners.
      on.onPanel(p, sh, "black", true, [[0, 0.28, 0.535], [0.46, 0.28, 0.535], [0.5, 0.28, 0.547], [0.6, 0.28, 0.605], [0.67, 0.28, 0.668], [0.95, 0.275, 0.69], [1.08, 0.25, 0.67], [1.24, 0.22, 0.56]], 0.006);
      plate(p, sh, 0.55, 0.32, 0.16);
      on.onTop(p, sh, "high", 3.8, 3.83, -0.25, 0.25, 6, 1, 0.012);
      // Low down in the black part, a row of round nozzles, as on the show car.
      [-0.39, -0.13, 0.13, 0.39].forEach(function (x) { var z = sh.z(sh.L); p.tube("silver", [[x, 0.36, z - 0.1], [x, 0.36, z], [x, 0.36, z + 0.05]], function (t) { return 0.04 + 0.012 * t; }, true); p.pod("clad", x, 0.36, z + 0.036, 0.04, 0.04, 0.008); });
      [-0.62, 0.62].forEach(function (x) { p.wing("black", x, 0.28, sh.z(sh.L) - 0.02, { w: 0.03, c: 0.3, t: 0.24 }); });      // the fins at each side of it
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
    make: "Toyoka", name: "RAW4", ev: false, top: 180, colours: Y, lampY: 1.13, headY: 0.96,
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
        roof: trim.blackRoof ? "black" : "paint", rail: trim.blackRoof ? "black" : "paint", clad: "clad", nose: nose,
        skirt: sl([[0, 0.375], [0.5, 0.365], [1.5, 0.37], [3.9, 0.4], [4.6, 0.52]])
      };
    },
    dress: function (p, sh, trim, on) {
      var n = sh.S.nose, hw = sh.hw, look = trim.look, fine = !sh.lite, i;
      // ---- The front lamps, set high at the corners of a blunt nose: two black blades, one above the other, with a tongue
      // of the body colour between them, that join at the outer end. Each holds a slanted white light; the headlight is
      // where they meet, and the corner is amber. A plain black bar joins the lamps across the nose.
      on.onPanel(p, sh, "black", false, [[0.505, 1.014, 1.016], [0.56, 0.986, 1.019], [0.65, 0.99, 1.025], [0.756, 0.9945, 1.029], [0.835, 0.998, 1.0315], [0.862, 0.985, 1.032]], 0.006);
      on.onPanel(p, sh, "black", false, [[0, 0.8495, 0.8985], [0.25, 0.85, 0.899], [0.482, 0.853, 0.901], [0.528, 0.857, 0.901], [0.643, 0.867, 0.91], [0.76, 0.876, 0.922], [0.818, 0.881, 0.929], [0.852, 0.884, 0.944], [0.862, 0.885, 1.032], [0.94, 0.887, 1.033], [1.02, 0.889, 1.033], [1.108, 0.9, 1.034], [1.168, 0.934, 1.034], [1.205, 0.958, 1.034], [1.235, 0.979, 1.012], [1.242, 0.985, 0.99]], 0.006);
      on.onPanel(p, sh, "head", false, [[0.55, 1.003, 1.006], [0.57, 0.998, 1.0085], [0.7, 1.0025, 1.0135], [0.8, 1.007, 1.0165], [0.825, 1.006, 1.021], [0.88, 1, 1.023], [0.98, 1.002, 1.025], [1.04, 1.004, 1.025], [1.055, 1.01, 1.02]], 0.012);
      on.onPanel(p, sh, "head", false, [[0.49, 0.884, 0.8865], [0.51, 0.868, 0.889], [0.648, 0.8805, 0.903], [0.798, 0.894, 0.916], [0.833, 0.897, 0.93], [0.948, 0.902, 0.935], [1.01, 0.91, 0.936], [1.046, 0.922, 0.937]], 0.012);
      on.onPanel(p, sh, "lamp", false, [[0.88, 0.946, 0.99], [1.03, 0.946, 0.994], [1.07, 0.955, 0.99]], 0.009);
      on.onLenses(p, sh, [[0.972, 0.969, 0.07, 0.034]], 0.012);
      var corner = [[1.06, 1.021, 1.028], [1.095, 0.946, 1.029], [1.108, 0.944, 1.029], [1.172, 0.958, 1.028], [1.196, 0.968, 1.005], [1.215, 0.978, 0.985]];
      on.onPanel(p, sh, "orange", false, corner, 0.011);
      on.onPanel(p, sh, "blinkR", false, corner, 0.015);
      if (fine) on.onStrip(p, sh, "clear", false, [[1.1, 0.908], [1.168, 0.943], [1.226, 0.984]], 0.011, 0.011);
      // A tall black vent at each corner; on all but GZ Sport a small square fog lamp sits in it.
      on.onPanel(p, sh, "black", false, [[0.785, 0.585, 0.6], [0.81, 0.55, 0.67], [0.835, 0.535, 0.745], [0.85, 0.53, 0.783], [0.91, 0.52, 0.781], [1, 0.52, 0.777], [1.03, 0.52, 0.67], [1.045, 0.521, 0.53]], 0.006);
      if (look !== "gr") on.onLenses(p, sh, [[0.975, 0.644, 0.058, 0.056]], 0.009);
      on.onPanel(p, sh, "clad", false, [[0, 0.325, 0.39], [0.86, 0.325, 0.39]], 0.005);      // the black lower edge of the sides runs on across the nose
      if (look === "trail") {                              // a black grille with two light strips in it, and a tall black bumper with a pale plate under it
        on.onPanel(p, sh, "clad", false, [[0, 0.69, 0.846], [0.43, 0.69, 0.846], [0.5, 0.715, 0.847], [0.54, 0.8, 0.848]], 0.006);
        on.onPanel(p, sh, "head", false, [[0.2, 0.755, 0.78], [0.4, 0.755, 0.78]], 0.012);
        on.onPanel(p, sh, "clad", false, [[0, 0.34, 0.64], [0.7, 0.34, 0.64], [0.8, 0.345, 0.615], [0.86, 0.35, 0.525], [1.06, 0.36, 0.525]], 0.01);
        on.onPanel(p, sh, "silver", false, [[0, 0.275, 0.41], [0.42, 0.275, 0.41], [0.5, 0.29, 0.4], [0.56, 0.31, 0.33]], 0.014);
      } else if (look === "gr") {                          // a wide black opening from the lamps to the ground, and a lip under it
        on.onPanel(p, sh, "black", false, [[0, 0.365, 0.846], [0.46, 0.365, 0.846], [0.5, 0.365, 0.8], [0.62, 0.366, 0.47], [0.645, 0.367, 0.375]], 0.006);
        if (fine) for (i = 0; i < 9; i++) { var gy = 0.41 + i * 0.045, half = gy < 0.47 ? 0.6 : 0.6 - (gy - 0.47) * 0.35; on.onPanel(p, sh, "clad", false, [[0, gy, gy + 0.014], [half, gy, gy + 0.014]], 0.009); }      // the slats in it
        p.wing("black", 0, 0.3, sh.z(0.06), { w: 1.66, c: 0.18, t: 0.035, sweep: -0.08 });
      } else {                                             // a grille in the body colour pierced by rows of six-sided slots, over a black lower intake
        for (var row = 0; row < 7; row++) for (var x = row % 2 ? 0.1 : 0; x < 0.45; x += 0.2) {
          var y = 0.772 - row * 0.0285, from = x ? [[x - 0.049, y + 0.0205, y + 0.021], [x - 0.036, y, y + 0.021]] : [[0, y, y + 0.021]];
          on.onPanel(p, sh, "black", false, from.concat([[x + 0.036, y, y + 0.021], [x + 0.049, y + 0.0205, y + 0.021]]), 0.006);
          if (fine) on.onPanel(p, sh, "silver", false, [[Math.max(0, x - 0.036), y - 0.002, y + 0.002], [x + 0.036, y - 0.002, y + 0.002]], 0.009);      // the lower lip of each slot catches the light
        }
        on.onPanel(p, sh, "black", false, [[0, 0.385, 0.54], [0.41, 0.385, 0.54], [0.5, 0.385, 0.459], [0.56, 0.387, 0.392]], 0.006);
        if (!trim.darkTrim) on.onPanel(p, sh, "silver", false, [[0, 0.275, 0.36], [0.52, 0.275, 0.358], [0.56, 0.29, 0.343], [0.572, 0.305, 0.31]], 0.014);      // a pale guard plate under the nose
      }
      // ---- The back: a black panel right across under the window, with a lamp at each end that runs out to a sharp tip on
      // the wing. The red light is a row of leaning dashes that grow taller outwards, then eight curved ones at the corner.
      on.onPanel(p, sh, "black", true, [[0, 1.064, 1.163], [0.4, 1.064, 1.17], [0.6, 1.066, 1.19], [0.66, 1.0665, 1.2], [0.7, 1.067, 1.2], [0.856, 1.068, 1.18], [0.95, 1.066, 1.166], [1.084, 1.064, 1.141], [1.176, 1.061, 1.121], [1.212, 1.076, 1.114], [1.226, 1.098, 1.108]], 0.006);
      for (i = 0; i < 22; i++) {
        var ds = 0.31 + i * 0.0178, grow = i / 21, tall = 0.014 + 0.018 * grow + 0.022 * Math.pow(grow, 4);
        on.onStrip(p, sh, "tail", true, [[ds, 1.1045], [ds + tall * 0.45, 1.1045 + tall]], 0.0095, 0.012);
      }
      for (i = 0; i < 8; i++) {                            // each arc starts upright and leans outwards as it climbs
        var as = 0.738 + i * 0.0285, out = 0.02 + 0.0025 * i, up = i < 5 ? 0.056 : 0.056 - 0.005 * (i - 4);
        on.onStrip(p, sh, "tail", true, [[as, 1.109], [as + out * 0.12, 1.109 + up * 0.45], [as + out * 0.45, 1.109 + up * 0.78], [as + out * 1.3, 1.109 + up]], [0.014, 0.011], 0.012);
      }
      on.onPanel(p, sh, "tail", true, [[0.98, 1.1105, 1.1185], [1, 1.1105, 1.1185]], 0.012);
      if (fine) {
        on.onPanel(p, sh, "ruby", true, [[0.345, 1.076, 1.0925], [0.49, 1.076, 1.093]], 0.01);
        on.onPanel(p, sh, "clear", true, [[0.5, 1.076, 1.093], [0.7, 1.0765, 1.093]], 0.01);
        on.onPanel(p, sh, "ruby", true, [[0.99, 1.078, 1.104], [1.1, 1.076, 1.1], [1.19, 1.084, 1.1]], 0.009);      // dark red glass out to the tip
      }
      on.onPanel(p, sh, "reverse", true, [[0.5, 1.075, 1.094], [0.7, 1.0755, 1.094]], 0.014);
      on.onPanel(p, sh, "blinkR", true, [[0.72, 1.0755, 1.104], [0.95, 1.075, 1.104], [1.05, 1.077, 1.1]], 0.016);      // the turn signal: a bar of amber under the arcs
      // The black bumper, high at the corners, with two low reflectors and (on some) a pale guard plate across it.
      on.onPanel(p, sh, "clad", true, [[0, 0.4, 0.655], [0.5, 0.4, 0.66], [0.61, 0.4, 0.68], [0.7, 0.4, 0.715], [0.86, 0.38, 0.705], [1.08, 0.36, 0.6], [1.28, 0.34, 0.46]], 0.006);
      if (look === "trail" || (look === "core" && !trim.darkTrim)) on.onPanel(p, sh, "silver", true, [[0, 0.395, 0.606], [0.5, 0.42, 0.602], [0.56, 0.425, 0.592], [0.7, 0.43, 0.48], [0.745, 0.432, 0.44]], 0.014);
      if (look === "gr") p.wing("black", 0, 0.37, sh.z(sh.L - 0.05), { w: 1.36, c: 0.16, t: 0.07, sweep: 0.06 });
      on.onPanel(p, sh, "ruby", true, [[0.4, 0.621, 0.645], [0.57, 0.621, 0.647]], 0.012);
      plate(p, sh, 0.96, 0.52, 0.12);
      on.onTop(p, sh, "high", 4.17 + n, 4.21 + n, -0.3, 0.3, 6, 1, 0.012);
      // The roof: rails (tall ones with cross bars on Trail), and on GZ Sport a wing over the window instead.
      if (look === "gr") p.wing("black", 0, sh.top(4.2 + n) + 0.04, sh.z(4.28 + n), { w: 1.24, c: 0.22, t: 0.03, tilt: -0.14, bow: 0.02, sweep: 0.03 });
      else on.onRail(p, sh, "black", 1.98 + n, 4.1 + n, 0.52, look === "trail" ? 0.07 : 0.026, look === "trail" ? 0.022 : 0.016);
      if (look === "trail") [2.5, 3.6].forEach(function (u) { p.wing("black", 0, sh.topY(u + n, 0.52) + 0.09, sh.z(u + n), { w: 1.16, c: 0.08, t: 0.028 }); });
      gaps(p, sh, on, { nose: [0.5, 1.018], bonnet: [[0.09 + n, 0.54], [0.2 + n, 0.7], [0.5 + n, 0.79], [1.2 + n, 0.83]], lid: [[0.69, 1.064], [0.685, 1], [0.7, 0.85], [0.675, 0.755], [0.615, 0.675], [0.5, 0.659], [0, 0.657]], flap: [4.13 + n, 0.97] });
      sides(p, sh, on, { arch: "clad", square: true, band: look === "core" ? 0.07 : 0.085, seams: [1.5 + n, 2.42 + n, 3.32 + n], handles: [[2.14 + n, 0.98], [3.04 + n, 1.02]], handle: look === "core" && !trim.darkTrim ? "paintParts" : "black", mirror: [1.62 + n, 1.13], cap: "black" });
      waist(p, sh, on, "black");
    }
  });

  // ======== Toyoka Carolla (saloon) ========
  // Four made-up version names, for the four looks Toyoka sells under other names around the world.
  // Which wheels drive each one is made up too: the two hybrids drive all four, the two petrol ones the front pair.
  car("corolla", {
    make: "Toyoka", name: "Carolla", ev: false, top: 180, colours: Y, lampY: 0.89, headY: 0.66,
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
    pics: { grille: function (d) { d.mesh(0.2, 0.17); } },
    shape: function (trim) {
      return {
        L: 4.635, W: 1.78, wb: 2.7, fo: 0.935, R: trim.wheel.R, tw: trim.wheel.width, track: 1.55, gh: 0.5, roofW: 0.5, archGap: 0.03,
        top: [[0, 0.56], [0.015, 0.63], [0.05, 0.675], [0.12, 0.706], [0.4, 0.78], [0.9, 0.87], [1.3, 0.93], [1.7, 1.2], [2.05, 1.375], [2.4, 1.428], [2.7, 1.435], [3.2, 1.39], [3.65, 1.25], [4, 1.105], [4.15, 1.06], [4.55, 1.05], [4.6, 0.99], [4.625, 0.88], [4.635, 0.74]],
        belt: [[0, 0.55], [0.06, 0.655], [0.4, 0.74], [1, 0.84], [1.35, 0.9], [2.5, 0.935], [3.5, 0.975], [4.1, 1.02], [4.5, 1.03], [4.6, 0.95], [4.635, 0.72]],
        bot: [[0, 0.215], [0.03, 0.195], [0.1, 0.176], [0.3, 0.16], [0.7, 0.15], [3.9, 0.155], [4.3, 0.2], [4.53, 0.25], [4.61, 0.28], [4.635, 0.32]],
        plan: [[0, 0.5], [0.03, 0.62], [0.08, 0.73], [0.16, 0.825], [0.28, 0.9], [0.42, 0.945], [0.6, 0.975], [0.9, 0.995], [1.2, 1], [3.75, 1], [4.1, 0.985], [4.33, 0.955], [4.48, 0.905], [4.58, 0.83], [4.635, 0.7]],
        roofPlan: [[0, 1], [2.6, 1], [3.8, 0.95], [4.3, 0.9]], tuck: 0.045, shoulder: 0.82, shelf: 0.055, glassDrop: 0.085, crease: [6],
        cowl: 1.32, roofA: 2.1, roofB: 3.1, glassEnd: 4.13, sg: [1.62, 3.82], pillars: [[2.46, 2.56, "black"], [3.32, 3.38, "black"]],
        roof: trim.blackRoof ? "black" : "paint", rail: trim.blackRoof ? "black" : "paint", skirt: [[0, 0], [5, 0]]
      };
    },
    dress: function (p, sh, trim, on) {
      var L = sh.L, fine = !sh.lite;
      // ---- The front: a thick black bar across the nose that runs on into a long black lamp at each corner. The lamp climbs
      // to a tip on the wing and drops a hook down the corner. In it: a bright headlight, a J of light round the
      // hook, a hair-line of light along the top, and amber at the outer edge.
      on.onPanel(p, sh, "black", false, [[0, 0.608, 0.66], [0.2, 0.611, 0.664], [0.3, 0.6165, 0.671], [0.324, 0.618, 0.673], [0.432, 0.626, 0.688], [0.504, 0.6305, 0.708], [0.624, 0.64, 0.722], [0.7, 0.639, 0.744], [0.72, 0.628, 0.749], [0.726, 0.552, 0.751], [0.808, 0.572, 0.785], [0.822, 0.5755, 0.789], [0.86, 0.59, 0.782], [0.904, 0.62, 0.749], [0.93, 0.655, 0.715], [0.948, 0.688, 0.692]], 0.006);
      on.onPanel(p, sh, "lamp", false, [[0.4, 0.634, 0.667], [0.504, 0.64, 0.683], [0.64, 0.65, 0.699], [0.8, 0.645, 0.723], [0.825, 0.66, 0.715]], 0.009);
      on.onLenses(p, sh, [[0.748, 0.66, 0.062, 0.046], [0.64, 0.668, 0.05, 0.026]], 0.012);
      on.onStrip(p, sh, "head", false, [[0.828, 0.727], [0.871, 0.663], [0.854, 0.6235], [0.808, 0.604], [0.738, 0.5915]], [0.028, 0.024], 0.014, 0.014);
      if (fine) on.onStrip(p, sh, "head", false, [[0.332, 0.667], [0.476, 0.683], [0.636, 0.704], [0.76, 0.725], [0.835, 0.749]], 0.006, 0.014);
      var edge = [[0.89, 0.738], [0.927, 0.688], [0.892, 0.628]];
      on.onStrip(p, sh, "orange", false, edge, 0.027, 0.013, 0.012);
      on.onStrip(p, sh, "blinkR", false, edge, 0.034, 0.018, 0.012);
      on.onStrip(p, sh, "blinkR", false, [[0.854, 0.6235], [0.808, 0.604], [0.738, 0.5915]], 0.028, 0.018);      // the turn signal: the corner and the foot of the J turn amber
      if (trim.sport) {                                    // the sporty versions: a wide mesh grille, and two black slots at each corner with a white fang between them
        on.onPanel(p, sh, "grille", false, [[0, 0.235, 0.566], [0.35, 0.236, 0.562], [0.378, 0.236, 0.556], [0.396, 0.236, 0.51], [0.468, 0.237, 0.43], [0.505, 0.24, 0.345], [0.52, 0.248, 0.312]], 0.009, true);
        on.onPanel(p, sh, "black", false, [[0.5, 0.43, 0.447], [0.56, 0.412, 0.452], [0.632, 0.38, 0.457], [0.74, 0.372, 0.463], [0.85, 0.366, 0.468], [0.9, 0.36, 0.445], [0.935, 0.325, 0.385], [0.965, 0.3, 0.32]], 0.008);
        on.onPanel(p, sh, "black", false, [[0.5, 0.246, 0.318], [0.67, 0.266, 0.326], [0.83, 0.276, 0.334], [0.93, 0.283, 0.338], [0.965, 0.295, 0.32]], 0.008);
      } else {
        // The plainer versions: a smaller black grille that widens downwards, with three bars across it.
        on.onPanel(p, sh, "black", false, [[0, 0.24, 0.55], [0.4, 0.24, 0.55], [0.55, 0.242, 0.27], [0.56, 0.243, 0.25]], 0.006);
        [0.32, 0.4, 0.48].forEach(function (y) { var half = 0.4 + (0.535 - y) * 0.5; on.onPanel(p, sh, trim.chrome ? "chrome" : "clad", false, [[0, y, y + 0.018], [half, y, y + 0.018]], 0.011); });
      }
      // ---- The back: slim lamps that wrap round the corners and run on to the boot lid, joined by a black band. Red above,
      // clear glass below, and in the outer half a bright line of light with a kink in it like a hockey stick.
      on.onPanel(p, sh, "black", true, [[0, 0.8885, 0.914], [0.24, 0.889, 0.915], [0.362, 0.885, 0.919], [0.41, 0.873, 0.93], [0.458, 0.852, 0.944], [0.498, 0.831, 0.9435], [0.544, 0.81, 0.943], [0.623, 0.809, 0.942], [0.745, 0.817, 0.941], [0.819, 0.8245, 0.941], [0.876, 0.829, 0.94], [0.95, 0.839, 0.938], [1.031, 0.848, 0.931], [1.1, 0.858, 0.912], [1.15, 0.8655, 0.886], [1.176, 0.868, 0.871]], 0.006);
      on.onPanel(p, sh, "tailSoft", true, [[0.372, 0.893, 0.8965], [0.39, 0.89, 0.9035], [0.438, 0.889, 0.925], [0.527, 0.887, 0.932], [0.645, 0.884, 0.931]], 0.009);
      on.onPanel(p, sh, "tailSoft", true, [[0.663, 0.888, 0.93], [0.819, 0.8865, 0.93], [0.876, 0.873, 0.929], [0.931, 0.843, 0.927], [0.97, 0.846, 0.925], [1.031, 0.853, 0.917], [1.084, 0.861, 0.904], [1.13, 0.868, 0.883]], 0.009);
      on.onStrip(p, sh, "tail", true, [[0.663, 0.893], [0.809, 0.891], [0.87, 0.876], [0.928, 0.847]], 0.0125, 0.013, 0.012);
      on.onStrip(p, sh, "tail", true, [[0.4, 0.8955], [0.527, 0.893], [0.645, 0.8905]], 0.0125, 0.013);
      on.onPanel(p, sh, "clear", true, [[0.47, 0.861, 0.88], [0.55, 0.8215, 0.878], [0.645, 0.82, 0.876]], 0.009);
      on.onPanel(p, sh, "clear", true, [[0.663, 0.822, 0.879], [0.745, 0.826, 0.878], [0.8, 0.83, 0.876], [0.86, 0.835, 0.861], [0.895, 0.839, 0.845]], 0.009);
      on.onPanel(p, sh, "reverse", true, [[0.556, 0.827, 0.872], [0.635, 0.826, 0.87]], 0.014);
      on.onPanel(p, sh, "blinkR", true, [[0.668, 0.825, 0.877], [0.745, 0.829, 0.876], [0.8, 0.833, 0.874], [0.855, 0.837, 0.861]], 0.016);      // the turn signal shines through the clear glass
      on.onStrip(p, sh, "seam", true, [[0.672, 0.944], [0.655, 0.905], [0.651, 0.882], [0.655, 0.812]], 0.006, 0.015);
      plate(p, sh, 0.76, 0.52, 0.12);
      if (trim.sport) {                                    // a tall black diffuser, twin tailpipes on the right, and an upright reflector at each corner
        on.onPanel(p, sh, "black", true, [[0, 0.28, 0.511], [0.4, 0.285, 0.512], [0.5, 0.29, 0.505], [0.56, 0.292, 0.485], [0.62, 0.294, 0.44], [0.7, 0.295, 0.36], [0.765, 0.296, 0.3]], 0.006);
        if (fine) [0.1, 0.3, 0.5].forEach(function (x) { on.onStrip(p, sh, "clad", true, [[x, 0.3], [x - 0.012, 0.495]], 0.012, 0.012); });
        on.onStrip(p, sh, "ruby", true, [[0.872, 0.505], [0.934, 0.33]], 0.02, 0.008);
        [0.5, 0.59].forEach(function (x) { p.tube("chrome", [[x, 0.275, sh.z(L) - 0.12], [x, 0.275, sh.z(L) - 0.02], [x, 0.275, sh.z(L) + 0.03]], function (t) { return 0.03 + 0.007 * t; }, true); p.pod("seam", x, 0.275, sh.z(L) + 0.022, 0.033, 0.033, 0.006); });
      } else {
        on.onPanel(p, sh, "black", true, [[0, 0.3, 0.375], [0.56, 0.3, 0.375], [0.64, 0.3, 0.35], [0.72, 0.297, 0.305]], 0.006);
        on.onPanel(p, sh, "ruby", true, [[0.6, 0.4, 0.425], [0.76, 0.402, 0.427]], 0.008);
      }
      if (trim.chrome) on.onPanel(p, sh, "chrome", true, [[0, 0.922, 0.935], [0.33, 0.922, 0.935]], 0.009);
      on.onTop(p, sh, "high", 4.06, 4.1, -0.28, 0.28, 6, 1, 0.012);
      if (trim.sport) p.wing(trim.wing ? "black" : "paintParts", 0, sh.top(4.55) + 0.03, sh.z(4.56), { w: 1.2, c: 0.11, t: 0.024, tilt: -0.14, bow: 0.02, sweep: 0.04 });
      if (trim.wing) on.onSide(p, sh, "silver", 1.6, 3.5, 0.17, 0.22, 8, 1, 0.006);                 // grey metallic sills
      gaps(p, sh, on, { nose: [0.44, 0.712], bonnet: [[0.13, 0.46], [0.2, 0.55], [0.32, 0.625], [0.55, 0.675], [1.25, 0.74]], lid: [[0.655, 0.812], [0.61, 0.73], [0.56, 0.668], [0.47, 0.6475], [0, 0.6475]], flap: [4.08, 0.85] });
      sides(p, sh, on, { seams: [1.58, 2.52, 3.42], handles: [[2.26, 0.86], [3.18, 0.89]], handle: trim.chrome ? "chrome" : "paintParts", mirror: [1.66, 0.98], cap: trim.blackRoof ? "black" : "paintParts" });
      waist(p, sh, on, trim.chrome ? "chrome" : "black");
    }
  });

  // What you start with, and what every device has without buying anything.
  D.FIRST = "y/standard"; D.FIRST_PAINT = "black";
  // The other cars on the road: a mix of the everyday versions.
  D.TRAFFIC = ["y/premium-rwd", "corolla/comfort", "rav4/core", "3/premium-rwd", "corolla/sport", "y/standard", "rav4/trail", "3/standard", "corolla/base", "rav4/sport"];
})();
