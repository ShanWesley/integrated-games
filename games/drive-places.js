// The places, times of day and weather for Drive around.
// Drive around asks this file what the world should look like ("look"), has it paint the sky
// and the far scenery ("sky"), and lets it lay fog or rain over the finished picture ("weather").
//
//   Places:   hills  - green hills and trees
//             desert - sand, red rock mesas and cactus
//             city   - a coastal city in the style of Vancouver: glass towers, with the
//                      snow-capped North Shore mountains behind them
//   Times:    day, dusk (sunrise or sunset), night
//   Weather:  clear (kept as "sunny" in what is saved), fog, rain
(function () {
  var PLACES = [{ id: "hills", name: "Green hills", cost: 0 }, { id: "desert", name: "Desert", cost: 100 }, { id: "city", name: "City", cost: 200 }];
  var TIMES = [{ id: "day", name: "Day", cost: 0 }, { id: "dusk", name: "Sunrise", cost: 100 }, { id: "night", name: "Night", cost: 200 }];
  var WEATHER = [{ id: "sunny", name: "Clear", cost: 0 }, { id: "fog", name: "Fog", cost: 150 }, { id: "rain", name: "Rain", cost: 125 }];

  function parts(hex) { return [parseInt(hex.substr(1, 2), 16), parseInt(hex.substr(3, 2), 16), parseInt(hex.substr(5, 2), 16)]; }
  function mix(a, b, t) {                                  // a colour part of the way from a to b
    var p = parts(a), q = parts(b), out = "#";
    for (var i = 0; i < 3; i++) { var v = Math.round(p[i] + (q[i] - p[i]) * t).toString(16); out += v.length < 2 ? "0" + v : v; }
    return out;
  }
  function hash(a) { var v = Math.sin(a * 127.1 + 11.3) * 43758.5453; return v - Math.floor(v); }

  // The people you see beside the road. One number (a "seed") always gives the same person:
  // between 165 and 190 cm tall, in dark trousers or khaki trousers, with a shirt of any colour.
  var TROUSERS = ["#2b3340", "#1f2329", "#3b4a63", "#4a4f57", "#4b3b2f", "#34507a", "#2f3a2f"], KHAKI = ["#c3b091", "#b9a57c", "#a8996e", "#cdbb97"];
  var SKINS = ["#f1d3b6", "#e8c9a6", "#d6a77f", "#b98660", "#8d5f3f", "#6b452b"], HAIRS = ["#1c1714", "#3a2a1d", "#6b4a2c", "#b08a4f", "#8c8c8c", "#262a33"];
  function hsl(h, sat, lig) {                              // a colour from its place on the colour wheel (0 to 360), how strong and how light
    function part(n) { var k = (n + h / 30) % 12, v = lig - sat * Math.min(lig, 1 - lig) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); v = Math.round(v * 255).toString(16); return v.length < 2 ? "0" + v : v; }
    return "#" + part(0) + part(8) + part(4);
  }
  function pick(list, r) { return list[Math.floor(r * list.length) % list.length]; }
  function person(seed) {
    var khaki = hash(seed * 2.11 + 7) < 0.42, plain = hash(seed * 5.3 + 2);
    return {
      cm: Math.round(165 + 25 * hash(seed * 1.37 + 3)), khaki: khaki,
      pants: khaki ? pick(KHAKI, hash(seed * 4.1 + 9)) : pick(TROUSERS, hash(seed * 4.1 + 9)),
      shirt: plain < 0.1 ? "#f2f2ee" : (plain < 0.16 ? "#23272e" : hsl(hash(seed * 3.7 + 1) * 360, 0.5 + 0.35 * hash(seed * 7.9 + 4), 0.42 + 0.2 * hash(seed * 9.1 + 5))),
      skin: pick(SKINS, hash(seed * 6.7 + 6)), hair: pick(HAIRS, hash(seed * 8.3 + 8)),
      brolly: hsl(hash(seed * 11.9 + 2) * 360, 0.6, 0.45)
    };
  }

  var BASE = {
    hills: { skyTop: "#8ec5ea", skyBot: "#e4f2f0", far: "#8fbf8a", far2: "#a9cfa6", grassA: "#79b56f", grassB: "#6fab66", side: "tree", walk: "#b9b6ad" },
    desert: { skyTop: "#7fbbe6", skyBot: "#f4e4c6", far: "#c0744a", far2: "#d79a6a", grassA: "#dcb87a", grassB: "#d3ad6e", side: "cactus", walk: "#c9b99a" },
    city: { skyTop: "#8fc0e4", skyBot: "#e3edf2", far: "#6f8296", far2: "#8fa3b5", grassA: "#aeb3b1", grassB: "#a5aaa8", side: "city", walk: "#c4c2bb" }
  };

  // Everything the game needs to know about how the world looks right now.
  function look(place, time, weather) {
    var b = BASE[place] || BASE.hills, L = { place: place, time: time, weather: weather, dark: time === "night", side: b.side };
    var k;
    for (k in b) if (!(k in L)) L[k] = b[k];
    L.roadA = "#5a5f69"; L.roadB = "#555a64"; L.paint = "#f2f2ee";
    // The sun stands ahead of you and a little to the left, so its light glances off the road
    // towards you. "sheen" is how strongly the tarmac shines back at the sun, "mirror" how much of
    // the sky it reflects far ahead, where you see it at a shallow angle.
    L.fog = "#dcebe4"; L.fogNear = 140; L.fogFar = 330; L.amb = 0.8; L.sun = 0.7; L.sunCol = "#fff4e0"; L.sunAt = [-15, 55, -128];
    L.sheen = 1; L.mirror = 0.34;
    // What shade does to the ground: grass in shade is a deeper green, not just a greyer one.
    L.shadeGround = [0.4, 0.6, 0.42]; L.shadeRoad = [0.56, 0.58, 0.65];
    // The ground beside the road has a surface of its own: 1 grass (light to deep green, with
    // darker and dry, yellowish spots), 2 desert sand (wind ripples and stony patches), 3 city paving.
    L.tuft = place === "hills" ? 1 : (place === "desert" ? 2 : 3);
    if (place === "desert") { L.fog = "#f1e4cc"; L.sun = 0.85; L.shadeGround = [0.62, 0.52, 0.45]; }
    if (place === "city") { L.fog = "#dde6ec"; L.shadeGround = [0.58, 0.6, 0.66]; }
    if (time === "dusk") {                                 // low orange sun
      L.skyTop = "#3e4c80"; L.skyBot = "#f6a765";
      ["far", "far2", "grassA", "grassB", "walk", "roadA", "roadB"].forEach(function (n) { L[n] = mix(mix(L[n], "#e08a4a", 0.22), "#1a1420", 0.28); });
      L.paint = "#f0dcc4"; L.fog = "#e9b48a"; L.amb = 0.55; L.sun = 0.75; L.sunCol = "#ffb070"; L.sunAt = [-22, 25, -140];
      L.sheen = 1.5; L.mirror = 0.42;
    }
    if (time === "night") {
      L.skyTop = "#050b14"; L.skyBot = "#16263a";
      ["far", "far2", "grassA", "grassB", "walk"].forEach(function (n) { L[n] = mix(L[n], "#04090f", 0.8); });
      L.roadA = "#2b2f37"; L.roadB = "#272b33"; L.paint = "#d9dde3";
      L.fog = "#04070c"; L.fogNear = 16; L.fogFar = 175; L.amb = 0.3; L.sun = 0.1;
      L.sheen = 0.12; L.mirror = 0.2;
    }
    if (weather === "fog") {
      var grey = L.dark ? "#1b2027" : (time === "dusk" ? "#c9a892" : "#cdd3d6");
      L.skyTop = mix(L.skyTop, grey, 0.75); L.skyBot = mix(L.skyBot, grey, 0.9);
      L.far = mix(L.far, grey, 0.75); L.far2 = mix(L.far2, grey, 0.85);
      L.fog = grey; L.fogNear = L.dark ? 8 : 10; L.fogFar = L.dark ? 80 : 105; L.sun *= 0.4; L.amb *= 0.95; L.sheen *= 0.2;
    }
    if (weather === "rain") {
      var cloud = L.dark ? "#0b1017" : (time === "dusk" ? "#6d5a5e" : "#7d8791");
      L.skyTop = mix(L.skyTop, cloud, 0.8); L.skyBot = mix(L.skyBot, mix(cloud, "#ffffff", 0.25), 0.7);
      L.far = mix(L.far, cloud, 0.45); L.far2 = mix(L.far2, cloud, 0.55);
      ["grassA", "grassB", "walk"].forEach(function (n) { L[n] = mix(L[n], "#20262c", 0.18); });
      L.roadA = mix(L.roadA, "#14181d", 0.4); L.roadB = mix(L.roadB, "#14181d", 0.4);      // a wet road is darker
      if (!L.dark) { L.fog = mix(cloud, "#ffffff", 0.3); L.fogNear = 50; L.fogFar = 230; }
      L.sun *= 0.35; L.amb *= 0.9;
      L.sheen *= 0.6; L.mirror = Math.min(0.85, L.mirror * 2.2);      // a wet road shines, and mirrors the sky
    }
    return L;
  }

  // The sky and everything on the horizon. "slide" moves the scenery sideways as the road bends.
  function sky(ctx, L, VW, HORIZON, slide, pan) {
    var grad = ctx.createLinearGradient(0, 0, 0, HORIZON), x, i;
    grad.addColorStop(0, L.skyTop); grad.addColorStop(1, L.skyBot);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, VW, HORIZON + 1);
    function wrap(at, span) { return (((at - pan) % span) + span) % span - (span - VW) / 2; }
    var clear = L.weather === "sunny";
    if (L.dark && L.weather !== "fog") {                   // stars and a moon
      ctx.fillStyle = "#dfe8f5";
      if (clear) for (i = 0; i < 34; i++) { ctx.globalAlpha = 0.35 + 0.5 * hash(i + 80); ctx.fillRect(wrap(hash(i + 3) * 900, 900), hash(i + 40) * (HORIZON - 26), 1.3, 1.3); }
      var moonX = wrap(640, 900);
      ctx.globalAlpha = clear ? 0.14 : 0.06; ctx.beginPath(); ctx.arc(moonX, 34, 22, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = clear ? 0.9 : 0.35; ctx.beginPath(); ctx.arc(moonX, 34, 9, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (L.time === "dusk" && L.weather !== "fog") {        // the sun sitting on the horizon
      var sunX = wrap(300, 900), glow = ctx.createRadialGradient(sunX, HORIZON - 12, 4, sunX, HORIZON - 12, 120);
      glow.addColorStop(0, "rgba(255,226,170,0.95)"); glow.addColorStop(0.12, "rgba(255,190,110,0.6)"); glow.addColorStop(1, "rgba(255,160,90,0)");
      ctx.globalAlpha = clear ? 1 : 0.4; ctx.fillStyle = glow; ctx.fillRect(0, 0, VW, HORIZON + 1); ctx.globalAlpha = 1;
    }
    if (!L.dark && L.time === "day" && clear) {            // a few clouds
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      for (i = 0; i < 5; i++) {
        var cx = wrap(hash(i + 11) * 1400 + slide * 0.2, 1400), cy = 14 + hash(i + 21) * (HORIZON * 0.45), cw = 26 + hash(i + 31) * 30;
        ctx.beginPath(); ctx.ellipse(cx, cy, cw, 6, 0, 0, Math.PI * 2); ctx.ellipse(cx + cw * 0.4, cy - 4, cw * 0.55, 6, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    function ridge(colour, base, tall, f1, f2, phase) {    // a line of hills right across the horizon
      ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(0, HORIZON + 1);
      for (x = 0; x <= VW + 8; x += 8) ctx.lineTo(x, HORIZON - base - tall * (0.5 + 0.5 * Math.sin((x + slide) * f1 + phase)) - tall * 0.45 * Math.sin((x + slide) * f2 + phase * 2));
      ctx.lineTo(VW, HORIZON + 1); ctx.closePath(); ctx.fill();
    }
    if (L.place === "desert") {
      ridge(L.far2, 4, 7, 0.012, 0.031, 1);
      // Mesas: flat-topped red rock with sloping sides.
      for (i = 0; i < 7; i++) {
        var mx = wrap(hash(i + 5) * 1300 + i * 190 + slide, 1500), mw = 40 + hash(i + 15) * 70, mh = 14 + hash(i + 25) * 22;
        ctx.fillStyle = i % 2 ? L.far : mix(L.far, L.far2, 0.5);
        ctx.beginPath(); ctx.moveTo(mx - mw * 0.62, HORIZON + 1); ctx.lineTo(mx - mw * 0.45, HORIZON - mh); ctx.lineTo(mx + mw * 0.42, HORIZON - mh); ctx.lineTo(mx + mw * 0.6, HORIZON + 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,0.12)"; ctx.fillRect(mx - mw * 0.45, HORIZON - mh * 0.62, mw * 0.87, 1.5);
      }
    } else if (L.place === "city") {
      // The North Shore mountains: tall, blue, with snow on the peaks.
      var snow = L.dark ? "#3a4656" : (L.time === "dusk" ? "#f3cdb2" : "#f4f7fa");
      for (i = 0; i < 9; i++) {
        var px = wrap(i * 150 + hash(i + 7) * 60 + slide * 0.6, 1350), pw = 90 + hash(i + 17) * 60, ph = 34 + hash(i + 27) * 30;
        ctx.fillStyle = i % 2 ? L.far : L.far2;
        ctx.beginPath(); ctx.moveTo(px - pw, HORIZON + 1); ctx.lineTo(px - pw * 0.12, HORIZON - ph); ctx.lineTo(px + pw * 0.1, HORIZON - ph * 0.93); ctx.lineTo(px + pw, HORIZON + 1); ctx.closePath(); ctx.fill();
        if (L.weather !== "fog") {
          ctx.fillStyle = snow;
          ctx.beginPath(); ctx.moveTo(px - pw * 0.12, HORIZON - ph); ctx.lineTo(px + pw * 0.1, HORIZON - ph * 0.93); ctx.lineTo(px + pw * 0.3, HORIZON - ph * 0.7);
          ctx.lineTo(px + pw * 0.12, HORIZON - ph * 0.76); ctx.lineTo(px - pw * 0.02, HORIZON - ph * 0.66); ctx.lineTo(px - pw * 0.16, HORIZON - ph * 0.78); ctx.lineTo(px - pw * 0.34, HORIZON - ph * 0.7); ctx.closePath(); ctx.fill();
        }
      }
      // The downtown skyline: glass towers of different heights, lit windows after dark.
      for (i = 0; i < 46; i++) {
        var tx = wrap(i * 30 + hash(i + 2) * 12 + slide, 1380), tw = 11 + hash(i + 12) * 12, th = 12 + hash(i + 22) * 30 + (i % 7 === 0 ? 14 : 0);
        var glass = mix(i % 3 ? "#7fa7bd" : "#9fc3cf", L.skyBot, 0.35);
        if (L.dark) glass = mix("#101a26", "#1d2a3a", hash(i)); else if (L.time === "dusk") glass = mix(glass, "#3a2e3e", 0.5);
        if (L.weather === "fog") glass = mix(glass, L.skyBot, 0.6);
        ctx.fillStyle = glass; ctx.fillRect(tx, HORIZON - th, tw, th + 1);
        ctx.fillStyle = L.dark || L.time === "dusk" ? "rgba(255,226,150,0.75)" : "rgba(255,255,255,0.28)";
        for (var wy = HORIZON - th + 3; wy < HORIZON - 2; wy += 4) for (var wx = tx + 2; wx < tx + tw - 2; wx += 3.5) if (hash(i * 31 + wx * 7 + wy * 3) < (L.dark ? 0.45 : 0.6)) ctx.fillRect(wx, wy, 1.6, 1.8);
      }
      ctx.fillStyle = L.dark ? "#0a1622" : mix("#5f93ad", L.skyBot, 0.3); ctx.fillRect(0, HORIZON - 1.5, VW, 2.5);       // a strip of sea in front
    } else {
      ridge(L.far2, 16, 12, 0.009, 0.027, 2);
      ridge(L.far, 8, 9, 0.021, 0.05, 0);
    }
  }

  // Fog or rain, laid over the finished picture of the road. L.thick says how thick the fog is
  // just here (0 thin, 1 a fog bank) and L.heavy how heavy the rain is (0 steady, 1 a downpour).
  function weather(ctx, L, VW, VIEW_H, HORIZON, t, speed) {
    if (L.weather === "fog") {
      // A pale veil, thickest along the horizon. "mist" says how much of it there is today: next
      // to nothing when you can see for kilometres, a lot when you can see 200 m.
      var thick = L.thick === undefined ? 0.4 : L.thick, veil = L.mist === undefined ? 1 : L.mist, k = (0.55 + 0.9 * thick) * veil;
      var mist = ctx.createLinearGradient(0, HORIZON - 30, 0, VIEW_H), c = parts(L.fog), rgb = c[0] + "," + c[1] + "," + c[2];
      mist.addColorStop(0, "rgba(" + rgb + "," + Math.min(0.9, 0.5 * k).toFixed(3) + ")"); mist.addColorStop(0.25, "rgba(" + rgb + "," + Math.min(0.92, 0.62 * k).toFixed(3) + ")");
      mist.addColorStop(0.7, "rgba(" + rgb + "," + Math.min(0.6, 0.15 * k + 0.2 * thick * thick).toFixed(3) + ")"); mist.addColorStop(1, "rgba(" + rgb + "," + Math.min(0.4, 0.04 * veil + 0.17 * thick * thick).toFixed(3) + ")");
      ctx.fillStyle = mist; ctx.fillRect(0, 0, VW, VIEW_H);
    } else if (L.weather === "rain") {
      var heavy = L.heavy || 0;
      ctx.fillStyle = L.dark ? "rgba(8,12,18," + (0.12 + 0.2 * heavy).toFixed(3) + ")" : "rgba(70,84,98," + (0.13 + 0.22 * heavy).toFixed(3) + ")"; ctx.fillRect(0, 0, VW, VIEW_H);
      // The rain falls straight down, and you look through it: fine, faint streaks. Most of it is
      // far off (tiny, pale, slow across the picture); a little is nearer (longer and quicker).
      // A downpour brings more of it, and longer streaks.
      var pale = L.dark ? "190,205,225" : "236,243,250";
      [[0.62, 2.2, 3.2, 150, 0.5, 0.15], [0.3, 4, 4, 250, 0.7, 0.2], [0.1, 7, 6, 400, 0.9, 0.24]].forEach(function (layer, n) {
        ctx.strokeStyle = "rgba(" + pale + "," + (layer[5] * (L.dark ? 0.75 : 1) * (1 + 0.5 * heavy)).toFixed(3) + ")"; ctx.lineWidth = layer[4]; ctx.beginPath();
        var count = Math.round(VW * (0.9 + 0.9 * heavy) * layer[0]);
        for (var i = 0; i < count; i++) {
          var id = i + n * 1000, fall = layer[3] * (0.8 + 0.4 * hash(id)), len = (layer[1] + hash(id + 50) * layer[2]) * (1 + 0.5 * heavy);
          var x = hash(id + 9) * VW, y = ((hash(id + 70) * VIEW_H + t * fall) % (VIEW_H + 30)) - 15;
          ctx.moveTo(x, y); ctx.lineTo(x, y + len);
        }
        ctx.stroke();
      });
    }
  }

  window.DrivePlaces = { places: PLACES, times: TIMES, weathers: WEATHER, look: look, sky: sky, weather: weather, mix: mix, person: person };
})();
