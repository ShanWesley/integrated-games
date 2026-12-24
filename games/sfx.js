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
    // picking up and putting down
    pick:    function () { tone(520, 700, 0.05, 0.07, "triangle"); },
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
    set: function (v) { on = !!v; },
    isOn: function () { return on; },
    wake: function () { if (on) ready(); },
    counts: function () { return counts; }
  };
  var counts = {};
  // Browsers only allow sound once you have touched the page, so the first tap or key wakes it.
  ["pointerdown", "keydown"].forEach(function (ev) { document.addEventListener(ev, function () { window.Sfx.wake(); }, true); });
})();
