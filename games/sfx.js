// Small, quiet sound effects for the games, made on the spot by the browser's tone generator
// (no sound files). Every sound is a short mix of a tone and a puff of hiss, shaped to suggest
// what happened: a brick cracking, a block landing, glass clinking into a bin.
//
// A game asks for one by name: Sfx.play("crack"). Nothing plays until you have tapped or pressed
// a key once, because browsers do not allow sound before that, and nothing plays while the
// Sound setting on the menu is off.
(function () {
  var ac = null, out = null, hiss = null, on = true, lastAt = {};
  function ready() {
    if (ac) { if (ac.state === "suspended") ac.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ac = new AC(); out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
      hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);       // one second of hiss, reused for every puff
      var d = hiss.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; return false; }
    return true;
  }
  // A tone that slides from one pitch to another and dies away.
  function tone(from, to, len, vol, shape, wait) {
    var t = ac.currentTime + (wait || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = shape || "sine"; o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  // A puff of hiss through a filter. kind: "lowpass" (dull), "bandpass", "highpass" (bright).
  function puff(kind, from, to, len, vol, wait) {
    var t = ac.currentTime + (wait || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = hiss; f.type = kind; f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5, len + 0.05);
  }
  var SOUNDS = {
    // walls and bricks
    crack:   function () { puff("bandpass", 1400, 350, 0.13, 0.32); tone(120, 55, 0.14, 0.22); puff("highpass", 3000, 5000, 0.05, 0.07, 0.05); },
    chip:    function () { puff("bandpass", 2200, 900, 0.07, 0.2); tone(520, 300, 0.05, 0.06, "triangle"); },
    rebuild: function () { tone(180, 260, 0.08, 0.07, "triangle"); },
    whoosh:  function () { puff("bandpass", 1800, 200, 0.4, 0.2); tone(300, 80, 0.35, 0.1); },
    crumble: function () { for (var i = 0; i < 5; i++) { puff("bandpass", 1300 - i * 150, 300, 0.14, 0.22, i * 0.07); } tone(90, 45, 0.5, 0.2); },
    // your own shoes: on a hard floor, and in snow
    step:    function () { tone(105, 52, 0.07, 0.2); puff("bandpass", 1700, 700, 0.035, 0.13); puff("lowpass", 300, 120, 0.06, 0.12, 0.01); },
    snowstep:function () { puff("bandpass", 900, 380, 0.2, 0.26); puff("highpass", 2600, 3800, 0.09, 0.07, 0.03); puff("lowpass", 260, 110, 0.12, 0.16, 0.02); },
    // picking up and putting down
    pick:    function () { tone(520, 700, 0.05, 0.07, "triangle"); },
    confirm: function () { tone(520, 780, 0.09, 0.13); tone(780, 1040, 0.11, 0.11, "sine", 0.08); },      // a play button
    // "boom bang": a deep thump as a batch is fired out of the wall, then the sharper knock of it landing
    boom:    function () { tone(118, 36, 0.34, 0.5); puff("lowpass", 900, 80, 0.3, 0.46); tone(230, 72, 0.17, 0.36, "triangle", 0.17); puff("bandpass", 2600, 480, 0.13, 0.32, 0.17); },
    thud:    function () { tone(150, 60, 0.13, 0.3); puff("lowpass", 500, 150, 0.09, 0.2); },
    tick:    function () { tone(900, 700, 0.03, 0.06, "triangle"); },
    // balls
    bounce:  function () { tone(340, 210, 0.07, 0.2); },
    tap:     function () { tone(520, 420, 0.04, 0.08); },
    pop:     function () { tone(420, 880, 0.07, 0.14); },
    roll:    function () { puff("lowpass", 420, 260, 0.09, 0.06); },
    // good and bad news
    ping:    function () { tone(1320, 1320, 0.28, 0.12); tone(1980, 1980, 0.2, 0.06, "sine", 0.03); },
    buzz:    function () { tone(150, 110, 0.18, 0.1, "sawtooth"); },
    win:     function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, f, 0.3, 0.1, "triangle", i * 0.09); }); },
    // slime
    splash:  function () { tone(380, 130, 0.12, 0.2); puff("bandpass", 900, 2400, 0.1, 0.1, 0.02); },
    sparkle: function () { [2400, 3100, 2700].forEach(function (f, i) { tone(f, f, 0.12, 0.04, "sine", i * 0.04); }); },
    swish:   function () { puff("bandpass", 500, 1100, 0.16, 0.07); },
    squish:  function () { tone(210, 90, 0.14, 0.16); puff("lowpass", 700, 250, 0.12, 0.1); },
    // things landing in a recycling bin, each material with its own sound
    paper:   function () { puff("highpass", 2500, 4500, 0.16, 0.12); puff("bandpass", 1200, 700, 0.1, 0.08, 0.05); },
    metal:   function () { tone(930, 910, 0.35, 0.1, "triangle"); tone(1410, 1380, 0.28, 0.07, "triangle"); puff("bandpass", 3000, 2000, 0.04, 0.1); },
    plastic: function () { tone(300, 180, 0.08, 0.16, "triangle"); puff("bandpass", 1500, 800, 0.06, 0.1); },
    glass:   function () { tone(2500, 2450, 0.22, 0.08); tone(3300, 3250, 0.16, 0.05); puff("highpass", 5000, 7000, 0.04, 0.08); },
    carton:  function () { tone(210, 130, 0.1, 0.16); puff("bandpass", 900, 500, 0.1, 0.1); },
    food:    function () { tone(170, 80, 0.13, 0.18); puff("lowpass", 600, 200, 0.14, 0.14); },
    battery: function () { tone(700, 650, 0.06, 0.1, "triangle"); tone(420, 260, 0.09, 0.12, "sine", 0.05); },
    electric:function () { tone(240, 120, 0.12, 0.18); puff("bandpass", 2200, 1200, 0.07, 0.1, 0.03); },
    lamp:    function () { tone(1900, 1850, 0.14, 0.07); puff("highpass", 4000, 6000, 0.05, 0.06); },
    other:   function () { tone(160, 80, 0.12, 0.2); puff("lowpass", 800, 250, 0.12, 0.16); }
  };
  window.Sfx = {
    play: function (name) {
      if (!on || !SOUNDS[name] || !ready()) return;
      var now = performance.now();
      if (lastAt[name] && now - lastAt[name] < 45) return;      // the same sound twice at once would only be louder
      lastAt[name] = now; counts[name] = (counts[name] || 0) + 1;
      try { SOUNDS[name](); } catch (e) {}
    },
    set: function (v) { on = !!v; if (!on) quiet(); else air(); },
    // A quiet sound that keeps going for a place, or nothing. Ask as often as you like; it only
    // changes when the name does. The names:
    //   "snow"      out in falling snow        "snow-in"   snow and wind heard from indoors
    //   "wind"      a summer breeze outdoors   "wind-in"   that breeze heard through a window
    //   "birds"     the breeze, with birds     "birds-in"  both heard through a window
    ambient: function (name) { if (name === want) { if (name && !bed) air(); return; } want = name || null; quiet(); air(); },
    isOn: function () { return on; },
    wake: function () { if (on) { ready(); air(); } },
    ambientNow: function () { return bed ? want : null; },
    counts: function () { return counts; }
  };
  var counts = {};
  // The long, soft sound of wind: hiss through a low filter that slowly swells and fades, with a
  // higher, thinner layer for the snow itself or for leaves. Each layer is
  // [pitch of the filter, how narrow it is, how loud, how many gusts a second].
  var AIR = {
    "snow":     { level: 1,    wind: [[420, 0.5, 0.16, 0.09], [2600, 0.8, 0.05, 0.23]] },
    "snow-in":  { level: 0.5,  wind: [[260, 0.5, 0.11, 0.09], [700, 0.8, 0.02, 0.23]] },
    "wind":     { level: 0.9,  wind: [[360, 0.6, 0.13, 0.07], [880, 0.7, 0.05, 0.13], [3400, 0.9, 0.014, 0.31]] },
    "wind-in":  { level: 0.55, wind: [[250, 0.5, 0.1, 0.07], [620, 0.8, 0.022, 0.17]] },
    "birds":    { level: 0.9,  wind: [[360, 0.6, 0.1, 0.07], [880, 0.7, 0.04, 0.13], [3400, 0.9, 0.012, 0.31]], birds: 1 },
    "birds-in": { level: 0.55, wind: [[250, 0.5, 0.1, 0.07], [620, 0.8, 0.022, 0.17]], birds: 0.45, muffled: true }
  };
  // ---- Birds. A bird's note is a clear whistle that slides from one pitch to another (and
  // sometimes on to a third). A song is a short run of notes. Each kind of bird has its own song.
  function whistle(t, f0, f1, len, vol, dest, f2) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + len * (f2 ? 0.5 : 1)); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + Math.min(0.012, len * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + len + 0.03);
  }
  function some(lo, hi) { return lo + Math.floor(Math.random() * (hi - lo + 1)); }
  // Each song plays itself from time t and says how long it lasted. k raises or lowers the whole bird.
  var SONGS = [
    function (t, k, v, d) { var n = some(3, 6); for (var i = 0; i < n; i++) whistle(t + i * 0.125, 4600 * k, 3000 * k, 0.07, v, d, 3600 * k); return n * 0.125; },                    // a sparrow: quick cheeps
    function (t, k, v, d) { var n = some(2, 4); for (var i = 0; i < n; i++) { whistle(t + i * 0.36, 4300 * k, 4200 * k, 0.14, v, d); whistle(t + i * 0.36 + 0.17, 3300 * k, 3250 * k, 0.15, v, d); } return n * 0.36; },      // a tit: two notes, high then low, over and over
    function (t, k, v, d) { var n = some(5, 9), at = 0; for (var i = 0; i < n; i++) { var a = (2600 + Math.random() * 2600) * k, len = 0.06 + Math.random() * 0.1; whistle(t + at, a, a * (0.75 + Math.random() * 0.6), len, v * 0.9, d); at += len + 0.02 + Math.random() * 0.05; } return at; },      // a robin: a run of sliding notes
    function (t, k, v, d) { var n = some(9, 16); for (var i = 0; i < n; i++) whistle(t + i * 0.055, 5200 * k, 4700 * k, 0.04, v * 0.8, d); return n * 0.055; },                        // a trill: one note beating very fast
    function (t, k, v, d) { whistle(t, 2100 * k, 2700 * k, 0.28, v, d, 2300 * k); whistle(t + 0.33, 2900 * k, 2200 * k, 0.24, v, d); whistle(t + 0.62, 3400 * k, 3900 * k, 0.12, v * 0.7, d); return 0.78; }      // a blackbird: slow, round whistles
  ];
  // Birds talk: one sings, and often another answers from a different side, then they wait a while.
  function birdTalk() {
    if (!bed || !bed.flock || !ac || ac.state !== "running") return;
    var b = bed, t = ac.currentTime + 0.05, at = 0, turns = 1 + (Math.random() < 0.7 ? 1 : 0) + (Math.random() < 0.3 ? 1 : 0), last = -1;
    try {
      for (var i = 0; i < turns; i++) {
        var pick = some(0, b.flock.length - 1); if (pick === last) pick = (pick + 1) % b.flock.length; last = pick;
        var bird = b.flock[pick];
        at += SONGS[bird.song](t + at, bird.k * (0.97 + Math.random() * 0.06), bird.vol * (0.6 + Math.random() * 0.5), bird.dest) + 0.2 + Math.random() * 0.55;
        counts.bird = (counts.bird || 0) + 1;
      }
    } catch (e) {}
    b.timer = setTimeout(birdTalk, (at + 0.9 + Math.random() * 4.2) * 1000);
  }
  var want = null, bed = null;
  function quiet() {
    if (!bed) return;
    var b = bed; bed = null; clearTimeout(b.timer);
    try { b.gain.gain.cancelScheduledValues(ac.currentTime); b.gain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.15); } catch (e) {}
    setTimeout(function () { b.parts.forEach(function (p) { try { p.stop(); } catch (e) {} }); try { b.gain.disconnect(); } catch (e) {} }, 700);
  }
  function air() {
    if (bed || !want || !on || !ac || ac.state !== "running" || document.hidden) return;
    try {
      var kind = AIR[want]; if (!kind) return;
      var t = ac.currentTime, gain = ac.createGain(), parts = [];
      gain.gain.setValueAtTime(0.0001, t); gain.gain.setTargetAtTime(kind.level, t, 0.8); gain.connect(out);
      kind.wind.forEach(function (layer) {
        var src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), swell = ac.createOscillator(), depth = ac.createGain();
        src.buffer = hiss; src.loop = true; f.type = "bandpass"; f.frequency.value = layer[0]; f.Q.value = layer[1]; g.gain.value = layer[2];
        swell.frequency.value = layer[3]; depth.gain.value = layer[2] * 0.6; swell.connect(depth); depth.connect(g.gain);      // the gust: louder, softer, louder
        src.connect(f); f.connect(g); g.connect(gain); src.start(t, Math.random() * 0.5); swell.start(t);
        parts.push(src, swell);
      });
      bed = { gain: gain, parts: parts, flock: null, timer: 0 };
      if (kind.birds) {
        // Five birds, each with its own song, its own pitch and its own side. Indoors they are quieter and duller, through the window.
        var into = gain;
        if (kind.muffled) { into = ac.createBiquadFilter(); into.type = "lowpass"; into.frequency.value = 2400; into.connect(gain); }
        bed.flock = [[0, 1, -0.7], [1, 0.94, 0.6], [2, 1.05, 0.25], [3, 0.9, -0.35], [4, 1, 0.8]].map(function (b) {
          var dest = into;
          if (ac.createStereoPanner) { dest = ac.createStereoPanner(); dest.pan.value = b[2]; dest.connect(into); }
          return { song: b[0], k: b[1], vol: 0.085 * kind.birds / kind.level, dest: dest };
        });
        bed.timer = setTimeout(birdTalk, 900 + Math.random() * 1500);
      }
    } catch (e) { bed = null; }
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) quiet(); else air(); });
  // Browsers only allow sound once you have touched the page, so the first tap or key wakes it.
  ["pointerdown", "keydown"].forEach(function (ev) { document.addEventListener(ev, function () { window.Sfx.wake(); }, true); });
})();
