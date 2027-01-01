// The games are drawn in 3D only. When a 3D picture cannot be drawn (the browser took the graphics
// away for a moment, or something went wrong while drawing), a game does not fall back to a flat
// drawing. It throws the broken 3D view away, builds a new one and tries again: almost at once the
// first time, then after a little longer each time. While there is no picture, a quiet notice is
// shown in its place.
(function () {
  var state = {};
  function st(key) { return state[key] || (state[key] = { n: 0, until: 0 }); }
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  window.Only3D = {
    // Is it time to try this view again?
    canTry: function (key) { return !!window.THREE && now() >= st(key).until; },
    // This view failed. "reset" throws the broken view away so that the next try builds a new one.
    fail: function (key, reset) {
      if (reset) { try { reset(); } catch (e) {} }
      if (!window.THREE) return;                           // the 3D library is still loading: that is not a failure
      var s = st(key); s.n++; s.until = now() + Math.min(4000, 150 * Math.pow(2, s.n - 1));
    },
    good: function (key) { var s = st(key); if (s.n) { s.n = 0; s.until = 0; } },
    fails: function (key) { return st(key).n; },
    lost: function (gl) { try { var c = gl.getContext(); return !c || c.isContextLost(); } catch (e) { return true; } },
    // What is shown where the picture would be. Nothing but the plain background for the first
    // moments, so that a hiccup is hardly seen; words only if it goes on.
    notice: function (ctx, x, y, w, h, key, paper, ink) {
      var n = st(key).n, lines = [];
      ctx.save();
      ctx.globalAlpha = 1;
      if (paper !== false) { ctx.fillStyle = paper || "#e6ecea"; ctx.fillRect(x, y, w, h); }      // paper false: leave what is behind as it is
      if (!window.THREE) lines = ["Loading 3D graphics\u2026"];
      else if (n >= 8) lines = ["3D graphics could not start.", "Close other tabs or apps, then reload."];
      else if (n >= 3) lines = ["Starting 3D graphics\u2026"];
      ctx.fillStyle = ink || "#1b2a26"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "700 14px 'Atkinson Hyperlegible', Arial, sans-serif";
      lines.forEach(function (line, i) { ctx.fillText(line, x + w / 2, y + h * 0.82 + (i - (lines.length - 1) / 2) * 20, w - 20); });
      ctx.restore();
    }
  };
})();
