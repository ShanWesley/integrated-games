// Game 6: Drive around.
// A calm drive seen from behind the car, on a two-way road: one to four lanes your way and one to four
// lanes of oncoming traffic beyond a double centre line, with bends, junctions and traffic lights. The car is an automatic with a P R N D gear selector.
//
// Self-driving features (all can be switched in Settings):
//   Adaptive cruise (ACC): holds the speed you set and keeps a gap behind the car in front.
//   Lane centring: steers to stay in the middle of the lane. As in a real car, it only
//     works together with ACC: you can have ACC alone, or ACC with lane centring.
//   Traffic light control: with cruise on, the car stops for red lights and sets off on green.
//   Change lanes to pass slower traffic: with cruise and lane centring on, the car moves over to pass slower cars.
//   Automatic navigation: with cruise and lane centring on, the car follows the route itself,
//     getting into the right lane before each major junction and taking the turn.
// Safety features:
//   Emergency braking: brakes hard by itself when you are about to hit the car in front.
//   Lane departure: from 50 km/h (30 mph), warns you or forces you back if you drift towards a line
//     without signalling. It is not needed, and is greyed out, while lane centring is on.
//   Turn signals tell the car you mean to change lane, so lane departure stays quiet.
// (While Self-driving or lane centring is steering, auto high beam is locked on and the headlights cannot be off.)
// Headlights: a switch with three positions, off, auto and front. Auto turns them on when it is
//   darker than 300 lux outside, or when you can see less than 250 m. The headlamps are multi-beam LED: auto high beam keeps the
//   high beams on whenever the road is dark enough, and dims single pixels of them to leave other cars in shadow. Holding the
//   button (or B) for two seconds, with the switch on front, changes to manual high beam and back; it is remembered for
//   the front position. Shift+B flashes the high beams while it is held. Driving without headlights
//   at night, or in rain or fog where you can see 250 m or less, is a minor.
// Other settings: how much traffic there is.
// Follow the route shown on screen: at major junctions you may have to turn left or right.
// Solid lane lines mean no lane changes. Hazard lights are there for emergencies.
// Reach the distance for the level to finish it. One crash or one traffic violation (a red light,
// a solid or centre line, or speeding) is game over. A wrong turn only makes the trip longer.
(function () {
  var SETTINGS_KEY = "relaxing-drive-settings-v1";
  // Everything here is remembered in this browser, so the car is set up the way you left it.
  var DEFAULTS = { density: 1, gravity: 1, follow: 3, tlc: true, autoLane: true, aeb: true, depart: "assist", centring: true, setKmh: 80, startOffset: 0, drive: "comfort", profile: "standard", fcw: "standard", elk: true, startAt: "limit", tc: true, autoNav: true, mode: "assist", sound: true, greenChime: true, avh: false, unit: "kmh", region: "world", three: true, lights: "auto", ahb: true, hbMode: "auto", hbOn: false, adaptive: true, regen: "standard" };
  var DEPART = [{ key: "assist", label: "Assist" }, { key: "warn", label: "Warn" }, { key: "off", label: "Off" }];
  // Self-driving profiles: how far over the limit each one cruises on a clear road (km/h, picked per
  // road), how much slower the car in front must be before it passes (m/s), how much room it wants
  // in the next lane (1 is the usual amount), how long it waits between lane changes (s), the change
  // to its following gap (s), and whether it drifts back to the right-hand lane when that is free.
  var PROFILES = [
    { key: "sloth", label: "Sloth", w: 36, open: 100, over: [0, 0], pass: 1e9, room: 1.2, wait: 6, gap: 0.9, right: true, short: "at the limit", about: "never over the limit, never overtakes" },
    { key: "chill", label: "Chill", w: 34, open: 110, over: [0, 2], pass: 4.5, room: 1.15, wait: 6, gap: 0.6, right: true, short: "0 to 2 km/h over", about: "0 to 2 over, keeps to the right lane" },
    { key: "standard", label: "Standard", w: 56, open: 120, over: [3, 4], pass: 3, room: 1, wait: 5, gap: 0, right: false, short: "3 to 4 km/h over", about: "3 to 4 over, overtakes when there is a gap" },
    { key: "hurry", label: "Hurry", w: 38, open: 130, over: [5, 6], pass: 1.6, room: 0.8, wait: 3.2, gap: -0.2, right: false, short: "5 to 6 km/h over", about: "5 to 6 over, overtakes more often" },
    { key: "madmax", label: "Mad Max", w: 54, open: 140, over: [7, 9], pass: 0.7, room: 0.58, wait: 1.8, gap: -0.35, right: false, short: "7 to 9 km/h over", about: "7 to 9 over, takes any gap" }];
  var FCW = [{ key: "early", label: "Early", secs: 3.4, w: 38 }, { key: "standard", label: "Standard", secs: 2.6, w: 56 }, { key: "late", label: "Late", secs: 1.9, w: 34 }, { key: "off", label: "Off", secs: 0, w: 28 }];
  var DENSITY = [{ label: "Light", times: 0.5 }, { label: "Normal", times: 1 }, { label: "Heavy", times: 1.7 }];
  var GRAVITY = [{ label: "Moon", g: 0.17 }, { label: "Earth", g: 1 }, { label: "Heavy", g: 2.2 }];

  function loadSettings() {
    var out = {}, saved = null, k;
    try { saved = JSON.parse((window.Store ? window.Store.get(SETTINGS_KEY) : localStorage.getItem(SETTINGS_KEY)) || "null"); } catch (e) {}
    for (k in DEFAULTS) out[k] = DEFAULTS[k];
    if (saved && typeof saved === "object") {
      if (saved.density >= 0 && saved.density <= 2) out.density = Math.floor(saved.density);
      if (saved.gravity >= 0 && saved.gravity <= 2) out.gravity = Math.floor(saved.gravity);
      if (saved.follow >= 1 && saved.follow <= 7) out.follow = Math.min(4, Math.max(2, Math.floor(saved.follow)));   // the gap goes from 2 to 4
      if (typeof saved.tlc === "boolean") out.tlc = saved.tlc;
      if (typeof saved.autoLane === "boolean") out.autoLane = saved.autoLane;
      if (typeof saved.aeb === "boolean") out.aeb = saved.aeb;
      if (typeof saved.tc === "boolean") out.tc = saved.tc;
      if (typeof saved.centring === "boolean") out.centring = saved.centring;
      if (typeof saved.autoNav === "boolean") out.autoNav = saved.autoNav;
      if (typeof saved.sound === "boolean") out.sound = saved.sound;
      if (typeof saved.greenChime === "boolean") out.greenChime = saved.greenChime;
      if (typeof saved.avh === "boolean") out.avh = saved.avh;
      if (saved.unit === "kmh" || saved.unit === "mph") out.unit = saved.unit;
      if (saved.regen === "standard" || saved.regen === "low") out.regen = saved.regen;
      if (saved.region === "world" || saved.region === "na") out.region = saved.region;
      if (saved.lights === "off" || saved.lights === "auto" || saved.lights === "on") out.lights = saved.lights;      // the headlight switch
      if (typeof saved.ahb === "boolean") out.ahb = saved.ahb;
      if (saved.hbMode === "auto" || saved.hbMode === "manual") out.hbMode = saved.hbMode;      // manual high beam, as you left it on the front position
      if (typeof saved.hbOn === "boolean") out.hbOn = saved.hbOn;
      if (typeof saved.adaptive === "boolean") out.adaptive = saved.adaptive;                  // adaptive headlights: the beams turn with the steering
      if (saved.style === "chill") out.profile = "chill";      // saved before the five profiles: Chill stays Chill
      ["sloth", "chill", "standard", "hurry", "madmax"].forEach(function (key) { if (saved.profile === key) out.profile = key; });
      ["early", "standard", "late", "off"].forEach(function (key) { if (saved.fcw === key) out.fcw = key; });
      if (typeof saved.elk === "boolean") out.elk = saved.elk;
      if (saved.startOffset === -5 || saved.startOffset === 0 || saved.startOffset === 5) out.startOffset = saved.startOffset;
      if (saved.drive === "comfort" || saved.drive === "sport") out.drive = saved.drive;
      if (saved.startAt === "limit" || saved.startAt === "current") out.startAt = saved.startAt;
      if (saved.mode === "assist" || saved.mode === "self") out.mode = saved.mode;
      else { out.autoNav = true; out.autoLane = true; }       // saved before driving modes existed: start the self-driving options switched on
      if (saved.setKmh >= 15 && saved.setKmh <= 180) out.setKmh = saved.setKmh;
      if (saved.depart === "assist" || saved.depart === "warn" || saved.depart === "off") out.depart = saved.depart;
    }
    return out;
  }

  // Coins, and the places, times of day and weather you own and last chose.
  var BANK_KEY = "relaxing-drive-bank-v1";
  var DRIVE_NEXT = null;                                  // set by the game's own menus: start driving at once ({ free })
  function takeNext(level) {                              // a go-ahead left for one level only counts for that level
    if (DRIVE_NEXT && DRIVE_NEXT.only !== undefined && DRIVE_NEXT.only !== level) DRIVE_NEXT = null;
  }
  function loadBank() {
    // car: the car you drive ("model/version"); cars: the ones you have bought; paint: the colour chosen for each.
    var bank = { coins: 0, owned: { hills: 1, day: 1, sunny: 1 }, place: "hills", time: "day", weather: "sunny", car: "y/standard", cars: { "y/standard": 1 }, paint: {} }, saved = null;
    try { saved = JSON.parse((window.Store ? window.Store.get(BANK_KEY) : localStorage.getItem(BANK_KEY)) || "null"); } catch (e) {}
    if (saved && typeof saved === "object") {
      if (saved.coins >= 0) bank.coins = Math.floor(saved.coins);
      if (saved.owned && typeof saved.owned === "object") for (var k in saved.owned) if (saved.owned[k]) bank.owned[k] = 1;
      ["place", "time", "weather"].forEach(function (key) { if (typeof saved[key] === "string" && bank.owned[saved[key]]) bank[key] = saved[key]; });
      var ck;
      if (saved.cars && typeof saved.cars === "object") for (ck in saved.cars) if (saved.cars[ck]) bank.cars[ck] = 1;
      if (saved.paint && typeof saved.paint === "object") for (ck in saved.paint) if (typeof saved.paint[ck] === "string") bank.paint[ck] = saved.paint[ck];
      if (typeof saved.car === "string") bank.car = saved.car;
    }
    return bank;
  }

  (window.WALL_GAMES = window.WALL_GAMES || []).push({
    id: "drive-around",
    ownLevels: true,                                      // levels are chosen on the game's own Career page
    name: "Drive around",
    tagline: "An automatic car with self-driving features, on a road with junctions and traffic lights.",
    how: "Tap play and choose your car: a Tezla Type Y, Type 3 or Roadstar, or a Toyoka RAW4 or Carolla, each in several versions and colours. The car stands still: drag across it (or press A and D) to turn it and see it from every side. You start with the Type Y Standard; the others are bought with coins, and every colour is free. The cars differ in looks only, except that the electric ones (the Tezlas) slow down by themselves when you lift off the pedal, right to a stop, while the Toyokas roll on and creep. Then choose Career (levels with a route; each finished level pays 50 coins, or 75 for levels 7 to 12 of each page of twelve, plus 10 in fog or rain) or Free ride (no route and no end: go straight or turn as you like, until you crash or break a traffic law). In Career you pick a level, then in both you pick the conditions: the place (green hills, desert for 100 coins, or a coastal city for 200), the time of day (day, sunrise or sunset for 100, night for 200) and the weather (clear, fog for 150, rain for 125). ACC on its own costs nothing; ACC with lane centring makes a level pay 15% less, and Self-driving 20% less. Minors cost no coins. A side road marked one-way stays one-way after you turn into it: every lane goes your way and nothing comes towards you. Roads differ: from one to four lanes each way, so 2 to 8 lanes in all, and the number can change at a major junction. The car starts in D. Go and Brake are pedals you hold. Driving by hand, a Toyoka creeps slowly in D and R unless you hold Brake; tap AVH (or press A) and it holds itself after you brake to a stop, until you press Go. A Tezla has no AVH button, because it always holds itself once it has stopped: the speed then shows an H inside a grey brake sign, until you press Go; in P it shows no speed at all. The bar in the top right corner shows how hard the car is working, and grows with how quickly you gain or lose speed: upwards in black on a Tezla as it uses energy, or in yellow on a Toyoka as it uses more fuel; downwards in green as a Tezla wins energy back while slowing, or a Toyoka uses less fuel. In Settings, Regenerative braking (Tezlas only) can be set to Low, which slows the car about half as hard when you let go and fills the green part about half as far. On a Tezla the green part grows with your speed when you let go: about a third of the way down at 30 km/h, half at 50 km/h, and all the way only from 95 km/h up. Steer with the Steer buttons, the arrow keys, or by dragging on the road. Tap ACC to hold a speed and Lane centring to hold your lane, then tap a turn signal to change lane. Switching lane centring on turns off a turn signal that was left on. Self-driving works the signals by itself instead: when it takes over it keeps a signal only if the lane you are in and the route call for it, and it signals its own turns and lane changes. If a car is in the way, the signal stays on, the lane line on that side and the car in the way turn red, and the car waits up to 10 seconds for a gap, slowing down or speeding up (never over the limit) to find one. It gives up when the 10 seconds are over or the line becomes solid, and you can cancel by tapping the signal again. Navigation's own lane changes wait the same way. When you steer yourself, signalling with a car in the way shows the same red line and red car. The red line keeps the shape of the marking it is on: dashes stay dashes and a solid line stays solid, as with the green lane departure line and the red emergency one. While the car is moving, signalling towards a line you may not cross (a solid lane line, or the centre line or edge of the road while you wait to turn) keeps that line red. Follow the route line at the top: at a major junction the arrows painted on the road show what each lane may do. A lane with one arrow must go that way. A lane with two arrows goes straight on unless your turn signal is on. One crash or one traffic violation ends the drive: driving off the road, a red light, a solid or centre line, or going 10 km/h or more over the speed limit. Whenever the car has to correct you, that is one minor. Minors are counted in six areas: no turn signal (turning or changing lane without the signal on that side), lane change too close (a car less than a Gap 2 distance ahead or behind in the lane you move into), lane departure (each time it has to warn you or force you back; the line you drifted over turns green, dashed or solid as it is painted), emergency braking (each time the car brakes by itself to avoid a crash), emergency lane departure (each time the car steers you back to avoid a collision) and no headlights (setting off at night, or in rain or fog where you can see 250 m or less, with the headlights off, and again every 200 m until they are on; rain or fog that is clear for further than that does not need them). Emergency lane departure steps in only when leaving your lane would cause a collision at once (a car right beside you, a car coming the other way, or the edge of the road), at any speed. It steers you back, sounds an alarm, says \"Corrective steering provided to avoid a collision\" at the top, and the line on that side turns red. It can be switched off in Settings. Headlights: the switch at the bottom of the road picture has three positions, off, auto and front (the F key steps through them). Auto switches them on when it is darker than 300 lux outside or you can see less than 250 m: at night, at sunrise in rain or fog, and by day in a cloudburst, in thick fog or in a bank of dense fog. On an ordinary rainy or hazy day it is too bright and too clear for auto, so turn the switch to front yourself. Auto high beam is the round button to the right of the back button (or the B key): grey when it is off or the headlights are off, green when it is ready, blue while the high beams are on. Adaptive headlights (on to begin with; a switch in Settings, with an i that explains it) turn the beams the way you steer, by up to 15 degrees. With Location on N. America and the speed in mph the headlight switch reads OFF, AUTO, FRONT, and its green sign goes grey while the high beams are on; elsewhere, and in N. America with the speed in km/h, the switch shows 0, AUTO and the low beam sign, which stays green beside the blue high beam sign. The headlamps are multi-beam LED: at night from 30 km/h the high beams come on and stay on whatever the traffic, and the lamp dims single pixels of the beam so that every car ahead or coming towards you sits in its own shadow. With the headlight switch on front, hold the button (or B) for two seconds for manual high beam: the A leaves the sign, and a tap then turns the high beams on (blue) or off (grey) yourself; the pixels that would shine on other cars are dimmed there too. Hold again for auto high beam. Manual high beam is remembered for the front position: with the switch on auto it is always auto high beam (holding does nothing there), off is off, and back on front it is as you left it. The Flash button above it (or Shift+B) flashes the high beams, with every pixel lit, for as long as you hold it, in any switch position. On a road with a limit of 70 km/h (45 mph) or more, or with no limit, a flash also asks the car ahead of you in your lane to move one lane to the right: it signals and moves over as soon as there is room, and stays where it is if it is already in the right lane. While Self-driving or lane centring is steering (ACC alone does not count), auto high beam is locked on, and the headlight switch moves from off to auto and offers only auto and front: off is greyed out. The tenth minor ends the drive too. The top right corner of the road picture shows Minor and how many you have out of 10, with a list of what they were for under the route line. Free ride does not count minors and has no limit on them. Lane departure on Assist throws the car back to the middle of its lane before a wheel reaches the line; in an emergency, keep holding the steering for a second and a half and it lets you through. The result lists your minors by kind. Settings has two driving modes, switched in P. In Driving assistance you steer round corners yourself and press Go at green lights. Self-driving does everything by itself. Junctions differ: some side roads are one-way, some lights have an arrow for each lane and some have one light for all, where you give way to oncoming cars before turning left. Every light goes green, amber, red, then red and amber together for 3 seconds before green again: red and amber together still means wait. With Location set to N. America there is no red and amber together: the light goes straight from red to green. Give way to people on zebra crossings. A wheel in a pothole knocks and tips the car towards that side, louder the faster you go. At 80 km/h (50 mph) or more a pothole bursts the tyres: the car spins round, thin white smoke pours off it, and it slides away wherever it is thrown. When it stops you choose: pay 800 coins to have it fixed and drive on, or end the drive. Nothing warns you, by hand or with ACC. Self-driving sees potholes and changes lane or slows down for them. Steering while lane centring is on switches centring off and nothing else: ACC keeps the speed. Fog is different on every drive: anything from 200 m of sight to 5 km, and the game tells you which as you set off. Only a thick day (under about 450 m) has banks of dense fog. On a bad stretch (a downpour or a bank of thick fog) Self-driving hands the car back with a red take-over alarm: press Go or Brake, steer, or tap the alarm, and from then on you have full control, pedals and steering, until the stretch is over and you switch Self-driving on again. Driving assistance with ACC and lane centring both on gives the same loud red alarm, because the car was steering: in heavy rain or thick fog answering it switches ACC off too, and where only the lane lines are worn away ACC keeps the speed (it does not need lane markings) and only the steering is yours until the lines come back, when lane centring returns by itself. ACC on its own has no alarm: in heavy rain or thick fog it switches off with its usual chime and the message \"ACC not available\", and can be switched on again after the stretch; worn lane lines do not trouble it. Self-driving does not need lines and just keeps driving. Self-driving has five profiles, picked with the minus (calmer) and plus (more aggressive) ends of the Profile button or the - and + keys, or in Settings: Sloth (never over the limit, never overtakes), Chill (0 to 2 km/h over, keeps right), Standard (3 to 4 over, overtakes when there is a gap), Hurry (5 to 6 over) and Mad Max (7 to 9 over, takes any gap). ACC is set in steps of 5 km/h (3 mph) from 15 km/h up to 140 km/h on a Tezla or 180 km/h on a Toyoka (each car also has its maker's own top speed, shown where you choose it), and follows the speed limit: when the limit changes, the set speed moves with it and stays as far under or over the new limit as it was the old one, never more than 5 km/h (3 mph) either way, and the car slows in good time for a lower limit. Plus and minus still set any speed you like until the next change of limit. On a road with no limit ACC takes 100 km/h (60 mph) as its base, plus the 5 under or over you chose; plus and minus still take it higher. A white sign with five black lines across it means no speed limit, on some wide open roads; signs warn you of the limit coming before it ends. The forward collision warning (early, standard, late or off) beeps when you are closing on the car ahead too fast. In a turn-only lane the car goes straight on unless Self-driving is on or you steer into the turn, and going straight on from there ends the drive. Grip is shown bottom left: rain makes the road slippery, and braking, speeding up and bends all use grip. Traction control (in Settings) keeps the car inside its grip; switch it off and the wheels can slip and the car can slide wide in a bend, with a warning on screen the whole time. Some narrow two-way roads are residential streets, with houses and parks, no centre line and the lowest speed limit. With no centre line you may move onto the other side there to overtake when the road is clear: get back before a car comes (meeting one is a head-on crash) and before the next junction. These streets are quiet, with far fewer cars coming the other way than on other roads. About one driver in five dawdles along them at 30 km/h, and a driver coming the other way brakes if you are on their side. Self-driving passes there by itself too (not Sloth), but only when it can see the whole pass through: nothing coming for a long way and no junction near. It gives the pass up and drops back if a car turns up. Lane centring cannot work there: in Driving assistance it switches off with a take-over alarm and you steer yourself (ACC keeps the speed), and it comes back when the lines do. Self-driving keeps driving. Sound is the Sound button beside the game's name (the green light chime setting is greyed out while it is off). Settings also has traffic, a guide to the lights, Comfort or Sport (how hard Go pulls), and whether ACC starts at the speed limit (or 5 under or over it) or at your current speed. The Horn button (or H) sounds for as long as you hold it and tells other drivers you are there: a car that is moving over into your lane goes back to its own and nobody near you changes lane for a while; otherwise the car in front of you moves over when the next lane is free, or speeds up to the limit. The other driver looks at the traffic light first: with a red or amber light ahead it stays where it is. A car waiting at a red light stays put. Keys: arrows, C, L, Q and E for signals, H for the horn, Z for hazards, plus, minus, G, and P R N D.",
    width: 320,
    playAfterWin: true, ownButtons: true,                                  // the home, again and next buttons still work after a win
    height: 470,
    ownScene: true,                                       // it draws a whole world itself, so the page's moving backdrop rests while you drive
    maxDpr: 3,
    sharp: true,                                          // always at the screen's full resolution, up to 4K wide                                            // the 3D view is drawn by the graphics chip, so it can afford to be sharp
    icon: {
      bg: "#3a3f4b",
      svg: '<path d="M17 43 22 7h4l5 36z" fill="#fff" opacity=".3"/><rect x="23.2" y="10" width="1.6" height="5" fill="#fff"/><rect x="23.2" y="19" width="1.6" height="6" fill="#fff"/><rect x="15.5" y="27" width="17" height="12" rx="3" fill="#fff"/><rect x="18" y="29.5" width="12" height="4" rx="1" fill="#3a3f4b"/><rect x="17" y="35.5" width="3" height="2" fill="#e2452d"/><rect x="28" y="35.5" width="3" height="2" fill="#e2452d"/>'
    },

    create: function (api) {
      // The shape follows the window, so the game fills it without being stretched.
      //   Tall window (a phone): 320 wide, the road picture on top and the dashboard below.
      //   Wider window: the same, but the road picture is wider.
      //   Very wide window (a laptop): the road picture fills the left from top to bottom, and the
      //     dashboard sits beside it on the right. The game is made exactly as wide as the window allows.
      // VW is the road picture's width. DW is the dashboard's width. TOP, MID and DASH say where the
      // trip lines, the messages and the dashboard are drawn.
      // The shape is worked out again whenever the window changes, so pressing "expand" (or turning
      // a tablet round) makes the game fill the new space, with its buttons scaled along with it.
      var DW = 320, VIEW_H = 290, DASH_H = 180, game = this;
      var big = false, sideBySide = false, wide = false, H = 470, W = 320, VW = 320, OX = 0, PANEL_K = 1, PANEL_X = 0, MX = 0, MY = 0, roomWas = null;
      var TOP = { x: 0, y: 0 }, MID = { x: 0, y: 0 }, DASH = { x: 0, y: 0 };
      // The dashboard is drawn in one or two blocks. Each block shows a band of it ("from" to "to",
      // measured down the phone layout), put at x, y and drawn k times the size.
      var ROWS_CUT = 370, WIDE_W = 2 * DW, WIDE_H = 102, BLOCKS = [];      // the top two rows of buttons end at 370; the wide strip is 640 by 102
      function layout() {
        var room = window.GameRoom ? window.GameRoom() : { w: Math.min(window.innerWidth - 40, 2200), h: Math.max(240, window.innerHeight - 233), fill: false, pageW: window.innerWidth };
        var roomW = room.w, roomH = room.h, ratio = roomW / roomH;
        roomWas = room;
        big = room.pageW >= 820;
        // Three shapes:
        //   stacked: the road picture on top, as wide as the window's shape allows, and the dashboard under it.
        //   side by side: the road picture on the left and the dashboard on the right.
        //   wide (an expanded window only): the road picture right across the top, and under it the dashboard
        //     laid out as one wide strip: its top two rows of buttons on the left, its bottom two on the right.
        var stackW = (room.fill || big) && ratio > (room.fill ? 0.69 : 0.9) ? api.clamp(Math.round((VIEW_H + DASH_H) * ratio), 320, room.fill ? 900 : 640) : 320;
        var sideW = api.clamp(Math.round(VIEW_H * ratio), 650, 900);      // at least 650, so the road picture is wide enough for its messages
        var kind = "stack", wideW = 0;
        if (room.fill) {
          // An expanded window: the shape that covers the window. If more than one does, the wide one
          // (nothing is left empty beside the buttons), or else the one with the larger buttons.
          var cands = [];
          var add = function (name, w, h, buttons) { var k = Math.min(roomW / w, roomH / h); cands.push({ name: name, area: k * k * w * h, buttons: k * buttons }); };
          add("stack", stackW, VIEW_H + DASH_H, 1);
          add("side", sideW, VIEW_H, 1);
          var spare = 1 - WIDE_H / WIDE_W * ratio;                        // the wide shape fills the window exactly when its width is this
          if (ratio > 1.15 && spare > 0.3) { wideW = api.clamp(Math.round(VIEW_H * ratio / spare), 480, 900); add("wide", wideW, VIEW_H + WIDE_H * wideW / WIDE_W, wideW / WIDE_W); }
          var most = 0, largest = 0, pick = null;
          cands.forEach(function (c) { most = Math.max(most, c.area); });
          cands = cands.filter(function (c) { return c.area >= most * 0.96; });
          cands.forEach(function (c) { if (c.buttons > largest) { largest = c.buttons; pick = c; } });
          cands.forEach(function (c) { if (c.name === "wide" && c.buttons >= largest * 0.85) pick = c; });
          kind = pick.name;
        } else if (Math.min(roomW / 650, roomH / 290) > Math.min(roomW / 320, roomH / 470) * 1.05) kind = "side";   // otherwise: whichever draws the buttons and words larger
        sideBySide = kind === "side"; wide = kind === "wide";
        var kD = wide ? wideW / WIDE_W : 1;                               // how much larger the wide strip's buttons are drawn than the road picture's own scale
        H = sideBySide ? VIEW_H : (wide ? VIEW_H + WIDE_H * kD : VIEW_H + DASH_H);
        W = sideBySide ? sideW : (wide ? wideW : stackW);
        VW = sideBySide ? W - DW : W; OX = (W - DW) / 2;
        TOP.x = sideBySide ? VW : OX; MID.x = (VW - DW) / 2; DASH.x = sideBySide ? VW : OX; DASH.y = sideBySide ? -DASH_H : 0;
        BLOCKS = wide ? [{ x: 0, y: VIEW_H + 8 * kD, k: kD, from: VIEW_H, to: ROWS_CUT }, { x: DW * kD, y: VIEW_H, k: kD, from: ROWS_CUT, to: VIEW_H + DASH_H }]
          : [{ x: DASH.x, y: DASH.y + VIEW_H, k: 1, from: VIEW_H, to: VIEW_H + DASH_H }];
        PANEL_K = Math.min(1, H / 470); PANEL_X = (W - DW * PANEL_K) / 2;      // Settings is shrunk to fit a short picture
        MX = Math.max(0, (VW - 320) / 2);                                       // the menus sit in the middle of the road picture
        game.height = H; game.width = W;
      }
      // A point on the picture, as a point on the dashboard (measured as in the phone layout), or far off it.
      function onDash(raw) {
        for (var i = 0; i < BLOCKS.length; i++) {
          var blk = BLOCKS[i], lx = (raw.x - blk.x) / blk.k, ly = (raw.y - blk.y) / blk.k + blk.from;
          if (lx >= 0 && lx <= DW && ly >= blk.from && ly < blk.to) return { x: lx, y: ly };
        }
        return { x: -999, y: -999 };
      }
      function dashPoint(x, y) {                            // the other way: where a point of the dashboard is on the picture (used by the tests)
        for (var i = 0; i < BLOCKS.length; i++) { var blk = BLOCKS[i]; if (y >= blk.from && y < blk.to) return { x: blk.x + x * blk.k, y: blk.y + (y - blk.from) * blk.k }; }
        return { x: -999, y: -999 };
      }
      layout();
      var n = api.level;                                    // 0 for level 1, with no top level
      // ---- The road, in metres
      var CAM_BACK = 9, CAM_H = 5, FOCAL = 190, HORIZON = 108;   // the camera sits 9 m behind and 5 m above the car
      var LANE_W = 3.5, ROAD_HALF = 5.6;                    // lanes are 3.5 m wide; ROAD_HALF is the right edge of a three-lane road
      var LANES = [-LANE_W, 0, LANE_W, 2 * LANE_W];       // up to four lanes your way; lane 0 is next to the centre line
      // The road is two-way. Your lanes are on the right. Left of the double centre line
      // are two lanes of traffic coming towards you.
      var OPP_LANES = [-7.5, -11, -14.5, -18], ROAD_LEFT = -13, CENTRE = -ROAD_HALF;   // up to four lanes coming the other way
      function rhOf(lanes) { return 3.5 * lanes - 4.9; }  // the right edge of a road with that many lanes your way
      function leftOf(opp) { return -6 - 3.5 * opp; }      // the left edge of a road with that many lanes the other way
      var CURVY = Math.min(1.3, 0.5 + 0.08 * n);            // higher levels have tighter bends
      var GOAL = Math.min(8000, 1000 + 250 * n);            // metres to drive this level
      var BASE_TRAFFIC = Math.min(14, 4 + n);               // cars around you before the traffic setting is applied
      var KMH = 3.6, MAX_REVERSE = 15 / KMH;
      // Junctions come every 440 m or so. The stop line is 8 m before the middle of each one.
      var J_FIRST = 320, J_EVERY = 440, J_HALF = 7, STOP_BACK = 8;
      var AMBER = 2.5, READY = 3;                           // seconds of amber after green, and of red and amber together before green
      var CAR_COLOURS = ["#c9483b", "#e0b21c", "#3d7dd8", "#f1f1ea", "#6b4fa8", "#2f8f5b", "#8a8f99"];
      var clamp = api.clamp, rand = api.rand;

      var set = loadSettings();
      var bank = loadBank(), PL = window.DrivePlaces;
      // ---- Your cars. Every device has the first one. The rest are bought with coins, except on
      // the game owner's own account, where all of them are unlocked.
      var DC = window.DriveCars;
      function isOwner() { return !!(window.Store && window.Store.isOwner && window.Store.isOwner()); }
      function hasCar(key) { return key === DC.FIRST || !!bank.cars[key] || isOwner(); }
      function myCar() { var f = DC.find(bank.car); return hasCar(f.key) ? f.key : DC.FIRST; }      // the car you drive
      function paintOf(key) { var f = DC.find(key), id = bank.paint[f.key]; return f.trim.paint.indexOf(id) < 0 ? f.trim.paint[0] : id; }
      function isEV() { return !!DC.find(myCar()).def.ev; }
      function topKmh(key) { var f = DC.find(key || myCar()); return f.trim.top || f.def.top || 220; }      // a car's top speed, as its maker gives it
      function maxV() { return topKmh() / KMH; }
      // The other cars on the road are the same models, in the colours they are really sold in.
      function trafficLook(car, n) {
        var k = n === undefined ? rand(DC.TRAFFIC.length) : n % DC.TRAFFIC.length, f = DC.find(DC.TRAFFIC[k]);
        var p = f.def.colours[f.trim.paint[n === undefined ? rand(f.trim.paint.length) : (n * 7 + 3) % f.trim.paint.length]];
        car.kind = k; car.paint = p; car.colour = p.hex; return car;
      }
      function saveBank() { try { if (window.Store) window.Store.set(BANK_KEY, JSON.stringify(bank)); else localStorage.setItem(BANK_KEY, JSON.stringify(bank)); } catch (e) {} }
      // How the world looks: place, time of day and weather, and then what the weather is doing
      // right here. Fog is never even: it thins and thickens along the road, and in a fog bank you
      // can hardly see the car in front. Rain comes in heavier bursts. Headlights are on at night,
      // and dimmed in rain and fog by day.
      function look() {
        var L = PL.look(bank.place, bank.time, bank.weather);
        if (typeof g === "undefined" || !g) return L;
        var s = g.s;
        L.t = g.t; L.lamps = L.dark ? 1 : (bank.weather === "sunny" ? 0 : 0.45); L.wet = bank.weather === "rain" ? 1 : 0;
        if (bank.weather === "fog") {
          // How thick the fog is today was picked when the drive began: anything from 200 m of
          // sight (thick) to 5 km (little more than haze). It drifts a little thinner and thicker
          // along the road. "clear" runs from 0 at 200 m to 1 at 5 km. On a thick day there can also
          // be a bank of really dense fog, where the sight drops to a few car lengths.
          var sight = g.fogVis * Math.exp(0.3 * Math.sin(s / 95 + Math.sin(s / 41) * 1.3));
          var clear = clamp(Math.log(sight / 200) / Math.log(25), 0, 1), inBank = zoneAmount(s, "fog");
          var farV = (L.dark ? 70 : 115) + ((L.dark ? 175 : 330) - (L.dark ? 70 : 115)) * clear;
          var nearV = (L.dark ? 8 : 12) + ((L.dark ? 16 : 140) - (L.dark ? 8 : 12)) * Math.pow(clear, 1.4);
          L.fogFar = farV + ((L.dark ? 30 : 40) - farV) * inBank; L.fogNear = nearV + (3 - nearV) * inBank;
          L.thick = clamp(0.45 * (1 - clear) + 0.85 * inBank, 0, 1);
          L.mist = Math.max(inBank, 0.1 + 0.9 * (1 - clear));      // how much of the pale veil is laid over the picture
        } else if (bank.weather === "rain") {
          L.heavy = zoneAmount(s, "rain");
          if (!L.dark) { L.fogFar = 230 - 120 * L.heavy; L.fogNear = 50 - 36 * L.heavy; }
        }
        // Your own headlights follow your switch. At night with them off you see very little;
        // on high beam you see a good deal further.
        if (g.autoOn === undefined && g.cars) lightsStep(0);   // the very first picture: the switch is read before the drive has taken a step
        L.myLamps = g.lightsOn || g.flashing ? (L.dark ? 1 : 0.45) : 0; L.high = g.highK || 0; L.matrix = !g.flashing; L.swivel = g.swivel || 0; L.flash = g.flashing ? g.highK || 0 : 0; L.myTails = g.lightsOn ? 1 : 0;      // (the tail lights go with the switch; a flash lights only the front)      // (matrix: the lamp dims single pixels round other cars, on auto and on manual high beam; swivel: how far the beams are turned with the steering)
        if (L.dark) {
          if (!g.lightsOn) { L.fogFar = Math.min(L.fogFar, 75); L.fogNear = Math.min(L.fogNear, 5); }
          else if (L.high > 0) { L.fogFar *= 1 + 0.7 * L.high; L.fogNear *= 1 + 0.5 * L.high; }
        }
        return L;
      }
      function saveSettings() { try { if (window.Store) window.Store.set(SETTINGS_KEY, JSON.stringify(set)); else localStorage.setItem(SETTINGS_KEY, JSON.stringify(set)); } catch (e) {} }

      takeNext(api.level);
      var g = {
        s: 0, x: 0, v: 0,                                   // how far along the road, how far left or right, how fast (minus is backwards)
        gear: "D",
        lane: 1,                                            // the lane that lane centring aims for
        laneFrom: -1,                                       // during a lane change, the lane you are leaving
        acc: false, setV: set.setKmh / KMH,                 // ACC always starts off, at the speed you last set
        centringWanted: set.centring, centring: false, overridden: false,   // overridden: you steered by hand, so centring is paused              // wanted: switched on by you. centring: actually steering (needs ACC too)
        signal: 0, signalT: 0, signalFrom: 0, signalTurn: false,               // turn signal: -1 left, 1 right, 0 off
        aeb: false, departing: 0,                           // emergency braking right now? drifting over a line (which side)?
        pedalGo: false, pedalBrake: false, steer: 0,        // what you are doing by hand
        braking: false, lead: null, waiting: false, stopFor: -1, laneWait: 0, navWait: false, navNear: false,
        aimV: 0,                                            // the speed the car is aiming for right now
        rpm: 800,                                           // engine speed, for the sound and the rev counter
        takeOver: false,                                    // the red "take over immediately" alert is showing
        lightsOn: false, autoWait: 0, highOn: false, highT: 0, highK: 0, lux: 0, glare: 0,      // headlights: on right now? high beam? how bright it is outside
        darkRun: 200, lightTell: 0,                         // metres driven without the headlights you need (starts "due", so setting off without them is a minor at once)
        zeb: {}, zebNow: [], zebTold: "",                    // the people on each zebra crossing, the crossings near you, and the one you were last warned about
        redWait: -1,                                        // the junction whose red light you are stopped at, for the green light chime
        confirm: -1, lineShow: "", lineK: -1,                // the junction you told it to go through, and the stop line's colour
        turning: null, pendingTurn: null, pan: 0, turns: 0, told: -1, warned: -1, page: "settings",   // turning: the corner you are driving round. pan: how far the view has swung
        fogVis: 200 * Math.pow(25, Math.random()),           // today's fog, as metres of sight: 200 m to 5 km, picked afresh for each drive
        minors: 0,                                          // small faults so far (see addMinor)
        speeding: 0, overT: 0, overFlag: false, capTold: -1, limitRoad: 0,  // speeding violations, and how long you have been over the limit
        goal: GOAL, wrong: 0, solids: 0, wasLane: 1,        // the trip length (grows after a wrong turn), wrong turns, solid lines crossed
        hornAt: -9, hornHeld: false,                        // when you last sounded the horn, and whether you are holding it down
        hazard: false, hazardT: 0,                          // hazard lights: switched on by you, or flashing by themselves after a scare   // turning at major junctions, and which settings page is open
        cars: [], onc: [], bumps: 0, reds: 0, safe: 0, offRoad: false, overCentre: false,   // onc: the cars coming the other way
        menu: false,                                        // is the settings panel open?
        over: "", overAt: 0,                                // why the drive ended (empty while it is still going)
        note: "", noteT: 0, done: false, started: false, t: 0,
        // The menus before the drive: home, mode (Career or Free ride), levels, cond (conditions), then drive.
        screen: DRIVE_NEXT ? (DRIVE_NEXT.screen || "drive") : "home", free: !!(DRIVE_NEXT && DRIVE_NEXT.free), pick: api.level, lvPage: Math.floor(api.level / 12), buyAsk: "", mNote: "", mNoteT: 0, carAt: "", showTurn: 0, showDragged: false, powerA: 0, spWas: 0,
        traction: 1, slipping: false, tcActive: false, minorKinds: {}, resFail: false, resAlarm: 0,
        usedAcc: false, usedCentring: false, usedSelf: false, pay: null,     // which driver aids were used (they cut the coins), and what the level paid
        street: { from: -1e9, one: false, before: false }     // the street you are on: one-way or two-way, and where it began
      };
      DRIVE_NEXT = null;
      if (g.free) g.goal = 1e12;                              // a free ride has no end
      function oneWayAt(s) { return s >= g.street.from ? g.street.one : g.street.before; }
      // ---- When a drive ends: round buttons for home, driving it again, and (in Career) the next level.
      var END_Y = 200, END = [{ what: "home", sign: "\ud83c\udfe0", x: 160 - 62 }, { what: "again", sign: "\u21ba", x: 160 }, { what: "next", sign: "\u27a1\ufe0f", x: 160 + 62 }];
      function nextOpen() { return !g.free && (g.done || api.level + 1 <= api.top); }
      function endTap(pos) {                                 // pos is measured in the road picture
        if (g.over && Date.now() - g.overAt < 700) return;   // a short pause, so a held finger does nothing by accident
        for (var i = 0; i < END.length; i++) {
          var b = END[i];
          if (b.what === "next" && g.free) continue;
          if (Math.pow(pos.x - b.x, 2) + Math.pow(pos.y - END_Y, 2) > 26 * 26) continue;
          if (b.what === "home") { DRIVE_NEXT = null; api.restart(); }
          else if (b.what === "again") { DRIVE_NEXT = { free: g.free }; api.restart(); }
          else if (!nextOpen()) say("Level " + (api.level + 2) + " is locked: finish this one first", 2.5);
          else { DRIVE_NEXT = { free: false }; api.goto(api.level + 1); }
          return;
        }
      }
      // ---- The back button on the road picture. It pauses the drive and offers: keep driving, back one
      // step (the conditions page), start this drive again, or quit to the home page.
      // Along the bottom of the road picture, left to right: the headlight switch, the back button and auto high beam.
      var BACK_BTN = { x: 262, y: 268, r: 15 }, AHB_BTN = { x: 296, y: 268, r: 15 }, FLASH_BTN = { x: 296, y: 234, r: 15 }, LIGHT_SW = { x: 126, y: 264, w: 114, h: 22 };
      var LIGHT_AT = ["off", "auto", "on"];
      function darkCss(css) { var n = parseInt(String(css).replace("#", "").slice(0, 6), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 128; }
      // The headlamp sign: a lamp with rays to its left. Low beam: the rays slope down. High beam: they are level. letter: "A" for automatic.
      function beamLogo(ctx, cx, cy, k, high, css, letter) {
        ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k); ctx.strokeStyle = css; ctx.fillStyle = css; ctx.lineWidth = 1.5; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(1.5, -5.5); ctx.lineTo(1.5, 5.5); ctx.arc(1.5, 0, 5.5, Math.PI / 2, -Math.PI / 2, true); ctx.closePath();
        if (letter) ctx.stroke(); else ctx.fill();
        for (var i = 0; i < 4; i++) { var y = -4.5 + i * 3; ctx.beginPath(); ctx.moveTo(-1.5, y); ctx.lineTo(-8, y + (high ? 0 : 2.4)); ctx.stroke(); }
        if (letter) { ctx.font = "700 6.5px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(letter, 3.7, 0.5); ctx.textBaseline = "alphabetic"; }
        ctx.restore();
      }
      // (North America with the speed in km/h uses the switch and the signs of elsewhere: only with mph does it read OFF, AUTO, FRONT.)
      function lightsDraw(ctx) {
        var col = api.col, sw = LIGHT_SW, w3 = sw.w / 3, na = set.region === "na" && mph(), at = LIGHT_AT.indexOf(set.lights), inkDark = darkCss(col.ink);
        var green = function (onInk) { return (onInk ? inkDark : !inkDark) ? "#3ddc84" : "#12893f"; };      // a green that shows on that background
        ctx.globalAlpha = 0.92; ctx.fillStyle = col.card; ctx.fillRect(sw.x, sw.y, sw.w, sw.h); ctx.globalAlpha = 1;
        ctx.fillStyle = col.ink; ctx.fillRect(sw.x + at * w3, sw.y, w3, sw.h);                               // the position the switch is in
        ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.strokeRect(sw.x, sw.y, sw.w, sw.h);
        ctx.font = "700 10.5px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        for (var i = 0; i < 3; i++) {
          var cx = sw.x + (i + 0.5) * w3, cy = sw.y + sw.h / 2 + 0.5, css = i === at ? col.paper : col.ink;
          ctx.globalAlpha = i === 0 && ahbLocked() ? 0.3 : 1;                                                   // off is greyed out while the car is steering itself
          if (i === 2 && !na) { beamLogo(ctx, cx + 3, cy, 1.25, false, g.lightsOn ? green(at === 2) : css); continue; }      // the low beam sign, green while the headlights are on
          if (na && i === at && g.lightsOn) css = g.highOn ? "#8a9299" : green(true);      // N. America: the green low beam sign goes grey while the high beams are on (elsewhere it stays green beside the blue one)
          ctx.fillStyle = css; ctx.fillText(i === 0 ? (na ? "OFF" : "0") : (i === 1 ? "AUTO" : "FRONT"), cx, cy, w3 - 4);
        }
        ctx.textBaseline = "alphabetic"; ctx.globalAlpha = 1;
        // Auto high beam: grey when it is off or the headlights are off, green when it is ready, blue while the high beams are on.
        // Manual high beam (held for two seconds, with the switch on front): the same sign with no A, grey for off and blue for on.
        var b = AHB_BTN, ready = ahbOn() && g.lightsOn, man = manualBeam(), blue = inkDark ? "#1f6fe5" : "#5aa2ff", hold = g.ahbHold;
        ctx.globalAlpha = 0.92; ctx.fillStyle = col.card; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.stroke();
        if (man) beamLogo(ctx, b.x + 3.5, b.y, 1.5, true, g.highOn ? blue : "#8a9299", "");
        else { ctx.globalAlpha = ahbOn() ? 1 : 0.55; beamLogo(ctx, b.x + 3.5, b.y, 1.5, true, g.highOn ? blue : (ready ? green(false) : "#8a9299"), "A"); }
        ctx.globalAlpha = 1;
        // Flash: the high beam sign with the word under it. Hold it (or Shift+B) to flash the high beams; blue while they flash.
        var fb = FLASH_BTN, fcss = g.flashing ? blue : col.ink;
        ctx.globalAlpha = 0.92; ctx.fillStyle = col.card; ctx.beginPath(); ctx.arc(fb.x, fb.y, fb.r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = g.flashing ? blue : col.line; ctx.lineWidth = g.flashing ? 2.5 : 1.5; ctx.stroke();
        beamLogo(ctx, fb.x + 2.5, fb.y - 3.5, 1.05, true, fcss, "");
        ctx.fillStyle = fcss; ctx.font = "700 6.5px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillText("FLASH", fb.x, fb.y + 10.5);
        if (hold && !hold.done && Date.now() - hold.at > 250) {      // being held: a ring fills round the button over the two seconds
          ctx.strokeStyle = col.ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 1.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, (Date.now() - hold.at) / HOLD_MS)); ctx.stroke();
        }
      }
      function lightsTap(pos) {                              // true when the tap was for the headlight switch or auto high beam
        var sw = LIGHT_SW, b = AHB_BTN;
        if (pos.x >= sw.x && pos.x <= sw.x + sw.w && pos.y >= sw.y - 3 && pos.y <= sw.y + sw.h + 3) { setLights(LIGHT_AT[Math.min(2, Math.floor((pos.x - sw.x) / (sw.w / 3)))]); return true; }
        if (Math.abs(pos.x - b.x) <= b.r + 2 && Math.abs(pos.y - b.y) <= b.r + 2) { ahbPress(); return true; }
        if (Math.abs(pos.x - FLASH_BTN.x) <= FLASH_BTN.r + 2 && Math.abs(pos.y - FLASH_BTN.y) <= FLASH_BTN.r + 1) { g.flashHeld = true; g.flashTouch = true; g.flashT = 0.45; return true; }      // the high beams flash for as long as it is held      // a tap when you let go, or held for manual high beam
        return false;
      }
      var PAUSE = [["keep", "Keep driving"], ["back", "Back one step"], ["again", "Restart"], ["quit", "Quit to home"]].map(function (row, i) { return { what: row[0], text: row[1], x: 70, y: 84 + i * 38, w: 180, h: 32 }; });
      function backTap(pos) {                                // true when the tap was for the back button or its list
        if (g.pause) {
          for (var i = 0; i < PAUSE.length; i++) {
            var b = PAUSE[i];
            if (pos.x < b.x || pos.x > b.x + b.w || pos.y < b.y || pos.y > b.y + b.h) continue;
            if (b.what === "keep") g.pause = false;
            else if (b.what === "back") { DRIVE_NEXT = { free: g.free, screen: "cond" }; api.restart(); }
            else if (b.what === "again") { DRIVE_NEXT = { free: g.free }; api.restart(); }
            else { DRIVE_NEXT = null; api.restart(); }
            return true;
          }
          return true;
        }
        if (!(Math.pow(pos.x - BACK_BTN.x, 2) + Math.pow(pos.y - BACK_BTN.y, 2) <= 22 * 22)) return false;
        release(); g.pause = true; return true;
      }
      function backDraw(ctx) {
        var col = api.col;
        if (!g.pause) {
          ctx.globalAlpha = 0.92; ctx.fillStyle = col.card; ctx.beginPath(); ctx.arc(BACK_BTN.x, BACK_BTN.y, BACK_BTN.r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
          ctx.strokeStyle = col.line; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.fillStyle = col.ink; ctx.beginPath(); ctx.moveTo(BACK_BTN.x - 7, BACK_BTN.y); ctx.lineTo(BACK_BTN.x + 4, BACK_BTN.y - 7); ctx.lineTo(BACK_BTN.x + 4, BACK_BTN.y + 7); ctx.closePath(); ctx.fill();
          lightsDraw(ctx);
          return;
        }
        ctx.globalAlpha = 0.6; ctx.fillStyle = "#000000"; ctx.fillRect(-MID.x, 0, VW, VIEW_H); ctx.globalAlpha = 1;
        api.plate(ctx, "Paused", DW / 2, 58, "ink");
        PAUSE.forEach(function (b) { mBox(ctx, b, b.text, b.what === "keep" ? "go" : "line", b.what === "keep"); });
        ctx.textBaseline = "alphabetic";
      }
      // The list of minors on the end screens, on as many lines as it needs so that none of it is cut off.
      // A message on a readable background. A message too long for one line is written on two,
      // broken at the colon or comma nearest the middle, or failing that at a space.
      function twoLines(ctx, text, maxW) {
        if (ctx.measureText(text).width <= maxW) return [text];
        var mid = text.length / 2, best = -1, score = 1e9;
        for (var i = 1; i < text.length - 1; i++) {
          if (text.charAt(i) !== " ") continue;
          var before = text.charAt(i - 1), cost = Math.abs(i - mid) - (before === ":" || before === "." ? 9 : (before === "," ? 6 : 0));
          if (cost < score) { score = cost; best = i; }
        }
        return best < 0 ? [text] : [text.slice(0, best), text.slice(best + 1)];
      }
      function notePlate(ctx, text, cx, cy, key) {
        ctx.save();
        ctx.font = "700 14px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.textAlign = "center";
        var maxW = DW - 34, lines = twoLines(ctx, text, maxW), wide = 0;
        lines.forEach(function (line) { wide = Math.max(wide, ctx.measureText(line).width); });
        wide = Math.min(maxW, wide) + 22;
        ctx.globalAlpha = 0.94; ctx.fillStyle = api.col.card; ctx.fillRect(cx - wide / 2, cy - 15, wide, 12 + lines.length * 18);
        ctx.globalAlpha = 1; ctx.fillStyle = api.col[key || "ink"];
        lines.forEach(function (line, i) { ctx.fillText(line, cx, cy + 5 + i * 18, wide - 12); });
        ctx.restore();
      }
      // White smoke from burst tyres: puffs pour out from under the car, swell and drift up and
      // across the picture, and the whole view whitens for as long as it goes on.
      function smoke(ctx) {
        // (It is thin smoke: you can always see the car and the road through it. It starts a moment
        // after the car begins to spin, and thins away once the car has stopped.)
        var bt = g.blown.t - 0.45, cx = VW / 2 + g.blown.side * VW * 0.03, cy = VIEW_H * 0.8;
        if (bt <= 0) return;
        var thin = g.blown.ask ? Math.max(0.25, 1 - (g.blown.t - g.blown.rest) / 3) : 1;
        ctx.save();
        ctx.fillStyle = "#ffffff"; ctx.globalAlpha = Math.min(0.1, bt * 0.08) * thin; ctx.fillRect(0, 0, VW, VIEW_H);
        for (var i = 0; i < 26; i++) {
          var born = i * 0.11, age = (bt - born) % 2.9;
          if (bt < born) continue;
          var drift = (hash(i * 3.7) - 0.5) * VW * 0.9, grow = 14 + age * (46 + hash(i * 1.3) * 40);
          ctx.globalAlpha = Math.max(0, 0.27 * (1 - age / 2.9)) * Math.min(1, age * 5) * thin;
          var px = cx + drift * age / 2.9 + g.blown.side * 18, py = cy - age * (34 + hash(i * 9.1) * 44), tone = i % 3 ? "255,255,255" : "228,232,236";
          var puff = ctx.createRadialGradient(px, py, 0, px, py, grow);       // a soft-edged puff: thick in the middle, thinning to nothing
          puff.addColorStop(0, "rgba(" + tone + ",1)"); puff.addColorStop(0.55, "rgba(" + tone + ",0.7)"); puff.addColorStop(1, "rgba(" + tone + ",0)");
          ctx.fillStyle = puff;
          ctx.beginPath(); ctx.arc(px, py, grow, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
      function minorsPlate(ctx, top) {
        var words = ("Minors: " + minorList()).split(" "), lines = [], line = "", wide = 0, maxW = DW - 36;
        ctx.save();
        ctx.font = "700 12.5px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.textAlign = "center";
        words.forEach(function (word) {
          var test = line ? line + " " + word : word;
          if (line && ctx.measureText(test).width > maxW) { lines.push(line); line = word; } else line = test;
        });
        if (line) lines.push(line);
        lines.forEach(function (text) { wide = Math.max(wide, ctx.measureText(text).width); });
        ctx.globalAlpha = 0.94; ctx.fillStyle = api.col.card; ctx.fillRect(DW / 2 - wide / 2 - 11, top, wide + 22, lines.length * 15 + 9);
        ctx.globalAlpha = 1; ctx.fillStyle = api.col.ink;
        lines.forEach(function (text, i) { ctx.fillText(text, DW / 2, top + 16 + i * 15); });
        ctx.restore();
      }
      function endButtons(ctx) {
        END.forEach(function (b) {
          if (b.what === "next" && g.free) return;
          ctx.globalAlpha = b.what === "next" && !nextOpen() ? 0.45 : 1;
          ctx.fillStyle = api.col.card; ctx.beginPath(); ctx.arc(b.x, END_Y, 22, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = api.col.go; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = api.col.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.font = (b.what === "again" ? "700 26px" : "20px") + " 'Atkinson Hyperlegible', 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', Arial, sans-serif";
          ctx.fillText(b.sign, b.x, END_Y + 1);
          ctx.globalAlpha = 1; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
        });
      }
      function again() { if (!g.free) DRIVE_NEXT = { free: false }; api.restart(); }      // a failed level starts again at once; a free ride goes back to the menu
      // Coins for a finished level: 50, less a discount for the driver aids you used. Minors cost no coins.
      // A level pays 50 coins, or 75 in the second half of each page of twelve levels (levels 7 to 12, 19 to 24, ...).
      var BASE_PAY = api.level % 12 >= 6 ? 75 : 50, MINOR_COST = 0, WEATHER_BONUS = 10;
      function payOut() {
        var cut = g.usedSelf ? 0.2 : (g.usedCentring ? 0.15 : 0);      // ACC alone pays in full; ACC with lane centring pays 15% less; Self-driving 20% less
        var bonus = bank.weather === "sunny" ? 0 : WEATHER_BONUS;      // fog and rain are harder: a finished level pays a little more
        var won = Math.round(BASE_PAY * (1 - cut)) - MINOR_COST * g.minors + bonus;
        g.pay = { bonus: bonus, cut: cut, aid: g.usedSelf ? "Self-driving" : (g.usedCentring ? "ACC + centring" : ""), won: won };
        bank.coins = Math.max(0, bank.coins + won); saveBank();
      }
      function noteAids() {                                  // tell the driver, once each, what an aid costs
        if (g.free || !g.acc || Math.abs(g.v) < 1) return;
        if (selfDriving() && !g.usedSelf) { g.usedSelf = g.usedCentring = g.usedAcc = true; say("Self-driving used: this level pays 20% less", 3.2); }
        else if (g.centring && !g.usedCentring) { g.usedCentring = g.usedAcc = true; say("ACC with lane centring: this level pays 15% less", 3.2); }
        else if (!g.usedAcc) g.usedAcc = true;              // ACC on its own costs nothing
      }
      var pointers = {};                                    // which button each finger is holding
      var keys = { left: false, right: false, up: false, down: false };

      // How well the tyres hold the road: full grip when dry, less in fog's damp air, much less in rain.
      function grip() { return bank.weather === "rain" ? 0.6 : (bank.weather === "fog" ? 0.88 : 1); }
      // The two driving modes. You use one or the other, and can only switch between them in P.
      //   Driving assistance: cruise and lane centring. It will not take corners or change lane
      //     by itself, and at a green light it waits for you to press Go (unless it is following a car).
      //   Self-driving: all of that, plus it follows the route, takes corners, passes slower
      //     cars and sets off on green by itself.
      function selfDriving() { return set.mode === "self"; }
      function navOn() { return selfDriving() && !g.free; }             // Self-driving always follows the route
      function passOn() { return selfDriving() && !g.free; }            // and always changes lane to pass by itself
      // The gap behind the car in front, in seconds. In Driving assistance it is your Gap setting.
      // Self-driving picks it from the conditions: longer when fast, when grip is low (weak gravity)
      // and at night, a little shorter in heavy traffic.
      function followSecs() {
        if (!selfDriving()) return 0.6 + 0.3 * set.follow;
        var fast = clamp((g.v * KMH - 40) / 80, 0, 1);
        return clamp(1.3 + 0.9 * fast + 1.4 * (1 - Math.min(1, grip())) + (night() ? 0.2 : 0) - (set.density === 2 ? 0.2 : 0) + profile().gap, 1.0, 4.1);      // the calmer profiles leave more room
      }
      // The Self-driving profile in use, and how far over the limit it cruises on this road when
      // the road is clear: a whole number of km/h from the profile's range, picked afresh for each road.
      function profile() { for (var i = 0; i < PROFILES.length; i++) if (PROFILES[i].key === set.profile) return PROFILES[i]; return PROFILES[2]; }
      function overBy(s) { var o = profile().over; return (o[0] + Math.floor(hash(roadIndex(s) * 9.1 + 3.3) * (o[1] - o[0] + 1) * 0.999)) / KMH; }
      // On a road with no limit each profile has its own cruising speed, lower when the road is wet or foggy.
      function selfTop(s) { return unlimitedAt(s) ? Math.min(accMax(), profile().open * (grip() < 0.95 ? 0.8 : 1)) / KMH : limitAt(s) / KMH + overBy(s); }
      function setProfile(by) {
        var at = PROFILES.indexOf(profile()), to = clamp(at + by, 0, PROFILES.length - 1);
        if (to === at) { say(PROFILES[to].label + " is the " + (by < 0 ? "calmest" : "most aggressive") + " profile", 2); return; }
        set.profile = PROFILES[to].key; saveSettings();
        say(PROFILES[to].label + ": " + PROFILES[to].about, 2.6);
      }
      // The speed Self-driving aims for: this road's limit, or a little above the speed of the
      // traffic ahead when that is slower, so it goes with the flow instead of charging up to it.
      function flowSpeed(limitV) {
        var sum = 0, count = 0;
        g.cars.forEach(function (c) { var d = c.s - g.s; if (d > 5 && d < 150) { sum += c.v; count++; } });
        return count >= 2 ? Math.min(limitV, Math.max(sum / count + 3 + Math.max(0, 3 - profile().pass), limitV * 0.55)) : limitV;
      }
      function curveAt(s) { return CURVY * (Math.sin(s / 190) * 0.9 + Math.sin(s / 71 + 1.3) * 0.5); }   // the gentle bends of the open road
      // How the road bends, as "turn per metre" (1 divided by the radius of the bend).
      var KAPPA = 0.00156;                                  // the open road's gentle bends
      // Turning at a major junction is a true quarter circle: the road, and the car on it, turn
      // through exactly 90 degrees. The arc starts TURN_LEAD metres before the middle of the
      // junction and is sized to come out along the side road. Which way depends on your lane.
      var TURN_LEAD = 14;
      // Which way the road bends at major junction k. Once a turn has begun, that way. Before
      // that, only Self-driving shows the bend coming, because only it will take the turn by
      // itself. When you are steering, the road ahead stays straight until you actually turn.
      function turnDirAt(k) {
        if (g.turning && g.turning.k === k) return g.turning.dir;
        return selfDriving() && g.acc && g.centring && g.s < junctionAt(k) - TURN_LEAD ? turnOf(k, nearestLane()) : 0;
      }
      // Where the side road lies at major junction k, measured in metres past the junction's
      // middle. e1 to e2 is the arm on your right, w1 to w2 the arm on your left. landR and landL
      // are the lines a right turn and a left turn come out on, so that the road you see before
      // the turn is exactly the road you are on after it.
      function crossGeo(k) {
        var J = junctionAt(k), rhB = rhOf(lanesAfter(k - 2)), lfB = oneWayAt(J - 20) ? 5.6 : -leftOf(oppAfter(k - 2));
        var rh2 = rhOf(lanesAfter(k)), lf2 = -leftOf(oppAfter(k));
        if (jn(k).cross === "two") {
          // A wider road needs a wider sweep: the lines move out until every corner has room.
          var lr = Math.max(-3, Math.max(rhB, rh2) - 8.6, Math.max(lfB, lf2) - 20.2);
          return { two: true, e1: lr - rh2, e2: lr + lf2, w1: lr + 11.2 - lf2, w2: lr + 11.2 + rh2, landR: lr, landL: lr + 11.2, mid: lr + 5.6 };
        }
        var w = (rh2 + 5.6) / 2, c = Math.max(2.6, w - 8.6, rhB - 3 - w, lfB - 14.6 + w);
        return { two: false, e1: c - w, e2: c + w, w1: c - w, w2: c + w, landR: c + w - 5.6, landL: c - w + 5.6, mid: c };
      }
      function turnRadius(k, dir) { var G = crossGeo(k); return TURN_LEAD + (dir > 0 ? G.landR : G.landL); }
      // The bend at major junction k, if the road bends there: which way, where it starts and how long it is.
      function turnAt(k) {
        var dir = turnDirAt(k);
        if (!dir) return null;
        if (g.turning && g.turning.k === k) return g.turning;
        return { dir: dir, start: junctionAt(k) - TURN_LEAD, len: turnRadius(k, dir) * Math.PI / 2 };
      }
      function turnKappa(s) {
        var k = Math.max(0, Math.round((s - J_FIRST) / J_EVERY));
        for (var i = Math.max(0, k - 1); i <= k + 1; i++) {
          if (!isMajor(i)) continue;
          var t = turnAt(i);
          if (t && s >= t.start && s < t.start + t.len) return t.dir * Math.PI / 2 / t.len;
        }
        return 0;
      }
      function turnTerm(s) { var q = turnKappa(s); return q > 0 ? 1 : (q < 0 ? -1 : 0); }  // -1 while turning left, 1 while turning right, otherwise 0
      function kappaAt(s) { return curveAt(s) * KAPPA + turnKappa(s); }
      function hash(a) { var v = Math.sin(a * 127.1 + 11.3) * 43758.5453; return v - Math.floor(v); }
      function say(text, secs) { g.note = text; g.noteT = secs || 2.5; }
      // ---- Sound. Everything is made on the spot by the browser's tone generator: chimes when a
      // system switches on or off, beeping alerts, and the click of the turn signal. No engine noise.
      // A browser only allows sound to start after you have touched the page, so it is switched on
      // by your first tap or key press in the game.
      var sound = null;
      function startSound() {
        if (!set.sound) return;
        try {
          if (!sound) {
            var AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            var ac = new AC(), master = ac.createGain();
            master.gain.value = 1; master.connect(ac.destination);
            sound = { ac: ac, master: master, beepT: 0, tickT: 0, notes: 0 };
          }
          sound.master.gain.value = 1;
          if (sound.ac.state === "suspended") sound.ac.resume();
        } catch (e) { sound = null; }
      }
      function note(freq, after, secs, kind, loud) {           // one short note, starting "after" seconds from now
        if (!sound || !set.sound) return;
        try {
          var ac = sound.ac, o = ac.createOscillator(), v = ac.createGain(), t0 = ac.currentTime + after;
          sound.notes++;
          o.type = kind || "sine"; o.frequency.value = freq;
          v.gain.setValueAtTime(0.0001, t0); v.gain.exponentialRampToValueAtTime(loud || 0.14, t0 + 0.015); v.gain.exponentialRampToValueAtTime(0.0001, t0 + secs);
          o.connect(v); v.connect(sound.master); o.start(t0); o.stop(t0 + secs + 0.03);
        } catch (e) {}
      }
      var played = {};                                       // how many times each sound has been asked for (used when testing)
      function chime(kind) {
        played[kind] = (played[kind] || 0) + 1;
        if (kind === "on") { note(660, 0, 0.16); note(880, 0.13, 0.22); }                 // a system switched on
        else if (kind === "off") { note(660, 0, 0.16); note(440, 0.13, 0.24); }           // a system switched off
        else if (kind === "confirm") { note(988, 0, 0.1); note(1319, 0.09, 0.2); }        // you confirmed something
        else if (kind === "warn") { note(740, 0, 0.09, "triangle"); note(740, 0.16, 0.09, "triangle"); }   // a gentle warning
        else if (kind === "alarm") { for (var ai = 0; ai < 6; ai++) note(1480, ai * 0.17, 0.1, "square", 0.12); }      // emergency lane departure: a run of sharp beeps
        else if (kind === "green") { note(1047, 0, 0.2, "sine", 0.16); note(1568, 0.17, 0.34, "sine", 0.16); }   // the light has gone green
        else if (kind === "flash") { note(2100, 0, 0.03, "square", 0.1); note(3100, 0.014, 0.025, "square", 0.06); }      // the stalk pulled to flash the high beams: a sharp click
        else if (kind === "unflash") { note(1350, 0, 0.035, "square", 0.08); }               // and let go: a duller click back
        else if (kind === "over") { note(196, 0, 0.3, "sawtooth", 0.16); note(131, 0.26, 0.5, "sawtooth", 0.16); }   // game over
      }
      // The horn: "beeeep". Like a real car's, it is two harsh notes a third apart (a low horn and a
      // high one sounding together), it starts at once, stays level for as long as you hold it, and
      // stops dead. A quick tap still gives a beep of just over half a second.
      var hornS = null, HORN_MIN = 0.55, hornTail = 0;      // hornTail: when the last beep finishes, so that quick taps follow on and do not pile up
      function hornOn() {
        played.horn = (played.horn || 0) + 1;
        if (!sound || !set.sound || hornS) return;
        try {
          var ac = sound.ac, t0 = Math.max(ac.currentTime, hornTail), v = ac.createGain(), tone = ac.createBiquadFilter(), edge = ac.createBiquadFilter();
          tone.type = "lowpass"; tone.frequency.value = 3400; tone.Q.value = 0.7;        // takes the fizz off the top
          edge.type = "peaking"; edge.frequency.value = 2300; edge.Q.value = 1.1; edge.gain.value = 7;      // the nasal, brassy part that makes it a horn
          v.gain.setValueAtTime(0.0001, t0); v.gain.exponentialRampToValueAtTime(0.085, t0 + 0.02);
          var os = [[406, "sawtooth"], [409, "square"], [508, "sawtooth"], [512, "square"]].map(function (q) {      // each horn is two voices slightly out of tune, which gives the buzz
            var o = ac.createOscillator(); o.type = q[1]; o.frequency.value = q[0]; o.connect(edge); o.start(t0); return o;
          });
          edge.connect(tone); tone.connect(v); v.connect(sound.master);
          hornS = { os: os, v: v, t0: t0 };
        } catch (e) { hornS = null; }
      }
      function hornOff(now) {
        var h = hornS; if (!h) return;
        hornS = null;
        try {
          var ac = sound.ac, t1 = now ? ac.currentTime : Math.max(ac.currentTime, h.t0 + HORN_MIN);
          h.v.gain.cancelScheduledValues(t1); h.v.gain.setValueAtTime(0.085, t1); h.v.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.05);
          h.os.forEach(function (o) { o.stop(t1 + 0.08); }); hornTail = t1 + 0.06;
        } catch (e) {}
      }
      function soundStep(dt) {                                // called every frame: alert beeps and signal ticks
        if (!sound) return;
        try {
          var quiet = g.menu || g.over || g.done || !set.sound;
          if (quiet) return;
          if (g.aeb || g.takeOver) {                           // emergency: fast, sharp beeps for as long as it lasts
            sound.beepT -= dt;
            if (sound.beepT <= 0) { note(1480, 0, 0.11, "square", 0.12); sound.beepT = 0.22; }
          } else sound.beepT = 0;
          if (g.signal || hazardOn()) {                        // the turn signal clicks
            sound.tickT -= dt;
            if (sound.tickT <= 0) { note(1900, 0, 0.025, "square", 0.035); sound.tickT = 0.35; }
          } else sound.tickT = 0;
        } catch (e) {}
      }
      function quietWhenHidden() { if (sound) { try { if (document.hidden) sound.ac.suspend(); else if (set.sound) sound.ac.resume(); } catch (e) {} } }
      document.addEventListener("visibilitychange", quietWhenHidden);
      // Minors: small faults, as in a driving test, counted in four areas:
      //   no turn signal:       turning, or changing lane, without the turn signal on that side
      //   lane change too close: changing lane with a car less than a Gap 2 distance ahead or behind in that lane
      //   lane departure:       each time lane departure has to warn you or steer you back
      //   emergency braking:    each time the car has to brake by itself to avoid a crash
      // The tenth minor ends the drive. Minors cost no coins. (Three in one area used to end the drive
      // too; with four areas that made a tenth minor impossible, so that rule is off: SAME_LIMIT = 0.)
      var MINOR_LIMIT = 10, SAME_LIMIT = 0;
      var NO_SIGNAL = "no turn signal", TOO_CLOSE = "lane change too close", DEPARTED = "lane departure", EMERGENCY = "emergency braking", ELK = "emergency lane departure", NO_LIGHTS = "no headlights", AUTO_LUX = 300, AUTO_VIS = 250;
      function departSpeed() { return (mph() ? 30 * MILE : 50) / KMH - 0.02; }      // lane departure works from 50 km/h, or 30 mph
      function gap2() { return Math.max(8, Math.abs(g.v) * (0.6 + 0.3 * 2)); }      // the distance Gap 2 keeps at this speed, in metres
      function minorList() {                                // the minors so far, by kind: "2 \u00d7 turn without a signal, 1 \u00d7 ..."
        var out = [];
        for (var why in g.minorKinds) out.push(g.minorKinds[why] + " \u00d7 " + why);
        return out.join(", ");
      }
      // ---- Headlights
      // How bright it is outside, in lux: full sun about 60,000, a rainy day a few thousand, sunrise
      // about 400, night about 1. A cloudburst or a bank of dense fog makes the day very dark.
      function lux() {
        var base = bank.time === "night" ? 1 : (bank.time === "dusk" ? 400 : 60000), k = 1, day = bank.time === "day";
        g.glare = 0; g.vis = 20000;                          // g.vis: how far you can see right now, in metres
        if (bank.weather === "rain") { var heavy = zoneAmount(g.s, "rain"); k = (day ? 1 / 15 : 0.3) * Math.pow(0.06, heavy); g.glare = heavy; g.vis = 1000 * Math.pow(0.1, heavy); }      // ordinary rain: 1 km; the heart of a cloudburst: 100 m
        else if (bank.weather === "fog") {
          var sight = g.fogVis * Math.exp(0.3 * Math.sin(g.s / 95 + Math.sin(g.s / 41) * 1.3)), clear = clamp(Math.log(sight / 200) / Math.log(25), 0, 1), inBank = zoneAmount(g.s, "fog");
          k = (day ? 0.025 + 0.14 * clear : 0.3 + 0.35 * clear) * Math.pow(0.12, inBank); g.glare = Math.max(inBank, 1 - clear);
          g.vis = sight * Math.pow(30 / sight, inBank);      // down to 30 m in the heart of a fog bank
        }
        return base * k;
      }
      // When you must have your headlights on: at night, and in rain or fog once you can see no
      // further than 250 m. (Ordinary rain, and thin fog that is clear for a kilometre, do not need them.)
      function lightsNeeded() { return night() || ((bank.weather === "rain" || bank.weather === "fog") && g.vis <= AUTO_VIS); }
      function setLights(v) {
        if (v === "off" && ahbLocked()) { say("Headlights stay on auto or front while " + (selfDriving() ? "Self-driving" : "lane centring") + " is steering", 2.8); chime("warn"); return; }
        if (set.lights === v) return;
        set.lights = v; saveSettings(); chime("confirm");
        say(v === "off" ? "Headlights off" : (v === "auto" ? "Headlights: auto" : (set.hbMode === "manual" && !ahbLocked() ? "Headlights on: manual high beam " + (set.hbOn ? "on" : "off") : "Headlights on")), v === "on" && set.hbMode === "manual" ? 2.2 : 1.5);
      }
      // While the car is steering itself (Self-driving, or lane centring; ACC alone does not count),
      // auto high beam is locked on: the car needs to see as far as it can. Your own choice comes back
      // when you steer again. The headlight switch cannot be off then either: only auto or front.
      function ahbLocked() { return !!g.centring || (selfDriving() && !!g.acc && !g.overridden); }
      function ahbOn() { return set.ahb || ahbLocked(); }
      // Manual high beam: only with the headlight switch on front, and never while the car is steering itself.
      var HOLD_MS = 2000;
      function manualBeam() { return set.hbMode === "manual" && set.lights === "on" && !ahbLocked(); }
      function ahbPress() { if (!g.ahbHold) g.ahbHold = { at: Date.now(), done: false }; }
      function ahbRelease() { var h = g.ahbHold; g.ahbHold = null; if (h && !h.done) toggleAhb(); }      // let go before the two seconds: a tap
      function ahbHoldStep() {
        var h = g.ahbHold; if (!h || h.done || Date.now() - h.at < HOLD_MS) return;
        h.done = true;                                       // held for two seconds: letting go now does nothing more
        if (ahbLocked()) { say("Auto high beam stays on while " + (selfDriving() ? "Self-driving" : "lane centring") + " is steering", 2.6); chime("warn"); return; }
        if (set.lights !== "on") { say("Manual high beam: turn the headlight switch to front first", 2.8); chime("warn"); return; }
        if (set.hbMode === "manual") { set.hbMode = "auto"; chime("confirm"); say("Auto high beam" + (set.ahb ? "" : " (switched off: tap to turn it on)"), 2.4); }
        else { set.hbMode = "manual"; set.hbOn = true; chime("on"); say("Manual high beam: on. Tap for off, hold for auto", 2.8); }
        saveSettings();
      }
      function toggleAhb() {
        if (manualBeam()) { set.hbOn = !set.hbOn; saveSettings(); chime(set.hbOn ? "on" : "off"); say(set.hbOn ? "High beam on" : "High beam off", 1.5); return; }
        if (ahbLocked()) { say("Auto high beam stays on while " + (selfDriving() ? "Self-driving" : "lane centring") + " is steering", 2.6); chime("warn"); return; }
        set.ahb = !set.ahb; saveSettings(); chime(set.ahb ? "on" : "off"); say(set.ahb ? "Auto high beam on" : "Auto high beam off", 1.5);
      }
      function lightsStep(dt) {
        var lx = lux(), v = Math.abs(g.v); g.lux = lx;
        if (set.lights === "off" && ahbLocked()) { set.lights = "auto"; saveSettings(); }      // the car is steering itself: the switch moves from off to auto, and off is not offered
        // Auto: on as soon as it is darker than 300 lux, or you can see less than 250 m. Off again once
        // it has been brighter than 350 lux, with more than 300 m of sight, for two seconds.
        var dim = lx < AUTO_LUX || g.vis < AUTO_VIS;
        if (g.autoOn === undefined || dim) { g.autoOn = dim; g.autoWait = 0; }
        else if (g.autoOn && lx > AUTO_LUX + 50 && g.vis > AUTO_VIS + 50) { g.autoWait += dt; if (g.autoWait > 2) g.autoOn = false; }
        else g.autoWait = 0;
        g.lightsOn = set.lights === "on" || (set.lights === "auto" && g.autoOn);
        ahbHoldStep();
        // Manual high beam belongs to the front position of the switch, and is remembered for it: on
        // auto it is always auto high beam, off is off, and back on front it is as you left it.
        // Shift+B flashes the high beams, every pixel lit, for as long as it is held (in any position).
        g.flashT = Math.max(0, (g.flashT || 0) - dt); var wasFlash = !!g.flashing; g.flashing = !!g.flashHeld || g.flashT > 0;
        if (g.flashing !== wasFlash) { chime(g.flashing ? "flash" : "unflash"); if (g.flashing) flashAsk(); }
        // Auto high beam with multi-beam LED headlamps: in the dark, from 30 km/h, and not in thick fog
        // or a cloudburst (the light would only bounce back at you). Traffic does not matter: the
        // lamp dims the pixels that would shine on another car (see drive-3d.js), so the rest stays on.
        // Manual high beam: on or off as you set it. The pixels round other cars are dimmed there too.
        var man = manualBeam(), want = man ? !!set.hbOn : ahbOn() && g.lightsOn && lx < 50 && v > (g.highOn ? 6.5 : 8.3) && g.glare < 0.5;
        if (!want) { g.highOn = false; g.highT = 0; } else { g.highT += dt; if (man || g.highT > 0.8) g.highOn = true; }
        if (g.flashing) g.highOn = true;
        g.highK += ((g.highOn ? 1 : 0) - g.highK) * Math.min(1, dt * (g.flashing ? 16 : 5));
        // No headlights when you need them: one minor as you set off, and one more every 200 m until they are on.
        if (lightsNeeded() && !g.lightsOn) {
          if (v > 0.3 && !g.over && !g.done) {
            g.darkRun += v * dt;
            if (g.darkRun >= 200) {
              g.darkRun -= 200; addMinor(NO_LIGHTS);
              if (!g.lightTold && !g.over) { g.lightTold = true; g.lightTell = 3.3; }
            }
          }
        } else g.darkRun = 0;
        if (g.lightTell > 0) {
          g.lightTell -= dt;
          if (g.lightTell <= 0 && !g.over && !g.lightsOn && lightsNeeded()) say(set.lights === "auto" ? "Too bright and too clear for auto headlights: turn the switch to front" : "Turn the headlight switch to auto or front", 3.4);
        }
      }
      function addMinor(why) {
        if (g.blown) return;                                // with burst tyres the car is out of your hands: nothing it does then counts against you
        g.minors++; g.minorKinds[why] = (g.minorKinds[why] || 0) + 1;
        if (g.free) { say("Minor: " + why, 2.6); chime("warn"); return; }      // a free ride has no limit on minors and keeps no count
        if (SAME_LIMIT && g.minorKinds[why] >= SAME_LIMIT) { gameOver("Three minors in the same area: " + why); return; }
        if (g.minors >= MINOR_LIMIT) { gameOver("Ten minors. The last one: " + why); return; }
        say("Minor " + g.minors + " of " + MINOR_LIMIT + ": " + why + (SAME_LIMIT && g.minorKinds[why] === SAME_LIMIT - 1 ? " (once more fails)" : ""), 3.2); chime("warn");
      }
      // Any crash or traffic violation ends the drive at once. Tap to try the level again.
      function gameOver(why) {
        if (g.over || g.done) return;
        if (g.blown) { blowRest(); return; }                  // whatever the car hits while it slides, it stops there and you get the choice
        g.over = why; g.overAt = Date.now(); g.acc = false; g.hazard = false;
        chime("over");
        pointers = {}; g.steer = 0; g.pedalGo = false; g.pedalBrake = false;
      }
      function begin() {
        if (g.started) return;
        g.started = true; api.start();
        if (bank.weather === "fog") g.fogTell = 2;            // a moment after setting off, say what kind of fog it is today
      }

      // ---- Junctions and traffic lights
      // Every second junction is a major one, where you can turn. Arrows painted on the road show
      // what each lane may do there. At an ordinary junction one light covers every lane.
      function junctionAt(k) { return J_FIRST + k * J_EVERY + (hash(k) - 0.5) * 120; }
      // No two junctions are alike. Each one is made up from these parts, picked by its number
      // and the level, so the same level always has the same junctions:
      //   cross:  the side road is two-way, or one-way to the right ("east") or to the left ("west")
      //   half:   how wide the side road is (it has more lanes at some junctions than others)
      //   left, right: at a major junction, whether there is a turn-only lane on that side. You
      //           cannot turn the wrong way into a one-way street, so that side has no turn lane.
      //   lights: "arrows" has a light for each lane, with its own green arrow for turning left.
      //           "shared" has one light for all lanes: turning left on green, you give way to
      //           the traffic coming towards you.
      //   zebra:  a zebra crossing in front of your stop line.
      var jnCache = {}, DOUBLE_RIGHT = 0.6;                  // the share of junctions between two major streets that have two right-turn lanes
      function jn(k) {
        if (jnCache[k]) return jnCache[k];
        var major = k % 2 === 1, r1 = hash(k * 5.7 + n * 1.3 + 2), r2 = hash(k * 9.1 + n * 2.9 + 5), r3 = hash(k * 3.9 + n * 4.1 + 8), r4 = hash(k * 7.3 + n * 0.7 + 1);
        var j = { major: major, cross: r1 < 0.08 ? "east" : (r1 < 0.16 ? "west" : "two"), left: false, right: false, lights: "shared" };
        if (major) {
          j.half = 15; j.back = 15;
          var sd = sidesOf(k); j.left = sd.left; j.right = sd.right;
          // The lane arrows. -1 left only, 0 straight on, 1 right only, -2 straight or left, 2 straight or right.
          // 3 means the only lane: it may go any way the junction offers.
          var nb = lanesAfter(k - 2), r5 = hash(k * 6.1 + n * 2.3 + 12);
          if (nb === 1) j.arr = [j.left && j.right ? 3 : (j.left ? -2 : 2)];
          else {
            j.arr = [];
            for (var al = 0; al < nb; al++) j.arr.push(0);
            if (j.left) j.arr[0] = nb === 2 && !j.right ? (r5 < 0.5 ? -1 : -2) : (r5 > 0.6 ? -2 : -1);
            if (j.right) j.arr[nb - 1] = nb === 2 && !j.left ? (r5 < 0.5 ? 1 : 2) : (r5 < 0.4 ? 2 : 1);
            for (al = lanesAfter(k); al < nb; al++) j.arr[al] = 1;              // lanes the road ahead does not have: right turn only
            // Two lanes turning right side by side: only between major streets. The road you are on
            // has four lanes your way, and the road you turn into has three or four.
            if (j.right && nb === 4 && lanesAfter(k) >= 3 && hash(k * 2.7 + n * 3.3 + 21) < DOUBLE_RIGHT) { j.arr[2] = 1; j.arr[3] = 1; }
            var through = false;
            for (al = 0; al < nb; al++) if (permits(j.arr[al], 0)) through = true;
            if (!through) { if (j.arr[0] === -1) j.arr[0] = -2; else j.arr[nb - 1] = 2; }   // some lane has to carry straight on
          }
          // A light for each lane only where every lane goes one way, at about half of those junctions.
          var plain = nb >= 2 && (j.left || j.right);
          for (al = 0; al < nb; al++) if (Math.abs(j.arr[al]) > 1) plain = false;
          j.lights = plain && r4 >= 0.4 ? "arrows" : "shared";   // a light for each lane only where every lane goes one way
        } else { j.arr = [0, 0, 0]; j.half = j.cross === "two" ? (r2 < 0.4 ? 9 : 7) : 5.5; j.back = j.half + 1; }
        j.zebra = hash(k * 2.3 + n * 3.7 + 4) < 0.4;
        if (j.zebra) j.back += 5;                             // the stop line sits before the crossing
        return (jnCache[k] = j);
      }
      function isMajor(k) { return k % 2 === 1; }
      function sidesOf(k) {                                 // which turns major junction k offers
        var r1 = hash(k * 5.7 + n * 1.3 + 2), r3 = hash(k * 3.9 + n * 4.1 + 8), cross = r1 < 0.08 ? "east" : (r1 < 0.16 ? "west" : "two");
        var out = { left: cross !== "east", right: cross !== "west" };
        if (cross === "two" && r3 < 0.5) { if (r3 < 0.25) out.right = false; else out.left = false; }
        return out;
      }
      // Roads have from one to four lanes your way. It can change at a major junction, whether you
      // turn there or go straight on. Where the road ahead has a lane fewer, the right lane has to
      // turn right, so that only happens where there is a right turn.
      var lanesCache = {}, ONE_LANE = 0.58, TWO_LANE = 0.72;      // how often the road after a junction has one lane, or two (as shares of all junctions)
      function lanesAfter(k) {                              // the lanes your way on the road after major junction k (before the first one: k below 1)
        if (k < 1) return n < 1 ? 2 : 1 + Math.floor(hash(n * 3.1 + 9) * 3.99);        // the first level starts on a plain two-lane road
        if (lanesCache[k]) return lanesCache[k];
        var todo = [];
        for (var q = k; q >= 1 && !lanesCache[q]; q -= 2) todo.push(q);
        var before = q >= 1 ? lanesCache[q] : lanesAfter(-1);
        while (todo.length) {
          // A road loses at most one lane at a junction, and only where its right lane can turn off.
          // (It used to lose up to two, which made two lanes turn right into a small street.)
          var m = todo.pop(), h = hash(m * 4.7 + n * 1.9 + 6), want = Math.max(before - 1, h < ONE_LANE ? 1 : (h < TWO_LANE ? 2 : (h < 0.84 ? 3 : 4)));
          if (want < before && !sidesOf(m).right) want = before;
          before = lanesCache[m] = want;
        }
        return lanesCache[k];
      }
      // The lanes coming the other way: one fewer, the same, or one more than yours. So a road has from 2 to 8 lanes in all.
      function resSeg(k) { return k >= 1 && lanesAfter(k) === 1 && hash(k * 3.31 + n * 1.7) < 0.8; }     // a residential street: one lane each way
      function oppAfter(k) { if (resSeg(k)) return 1; var h = hash(Math.max(k, -1) * 8.9 + n * 5.3 + 14); return clamp(lanesAfter(k) + (h < 0.3 ? -1 : (h < 0.7 ? 0 : 1)), 1, 4); }
      function segmentAt(s) {                               // the major junction behind this point (below 1: none yet)
        var k = Math.floor((s - J_FIRST) / J_EVERY) + 1;
        while (k >= 1 && (!isMajor(k) || junctionAt(k) + 2.6 > s)) k--;
        return k;
      }
      function lanesAt(s) { return lanesAfter(segmentAt(s)); }
      function oppAt(s) { return oppAfter(segmentAt(s)); }
      function roadHalfAt(s) { return rhOf(lanesAt(s)); }
      function leftEdgeAt(s) { return oneWayAt(s) ? CENTRE : leftOf(oppAt(s)); }
      function laneCode(k, lane) { var a = jn(k).arr; return a[Math.min(lane, a.length - 1)]; }
      function permits(code, want) { return code === 3 || (want === 0 ? (code === 0 || Math.abs(code) === 2) : (code === want || code === 2 * want)); }
      // The lane nearest to "from" that is allowed to go the way you want at junction k.
      function laneFor(k, want, from) {
        var a = jn(k).arr, best = from, gap = 99;
        for (var l = 0; l < a.length; l++) if (permits(a[l], want) && Math.abs(l - from) < gap) { gap = Math.abs(l - from); best = l; }
        return best;
      }
      function laneHint(k, want) {                          // words for the route line
        var a = jn(k).arr, names = a.length === 4 ? ["left", "second", "third", "right"] : (a.length === 3 ? ["left", "middle", "right"] : ["left", "right"]), ok = [];
        for (var l = 0; l < a.length; l++) if (permits(a[l], want)) ok.push(names[l]);
        return ok.length === a.length ? "any lane" : "the " + ok.join(" or ") + " lane";
      }
      function halfOf(k) { return jn(k).half; }
      function stopBack(k) { return jn(k).back; }
      // Which way a lane takes you at junction k: -1 turn left, 0 straight on, 1 turn right.
      // In a lane with two arrows the car goes straight on unless a turn is asked for: by the route
      // when Self-driving is steering, or by your turn signal when you are.
      function turnOf(k, lane) {
        var c = laneCode(k, lane);
        if (Math.abs(c) < 2) return c;
        var ask = selfDriving() && g.acc && g.centring && !g.free ? wantedAt(k) : g.signal;   // a free ride has no route: your signal decides
        return ask && permits(c, ask) ? ask : 0;
      }
      // Is it safe to turn left across the oncoming lanes at junction k? Not while a car is coming.
      function leftClear(k, secs) {                         // other drivers ask for a longer gap than you need
        // Oncoming cars that a red light is holding do not count: they are slowing to stop at their line.
        var J = junctionAt(k), held = lightForOncoming(k) === "red", theirLine = J + farOf(k);
        for (var i = 0; i < g.onc.length; i++) {
          var c = g.onc[i];
          if (c.gone || c.v <= 0.8 || c.s <= J - 8 || c.s >= J + 16 + c.v * (secs || 4)) continue;
          if (held && c.s - 2.3 > theirLine - 1) continue;
          return false;
        }
        return true;
      }
      // ---- Traffic light timing. Every light runs green, amber, red, and then red and amber
      // together for the 3 seconds before its next green. Whenever the right to go passes from one
      // set of traffic to another, on the same street or over to the side street, there is a
      // 3 second pause between one light turning red and the next turning green: that pause is
      // the red and amber of the light that is about to go.
      //
      // The plan for junction k is how long its whole cycle lasts and, for each set of traffic,
      // the seconds of the cycle when its light is green. Amber follows every green.
      //   ahead: the lanes going straight on (or every lane, where one light serves them all)
      //   turn:  the turn-only lanes, where each lane has its own light
      //   onc:   the cars coming the other way
      //   cross: the side road
      function lightPlan(k) {
        var j = jn(k);
        if (j.plan) return j.plan;
        if (!isMajor(k)) j.plan = { cycle: 25, ahead: [0, 10], turn: [0, 10], onc: [0, 10], cross: [15.5, 19.5] };
        // One light for every lane. The oncoming cars' light turns red a little before yours,
        // which leaves a gap at the end of your green for turning left.
        else if (j.lights === "shared") j.plan = { cycle: 25, ahead: [0, 10], turn: [0, 10], onc: [0, 5.5], cross: [15.5, 19.5] };
        // A light for each lane, with a left turn: every lane goes green together while the
        // oncoming cars wait. After 10 seconds the turn lanes go amber and red, and straight on
        // is the only green until the cycle ends; the oncoming cars go with it.
        else if (j.left) j.plan = { cycle: 35.5, ahead: [0, 20.5], turn: [0, 10], onc: [15.5, 20.5], cross: [26, 30] };
        // A light for each lane, straight on and right only: straight on goes first, the right
        // turn joins it for the last 10 seconds, and both go amber and red together.
        else j.plan = { cycle: 33, ahead: [0, 18], turn: [8, 18], onc: [0, 18], cross: [23.5, 27.5] };
        return j.plan;
      }
      // In North America there is no red and amber together: the light stays red through that
      // pause and then goes straight to green.
      function lightIn(win, m, cycle) {                     // green, amber, red, or "ready": red and amber lit together
        var d = ((m - win[0]) % cycle + cycle) % cycle, len = win[1] - win[0];
        return d < len ? "green" : (d < len + AMBER ? "amber" : (d >= cycle - READY && set.region !== "na" ? "ready" : "red"));
      }
      function lightClock(k) { var p = lightPlan(k); return (g.t + hash(k + 7) * p.cycle) % p.cycle; }
      function streamOf(k, lane) { return isMajor(k) && jn(k).lights === "arrows" && Math.abs(laneCode(k, lane)) === 1 ? "turn" : "ahead"; }
      // What the lamps show, and what it means for driving: red and amber together still means stop.
      function lightShow(k, lane) { var p = lightPlan(k); return lightIn(p[streamOf(k, lane)], lightClock(k), p.cycle); }
      function lightState(k, lane) { var shown = lightShow(k, lane); return shown === "ready" ? "red" : shown; }
      // Cars on the side road. They roll up to their own stop line, wait, set off when their light
      // turns green and are across before yours does. This says how far along the side road car n
      // is, measured from the middle of your road in the direction it is driving, or null when it
      // is out of sight. "edge" is how far the edge of your road is from its middle.
      function crossAlong(k, n, edge) {
        var p = lightPlan(k), t = ((lightClock(k) - p.cross[0]) % p.cycle + p.cycle) % p.cycle, wait = -(edge + 6 + n * 7.5);
        if (t > p.cycle - 9) { var u = (p.cycle - t - 2) / 7; return u <= 0 ? wait : wait - 60 * u * u; }      // rolling up to the line, then waiting
        var gone = t < 3.5 ? 1.6 * t * t : 19.6 + 11.2 * (t - 3.5);
        return wait + gone > 70 ? null : wait + gone;
      }
      function nearJunction(s, extra) {
        var k = Math.max(0, Math.round((s - J_FIRST) / J_EVERY));
        for (var j = Math.max(0, k - 1); j <= k + 1; j++) if (Math.abs(s - junctionAt(j)) < halfOf(j) + extra) return true;
        return false;
      }
      // Inside a major junction the ground is drawn as one fixed piece (see part 4), from just
      // before the corner to where the road carries on: straight ahead, or round the turn.
      function majorZone(s) {
        var k = Math.max(0, Math.round((s - J_FIRST) / J_EVERY));
        for (var j = Math.max(0, k - 1); j <= k + 1; j++) {
          if (!isMajor(j)) continue;
          var Jm = junctionAt(j);
          if (s <= Jm - TURN_LEAD - 0.5) continue;
          var t = turnAt(j), G = crossGeo(j);
          if (s < (t ? t.start + t.len + 0.5 : Jm + Math.max(G.e2, G.w2) + 5.5)) return true;
        }
        return false;
      }
      // Broken road. Every 30 m of road has, or has not, one worn spot: a pothole, a crack or a
      // patch of newer tarmac. Which one, and where, depends only on how far along the road it is,
      // so the road is the same in every place. Junctions are kept whole.
      function wornSpot(dc) {
        var dr = hash(dc * 3.1 + 0.7);
        if (dr > 0.56) return null;
        var ds = dc * 30 + 5 + hash(dc * 5.3) * 18;
        if (majorZone(ds - 3) || majorZone(ds + 7) || nearJunction(ds, 9) || nearJunction(ds + 5, 9)) return null;
        var dl = leftEdgeAt(ds) + 1.3;
        return { kind: dr < 0.2 ? "hole" : (dr < 0.4 ? "crack" : "patch"), s: ds, x: dl + hash(dc * 7.9) * (roadHalfAt(ds) - 1.3 - dl), r: 0.36 + hash(dc * 2.3) * 0.38 };
      }
      // ---- Bad stretches. Now and then the road is more than the car's cameras can cope with:
      // a burst of heavy rain, a bank of thick fog, or lane lines worn almost away. Anything that
      // steers the car for you (lane centring, and so Self-driving) hands the wheel back there with
      // a take-over alarm. Plain ACC carries on. Each one sits in the middle of a road, well clear
      // of the junctions at either end.
      var ZONE_SAYS = { rain: "Heavy rain: the cameras cannot see the lines", fog: "Thick fog: the cameras cannot see the road", lines: "Lane lines too worn to follow" };
      var ZONE_OVER = { rain: "The heavy rain has passed", fog: "Out of the thick fog", lines: "The lane lines are clear again" };
      var zones = {}, FOG_BANKS = 450;                       // fog banks (and their take-over alarm) come only when you can see less than this many metres
      function zoneOf(k) {
        // Remembered for this weather only. The road is already on show behind the page where you choose the weather, so
        // without this a cloudburst worked out for the last drive's rain stayed on the road after you had picked Clear.
        var id = bank.weather + k;
        if (zones[id] !== undefined) return zones[id];
        var h = hash(k * 4.7 + n * 2.9 + 11.1), kind = "";
        if (bank.weather === "rain" && h < 0.2) kind = "rain";
        else if (bank.weather === "fog" && h < 0.27 && g.fogVis < FOG_BANKS) kind = "fog";      // only a thick day has banks of dense fog
        else if (h > 0.93 && !residentialAt(junctionAt(k) + 200)) kind = "lines";
        var from = junctionAt(k) + 125 + hash(k * 1.9 + 5) * 40, to = junctionAt(k + 1) - 140;
        return (zones[id] = kind && k >= 0 && to - from > 90 ? { k: k, kind: kind, from: from, to: to } : null);
      }
      function zoneNear(s) {                                 // the bad stretch on this road, if it has one
        if (g.noZones) return null;
        var k = Math.floor((s - J_FIRST) / J_EVERY);
        for (var i = k - 1; i <= k + 1; i++) { if (i < 0) continue; var z = zoneOf(i); if (z && s > z.from - 260 && s < z.to + 120) return z; }
        return null;
      }
      function badZoneAt(s) { var z = zoneNear(s); return z && s >= z.from && s <= z.to ? z : null; }
      // How far into a bad stretch this point is, for the picture: 0 well outside, 1 inside. Fog
      // and rain build up over the last stretch before it, so you see it coming and drive into it.
      function zoneAmount(s, kind) {
        var z = zoneNear(s);
        if (!z || z.kind !== kind) return 0;
        var lead = kind === "lines" ? 25 : 110, tail = kind === "lines" ? 25 : 70;
        return clamp(Math.min((s - (z.from - lead)) / lead, (z.to + tail - s) / tail), 0, 1);
      }
      var WHEEL_OUT = 0.92, AXLE_FRONT = 1.5, AXLE_BACK = -1.55;      // where the wheels are, from the middle of the car
      function wheelOver(w, x) { return Math.abs(x - WHEEL_OUT - w.x) < w.r + 0.16 ? -1 : (Math.abs(x + WHEEL_OUT - w.x) < w.r + 0.16 ? 1 : 0); }   // which wheel meets this hole: -1 left, 1 right, 0 neither
      // A wheel dropping into a pothole: a soft "bong" from the front wheel, a "bang" from the back
      // one, and the car dips towards that side. The faster you hit it, the harder the knock.
      function roughRoad(was, dt) {
        if (g.tilt === undefined) { g.tilt = 0; g.tiltV = 0; }
        if (!g.holesHit) g.holesHit = 0;
        if (g.s > was && !g.noHoles) {            // (noHoles: a switch for the tests)
          for (var dc = Math.floor((was - 3) / 30); dc <= Math.floor((g.s + 3) / 30); dc++) {
            var w = wornSpot(dc);
            if (!w || w.kind !== "hole") continue;
            for (var axle = 0; axle < 2; axle++) {
              var off = axle ? AXLE_BACK : AXLE_FRONT;
              if (was + off >= w.s || g.s + off < w.s) continue;
              var side = wheelOver(w, g.x);
              if (!side) continue;
              // The faster the car, the louder the knock. The tilt goes the other way: at speed the
              // wheel skips across the hole instead of dropping into it, so the car tips less.
              var kmh = Math.abs(g.v) * KMH, loud = clamp(kmh / 110, 0.08, 1), tip = clamp(1.15 - kmh / 150, 0.45, 1.1);
              g.tiltV += side * (axle ? 0.9 : 1.3) * tip;
              if (axle) note(72, 0, 0.22, "triangle", 0.04 + 0.22 * loud); else note(104, 0, 0.17, "sine", 0.05 + 0.25 * loud);
              played.pothole = (played.pothole || 0) + 1; g.holesHit++; g.holeV = Math.abs(g.v); g.holeTip = tip; g.holeLoud = loud;
              // At 80 km/h (50 mph) or more the tyre does not survive it.
              if (kmh >= BLOW_KMH - 0.05 && !g.blown && !g.over && !g.done) blowOut(side, kmh);
            }
          }
        }
        var lean = g.blown ? g.blown.side * 0.045 : 0;                               // on a flat tyre the car sits down on that corner
        g.tiltV += (-170 * (g.tilt - lean) - 15 * g.tiltV) * dt; g.tilt += g.tiltV * dt;      // the springs bring it level again
      }
      // A blowout. The tyres burst with a bang and the car spins round and round, like a pigeon
      // circling. Thin white smoke pours off the tyres, and the car slides away in whatever
      // direction it happens to be thrown: across the road, onto the grass, anywhere. When it has
      // come to rest you choose: pay 800 coins to have it fixed and drive on, or end the drive.
      var BLOW_KMH = 80, FIX_COST = 800;
      var FIX = [{ what: "fix", x: 30, y: 168, w: 260, h: 36 }, { what: "end", x: 30, y: 212, w: 260, h: 32 }];
      function blowOut(side, kmh) {
        var way = Math.random() < 0.5 ? -1 : 1, throwTo = (0.35 + Math.random() * 0.8) * (Math.random() < 0.5 ? -1 : 1);   // which way it spins, and the angle it is thrown at (radians from straight on)
        g.blown = { t: 0, side: side, way: way, turns: 1.5 + Math.random() * 1.5, slide: throwTo, v0: Math.max(8, Math.abs(g.v)), spin: 0, ask: false, rest: 0,
          why: "Tyre blowout: you hit a pothole at " + shown(kmh / KMH) + " " + unitName() };
        g.acc = false; g.overridden = false; g.hold = false; syncCentring(); g.hazard = true;
        note(55, 0, 0.6, "sawtooth", 0.5); note(38, 0.02, 0.9, "square", 0.3); note(900, 0.05, 1.6, "sawtooth", 0.05);
        note(1400, 0.3, 1.5, "sawtooth", 0.04); note(1250, 0.9, 1.3, "sawtooth", 0.035);      // tyres howling as it spins
        say("Tyre blowout!", 3.4);
      }
      function blowRest() {                                 // the car has stopped (or hit something): time to choose
        if (!g.blown || g.blown.ask) return;
        g.blown.ask = true; g.v = 0; pointers = {}; g.steer = 0; g.pedalGo = false; g.pedalBrake = false; g.note = ""; g.noteT = 0;
        chime("warn");
      }
      function blowFix() {                                  // 800 coins: new tyres, and the car is put back in the nearest lane, standing still
        if (bank.coins < FIX_COST) { chime("warn"); return; }
        bank.coins -= FIX_COST; saveBank();
        var lane = clamp(Math.round((g.x - LANES[0]) / LANE_W), 0, lanesAt(g.s) - 1);
        g.blown = null; g.x = LANES[lane]; g.lane = lane; g.laneFrom = -1; g.wasLane = lane; g.v = 0; g.bodyYaw = 0; g.wheelAng = 0; g.tilt = 0; g.tiltV = 0;
        g.hazard = false; g.signal = 0; g.lcWait = null; g.lcRed = null; g.lcAim = null; g.overCentre = false; g.offRoad = false; g.overT = -8; g.departBack = null; g.elk = null; g.laneGlow = null; g.turning = null;
        g.cars = g.cars.filter(function (c) { return Math.abs(c.s - g.s) > 22; });      // nobody is parked on top of you when you set off
        chime("confirm"); say("Tyres fixed: " + FIX_COST + " coins paid", 3);
      }
      function blowTap(pos) {                               // pos is measured in the road picture
        for (var i = 0; i < FIX.length; i++) {
          var b = FIX[i];
          if (pos.x < b.x || pos.x > b.x + b.w || pos.y < b.y || pos.y > b.y + b.h) continue;
          if (b.what === "fix") blowFix();
          else { var why = g.blown.why; g.blown = null; gameOver(why); }
        }
      }
      function blowAsk(ctx) {
        var col = api.col, can = bank.coins >= FIX_COST;
        ctx.globalAlpha = 0.5; ctx.fillStyle = "#000000"; ctx.fillRect(-MID.x, 0, VW, VIEW_H); ctx.globalAlpha = 1;
        api.big(ctx, "Tyre blowout", DW / 2, 96, "signal");
        notePlate(ctx, g.blown.why.replace("Tyre blowout: you", "You"), DW / 2, 124, "ink");
        coins(ctx, DW / 2 + 30, 141);
        ctx.globalAlpha = can ? 1 : 0.5;
        mBox(ctx, FIX[0], can ? "Fix it: pay " + FIX_COST + " coins and drive on" : "Fixing it costs " + FIX_COST + " coins", can ? "go" : "line", true);
        ctx.globalAlpha = 1;
        mBox(ctx, FIX[1], "End the drive", "line", false);
        ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
      }
      // The next pothole that a wheel would meet, keeping to the middle of lane "lane". Self-driving looks for these.
      function holeAhead(lane) {
        for (var dc = Math.floor((g.s - 3) / 30); dc * 30 < g.s + 190; dc++) {
          var w = wornSpot(dc);
          if (w && w.kind === "hole" && w.s > g.s + AXLE_BACK && wheelOver(w, LANES[lane])) return { s: w.s, dist: w.s - AXLE_FRONT - g.s };
        }
        return null;
      }
      function nextLight(s, lane) {                         // the next stop line at or ahead of this point, and the light for that lane
        var k = Math.max(0, Math.floor((s - J_FIRST) / J_EVERY) - 1);
        while (junctionAt(k) - stopBack(k) < s) k++;
        var shown = lightShow(k, lane === undefined ? 1 : lane);
        return { k: k, major: isMajor(k), stop: junctionAt(k) - stopBack(k), state: shown === "ready" ? "red" : shown, show: shown };
      }
      // The light the oncoming cars see.
      function lightForOncoming(k) { var p = lightPlan(k), shown = lightIn(p.onc, lightClock(k), p.cycle); return shown === "ready" ? "red" : shown; }
      function junctionClose(s, before, after) {            // is the middle of a junction less than "before" metres ahead, or less than "after" behind?
        var k = Math.max(0, Math.round((s - J_FIRST) / J_EVERY));
        for (var i = Math.max(0, k - 1); i <= k + 1; i++) { var d = junctionAt(i) - s; if (d < before && d > -after) return true; }
        return false;
      }
      function inJunction(s) {
        var k = Math.max(0, Math.round((s - J_FIRST) / J_EVERY));
        for (var i = Math.max(0, k - 1); i <= k + 1; i++) if (Math.abs(s - junctionAt(i)) < halfOf(i)) return true;
        return false;
      }
      function majorCrossed(from, to) {                     // which major junction did this move enter (the point where a turn begins)? -1 for none
        var k = Math.max(0, Math.round((to - J_FIRST) / J_EVERY));
        for (var i = Math.max(0, k - 1); i <= k + 1; i++) if (isMajor(i) && from < junctionAt(i) - TURN_LEAD && to >= junctionAt(i) - TURN_LEAD) return i;
        return -1;
      }
      // The route: which way to go at each major junction. -1 left, 0 straight on, 1 right.
      // The first one of every level is always a turn, so every level asks you to turn at least once.
      var wantForce = {};                                   // only used while testing
      function wantedAt(k) {
        if (wantForce[k] !== undefined) return wantForce[k];
        var j = jn(k), ways = [];                           // only the turns this junction offers
        if (j.left) ways.push(-1);
        if (j.right) ways.push(1);
        if (k === 1) return ways[Math.floor(hash(n * 7 + 1) * ways.length)];
        var h = hash(k * 3.3 + n);
        return h < 0.7 ? ways[Math.floor(h / 0.7 * ways.length)] : 0;
      }
      function nextMajor(s) {
        var k = nextLight(s).k;
        while (!isMajor(k)) k++;
        return { k: k, stop: junctionAt(k) - stopBack(k), want: wantedAt(k) };
      }
      // Speed limits: every road (the stretch from one junction to the next) has its own limit, in km/h.
      // Turning or passing a junction puts you on a new road with its own limit.
      // The speed unit is a setting: km/h or mph. Inside the game every speed is in metres per
      // second. These turn one into the number you see, in the unit you chose.
      var MILE = 1.609344;
      function mph() { return set.unit === "mph"; }
      function shown(v) { return Math.round(Math.abs(v) * KMH / (mph() ? MILE : 1)); }      // a speed, as a whole number in your unit
      function unitName() { return mph() ? "mph" : "km/h"; }
      function far(m) { return mph() ? Math.max(0, Math.round(m * 3.28084 / 50) * 50) + " ft" : Math.max(0, Math.round(m / 10) * 10) + " m"; }
      // Limits are round numbers in whichever unit is in use: 50 to 100 km/h, or 30 to 60 mph.
      var LIMITS = [50, 70, 80, 100], LIMITS_MPH = [30, 45, 50, 60];
      function roadIndex(s) {                               // 0 before the first junction, 1 after it, and so on
        var k = Math.max(0, Math.floor((s - J_FIRST) / J_EVERY) - 1), count = 0;
        for (var i = 0; i <= k + 2; i++) if (junctionAt(i) <= s) count = i + 1;
        return count;
      }
      // Residential streets: some of the narrow two-way roads (one lane each way) run between houses
      // and parks. They have no centre line, so lane centring cannot work there, and the limit is the lowest.
      function residentialAt(s) {
        var k = segmentAt(s);
        return resSeg(k) && !oneWayAt(s);
      }
      function limitIndex(s) { if (residentialAt(s)) return 0; return Math.floor(hash(roadIndex(s) * 5.7 + n * 1.3) * LIMITS.length) % LIMITS.length; }
      // Some roads have no limit at all: wide ones (three lanes or more) out in the open country
      // of the hills and the desert, never in the city or on a residential street. About two in
      // five of those. Their sign is the white disc with black stripes across it.
      var NO_LIMIT = 999, freeRoads = {};
      function unlimitedAt(s) {
        var r = roadIndex(s), id = bank.place + r;           // remembered for this place only: the city has none, whatever the last drive was
        if (freeRoads[id] === undefined) freeRoads[id] = r >= 1 && bank.place !== "city" && !residentialAt(s) && lanesAt(s) >= 3 && hash(r * 6.3 + n * 2.1 + 4.4) < 0.4;
        return freeRoads[id];
      }
      function limitAt(s) { return unlimitedAt(s) ? NO_LIMIT : (mph() ? LIMITS_MPH[limitIndex(s)] * MILE : LIMITS[limitIndex(s)]); }      // always in km/h
      function limitShown(s) { return unlimitedAt(s) ? -1 : (mph() ? LIMITS_MPH[limitIndex(s)] : LIMITS[limitIndex(s)]); }           // the number on the sign (-1: no limit)
      // Where the next road begins (the middle of the next junction), and so where the limit may change.
      function nextRoadAt(s) { var k = Math.max(0, Math.floor((s - J_FIRST) / J_EVERY) - 1); while (junctionAt(k) <= s) k++; return junctionAt(k); }
      // Solid lane lines: for the last 90 m before every stop line, and on some stretches in
      // between. No lane changes there. Lane centring refuses; steering across is a violation.
      function solidAt(s) {
        if (nextLight(s).stop - s < 90) return true;
        var block = Math.floor(s / 400), along = s - block * 400;
        return hash(block + 50) < 0.3 && along > 150 && along < 330;
      }

      // ---- Traffic
      function laneFree(lane, s, room, self) {
        for (var i = 0; i < g.cars.length; i++) {
          var c = g.cars[i];
          if (c !== self && (c.lane === lane || c.goLane === lane) && Math.abs(c.s - s) < room) return false;
        }
        return true;
      }
      function placeCar(car, from, to) {
        for (var tries = 0; tries < 20; tries++) {
          var s = g.s + from + Math.random() * (to - from), lane = rand(lanesAt(s));
          if (laneFree(lane, s, 28, car) && !inJunction(s)) {
            car.lane = lane; car.goLane = lane; car.x = LANES[lane]; car.s = s; car.sig = 0; car.sigT = 0; car.sigOff = 0;
            car.turning = 0; car.yaw = 0; car.plan = null;
            car.base = (58 + Math.random() * 38) / KMH; car.v = car.base;
            trafficLook(car);
            car.mood = Math.random() * 20;                  // used for cars that slow down and speed up
            return;
          }
        }
        car.lane = car.goLane = 0; car.x = LANES[0]; car.base = car.v = 20;
        trafficLook(car, 0); car.mood = 0;
        car.s = g.s + to + 80;                              // no room just now: park it far ahead and try later
      }
      function fillTraffic() {                              // match the number of cars to the traffic setting
        var want = clamp(Math.round(BASE_TRAFFIC * DENSITY[set.density].times), 2, 22);
        while (g.cars.length > want) g.cars.pop();
        while (g.cars.length < want) { var car = { s: 1e9, lane: -1, goLane: -1 }; g.cars.push(car); placeCar(car, 45, 430); }
        var other = clamp(Math.round(want * 0.7), 2, 14);       // and about two thirds as many coming the other way
        while (g.onc.length > other) g.onc.pop();
        while (g.onc.length < other) { var oc = { s: 1e9, lane: -1 }; g.onc.push(oc); placeOncoming(oc, 60, 580); }
      }
      if (lanesAt(g.s) === 1) { g.lane = 0; g.x = LANES[0]; }   // a single-lane road: start in its one lane
      if (g.wasLane !== undefined) g.wasLane = nearestLane();
      fillTraffic();

      // ---- Oncoming traffic: it drives down the road towards you, on its own side, and obeys the lights too.
      // Residential streets are quiet: only about one oncoming car in five uses them. The others
      // keep to the bigger roads, so they are never put anywhere that would take them along a
      // residential street on their way to you. While you are on one, they wait out of sight.
      function quietBetween(s) {                            // is any of the road from you to there a residential street?
        for (var at = g.s; at < s; at += 100) if (residentialAt(at)) return true;
        return residentialAt(s);
      }
      function placeOncoming(car, from, to) {
        var local = g.onc.indexOf(car) % 5 === 0;           // one in five may use residential streets
        car.parked = false;
        for (var tries = 0; tries < 20; tries++) {
          var s = g.s + from + Math.random() * (to - from), lane = rand(oppAt(s)), ok = !inJunction(s) && (local || !quietBetween(s));
          for (var i = 0; ok && i < g.onc.length; i++) if (g.onc[i] !== car && g.onc[i].lane === lane && Math.abs(g.onc[i].s - s) < 28) ok = false;
          if (ok) { car.lane = lane; car.s = s; car.base = (55 + Math.random() * 35) / KMH; car.v = car.base; trafficLook(car); car.stopFor = -1; return; }
        }
        car.lane = 0; car.s = g.s + to + 90; car.base = car.v = 20; trafficLook(car, 3); car.stopFor = -1;
        car.parked = !local;                                // no place for it just now: it waits out of sight, and is tried again shortly
        car.parkT = 0.7;
      }
      function farOf(k) { if (!isMajor(k)) return jn(k).half + 2; var G = crossGeo(k); return Math.max(G.e2, G.w2) + 6; }   // where the oncoming cars' stop line is, past the junction's middle
      function oncomingLight(c) {                           // the stop line this car reaches next (it is on the far side of the junction)
        var k = Math.max(0, Math.floor((c.s - J_FIRST) / J_EVERY) + 1);
        while (k > 0 && junctionAt(k) + farOf(k) > c.s - 2.3) k--;
        if (junctionAt(k) + farOf(k) > c.s - 2.3) return null;
        return { k: k, stop: junctionAt(k) + farOf(k), state: lightForOncoming(k) };
      }
      // Is the road one-way at this point ahead? True on a one-way street, and also beyond a corner
      // your way is about to take into one: nothing may come out of there towards you.
      function oneWayAhead(s) {
        if (oneWayAt(s)) return true;
        var nm = nextMajor(g.s - 20);
        return jn(nm.k).cross !== "two" && turnDirAt(nm.k) !== 0 && s > junctionAt(nm.k) - TURN_LEAD;
      }
      function stepOncoming(dt) {
        if (oneWayAt(g.s)) { g.onc.length = 0; return; }       // a one-way street has no oncoming traffic
        if (!g.onc.length) fillTraffic();
        g.onc.forEach(function (c) {
          if (c.parked) {                                      // waiting for a road it may use
            c.gone = true; c.s = g.s + 900; c.v = 0; c.parkT -= dt;
            if (c.parkT <= 0) placeOncoming(c, g.opp ? 480 : 320, g.opp ? 600 : 580);
            return;
          }
          c.gone = oneWayAhead(c.s);
          var room = 999, frontV = c.base;
          g.onc.forEach(function (o) {
            if (o === c || o.lane !== c.lane || o.s >= c.s) return;
            if (c.s - o.s - 4.6 < room) { room = c.s - o.s - 4.6; frontV = o.v; }
          });
          g.cars.forEach(function (t) {                         // a car already turning left across this lane: brake for it
            if (t.turning !== -1 || t.s >= c.s || t.x < OPP_LANES[c.lane] - 3 || t.x > OPP_LANES[c.lane] + 5) return;
            if (c.s - t.s - 5 < room) { room = Math.max(0, c.s - t.s - 5); frontV = 0; }
          });
          var light = oncomingLight(c);
          if (light) {
            var toLine = (c.s - 2.3) - light.stop;
            if (light.state === "green") c.stopFor = -1;
            else if (light.state === "red" || c.stopFor === light.k || toLine > c.v * AMBER * 0.8) { c.stopFor = light.k; if (toLine < room) { room = toLine; frontV = 0; } }
          }
          var folk = crossingAhead(c.s - 2.3, "theirs", OPP_LANES[c.lane]);
          if (folk !== null && folk < room) { room = Math.max(0, folk); frontV = 0; }
          var yours = c.s - g.s - 4.9;                         // you, on their side of the road: the driver brakes for you, as anyone would
          if (yours > 0 && yours < room && Math.abs(OPP_LANES[c.lane] - g.x) < 2) { room = yours; frontV = 0; }
          var closing = Math.max(0, c.v * c.v - frontV * frontV);
          if (room < 5 + c.v * 0.9 + closing / 8) c.v -= clamp(closing / (2 * Math.max(1, room - 3)) + (c.v > frontV ? 1 : 0), 0.5, 9) * dt;
          else c.v += clamp(Math.min(c.base, limitAt(c.s) / KMH) - c.v, -3 * dt, 1.6 * dt);
          c.v = Math.max(0, c.v);
          c.s -= c.v * dt;                                     // towards you
          if (c.s < g.s - 50 || c.s > g.s + 620 || c.lane >= oppAt(c.s)) placeOncoming(c, g.opp ? 480 : 320, g.opp ? 600 : 580);      // (while Self-driving is out passing, new cars join further up the road)
        });
      }
      // ---- The horn (the Horn button, or H). A car that is moving over into your lane goes back to
      // its own, and nobody near you changes lane for a while. Otherwise the car in front of you in
      // your lane moves over if the next lane is free and the lines allow it, or else speeds up.
      // The other driver looks at the traffic light first, as you would: a car that is coming up to
      // a red or amber light, or waiting at one, stays in its lane and does not speed up, and it
      // will not move over into a lane whose own light is red or that only turns off.
      // Hold the button (or the key) and the horn keeps sounding, and asks again every second.
      function horn(hold) {
        startSound(); hornOn(); if (hold) g.hornHeld = true; else hornOff();      // the horn always sounds when you press it
        if (g.t - g.hornAt >= 0.6) hornAsk();                                     // but the drivers around you are only asked once in a while
      }
      function hornUp() { if (g.hornHeld) { g.hornHeld = false; hornOff(); } }
      function hornAsk() {
        g.hornAt = g.t;
        var my = nearestLane(), did = "", block = null;
        g.cars.forEach(function (c) {
          var d = c.s - g.s;
          if (c.turning || d < -20 || d > 90) return;
          c.honked = g.t + 8;
          if (c.goLane !== c.lane && c.goLane === my && d > -8 && d < 60) { c.goLane = c.lane; c.recentre = true; c.sig = 0; c.sigOff = 0; did = "cut"; }
          else if (c.lane === my && c.goLane === my && d > 4 && d < 60 && (!block || c.s < block.s)) block = c;
        });
        if (block && !did) {
          var light = nextLight(block.s + 2.3, block.lane), toLine = light.stop - (block.s + 2.3);
          if (light.state !== "green" && toLine < 140) { block.hurry = 0; did = light.state === "amber" ? "amber" : "light"; }      // red or amber ahead: it stays put
          else {
            if (!block.plan && !solidAt(block.s)) [block.lane + 1, block.lane - 1].forEach(function (to) {
              if (did || to < 0 || to >= lanesAt(block.s) || to >= lanesAt(block.s + 150) || !laneFree(to, block.s, 12, block)) return;
              var there = nextLight(block.s + 2.3, to);          // the light for the lane it would move into
              if (toLine < 140 && there.state !== "green") return;
              if (there.major && toLine < 260 && !permits(laneCode(there.k, to), 0)) return;      // not into a lane that only turns off
              block.goLane = to; did = "move";
            });
            if (!did) { block.hurry = g.t + 10; did = "hurry"; }
          }
        }
        say(did === "cut" ? "Horn: the car cutting in goes back to its lane" : did === "move" ? "Horn: the car ahead moves over" : did === "hurry" ? "Horn: the car ahead speeds up" : did === "light" ? "Horn: the light is red, so the car ahead stays" : did === "amber" ? "Horn: the light is amber, so the car ahead stays" : "Horn", 2);
      }
      // Flashing your high beams on a fast road (a limit of 70 km/h or more, or none) asks the
      // car ahead of you in your lane to move one lane to the right and let you by. It moves as
      // soon as there is room there, for up to eight seconds after the flash. It does not move
      // across a solid line, with a turn planned, or into a lane that is stopped at a light.
      function flashAsk() {
        g.flashWant = null;
        if (!g.started || g.over || limitAt(g.s) < 70) return;
        var my = nearestLane(), block = null;
        g.cars.forEach(function (c) {
          var d = c.s - g.s;
          if (!c.turning && c.lane === my && c.goLane === my && d > 4 && d < 120 && (!block || c.s < block.s)) block = c;
        });
        if (!block) return;
        if (block.lane + 1 >= lanesAt(block.s)) { say("Flash: the car ahead is already in the right lane", 2); return; }
        g.flashWant = { car: block, until: g.t + 8 };
        if (!flashMove()) say("Flash: the car ahead will move right when there is room", 2.5);
      }
      function flashMove() {
        var w = g.flashWant, c = w && w.car;
        if (!w) return false;
        if (g.t > w.until || g.cars.indexOf(c) < 0 || c.turning || c.goLane !== c.lane || c.s - g.s < 2 || limitAt(c.s) < 70) { g.flashWant = null; return false; }
        var to = c.lane + 1;
        if (to >= lanesAt(c.s) || to >= lanesAt(c.s + 150)) { g.flashWant = null; return false; }
        if (c.plan || solidAt(c.s) || !laneFree(to, c.s, 12, c)) return false;
        var there = nextLight(c.s + 2.3, to), toLine = there.stop - (c.s + 2.3);
        if (toLine < 140 && there.state !== "green") return false;
        if (there.major && toLine < 260 && !permits(laneCode(there.k, to), 0)) return false;      // not into a lane that only turns off
        c.goLane = to; c.honked = g.t + 8; g.flashWant = null; g.flashMoves = (g.flashMoves || 0) + 1;
        say("Flash: the car ahead moves over to the right", 2);
        return true;
      }
      function stepTraffic(dt) {
        if (g.flashWant) flashMove();
        g.cars.forEach(function (c) {
          var want = c.base;
          want = Math.min(want, limitAt(c.s) / KMH);          // other drivers keep to the limit
          if (n >= 2) want *= 1 - 0.22 * Math.max(0, Math.sin(g.t * 0.35 + c.mood));   // from level 3 some cars ease off now and then
          if (c.mood < 4 && residentialAt(c.s)) want = Math.min(want, 30 / KMH);        // about one driver in five dawdles along a residential street at 30 km/h
          if (c.hurry > g.t) want = Math.max(want, limitAt(c.s) / KMH);                  // you sounded the horn behind it: it gets a move on, up to the limit (it still stops for a red light, below)
          // The nearest thing in front: another car, you, or a red light.
          var room = 999, frontV = want;
          g.cars.forEach(function (o) {
            if (o === c || o.s <= c.s || (o.lane !== c.lane && o.goLane !== c.lane)) return;
            if (o.s - c.s - 4.6 < room) { room = o.s - c.s - 4.6; frontV = o.v; }
          });
          var you = g.s - c.s - 4.6;
          if (g.s > c.s && you < room && Math.abs(g.x - c.x) < 2.6) { room = you - (hazardOn() ? 12 : 0); frontV = Math.max(0, g.v); }   // hazard lights make them leave more room
          var light = nextLight(c.s + 2.3, c.lane), toLine = light.stop - (c.s + 2.3);
          if (light.state === "green") c.stopFor = -1;
          var stopFor = light.state === "red" || (light.state === "amber" && (c.stopFor === light.k || toLine > c.v * AMBER * 0.8));
          if (stopFor) c.stopFor = light.k;
          if (stopFor && toLine < room) { room = toLine; frontV = 0; }
          var folk = crossingAhead(c.s + 2.3, "early", c.x);       // someone on a zebra crossing ahead: stop for them
          if (folk !== null && folk < room) { room = Math.max(0, folk); frontV = 0; }
          // Turning left across the oncoming lanes: wait in the junction until nothing is coming.
          if (c.plan && (c.s > c.plan.at + 6 || c.s < c.plan.at - 60)) c.plan = null;   // a plan only holds at its own junction
          var mustWait = c.plan && c.plan.dir === -1 && !c.turning && !leftClear(c.plan.k, 5);
          if (mustWait && c.plan.at - c.s + 3 < room) { room = Math.max(0, c.plan.at - c.s + 3); frontV = 0; }
          var closing = Math.max(0, c.v * c.v - frontV * frontV);
          if (room < 5 + c.v * 0.9 + closing / 8) {
            c.v -= clamp(closing / (2 * Math.max(1, room - 3)) + (c.v > frontV ? 1 : 0), 0.5, 9) * dt;   // brake just hard enough
          } else c.v += clamp(want - c.v, -3 * dt, 1.6 * dt);
          c.v = Math.max(0, c.v);
          // A turn-only lane means what it says for other drivers too. Well before the junction a car in a
          // left-only lane moves over if it can. A car still in a turn-only lane at the junction turns off.
          if (light.major && !c.turning) {
            var code = laneCode(light.k, c.lane);
            if (code === -1 && c.goLane === c.lane && toLine > 95 && toLine < 260 && c.lane + 1 < lanesAt(c.s) && permits(laneCode(light.k, c.lane + 1), 0) && laneFree(c.lane + 1, c.s, 16, c) && (Math.abs(g.s - c.s) > 16 || Math.abs(g.x - LANES[c.lane + 1]) > 2.6)) c.goLane = c.lane + 1;
            var endCode = laneCode(light.k, c.goLane);          // the lane it will be in at the line
            if (Math.abs(endCode) === 1 && toLine < 6) c.plan = { at: junctionAt(light.k) - (endCode > 0 ? 9 : 4), dir: endCode, k: light.k };
            else if (toLine < 6) c.plan = null;
          }
          if (c.plan && !c.turning && c.s >= c.plan.at - 0.6 && !mustWait) { c.turning = c.plan.dir; c.plan = null; }
          else if (mustWait && c.s >= c.plan.at - 0.6) c.v = 0;
          if (c.turning) {                                     // swinging round into the side road, then gone
            c.sig = c.turning; c.sigOff = 0;
            c.v = clamp(c.v, 3.5, 6);
            c.yaw = Math.min(Math.PI / 2, (c.yaw || 0) + c.v / 7 * dt);
            c.s += c.v * Math.cos(c.yaw) * dt; c.x += c.turning * c.v * Math.sin(c.yaw) * dt;
            if (Math.abs(c.x - LANES[c.lane]) > 34) placeCar(c, 300, 430);
            return;
          }
          c.s += c.v * dt;
          // From level 4, a car stuck behind a slower one may move over when the next lane is clear.
          // Other drivers keep the rules too: they never change lane where the lines are solid.
          if (n >= 3 && c.goLane === c.lane && room < 22 && c.v > 4 && !solidAt(c.s) && !(c.honked > g.t) && Math.random() < 0.4 * dt) {      // not for a while after hearing your horn
            var to = c.lane + (Math.random() < 0.5 ? -1 : 1);
            if (to >= 0 && to < lanesAt(c.s) && to < lanesAt(c.s + 150) && laneFree(to, c.s, 20, c) && (Math.abs(g.s - c.s) > 16 || Math.abs(g.x - LANES[to]) > 2.6)) c.goLane = to;
          }
          // A car about to turn stays in its turn lane, and a car that is standing still cannot move sideways.
          if (c.plan && c.goLane !== c.lane && Math.abs(c.x - LANES[c.lane]) < 0.4) { c.goLane = c.lane; c.x = LANES[c.lane]; }
          // Every lane change is signalled: the turn signal comes on first, the car only starts to move
          // over a second later, and the signal stays on until a moment after it is in its new lane.
          if (c.goLane !== c.lane) {
            c.sig = c.goLane > c.lane ? 1 : -1; c.sigT = (c.sigT || 0) + dt; c.sigOff = 0.6;
            var tx = LANES[c.goLane], drift = (c.sigT > 1 ? 1.3 : 0) * Math.min(1, c.v / 3) * dt;
            c.x += clamp(tx - c.x, -drift, drift);
            if (Math.abs(tx - c.x) < 0.05) { c.x = tx; c.lane = c.goLane; }
          } else {
            c.sigT = 0;
            if (c.plan) { c.sig = c.plan.dir; c.sigOff = 0.3; }      // about to turn off at the junction
            else if (c.sigOff > 0) c.sigOff -= dt; else c.sig = 0;
          }
          if (c.goLane !== c.lane) { /* moving over */ } else if (c.recentre) {                             // sent back by your horn: it straightens up in its own lane
            var home = LANES[c.lane], ease = 1.6 * Math.min(1, c.v / 3) * dt;
            c.x += clamp(home - c.x, -ease, ease);
            if (Math.abs(home - c.x) < 0.05) { c.x = home; c.recentre = false; }
          }
          // Where the road ahead loses its right lane, a car in that lane moves over in good time.
          if (c.goLane === c.lane && c.lane >= lanesAt(c.s + 150) && laneFree(c.lane - 1, c.s, 14, c) && (Math.abs(g.s - c.s) > 14 || Math.abs(g.x - LANES[c.lane - 1]) > 2.6)) c.goLane = c.lane - 1;
          if (c.s < g.s - 70 || c.s > g.s + 520 || c.lane >= lanesAt(c.s)) placeCar(c, 300, 430);     // far behind, far ahead, or turned off: use it again up the road
        });
      }

      // ---- Zebra crossings and the people on them.
      // There is one in front of the stop line at some junctions, where people cross while your
      // light is red, and one part-way along some roads with no light at all, where people cross
      // whenever they like. Everyone gives way to a person on the crossing: the other traffic,
      // Self-driving, and you. Driving over it while someone is crossing ends the drive.
      function zebraList() {
        var out = [], k0 = Math.max(0, Math.floor((g.s - J_FIRST) / J_EVERY) - 1);
        for (var k = k0; k < k0 + 4; k++) {
          if (jn(k).zebra) out.push({ id: "j" + k, s: junctionAt(k) - stopBack(k) + 3, k: k });
          if (hash(k * 4.9 + n * 1.9 + 3) < 0.45) out.push({ id: "m" + k, s: junctionAt(k) + 170 + hash(k * 8.3 + n) * 80, k: -1 });
        }
        return out;
      }
      // Cyclists, in the city only. A few bicycles ride along the right-hand edge of your road,
      // going your way. They stop at red lights. They are part of the scenery: cars never hit them.
      function kerbAt(s) {                                  // the right-hand edge of the road, eased where the road changes width at a major junction
        var k = Math.max(0, Math.round((s - J_FIRST) / J_EVERY)), J = junctionAt(k);
        if (!isMajor(k) || Math.abs(s - J) > 80) return roadHalfAt(s);
        var a = rhOf(lanesAfter(k - 2)), b = rhOf(lanesAfter(k)), t = turnAt(k), from = t ? t.start : J - 14, len = t ? t.len : 28;
        var f = clamp((s - from) / len, 0, 1);
        if (t && t.dir > 0) return quarter(a, b, Math.max(t.len / (Math.PI / 2), a + 4, b + 4), f);
        return a + (b - a) * f * f * (3 - 2 * f);
      }
      function stepBikes(dt) {
        if (bank.place !== "city") { g.bikes = []; return; }
        if (!g.bikes) g.bikes = [];
        while (g.bikes.length < 3) g.bikes.push({ s: g.s + 70 + g.bikes.length * 120 + Math.random() * 60, v: 4, top: 4.4 + Math.random() * 2, seed: Math.random() * 900, ph: 0 });
        g.bikes.forEach(function (b) {
          var light = nextLight(b.s + 0.9, 1), toLine = light.stop - (b.s + 0.9), want = b.top;
          if (light.state !== "green" && toLine < 28) want = Math.min(want, Math.sqrt(Math.max(0, 2 * 2 * (toLine - 0.5))));
          b.v += clamp(want - b.v, -6 * dt, 1.5 * dt); b.s += b.v * dt; b.ph += b.v * dt * 2.3;
          if (b.s < g.s - 80) { b.s = g.s + 290 + Math.random() * 130; b.seed = Math.random() * 900; b.top = 4.4 + Math.random() * 2; }
          else if (b.s > g.s + 440) b.s = g.s - 64 - Math.random() * 12;      // it rode off ahead: another comes up from behind
        });
      }
      var PED_COLOURS = ["#d9534f", "#3d7dd8", "#f2c230", "#3fae5a", "#8e5bd0", "#ef8a3c"];
      function stepPeople(dt) {
        g.zebNow = zebraList();
        g.zebNow.forEach(function (z) {
          var st = g.zeb[z.id] || (g.zeb[z.id] = { people: [], next: g.t + 1 + Math.random() * 6, wasRed: false });
          z.people = st.people;
          var start = false;
          if (z.k >= 0) {                                   // at a light: they set off when your light turns red
            var red = lightState(z.k, 1) === "red" && lightState(z.k, 0) === "red";
            start = red && !st.wasRed; st.wasRed = red;
          } else if (g.t >= st.next) {                      // no light: now and then, but never right under your wheels
            st.next = g.t + 7 + Math.random() * 11;
            start = z.s - g.s > Math.max(60, g.v * g.v / 3 + g.v * 2 + 30) || z.s < g.s - 6;
          }
          if (start) {
            var count = 1 + rand(2), side = Math.random() < 0.5 ? -1 : 1;
            for (var i = 0; i < count; i++) {
              var from = (i ? -side : side) < 0 ? roadHalfAt(z.s) + 2.5 + i : leftEdgeAt(z.s) - 2.5 - i;
              st.people.push({ x: from, dir: from > 0 ? -1 : 1, v: Math.max(1.6, (roadHalfAt(z.s) - leftEdgeAt(z.s)) / 8) + Math.random() * 0.5, colour: PED_COLOURS[rand(PED_COLOURS.length)], seed: Math.random() * 900, off: (Math.random() - 0.5) * 1.6 });
            }
          }
          for (var q = st.people.length - 1; q >= 0; q--) {
            var who = st.people[q]; who.x += who.dir * who.v * dt;
            if (who.x > roadHalfAt(z.s) + 3.5 || who.x < leftEdgeAt(z.s) - 3.5) st.people.splice(q, 1);
          }
        });
        for (var id in g.zeb) { var keep = false; g.zebNow.forEach(function (z) { if (z.id === id) keep = true; }); if (!keep) delete g.zeb[id]; }
      }
      // Is this person on, or about to step onto, the half of the road used by "ours" (your
      // direction) or "theirs" (the oncoming cars)?
      function inTheWay(who, side, x) {
        if (side === "ours") return who.x > CENTRE - 1 - (who.dir > 0 ? 2.5 : 0) && who.x < 9.9 + (who.dir < 0 ? 2 : 0);
        // "early" is what cruise watches: anyone on the crossing who has still to cross your side, however far off.
        // Once they have walked past the car's own path it is clear to go, even while they are still on the road.
        if (side === "early") return who.dir > 0 ? (who.x < x + 1.7 && who.x > x - 9) : (who.x > x - 1.7 && who.x < x + 9);
        if (side === "theirs" && x !== undefined) return who.dir > 0 ? (who.x < x + 1.7 && who.x > x - 9) : (who.x > x - 1.7 && who.x < x + 9);
        return who.x < CENTRE + 1 + (who.dir < 0 ? 2.5 : 0) && who.x > -21 - (who.dir > 0 ? 2 : 0);
      }
      // How far from a car's front to where it must stop for the nearest occupied crossing ahead
      // of it, or null if none. "near" (optional) only counts people within that many metres of x.
      function crossingAhead(front, side, x, near) {
        var best = null;
        (g.zebNow || []).forEach(function (z) {
          var d = side !== "theirs" ? z.s - 2.6 - front : front - (z.s + 2.6);
          if (d < -1.2 || d > 140 || (best !== null && d >= best)) return;
          for (var i = 0; i < z.people.length; i++) {
            var who = z.people[i];
            if (inTheWay(who, side, x) && (near === undefined || Math.abs(who.x - x) < near)) { best = d; return; }
          }
        });
        return best;
      }

      // ---- Your car
      function findLead() {                                 // the car cruise is watching: nearest one ahead in your path
        var best = null;
        g.cars.forEach(function (c) {
          var d = c.s - g.s;
          if (d > 0.5 && d < Math.max(130, g.v * 5) && Math.abs(c.x - g.x) < 1.9 && (!best || c.s < best.s)) best = c;
        });
        return best;
      }
      function nearestLane() { return clamp(Math.round(g.x / LANE_W) + 1, 0, lanesAt(g.s) - 1); }
      // Is a car coming the other way, near enough to matter? It looks "reach" metres up the road,
      // plus the distance the two cars close in "secs" seconds.
      function oncomingNear(reach, secs) {
        for (var i = 0; i < g.onc.length; i++) {
          var c = g.onc[i], d = c.s - g.s;
          if (!c.gone && d > -6 && d < reach + (Math.abs(g.v) + Math.abs(c.v)) * secs) return true;
        }
        return false;
      }
      // Lane centring is only ever active while ACC is on. Call this whenever either one changes.
      function syncCentring() {
        var was = g.centring;
        // Self-driving is its own system: it always uses lane centring, whatever the assistance setting says.
        g.centring = g.acc && (g.centringWanted || selfDriving()) && !g.overridden && !g.resFail && !g.zoneFail;
        if (g.centring && !was) {
          g.lane = nearestLane();                            // aim for the lane you are in
          // Lane centring has the wheel now, and with it on a turn signal is a request to change lane: so a signal left
          // on from driving by hand is switched off. Self-driving works the signals itself instead: the signal stays only
          // if where the car is and where its route goes call for it just now (a turn lane coming up to its corner, or
          // the corner itself), and otherwise goes off; from here on Self-driving signals its own lane changes and turns.
          if (g.signal) {
            var wants = selfDriving() ? selfSignal() : 0;
            if (wants === g.signal) g.signalTurn = true;
            else { g.signal = wants; g.signalT = 0; g.signalFrom = g.lane; g.signalTurn = !!wants; g.lcWait = null; }
          }
        }
      }
      // The turn signal Self-driving would show right now for the corner ahead: -1 left, 1 right, 0 none.
      function selfSignal() {
        if (g.turning) return g.turning.dir;
        var major = nextMajor(g.s + 2.3), way = turnOf(major.k, nearestLane()), toStart = major.stop + stopBack(major.k) - TURN_LEAD - g.s;
        return way && toStart < 70 && toStart > -1 ? way : 0;
      }
      function toggleAcc() {
        g.accNoT = 0;                                        // your own tap: its message is the one to show
        if (!g.acc && g.gear !== "D") { say(selfDriving() ? "Self-driving only works in D" : "Cruise only works in D"); chime("warn"); return; }
        if (!g.acc && g.zoneFail && g.zoneFail !== "lines") { say(selfDriving() ? "Self-driving not available here. " + ZONE_SAYS[g.zoneFail] : "ACC not available", 3); chime("warn"); return; }      // not where the road itself is unclear (worn lane lines do not matter to ACC)
        begin();
        g.acc = !g.acc; if (g.acc) g.overridden = false; syncCentring();
        // Switching ACC on picks its set speed: this road's speed limit, or the speed you are doing now.
        if (g.acc && !selfDriving()) {
          // At the limit you may pick 5 km/h (3 mph) under it, the limit itself, or 5 km/h (3 mph) over.
          // A road with no limit starts from 100 km/h (60 mph) in place of a limit, with the same choice on top.
          if (set.startAt === "current") g.setV = nearStep(Math.abs(g.v), 0);
          else g.setV = accFor(g.s, set.startOffset);       // (a road with no limit counts as 100 km/h, or 60 mph, for this)
          set.setKmh = g.setV * KMH; saveSettings();
        }
        chime(g.acc ? "on" : "off");
        if (selfDriving()) say(g.acc ? (g.zoneFail ? "Self-driving holds the speed, but you must steer here" : "Self-driving on") : "Self-driving off");
        else say(g.acc ? "ACC on: holding " + shown(g.setV) + " " + unitName() + (g.centring ? ", lane centring on" : "") : "ACC off" + (g.centringWanted ? ", so lane centring is off too" : ""));
      }
      function toggleCentring() {
        g.accNoT = 0;
        if (selfDriving() && !g.overridden) { say("Self-driving always keeps lane centring on"); return; }
        if (g.resFail) { say("Lane centring not available on this street"); return; }
        if (g.zoneFail) { say("Not available here. " + ZONE_SAYS[g.zoneFail], 3); chime("warn"); return; }
        if (g.overridden) { g.overridden = false; g.centringWanted = g.centringWanted || !selfDriving(); }    // after steering by hand, one tap brings it back
        else g.centringWanted = !g.centringWanted;
        syncCentring();
        chime(g.centring || g.centringWanted ? "on" : "off");
        set.centring = g.centringWanted; saveSettings();
        say(g.centring ? "Lane centring on" : (g.centringWanted ? "Lane centring ready: it starts with ACC" : "Lane centring off: you steer"));
      }
      function hazardOn() { return g.hazard || g.hazardT > 0; }
      function signal(side) {                               // tap once to signal, tap the same side again to cancel
        // While the car itself is changing lane or turning that way, its signal stays on: tapping
        // the same side again does not switch it off half-way through the move.
        var carMoving = g.centring && ((g.laneFrom >= 0 && g.laneFrom !== g.lane && (g.lane > g.laneFrom ? 1 : -1) === side) || g.signalTurn);
        if (g.signal === side && carMoving) return;
        g.signal = g.signal === side ? 0 : side;
        g.signalT = 0; g.signalFrom = nearestLane(); g.signalTurn = false; g.signalT0 = g.t; g.lcWait = null;
        if (g.signal && g.centring) changeLane(side, true);  // with lane centring on, signalling asks the car to change lane
      }
      // The speeds ACC can be set to. In km/h: every 5 from 15 up to the car's own limit. In mph the step is 3, with
      // one exception so that every speed ending in 0 is there too: 10, 13, 16, 20, 23, 26, 30 ... 110.
      // The highest set speed is the car maker's: 140 km/h on a Tezla, 180 km/h on a Toyoka.
      var REGEN_FULL = 95;                                  // km/h: from here up, letting go wins back all the power an electric car can
      function regenMax() { return set.regen === "low" ? 0.95 : 1.9; }      // m/s²: the most an electric car slows by itself with the pedals up
      function accMax() { return isEV() ? 140 : 180; }
      var MPH_STEPS = [];
      for (var ten = 10; ten <= 110; ten += 10) { MPH_STEPS.push(ten); if (ten < 110) { MPH_STEPS.push(ten + 3); MPH_STEPS.push(ten + 6); } }
      function nearStep(v, by) {                             // the nearest allowed set speed to v (in m/s), moved "by" steps
        if (!mph()) return clamp(Math.round(v * KMH / 5) * 5 + by * 5, 15, accMax()) / KMH;
        var want = v * KMH / MILE, at = 0, last = 0;
        MPH_STEPS.forEach(function (step, i) { if (step * MILE <= accMax() + 0.5) last = i; });      // the highest step this car allows
        MPH_STEPS.forEach(function (step, i) { if (i <= last && Math.abs(step - want) < Math.abs(MPH_STEPS[at] - want)) at = i; });
        return MPH_STEPS[clamp(at + by, 0, last)] * MILE / KMH;
      }
      // ACC keeps within 5 km/h (3 mph) of the speed limit. accOffNow is how far the set speed is from
      // this road's limit, held to that range; accFor is the set speed that far from the limit at s.
      function accOffNow() {
        var free = unlimitedAt(g.s);                        // no limit: measured from 100 km/h (60 mph)
        return mph() ? clamp(shown(g.setV) - (free ? FREE_MPH : limitShown(g.s)), -3, 3) / 0.6 : clamp(g.setV * KMH - (free ? FREE_KMH : limitAt(g.s)), -5, 5);
      }
      var FREE_KMH = 100, FREE_MPH = 60;                    // what ACC takes as its base speed on a road with no limit
      function accFor(s, off) { var free = unlimitedAt(s); return nearStep((mph() ? ((free ? FREE_MPH : limitShown(s)) + off * 0.6) * MILE : (free ? FREE_KMH : limitAt(s)) + off) / KMH, 0); }
      function setSpeed(by) {                                // by: -1 one step down, 1 one step up, 0 as it is
        if (selfDriving()) { if (by) setProfile(by); return; }      // in Self-driving, minus and plus pick a calmer or a keener profile
        g.setV = nearStep(g.setV, by);
        set.setKmh = g.setV * KMH; saveSettings();
        say("Set speed " + shown(g.setV) + " " + unitName(), 1.5);
      }
      function setFollow(to) {
        if (selfDriving()) { say("Self-driving sets the gap itself", 1.8); return; }
        var was = set.follow; set.follow = clamp(to, 2, 4); saveSettings();
        say(set.follow === was ? "Gap " + set.follow + (to < 2 ? " is the smallest" : " is the largest") : "Gap " + set.follow, 1.5);
      }
      // A turn begins: from "start" the road bends that way for a quarter circle, and the route is checked.
      function beginTurn(k, dir, start) {
        // Starting the turn late makes it tighter, so that it still comes out on the side road's own lanes.
        var radius = Math.max(6, turnRadius(k, dir) - (start - (junctionAt(k) - TURN_LEAD))), lanesNew = lanesAfter(k);
        // A turn keeps you in your own place on the new road. From the lane next to the kerb you
        // come out in the lane next to the kerb: the right-hand lane after a right turn, the
        // left-hand lane after a left turn. Where two lanes turn together, the lane beside it comes
        // out in the lane beside that one, so the two cars stay side by side all the way round and
        // neither cuts across the other. (If the new road has too few lanes for that, you get the
        // last one it has.) That holds whoever is steering. The car follows a set path round the
        // corner (see turnPath), so it arrives in that lane instead of sliding over to it afterwards.
        var from = nearestLane(), lanesOld = lanesAt(g.s);
        var into = dir > 0 ? clamp(lanesNew - 1 - (lanesOld - 1 - from), 0, lanesNew - 1) : clamp(from, 0, lanesNew - 1);
        g.turning = { k: k, dir: dir, start: start, len: radius * Math.PI / 2, lane: into, x0: g.x, lanesFrom: lanesOld }; g.turns++;
        if (g.centring) g.lane = into;                         // lane centring, or Self-driving, holds that lane out of the corner
        if (selfDriving() && g.centring) g.laneWait = Math.max(g.laneWait || 0, g.turning.len / 6 + 3);      // and Self-driving stays in it for a moment after
        // The lanes it swings across on the way belong to the new road: nobody is alongside in them yet.
        if (into !== from) g.cars.forEach(function (c) { if (c.lane !== from && c.lane >= Math.min(from, into) && c.lane <= Math.max(from, into) && c.s - g.s > -14 && c.s - g.s < g.turning.len + 24) placeCar(c, 300, 430); });
        // Turning onto a road with fewer lanes, you have to move over as you go round. The cars beside
        // you in that lane carry straight on instead of turning with you, so the lane is yours.
        if (nearestLane() > lanesNew - 1) g.cars.forEach(function (c) { if (c.lane >= lanesNew - 1 && Math.abs(c.s - g.s) < 32) placeCar(c, 300, 430); });
        // At a shared light a left turn crosses the oncoming lanes: turning in front of a car is a violation.
        if (dir < 0 && jn(k).lights === "shared" && !(selfDriving() && g.centring) && !leftClear(k)) { gameOver("You turned left across oncoming traffic"); return; }
        if (g.signal !== dir) {
          if (selfDriving() && g.centring) { g.signal = dir; g.signalT = 0; g.signalTurn = true; }   // Self-driving signals for itself
          else addMinor(NO_SIGNAL);
        }
        routeCheck(k, dir);
        // You are now on the side road. If it is one-way it stays one-way: every lane going
        // your way, nothing coming towards you, until you turn off it.
        g.street = { from: start + g.turning.len - 6, one: jn(k).cross !== "two", before: oneWayAt(g.s) };
        if (g.street.one) { g.onc.length = 0; say((g.note ? g.note + ". " : "") + "One-way street", 3.2); }
      }
      // Where across the road the car should be at this point of the corner it is taking.
      // A real car turns in at once and stays close to the inside of the corner all the way
      // round, straight into the nearest lane; it does not swing wide first and come back in.
      // So on a right turn the path is measured from the inside edge of the corner itself (a
      // quarter of an ellipse, as it is drawn): the car keeps its distance from that edge, easing
      // from where it started to the middle of the right-hand lane, and tucks in a little closer
      // at the middle of the corner, as drivers do. Every right turn has the same shape that way.
      var TUCK = 0.55;                                      // metres closer to the inside edge at the middle of a right turn
      function quarter(from, to, R, p) {                    // from "from" to "to" along a quarter ellipse about the middle of the corner's curve
        var a = R - from, b = R - to, f = p * Math.PI / 2;
        if (Math.abs(a - b) < 0.01) return from;
        return from + (to - from) * (a - a * b / Math.sqrt(Math.pow(b * Math.cos(f), 2) + Math.pow(a * Math.sin(f), 2))) / (a - b);
      }
      function turnPath() {
        var T = g.turning, p = clamp((g.s - T.start) / T.len, 0, 1), x1 = LANES[T.lane], R = T.len / (Math.PI / 2);
        if (T.dir < 0) return -quarter(-T.x0, -x1, Math.max(R, 4 - x1, 4 - T.x0), p);      // a left turn: one smooth curve into the left-hand lane
        var edge0 = rhOf(T.lanesFrom), edge1 = rhOf(lanesAfter(T.k));
        var edge = quarter(edge0, edge1, Math.max(R, edge0 + 4, edge1 + 4), p);            // the inside edge of the corner, here
        var gap0 = edge0 - T.x0, gap1 = edge1 - x1;
        return edge - (gap0 + (gap1 - gap0) * p * p * (3 - 2 * p)) + TUCK * Math.pow(Math.sin(Math.PI * p), 2);
      }
      function followTurn(dt) { var to = turnPath(); g.x += clamp(to - g.x, -12 * dt, 12 * dt); }     // the car is on the path, not chasing it
      function routeCheck(k, took) {                        // took: -1 turned left, 0 straight on, 1 turned right
        if (g.free) say(["Turned left", "Straight on", "Turned right"][took + 1], 2);
        else if (took === wantedAt(k)) say(["Turned left", "Straight on", "Turned right"][took + 1] + ": on route", 2.2);
        else { g.wrong++; g.goal += 300; say("Wrong way: " + far(300) + " added to the trip", 3.5); }
      }
      // Is this lane clear of other cars from "behind" metres back to "ahead" metres in front of you?
      function laneRoom(lane, behind, ahead) {
        for (var i = 0; i < g.cars.length; i++) {
          var c = g.cars[i], d = c.s - g.s;
          if ((c.lane === lane || c.goLane === lane) && d > -behind && d < ahead) return false;
        }
        return true;
      }
      // The cars in the way of a move into "lane": beside you, or too close in front or behind there.
      // wide: navigation wants a little more room than a lane change you ask for yourself.
      function lcBlockers(lane, wide) {
        var back = wide ? 11 : 9, front = wide ? Math.max(11, g.v * 0.7 + 6) : Math.max(9, g.v * 0.5 + 5);
        return g.cars.filter(function (c) { var d = c.s - g.s; return (c.lane === lane || c.goLane === lane) && d > -back && d < front; });
      }
      // No room yet for a lane change the car was asked to make: it is not given up at once. The
      // turn signal stays on, the line on that side and the cars in the way are shown in red, and
      // for up to ten seconds the car slows down or speeds up (never over the limit) to find a gap.
      function lcAsk(to, wide) {
        var side = to > g.lane ? 1 : -1;
        g.lcWait = { to: to, from: g.lane, side: side, until: g.t + 10, wide: !!wide };
        if (g.signal !== side) { g.signal = side; g.signalFrom = g.lane; }
        g.signalT = 0; g.signalTurn = false;
        say("Waiting for a gap on the " + (side > 0 ? "right" : "left"), 2.5);
      }
      function changeLane(by, quiet) {
        begin();
        if (!g.centring) return;
        g.lcWait = null;
        var to = clamp(g.lane + by, 0, Math.min(lanesAt(g.s), lanesAt(g.s + 60)) - 1);
        if (to !== g.lane && solidAt(g.s)) { say("Solid line: no lane change here"); g.signal = 0; return; }
        // Not enough room beside you or just ahead in that lane: the car waits for a gap (see lcAsk).
        if (to !== g.lane && lcBlockers(to).length) { lcAsk(to); return; }
        if (to !== g.lane) g.laneFrom = g.lane;               // remembered, so the change can be called off part-way
        if (to !== g.lane && !quiet) { g.signal = by; g.signalT = 0; g.signalFrom = g.lane; }   // the car signals for you
        g.lane = to;
      }
      function shift(gear) {
        if (gear === g.gear) return;
        if ((gear === "P" || gear === "R" || (gear === "D" && g.gear === "R")) && Math.abs(g.v) > 1) { say("Stop before choosing " + gear); return; }
        g.gear = gear;
        if (gear !== "D" && g.acc) { g.acc = false; syncCentring(); chime("off"); }   // cruise needs D
        say({ P: "Park", R: "Reverse", N: "Neutral: the car just rolls", D: "Drive" }[gear] + (gear !== "D" && selfDriving() && g.started ? ". Self-driving off" : ""), 1.5);
      }
      var CREEP = 6 / KMH, CREEP_BACK = 4 / KMH;            // creeping speeds in D and R, in metres per second
      function stepCar(dt) {
        var go = g.pedalGo || keys.up, brake = g.pedalBrake || keys.down || g.brakeTap, a, gr = grip(), was = g.s;
        g.brakeTap = false;                                   // a tap on Brake counts once, however short it was
        // AVH (auto vehicle hold): driving by hand in D or R, once you have braked to a stop the car
        // holds itself there with no foot on the brake, so it does not creep. Pressing Go lets it go.
        // (An electric car has no AVH: its motor always holds it at a stop, and the speed shows an H then.)
        if (isEV() || !set.avh || g.acc || (g.gear !== "D" && g.gear !== "R") || go) g.hold = false;
        else if (brake && Math.abs(g.v) < 0.15 && g.started && !g.hold) { g.hold = true; say("AVH is holding the car. Press Go to move off", 2.2); chime("confirm"); }
        if (g.hold) brake = true;
        var brakes = 6.5, roll = 0.45;                      // how hard the brake pedal brakes, and how the car slows when coasting (grip limits both: see Traction below)
        g.lead = findLead(); g.waiting = false; g.lineShow = ""; g.takeOver = false; g.redHold = false;
        if (brake && g.acc) {
          g.acc = false; chime("off");
          say(selfDriving() ? "Self-driving off: you braked" : "ACC off: you braked" + (g.centringWanted ? ". You steer now" : ""));
        }
        syncCentring(); g.aebWas = g.aeb; g.aeb = false;

        if (g.gear === "P") { g.v = 0; a = 0; if (go && g.noteT <= 0) say("Choose D or R to drive"); }
        else if (g.gear === "R" || g.gear === "N" || g.v < 0) {
          // Reverse, neutral, or still rolling backwards: slow towards a stop unless Go is held in R.
          var slow = (brake ? brakes : (g.gear === "R" && isEV() ? regenMax() : roll)) * dt;      // (an electric car slows by itself when you lift off, in R too)
          if (g.gear === "R" && go && !brake) g.v = Math.max(-MAX_REVERSE, g.v - 2 * dt);
          else if (g.gear === "D" && go && !brake) g.v = Math.min(0, g.v + 2.6 * dt);
          // In R with both pedals up, the car creeps backwards at walking pace, like any automatic.
          else if (g.gear === "R" && !brake && g.started && g.v <= 0 && !isEV()) g.v = g.v > -CREEP_BACK ? Math.max(-CREEP_BACK, g.v - 1.0 * dt) : Math.min(-CREEP_BACK, g.v + slow);
          else g.v = g.v > 0 ? Math.max(0, g.v - slow) : Math.min(0, g.v + slow);
          a = brake ? -1 : 0;
        } else {
          if (brake) a = -brakes;
          else {
            // Foot on the pedal, or rolling to a stop. Sport pulls a good deal harder than Comfort.
            // Past 100 km/h the pull fades, down to nothing at the car's top speed of 220 km/h.
            a = go ? (set.drive === "sport" ? 4.8 : 2.6) * clamp(1 - (g.v - 100 / KMH) / (maxV() - 100 / KMH), 0, 1) : -roll;
            if (g.acc) {
              // ACC holds the speed you set, whatever the limit is: keeping to the limit is up to you.
              // Self-driving chooses its own speed: the limit plus whatever its profile adds on a clear
              // road. It knows where the next road begins, and is down to that road's speed by then.
              var aim = g.setV;
              if (selfDriving()) {
                var roadEnd = nextRoadAt(g.s), topNext = selfTop(roadEnd + 1);
                aim = flowSpeed(Math.min(selfTop(g.s), Math.sqrt(topNext * topNext + 2 * 1.5 * Math.max(0, roadEnd - g.s - 30 - g.v * 1.3))));
              } else {
                // A lower limit is coming: ACC eases down in good time, so the car is at the speed it
                // will hold there by the time it reaches the sign.
                var accEnd = nextRoadAt(g.s);
                if (limitAt(accEnd + 1) < limitAt(g.s)) {
                  var accNext = accFor(accEnd + 1, g.accOff || 0);
                  if (accNext < aim) aim = Math.min(aim, Math.sqrt(accNext * accNext + 2 * 1.4 * Math.max(0, accEnd - g.s - 15 - g.v * 1.2)));
                }
              }
              // Waiting to change lane: the speed that finds the gap, a little slower to drop back or a
              // little faster (never over the limit) to get ahead. Everything below still applies to it.
              if (g.lcAim !== null && g.lcAim !== undefined) aim = g.lcAim;
              // Self-driving watches the road for potholes in its path. For each one it decides what
              // to do from the road, the traffic and the room it has to brake. On a dry road with the
              // next lane empty it changes lane round the hole. On a wet or foggy road, or with cars
              // in the way, it slows down so the knock is a soft one, braking harder if the hole is close.
              g.dodging = false;
              if (selfDriving() && g.centring) {
                var pit = holeAhead(g.lane), soft = Math.min(60 / KMH, Math.max(7, aim * 0.7));
                if (g.dodge && g.s > g.dodge.s + 4) g.dodge = null;
                if (g.dodge) g.dodging = true;
                if (pit && g.v > soft + 0.5) {
                  var gentle2 = (g.v * g.v - soft * soft) / (2 * 1.3) + 14, swerve = null;
                  if (!g.dodge && gr > 0.95 && pit.dist > g.v * 2.6 + 8 && pit.dist < g.v * 6 + 30 && !solidAt(g.s) && !solidAt(pit.s) && Math.abs(g.x - LANES[g.lane]) < 0.3 &&
                      nextLight(g.s).stop > pit.s + 40 && !(navOn() && nextMajor(g.s + 2.3).stop - g.s < 330)) {
                    [g.lane + 1, g.lane - 1].forEach(function (to) {
                      if (swerve !== null || to < 0 || to >= lanesAt(g.s) || to >= lanesAt(pit.s + 60)) return;
                      var w2 = null; for (var dc2 = Math.floor((pit.s - 40) / 30); dc2 <= Math.floor((pit.s + 60) / 30); dc2++) { var ws = wornSpot(dc2); if (ws && ws.kind === "hole" && wheelOver(ws, LANES[to])) w2 = ws; }
                      if (!w2 && laneRoom(to, 14, Math.max(30, g.v * 1.6))) swerve = to;
                    });
                  }
                  if (swerve !== null) {
                    g.dodge = { s: pit.s }; g.dodging = true; changeLane(swerve - g.lane); g.laneWait = 4;
                    if (g.lane === swerve) say("Pothole ahead: changing lane", 2.2);
                  } else {
                    var hard2 = clamp((g.v * g.v - soft * soft) / (2 * Math.max(4, pit.dist - 12)), 1.2, 3.4);      // how hard it has to brake to be slow enough in time
                    aim = Math.min(aim, Math.sqrt(soft * soft + 2 * hard2 * Math.max(0, pit.dist - 12)));
                    g.pitBrake = pit.dist < gentle2 ? hard2 : 0;
                    if (g.holeTold !== pit.s && pit.dist < Math.max(75, gentle2) && g.v > soft + 1.5) { g.holeTold = pit.s; say(hard2 > 2 ? "Pothole ahead: braking" : "Pothole ahead: slowing down", 2.2); }
                  }
                }
              }
              g.aimV = aim;
              var cruise = clamp(0.6 * (aim - g.v), -3, 1.9);
              if (g.pitBrake) { cruise = Math.min(cruise, -Math.min(3.4, g.pitBrake)); g.pitBrake = 0; }
              if (g.passBrake) cruise = Math.min(cruise, -Math.min(6, g.passBrake));      // giving up a pass: slow down to drop back behind the car
              if (g.lead) {                                   // keep the chosen gap behind the car in front
                var room = g.lead.s - g.s - 4.6, wanted = 3 + followSecs() * g.v / Math.min(1, gr + 0.25);
                cruise = Math.min(cruise, 0.22 * (room - wanted) + 0.9 * (g.lead.v - g.v));
              }
              // The assistance settings belong to Driving assistance. Self-driving is a separate system
              // that always has them all on, so it always obeys the lights.
              if (set.tlc || selfDriving()) {
                // Traffic control. The stop line in your lane shows what the car is going to do:
                // red means it is stopping or stopped, green means it will carry on.
                var light = nextLight(g.s + 2.3, nearestLane()), toLine = light.stop - (g.s + 2.3);
                var gentle = 2.4, need = g.v * g.v / (2 * gentle);
                // On amber, carry on only if the car will be over the line before the light turns red.
                // Once it has decided to stop for a light it sticks to that until the light is green.
                if (light.state === "green") g.stopFor = -1;
                var mustStop = light.state === "red" || (light.state === "amber" && (g.stopFor === light.k || toLine > g.v * AMBER * 0.8));
                if (selfDriving() && !mustStop && jn(light.k).lights === "shared" && turnOf(light.k, nearestLane()) < 0 && !leftClear(light.k)) {
                  mustStop = true;                             // green, but cars are coming: wait at the line for a gap
                  if (g.v < 0.5 && g.noteT <= 0) say("Giving way to oncoming traffic", 1.5);
                }
                var proceed = !mustStop;
                if (!selfDriving()) {
                  // Driving assistance does not go through a green light on its own say-so. It needs you
                  // to press Go (or the up arrow), or a car just ahead of it going through.
                  var leadGoing = g.lead && g.lead.v > 2 && g.lead.s - g.s < 45 && g.lead.s + 2.3 > light.stop - 8;
                  if (light.state === "green" && toLine < 170 && (go || leadGoing)) { if (g.confirm !== light.k && go) chime("confirm"); g.confirm = light.k; }
                  proceed = proceed && g.confirm === light.k;
                }
                if (!proceed && toLine < need + 14 + g.v * 0.6) {
                  if (mustStop) { g.stopFor = light.k; g.redHold = true; }   // a red light: Go will be refused
                  cruise = Math.min(cruise, toLine > 2 ? -(g.v * g.v) / (2 * (toLine - 1)) : -4);
                  g.waiting = true;
                }
                if (toLine < 230 && !selfDriving()) { g.lineShow = proceed ? "go" : "stop"; g.lineK = light.k; }   // Self-driving is fully automatic, so it shows no stop or go line
              }
              // Cruise gives way at zebra crossings by itself, in Driving assistance and in Self-driving:
              // it stops short of one while anyone is on your half of it, then sets off again.
              {
                // It watches for anyone who has still to cross your side, and starts slowing early and gently.
                var people = crossingAhead(g.s + 2.3, "early", g.x);
                if (people !== null && people < g.v * g.v / (2 * 1.6) + 20 + g.v * 1.5) {
                  cruise = Math.min(cruise, clamp((Math.sqrt(3.2 * Math.max(0, people - 4)) - g.v) * 1.5, -4.5, 1.2));   // the speed from which a gentle stop still ends short of the crossing
                  if (g.v < 0.5 && g.noteT <= 0) say("Waiting for people to cross", 1.5);
                }
              }
              // Slow to 24 km/h for a corner: when in a turn lane close to a major junction, and while going round.
              var corner = nextMajor(g.s), toCorner = corner.stop + stopBack(corner.k) - g.s;
              if ((turnOf(corner.k, nearestLane()) && toCorner < 75) || turnTerm(g.s)) cruise = Math.min(cruise, clamp(0.8 * (24 / KMH - g.v), -3, 1.9));
              if (g.navWait && g.v > 5) cruise = Math.min(cruise, g.navNear ? -2.5 : -1);   // navigation is waiting for a gap in the next lane, and slows more as the junction gets close
              if (g.opp && !g.opp.back && !g.opp.drop && !g.lead) cruise = Math.max(cruise, clamp(1.2 * (aim - g.v), 0, 3));      // out passing: it picks up speed briskly, to be back on its own side sooner
              cruise = clamp(cruise, -brakes, g.opp ? 3 : 1.9);
              if (go && g.redHold) {
                // Traffic control is stopping the car for a red light: Go is refused, and it says why.
                a = cruise;
                if (!g.redTold) { g.redTold = true; say("Cannot proceed: the light is red", 2.5); chime("warn"); }
              } else {
                a = go ? Math.max(a, cruise) : cruise;        // pressing Go on top of cruise speeds you up for a moment
                if (!go) g.redTold = false;
              }
            }
          }
          if (g.blown) a = -Math.max(5, g.blown.v0 / 3);      // spinning on burst tyres scrubs the speed off in about three seconds, whatever the pedals say
          // Emergency braking for a person right in your path on a crossing.
          if (set.aeb && g.v > 1) {
            var person = crossingAhead(g.s + 2.3, "early", g.x, 2.6);   // only someone in your path or about to step into it
            if (person !== null && person < g.v * g.v / (2 * 8) + 1.5 + g.v * 0.25) {
              a = Math.min(a, -9 * Math.min(1.2, gr + 0.1)); g.aeb = true; g.hazardT = 3;
              if (g.noteT <= 0 || g.note !== "Emergency braking: pedestrian") say("Emergency braking: pedestrian", 1.2);
            }
          }
          // Forward collision warning: the car in front is getting close fast. It only warns: a red
          // message and beeps, earlier or later as the setting says. While cruise is driving it stays
          // quiet unless the gap is closing faster than cruise could brake for.
          g.fcw = false;
          if (set.fcw !== "off" && g.lead && g.v > 2 && !g.blown) {
            var fGap = g.lead.s - g.s - 4.6, fClose = g.v - g.lead.v, fSecs = 2.6;
            FCW.forEach(function (f) { if (f.key === set.fcw) fSecs = f.secs; });
            if (fClose > 1.2 && fGap < 150 && fGap / fClose < fSecs && (!g.acc || fClose * fClose / (2 * Math.max(1, fGap)) > 3.2) && !(brake && fGap / fClose > 1.2)) {
              g.fcw = true;
              if (!(g.fcwT > 0)) { g.fcwT = 0.45; g.fcwCount = (g.fcwCount || 0) + 1; note(1175, 0, 0.1, "square", 0.1); note(1175, 0.14, 0.1, "square", 0.1); }
              if (g.noteT <= 0.3 || g.note === "\u26a0 Brake! Car ahead") say("\u26a0 Brake! Car ahead", 0.7);
            }
          }
          if (g.fcwT > 0) g.fcwT -= dt;
          // Emergency braking: about to hit the car in front, so brake as hard as the road allows.
          if (set.aeb && g.lead && g.v > 1) {
            var gapM = g.lead.s - g.s - 4.6, closing = g.v - g.lead.v;
            if (closing > 1.5 && gapM < 45 && gapM / closing < 1.5) {
              a = Math.min(a, -9 * Math.min(1.2, gr + 0.1)); g.aeb = true; g.hazardT = 3;
              if (g.noteT <= 0 || g.note !== "Emergency braking") say("Emergency braking", 1.2);
            }
          }
          // Driving by hand in D with both pedals up: an automatic with an engine creeps forward at
          // walking pace, and never rolls to a complete stop. Hold Brake to stay still.
          // An electric car does neither: lift off the pedal and its motor slows the car like a gentle
          // press on the brake, right down to a stop, and holds it there (one-pedal driving).
          var pedalsUp = !g.acc && !go && !brake && g.started, onePedal = pedalsUp && isEV() && (g.gear === "D" || g.gear === "R");
          var creeping = pedalsUp && !onePedal;
          if (creeping && g.v < CREEP) a = 1.0;
          if (onePedal) a = Math.min(a, -Math.min(regenMax(), 0.5 + Math.abs(g.v) * 0.45));
          // Traction, worked out all the time: the tyres have only so much grip (less in the wet) to
          // share between speeding up or braking and holding a bend. Traction control keeps the car
          // inside that. With it off, asking for more makes the wheels slip: the car answers less,
          // and in a bend it slides outwards.
          var gripMax = 9.5 * gr, bendNow = kappaAt(g.s), sideways = g.v * g.v * Math.abs(bendNow), asked = Math.sqrt(a * a + sideways * sideways);
          g.traction += (clamp(1 - asked / gripMax, 0, 1) - g.traction) * Math.min(1, dt * 6);
          g.slipping = false; g.tcActive = false;
          if (asked > gripMax) {
            if (set.tc) {
              g.tcActive = true;
              var room = Math.sqrt(Math.max(0, gripMax * gripMax - sideways * sideways));
              a = sideways > gripMax * 0.97 ? Math.min(a, -2) : clamp(a, -room, room);        // too fast for the bend: ease off
            } else {
              g.slipping = true;
              a *= 0.45;                                                                     // spinning or locked wheels do less
              if (bendNow) g.x -= (bendNow > 0 ? 1 : -1) * Math.min(3, (asked - gripMax) * 0.5) * dt;   // sliding wide
              if (g.noteT <= 0) { say("Wheels slipping", 1.2); chime("warn"); }
            }
          }
          var before = g.v;
          g.v = clamp(g.v + a * dt, 0, maxV());
          if (creeping) g.v = before < CREEP ? Math.min(g.v, CREEP) : Math.max(g.v, CREEP);
        }
        // A residential street has no lane lines for lane centring to follow. In Driving assistance it
        // drops out there with the take-over alarm (ACC keeps the speed). Self-driving carries on.
        var resNow = residentialAt(g.s) && !selfDriving();
        if (resNow !== g.resFail) {
          var hadCentring = g.centring;
          g.resFail = resNow; syncCentring();
          if (resNow && hadCentring) { g.resAlarm = 3.5; say("Lane centring not available: steer yourself", 4); }
          else if (!resNow && g.centring) say("Lane centring available again: on", 2.5);
        }
        if (g.resAlarm > 0) { g.resAlarm -= dt; if (!g.over && !g.done) g.takeOver = true; }
        // A bad stretch (heavy rain, thick fog, worn-out lines).
        //   Self-driving hands the whole car back, with the red take-over alarm. The alarm keeps on
        //   until you answer it: press Go or Brake, tap the red bar, or simply steer. From that moment
        //   you have all of it, the pedals as well as the wheel: Self-driving is off.
        //   Driving assistance with lane centring steering (ACC + lane centring) hands over with the
        //   same red alarm: the car was steering, so you must take the wheel at once. In heavy rain
        //   or thick fog answering it switches ACC off too. Where only the lane lines are worn, ACC
        //   keeps the speed and only the steering is yours, until the lines are back.
        //   ACC on its own has no alarm: in heavy rain or thick fog it just switches off with its
        //   usual chime and "ACC not available". Worn lane lines do not trouble it at all.
        //   Nothing can be switched on again in rain or fog until the stretch is over.
        var zoneNow = badZoneAt(g.s), zoneWas = g.zoneFail || "";
        if (zoneNow && zoneNow.kind === "lines" && selfDriving()) zoneNow = null;      // Self-driving does not need lane lines: where they are worn away it just keeps driving
        if (zoneNow && g.zoneK !== zoneNow.k) {
          g.zoneK = zoneNow.k;
          if (selfDriving()) { if (g.centring) { g.overridden = true; g.zoneAlarm = zoneNow.kind; g.zoneHad = true; g.handovers = (g.handovers || 0) + 1; } }
          else if (g.centring) { g.zoneAlarm = zoneNow.kind; g.zoneHad = true; g.handovers = (g.handovers || 0) + 1; }      // ACC + lane centring: the car was steering, so it is the same loud alarm
          else if (zoneNow.kind !== "lines" && g.acc) {      // ACC alone: the calm version (and worn lane lines do not trouble it at all)
            g.acc = false; g.zoneHad = true; syncCentring(); chime("off"); g.stickNote = "ACC not available"; say(g.stickNote, 3.5); g.accNoT = 3.5;
          }
        }
        if (g.accNoT > 0) { g.accNoT -= dt; if (g.note !== g.stickNote && g.accNoT > 0.3 && !g.over && !g.done && !/Minor|Brake|Emergency|Corrective/.test(g.note)) say(g.stickNote, g.accNoT); }      // it stays up its full time, whatever the route has to say
        g.zoneFail = zoneNow ? zoneNow.kind : "";
        if (!zoneNow && zoneWas) {
          if (g.zoneHad && !g.over && !g.done) {
            var backSay = selfDriving() ? "Self-driving is available again" : (zoneWas !== "lines" ? "ACC is available again" : (g.acc && g.centringWanted && !g.overridden ? "lane centring is on again" : "lane centring is available again"));
            g.accNoT = 0; say(ZONE_OVER[zoneWas] + ": " + backSay, 4); chime("confirm");
          }
          g.zoneHad = false; g.zoneAlarm = "";
        }
        if (zoneNow || zoneWas) syncCentring();
        if (g.zoneAlarm) {
          var steeredNow = g.steer !== 0 || keys.left || keys.right || held("laneL") || held("laneR");
          if (go || brake || steeredNow || g.alarmTap || g.over || g.done) {
            var alarmWas = g.zoneAlarm; g.zoneAlarm = "";
            if (!g.over && !g.done) {
              if (alarmWas === "lines") say("You steer: the lane lines are too worn to follow. ACC keeps the speed", 3.4);      // (Driving assistance only) ACC does not need lane lines
              else { g.acc = false; syncCentring(); say("You have full control. " + ZONE_SAYS[zoneNow ? zoneNow.kind : zoneWas], 3.2); }      // all of it: pedals included
            }
          }
          else g.takeOver = true;
        }
        g.alarmTap = false;
        // Cruise is driving but traffic light control is off, so nothing will stop the car for this
        // light. If it is red, or amber with no chance of being over the line in time, and you
        // are close enough that you must brake now: sound the alarm and tell the driver to take over.
        if (g.acc && g.v > 3 && !(set.tlc || selfDriving())) {
          var ahead2 = nextLight(g.s + 2.3, nearestLane()), gapToLine = ahead2.stop - (g.s + 2.3);
          var willRun = ahead2.state === "red" || (ahead2.state === "amber" && gapToLine > g.v * 1.2);
          // Not when there is a car ahead of you before the light: cruise follows that car and stops behind it.
          var carBefore = g.lead && g.lead.s - g.s < gapToLine + 12;
          if (willRun && !carBefore && gapToLine > 0 && gapToLine < g.v * g.v / (2 * 3.2) + g.v * 1.3 + 6) g.takeOver = true;
        }
        // Green light chime. It only tells you; it never moves the car. It is a nudge, not a signal:
        // it only sounds if you are still standing half a second after you could have gone.
        //   Stopped first in line at a red light: half a second after the light turns green.
        //   Stopped behind another car: half a second after that car moves off.
        var gl = nextLight(g.s + 2.3, nearestLane()), behind = g.lead && g.lead.s - g.s < 14;
        if (Math.abs(g.v) < 0.3 && gl.state !== "green" && gl.stop - (g.s + 2.3) < 70) g.redWait = gl.k;
        else if (Math.abs(g.v) > 2 || g.redWait !== gl.k) g.redWait = -1;                 // you drove off, or it is not that light any more
        if (g.redWait === gl.k && gl.state === "green" && (!behind || g.lead.v > 1)) {
          if (Math.abs(g.v) > 0.5) { g.redWait = -1; g.goWait = 0; }                       // you are already moving off: nothing to tell you
          else {
            g.goWait = (g.goWait || 0) + dt;
            if (g.goWait > 0.5) {
              // It only plays when the next move is yours: you are driving by hand, or Driving assistance
              // has stopped at the light and is waiting for you to press Go. It stays silent in
              // Self-driving, and whenever cruise is going to carry on by itself.
              var byHand = !g.acc, waitingForGo = g.acc && !selfDriving() && set.tlc && !behind;
              if (set.greenChime && (byHand || waitingForGo)) { chime("green"); if (g.noteT <= 0) say(behind ? "The car ahead has moved off" : "Green light", 1.6); }
              g.redWait = -1; g.goWait = 0;
            }
          }
        } else g.goWait = 0;
        // The engine drives through a CVT: a gearbox with no fixed gears. So the engine does not rev
        // up and down through gear changes. It goes to the engine speed that suits how hard you
        // are asking it to pull and holds there, steady, while the road speed climbs underneath it.
        var fast = Math.abs(g.v), wantRpm;
        if (g.gear === "P" || g.gear === "N") wantRpm = go ? 2600 : 800;          // out of gear: idle, or a free rev
        else if (fast < 0.3 && a <= 0.1) wantRpm = 800;                            // standing still: idle
        else if (a > 1.2) wantRpm = 3800;                                          // pulling hard: held high
        else if (a > 0.35) wantRpm = 2700;                                         // pulling gently: held in the middle
        else if (a < -0.6) wantRpm = 1100;                                         // braking: nearly idle
        else wantRpm = 1300 + fast * 18;                                           // cruising: low and quiet
        g.rpm += (wantRpm - g.rpm) * Math.min(1, dt / (wantRpm > g.rpm ? 0.3 : 0.7));
        // Brake lights: while slowing, and also while the car is held at a stop by ACC, by AVH or by the brake pedal.
        if (g.aeb && !g.aebWas && !(g.aebCool > 0)) addMinor(EMERGENCY);      // each time emergency braking has to step in is one minor
        if (g.aeb) g.aebCool = 3; else if (g.aebCool > 0) g.aebCool -= dt;
        // And always while your foot is on the brake (the Brake button or the down arrow), in any gear, P and N included.
        g.braking = a < -0.6 || g.pedalBrake || keys.down || (Math.abs(g.v) < 0.3 && g.gear !== "P" && g.gear !== "N" && g.started && (g.acc || g.hold || brake || isEV()) && !go);
        lightsStep(dt);
        g.s += g.v * dt;
        roughRoad(was, dt);

        // Change lanes to pass slower traffic: pass a slower car when the next lane is clear and no
        // junction is close. The profile says how much slower that car must be and how big a gap it wants.
        if (g.laneWait > 0) g.laneWait -= dt;
        var prof = profile(), passFree = passOn() && g.acc && g.centring && g.laneWait <= 0 && Math.abs(g.x - LANES[g.lane]) < 0.3 && !solidAt(g.s) &&
          nextLight(g.s).stop - g.s > 120 && !(navOn() && nextMajor(g.s + 2.3).stop - g.s < 850) && !g.blown &&
          !junctionClose(g.s, 70, 45) && !g.turning;      // and never while crossing a junction: wait until the car is well clear of it
        function sideClear(to, back, front) {
          if (to < 0 || to >= lanesAt(g.s) || to >= lanesAt(g.s + 200)) return false;
          for (var ci = 0; ci < g.cars.length; ci++) {
            var oc = g.cars[ci], od = oc.s - g.s;
            if ((oc.lane === to || oc.goLane === to) && od > -back && od < front) return false;
          }
          return true;
        }
        if (passFree && g.lead && g.lead.v < selfTop(g.s) - prof.pass && g.lead.s - g.s < 12 + followSecs() * g.v * 1.6) {
          var options = [g.lane - 1, g.lane + 1];
          for (var o = 0; o < 2; o++) {
            if (sideClear(options[o], Math.max(10, 16 * prof.room), Math.max(34 * prof.room, followSecs() * g.v * 1.3 * prof.room))) {
              changeLane(options[o] - g.lane); g.laneWait = prof.wait; say("Changing lane to pass", 1.8); break;
            }
          }
        } else if (passFree && prof.right && !g.lead && g.v > 8 && g.lane < lanesAt(g.s) - 1 && sideClear(g.lane + 1, 30, Math.max(70, g.v * 4))) {
          // The calm profiles go back to the right-hand lane when it is empty for a good way ahead.
          changeLane(1); g.laneWait = 8; say("Keeping to the right lane", 1.8);
        }

        // A residential street has one lane each way and no centre line, so there Self-driving
        // passes a slow car on the other side of the road. It goes only when it can see the whole
        // pass through: nothing coming for well over the distance it needs, no junction or zebra
        // crossing in that distance, and a space to come back into in front of the car. It moves
        // back as soon as it is clear of the car. If something does turn up while it is still
        // behind the car, it brakes and drops back in behind it.
        g.passBrake = 0;
        if (g.opp) {
          var op = g.opp, slow = op.car, pastBy = g.s - slow.s;      // pastBy: how far our middle is ahead of the slow car's
          op.t += dt;
          if (!g.acc || !g.centring || !selfDriving() || g.blown || g.over || g.done) { g.opp = null; if (g.signal && !g.signalTurn) g.signal = 0; }
          else if (op.back) {                                // moving back to our own side
            if (Math.abs(g.x - LANES[g.lane]) < 0.3) { g.opp = null; g.signal = 0; g.laneWait = op.gaveUp ? Math.max(8, prof.wait) : prof.wait; }
          } else {
            var backGap = 7 + 3 * prof.room + g.v * 0.1;     // how far ahead of the slow car before moving back in front of it
            var goingV = Math.max(g.v, selfTop(g.s));          // the speed it will be passing at (it is still picking up speed at first)
            var gain = Math.max(0.5, goingV - slow.v), stillToGain = Math.max(0, backGap - pastBy), passSecs = stillToGain / gain + 1.6 + Math.max(0, goingV - g.v) / 6;
            var toStopP = nextLight(g.s + 2.3).stop - (g.s + 2.3);
            var tight = false;                               // can this pass no longer be finished comfortably?
            g.onc.forEach(function (c) { var d = c.s - g.s; if (!c.gone && d > -6 && d < (goingV + Math.abs(c.v)) * passSecs + 25) tight = true; });      // a car is coming
            if (toStopP < goingV * passSecs + 45 || op.t > 20 || !residentialAt(g.s + 20)) tight = true;      // or the junction is getting near, or it is taking too long
            if (g.signal < 0 && Math.abs(g.x - OPP_LANES[0]) < 0.3) g.signal = 0;      // settled on the other side: the signal goes off
            if (g.cars.indexOf(slow) < 0 || pastBy >= (tight ? 6.8 : backGap)) { op.back = true; g.signal = 1; g.signalT = 0; g.signalFrom = g.lane; g.signalTurn = false; }
            else if (tight && stillToGain / gain > 2.5) op.drop = true;      // more than a couple of seconds from finishing: give the pass up
            if (op.drop && !op.back) {
              // Slow to the other car's speed first, then tuck in behind it. Close to a junction it
              // brakes harder, so that it never reaches the stop line on the wrong side.
              g.passBrake = Math.max(2.6, g.v * g.v / (2 * Math.max(1, toStopP - 14)));
              if (!op.told) { op.told = true; say("Overtake called off: dropping back", 2.4); chime("warn"); }
              if (g.v <= slow.v + 0.3 && pastBy < -(9.5 + g.v * 0.5)) { op.back = true; op.gaveUp = true; g.signal = 1; g.signalT = 0; g.signalFrom = g.lane; g.signalTurn = false; }      // a proper gap behind it, so that tucking in needs no hard braking
            }
          }
        } else if (passOn() && g.acc && g.centring && residentialAt(g.s) && g.lead && (g.oppWhy = g.laneWait > 0 ? "wait" : (g.lead.turning ? "turning" : (g.lead.v <= 2 ? "stopped" : (g.turning || g.dodge || g.blown || g.takeOver ? "busy" :
            (Math.abs(g.x - LANES[g.lane]) >= 0.3 ? "offline" : (g.lead.v >= selfTop(g.s) - prof.pass ? "fast" : (g.lead.s - g.s >= 12 + followSecs() * g.v * 1.6 ? "far" : ""))))))) === "") {
          var passV = selfTop(g.s), gainV = passV - g.lead.v, gapNow = g.lead.s - g.s;
          // The time and the road the whole pass needs: closing the gap and getting clear in front,
          // moving out and back, and the time lost while it picks up speed.
          var secs0 = (gapNow + 7 + 3 * prof.room + passV * 0.1) / Math.max(0.1, gainV) + 1.8 + Math.max(0, passV - g.v) / 6, dist0 = passV * secs0;
          var clear0 = secs0 <= 13 && residentialAt(g.s + dist0 + 40) && nextLight(g.s + 2.3).stop - (g.s + 2.3) > dist0 + 60 && !badZoneAt(g.s) && !badZoneAt(g.s + dist0 + 20);
          g.oppWhy = secs0 > 13 ? "slow" : (clear0 ? "" : "road " + Math.round(secs0) + "s " + Math.round(dist0 / 20) * 20 + "m stop" + Math.round((nextLight(g.s + 2.3).stop - g.s) / 50) * 50 + (residentialAt(g.s + dist0 + 40) ? "" : " ends") + (badZoneAt(g.s) || badZoneAt(g.s + dist0 + 20) ? " zone" : ""));      // (why not: kept for the tests)
          if (clear0) g.onc.forEach(function (c) { var d = c.s - g.s; if (!c.gone && d > -6 && d < (passV + Math.max(8, Math.abs(c.v))) * secs0 * (1 + 0.2 * prof.room) + 35) { clear0 = false; g.oppWhy = "oncoming"; } });
          if (clear0) g.cars.forEach(function (c) { var d = c.s - g.lead.s; if (c !== g.lead && d > 0 && d < 40) { clear0 = false; g.oppWhy = "queue"; } });      // a queue: nowhere to come back in
          if (clear0) (g.zebNow || []).forEach(function (z) { if (z.s > g.s - 6 && z.s < g.s + dist0 + 40) { clear0 = false; g.oppWhy = "zebra"; } });
          if (clear0) {
            g.opp = { car: g.lead, t: 0, back: false, drop: false };
            g.signal = -1; g.signalT = 0; g.signalFrom = g.lane; g.signalTurn = false;
            say("Road clear: overtaking on the other side", 2.4);
          }
        }

        // A lane change that is waiting for a gap. It ends when there is room (the car moves over),
        // when the lane line turns solid, after ten seconds, or when you cancel the signal.
        g.lcAim = null;
        if (g.lcWait) {
          var lw = g.lcWait, lwLanes = Math.min(lanesAt(g.s), lanesAt(g.s + 60));
          var lwEnd = !g.centring || !g.acc || g.over || g.done || g.blown ? "off" : g.signal !== lw.side ? "signal" : g.lane !== lw.from || lw.to >= lwLanes || g.turning || g.opp ? "gone"
            : solidAt(g.s) ? "solid" : g.t > lw.until ? "time" : "";
          var lwCars = lwEnd ? [] : lcBlockers(lw.to, lw.wide);
          if (lwEnd) {
            g.lcWait = null; g.lcCool = g.t + 4;
            if (lwEnd !== "signal" && g.signal === lw.side) { g.signal = 0; g.signalTurn = false; }
            if (lwEnd === "solid") { say("Solid line: lane change cancelled", 2.5); chime("warn"); }
            else if (lwEnd === "time") { say("No gap in 10 seconds: lane change cancelled", 2.8); chime("warn"); }
          } else if (!lwCars.length) {                        // a gap: over it goes
            g.lcWait = null; g.laneFrom = g.lane; g.lane = lw.to; g.signalFrom = lw.from; g.signalT = 0; g.laneWait = Math.max(g.laneWait, 2); g.lcMoves = (g.lcMoves || 0) + 1;
            say("Gap found: changing lane", 1.8); chime("confirm");
          } else {
            // Looking for the gap. A car ahead in that lane: drop back behind it. A car beside or
            // behind: get in front of it if the road ahead is clear and the limit allows, and
            // otherwise slow down and let it go by. Never over the limit, and never crawling.
            var lwTop = unlimitedAt(g.s) ? Math.max(g.aimV || 0, g.v) : limitAt(g.s) / KMH, lwLow = Math.min(lwTop, Math.max(30, (unlimitedAt(g.s) ? 100 : limitAt(g.s)) * 0.6) / KMH);
            var lwNear = lwCars.reduce(function (a, c) { return !a || c.s > a.s ? c : a; }, null);      // the one furthest forward is the one to deal with
            var lwFree = (!g.lead || g.lead.s - g.s > Math.max(28, g.v * 2.2)) && nextLight(g.s).stop - g.s > 140 && !lcBlockers(lw.to, true).some(function (c) { return c.s - g.s > 2; });
            if (lwNear.s - g.s <= 2 && lwFree && lwTop > lwNear.v + 1 && g.v < lwTop + 0.3) g.lcAim = lwTop;
            else g.lcAim = clamp(lwNear.v - 2.8, lwLow, lwTop);
            lw.plan = g.lcAim > g.v + 0.2 ? "faster" : "slower";
          }
        }
        // What is shown in red: the lane line you want to cross, and the cars in the way on the far
        // side of it. While the car waits to change lane, and also when you drive yourself and signal.
        g.lcRed = null;
        if (g.lcWait) g.lcRed = { line: Math.max(g.lcWait.from, g.lcWait.to), cars: lcBlockers(g.lcWait.to, g.lcWait.wide) };
        else if (g.signal && !g.turning && !g.opp && g.started && !g.over && !inJunction(g.s) && nearestLane() === g.signalFrom && !(g.centring && g.laneFrom >= 0 && g.laneFrom !== g.lane)) {
          // "line" counts the markings from the left: 0 is the centre line (or the left edge), then
          // the lines between your lanes, and the last one is the right edge line.
          var mineN = lanesAt(g.s), mineTo = g.signalFrom + g.signal, mineW = g.signal > 0 ? g.signalFrom + 1 : g.signalFrom, mineLane = mineW >= 1 && mineW < mineN;
          var mineIn = !g.centring && !g.signalTurn && mineLane ? lcBlockers(mineTo) : [];
          // Signalling towards a line you may not cross (a solid lane line, the centre line or the
          // edge of the road, as when you are waiting to turn): it stays red for as long as the car is moving.
          var mineBarred = (mineLane ? solidAt(g.s) : true) && Math.abs(g.v) > 0.5;
          if (mineIn.length || mineBarred) g.lcRed = { line: mineW, cars: mineIn };
          if (mineIn.length && g.lcTold !== g.signalT0) { g.lcTold = g.signalT0; say("A car is in the way on the " + (g.signal > 0 ? "right" : "left"), 2.2); }
        }
        // A lane change already under way is called off if the gap closes: while the car is still
        // nearer its old lane, it steers back there instead of squeezing in and bumping someone.
        if (g.centring && g.laneFrom >= 0 && g.laneFrom !== g.lane) {
          var across = Math.abs(g.x - LANES[g.laneFrom]);
          if (across > LANE_W - 0.3) g.laneFrom = -1;         // the change is complete
          else if (across < LANE_W / 2 && !laneRoom(g.lane, 7, Math.max(8, g.v * 0.4 + 5))) {
            g.lane = g.laneFrom; g.laneFrom = -1; g.signal = 0; g.signalTurn = false; g.laneWait = 3;
            say("Lane change cancelled: the gap closed", 2.5); chime("warn");
          }
        }
        // Automatic navigation: with cruise and lane centring on, the car follows the route itself.
        // Well before a major junction it signals and moves, one lane at a time, into the lane
        // the route needs, as long as the lines are dashed and there is room.
        g.navWait = false;
        if (navOn() && g.acc && g.centring) {
          var nav = nextMajor(g.s + 2.3), needLane = laneFor(nav.k, nav.want, g.lane);
          g.navNear = nav.stop - g.s < 260;
          // With plenty of road left it is in no hurry: one lane, then a good pause in that lane
          // before the next, so the moves are spread out along the road. Only inside the last
          // 200 m may it take one lane straight after another.
          var navLeft = nav.stop - g.s, navUrgent = navLeft < 200, lanesToGo = Math.abs(needLane - g.lane);
          var navPause = navUrgent ? 0.9 : clamp((navLeft - 200) / (Math.max(1, lanesToGo) * Math.max(6, g.v)), 4.5, 8);
          // Between a major junction's stop line and its far side the car is still dealing with that
          // junction: it keeps its lane there, and does not start moving over for the junction after.
          var stillIn = nav.k - 2 >= 1 && g.s < junctionAt(nav.k - 2) + 22;
          if (!g.turning && !stillIn && !g.dodge && nav.stop - g.s < 860 && g.lane !== needLane && Math.abs(g.x - LANES[g.lane]) < 0.3 && !solidAt(g.s)) {
            var side = needLane > g.lane ? 1 : -1, target = g.lane + side, room = true;
            g.cars.forEach(function (c) {
              var d = c.s - g.s;
              if ((c.lane === target || c.goLane === target) && d > -11 && d < Math.max(11, g.v * 0.7 + 6)) room = false;
            });
            if (room && g.laneWait <= 0 && g.t - (g.navMoved || -99) >= navPause) { changeLane(side); g.laneWait = navUrgent ? 0.9 : 2; g.navMoved = g.t; chime("confirm"); say("Navigation: moving to the " + (lanesAt(g.s) === 4 ? ["left", "second", "third", "right"] : (lanesAt(g.s) === 2 ? ["left", "right"] : ["left", "middle", "right"]))[target] + " lane", 2); }
            else if (!room && !g.lcWait && g.laneWait <= 0 && g.t - (g.navMoved || -99) >= navPause && g.t > (g.lcCool || 0) && lcBlockers(target, true).length) lcAsk(target, true);      // no room: signal, and look for a gap
            else if (!room && !g.lcWait) g.navWait = true;       // (just after giving up: ease off a little to let a gap open)
          }
        }
        var hand = g.steer + (keys.right ? 1 : 0) - (keys.left ? 1 : 0), speed = Math.abs(g.v), xWas = g.x;
        for (var id in pointers) { if (pointers[id].name === "laneL") hand -= 1; if (pointers[id].name === "laneR") hand += 1; }
        // Steering by hand always wins, and it only ever switches lane centring off: cruise keeps
        // holding the speed and the gap. Tap the centring (or Self-driving) button to hand the wheel back.
        if (g.centring && hand !== 0) {
          g.overridden = true; syncCentring();
          say(selfDriving() ? "You steered: Self-driving steers no more. Speed control still on" : "You steered: lane centring off, ACC still on", 3);
          chime("off");
        }
        if (g.centring && g.turning && g.turning.x0 !== undefined && g.lane === g.turning.lane && g.s - g.turning.start < g.turning.len + 14) followTurn(dt);      // round a corner, along the set path
        else if (g.centring) g.x += clamp(2.6 * ((g.opp && !g.opp.back ? OPP_LANES[0] : LANES[g.lane]) - g.x), -2.1, 2.1) * dt * Math.min(1, speed / 4 + 0.15);      // (g.opp: Self-driving passing on the other side of a residential street)
        else {
          // Steering yourself: the bends push the car outwards, more so when gravity (and so grip) is low.
          var cornering = turnTerm(g.s), steerNow = clamp(hand, -1, 1);
          // Coming up to a corner in a turn lane, steering towards the turn early does no harm: the
          // car keeps its lane until the junction, and then takes the turn because you are steering.
          var nextCorner = nextMajor(g.s + 2.3);
          // Past the stop line of a wide junction the corner itself is still ahead: it is that corner you are steering for.
          if (nextCorner.k - 2 >= 1 && junctionAt(nextCorner.k - 2) - TURN_LEAD > g.s) nextCorner = { k: nextCorner.k - 2 };
          var toCornerNow = junctionAt(nextCorner.k) - TURN_LEAD - g.s, laneWay = turnOf(nextCorner.k, nearestLane());
          if (!g.turning && laneWay !== 0 && toCornerNow > 0 && toCornerNow < 45 && steerNow * laneWay > 0) steerNow = 0;
          if (g.turning) {
            var sinceTurn = g.s - g.turning.start;
            // You turned the wheel into the corner, and that starts the whole turn, as in a real car:
            // the front wheels stay turned, the car goes round in one move into the nearest lane of
            // the new road, and the wheel comes back by itself, gradually, as it straightens up.
            // There is no need to keep holding. Steering the other way takes the car off that path.
            if (g.turning.x0 !== undefined && sinceTurn < g.turning.len + 12 && steerNow * g.turning.dir >= 0) {
              followTurn(dt);
              steerNow = 0; cornering = 0;
            }
          }
          if (g.departBack || g.elk) steerNow = 0;            // lane departure has the wheel until the car is back in the middle
          if (g.blown) {                                      // burst tyres: the car spins and slides where it is thrown, and the wheel does nothing
            g.blown.t += dt;
            var bt = g.blown.t, spun = Math.min(1, bt / 3);
            steerNow = 0;
            g.blown.spin = g.blown.way * g.blown.turns * 2 * Math.PI * (1 - Math.pow(1 - spun, 2.2));      // fast at first, slowing to a stop
            g.x += Math.sin(g.blown.slide) * g.blown.v0 * 0.42 * Math.min(1, speed / g.blown.v0) * Math.min(1, bt * 3) * dt;
            if (bt > 4.5 || (bt > 0.6 && speed < 2)) { g.blown.rest = bt; blowRest(); }      // (2 m/s: below that the car would only be creeping)
          }
          // On an open road the steering is direct, as it was in the first version of the game:
          // the car moves across at once while you press, and stops moving across when you let go.
          g.x += steerNow * 2.3 * Math.min(1, speed / 8) * dt;
          g.x -= curveAt(g.s) * g.v * g.v * 0.0009 / Math.max(0.35, Math.min(1.5, gr)) * dt;
          g.x -= cornering * 2.3 * Math.min(1, speed / 8) * dt;      // in a corner without steering into it, the car runs wide
        }
        // Lane departure: at 50 km/h (30 mph) or more, with lane centring not steering, the car is
        // about to put a wheel on a line and you have not signalled that way. Warn only warns.
        // Assist takes the wheel and throws the car back to the middle of its lane, before it can
        // lean on the line. Each time it triggers is one minor.
        // In an emergency the driver wins: keep holding the steering that way for DEPART_HOLD seconds
        // and Assist lets the car through, with no further minor for that lane change.
        // Emergency lane departure works at every speed, whenever you are steering yourself. It
        // steps in only when leaving the lane would cause a collision at once: a car right beside
        // you in the lane you are moving into (signal or no signal), a car coming the other way as
        // you cross to its side, or the edge of the road. A car that is merely close in front or
        // behind in that lane is not its business (that is the "lane change too close" minor).
        // It steers the car back to the middle of its lane, sounds an alarm, says so at the top,
        // and the lane marking on the side you were leaving turns red. It costs no minor.
        var elkOk = set.elk && !g.centring && !inJunction(g.s) && !turnTerm(g.s) && !g.over && !g.blown && speed > 0.5 &&
          !(g.turning && g.turning.x0 !== undefined && g.s - g.turning.start < g.turning.len + 12);
        if (g.elkCool > 0) g.elkCool -= dt;
        if (g.elk) {
          if (!elkOk || Math.abs(g.x - g.elk.mid) < 0.12) { g.elk = null; g.elkCool = 4; }
          else g.x += clamp(9 * (g.elk.mid - g.x), -6, 6) * dt;
        } else if (elkOk) {
          var laneE = nearestLane(), midE = (laneE - 1) * LANE_W, offE = g.x - midE, wayE = offE > 0 ? 1 : -1, whyE = "";
          if (Math.abs(offE) > 0.45 && (g.x - xWas) * wayE > 0) {
            var toE = laneE + wayE;
            if (toE >= 0 && toE < lanesAt(g.s)) {
              for (var ce = 0; ce < g.cars.length; ce++) {      // beside you now, or about to be in the moment it takes to move across (cars are 4.6 m long)
                var cE = g.cars[ce], dE = cE.s - g.s, dSoon = dE + (cE.v - g.v) * 0.6;
                if ((cE.lane === toE || cE.goLane === toE) && Math.min(dE, dSoon) < 5 && Math.max(dE, dSoon) > -5) whyE = "a car is beside you";
              }
            } else if (wayE > 0) { if (g.x > roadHalfAt(g.s) - 1.05) whyE = "the edge of the road"; }
            else if (oneWayAt(g.s)) { if (g.x < leftEdgeAt(g.s) + 1.05) whyE = "the edge of the road"; }
            else if (!residentialAt(g.s)) { if (g.x < CENTRE + 1.2 && oncomingNear(20, 2.5)) whyE = "a car is coming the other way"; }
            // A residential street has no centre line: the other side is yours to use when it is
            // clear. It steps in only if a car is coming, or at the far kerb.
            else if (g.x < leftEdgeAt(g.s) + 1.05) { whyE = "the edge of the road"; midE = OPP_LANES[0]; }
            else if (g.x < CENTRE + 1.2 && g.x > CENTRE - 0.7 && oncomingNear(20, 2.5)) whyE = "a car is coming the other way";
          }
          if (whyE) {
            // If you keep steering that way it keeps putting the car back. That is all one event: one alarm and one minor.
            g.elk = { mid: midE }; g.elkWhy = whyE; g.departBack = 0;
            g.laneGlow = { lane: laneE, way: wayE, red: true, until: g.t + 2.4 };      // the marking on that side turns red
            if (!(g.elkCool > 0)) { g.elkCount = (g.elkCount || 0) + 1; addMinor(ELK); chime("alarm"); }      // whenever the car corrects you, that is one minor
            if (!g.over) say("Corrective steering provided to avoid a collision", 2.4);
          }
        }
        g.departing = 0;
        var DEPART_AT = 0.55, DEPART_HOLD = 1.5;             // a wheel reaches the paint at 0.71 m from the middle of the lane
        var handWay = hand > 0 ? 1 : (hand < 0 ? -1 : 0);
        // A turn signal means you are changing lane on purpose, so it stays quiet for the whole
        // change: before the line, and after it while you settle into the new lane.
        var departOk = !g.centring && !g.elk && set.depart !== "off" && !inJunction(g.s) && !hazardOn() && !turnTerm(g.s) && !g.over;
        if (g.departYield) {                                 // letting you through: until you are settled in a lane, or five seconds
          g.departYieldT -= dt;
          if (!departOk || g.departYieldT <= 0 || (handWay === 0 && Math.abs(g.x - (nearestLane() - 1) * LANE_W) < 0.4)) { g.departYield = 0; g.departCool = 1.5; }      // if the car is still astride a line it is tidied into the nearest lane, with no second minor
        } else if (g.departBack) {                           // being thrown back: fast, whatever the driver is doing
          var mid = (g.departLane - 1) * LANE_W;
          if (!departOk || Math.abs(g.x - mid) < 0.1) g.departBack = 0;
          else { g.departing = g.departBack; g.x += clamp(9 * (mid - g.x), -6, 6) * dt; }
        } else if (departOk && g.v >= departSpeed() && !g.signal) {
          var off = g.x - (nearestLane() - 1) * LANE_W;
          if (off < 0 && residentialAt(g.s)) off = 0;      // no centre line there for it to watch: moving out to pass is allowed
          if (Math.abs(off) > DEPART_AT) {
            g.departing = off > 0 ? 1 : -1;
            var fresh = !g.departWas && !(g.departCool > 0);
            if (fresh) { addMinor(DEPARTED); g.departPush = 0; }
            if (!g.over) {
              if (set.depart === "assist") { g.departBack = g.departing; g.departSide = g.departing; g.departLane = nearestLane(); if (!fresh && g.noteT <= 0) { say("Lane departure: forced back to the middle", 1.6); chime("warn"); } }
              else if (fresh || g.noteT <= 0) { say("Lane departure! Steer back or signal", 1.2); chime("warn"); }
            }
          }
        }
        if (g.departing) g.departCool = 1.5; else if (g.departCool > 0) g.departCool -= dt;
        // The marking you drifted over turns green, and stays green for a moment after you are back.
        if (g.departing && !(g.laneGlow && g.laneGlow.red && g.laneGlow.until > g.t)) g.laneGlow = { lane: g.departBack ? g.departLane : nearestLane(), way: g.departing, red: false, until: g.t + 1.2 };
        // Still holding the steering towards that line, again and again? Count how long.
        if (set.depart === "assist" && !g.departYield && g.departCool > 0 && handWay !== 0 && handWay === g.departSide) {
          g.departPush = (g.departPush || 0) + dt;
          if (g.departPush >= DEPART_HOLD) { g.departYield = g.departSide; g.departYieldT = 5; g.departBack = 0; g.departing = 0; g.departPush = 0; say("Lane departure: you held the wheel, so it lets you through", 2.4); chime("off"); }
        } else if (handWay !== g.departSide || !(g.departCool > 0)) g.departPush = 0;
        g.departWas = g.departing;
        // How the car looks while it steers. The body points the way it is really moving, so it
        // swings into a lane change or a corner instead of sliding sideways. The front wheels turn
        // further than the body, quickly on the way in, and come back gradually as it straightens.
        var slideV = clamp((g.x - xWas) / Math.max(dt, 0.001), -8, 8), bendNow = turnTerm(g.s), ahead = g.v < -0.2 ? -1 : 1;
        // Only in a corner, though. On a straight road the car stays pointing straight ahead while
        // it moves across, and the view does not swing, as in the first version of the game.
        var cornerNow = bendNow !== 0 || !!g.blown || !!(g.turning && g.turning.x0 !== undefined && g.s - g.turning.start < g.turning.len + 12);
        var headTo = speed > 0.2 && cornerNow ? clamp(ahead * Math.atan2(slideV, Math.max(speed, 3)) + bendNow * 0.12, -0.6, 0.6) : 0;
        var wheelTo = speed > 0.2 ? clamp(headTo * 1.5 + bendNow * 0.3, -0.62, 0.62) : clamp((g.centring ? 0 : clamp(hand, -1, 1)) * 0.5, -0.62, 0.62);
        if (bendNow && speed > 0.2) wheelTo = bendNow * Math.max(0.3, bendNow * wheelTo);      // going round a corner, the front wheels are always turned into it
        if (g.wheelAng === undefined) { g.wheelAng = 0; g.bodyYaw = 0; }
        var wheelRate = (Math.abs(wheelTo) > Math.abs(g.wheelAng) || wheelTo * g.wheelAng < 0 ? 2.6 : 0.6) * dt;
        g.wheelAng += clamp(wheelTo - g.wheelAng, -wheelRate, wheelRate);
        // Adaptive headlights: the beams turn the way the car is being steered (into a corner with
        // the front wheels, and towards the lane it is moving to), by up to 15 degrees.
        var swivelTo = set.adaptive && g.lightsOn ? clamp(g.wheelAng * 0.55 + ahead * Math.atan2(slideV, Math.max(speed, 6)) * 1.4, -0.26, 0.26) : 0;
        g.swivel = (g.swivel || 0) + (swivelTo - (g.swivel || 0)) * Math.min(1, dt * 5);
        g.bodyYaw += (headTo - g.bodyYaw) * Math.min(1, dt * (Math.abs(headTo) > Math.abs(g.bodyYaw) ? 7 : 2.2));
        // Crossing into another lane over a solid line while steering yourself is a traffic violation.
        var laneNow = nearestLane();
        if (laneNow !== g.wasLane) {
          if (!g.centring && speed > 1 && solidAt(g.s) && !inJunction(g.s) && !g.blown) { g.solids++; gameOver("You crossed a solid line"); }
          // Changing lane without signalling that way is a minor. (Not while going round a corner.)
          // Only when you are steering: a lane change the car steers itself is signalled by the car.
          else if (!g.centring && speed > 1 && !inJunction(g.s) && !turnTerm(g.s) && !g.departYield) {      // (a lane change forced past lane departure already cost its minor)
            if (g.signal !== (laneNow > g.wasLane ? 1 : -1)) addMinor(NO_SIGNAL);
            // Moving over with a car closer than a Gap 2 distance in front or behind in the new lane is a minor too.
            if (!g.over && !laneRoom(laneNow, gap2(), gap2())) addMinor(TOO_CLOSE);
          }
          else if (g.centring && g.lane !== g.wasLane && !g.signal) { g.signal = g.lane > g.wasLane ? 1 : -1; g.signalT = 0; g.signalFrom = g.wasLane; }
          g.wasLane = laneNow;
        }
        // Speeding: 10 km/h or more over this road's limit for two seconds is a traffic violation.
        // It is counted once, and can be counted again after you have dropped back under the limit.
        // When the limit has just dropped at a new road you get a few seconds to slow down first.
        var limitNow = limitAt(g.s) / KMH, road = roadIndex(g.s);
        if (road !== g.limitRoad) { g.limitRoad = road; g.overT = g.wasFree ? -8 : -3; }      // off a road with no limit you get longer to slow down
        g.wasFree = unlimitedAt(g.s);
        if (g.v >= limitNow + 10 / KMH) {
          g.overT += dt;
          if (g.overT > 2 && !g.overFlag) { g.overFlag = true; g.speeding++; gameOver("You went over the " + limitShown(g.s) + " " + unitName() + " limit"); }
        } else { g.overT = Math.min(g.overT, 0); if (g.v <= limitNow) g.overFlag = false; }
        // ACC follows the speed limit. When the limit changes, the set speed moves with it and stays
        // as far under or over the new limit as it was the old one, never more than 5 km/h (3 mph)
        // either way. A road with no limit counts as 100 km/h (60 mph) for this.
        if (g.acc && !selfDriving() && !g.over && !g.done) {
          var accLimNow = limitAt(g.s);
          if (g.accLim !== undefined && g.accLim !== accLimNow) {
            var accSet = accFor(g.s, g.accOff || 0);
            if (Math.abs(accSet - g.setV) > 0.05) {
              g.setV = accSet; set.setKmh = g.setV * KMH; saveSettings();
              say((accLimNow < NO_LIMIT ? "Limit " + limitShown(g.s) : "No speed limit") + ": ACC set to " + shown(g.setV) + " " + unitName(), 2.8);
            }
          }
          g.accLim = accLimNow; g.accOff = accOffNow();
        } else g.accLim = undefined;
        var roadEnds = nextRoadAt(g.s);
        if (roadEnds - g.s < 265 && g.aheadTold !== roadEnds && limitAt(roadEnds + 1) < limitAt(g.s) && g.v > 3 && !g.over) {
          g.aheadTold = roadEnds;
          if (g.noteT <= 0 || !/Minor|Emergency|Brake|TAKE|Tyre/.test(g.note)) say("Speed limit " + limitShown(roadEnds + 1) + " " + unitName() + " ahead, in " + far(roadEnds - g.s), 3.2);
        }
        if (g.hazardT > 0) g.hazardT -= dt;
        // The turn signal cancels itself once you are settled in a new lane, or after 15 seconds.
        if (g.signal) {
          g.signalT += dt;
          var settled = Math.abs(g.x - (nearestLane() - 1) * LANE_W) < 0.45 && (!g.centring || nearestLane() === g.lane);
          // It is left on while you wait in a turn lane for a corner, however long the light takes.
          // That covers the whole corner: the approach, the junction itself, and the turn until you are out of it.
          var cornerK = nextMajor(g.s - 40), cornerAt = junctionAt(cornerK.k);
          var forCorner = g.signalTurn || !!g.pendingTurn || (turnOf(cornerK.k, nearestLane()) === g.signal && g.signal && g.s > cornerAt - 235 && g.s < cornerAt + 2) ||
            (g.turning && g.turning.dir === g.signal && g.s - g.turning.start <= g.turning.len + 6);
          if ((nearestLane() !== g.signalFrom && settled && !forCorner) || (g.signalT > 15 && !forCorner)) { g.signal = 0; g.signalTurn = false; }
        }
        var oneWay = oneWayAt(g.s), leftEdge = leftEdgeAt(g.s);      // on a one-way street the road ends at the left kerb
        var rightEdge = roadHalfAt(g.s), cornerNow = inJunction(g.s) || (g.turning && g.s < g.turning.start + g.turning.len + 10);
        g.offRoad = (g.x > rightEdge - 0.6 || g.x < leftEdge + 0.6) && !cornerNow;
        if (g.offRoad && speed > 3 && g.noteT <= 0) { say("Edge of the road: steer back", 1.2); chime("warn"); }
        // More than half the car over the edge line: you have left the road, and the drive is over.
        if (!cornerNow && !g.blown && speed > 0.5 && (g.x > rightEdge + 0.15 || (oneWay && g.x < leftEdge - 0.15))) gameOver("You drove off the road");
        // Going round a corner onto a wider road, the car is already heading for that road's lanes.
        var turnEdge = g.turning && g.s < g.turning.start + g.turning.len + 10 ? Math.max(rightEdge, rhOf(lanesAfter(g.turning.k))) : rightEdge;
        if (g.blown) g.x = clamp(g.x, leftEdge - 9, turnEdge + 9);      // thrown clear of the road, either side
        else g.x = clamp(g.x, leftEdge - (oneWay ? 1.2 : 2), turnEdge + 2.5);
        // Crossing the double centre line puts you on the wrong side of the road: a traffic violation.
        // A residential street has no centre line, so there you may use the other side to overtake,
        // as long as nothing is coming. (Once the centre line starts again you must be back.)
        var resHere = residentialAt(g.s);
        var over = !oneWay && !resHere && g.x < CENTRE + 0.85 && !inJunction(g.s);
        if (over && !g.overCentre && speed > 1 && !g.blown) { g.solids++; gameOver("You crossed the double centre line"); }
        g.overCentre = over;
        // On the other side of a residential street: you are told once, warned when a car is coming
        // or a junction is near, and it is still your job to be back in time. Meeting a car there is
        // a head-on crash, the far kerb is the edge of the road, and a junction has to be taken from
        // your own side.
        var across = resHere && !oneWay && g.x < CENTRE + 0.4 && !inJunction(g.s) && !g.blown && !g.over && !g.done;
        if (g.acrossT > 0) g.acrossT -= dt;
        // What the fog is like today, said once, shortly after you set off and when nothing else is being said.
        if (g.fogTell > 0 && !g.over && !g.done) {
          g.fogTell -= dt;
          if (g.fogTell <= 0 && g.noteT > 0) g.fogTell = 0.4;
          else if (g.fogTell <= 0) {
            var sees = g.fogVis >= 950 ? (mph() ? (g.fogVis / 1609.344).toFixed(1) + " mi" : (g.fogVis / 1000).toFixed(1) + " km") : (mph() ? Math.round(g.fogVis * 1.0936 / 50) * 50 + " yd" : Math.round(g.fogVis / 50) * 50 + " m");
            say("Fog today: you can see about " + sees + (g.fogVis < FOG_BANKS ? ", with thick banks" : ""), 4);
          }
        }
        if (across) {
          var toJunction = nextLight(g.s + 2.3).stop - (g.s + 2.3), coming = oncomingNear(20 + speed * 5, 5);
          if (!cornerNow && speed > 0.5 && g.x < leftEdge - 0.15) gameOver("You drove off the road");
          else if (toJunction < 8 && speed > 1) gameOver("You came to a junction on the wrong side of the road");
          else if (g.opp) { /* Self-driving is doing the passing: it watches the road itself */ }
          else if (!(g.acrossT > 0) && (coming || toJunction < 90)) { g.acrossT = 1.4; say(coming ? "Car coming: move back to your side" : "Junction ahead: move back to your side", 1.6); chime("warn"); }
          else if (!g.across) say("No centre line here: pass, then move back", 2.4);
        }
        g.across = across;

        // Did the front of the car just cross a stop line on red?
        if (g.v > 0) {
          var line = nextLight(was + 2.3, nearestLane());
          if (line.stop <= g.s + 2.3 && line.state === "red") { g.reds++; gameOver("You ran a red light"); }
        }
        // Major junctions: give the route instruction in good time, and turn if you go through in a turn lane.
        var major = nextMajor(g.s + 2.3);
        if (!g.free && major.k !== g.told && major.stop - g.s < 330 && g.v > 2) {
          g.told = major.k;
          say(["Turn left", "Go straight on", "Turn right"][major.want + 1] + " at the major junction: " + laneHint(major.k, major.want), 4.5);
        }
        if (g.turning) {
          var past = g.s - junctionAt(g.turning.k);
          if (g.s - g.turning.start > g.turning.len + 6 && past > 0 && past < g.turning.len + 60 && g.signal === g.turning.dir) { g.signal = 0; g.signalTurn = false; }   // out of the corner: signal off
          if (past > g.turning.len + 320) g.turning = null;                            // the corner is far behind now
        }
        // Zebra crossings: a warning in good time, and the rule itself.
        (g.zebNow || []).forEach(function (z) {
          var front = g.s + 2.3, busy = false, hit = false;
          z.people.forEach(function (who) {
            if (inTheWay(who, "early", g.x) && Math.abs(who.x - g.x) < 5.5) busy = true;     // someone close who has still to cross in front of you
            if (Math.abs(who.x - g.x) < 1.5) hit = true;
          });
          if (busy && !g.acc && g.v > 3 && z.s - front < 70 && z.s - front > 8 && g.zebTold !== z.id) { g.zebTold = z.id; say("Zebra crossing: give way to the people on it", 3); chime("warn"); }
          var on = front > z.s - 1.5 && g.s - 2.3 < z.s + 1.5;
          if (on && g.v > 0.8 && !g.over) {
            if (hit) gameOver("You hit a pedestrian");
            else if (busy && was + 2.3 <= z.s - 1.5) gameOver("You did not give way at a zebra crossing");
          }
        });
        g.pan += turnKappa(g.s) * g.v * dt * 270;              // the far hills swing right across as you turn
        var crossed = g.v > 0 ? majorCrossed(was, g.s) : -1;
        if (crossed >= 0) {
          var way = turnOf(crossed, nearestLane());           // the lane you arrive in: -1 left turn lane, 0 straight on, 1 right turn lane
          if (way === 0) routeCheck(crossed, 0);
          else if (selfDriving() && g.centring) beginTurn(crossed, way, junctionAt(crossed) - TURN_LEAD);   // Self-driving takes the corner by itself
          else {
            // Lane centring cannot turn, and neither does the car by itself. It carries straight
            // on unless you steer into the turn within the next few metres.
            g.pendingTurn = { k: crossed, dir: way, must: Math.abs(laneCode(crossed, nearestLane())) === 1 };
            if (g.centring) { g.overridden = true; syncCentring(); }
            say((way < 0 ? "Steer left" : "Steer right") + " now to take the turn", 3); chime("warn");
          }
        }
        if (g.pendingTurn) {
          var pend = g.pendingTurn, entered = junctionAt(pend.k) - TURN_LEAD;
          if (hand * pend.dir > 0) { g.pendingTurn = null; beginTurn(pend.k, pend.dir, g.s); }      // you steered that way: the turn starts here
          else if (g.s > entered + clamp(turnRadius(pend.k, pend.dir) - 7.5, 3, 10)) {             // too late: you went straight on
            g.pendingTurn = null;
            if (pend.must) gameOver("You went straight on from a turn-only lane");
            else routeCheck(pend.k, 0);                                                             // a lane with two arrows: straight on is allowed
          }
        }
        // Self-driving works the turn signal itself: on as it comes up to a corner in a turn lane,
        // and off again once it is round (that part is handled where the corner ends).
        if (selfDriving() && g.acc && g.centring && turnOf(major.k, nearestLane()) && g.lane === nearestLane()) {
          var toCornerStart = major.stop + stopBack(major.k) - TURN_LEAD - g.s, turnWay = turnOf(major.k, nearestLane());
          if (toCornerStart < 70 && toCornerStart > -1 && g.signal !== turnWay) { g.signal = turnWay; g.signalT = 0; g.signalFrom = nearestLane(); g.signalTurn = true; }
        }
        // A warning in good time: in a turn-only lane without Self-driving, you will have to steer.
        if (!(selfDriving() && g.centring) && g.v > 2 && turnOf(major.k, nearestLane()) && major.k !== g.warned && major.stop + stopBack(major.k) - TURN_LEAD - g.s < 70) {
          var warnWay = turnOf(major.k, nearestLane());
          g.warned = major.k;
          say(warnWay < 0 && jn(major.k).lights === "shared" ? "Turn left on green, but give way to oncoming cars" : (Math.abs(laneCode(major.k, nearestLane())) === 1 ? "Turn-only lane: steer " : "Signal on: steer ") + (warnWay < 0 ? "left" : "right") + " at the junction", 4);
        }
        if (g.safe > 0) g.safe -= dt;
        else {
          for (var i = 0; i < g.cars.length; i++) {
            var c = g.cars[i], d = c.s - g.s;
            if (Math.abs(d) < 4.9 && Math.abs(c.x - g.x) < 2.05) {       // the cars are 4.97 m long and 2.07 m wide as drawn
              g.bumps++; g.safe = 1.5; g.hazardT = 4;
              if (d > 0) { g.v = Math.min(g.v, c.v * 0.7); g.s = c.s - 5; } else { c.v *= 0.7; g.v = Math.max(g.v, 0); c.s = g.s - 5; }
              gameOver(d > 0 ? "You crashed into the car in front" : "You crashed into another car");
              break;
            }
          }
          for (var oi = 0; oi < g.onc.length && g.safe <= 0; oi++) {      // on the wrong side: you can meet a car head-on
            var on = g.onc[oi];
            if (!on.gone && Math.abs(on.s - g.s) < 4.5 && Math.abs(OPP_LANES[on.lane] - g.x) < 1.9) {
              g.bumps++; g.safe = 2; g.hazardT = 4; g.v = 0; on.v = 0;
              gameOver("Head-on crash on the wrong side of the road");
            }
          }
        }
        if (g.s >= g.goal && !g.done) { g.done = true; g.acc = false; chime("confirm"); payOut(); DRIVE_NEXT = { free: false, only: api.level + 1 }; api.win(); }   // the next level, if asked for, starts driving at once
      }

      // ---- Drawing the road with perspective
      function night() { return bank.time === "night"; }
      var LAMP = { red: "#ff3b2f", amber: "#ffb52e", green: "#3ddc84" };
      // ---- Drawing. The ground is a flat plane seen in true perspective from a camera that sits
      // behind the car and always looks the way the car is pointing. So when the road turns
      // through a right angle, the whole view really swings round by 90 degrees.
      var NEAR = 1.2, STEP = 3, BACK = 60, AHEAD = 279;       // metres: nearest thing drawn, slice length, how far back and ahead
      // With "sink" given (the three.js view), the sky and hills are still painted here, but every
      // shape on the ground and everything standing on it is handed to the sink to be built in 3D.
      function drawRoad(ctx, sink) {
        var dark = night(), col = api.col, i;
        var L = look();
        var grassA = L.grassA, grassB = L.grassB, roadA = L.roadA, roadB = L.roadB, paint = L.paint;
        var paintC = set.region === "na" ? PL.mix("#f0c230", roadA, dark ? 0.45 : 0.08) : paint;      // North America paints its centre lines yellow
        // Worn paint: some stretches of line have faded part of the way, or most of the way, back to tarmac.
        var worn = [[paint, PL.mix(paint, roadA, 0.45), PL.mix(paint, roadA, 0.72)], [paintC, PL.mix(paintC, roadA, 0.45), PL.mix(paintC, roadA, 0.72)]];
        // Broken road: the dark hole, its pale crumbled rim and loose pieces, a crack, and a newer patch of tarmac.
        var holeCol = PL.mix(roadA, "#0f1114", 0.62), rimCol = PL.mix(roadA, "#9a9c9f", dark ? 0.16 : 0.34), crackCol = PL.mix(roadA, "#0f1114", 0.5), patchCol = PL.mix(roadA, "#1d2026", 0.42), seamCol = PL.mix(roadA, "#0f1114", 0.72);
        if (sink) {
          var surface = {}; surface[grassA] = -1; surface[grassB] = -1; surface[roadA] = 1; surface[roadB] = 1; surface[patchCol] = 1;
          worn.forEach(function (set3) { set3.forEach(function (c) { if (!surface[c]) surface[c] = 2; }); });
          sink.begin(surface);
        }
        // 1. Where the road goes. Starting from the car, follow the road forwards and backwards,
        //    turning by its curve at every step. Everything is measured from the car: x metres
        //    to its right and z metres ahead of it. The car is g.x to the right of the road's middle.
        var nBack = Math.ceil(BACK / STEP), nAhead = Math.ceil(AHEAD / STEP), poses = new Array(nBack + nAhead + 1);
        //    A junction turn is followed in half-metre steps with its exact angle, so the road
        //    after a corner stays put instead of wobbling as you drive round.
        var bendsNow = [], kb = Math.max(0, Math.floor((g.s - BACK - J_FIRST) / J_EVERY) - 1), q;
        for (i = kb; i < kb + 5; i++) if (isMajor(i)) { var tb = turnAt(i); if (tb) bendsNow.push(tb); }
        function swing(a, b) {                               // how far the road turns between two points, in radians
          var sum = curveAt((a + b) / 2) * KAPPA * (b - a);
          for (var w = 0; w < bendsNow.length; w++) { var t = bendsNow[w]; sum += t.dir * Math.PI / 2 * (clamp((b - t.start) / t.len, 0, 1) - clamp((a - t.start) / t.len, 0, 1)); }
          return sum;
        }
        var SUB = 6, hop = STEP / SUB, px = -g.x, pz = 0, th = 0, at = g.s, dth, mid;
        poses[nBack] = { x: px, z: pz, th: 0 };
        for (i = 1; i <= nAhead; i++) {
          for (q = 0; q < SUB; q++) { dth = swing(at, at + hop); mid = th + dth / 2; px += Math.sin(mid) * hop; pz += Math.cos(mid) * hop; th += dth; at += hop; }
          poses[nBack + i] = { x: px, z: pz, th: th };
        }
        px = -g.x; pz = 0; th = 0; at = g.s;
        for (i = 1; i <= nBack; i++) {
          for (q = 0; q < SUB; q++) { dth = swing(at - hop, at); mid = th - dth / 2; px -= Math.sin(mid) * hop; pz -= Math.cos(mid) * hop; th -= dth; at -= hop; }
          poses[nBack - i] = { x: px, z: pz, th: th };
        }
        var s0 = g.s - nBack * STEP, sEnd = g.s + nAhead * STEP;
        function poseAt(s) {
          var f = clamp((s - s0) / STEP, 0, poses.length - 1.001), j = Math.floor(f), a = poses[j], b = poses[j + 1], t = f - j;
          return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, th: a.th + (b.th - a.th) * t };
        }
        function onRoad(s, lateral) {                       // a point this far along the road and this far right of its middle
          var p = poseAt(s);
          return [p.x + Math.cos(p.th) * lateral, p.z - Math.sin(p.th) * lateral];
        }
        // 2. Perspective. A ground point becomes a screen point; shapes are cut off where they pass behind the camera.
        function toScreen(pt) { var sc = FOCAL / (pt[1] + CAM_BACK); return [VW / 2 + pt[0] * sc, HORIZON + CAM_H * sc]; }
        function ground(pts, colour) {
          if (sink) { sink.poly(pts, colour); return; }
          var out = [], n = pts.length, edge = NEAR - CAM_BACK;
          for (var a = 0; a < n; a++) {
            var p = pts[a], q = pts[(a + 1) % n], pin = p[1] >= edge, qin = q[1] >= edge;
            if (pin) out.push(p);
            if (pin !== qin) { var t = (edge - p[1]) / (q[1] - p[1]); out.push([p[0] + (q[0] - p[0]) * t, edge]); }
          }
          if (out.length < 3) return;
          ctx.fillStyle = colour; ctx.beginPath();
          for (var b = 0; b < out.length; b++) { var sp = toScreen(out[b]); if (b) ctx.lineTo(sp[0], sp[1]); else ctx.moveTo(sp[0], sp[1]); }
          ctx.closePath(); ctx.fill();
        }
        function strip(from, to, left, right, colour) { ground([onRoad(from, left), onRoad(from, right), onRoad(to, right), onRoad(to, left)], colour); }
        function standing(pt) {                             // where something standing on the ground appears, and how big
          var zc = pt[1] + CAM_BACK;
          if (zc < 2) return null;
          var sc = FOCAL / zc;
          return { x: VW / 2 + pt[0] * sc, y: HORIZON + CAM_H * sc, scale: sc, z: zc };
        }
        // (nearJunction and majorZone, which say where the junctions' own ground is, are with the road model above.)

        // 3. Sky, far hills and grass
        var slide = g.pan - poseAt(g.s + 150).th * 150;       // the far scenery slides as the road bends, and swings right round in a turn
        PL.sky(ctx, L, VW, HORIZON, slide, g.pan);
        ctx.fillStyle = grassA; ctx.fillRect(0, HORIZON, VW, VIEW_H - HORIZON);
        // To keep the drawing quick, neighbouring slices that need the same thing are joined into
        // one long shape and filled once, instead of being filled one slice at a time.
        function along(left, right, colour, wanted) {
          var start = -1, last = poses.length - 1;
          for (var j = 0; j <= last; j++) {
            var ok = j < last && wanted(j);
            if (ok && start < 0) start = j;
            if (!ok && start >= 0) {
              var edgeL = [], edgeR = [], q;
              for (q = start; q <= j; q++) {
                edgeL.push([poses[q].x + Math.cos(poses[q].th) * left, poses[q].z - Math.sin(poses[q].th) * left]);
                edgeR.push([poses[q].x + Math.cos(poses[q].th) * right, poses[q].z - Math.sin(poses[q].th) * right]);
              }
              if (sink) sink.strip(edgeL, edgeR, colour);
              else ground(edgeL.concat(edgeR.reverse()), colour);
              start = -1;
            }
          }
        }
        // What each slice needs, worked out once.
        var sliceS = [], open = [], solid = [], dash = [], zone = [], nOwn = [], nOpp = [], carAt = nBack;
        for (i = 0; i < poses.length; i++) {
          var ss = s0 + i * STEP;
          sliceS.push(ss); zone.push(majorZone(ss + STEP / 2)); nOwn.push(lanesAt(ss + STEP / 2)); nOpp.push(oppAt(ss + STEP / 2));
          open.push(!zone[i] && !nearJunction(ss + STEP / 2, 5.5));
          solid.push(i > carAt - 4 && i < carAt + 70 && solidAt(ss + 1)); dash.push(Math.floor(ss / STEP) % 3 === 0 && i < carAt + 70);
        }
        // Stripes across the grass give a feeling of speed. Only the nearer ones are worth drawing.
        // (Only in the flat drawing. In 3D the grass has its own texture, and bands across it look wrong.)
        if (!sink) along(-70, 70, grassB, function (j) { return j < carAt + 55 && Math.floor(sliceS[j] / 6) % 2 === 0; });

        // 4. Junctions, drawn square to the road you arrive on: the side road, the road carrying
        //    straight on (when your way turns off it), and rounded kerbs at the four corners.
        var marks = [], things = [];
        var k0 = Math.max(0, Math.floor((s0 - J_FIRST) / J_EVERY) - 1);
        for (var k = k0 + 3; k >= k0; k--) {
          var J = junctionAt(k), half = halfOf(k), major = isMajor(k), back = stopBack(k);
          var frameS = J - (major ? TURN_LEAD + STEP : half + 4);    // a point just before the junction, where the road is still straight
          if (frameS < s0 + 1 || frameS > sEnd - 4) continue;
          if (major) {
            // A major junction is drawn once, as fixed ground: your road, the side road's two arms
            // with their own lanes and lines, and a kerb at each corner. The corners you can turn
            // round are shaped to the turn itself, so nothing shifts while you drive round.
            (function (k, J, back, f) {
              var sn = Math.sin(f.th), cs = Math.cos(f.th), lead = J - frameS;
              function inFrame(x, dz) { var d = dz + lead; return [f.x + sn * d + cs * x, f.z + cs * d - sn * x]; }
              function block(x1, x2, z1, z2, colour) { ground([inFrame(x1, z1), inFrame(x2, z1), inFrame(x2, z2), inFrame(x1, z2)], colour); }
              var jd = jn(k), G = crossGeo(k), nB = lanesAfter(k - 2), nA = lanesAfter(k);
              var rhB = rhOf(nB), rhA = rhOf(nA), mA = oppAfter(k);
              var oneB = oneWayAt(J - 20), leftB = oneB ? CENTRE : leftOf(oppAfter(k - 2)), leftA = oneB ? CENTRE : leftOf(mA), bends = turnDirAt(k);
              var zmax = Math.max(G.e2, G.w2), aR = TURN_LEAD + G.landR - rhB, bR = G.e1 + TURN_LEAD, aL = TURN_LEAD + G.landL + leftB, bL = G.w1 + TURN_LEAD;
              var nearEnd = -TURN_LEAD - STEP - 1.5, farEnd = bends ? 170 : zmax + 5.5 + STEP + 1.5;
              block(leftB, rhB, nearEnd, G.mid, roadA); block(leftA, rhA, G.mid, farEnd, roadA);
              block(0, 95, G.e1, G.e2, roadA); block(-95, 0, G.w1, G.w2, roadA);
              function fillet(cx, cz, sx, sz, a, b) {       // a rounded corner: tarmac out to a quarter curve, edged with a painted line
                var shape = [inFrame(cx, cz)], lineIn = [], lineOut = [], ox = cx + sx * a, oz = cz + sz * b;
                for (var q = 0; q <= 10; q++) {
                  var ang = q / 10 * Math.PI / 2, c = Math.cos(ang), n2 = Math.sin(ang);
                  shape.push(inFrame(ox - sx * a * c, oz - sz * b * n2));
                  lineIn.push(inFrame(ox - sx * (a - 0.1) * c, oz - sz * (b - 0.1) * n2));
                  lineOut.push(inFrame(ox - sx * (a + 0.14) * c, oz - sz * (b + 0.14) * n2));
                }
                ground(shape, roadA);
                if (sink) sink.strip(lineIn, lineOut, paint);
                else ground(lineIn.concat(lineOut.reverse()), paint);
              }
              fillet(rhB, G.e1, 1, -1, aR, bR); fillet(leftB, G.w1, -1, -1, aL, bL);
              fillet(rhA, G.e2, 1, 1, 5, 5); fillet(leftA, G.w2, -1, 1, 5, 5);
              // Your road's edge lines, up to the corner and on from the far side.
              block(rhB - 0.2, rhB, nearEnd, -TURN_LEAD, paint); block(leftB, leftB + 0.2, nearEnd, -TURN_LEAD, paint);
              block(rhA - 0.2, rhA, G.e2 + 5, farEnd, paint); block(leftA, leftA + 0.2, G.w2 + 5, farEnd, paint);
              if (bends) {                                    // your way turns off: the road straight ahead keeps its own lines
                if (!oneB) { block(CENTRE - 0.32, CENTRE - 0.16, zmax + 5, farEnd, paintC); block(CENTRE + 0.02, CENTRE + 0.18, zmax + 5, farEnd, paintC); }
                for (var dz = zmax + 8; dz < farEnd - 4; dz += 9) for (var sl = 1; sl < nA; sl++) block(3.5 * sl - 5.34, 3.5 * sl - 5.16, dz, dz + 3, paint);
              }
              // The side road's arms. Each has exactly the lanes and lines of the road a turn that way leads onto.
              var flowE = jd.cross === "east", landOne = flowE ? G.landR : G.landL, dirOne = flowE ? 1 : -1;
              [[1, rhB + aR, rhA + 5, G.e1, G.e2, G.landR], [-1, aL - leftB, 5 - leftA, G.w1, G.w2, G.landL]].forEach(function (arm) {
                var sx = arm[0], x0 = Math.max(arm[1], arm[2]), z1 = arm[3], z2 = arm[4], land = arm[5], R = TURN_LEAD + land;
                function bar(xa, xb, za, zb, colour) { block(sx > 0 ? xa : -xb, sx > 0 ? xb : -xa, Math.min(za, zb), Math.max(za, zb), colour || paint); }
                var solids = [], dashes = [];
                var al;
                if (G.two) {
                  solids.push(G.mid - 0.26, G.mid + 0.1);
                  for (al = 1; al < nA; al++) dashes.push(land - sx * (3.5 * al - 5.25));      // between the lanes going your way
                  for (al = 1; al < mA; al++) dashes.push(land + sx * (5.75 + 3.5 * al));      // and between the lanes coming back
                } else for (al = 1; al < nA; al++) dashes.push(landOne - dirOne * (3.5 * al - 5.25));
                bar(arm[1], 95, z1, z1 + 0.2); bar(arm[2], 95, z2 - 0.2, z2);
                solids.forEach(function (zz) { bar(x0, 95, zz, zz + 0.16, paintC); });
                var arcEnd = J - TURN_LEAD + R * Math.PI / 2;     // dashes are spaced the way they will be once you are on that road
                for (var m = Math.ceil((arcEnd + x0 - R) / STEP); R + m * STEP - arcEnd < 92; m++) {
                  if (((m % 3) + 3) % 3) continue;
                  var dx = R + m * STEP - arcEnd;
                  for (var di = 0; di < dashes.length; di++) bar(dx, dx + STEP, dashes[di] - 0.09, dashes[di] + 0.09);
                }
              });
              if (!G.two) {                                   // one-way: arrow signs on the far corners
                things.push({ at: inFrame(rhA + 7, G.e2 + 1.6), oneway: dirOne, th: f.th });
                things.push({ at: inFrame(leftA - 7, G.w2 + 1.6), oneway: dirOne, th: f.th });
              }
              // Your stop line, and the lights on the far side where you can see them while you wait.
              marks.push(function () {
                block(CENTRE + 0.4, rhB - 0.2, -back, -back + 0.5, paint);
                if (g.lineShow && g.lineK === k) {               // your lane's part of the line: red for stopping, green for going
                  var mine = LANES[nearestLane()];
                  block(mine - 1.7, mine + 1.7, -back - 0.2, -back + 0.8, g.lineShow === "go" ? col.go : "#e2352b");
                }
              });
              var states = [lightShow(k, 0), lightShow(k, 1), lightShow(k, 2), lightShow(k, 3)];
              var dirs = [0, 1, 2, 3].map(function (l) { return l < nB ? laneCode(k, l) : null; });
              things.push({ at: inFrame(0, -back - 9), arrows: true, dirs: dirs, th: f.th });
              if (jd.lights === "arrows") things.push({ at: inFrame(0, zmax + 2), gantry: states, dirs: dirs, th: f.th });
              else {
                things.push({ at: inFrame(oneB ? leftA - 1 : CENTRE - 0.07, G.w2 + (oneB ? 6 : 2)), light: states[1], th: f.th });
                things.push({ at: inFrame(rhA + 1.2, G.e2 + 6), light: states[1], th: f.th });
              }
              {                                                // cars on the side road, each in a real lane: waiting for their green, then crossing
                var oneRows = [], ol; for (ol = 0; ol < nA; ol++) oneRows.push(landOne - dirOne * (3.5 * ol - 3.5));
                var eastRows = [G.landR + 3.5, G.landR + (nA > 1 ? 0 : 3.5)], westRows = [G.landR + 7.5, G.landR + (mA > 1 ? 11 : 7.5)];
                for (var cc = 0; cc < 3; cc++) {
                  var heads = G.two ? (cc % 2 ? -1 : 1) : dirOne;
                  var across = crossAlong(k, cc, Math.max(rhA, -leftA) + 1);
                  if (across === null) continue;
                  var row = G.two ? (heads > 0 ? eastRows : westRows)[cc >> 1] : oneRows[cc % oneRows.length];
                  var parked = trafficLook({}, k + cc * 3); things.push({ at: inFrame(heads * across, row), side: parked.colour, paint: parked.paint, kind: parked.kind, th: f.th + heads * Math.PI / 2 });
                }
              }
            })(k, J, back, poseAt(frameS));
            if (J + farOf(k) < sEnd - 2 && !oneWayAt(J + farOf(k)) && !turnDirAt(k)) (function (s) { marks.push(function () { strip(s - 0.5, s, leftOf(oppAt(s)) + 0.3, CENTRE - 0.4, paint); }); })(J + farOf(k));
            continue;
          }
          var rhK = roadHalfAt(J), lfK = leftEdgeAt(J);
          (function (k, J, half, major, back, f) {
            var sn = Math.sin(f.th), cs = Math.cos(f.th), lead = J - frameS;
            function inFrame(x, dz) {                         // x metres right of the road's middle, dz metres past the junction's middle
              var d = dz + lead;
              return [f.x + sn * d + cs * x, f.z + cs * d - sn * x];
            }
            function block(x1, x2, z1, z2, colour) { ground([inFrame(x1, z1), inFrame(x2, z1), inFrame(x2, z2), inFrame(x1, z2)], colour); }
            if (turnDirAt(k)) {                               // your way turns here, so show the road that carries straight on
              block(lfK, rhK, half - 1, half + 170, roadA);
              block(lfK, lfK + 0.2, half + 5, half + 170, paint); block(rhK - 0.2, rhK, half + 5, half + 170, paint);
              block(CENTRE - 0.32, CENTRE - 0.16, half + 5, half + 170, paint); block(CENTRE + 0.02, CENTRE + 0.18, half + 5, half + 170, paint);
            }
            block(-95, 95, -half, half, roadA);               // the side road
            block(-95, lfK - 5, -half, -half + 0.2, paint); block(rhK + 5, 95, -half, -half + 0.2, paint);
            block(-95, lfK - 5, half - 0.2, half, paint); block(rhK + 5, 95, half - 0.2, half, paint);
            // The side road's own markings show what kind of road it is.
            var jd = jn(k);
            [[-95, lfK - 6], [rhK + 6, 95]].forEach(function (span) {
              if (jd.cross === "two") {                        // two-way: a double line down the middle
                block(span[0], span[1], -0.3, -0.12, paint); block(span[0], span[1], 0.12, 0.3, paint);
              }
              var lines = jd.cross === "two" ? (half >= 9 ? [-half / 2, half / 2] : []) : [0];   // dashes between lanes going the same way
              lines.forEach(function (zz) { for (var dx = span[0]; dx < span[1] - 4; dx += 10) block(dx, dx + 4, zz - 0.08, zz + 0.08, paint); });
            });
            if (jd.cross !== "two") {                          // one-way: arrow signs on the far corners
              var flow = jd.cross === "east" ? 1 : -1;
              things.push({ at: inFrame(rhK + 7, half + 1.6), oneway: flow, th: f.th });
              things.push({ at: inFrame(lfK - 7, half + 1.6), oneway: flow, th: f.th });
            }
            // Rounded kerbs: each corner is filled in with tarmac out to a quarter circle, edged with a painted line.
            var R = 5;
            [[rhK, 1], [lfK, -1]].forEach(function (side) {
              [-1, 1].forEach(function (farSide) {
                var cx = side[0], sx = side[1], cz = farSide * half, shape = [inFrame(cx, cz)], lineIn = [], lineOut = [];
                for (var a = 0; a <= 8; a++) {
                  var ang = a / 8 * Math.PI / 2, ox = cx + sx * R, oz = cz + farSide * R;
                  shape.push(inFrame(ox - sx * R * Math.cos(ang), oz - farSide * R * Math.sin(ang)));
                  lineIn.push(inFrame(ox - sx * (R - 0.1) * Math.cos(ang), oz - farSide * (R - 0.1) * Math.sin(ang)));
                  lineOut.push(inFrame(ox - sx * (R + 0.14) * Math.cos(ang), oz - farSide * (R + 0.14) * Math.sin(ang)));
                }
                ground(shape, roadA);
                if (sink) sink.strip(lineIn, lineOut, paint);
                else ground(lineIn.concat(lineOut.reverse()), paint);
              });
            });
            // Your stop line, and the lights on the far side where you can see them while you wait.
            marks.push(function () {
              block(CENTRE + 0.4, rhK - 0.2, -back, -back + 0.5, paint);
              if (g.lineShow && g.lineK === k) {                 // your lane's part of the line: red for stopping, green for going
                var mine = LANES[nearestLane()];
                block(mine - 1.7, mine + 1.7, -back - 0.2, -back + 0.8, g.lineShow === "go" ? col.go : "#e2352b");
              }
            });
            var states = [lightShow(k, 0), lightShow(k, 1), lightShow(k, 2), lightShow(k, 3)];
            var dirs = [turnOf(k, 0), 0, turnOf(k, 2)];
            if (major) things.push({ at: inFrame(0, -back - 9), arrows: true, dirs: dirs, th: f.th });
            else {                                             // a small junction is straight on only: say so with an arrow in each lane
              var ahead = [], nHere = lanesAt(J - back - 9);
              for (var ai = 0; ai < 4; ai++) ahead.push(ai < nHere ? 0 : null);
              things.push({ at: inFrame(0, -back - 9), arrows: true, dirs: ahead, th: f.th });
            }
            if (major && jd.lights === "arrows") things.push({ at: inFrame(0, half + 2), gantry: states, dirs: [0, 1, 2, 3].map(function (l) { return l < lanesAt(J - back - 9) ? laneCode(k, l) : null; }), th: f.th });
            else {
              things.push({ at: inFrame(CENTRE - 0.07, half + 2), light: states[1], th: f.th });
              things.push({ at: inFrame(rhK + 1.2, half + 2), light: states[1], th: f.th });
            }
            {                                                  // cars on the side road: waiting for their green, then crossing
              for (var cc = 0; cc < (half >= 9 ? 3 : 2); cc++) {
                // Each crossing car goes the way its side of the road goes: all one way in a one-way street.
                var heads = jd.cross === "east" ? 1 : (jd.cross === "west" ? -1 : (cc % 2 ? -1 : 1));
                var across = crossAlong(k, cc, Math.max(rhK, -leftEdgeAt(J - 1)) + 1);
                if (across === null) continue;
                var row = jd.cross === "two" ? -heads * half * (cc === 2 ? 0.72 : 0.4) : (cc - 0.5) * 3.4;
                var parked = trafficLook({}, k + cc * 3); things.push({ at: inFrame(heads * across, row), side: parked.colour, paint: parked.paint, kind: parked.kind, th: f.th + heads * Math.PI / 2 });
              }
            }
          })(k, J, half, major, back, poseAt(frameS));
          // The oncoming cars' stop line follows the road they arrive on, which is your road beyond the junction.
          if (J + farOf(k) < sEnd - 2 && !oneWayAt(J + farOf(k))) (function (s) { marks.push(function () { strip(s - 0.5, s, leftOf(oppAt(s)) + 0.3, CENTRE - 0.4, paint); }); })(J + farOf(k));
        }

        // Zebra crossings: stripes right across the road, and whoever is walking on them.
        var rainy = bank.weather === "rain";
        (g.zebNow || []).forEach(function (z) {
          if (z.s < s0 + 3 || z.s > sEnd - 3) return;
          marks.push(function () { for (var zx = leftEdgeAt(z.s) + 0.5; zx < roadHalfAt(z.s) - 0.6; zx += 1.25) strip(z.s - 1.5, z.s + 1.5, zx, zx + 0.62, paint); });
          var facing = poseAt(z.s).th;
          z.people.forEach(function (who) { things.push({ at: onRoad(z.s + who.off, who.x), person: { look: PL.person(who.seed || 1), pose: rainy && hash(who.seed || 1) < 0.7 ? "umbrella" : "walk", ph: g.t * who.v * 4.2 + who.off * 9 }, th: facing + (who.dir > 0 ? Math.PI / 2 : -Math.PI / 2) }); });
        });
        // 5. Your road and its markings.
        var oneSlice = sliceS.map(function (ss) { return oneWayAt(ss + STEP / 2); });
        // The tarmac and its edge lines, as wide as the road is there: one to four lanes each way.
        function isOpen(j) { return open[j]; }
        // Paint wears. Each line is looked at 42 m at a time: most of it is fresh, some has faded
        // part of the way back to tarmac, and a little has nearly gone, with bits missing.
        function painted(left, right, set3, line, wanted) {
          // On a stretch where the lines are worn out altogether, every line is at its faintest and half of it is missing.
          function gone(j) { return zoneAmount(sliceS[j], "lines") > 0.5; }
          function wear(j) { if (gone(j)) return 2; var h = hash(Math.floor(sliceS[j] / 42) * 3.3 + line * 9.7); return h < 0.56 ? 0 : (h < 0.82 ? 1 : 2); }
          along(left, right, set3[0], function (j) { return wanted(j) && wear(j) === 0; });
          along(left, right, set3[1], function (j) { return wanted(j) && wear(j) === 1; });
          along(left, right, set3[2], function (j) { return wanted(j) && wear(j) === 2 && hash(Math.floor(sliceS[j] / STEP) * 0.37 + line) > (gone(j) ? 0.55 : 0.2); });
        }
        [1, 2, 3, 4].forEach(function (w) {
          along(leftOf(w), CENTRE + 0.05, roadA, function (j) { return !zone[j] && !oneSlice[j] && nOpp[j] === w; });
          painted(leftOf(w), leftOf(w) + 0.2, worn[0], 1, function (j) { return open[j] && !oneSlice[j] && nOpp[j] === w; });
          along(CENTRE, rhOf(w), roadA, function (j) { return !zone[j] && nOwn[j] === w; });
          painted(rhOf(w) - 0.44, rhOf(w) - 0.24, worn[0], 2, function (j) { return open[j] && nOwn[j] === w; });      // the edge line sits as far from the outer lane's middle as a lane line does
        });
        // A two-way street has a double centre line and two oncoming lanes. A one-way street has
        // neither: the road is only your own lanes.
        var resSlice = sliceS.map(function (ss) { return residentialAt(ss + STEP / 2); });
        function twoWay(j) { return open[j] && !oneSlice[j]; }
        function lined(j) { return twoWay(j) && !resSlice[j]; }      // a residential street has no centre line
        function oneOpen(j) { return open[j] && oneSlice[j]; }
        painted(CENTRE - 0.24, CENTRE - 0.04, worn[1], 3, lined); painted(CENTRE + 0.24, CENTRE + 0.44, worn[1], 4, lined);    // double solid centre line
        [1, 2, 3].forEach(function (w) { painted(-5.83 - 3.5 * w, -5.67 - 3.5 * w, worn[0], 4 + w, function (j) { return twoWay(j) && dash[j] && nOpp[j] > w; }); });   // dashes between the oncoming lanes
        painted(CENTRE + 0.24, CENTRE + 0.44, worn[0], 4, oneOpen);                                                      // the left edge line                                  // dashes between the two oncoming lanes
        // Lane lines are dashes, except where they are solid and you may not change lane.
        function laneLine(j) { return open[j] && (dash[j] || solid[j]); }
        [1, 2, 3].forEach(function (w) { painted(3.5 * w - 5.34, 3.5 * w - 5.16, worn[0], 7 + w, function (j) { return laneLine(j) && nOwn[j] > w; }); });
        // Broken road. Every 30 m of road has, or has not, one worn spot: a pothole with a crumbled
        // rim and loose pieces lying round it, a crack that wanders along the road, or a patch of
        // newer, darker tarmac. Which one depends only on how far along the road it is, so the road
        // is the same in every place. A pothole knocks the car when a wheel goes through it (see roughRoad).
        function spot(cx, cs, pts, colour) {                 // a shape on the road, given by its corners as [across, along] from its middle
          var mid = onRoad(cs, cx), rim = pts.map(function (pt) { return onRoad(cs + pt[1], cx + pt[0]); });
          for (var q = 0; q < rim.length; q++) ground([mid, rim[q], rim[(q + 1) % rim.length]], colour);
        }
        function blob(seed, n, r, stretch) {                 // a rough round shape with n corners
          var out = [];
          for (var q = 0; q < n; q++) { var a = q / n * 6.283, rr = r * (0.72 + 0.5 * hash(seed + q * 1.9)); out.push([Math.cos(a) * rr, Math.sin(a) * rr * stretch]); }
          return out;
        }
        for (var dc = Math.floor(s0 / 30); dc * 30 < Math.min(sEnd, g.s + 175); dc++) {
          var spotNow = wornSpot(dc);
          if (!spotNow || spotNow.s < s0 + 5 || spotNow.s > sEnd - 9) continue;
          var dr = spotNow.kind === "hole" ? 0 : (spotNow.kind === "crack" ? 0.3 : 0.5), ds = spotNow.s, dx = spotNow.x;
          if (dr < 0.2) {                                    // a pothole
            var hr = spotNow.r;
            spot(dx, ds, blob(dc, 9, hr * 1.4, 1.3), rimCol); spot(dx + 0.04, ds + 0.06, blob(dc + 40, 8, hr, 1.3), holeCol);
            for (var bit = 0; bit < 6; bit++) {              // the broken pieces lying round it
              var ba = hash(dc + bit * 3.7) * 6.283, bd = hr * (1.55 + hash(dc * 1.3 + bit) * 1.5);
              spot(dx + Math.cos(ba) * bd, ds + Math.sin(ba) * bd * 1.3, blob(dc + bit * 11, 4, 0.08 + hash(dc + bit) * 0.07, 1.2), bit % 3 ? rimCol : holeCol);
            }
          } else if (dr < 0.4) {                             // a crack, with two short branches
            var kx = dx, ks = ds, wide = 0.035 + hash(dc * 4.4) * 0.03;
            for (var seg = 0; seg < 7; seg++) {
              var nx = kx + (hash(dc * 1.7 + seg * 2.9) - 0.5) * 0.9, ns = ks + 0.5 + hash(dc + seg * 1.3) * 0.7;
              ground([onRoad(ks, kx - wide), onRoad(ks, kx + wide), onRoad(ns, nx + wide), onRoad(ns, nx - wide)], crackCol);
              if (seg === 2 || seg === 4) { var bx = kx + (seg === 2 ? 0.85 : -0.75), bs = ks + 0.45; ground([onRoad(ks - wide, kx), onRoad(ks + wide, kx), onRoad(bs + wide, bx), onRoad(bs - wide, bx)], crackCol); }
              kx = nx; ks = ns;
            }
          } else {                                           // a patch of newer tarmac, sealed round its edge
            var pw = 0.6 + hash(dc * 6.1) * 0.6, pl = 1.6 + hash(dc * 8.7) * 2.2;
            strip(ds - 0.07, ds + pl + 0.07, dx - pw - 0.07, dx + pw + 0.07, seamCol); strip(ds, ds + pl, dx - pw, dx + pw, patchCol);
          }
        }
        if (g.centring) {                                    // lane centring shows the lane it is holding as two green guide lines
          var lx = LANES[g.lane];
          function guide(j) { return j > carAt && j < carAt + 20; }
          along(lx - LANE_W / 2 + 0.25, lx - LANE_W / 2 + 0.42, col.go, guide); along(lx + LANE_W / 2 - 0.42, lx + LANE_W / 2 - 0.25, col.go, guide);
        }
        marks.forEach(function (draw) { draw(); });
        // Lane departure: the marking on the side you are leaving changes colour, keeping its own
        // shape (dashes stay dashes, a solid line stays solid). Green for an ordinary departure,
        // red when emergency lane departure has stepped in.
        // lsW: which line, counted from the left: 0 is the centre (or left edge), then the lines
        // between your lanes, and the last is the right edge. Gives back whether anything was painted there.
        function glowLine(lsW, lsCol) {
          var lsN = lanesAt(g.s), drew = false;
          var lsNear = function (j) { return sliceS[j] > g.s - 6 && sliceS[j] < g.s + 48; };
          var lsLine = function (left, right, wanted) { for (var j = 0; j < sliceS.length - 1; j++) if (lsNear(j) && wanted(j)) drew = true; along(left - 0.05, right + 0.05, lsCol, function (j) { return lsNear(j) && wanted(j); }); };
          if (lsW >= 1 && lsW < lsN) lsLine(3.5 * lsW - 5.34, 3.5 * lsW - 5.16, function (j) { return laneLine(j) && nOwn[j] > lsW; });              // a line between two of your lanes
          else if (lsW >= lsN) lsLine(rhOf(lsN) - 0.44, rhOf(lsN) - 0.24, function (j) { return open[j] && nOwn[j] === lsN; });                       // the right edge line
          else { lsLine(CENTRE + 0.24, CENTRE + 0.44, function (j) { return lined(j) || oneOpen(j); }); lsLine(CENTRE - 0.24, CENTRE - 0.04, lined); }      // the double centre line, or a one-way street's left edge line
          return drew;
        }
        if (g.laneGlow && g.laneGlow.until > g.t && !g.over) {
          var ls = g.laneGlow, lsCol = ls.red ? "#ff2a1f" : "#25d366";
          if (!glowLine(ls.way > 0 ? ls.lane + 1 : ls.lane, lsCol)) { var lsAt = ((ls.lane - 1) + ls.way * 0.5) * LANE_W; strip(g.s - 3, g.s + 14, lsAt - 0.1, lsAt + 0.1, lsCol); }      // nothing painted there (a residential street's middle, or a junction): a plain line where it would be
        }
        // A lane change with a car in the way, or a signal towards a line you may not cross: that
        // marking turns red in the same way, keeping its own dashes or its solid line.
        if (g.lcRed && !g.over) glowLine(g.lcRed.line, "#ff2a1f");

        // Night: everything beyond the headlights sinks into the dark, and the headlights
        // light a pool of road in front of your car.
        if (dark && !sink) {
          var fade = ctx.createLinearGradient(0, HORIZON, 0, VIEW_H);
          var hk = g.lightsOn ? g.highK || 0 : 0, lit = g.lightsOn ? 1 : 0;      // your headlights: off, low beam, or up to high beam
          fade.addColorStop(0, "rgba(3,6,11," + (0.9 - 0.12 * hk) + ")"); fade.addColorStop(0.3, "rgba(3,6,11," + (lit ? 0.66 - 0.2 * hk : 0.86) + ")"); fade.addColorStop(1, "rgba(3,6,11," + (lit ? 0.3 : 0.7) + ")");
          ctx.fillStyle = fade; ctx.fillRect(0, HORIZON, VW, VIEW_H - HORIZON);
          var carY = HORIZON + CAM_H * FOCAL / CAM_BACK, poolY = HORIZON + CAM_H * FOCAL / (CAM_BACK + 13);
          ctx.save(); ctx.translate(VW / 2, poolY); ctx.scale(1, 0.42);
          var pool = ctx.createRadialGradient(0, 0, 6, 0, 0, 150);
          pool.addColorStop(0, "rgba(255,244,206," + 0.34 * lit + ")"); pool.addColorStop(0.55, "rgba(255,244,206," + 0.13 * lit + ")"); pool.addColorStop(1, "rgba(255,244,206,0)");
          ctx.fillStyle = pool; ctx.beginPath(); ctx.arc(0, 0, 150, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.fillStyle = "rgba(255,244,206," + (0.045 + 0.07 * hk) * lit + ")";           // the beams reaching out from the car, kept faint
          ctx.beginPath(); ctx.moveTo(VW / 2 - 16, carY - 22); ctx.lineTo(VW / 2 - 70, HORIZON + 14); ctx.lineTo(VW / 2 + 70, HORIZON + 14); ctx.lineTo(VW / 2 + 16, carY - 22); ctx.closePath(); ctx.fill();
        }

        // 6. Things standing on the ground, far to near: trees, signs, lights and cars.
        for (var ts = Math.ceil(s0 / 20) * 20; ts < sEnd; ts += 20) {
          if (nearJunction(ts, 8)) continue;
          var idx = ts / 20, wobble = Math.abs(Math.sin(idx * 12.9898) * 43758.5453) % 1;
          var leftSide = idx % 2 === 0, sideX = leftSide ? leftEdgeAt(ts) - 3 - wobble * 5 : roadHalfAt(ts) + 3 + wobble * 5;
          if (residentialAt(ts)) {                             // a residential street: houses with gardens, and a park now and then
            var rEdge = leftSide ? leftEdgeAt(ts) : roadHalfAt(ts), rOut = leftSide ? -1 : 1, block = Math.floor(idx / 2) % 6;
            if (block === 4 || block === 5) {                  // the park: trees in a loose row, and a lamp by the road
              things.push({ at: onRoad(ts, rEdge + rOut * (5 + wobble * 4)), tree: 1 + wobble * 0.6 });
              things.push({ at: onRoad(ts + 9, rEdge + rOut * (11 + wobble * 6)), tree: 0.8 + wobble * 0.5 });
              if (block === 4) things.push({ at: onRoad(ts + 4, rEdge + rOut * 1.3), lamp: rOut, th: poseAt(ts).th });
            } else {
              things.push({ at: onRoad(ts, rEdge + rOut * (11 + wobble * 2)), house: 1, kind: Math.floor(wobble * 60) % 5, th: poseAt(ts).th });
              if (wobble > 0.45) things.push({ at: onRoad(ts + 9, rEdge + rOut * 4), tree: 0.55 + wobble * 0.3 });
            }
          } else if (L.side === "cactus") {                    // desert: a cactus here and there, standing well back
            var cd = 3 + wobble * 21; if (cd > 8 && cd < 19) cd += 12;      // the strip from 8 to 19 m out is left clear: that is where the camels walk
            if (wobble < 0.62) things.push({ at: onRoad(ts, leftSide ? leftEdgeAt(ts) - cd : roadHalfAt(ts) + cd), cactus: 0.7 + wobble, spin: wobble * 6 });
          } else if (L.side === "city") {                      // city: glass towers behind the pavement, and street trees
            // City: a row of street buildings behind the pavement with glass towers rising behind them,
            // palms along the kerb and a street lamp now and then.
            var edgeX = leftSide ? leftEdgeAt(ts) : roadHalfAt(ts), out = leftSide ? -1 : 1, facing = poseAt(ts).th;
            if (!nearJunction(ts, 26)) {
              var shopW = 17 + wobble * 2.5, storeys = 3 + Math.floor(wobble * 30) % 3;
              things.push({ at: onRoad(ts, edgeX + out * (8 + 7)), shop: storeys * 3.6 + 1.2, w: 14, d: shopW, kind: Math.floor(wobble * 50) % 5, th: facing });
              if (Math.floor(idx) % 3 === 0) things.push({ at: onRoad(ts, edgeX + out * (34 + wobble * 8)), tower: 34 + Math.floor(wobble * 7) * 7, w: 18, d: 20, kind: Math.floor(wobble * 40) % 4, th: facing });
            }
            if (Math.floor(idx) % 4 === 1) things.push({ at: onRoad(ts, edgeX + out * 1.3), lamp: out, th: facing });
            else things.push({ at: onRoad(ts, edgeX + out * 3.2), palm: 0.9 + wobble * 0.35, spin: wobble * 6 });
          } else things.push({ at: onRoad(ts, sideX), tree: 0.8 + wobble * 0.6 });
        }
        things.forEach(function (th) { if (th.tree) { th.kind = Math.floor(th.tree * 977) % 3; th.spin = (th.tree * 37) % 6.283; } });      // three shapes of tree, each turned its own way

        // People. The roadside is divided into plots 60 m long, and a plot's number decides, the
        // same way every time, who is there. Everyone is 165 to 190 cm tall, in dark or khaki
        // trousers and a shirt of any colour (see DrivePlaces.person).
        //   Green hills: people walking a path by the road or across the grass, and pairs standing talking.
        //   City: people walking the pavement, friends talking at a wooden table, and cyclists on the road.
        //         In rain the walkers put up umbrellas or run for it, and the tables are empty.
        //   Desert: riders on camels, alone or in a line of two or three.
        //   Residential streets, in any place: someone walking past the houses.
        function onLoop(mid, half, a, b, u) {                // a walking loop: out along the road at distance a from its middle, back at distance b
          var r = Math.abs(b - a) / 2, turn = Math.PI * r, lap = 4 * half + 2 * turn, sgn = b > a ? 1 : -1, f;
          u = ((u % lap) + lap) % lap;
          if (u < 2 * half) return { s: mid - half + u, x: a, head: 0 };
          u -= 2 * half;
          if (u < turn) { f = u / r; return { s: mid + half + r * Math.sin(f), x: a + sgn * r * (1 - Math.cos(f)), head: sgn * f }; }
          u -= turn;
          if (u < 2 * half) return { s: mid + half - u, x: b, head: Math.PI };
          f = (u - 2 * half) / r;
          return { s: mid - half - r * Math.sin(f), x: b - sgn * r * (1 - Math.cos(f)), head: Math.PI + sgn * f };
        }
        function walker(mid, half, a, b, from, seed) {
          var kind = rainy ? (hash(seed * 3.3 + 1) < 0.68 ? "umbrella" : "run") : "walk", v = kind === "run" ? 3.7 : 1.15 + hash(seed * 5.1) * 0.4;
          var q = onLoop(mid, half, a, b, from + v * g.t);
          things.push({ at: onRoad(q.s, q.x), th: poseAt(q.s).th + q.head, person: { look: PL.person(seed), pose: kind, ph: (from + v * g.t) * (kind === "run" ? 2.5 : 4.4) } });
        }
        var PLOT = 60;
        for (var plot = Math.floor((g.s - 45) / PLOT); plot * PLOT < g.s + 150; plot++) {
          var pm = plot * PLOT + PLOT / 2;
          if (pm < 60 || nearJunction(pm, 38)) continue;
          for (var ps = 0; ps < 2; ps++) {
            var po = ps ? 1 : -1, seed = plot * 2 + ps + 0.37, pr = hash(seed * 1.7), pe = po < 0 ? leftEdgeAt(pm) : roadHalfAt(pm), pn, pc;
            if (residentialAt(pm - 28) || residentialAt(pm + 28)) {
              if (pr < 0.5) walker(pm, 20, pe + po * 2.2, pe + po * 3.4, hash(seed) * 90, seed);
            } else if (L.side === "cactus") {
              if (pr < 0.5) for (pn = 1 + Math.floor(hash(seed * 2.9) * 3), pc = 0; pc < pn; pc++) {
                var cq = onLoop(pm, 22, pe + po * 10.5, pe + po * 16.5, hash(seed) * 120 + pc * 4.8 + 1.2 * g.t);
                things.push({ at: onRoad(cq.s, cq.x), th: poseAt(cq.s).th + cq.head, camel: { look: PL.person(seed + pc * 13.1), ph: (hash(seed) * 120 + pc * 4.8 + 1.2 * g.t) * 2.1 } });
              }
            } else if (L.side === "city") {
              if (pr < 0.5) for (pn = 1 + Math.floor(hash(seed * 2.9) * 3), pc = 0; pc < pn; pc++) walker(pm, 21, pe + po * 4.4, pe + po * 5.8, hash(seed + pc * 7.7) * 100, seed + pc * 13.1);
              else if (pr < 0.78) things.push({ at: onRoad(pm, pe + po * 6.9), th: poseAt(pm).th, table: { empty: rainy, looks: [PL.person(seed * 3.1), PL.person(seed * 4.7 + 2)], ph: g.t * 2.2 + seed } });
            } else if (pr < 0.26) {
              for (pn = 1 + Math.floor(hash(seed * 2.9) * 2), pc = 0; pc < pn; pc++) walker(pm, 22, pe + po * 1.5, pe + po * 2.4, hash(seed + pc * 7.7) * 100, seed + pc * 13.1);
            } else if (pr < 0.5) {
              for (pn = 1 + Math.floor(hash(seed * 2.9) * 2), pc = 0; pc < pn; pc++) walker(pm, 22, pe + po * 9.5, pe + po * 12.5, hash(seed + pc * 7.7) * 100, seed + pc * 13.1);
            } else if (pr < 0.74) {                          // two people standing face to face, talking
              var px2 = pe + po * (2.6 + hash(seed * 6.1) * 2.2), pth = poseAt(pm).th;
              things.push({ at: onRoad(pm - 0.45, px2), th: pth, person: { look: PL.person(seed * 3.1), pose: "talk", ph: g.t * 2.4 + seed } });
              things.push({ at: onRoad(pm + 0.45, px2), th: pth + Math.PI, person: { look: PL.person(seed * 4.7 + 2), pose: "talk", ph: g.t * 2.4 + seed + 2 } });
            }
          }
        }
        (g.bikes || []).forEach(function (b) { if (b.s > s0 + 2 && b.s < g.s + 190) things.push({ at: onRoad(b.s, kerbAt(b.s) - 0.05), th: poseAt(b.s).th, bike: { look: PL.person(b.seed), ph: b.ph } }); });
        var signs = [12];
        for (var sk = k0; sk < k0 + 4; sk++) signs.push(junctionAt(sk) + halfOf(sk) + 16);
        signs.forEach(function (s) { if (s > s0 + 2 && s < sEnd - 2) things.push({ at: onRoad(s, roadHalfAt(s) + 1.7), limit: limitShown(s), na: set.region === "na", unit: set.unit, th: poseAt(s).th }); });
        // Where the next road has a lower limit (above all after a road with no limit), two signs
        // before the junction show the limit that is coming and how far off it is.
        for (var ak = Math.max(0, k0 - 1); ak < k0 + 4; ak++) {
          var endsAt = junctionAt(ak);
          if (limitAt(endsAt + 1) >= limitAt(endsAt - 1)) continue;
          [260, 130].forEach(function (back) {
            var as = endsAt - back;
            if (as > s0 + 2 && as < sEnd - 2) things.push({ at: onRoad(as, roadHalfAt(as) + 1.7), limit: limitShown(endsAt + 1), ahead: far(back), na: set.region === "na", unit: set.unit, th: poseAt(as).th });
          });
        }
        g.cars.forEach(function (c) { if (c.s > s0 + 1 && c.s < sEnd - 1) things.push({ at: onRoad(c.s, c.x), car: c, th: poseAt(c.s).th + (c.turning || 0) * (c.yaw || 0), braking: c.v < c.base * 0.6, locked: c === g.lead && g.acc, warn: !!g.lcRed && g.lcRed.cars.indexOf(c) >= 0, sig: c.sig && Math.floor(g.t / 0.35) % 2 === 0 ? c.sig : 0 }); });
        g.onc.forEach(function (c) { if (!c.gone && c.s > s0 + 1 && c.s < sEnd - 1) things.push({ at: onRoad(c.s, OPP_LANES[c.lane]), car: c, front: true, th: poseAt(c.s).th + Math.PI }); });
        // A bank of thick fog ahead shows as a pale wall across the road. It thins away as you reach
        // it, while the fog all round you closes in: you drive into it.
        var bankNow = bank.weather === "fog" ? zoneNear(g.s) : null;
        if (sink && bankNow && bankNow.kind === "fog") {
          for (var wallN = 0; wallN < 4; wallN++) {
            var wallS = bankNow.from - 30 + wallN * 45, wallD = wallS - g.s;
            if (wallD > 10 && wallS < sEnd - 4 && wallS < bankNow.to) things.push({ fogWall: clamp((wallD - 10) / 70, 0, 1) * 0.4, at: onRoad(wallS, 0), th: poseAt(wallS).th });
          }
        }
        if (sink) {
          // The 3D view takes it from here: it places every thing in the scene and draws your car.
          var blinking = hazardOn() ? [-1, 1] : (g.signal ? [g.signal] : []);
          var shown = DC.find(g.screen === "car" ? g.carAt : myCar());
          sink.done(things, {
            colour: shown.def.colours[paintOf(shown.key)], car: shown.key.split("/"), roll: g.s, show: g.screen === "car" ? { turn: Math.PI + 0.8 + g.showTurn, look: -0.62, far: 10, fov: 31, high: 1.75 } : null, braking: g.braking || g.aeb, reverse: g.gear === "R", tilt: g.tilt || 0, lean: g.bodyYaw || 0, wheel: g.wheelAng || 0,
            lift: 0, speed: Math.abs(g.v), blown: g.blown ? g.blown.t : -1, spin: g.blown ? g.blown.spin : 0,
            sides: blinking, blink: blinking.length > 0 && Math.floor((hazardOn() ? g.t : g.signalT) / 0.35) % 2 === 0,
            faded: g.safe > 0 && Math.floor(g.t / 0.12) % 2 === 0
          }, dark, grassA, L);
          L.scroll = [g.x, g.s];                              // lets the ground's grain slide with the road
          return;
        }
        things.forEach(function (th) { th.p = standing(th.at); });
        things = things.filter(function (th) { return th.p && th.p.x > -400 && th.p.x < VW + 400; });
        things.sort(function (a, b) { return b.p.z - a.p.z; });
        things.forEach(function (th) {
          var p = th.p, sc = p.scale;
          if (th.cactus) {
            var cu = sc * th.cactus; ctx.fillStyle = dark ? "#173020" : "#4f8a4a";
            ctx.fillRect(p.x - 0.4 * cu, p.y - 4.6 * cu, 0.8 * cu, 4.6 * cu);
            ctx.fillRect(p.x - 1.3 * cu, p.y - 2.4 * cu, 0.9 * cu, 0.5 * cu); ctx.fillRect(p.x - 1.3 * cu, p.y - 3.8 * cu, 0.5 * cu, 1.6 * cu);
            ctx.fillRect(p.x + 0.4 * cu, p.y - 2 * cu, 0.9 * cu, 0.5 * cu); ctx.fillRect(p.x + 0.8 * cu, p.y - 3 * cu, 0.5 * cu, 1.3 * cu);
          } else if (th.tower) {
            var tW = th.w * sc, tH = th.tower * sc;
            ctx.fillStyle = dark ? "#121b27" : ["#5f8fa8", "#6b7f92", "#4f7f8c", "#8a8f96"][th.kind]; ctx.fillRect(p.x - tW / 2, p.y - tH, tW, tH);
            ctx.fillStyle = dark ? "rgba(255,226,154,0.55)" : "rgba(255,255,255,0.22)";
            for (var wr = 0; wr < 12; wr++) if (wr % 2 === 0 || !dark) ctx.fillRect(p.x - tW * 0.42, p.y - tH + tH * (wr + 0.3) / 12, tW * 0.84, tH * 0.035);
          } else if (th.house) {
            var hW = 10 * sc, hH = 3.2 * sc;
            ctx.fillStyle = dark ? "#1a1f26" : ["#e8dcc4", "#d9c1a5", "#c9d6d2", "#e3cfc9", "#d6d2b8"][th.kind]; ctx.fillRect(p.x - hW / 2, p.y - hH, hW, hH);
            ctx.fillStyle = dark ? "#10141a" : "#8a4b3a"; ctx.beginPath(); ctx.moveTo(p.x - hW * 0.56, p.y - hH); ctx.lineTo(p.x, p.y - hH * 1.75); ctx.lineTo(p.x + hW * 0.56, p.y - hH); ctx.closePath(); ctx.fill();
            ctx.fillStyle = dark ? "#ffd98a" : "#33434f"; ctx.fillRect(p.x - hW * 0.32, p.y - hH * 0.7, hW * 0.18, hH * 0.32); ctx.fillRect(p.x + hW * 0.14, p.y - hH * 0.7, hW * 0.18, hH * 0.32);
          } else if (th.tree) {
            ctx.fillStyle = dark ? "#0a120d" : "#70543a";
            ctx.fillRect(p.x - 0.25 * sc, p.y - 2.4 * sc * th.tree, 0.5 * sc, 2.4 * sc * th.tree);
            ctx.fillStyle = dark ? "#07130c" : "#3f8f55";
            ctx.beginPath(); ctx.arc(p.x, p.y - 3.6 * sc * th.tree, 1.8 * sc * th.tree, 0, Math.PI * 2); ctx.fill();
          } else if (th.limit) {                               // round speed limit sign, drawn larger than life
            var sr = Math.max(2, 1.25 * sc);
            ctx.fillStyle = dark ? "#3a3f48" : "#2a2f38";
            ctx.fillRect(p.x - 0.1 * sc, p.y - 3.2 * sc, 0.2 * sc, 3.2 * sc);
            signFace(ctx, p.x, p.y - 3.2 * sc - sr * (th.na ? 1.25 : 1), sr, th.limit);
            if (th.ahead && sr > 3) {                           // the plate under it: how far off that limit starts
              ctx.fillStyle = "#ffffff"; ctx.fillRect(p.x - sr * 1.1, p.y - 3.2 * sc + sr * 0.1, sr * 2.2, sr * 0.7);
              ctx.fillStyle = "#111111"; ctx.textAlign = "center"; ctx.font = "700 " + (sr * 0.5).toFixed(1) + "px Arial, sans-serif"; ctx.fillText(th.ahead, p.x, p.y - 3.2 * sc + sr * 0.62); ctx.textAlign = "left";
            }
          } else if (th.light) {
            if (p.z < 13) return;                              // right on top of the camera: leave it out
            ctx.fillStyle = dark ? "#3a3f48" : "#2a2f38";
            ctx.fillRect(p.x - 0.11 * sc, p.y - 5.4 * sc, 0.22 * sc, 5.4 * sc);                 // pole
            drawHead(ctx, p.x, p.y - 6.3 * sc, sc * 1.8, th.light, 0);     // drawn larger than life so the three lamps can be told apart
          } else if (th.gantry) {
            if (p.z < 13) return;
            // A beam over your side of the road with a light for each lane: left arrow, round light, right arrow.
            ctx.fillStyle = dark ? "#3a3f48" : "#2a2f38";
            ctx.fillRect(p.x + (CENTRE - 0.18) * sc, p.y - 6.9 * sc, 0.22 * sc, 6.9 * sc);
            ctx.fillRect(p.x + (ROAD_HALF + 0.7) * sc, p.y - 6.9 * sc, 0.22 * sc, 6.9 * sc);
            ctx.fillRect(p.x + (CENTRE - 0.18) * sc, p.y - 6.9 * sc, (ROAD_HALF - CENTRE + 1.1) * sc, 0.25 * sc);
            // Each head has three lamps: red at the top, amber in the middle, green at the bottom.
            // The turn lanes' lamps are arrow-shaped.
            th.gantry.forEach(function (state, lane) { if (th.dirs[lane] == null) return; drawHead(ctx, p.x + LANES[lane] * sc, p.y - 6.0 * sc, sc * 1.6, state, th.dirs[lane]); });
          } else if (th.arrows) {
            if (p.z < 14) return;
            // Lane arrows painted flat on the road: turn left, straight on, turn right.
            ctx.strokeStyle = paint; ctx.fillStyle = paint; ctx.lineWidth = Math.max(1, 0.3 * sc); ctx.lineJoin = "round";
            LANES.forEach(function (lx, lane) {
              if (th.dirs[lane] == null) return;
              var ax = p.x + lx * sc, u = sc * 0.42, code = th.dirs[lane];    // u squashes "up the road" to look flat
              (code === 3 ? [0, -1, 1] : (Math.abs(code) === 2 ? [0, code / 2] : [code])).forEach(function (d) {
              ctx.beginPath(); ctx.moveTo(ax, p.y);
              if (d === 0) { ctx.lineTo(ax, p.y - 4.6 * u); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ax, p.y - 6 * u); ctx.lineTo(ax - 0.6 * sc, p.y - 4.2 * u); ctx.lineTo(ax + 0.6 * sc, p.y - 4.2 * u); ctx.closePath(); ctx.fill(); }
              else { ctx.lineTo(ax, p.y - 4.2 * u); ctx.lineTo(ax + d * 0.7 * sc, p.y - 4.2 * u); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ax + d * 1.35 * sc, p.y - 4.2 * u); ctx.lineTo(ax + d * 0.6 * sc, p.y - 5.5 * u); ctx.lineTo(ax + d * 0.6 * sc, p.y - 2.9 * u); ctx.closePath(); ctx.fill(); }
              });
            });
          } else if (th.person || th.bike || th.camel) {       // someone on foot, on a bicycle or on a camel
            var who = (th.person || th.bike || th.camel).look, tall = who.cm / 100 * sc, up = th.camel ? 1.55 * sc : (th.bike ? 0.25 * sc : 0);
            if (th.camel) {                                    // the camel: legs, body, hump, neck and head
              ctx.fillStyle = dark ? "#4a3b28" : "#c79d68";
              ctx.fillRect(p.x - 0.75 * sc, p.y - 1.3 * sc, 0.16 * sc, 1.3 * sc); ctx.fillRect(p.x + 0.6 * sc, p.y - 1.3 * sc, 0.16 * sc, 1.3 * sc);
              ctx.beginPath(); ctx.ellipse(p.x, p.y - 1.55 * sc, 0.95 * sc, 0.45 * sc, 0, 0, Math.PI * 2); ctx.ellipse(p.x, p.y - 1.95 * sc, 0.4 * sc, 0.36 * sc, 0, 0, Math.PI * 2); ctx.fill();
              ctx.fillRect(p.x - 1.15 * sc, p.y - 2.45 * sc, 0.24 * sc, 1 * sc); ctx.fillRect(p.x - 1.5 * sc, p.y - 2.55 * sc, 0.5 * sc, 0.24 * sc);
            } else if (th.bike) {                              // the bicycle: two wheels and a frame
              ctx.strokeStyle = dark ? "#0c0e11" : "#14171c"; ctx.lineWidth = Math.max(1, 0.06 * sc);
              ctx.beginPath(); ctx.arc(p.x, p.y - 0.34 * sc, 0.33 * sc, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.fillStyle = who.pants; ctx.fillRect(p.x - 0.17 * sc, p.y - up - tall * 0.5, 0.34 * sc, tall * 0.5);
            ctx.fillStyle = who.shirt; ctx.fillRect(p.x - 0.2 * sc, p.y - up - tall * 0.84, 0.4 * sc, tall * 0.36);
            ctx.fillStyle = who.skin; ctx.beginPath(); ctx.arc(p.x, p.y - up - tall * 0.92, 0.12 * sc, 0, Math.PI * 2); ctx.fill();
            if (th.person && th.person.pose === "umbrella") { ctx.fillStyle = who.brolly; ctx.beginPath(); ctx.arc(p.x + 0.15 * sc, p.y - tall * 1.08, 0.62 * sc, Math.PI, 0); ctx.fill(); }
          } else if (th.table) {                               // a wooden table and its two benches
            ctx.fillStyle = dark ? "#3e2b18" : "#9c6b3c"; ctx.fillRect(p.x - 0.65 * sc, p.y - 0.78 * sc, 1.3 * sc, 0.08 * sc);
            ctx.fillRect(p.x - 0.58 * sc, p.y - 0.72 * sc, 0.07 * sc, 0.72 * sc); ctx.fillRect(p.x + 0.51 * sc, p.y - 0.72 * sc, 0.07 * sc, 0.72 * sc);
            if (!th.table.empty) th.table.looks.forEach(function (who2, n) {
              var hx = p.x + (n ? 0.98 : -0.98) * sc;
              ctx.fillStyle = who2.pants; ctx.fillRect(hx - 0.17 * sc, p.y - 0.55 * sc, 0.34 * sc, 0.55 * sc);
              ctx.fillStyle = who2.shirt; ctx.fillRect(hx - 0.2 * sc, p.y - 1.15 * sc, 0.4 * sc, 0.6 * sc);
              ctx.fillStyle = who2.skin; ctx.beginPath(); ctx.arc(hx, p.y - 1.29 * sc, 0.12 * sc, 0, Math.PI * 2); ctx.fill();
            });
          } else if (th.oneway) {                              // a one-way sign: an arrow on a dark board
            ctx.fillStyle = dark ? "#3a3f48" : "#2a2f38"; ctx.fillRect(p.x - 0.08 * sc, p.y - 3 * sc, 0.16 * sc, 3 * sc);
            ctx.fillStyle = "#1b4fa0"; ctx.fillRect(p.x - 1.5 * sc, p.y - 4 * sc, 3 * sc, 1 * sc);
            ctx.fillStyle = "#ffffff"; ctx.beginPath();
            ctx.moveTo(p.x + th.oneway * 1.2 * sc, p.y - 3.5 * sc); ctx.lineTo(p.x + th.oneway * 0.5 * sc, p.y - 3.85 * sc); ctx.lineTo(p.x + th.oneway * 0.5 * sc, p.y - 3.62 * sc);
            ctx.lineTo(p.x - th.oneway * 1.1 * sc, p.y - 3.62 * sc); ctx.lineTo(p.x - th.oneway * 1.1 * sc, p.y - 3.38 * sc); ctx.lineTo(p.x + th.oneway * 0.5 * sc, p.y - 3.38 * sc); ctx.lineTo(p.x + th.oneway * 0.5 * sc, p.y - 3.15 * sc);
            ctx.closePath(); ctx.fill();
          } else if (th.side) {                                // a crossing car, seen from the side
            var w = 4.4 * sc, h = 1.3 * sc;
            ctx.fillStyle = th.side; ctx.fillRect(p.x - w / 2, p.y - h, w, h * 0.9);
            ctx.fillStyle = dark ? "#0b0f16" : "#1d2733"; ctx.fillRect(p.x - w * 0.22, p.y - h * 1.28, w * 0.46, h * 0.32);
            ctx.fillStyle = "#11151b";
            ctx.beginPath(); ctx.arc(p.x - w * 0.3, p.y - h * 0.08, h * 0.22, 0, Math.PI * 2); ctx.arc(p.x + w * 0.3, p.y - h * 0.08, h * 0.22, 0, Math.PI * 2); ctx.fill();
          } else if (th.car) drawCar(ctx, p.x, p.y, sc, th.car.colour, th.car.v < th.car.base * 0.6, dark, th.car === g.lead && g.acc, false, 0, th.front, dark ? clamp(0.25 + p.z / 90, 0.3, 0.72) : 0);
        });

        // 7. Your own car, always in the middle near the bottom. With weak gravity it floats and bobs.
        var me = { x: VW / 2, y: HORIZON + CAM_H * FOCAL / CAM_BACK, scale: FOCAL / CAM_BACK }, gr = grip();
        var lift = 0;
        var lean = turnTerm(g.s) * 0.12;                      // the car turns its nose into the corner
        ctx.save(); ctx.translate(me.x, me.y); ctx.rotate(lean); ctx.translate(-me.x, -me.y);
        drawCar(ctx, me.x, me.y, me.scale, col.signal, g.braking || g.aeb, dark, false, g.safe > 0 && Math.floor(g.t / 0.12) % 2 === 0, lift);
        // Blinking amber lamps on your car: one side for a turn signal, both sides for hazard lights.
        var sides = hazardOn() ? [-1, 1] : (g.signal ? [g.signal] : []);
        if (sides.length && Math.floor((hazardOn() ? g.t : g.signalT) / 0.35) % 2 === 0) {
          var bw = 1.9 * me.scale, bh = 1.35 * me.scale;
          sides.forEach(function (side) {
            ctx.fillStyle = "#ffb52e";
            ctx.fillRect(me.x + side * bw * 0.5 - (side > 0 ? bw * 0.16 : 0), me.y - lift * me.scale - bh * 0.72, bw * 0.16, bh * 0.2);
            ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(me.x + side * bw * 0.46, me.y - lift * me.scale - bh * 0.62, bw * 0.22, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
          });
        }
        ctx.restore();
      }
      // A speed limit sign: white disc, red ring, black number.
      // A speed limit sign. Outside North America: a white disc with a red ring. In North America:
      // a white upright board with a black edge, reading SPEED LIMIT (or MAXIMUM, with km/h).
      function signFace(ctx, x, y, r, limit) {
        if (limit < 0) {                                     // no limit: a white disc with black stripes across it
          ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
          // A thin black ring just inside the rim, and five thin lines close together from bottom left to top right.
          ctx.strokeStyle = "#111111"; ctx.lineWidth = Math.max(0.7, r * 0.07); ctx.beginPath(); ctx.arc(x, y, r * 0.87, 0, Math.PI * 2); ctx.stroke();
          ctx.save(); ctx.beginPath(); ctx.arc(x, y, r * 0.87, 0, Math.PI * 2); ctx.clip();
          ctx.lineWidth = Math.max(0.45, r * 0.036);
          for (var bar = -2; bar <= 2; bar++) { var across = bar * r * 0.062; ctx.beginPath(); ctx.moveTo(x - r + across, y + r + across); ctx.lineTo(x + r + across, y - r + across); ctx.stroke(); }
          ctx.restore();
          return;
        }
        if (set.region === "na") {
          var bw = r * 1.6, bh = r * 2.1;
          ctx.fillStyle = "#ffffff"; ctx.fillRect(x - bw / 2, y - bh / 2, bw, bh);
          ctx.strokeStyle = "#111111"; ctx.lineWidth = Math.max(0.8, r * 0.1); ctx.strokeRect(x - bw / 2 + r * 0.09, y - bh / 2 + r * 0.09, bw - r * 0.18, bh - r * 0.18);
          if (r < 4) return;
          ctx.fillStyle = "#111111"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.font = "700 " + (r * 0.36).toFixed(1) + "px Arial, sans-serif";
          if (mph()) { ctx.fillText("SPEED", x, y - r * 0.68); ctx.fillText("LIMIT", x, y - r * 0.32); }
          else ctx.fillText("MAXIMUM", x, y - r * 0.6, bw - r * 0.3);
          ctx.font = "700 " + (r * (limit >= 100 ? 0.8 : 1.0)).toFixed(1) + "px Arial, sans-serif";
          ctx.fillText(String(limit), x, y + r * (mph() ? 0.42 : 0.2));
          if (!mph()) { ctx.font = "700 " + (r * 0.34).toFixed(1) + "px Arial, sans-serif"; ctx.fillText("km/h", x, y + r * 0.78); }
          ctx.textBaseline = "alphabetic";
          return;
        }
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#d62b20"; ctx.lineWidth = Math.max(1, r * 0.22);
        ctx.beginPath(); ctx.arc(x, y, r * 0.88, 0, Math.PI * 2); ctx.stroke();
        if (r < 4) return;
        ctx.fillStyle = "#111111"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "700 " + (r * (limit >= 100 ? 0.78 : 0.95)).toFixed(1) + "px 'Atkinson Hyperlegible', Arial, sans-serif";
        ctx.fillText(String(limit), x, y + r * 0.06);
        ctx.textBaseline = "alphabetic";
      }
      // One lamp: a round one, or an arrow pointing left (-1) or right (1).
      function lampShape(ctx, x, y, r, dir) {
        ctx.beginPath();
        if (!dir) { ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); return; }
        ctx.moveTo(x + dir * r * 1.2, y); ctx.lineTo(x + dir * r * 0.05, y - r); ctx.lineTo(x + dir * r * 0.05, y - r * 0.42);
        ctx.lineTo(x - dir * r * 1.1, y - r * 0.42); ctx.lineTo(x - dir * r * 1.1, y + r * 0.42); ctx.lineTo(x + dir * r * 0.05, y + r * 0.42);
        ctx.lineTo(x + dir * r * 0.05, y + r); ctx.closePath(); ctx.fill();
      }
      // A traffic light head: three separate lamps, with only the one that is on shining.
      // (x, y) is the middle of the head and "unit" is how many pixels a metre is there.
      function drawHead(ctx, x, y, unit, state, dir) {
        var r = Math.max(1, 0.34 * unit), gap = 0.85 * unit;
        ctx.fillStyle = "#23272f";
        ctx.fillRect(x - 0.6 * unit, y - gap - 0.55 * unit, 1.2 * unit, gap * 2 + 1.1 * unit);
        ["red", "amber", "green"].forEach(function (name, i) {
          var on = name === state || (state === "ready" && name !== "green"), ly = y + (i - 1) * gap;      // "ready" lights red and amber together
          ctx.fillStyle = LAMP[name];
          if (on) { ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(x, ly, r * 2.1, 0, Math.PI * 2); ctx.fill(); }
          ctx.globalAlpha = on ? 1 : 0.16;
          lampShape(ctx, x, ly, r, dir);
          ctx.globalAlpha = 1;
        });
      }
      function drawCar(ctx, x, y, sc, colour, brakeLights, dark, locked, faded, lift, front, dim) {
        var w = 1.9 * sc, h = 1.35 * sc, up = (lift || 0) * sc;
        if (w < 2) return;
        ctx.globalAlpha = 0.28; ctx.fillStyle = "#000000";
        ctx.fillRect(x - w * 0.55, y - h * 0.08, w * 1.1, h * 0.16);           // shadow stays on the road
        y -= up;
        ctx.globalAlpha = faded ? 0.45 : 1;
        ctx.fillStyle = colour; ctx.fillRect(x - w / 2, y - h, w, h * 0.92);  // body
        ctx.fillStyle = dark ? "#0b0f16" : "#1d2733"; ctx.fillRect(x - w * 0.38, y - h * 0.93, w * 0.76, h * 0.34);   // rear window
        if (dim) { ctx.globalAlpha = dim; ctx.fillStyle = "#03060b"; ctx.fillRect(x - w / 2, y - h, w, h * 0.92); ctx.globalAlpha = faded ? 0.45 : 1; }   // at night a car further off is mostly a dark shape
        ctx.fillStyle = "#11151b"; ctx.fillRect(x - w / 2, y - h * 0.12, w * 0.2, h * 0.12); ctx.fillRect(x + w * 0.3, y - h * 0.12, w * 0.2, h * 0.12);   // wheels
        if (front) {                                         // coming towards you: headlights, not tail lights
          ctx.fillStyle = dark ? "#fff6c9" : "#f4f1dc";
          ctx.fillRect(x - w * 0.46, y - h * 0.5, w * 0.2, h * 0.14); ctx.fillRect(x + w * 0.26, y - h * 0.5, w * 0.2, h * 0.14);
          if (dark) {
            ctx.globalAlpha = 0.22; ctx.fillStyle = "#fff6c9";
            ctx.beginPath(); ctx.arc(x - w * 0.36, y - h * 0.43, w * 0.34, 0, Math.PI * 2); ctx.arc(x + w * 0.36, y - h * 0.43, w * 0.34, 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalAlpha = 1;
          return;
        }
        ctx.fillStyle = brakeLights ? "#ff3b2f" : (dark ? "#c92d24" : "#8f2019");            // tail lights, brighter when braking
        ctx.fillRect(x - w * 0.46, y - h * 0.5, w * 0.2, h * 0.14); ctx.fillRect(x + w * 0.26, y - h * 0.5, w * 0.2, h * 0.14);
        if (brakeLights || dark) {
          ctx.globalAlpha = brakeLights ? 0.3 : 0.16; ctx.fillStyle = "#ff3b2f";
          ctx.beginPath(); ctx.arc(x - w * 0.36, y - h * 0.43, w * 0.24, 0, Math.PI * 2); ctx.arc(x + w * 0.36, y - h * 0.43, w * 0.24, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        if (locked) {                                        // cruise marks the car it is following
          ctx.strokeStyle = api.col.go; ctx.lineWidth = 2;
          ctx.strokeRect(x - w * 0.62, y - h * 1.12, w * 1.24, h * 1.2);
        }
      }

      // ---- Dashboard buttons
      var B = {
        laneL:    { x: 6,   y: 296, w: 56,  h: 34 },
        centring: { x: 66,  y: 296, w: 188, h: 34 },
        laneR:    { x: 258, y: 296, w: 56,  h: 34 },
        acc:      { x: 6,   y: 336, w: 74,  h: 34 },
        minus:    { x: 84,  y: 336, w: 36,  h: 34 },
        set:      { x: 124, y: 336, w: 72,  h: 34 },
        plus:     { x: 200, y: 336, w: 36,  h: 34 },
        gap:      { x: 240, y: 336, w: 74,  h: 34 },
        gearP:    { x: 6,   y: 376, w: 30,  h: 34 },
        gearR:    { x: 38,  y: 376, w: 30,  h: 34 },
        gearN:    { x: 70,  y: 376, w: 30,  h: 34 },
        gearD:    { x: 102, y: 376, w: 30,  h: 34 },
        sigL:     { x: 139, y: 376, w: 32,  h: 34 },
        hazard:   { x: 173, y: 376, w: 32,  h: 34 },
        sigR:     { x: 207, y: 376, w: 32,  h: 34 },
        settings: { x: 246, y: 376, w: 68,  h: 34 },
        avh:      { x: 6,   y: 416, w: 46,  h: 48 },       // AVH alone on the left; the two pedals together on the right
        horn:     { x: 146, y: 416, w: 40,  h: 48 },       // the horn, between the speed and the pedals
        brake:    { x: 190, y: 416, w: 56,  h: 48 },
        go:       { x: 250, y: 416, w: 64,  h: 48 }
      };
      // ---- Settings panel. Each row is a label and a few choices; "pick" says what a choice does.
      // "at" says which group a row belongs to; "short" and "note" are its name in two parts, for the full-screen page.
      // In a phone-sized window: one list in a box. In an expanded window: a page that covers the whole picture, with the
      // groups side by side. Either way the rows are fitted to the room there is, so that none is ever cut off.
      var PANEL = { x: 10, y: 6, w: 300, h: 458 }, LABEL = "400 13px 'Atkinson Hyperlegible', Arial, sans-serif", NOTE = "400 11px 'Atkinson Hyperlegible', Arial, sans-serif";
      var GROUPS = { all: "Car and road", road: "Road", car: "Car", drive: "Driving mode", self: "Self-driving profile", safety: "Safety" };
      var COLUMNS = [null, [["all", "drive", "self", "safety"]], [["road", "safety"], ["car", "drive", "self"]], [["all"], ["drive", "self"], ["safety"]]];      // which groups go in which column, for one, two or three columns
      var ROOM = { side: 16, between: 30, top: 54, foot: 12, least: 232 };       // the page's margins, and how narrow a column may get
      var TALL = { head: 29, apart: 11, one: 27.5, noted: 35, two: 49, box: 21 };  // the least height of a heading, the space between groups, a row on one line, one with a note under its name, one with its choices underneath, and a button
      var gauge = null, fitWas = { key: "" }, guideWas = { key: "" };
      function wide1(text, font) { if (!gauge) gauge = document.createElement("canvas").getContext("2d"); gauge.font = font; return gauge.measureText(text).width; }
      function setUnit(unit) {                               // the set speed moves to the nearest round number in the new unit
        if (set.unit === unit) return;
        set.unit = unit;
        g.setV = nearStep(g.setV, 0);
        set.setKmh = g.setV * KMH;
      }
      function rows() {
        function onOff(value, setIt) { return [{ text: "On", on: value, pick: function () { setIt(true); } }, { text: "Off", on: !value, pick: function () { setIt(false); } }]; }
        var parked = g.gear === "P", self = selfDriving();
        return [
          { head: "Car and road" },
          { at: "road", label: "Speed unit", choices: [{ text: "km/h", on: !mph(), w: 50, pick: function () { setUnit("kmh"); } }, { text: "mph", on: mph(), w: 50, pick: function () { setUnit("mph"); } }] },
          { at: "road", label: "Location", choices: [{ text: "N. America", on: set.region === "na", w: 76, pick: function () { set.region = "na"; } }, { text: "Elsewhere", on: set.region !== "na", w: 70, pick: function () { set.region = "world"; } }] },
          { at: "road", label: "Traffic", choices: DENSITY.map(function (d, i) { return { text: d.label, on: set.density === i, pick: function () { set.density = i; fillTraffic(); } }; }) },
          { at: "car", short: "Drive mode", note: "pull of Go", label: "Drive mode (pull of Go)", choices: [{ text: "Comfort", w: 56, on: set.drive !== "sport", pick: function () { set.drive = "comfort"; } }, { text: "Sport", w: 44, on: set.drive === "sport", pick: function () { set.drive = "sport"; } }] },
          // Electric cars only: how hard the car slows by itself when you let go of Go.
          isEV() ? { at: "car", label: "Regenerative braking", info: "How hard an electric car slows by itself when you let go of Go. Standard: like pressing the brake, right down to a stop. Low: about half as hard, so the car rolls on further and you use the Brake button more. Either way it still stops by itself and holds there.", choices: [{ text: "Standard", w: 62, on: set.regen !== "low", pick: function () { set.regen = "standard"; } }, { text: "Low", w: 40, on: set.regen === "low", pick: function () { set.regen = "low"; } }] } : null,
          // (Sound has no row here: the Sound button beside the game's name, at the top, is the one switch for it.)
          // One driving mode at a time, and only changed while parked.
          { at: "road", label: "Green light chime", greyed: !set.sound, choices: onOff(set.greenChime, function (v) { set.greenChime = v; if (v) chime("green"); }) },      // no sound, no chime: greyed out until Sound is on again, and it keeps your choice
          { at: "car", label: "Adaptive headlights", info: "Adaptive headlights turn the beams the way you steer, by up to 15 degrees, so the light goes round a corner or into the lane you are moving to before the car does. Off: the beams always point straight ahead of the car.", choices: onOff(set.adaptive, function (v) { set.adaptive = v; }) },
          { at: "drive", note: parked ? "" : "shift to P to change", head: parked ? "Driving mode" : "Driving mode (shift to P to change)", greyed: !parked, choices: [
            { text: "Assistance", w: 76, on: !self, pick: function () { set.mode = "assist"; g.confirm = -1; syncCentring(); applyLayout(); } },
            { text: "Self-driving", w: 82, on: self, pick: function () { set.mode = "self"; syncCentring(); applyLayout(); } }] },
          // Self-driving treats every assistance feature as switched on, so those rows show On and are greyed out there.
          { at: "drive", short: self ? "Lane centring" : "", note: self ? "always on" : "", label: self ? "Lane centring (always on)" : "Lane centring with cruise", greyed: self, choices: onOff(self || (g.centringWanted && !g.overridden), function (v) { g.centringWanted = v; g.overridden = false; set.centring = v; syncCentring(); }) },
          // Self-driving sets its own speed and gap, so those two rows are left out while it is the mode.
          self ? null : { at: "drive", label: "Follow distance", choices: [{ text: "\u2212", pick: function () { setFollow(set.follow - 1); } }, { text: String(set.follow), on: true, wide: true }, { text: "+", pick: function () { setFollow(set.follow + 1); } }] },
          self ? null : { at: "drive", label: "ACC starts at", choices: [
            { text: mph() ? "Limit \u22123" : "Limit \u22125", w: 50, on: set.startAt !== "current" && set.startOffset === -5, pick: function () { set.startAt = "limit"; set.startOffset = -5; } },
            { text: "Limit", w: 38, on: set.startAt !== "current" && set.startOffset === 0, pick: function () { set.startAt = "limit"; set.startOffset = 0; } },
            { text: mph() ? "Limit +3" : "Limit +5", w: 50, on: set.startAt !== "current" && set.startOffset === 5, pick: function () { set.startAt = "limit"; set.startOffset = 5; } },
            { text: "Current", w: 50, on: set.startAt === "current", pick: function () { set.startAt = "current"; } }] },
          // In Self-driving this is always on, so it is shown on and greyed out there.
          // It can only be switched while parked: turning it off on the move, close to a light, would be dangerous.
          { at: "drive", short: "Traffic light control", note: self ? "always on" : parked ? "" : "P to change", label: self ? "Traffic light control (always on)" : (parked ? "Traffic light control" : "Traffic light control (P to change)"), greyed: self || !parked, choices: onOff(self || set.tlc, function (v) { set.tlc = v; }) },
          // Self-driving always follows the route and changes lane by itself. Its profile says how
          // fast it cruises on a clear road and how keen it is to overtake.
          { head: "Self-driving: " + profile().about, greyed: !self },
          { at: "self", about: profile().about, label: "Profile", greyed: !self, choices: PROFILES.map(function (p) { return { text: p.label, w: p.w, on: profile() === p, pick: function () { set.profile = p.key; } }; }) },
          { head: "Safety" },
          { at: "safety", label: "Emergency braking", choices: onOff(set.aeb, function (v) { set.aeb = v; }) },
          { at: "safety", label: "Collision warning", choices: FCW.map(function (f) { return { text: f.label, w: f.w, on: set.fcw === f.key, pick: function () { set.fcw = f.key; } }; }) },
          { at: "safety", label: "Emergency lane departure", choices: onOff(set.elk, function (v) { set.elk = v; }) },
          { at: "safety", label: "Traction control", choices: onOff(set.tc, function (v) { set.tc = v; if (!v) say("Traction control off: the tyres can slip", 3); }) },
          // Lane departure is greyed out while lane centring is steering, because centring already keeps the lane.
          { at: "safety", label: "Lane departure", greyed: g.centring, choices: DEPART.map(function (d) { return { text: d.label, on: set.depart === d.key, pick: function () { set.depart = d.key; } }; }) }
        ].filter(function (row) { return row; });
      }
      function choiceW(choices, i) { var ch = choices[i]; return ch.w || (ch.wide ? 58 : (choices.length === 3 && !choices[1].wide ? 50 : 40)); }
      function sumW(choices) { var t = 3 * (choices.length - 1); choices.forEach(function (c, i) { t += choiceW(choices, i); }); return t; }
      function layoutPanel() {                               // where every row and choice sits
        return roomWas && roomWas.fill ? pageLayout(rows()) : listLayout(rows());
      }
      // The box with one list, for a phone-sized window.
      function listLayout(list) {
        PANEL = { x: 10, y: 6, w: 300, h: 458 }; PANEL_K = Math.min(1, H / 470); PANEL_X = (W - DW * PANEL_K) / 2;
        var x = PANEL.x + 12, w = PANEL.w - 24, y = PANEL.y + 36, out = [], need = 0;
        function tall(row) { return row.head ? (row.choices ? 29 : 20) : 20.4; }
        list.forEach(function (row) { need += tall(row); });
        var f = Math.min(1, (PANEL.y + PANEL.h - 7 - y) / need), bh = 18.5 - 20.4 * (1 - f);      // (a long list: every row a little less tall)
        function place(choices) {
          var boxes = [], right = PANEL.x + PANEL.w - 10;
          for (var i = choices.length - 1; i >= 0; i--) { var cw = choiceW(choices, i); right -= cw; boxes.unshift({ x: right, y: y, w: cw, h: bh, choice: choices[i] }); right -= 3; }
          return boxes;
        }
        list.forEach(function (row) {
          var boxes = row.choices ? place(row.choices) : null;
          if (row.head) out.push({ head: row.head, x: x, w: w, y: y + (boxes ? 16 : 13) * f, line: y + (boxes ? 25 : 17) * f, strong: !!boxes, headW: boxes ? boxes[0].x - x - 6 : w, boxes: boxes, greyed: !!row.greyed });
          else out.push({ label: row.label, x: x, w: w, ty: y + bh / 2 + 4, labelW: boxes[0].x - x - (row.info ? 28 : 6), boxes: boxes, greyed: !!row.greyed, info: row.info || "", i: row.info ? { x: boxes[0].x - 15, y: y + bh / 2, r: 8 } : null });      // (i: the round blue i that explains the row)
          y += tall(row) * f;
        });
        return { rows: out, done: { x: PANEL.x + PANEL.w - 66, y: PANEL.y + 6, w: 56, h: 26 }, other: { x: PANEL.x + PANEL.w - 168, y: PANEL.y + 6, w: 98, h: 26 }, title: { x: x, y: PANEL.y + 27, size: 20 } };
      }
      // The full-screen page, for an expanded window.
      // How a row fits a column this wide: on one line, with its note underneath, or with its choices underneath.
      function rowKind(row, cw) {
        if (row.head) return "two0";                         // (the driving mode's own switch: two big buttons under its heading)
        if (row.about) return "two";
        var left = cw - sumW(row.choices) - 9 - (row.info ? 24 : 0), name = wide1(row.short || row.label, LABEL), note = row.note ? wide1(row.note, NOTE) + 7 : 0;
        return name * 0.95 > left ? "two" : note && name + note > left ? "noted" : "one";
      }
      function kindTall(kind) { return kind === "two0" ? TALL.box + 9 : TALL[kind]; }
      function groupRows(list, name) { return list.filter(function (row) { return row.choices && (row.at === name || (name === "all" && (row.at === "road" || row.at === "car"))); }); }
      function columnTall(list, names, cw) {
        var t = 0;
        names.forEach(function (name, i) { t += TALL.head + (i ? TALL.apart : 0); groupRows(list, name).forEach(function (row) { t += kindTall(rowKind(row, cw)); }); });
        return t;
      }
      // How far a column's rows can be spread out to fill this height (1: they only just fit; less than 1: they do not).
      function spread(list, names, cw, free) { var heads = TALL.head * names.length; return Math.min(1.75, (free - heads) / (columnTall(list, names, cw) - heads)); }
      function pageLayout(list) {
        // The number of columns and the size of everything: as large as the picture allows. Worked out only when something has changed.
        var key = [W, H, wide1("Settings", LABEL)].concat(list.map(function (row) { return (row.label || row.head) + (row.note || "") + sumW(row.choices || []); })).join("|");
        if (fitWas.key !== key) {
          fitWas = { key: key, n: 1, k: 0.3, mark: 0 };
          for (var n = 1; n <= 3; n++) for (var k = 1.7; k >= 0.3; k -= 0.01) {
            var cw = (W / k - 2 * ROOM.side - (n - 1) * ROOM.between) / n, free = H / k - ROOM.top - ROOM.foot;
            if (cw < ROOM.least) continue;
            var least = Math.min.apply(null, COLUMNS[n].map(function (names) { return spread(list, names, cw, free); }));
            if (least < 1) continue;
            var mark = k * Math.pow(least, 0.2);              // (larger words count most, and then more space between the rows)
            if (mark > fitWas.mark) fitWas = { key: key, n: n, k: k, mark: mark };
            break;
          }
        }
        var cols = COLUMNS[fitWas.n], out = [];
        PANEL_K = fitWas.k; PANEL_X = 0; PANEL = { x: 0, y: 0, w: W / PANEL_K, h: H / PANEL_K };
        var colW = (PANEL.w - 2 * ROOM.side - (cols.length - 1) * ROOM.between) / cols.length, room = PANEL.h - ROOM.top - ROOM.foot;
        var loose = cols.map(function (names) { return spread(list, names, colW, room); }), bh = TALL.box * Math.min(1.5, Math.min.apply(null, loose));      // the room left over goes between the rows, and into taller buttons
        cols.forEach(function (names, c) {
          var x = ROOM.side + c * (colW + ROOM.between), y = ROOM.top, f = loose[c];
          names.forEach(function (name, gi) {
            var mine = groupRows(list, name), lead = mine[0] && mine[0].head ? mine[0] : null, dim = name === "self" && mine[0] && mine[0].greyed;
            if (gi) y += TALL.apart * f;
            out.push({ head: GROUPS[name], x: x, w: colW, y: y + 13, line: y + 18, headW: colW, hint: lead ? lead.note : "", greyed: false, dim: dim });
            y += TALL.head;
            mine.forEach(function (row) {
              var kind = rowKind(row, colW), tall = kindTall(kind) * f, under = kind === "two" || kind === "two0", named = kind === "two" ? 18 : 0, inner = under ? named + bh : Math.max(bh, kind === "noted" ? 27 : 0), at = y + (tall - inner) / 2;
              var by = under ? at + named : y + (tall - bh) / 2, grow = under ? (colW - 4 * (row.choices.length - 1)) / (sumW(row.choices) - 3 * (row.choices.length - 1)) : 1, gap = under ? 4 : 3;
              var bx = under ? x : x + colW - sumW(row.choices), boxes = row.choices.map(function (ch, i) { var w = under && row.choices.length < 4 ? (colW - gap * (row.choices.length - 1)) / row.choices.length : choiceW(row.choices, i) * grow, box = { x: bx, y: by, w: w, h: bh, choice: ch }; bx += w + gap; return box; });
              y += tall;
              if (row.head) { out.push({ boxes: boxes, greyed: !!row.greyed, strong: true }); return; }
              var label = row.short || row.label, ty = kind === "two" ? at + 11 : kind === "noted" ? at + 12 : by + bh / 2 + 4.5, free = (under ? x + colW : boxes[0].x) - x - (row.info ? 28 : 6);
              var o = { label: row.about ? "" : label, title: row.label, x: x, w: colW, ty: ty, labelW: free, boxes: boxes, greyed: !!row.greyed, info: row.info || "" };
              if (row.info) o.i = { x: under ? x + Math.min(free, wide1(label, LABEL)) + 15 : boxes[0].x - 15, y: ty - 4.5, r: 8 };
              if (row.about) o.note = { text: row.about, x: x, y: ty, w: colW };
              else if (row.note) o.note = kind === "noted" ? { text: row.note, x: x, y: ty + 13, w: free } : { text: row.note, x: x + wide1(label, LABEL) + 7, y: ty, w: free };
              out.push(o);
            });
          });
        });
        return { rows: out, full: true, done: { x: PANEL.w - ROOM.side - 68, y: 11, w: 68, h: 30 }, other: { x: PANEL.w - ROOM.side - 68 - 112, y: 11, w: 106, h: 30 }, title: { x: ROOM.side, y: 34, size: 24 } };
      }
      function button(ctx, box, text, on, key) {
        ctx.fillStyle = on ? api.col[key || "ink"] : api.col.card;
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.strokeStyle = on ? api.col[key || "ink"] : api.col.line; ctx.lineWidth = 1.5;
        ctx.strokeRect(box.x, box.y, box.w, box.h);
        ctx.fillStyle = on ? api.col.paper : api.col.ink;
        ctx.font = "700 12px 'Atkinson Hyperlegible', Arial, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(text, box.x + box.w / 2, box.y + box.h / 2 + 1, box.w - 6);
        ctx.textBaseline = "alphabetic";
      }
      function drawPanel(ctx, lay) {
        var col = api.col;
        if (!lay.full) { ctx.globalAlpha = 0.55; ctx.fillStyle = "#000000"; ctx.fillRect(-PANEL_X / PANEL_K, 0, W / PANEL_K, H / PANEL_K); ctx.globalAlpha = 1; }
        ctx.fillStyle = col.paper; ctx.fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
        if (!lay.full) { ctx.strokeStyle = col.ink; ctx.lineWidth = 2; ctx.strokeRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h); }
        ctx.fillStyle = col.ink; ctx.textAlign = "left";
        ctx.font = "700 " + lay.title.size + "px 'Bricolage Grotesque', 'Avenir Next', sans-serif";
        ctx.fillText(g.page === "lights" ? "Lights" : "Settings", lay.title.x, lay.title.y);
        button(ctx, lay.other, g.page === "lights" ? "Settings" : "Lights guide", false);
        button(ctx, lay.done, "Done", true, "go");
        if (g.page === "lights") { drawGuide(ctx, lay.full); return; }
        lay.rows.forEach(function (row) {
          ctx.textAlign = "left";
          if (row.head) {                                    // a set heading is drawn stronger than a plain one
            ctx.globalAlpha = row.dim ? 0.5 : 1;
            ctx.fillStyle = row.strong ? col.ink : col.muted; ctx.font = "700 12px 'Atkinson Hyperlegible', Arial, sans-serif";
            ctx.fillText(row.head.toUpperCase(), row.x, row.y, row.headW);
            if (row.hint) { ctx.font = NOTE; ctx.textAlign = "right"; ctx.fillText(row.hint, row.x + row.w, row.y); ctx.textAlign = "left"; }
            ctx.fillStyle = row.strong ? col.ink : col.line; ctx.fillRect(row.x, row.line, row.w, 1.5);
          }
          if (row.head || row.strong) {
            ctx.globalAlpha = row.greyed ? 0.45 : 1;
            (row.boxes || []).forEach(function (bx) { button(ctx, bx, bx.choice.text, !!bx.choice.on, "go"); });
            ctx.globalAlpha = 1;
            return;
          }
          ctx.globalAlpha = row.greyed ? 0.35 : 1;
          ctx.fillStyle = col.ink; ctx.font = LABEL;
          if (row.label) ctx.fillText(row.label, row.x, row.ty, row.labelW);
          if (row.note) { ctx.fillStyle = col.muted; ctx.font = NOTE; ctx.fillText(row.note.text, row.note.x, row.note.y, row.note.w); }
          row.boxes.forEach(function (bx) { button(ctx, bx, bx.choice.text, !!bx.choice.on, bx.choice.pick ? null : "muted"); });
          ctx.globalAlpha = 1;
          if (row.i) {
            ctx.fillStyle = "#1f6fe5"; ctx.beginPath(); ctx.arc(row.i.x, row.i.y, row.i.r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#ffffff"; ctx.font = "italic 700 12px Georgia, serif"; ctx.textAlign = "center"; ctx.fillText("i", row.i.x, row.i.y + 4.2);
          }
        });
        if (g.tip) {                                         // what a row's i says: a card over the list, until the next tap
          ctx.font = "400 12.5px 'Atkinson Hyperlegible', Arial, sans-serif";
          var tw = Math.min(PANEL.w - 40, 300), lines = [], words = g.tip.text.split(" "), line = "";
          words.forEach(function (wd) { var t = line ? line + " " + wd : wd; if (ctx.measureText(t).width > tw - 24 && line) { lines.push(line); line = wd; } else line = t; }); if (line) lines.push(line);
          var th = 50 + lines.length * 16, ty = clamp(g.tip.y - th / 2, PANEL.y + 40, PANEL.y + PANEL.h - th - 8), tx = lay.full ? clamp(g.tip.x - tw / 2, 12, PANEL.w - tw - 12) : PANEL.x + 20;
          ctx.globalAlpha = 0.35; ctx.fillStyle = "#000000"; ctx.fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h); ctx.globalAlpha = 1;
          ctx.fillStyle = col.card; ctx.fillRect(tx, ty, tw, th); ctx.strokeStyle = col.ink; ctx.lineWidth = 2; ctx.strokeRect(tx, ty, tw, th);
          ctx.textAlign = "left"; ctx.fillStyle = col.ink; ctx.font = "700 13px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.fillText(g.tip.title, tx + 12, ty + 20);
          ctx.font = "400 12.5px 'Atkinson Hyperlegible', Arial, sans-serif";
          lines.forEach(function (ln, k) { ctx.fillText(ln, tx + 12, ty + 40 + k * 16); });
          ctx.fillStyle = col.muted; ctx.font = "400 10.5px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.textAlign = "right"; ctx.fillText("Tap to close", tx + tw - 10, ty + th - 8);
          ctx.textAlign = "left";
        }
      }
      // The lights guide: what each light means.
      function wrapText(ctx, text, x, y, maxW, lineH, dry) {   // (dry: only work out how tall it gets)
        var words = text.split(" "), line = "";
        for (var i = 0; i < words.length; i++) {
          var test = line ? line + " " + words[i] : words[i];
          if (ctx.measureText(test).width > maxW && line) { if (!dry) ctx.fillText(line, x, y); line = words[i]; y += lineH; }
          else line = test;
        }
        if (line) { if (!dry) ctx.fillText(line, x, y); y += lineH; }
        return y;
      }
      function drawGuide(ctx, full) {
        if (!full) { guideNotes(ctx, PANEL.x + 12, guideLamps(ctx, PANEL.x + 12, PANEL.y + 58, PANEL.w - 24), PANEL.w - 24); return; }
        // The full-screen page: as large as fits, in one column or two (the lamps on the left, the notes on the right).
        var w = PANEL.w - 2 * ROOM.side, h = PANEL.h - ROOM.top - ROOM.foot, key = [W, H, PANEL_K, set.region, wide1("Lights", LABEL)].join("|");
        if (guideWas.key !== key) {
          guideWas = { key: key, n: 1, k: 0.3 };
          for (var n = 1; n <= 2; n++) for (var k = 1.7; k > guideWas.k * (n === 1 ? 1 : 1.08); k -= 0.02) {          // (two columns only if that makes the words clearly larger)
            var cw = (w / k - (n - 1) * ROOM.between) / n, end = guideLamps(gauge, 0, 12, cw, true);
            if (cw < 200) continue;
            if (Math.max(end, guideNotes(gauge, 0, n === 1 ? end + 10 : 12, cw, true)) * k > h) continue;
            guideWas = { key: key, n: n, k: k }; break;
          }
        }
        var s = guideWas.k, cwide = (w / s - (guideWas.n - 1) * ROOM.between) / guideWas.n;
        ctx.save(); ctx.translate(ROOM.side, ROOM.top); ctx.scale(s, s);
        var foot = guideLamps(ctx, 0, 12, cwide);
        guideNotes(ctx, guideWas.n === 1 ? 0 : cwide + ROOM.between, guideWas.n === 1 ? foot + 10 : 12, cwide);
        ctx.restore();
      }
      function guideLamps(ctx, x, y, w, dry) {
        var col = api.col;
        var items = [
          { lamp: "red",   text: "Red (top): stop behind the white line and wait." },
          { lamp: "amber", text: "Amber, or yellow (middle): about to turn red. Stop, unless you are too close to stop safely." },
          set.region === "na" ? { lamp: "red", text: "Red goes straight to green (North America): there is no red and amber together." }
                              : { lamp: "ready", text: "Red and amber together: the 3 second pause before green. Get ready, but wait behind the line." },
          { lamp: "green", text: "Green (bottom): go, if the junction is clear." },
          { lamp: "green", arrow: -1, text: "Green arrow: that turn lane may go." },
          { lamp: "red",   arrow: 1,  text: "Red arrow: that turn lane waits, even when straight on is green." }
        ];
        items.forEach(function (it) {
          if (!dry) drawHead(ctx, x + 9, y + 9, 10.5, it.lamp, it.arrow || 0);   // a small three-lamp head with the right lamp lit
          ctx.fillStyle = col.ink; ctx.textAlign = "left"; ctx.font = "400 12.5px 'Atkinson Hyperlegible', Arial, sans-serif";
          y = Math.max(wrapText(ctx, it.text, x + 26, y, w - 24, 13.5, dry), y + 26) + 5;
        });
        return y;
      }
      function guideNotes(ctx, x, y, w, dry) {
        var col = api.col;
        var notes = [
          ["Junctions", "Arrows on the road show what each lane may do. At a major junction you can turn: follow the route line at the top."],
          ["A light over each lane", "With a left turn: every lane goes green together. After 10 seconds the turn lanes go amber, then red, and only straight on stays green. With straight on and right only: straight on goes first, and the right turn joins it for the last 10 seconds."],
          ["Stop line", "In Driving assistance your stop line is red when the car will stop and green when it will go (press Go). Self-driving shows neither."]
        ];
        notes.forEach(function (nt) {
          ctx.fillStyle = col.ink; ctx.font = "700 13px 'Atkinson Hyperlegible', Arial, sans-serif";
          if (!dry) ctx.fillText(nt[0], x, y + 3);
          y += 17;
          ctx.font = "400 11.5px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.fillStyle = col.muted;
          y = wrapText(ctx, nt[1], x, y, w, 13, dry) + 2;
        });
        return y;
      }
      function tapPanel(pos) {
        var lay = layoutPanel();
        function inBox(b) { return pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y - 3 && pos.y <= b.y + b.h + 3; }
        if (g.tip) { g.tip = null; return; }                 // an explanation is open: this tap only closes it
        if (inBox(lay.done) || pos.x < PANEL.x || pos.x > PANEL.x + PANEL.w) { g.menu = false; return; }
        if (inBox(lay.other)) { g.page = g.page === "lights" ? "settings" : "lights"; return; }
        if (g.page === "lights") return;
        lay.rows.forEach(function (row) {
          if (row.i && Math.abs(pos.x - row.i.x) <= row.i.r + 4 && Math.abs(pos.y - row.i.y) <= row.i.r + 2) { g.tip = { title: row.title || row.label, text: row.info, x: row.i.x, y: row.i.y }; return; }
          if (row.greyed) return;
          (row.boxes || []).forEach(function (bx) { if (bx.choice.pick && inBox(bx)) { bx.choice.pick(); saveSettings(); } });
        });
      }
      // In Self-driving the separate ACC and Lane centring buttons become one "Self-driving" button,
      // and the speed and gap buttons spread out into the space the ACC button leaves.
      function applyLayout() {
        var one = selfDriving();
        function put(box, x, w) { box.x = x; box.w = w; }
        if (one) { put(B.acc, -200, 0); put(B.minus, -200, 0); put(B.plus, -200, 0); put(B.gap, -200, 0); put(B.set, 6, 308); }
        else { put(B.acc, 6, 74); put(B.minus, 84, 36); put(B.set, 124, 72); put(B.plus, 200, 36); put(B.gap, 240, 74); }
      }
      applyLayout();
      // An electric car held at a stop: driving by hand in D or R, standing still, foot off Go. (Not while the car drives itself.)
      function holdShown() { return isEV() && !g.acc && (g.gear === "D" || g.gear === "R") && Math.abs(g.v) < 0.05 && !(g.pedalGo || keys.up); }
      function toggleHold() {
        if (isEV()) { say("This car always holds itself when it stops", 2.2); return; }
        if (g.gear === "P" || g.gear === "N") { say("AVH is not available in " + g.gear + ". Choose D or R", 2.2); return; }
        if (g.acc) { say("AVH is always on while the car drives itself", 2.2); return; }
        set.avh = !set.avh; saveSettings(); if (!set.avh) g.hold = false; say(set.avh ? "AVH on: brake to a stop and the car holds itself" : "AVH off", 2.2);
      }
      function selfButton() {                               // one tap: the whole system on or off, or back to steering after you took over
        if (g.acc && g.overridden && g.zoneFail) { say("Not available here. " + ZONE_SAYS[g.zoneFail], 3); chime("warn"); }
        else if (g.acc && g.overridden) { g.overridden = false; syncCentring(); say("Self-driving is steering again"); }
        else toggleAcc();
      }
      function held(name) { for (var id in pointers) if (pointers[id].name === name) return true; return false; }
      function hit(pos) { for (var name in B) { var b = B[name]; if (name === "avh" && isEV()) continue; if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) return name; } return null; }
      function pedals() { g.pedalGo = held("go"); g.pedalBrake = held("brake"); }
      function release() { hornUp(); g.ahbHold = null; g.flashHeld = false; g.flashTouch = false; pointers = {}; g.steer = 0; keys.left = keys.right = keys.up = keys.down = false; pedals(); }

      // ---- The road view. With "3D graphics" on, and three.js and WebGL available, the scene is
      // built and drawn by three.js (see drive-3d.js) and that picture is copied in here. Otherwise,
      // or if anything goes wrong with it, the game's own flat drawing is used instead.
      var three = { view: null, failed: false, things: null, mine: null, dark: false, grass: "" };
      function drawView(ctx) {
        // 3D only (see only-3d.js): if the view cannot be had or fails, it is thrown away and built again shortly.
        var O3 = window.Only3D;
        if (window.Drive3D && O3.canTry("drive")) {
          ctx.save();
          try {
            if (!three.view) three.view = window.Drive3D.make({ lanes: LANES.slice(0, 3), arrowLanes: LANES, centre: CENTRE, roadHalf: ROAD_HALF });
            if (three.view) {
              var view = three.view, scale = ctx.getTransform ? ctx.getTransform().a : 1;
              drawRoad(ctx, {
                begin: view.begin, poly: view.poly, strip: view.strip,
                done: function (things, mine, dark, grass, L) { three.things = things; three.mine = mine; three.dark = dark; three.grass = grass; three.L = L; }
              });
              var picture = view.render(three.things, three.mine, Math.round(VW * scale), Math.round(VIEW_H * scale), three.dark, three.grass, three.L);
              ctx.drawImage(picture, 0, 0, VW, VIEW_H);
              ctx.restore(); O3.good("drive"); three.failed = false;
              return;
            }
            O3.fail("drive");
          } catch (e) { var old = three.view; three.view = null; O3.fail("drive", function () { if (old) old.dispose(); }); }
          ctx.restore();
        }
        three.failed = true;                                 // no picture this moment: never the old flat road
        O3.notice(ctx, 0, 0, VW, VIEW_H, "drive", api.col.paper, api.col.ink);
      }
      // The dashboard buttons hardly ever change, so they are drawn once onto a spare canvas
      // and that picture is reused every frame until something on it changes. This saves
      // redrawing fifteen buttons and their labels sixty times a second.
      var dash = { key: "", cv: null };
      function dashKey(scale) {
        var blink = g.signal ? Math.floor(g.signalT / 0.35) % 2 : 0, flash = hazardOn() ? Math.floor(g.t / 0.35) % 2 : 0;
        return [scale, set.mode, g.acc, g.centring, g.centringWanted, g.overridden, shown(g.setV), set.profile, set.unit,
          set.follow, g.gear, g.signal, blink, g.hazard, flash, g.hornHeld || g.t - g.hornAt < 0.35, held("laneL"), held("laneR"), g.pedalBrake, g.pedalGo, set.avh, g.hold, isEV(), api.col.ink, api.col.paper, api.col.card].join("|");
      }
      function paintDash(c) {
        var col = api.col;
        c.fillStyle = col.paper; c.fillRect(0, VIEW_H, DW, DASH_H);
        button(c, B.laneL, "\u25C0 Steer", held("laneL"));
        if (selfDriving()) button(c, B.centring, g.acc ? (g.centring ? "Self-driving ON" : (g.zoneAlarm ? "Take over: steer and pedals" : "You steer: tap to resume")) : "Self-driving OFF", g.acc && g.centring, "go");
        else button(c, B.centring, g.resFail ? "Lane centring not available" : g.centring ? "Lane centring ON" : (g.overridden && g.acc ? "Centring OFF: tap to resume" : (g.centringWanted ? "Lane centring READY (needs ACC)" : "Lane centring OFF")), g.centring, "go");
        button(c, B.laneR, "Steer \u25B6", held("laneR"));
        if (!selfDriving()) button(c, B.acc, "ACC " + (g.acc ? "ON" : "OFF"), g.acc, "go");
        if (selfDriving()) {                                  // Self-driving chooses its own speed and gap. The one thing to pick is its profile: tap the left or right half
          button(c, B.set, "\u2212   Profile: " + profile().label + ", " + profile().short + "   +", false);
        } else {
          button(c, B.minus, "\u2212", false);
          button(c, B.set, "SET " + shown(g.setV), false);
          button(c, B.plus, "+", false);
          button(c, B.gap, "\u2212  Gap " + set.follow + "  +", false);
        }
        ["P", "R", "N", "D"].forEach(function (gear) { button(c, B["gear" + gear], gear, g.gear === gear); });
        var blink = g.signal && Math.floor(g.signalT / 0.35) % 2 === 0, flash = hazardOn() && Math.floor(g.t / 0.35) % 2 === 0;
        button(c, B.sigL, "\u21E6", (g.signal === -1 && blink) || flash, "go");
        button(c, B.hazard, "\u25B2", flash || (g.hazard && !hazardOn()), "signal");
        button(c, B.sigR, "\u21E8", (g.signal === 1 && blink) || flash, "go");
        button(c, B.settings, "Settings", false);
        button(c, B.horn, "Horn", g.hornHeld || g.t - g.hornAt < 0.35, "signal");
        button(c, B.brake, "Brake", g.pedalBrake, "signal");
        // AVH: lit when switched on, red while it is holding the car. While the car is driving
        // itself it does its own holding, so the button shows On, greyed, and cannot be changed.
        // In P and N there is nothing to hold, so it is off and greyed out there.
        // An electric car has no AVH button at all: it always holds itself (see holdShown).
        if (isEV()) { /* no button */ }
        else if (g.gear === "P" || g.gear === "N") { c.globalAlpha = 0.4; button(c, B.avh, "AVH", false); c.globalAlpha = 1; }
        else if (g.acc) { c.globalAlpha = 0.45; button(c, B.avh, "AVH", true, "go"); c.globalAlpha = 1; }
        else button(c, B.avh, g.hold ? "HOLD" : "AVH", set.avh, g.hold ? "signal" : "go");
        button(c, B.go, "Go", g.pedalGo);
      }
      function drawDash(ctx) {
        var scale = ctx.getTransform ? ctx.getTransform().a : 1, key = dashKey(scale);
        if (!dash.cv || dash.key !== key) {
          if (!dash.cv) dash.cv = document.createElement("canvas");
          dash.cv.width = Math.round(DW * scale); dash.cv.height = Math.round(DASH_H * scale);
          var c = dash.cv.getContext("2d");
          c.setTransform(scale, 0, 0, scale, 0, -VIEW_H * scale);
          paintDash(c);
          dash.key = key;
        }
        ctx.drawImage(dash.cv, 0, VIEW_H, DW, DASH_H);
      }
      // ---- The menus before the drive, drawn in a 320 by 290 box in the middle of the picture.
      // (MX and MY, set with the layout above, put that box over the road picture, which is always 290 tall.)
      var M = { back: { x: 8, y: 6, w: 54, h: 24 }, play: { x: 160, y: 165, r: 38 }, career: { x: 20, y: 58, w: 280, h: 78 }, free: { x: 20, y: 148, w: 280, h: 78 },
        prev: { x: 66, y: 6, w: 62, h: 24 }, next: { x: 180, y: 6, w: 62, h: 24 }, go: { x: 70, y: 250, w: 180, h: 34 } };
      var ROWS = [["Place", "place", PL.places], ["Time of day", "time", PL.times], ["Weather", "weather", PL.weathers]];
      var FONT = "px 'Atkinson Hyperlegible', Arial, sans-serif";
      function mIn(pos, b) { return pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h; }
      function mSay(text) { g.mNote = text; g.mNoteT = 3.5; }
      function mBox(ctx, b, text, edge, bold, fill) {
        var col = api.col;
        ctx.fillStyle = fill || col.card; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.strokeStyle = col[edge] || edge; ctx.lineWidth = 2; ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
        if (text) { ctx.fillStyle = fill ? "#ffffff" : col.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = (bold ? "700 " : "400 ") + "12" + FONT; ctx.fillText(text, b.x + b.w / 2, b.y + b.h / 2 + 1, b.w - 8); ctx.textBaseline = "alphabetic"; }
      }
      function coins(ctx, x, y) {                            // a coin and how many you have, ending at x
        var col = api.col, text = String(bank.coins);
        ctx.font = "700 13" + FONT; var w = ctx.measureText(text).width + 34; if (x <= 0) x = 8 + w;      // x of 0 means: start at the left
        ctx.fillStyle = col.card; ctx.fillRect(x - w, y, w, 24); ctx.strokeStyle = col.line; ctx.lineWidth = 2; ctx.strokeRect(x - w + 1, y + 1, w - 2, 22);
        ctx.fillStyle = "#f2b01e"; ctx.beginPath(); ctx.arc(x - w + 14, y + 12, 7, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#b97f0c"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = col.ink; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(text, x - 8, y + 13); ctx.textBaseline = "alphabetic";
      }
      function lvCell(k) { return { x: 12 + (k % 4) * 76, y: 42 + Math.floor(k / 4) * 80, w: 68, h: 70 }; }
      function lvPages() { return Math.floor(api.top / 12) + 1; }
      function condBox(row, i) { return { x: 10 + i * 102, y: 50 + row * 56, w: 96, h: 34 }; }
      function menuBack() { g.buyAsk = ""; g.screen = g.screen === "cond" ? (g.free ? "mode" : "levels") : (g.screen === "levels" ? "mode" : (g.screen === "mode" ? "car" : "home")); if (g.screen === "car") g.carAt = myCar(); }
      // ---- Choosing a car: the first step after Play. The car you are looking at stands still in the road picture;
      // dragging across it (or A and D) turns it, all the way round if you like.
      var SHOW_TURN = 2 * Math.PI / 300;                     // a drag right across the picture is about one full turn
      function carTab(i) { return { x: 5 + i * 62.4, y: 140, w: 60, h: 21 }; }
      function trimBox(i, n) { return { x: 160 - n * 38.75 + i * 77.5 + 2, y: 165, w: 73.5, h: 43 }; }
      function swatch(i, n) { return { x: 160 - (n - 1) * 13 + i * 26, y: 221 }; }
      function toCars() { g.carAt = myCar(); g.buyAsk = ""; g.showTurn = 0; g.screen = "car"; }
      function carLook(key) { g.carAt = DC.find(key).key; g.buyAsk = ""; if (hasCar(g.carAt)) { bank.car = g.carAt; saveBank(); } }      // look at a car; if it is yours, it becomes the one you drive
      function carModel(id) {                                // a model's tab: show the version of it you drive, or the first one you have, or else its first
        var def = DC.CARS[id], key = DC.find(myCar()).def.id === id ? myCar() : "";
        def.trims.forEach(function (t) { if (!key && hasCar(id + "/" + t.id)) key = id + "/" + t.id; });
        carLook(key || id + "/" + def.trims[0].id);
      }
      function carGo() {                                     // the big button: on with a car you have, or buy the one shown (a second tap confirms)
        var f = DC.find(g.carAt), name = f.def.name + " " + f.trim.name, cost = f.trim.cost;
        if (hasCar(f.key)) { bank.car = f.key; saveBank(); g.buyAsk = ""; g.screen = "mode"; }
        else if (bank.coins < cost) { g.buyAsk = ""; mSay(name + " costs " + cost + " coins. You have " + bank.coins); }
        else if (g.buyAsk !== f.key) { g.buyAsk = f.key; mSay("Tap again to buy the " + name + " for " + cost + " coins"); }
        else { bank.coins -= cost; bank.cars[f.key] = 1; bank.car = f.key; g.buyAsk = ""; saveBank(); mSay(name + " bought"); chime("confirm"); }
      }
      function carStep(models, trims, paints) {              // the keyboard: step along the models, the versions or the colours
        var f = DC.find(g.carAt), n;
        if (models) carModel(DC.ORDER[(DC.ORDER.indexOf(f.def.id) + models + DC.ORDER.length) % DC.ORDER.length]);
        if (trims) { n = f.def.trims.length; carLook(f.def.id + "/" + f.def.trims[(f.def.trims.indexOf(f.trim) + trims + n) % n].id); }
        if (paints) { n = f.trim.paint.length; bank.paint[f.key] = f.trim.paint[(f.trim.paint.indexOf(paintOf(f.key)) + 1) % n]; saveBank(); }
      }
      function startDrive() {
        if (g.free) { g.goal = 1e12; g.screen = "drive"; }
        else if (g.pick !== api.level) { DRIVE_NEXT = { free: false }; api.goto(g.pick); }
        else g.screen = "drive";
      }
      function choose(key, item) {                           // pick a condition you own, or buy it (a second tap confirms)
        if (bank.owned[item.id]) { bank[key] = item.id; g.buyAsk = ""; saveBank(); }
        else if (bank.coins < item.cost) { g.buyAsk = ""; mSay(item.name + " costs " + item.cost + " coins. You have " + bank.coins); }
        else if (g.buyAsk !== item.id) { g.buyAsk = item.id; mSay("Tap " + item.name + " again to buy it for " + item.cost + " coins"); }
        else { bank.coins -= item.cost; bank.owned[item.id] = 1; bank[key] = item.id; g.buyAsk = ""; saveBank(); mSay(item.name + " bought"); chime("confirm"); }
      }
      function drawMenus(ctx) {
        var col = api.col, k;
        // Choosing the conditions, the road picture stays visible as a preview of what you picked.
        if (g.screen === "cond" || g.screen === "car") {
          ctx.fillStyle = "rgba(0,0,0,0.62)"; ctx.fillRect(0, 0, VW, 36);
          if (sideBySide) ctx.fillRect(VW, 0, W - VW, H); else ctx.fillRect(0, VIEW_H, W, H - VIEW_H);
          if (g.screen === "car") { ctx.fillStyle = "rgba(8,10,12,0.9)"; ctx.fillRect(0, MY + 134, VW, VIEW_H - MY - 134); }      // the car shows clear above; its choices sit on a dark panel below
          else { ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(0, 36, VW, VIEW_H - 36); }
        }
        else { ctx.fillStyle = "rgba(0,0,0,0.62)"; ctx.fillRect(0, 0, W, H); }
        ctx.save(); ctx.translate(MX, MY); ctx.textBaseline = "alphabetic";
        if (g.screen !== "home") mBox(ctx, M.back, "Back", "line");
        coins(ctx, g.screen === "home" ? 0 : 312, 6);
        if (g.screen === "home") {
          // coins sit at the top left on the home page
          ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.font = "700 26px 'Bricolage Grotesque', 'Avenir Next', sans-serif"; ctx.fillText("Drive around", 160, 92);
          ctx.fillStyle = col.go; ctx.beginPath(); ctx.arc(M.play.x, M.play.y, M.play.r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(M.play.x - 11, M.play.y - 18); ctx.lineTo(M.play.x + 20, M.play.y); ctx.lineTo(M.play.x - 11, M.play.y + 18); ctx.closePath(); ctx.fill();
        } else if (g.screen === "car") {
          var cf = DC.find(g.carAt), cOwn = hasCar(cf.key), cPaint = paintOf(cf.key), driving = myCar();
          ctx.textAlign = "center"; ctx.fillStyle = "#ffffff"; ctx.font = "700 13" + FONT; ctx.fillText("Choose your car", 150, 23);
          if (!g.showDragged) {                                // until you have tried it: how to look round the car
            ctx.font = "700 10.5" + FONT; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.55)"; ctx.strokeText("\u25C0  drag to turn the car  \u25B6", 160, 127); ctx.fillText("\u25C0  drag to turn the car  \u25B6", 160, 127);
          }
          DC.ORDER.forEach(function (id, i) { var on = id === cf.def.id; mBox(ctx, carTab(i), DC.CARS[id].name, on ? "go" : "line", on, on ? col.go : null); });
          cf.def.trims.forEach(function (t, i) {
            var b = trimBox(i, cf.def.trims.length), key = cf.def.id + "/" + t.id, on = key === cf.key, have = hasCar(key);
            mBox(ctx, b, "", on ? "go" : (g.buyAsk === key ? "signal" : "line"), false, on ? col.go : null);
            ctx.textAlign = "center"; ctx.fillStyle = on ? "#ffffff" : col.ink; ctx.font = "700 11.5" + FONT; ctx.fillText(t.name, b.x + b.w / 2, b.y + 14, b.w - 6);
            ctx.font = "400 9.5" + FONT; ctx.fillStyle = on ? "#ffffff" : col.muted; ctx.fillText(t.sub, b.x + b.w / 2, b.y + 26, b.w - 6);
            ctx.font = "700 9.5" + FONT; ctx.fillText(key === driving ? "chosen" : (have ? "owned" : "\ud83d\udd12 " + t.cost + " coins"), b.x + b.w / 2, b.y + 38, b.w - 6);
          });
          cf.trim.paint.forEach(function (id, i) {
            var sw = swatch(i, cf.trim.paint.length), on = id === cPaint;
            ctx.fillStyle = cf.def.colours[id].hex; ctx.beginPath(); ctx.arc(sw.x, sw.y, on ? 9.5 : 8, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = on ? "#ffffff" : "rgba(255,255,255,0.45)"; ctx.lineWidth = on ? 3 : 1; ctx.stroke();
          });
          ctx.textAlign = "center";
          if (g.mNoteT > 0) { ctx.fillStyle = "#ffd98a"; ctx.font = "700 11" + FONT; ctx.fillText(g.mNote, 160, 245, 310); }
          else { ctx.fillStyle = "#ffffff"; ctx.font = "400 11" + FONT; ctx.fillText(cf.def.make + " " + cf.def.name + " \u00b7 " + cf.def.colours[cPaint].name + (cf.def.ev ? " \u00b7 electric" : (cf.trim.fuel ? " \u00b7 " + cf.trim.fuel : "")) + " \u00b7 top " + shown(topKmh(cf.key) / KMH) + " " + unitName(), 160, 245, 310); }
          mBox(ctx, M.go, cOwn ? "Next \u25b6" : (g.buyAsk === cf.key ? "Tap again to buy" : "Buy for " + cf.trim.cost + " coins"), "#ffffff", true, cOwn ? col.go : (bank.coins >= cf.trim.cost ? "#9a6a12" : "#5b6068"));
        } else if (g.screen === "mode") {
          [[M.career, "Career", "Levels with a route to follow.", "Each level pays 50 or 75 coins."], [M.free, "Free ride", "No route and no end: go straight or turn.", "Ends if you crash or break a traffic law."]].forEach(function (o) {
            mBox(ctx, o[0], "", "go");
            ctx.textAlign = "left"; ctx.fillStyle = col.ink; ctx.font = "700 17" + FONT; ctx.fillText(o[1], o[0].x + 14, o[0].y + 27);
            ctx.font = "400 12" + FONT; ctx.fillStyle = col.muted; ctx.fillText(o[2], o[0].x + 14, o[0].y + 47); ctx.fillText(o[3], o[0].x + 14, o[0].y + 63);
          });
        } else if (g.screen === "levels") {
          if (g.lvPage > 0) mBox(ctx, M.prev, "\u2190 " + (g.lvPage * 12 - 11) + "\u2013" + g.lvPage * 12, "line");
          if (g.lvPage < lvPages() - 1) mBox(ctx, M.next, (g.lvPage * 12 + 13) + "\u2013" + (g.lvPage * 12 + 24) + " \u2192", "line");
          for (k = 0; k < 12; k++) {
            var l = g.lvPage * 12 + k, c = lvCell(k), open = l <= api.top, done = l < api.top;
            ctx.globalAlpha = open ? 1 : 0.55; mBox(ctx, c, "", open ? "go" : "line", false, open && !done ? col.go : null); ctx.globalAlpha = 1;
            ctx.textAlign = "center"; ctx.fillStyle = open && !done ? "#ffffff" : col.ink; ctx.font = "700 20" + FONT; ctx.fillText(String(l + 1), c.x + c.w / 2, c.y + 32);
            ctx.font = "400 11" + FONT; ctx.fillText(done ? "done" : (open ? "play" : "locked"), c.x + c.w / 2, c.y + 53);
          }
        } else if (g.screen === "cond") {
          ctx.textAlign = "center"; ctx.fillStyle = "#ffffff"; ctx.font = "700 13" + FONT; ctx.fillText(g.free ? "Free ride" : "Level " + (g.pick + 1), 150, 23);
          ROWS.forEach(function (row, r) {
            ctx.textAlign = "left"; ctx.fillStyle = "#ffffff"; ctx.font = "700 11.5" + FONT; ctx.fillText(row[0], 10, 46 + r * 56);
            row[2].forEach(function (item, i) {
              var b = condBox(r, i), mine = !!bank.owned[item.id], on = bank[row[1]] === item.id;
              mBox(ctx, b, "", on ? "go" : (g.buyAsk === item.id ? "signal" : "line"), false, on ? col.go : null);
              ctx.textAlign = "center"; ctx.fillStyle = on ? "#ffffff" : col.ink; ctx.font = "700 12" + FONT; ctx.fillText(item.name, b.x + b.w / 2, b.y + 15, b.w - 6);
              ctx.font = "400 10.5" + FONT; ctx.fillStyle = on ? "#ffffff" : col.muted; ctx.fillText(on ? "chosen" : (mine ? "owned" : item.cost + " coins"), b.x + b.w / 2, b.y + 28);
            });
          });
          // The small print: what the drive pays, and what cuts it.
          ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(6, 213, 308, 32);
          ctx.textAlign = "center"; ctx.font = "400 10.5" + FONT;
          if (g.mNoteT > 0) { ctx.fillStyle = "#ffd98a"; ctx.font = "700 11.5" + FONT; ctx.fillText(g.mNote, 160, 233, 300); }
          else if (g.free) { ctx.fillStyle = "#ffffff"; ctx.fillText("A free ride pays no coins.", 160, 226); ctx.fillText("It ends if you crash or break a traffic law.", 160, 239); }
          else { ctx.fillStyle = "#ffffff"; ctx.fillText("Pays " + (g.pick % 12 >= 6 ? 75 : 50) + " coins. ACC alone: full pay.", 160, 226, 300); ctx.fillText("ACC + lane centring \u221215%, Self-driving \u221220%.", 160, 239, 300); }
          mBox(ctx, M.go, "Drive \u25b6", "#ffffff", true, col.go);
        }
        ctx.restore();
      }
      function menuTap(pos) {
        var k;
        if (g.screen !== "home" && mIn(pos, M.back)) { menuBack(); return; }
        if (g.screen === "home") { if (Math.pow(pos.x - M.play.x, 2) + Math.pow(pos.y - M.play.y, 2) < Math.pow(M.play.r + 8, 2)) toCars(); }
        else if (g.screen === "car") {
          var cf = DC.find(g.carAt);
          if (mIn(pos, M.go)) { carGo(); return; }
          DC.ORDER.forEach(function (id, i) { if (mIn(pos, carTab(i))) carModel(id); });
          cf.def.trims.forEach(function (t, i) { if (mIn(pos, trimBox(i, cf.def.trims.length))) carLook(cf.def.id + "/" + t.id); });
          cf.trim.paint.forEach(function (id, i) { var sw = swatch(i, cf.trim.paint.length); if (Math.abs(pos.x - sw.x) < 13 && Math.abs(pos.y - sw.y) < 13) { bank.paint[cf.key] = id; saveBank(); } });
        }
        else if (g.screen === "mode") {
          if (mIn(pos, M.career)) { g.free = false; g.lvPage = Math.floor(api.level / 12); g.screen = "levels"; }
          else if (mIn(pos, M.free)) { g.free = true; g.screen = "cond"; }
        } else if (g.screen === "levels") {
          if (g.lvPage > 0 && mIn(pos, M.prev)) { g.lvPage--; return; }
          if (g.lvPage < lvPages() - 1 && mIn(pos, M.next)) { g.lvPage++; return; }
          for (k = 0; k < 12; k++) if (mIn(pos, lvCell(k)) && g.lvPage * 12 + k <= api.top) { g.pick = g.lvPage * 12 + k; g.screen = "cond"; }
        } else if (g.screen === "cond") {
          if (mIn(pos, M.go)) { startDrive(); return; }
          ROWS.forEach(function (row, r) { row[2].forEach(function (item, i) { if (mIn(pos, condBox(r, i))) choose(row[1], item); }); });
        }
      }

      return {
        state: g,
        settings: set,
        bank: bank, menus: { M: M, lvCell: lvCell, condBox: condBox, at: { x: MX, y: MY } }, oneWayAt: oneWayAt,
        layout: B,
        beamPixels: function () { return three.view && three.view.pixels ? three.view.pixels() : null; },
        headlights: function () { return { clicks: [played.flash || 0, played.unflash || 0], flash_at: FLASH_BTN, flashing: !!g.flashing, mode: set.hbMode, hbOn: set.hbOn, manual: manualBeam(), sw: set.lights, ahb: set.ahb, on: g.lightsOn, high: g.highOn, lux: g.lux, vis: g.vis, locked: ahbLocked(), run: g.darkRun, needed: lightsNeeded(), sw_at: LIGHT_SW, ahb_at: AHB_BTN, back_at: BACK_BTN, mid: MID }; }, setLights: setLights, toggleAhb: toggleAhb,
        LANES: LANES, nearestLane: nearestLane, solidAt: solidAt, horn: horn, hornSound: function () { return { on: !!hornS, held: g.hornHeld, asked: played.horn || 0 }; },
        lanesAt: lanesAt, oppAt: oppAt, residentialAt: residentialAt, refog: function (m) { g.fogVis = m; zones = {}; }, nextLight: nextLight, inJunction: inJunction, addMinor: addMinor, minorList: minorList, laneCode: laneCode, crossGeo: crossGeo, forceWant: function (k, d) { wantForce[k] = d; },
        junction: jn, junctionAt: junctionAt, lightState: lightState, zebras: zebraList, dashAt: DASH, midAt: MID, get panelAt() { layoutPanel(); return { x: PANEL_X, k: PANEL_K }; },   // for looking inside while testing
        panel: layoutPanel,
        goal: GOAL,
        lights: { next: nextLight, state: lightState, at: junctionAt, major: isMajor, stopBack: stopBack },
        viewInfo: function () { return { three: !!three.view && !three.failed, failed: three.failed, hasLibrary: !!window.THREE }; },
        things3d: function () { return three.things || []; },
        lightPlan: lightPlan, lightShow: lightShow, lightForOncoming: lightForOncoming, wornSpot: wornSpot, crossAlong: crossAlong,     // what stood beside the road in the last picture (used by the tests)
        soundInfo: function () { return sound ? { state: sound.ac.state, notes: sound.notes, played: played } : null; },
        buttons: B, dash: DASH, mid: MID, dashPoint: dashPoint, shape: function () { return wide ? "wide" : (sideBySide ? "side" : "stack"); },
        limitAt: limitAt, unlimitedAt: unlimitedAt, zoneOf: zoneOf, badZoneAt: badZoneAt, zoneAmount: zoneAmount, holeAhead: holeAhead, nextRoadAt: nextRoadAt, selfTop: selfTop, roadIndex: roadIndex, lanesAt: lanesAt, roadHalfAt: roadHalfAt,

        // The window changed (the page tells the game so). Small changes, such as a tablet's
        // address bar sliding away, are left alone; a real change of size picks the layout again.
        relayout: function () {
          var now = window.GameRoom ? window.GameRoom() : null;
          if (now && roomWas && now.fill === roomWas.fill && Math.abs(now.w - roomWas.w) < roomWas.w * 0.04 && Math.abs(now.h - roomWas.h) < roomWas.h * 0.1) return false;
          layout(); applyLayout(); dash.key = "";
          return true;
        },
        step: function (dt) {
          soundStep(dt);
          if (g.noteT > 0) g.noteT -= dt;
          if (g.mNoteT > 0) g.mNoteT -= dt;
          if (g.screen !== "drive") { g.powerA = 0; g.spWas = Math.abs(g.v); return; }      // the menus come before the drive
          if (g.setV * KMH > accMax() + 0.5) g.setV = nearStep(accMax() / KMH, 0);          // a set speed kept from a car that allows more comes down to this car's highest
          if (g.blown && g.blown.ask && !g.over && !g.menu && !g.pause) { g.blown.t += dt; return; }      // stopped after a blowout: everything waits while you choose
          if (g.done || g.menu || g.over || g.pause) { hornUp(); if (g.done || g.over) g.powerA = 0; return; }   // the drive waits while Settings is open, and stops for good when it is over
          g.t += dt;
          if (g.hornHeld && g.t - g.hornAt >= 1) hornAsk();
          stepPeople(dt); stepBikes(dt);
          stepTraffic(dt);
          stepOncoming(dt);
          stepCar(dt);
          // For the energy bar: how fast the car is gaining or losing speed just now, smoothed so that the bar grows and shrinks steadily.
          var spNow = Math.abs(g.v), gain = g.gear === "P" || g.gear === "N" ? 0 : clamp((spNow - g.spWas) / Math.max(dt, 0.001), -8, 8);
          g.spWas = spNow; g.powerA += (gain - g.powerA) * Math.min(1, dt * 6);
          noteAids();
        },

        draw: function (ctx) {
          // Choosing a car, the picture is always a fine day, so that the paint shows as it is.
          if (g.screen !== "car") { this.paint(ctx); return; }
          var wasTime = bank.time, wasWeather = bank.weather; bank.time = "day"; bank.weather = "sunny";
          try { this.paint(ctx); } finally { bank.time = wasTime; bank.weather = wasWeather; }
        },
        paint: function (ctx) {
          ctx.save();
          ctx.beginPath(); ctx.rect(0, 0, VW, VIEW_H); ctx.clip();
          drawView(ctx);
          PL.weather(ctx, look(), VW, VIEW_H, HORIZON, g.t, Math.abs(g.v));     // fog or rain over the picture
          if (g.blown) smoke(ctx);
          ctx.restore();
          var col = api.col;
          ctx.fillStyle = col.paper;                           // the dashboard's background
          if (sideBySide) ctx.fillRect(VW, 0, DW, H); else ctx.fillRect(0, VIEW_H, W, H - VIEW_H);
          ctx.save(); ctx.translate(TOP.x, TOP.y);             // the trip and route lines
          // Trip line across the top of the road picture
          var choosing = g.screen === "car";               // (choosing a car: the trip, route and minor boxes would sit across the car)
          if (!choosing) { ctx.fillStyle = col.card; ctx.globalAlpha = 0.85; ctx.fillRect(6, 6, 150, 22); ctx.globalAlpha = 1; }
          ctx.fillStyle = col.ink; ctx.textAlign = "left";
          ctx.font = "700 12px 'Atkinson Hyperlegible', Arial, sans-serif";
          var tripUnit = mph() ? 1609.344 : 1000;
          if (!choosing) ctx.fillText(g.free ? "Free ride: " + (Math.max(0, g.s) / tripUnit).toFixed(2) + (mph() ? " mi" : " km") : (clamp(g.s, 0, g.goal) / tripUnit).toFixed(2) + " of " + (g.goal / tripUnit).toFixed(2) + (mph() ? " mi" : " km"), 12, 21);
          // Route line: what to do at the next major junction, and which lane that needs.
          var nm = nextMajor(g.s + 2.3), toMajor = nm.stop - (g.s + 2.3), rightLane = permits(laneCode(nm.k, nearestLane()), nm.want);
          var routeText = toMajor > 400 ? "Route: stay on this road"
            : ["\u2190 Turn left", "\u2191 Straight on", "Turn right \u2192"][nm.want + 1] + " in " + far(toMajor) + ": use " + laneHint(nm.k, nm.want);
          if (g.free) routeText = oneWayAt(g.s) ? "Free ride \u00b7 one-way street" : "Free ride: go straight or turn as you like";
          else if (oneWayAt(g.s) && toMajor > 400) routeText = "Route: stay on this one-way street";
          ctx.font = "700 11.5px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.textAlign = "center";
          var routeLines = twoLines(ctx, routeText, 276), routeTall = routeLines.length > 1 ? 14 : 0;      // a long instruction goes on two lines, and what is under it moves down
          if (g.screen !== "car") {                          // (choosing a car, the route line would sit across the car)
            ctx.globalAlpha = 0.88; ctx.fillStyle = col.card; ctx.fillRect(6, 31, 288, 21 + routeTall); ctx.globalAlpha = 1;      // (it stops short of the energy bar, top right)
            ctx.fillStyle = toMajor > 400 ? col.muted : (rightLane ? col.go : col.signal);
            routeLines.forEach(function (line, i) { ctx.fillText(line, 150, 45.5 + i * 14, 280); });
          }
          ctx.textAlign = "left"; ctx.fillStyle = col.ink;
          // The energy bar, in the top right corner: how hard the car is working, growing with how fast it gains or loses speed.
          // Up from the line: using energy (black, on an electric car) or using more fuel (yellow, on the others).
          // Down from the line, in green: winning energy back while slowing, or using less fuel.
          if (!choosing) {
            var pbX = 298, pbY = 6, pbW = 16, pbH = 46, pbLine = pbY + 4 + (pbH - 8) * 0.6, pbUp = pbLine - (pbY + 4), pbDown = pbY + pbH - 4 - pbLine;
            var pbUse = clamp(g.powerA / 4.8, 0, 1), pbSave = clamp(-g.powerA / (isEV() ? 1.8 : 3), 0, 1);
            // An electric car wins back power, and power is how hard it slows times how fast it is going: so letting go fills
            // the green part in step with the speed (about a third at 30 km/h, half at 50), and all of it only from 95 km/h up.
            if (isEV()) pbSave *= clamp(Math.abs(g.v) * KMH / REGEN_FULL, 0, 1);      // full at the hardest the car can pull; and at all the motor can win back (or firm braking)
            ctx.globalAlpha = 0.95; ctx.fillStyle = "#f1f3f4"; ctx.fillRect(pbX, pbY, pbW, pbH); ctx.globalAlpha = 1;
            ctx.strokeStyle = "#59616a"; ctx.lineWidth = 1; ctx.strokeRect(pbX + 0.5, pbY + 0.5, pbW - 1, pbH - 1);
            ctx.fillStyle = "#d3d9dc"; ctx.fillRect(pbX + 4, pbY + 4, pbW - 8, pbH - 8);                      // the empty track
            if (pbUse > 0.01) {
              ctx.fillStyle = isEV() ? "#101214" : "#f5c400"; ctx.fillRect(pbX + 4, pbLine - pbUp * pbUse, pbW - 8, pbUp * pbUse);
              if (!isEV()) { ctx.strokeStyle = "#8a6d00"; ctx.lineWidth = 0.75; ctx.strokeRect(pbX + 4, pbLine - pbUp * pbUse, pbW - 8, pbUp * pbUse); }
            }
            if (pbSave > 0.01) { ctx.fillStyle = "#17a35a"; ctx.fillRect(pbX + 4, pbLine, pbW - 8, pbDown * pbSave); }
            ctx.fillStyle = "#59616a"; ctx.fillRect(pbX + 2, pbLine - 0.5, pbW - 4, 1);                       // the line between the two
          }
          // Minors, to its left: the word "Minor" in yellow with how many you have out of ten, and under
          // the route line a list of what they were for. (A free ride keeps no count, so it shows none.)
          if (!g.free && !choosing) {
            ctx.globalAlpha = 0.9; ctx.fillStyle = "#1b1f26"; ctx.fillRect(206, 6, 88, 22); ctx.globalAlpha = 1;
            ctx.font = "700 12.5px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.textAlign = "left";
            var tally = g.minors + "/" + MINOR_LIMIT, minorW = ctx.measureText("Minor ").width, tallyW = ctx.measureText(tally).width, minorX = 250 - (minorW + tallyW) / 2;
            ctx.fillStyle = "#ffd23f"; ctx.fillText("Minor ", minorX, 21.5);
            ctx.fillStyle = g.minors >= MINOR_LIMIT - 2 ? "#ff6a5c" : "#ffffff"; ctx.fillText(tally, minorX + minorW, 21.5);      // the last two before the limit show in red
            var kinds = []; for (var kind in g.minorKinds) kinds.push(g.minorKinds[kind] + " \u00d7 " + kind);
            if (kinds.length) {
              ctx.font = "700 10px 'Atkinson Hyperlegible', Arial, sans-serif";
              var listW = 0; kinds.forEach(function (line) { listW = Math.max(listW, ctx.measureText(line).width); }); listW = Math.min(150, listW) + 12;
              // (With the dashboard beside the picture there is no room under the route line, so the
              // list goes in the top right corner of the road picture, next door.)
              var listY = sideBySide ? 6 : 55 + routeTall, listR = sideBySide ? -6 : 314;
              ctx.globalAlpha = 0.82; ctx.fillStyle = "#1b1f26"; ctx.fillRect(listR - listW, listY, listW, kinds.length * 13 + 5); ctx.globalAlpha = 1;
              ctx.fillStyle = "#ffffff"; ctx.textAlign = "right";
              kinds.forEach(function (line, i) { ctx.fillText(line, listR - 6, listY + 13 + i * 13, 150); });
              ctx.textAlign = "left";
            }
          }
          ctx.restore(); ctx.save(); ctx.translate(MID.x, MID.y);   // messages, over the middle of the road picture
          // Traction, bottom left of the view: how much grip is left right now. With traction control
          // off, a warning stays on the whole time.
          var tr = Math.round(g.traction * 100), trY = VIEW_H - 24;
          ctx.save(); ctx.translate(-MID.x, 0);                 // from the left edge of the road picture, in either layout
          ctx.globalAlpha = 0.88; ctx.fillStyle = col.card; ctx.fillRect(6, trY, 112, 18); ctx.globalAlpha = 1;
          ctx.fillStyle = night() ? "#3a4148" : "#cfd6d2"; ctx.fillRect(66, trY + 6, 46, 6);
          ctx.fillStyle = g.slipping ? "#e2352b" : (tr < 35 ? col.signal : col.go); ctx.fillRect(66, trY + 6, 46 * g.traction, 6);
          ctx.fillStyle = col.ink; ctx.font = "700 10px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.textAlign = "left";
          ctx.fillText("Grip " + tr + "%", 11, trY + 13);
          // Lane departure lamp, just above it: lit when it is watching, dim when it is not.
          if (set.depart !== "off") {
            var watching = !g.centring && g.v >= departSpeed();
            var lamp = g.centring ? "Lane departure: centring on" : (watching ? "Lane departure: watching" : "Lane departure: under " + (mph() ? 30 : 50));
            ctx.globalAlpha = 0.85; ctx.fillStyle = col.card; ctx.fillRect(6, trY - 22, 152, 19);
            ctx.globalAlpha = watching ? 1 : 0.5; ctx.fillStyle = g.departing ? col.signal : (watching ? col.go : col.ink);
            ctx.font = "700 10.5px 'Atkinson Hyperlegible', Arial, sans-serif"; ctx.textAlign = "center";
            ctx.fillText(lamp, 82, trY - 8.5, 146);
            ctx.globalAlpha = 1; ctx.textAlign = "left";
          }
          if (!set.tc || g.tcActive) {
            var tcY = trY - (set.depart !== "off" ? 44 : 22);   // above the other plates: the headlight switch sits beside Grip
            ctx.fillStyle = set.tc ? col.go : "#e2352b"; ctx.fillRect(6, tcY, set.tc ? 62 : 150, 18);
            ctx.font = "700 10px 'Atkinson Hyperlegible', Arial, sans-serif";
            ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
            ctx.fillText(set.tc ? "TC working" : "\u26a0 TRACTION CONTROL OFF", set.tc ? 37 : 81, tcY + 13, 144); ctx.textAlign = "left";
          }
          ctx.restore();
          if (g.takeOver && !g.over) {                         // a flashing red bar: the most urgent thing on the screen
            ctx.globalAlpha = Math.floor(g.t / 0.2) % 2 ? 1 : 0.78; ctx.fillStyle = "#d91e12"; ctx.fillRect(6, 56, DW - 12, 40);
            ctx.globalAlpha = 1; ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
            ctx.font = "700 17px 'Atkinson Hyperlegible', Arial, sans-serif";
            // With the cross on the right, the words keep to the room on its left: they never run under it.
            var barMid = g.zoneAlarm ? (10 + DW - 44) / 2 : DW / 2, barRoom = g.zoneAlarm ? DW - 44 - 10 - 6 : DW - 24;
            ctx.fillText("\u26a0 TAKE OVER IMMEDIATELY", barMid, 74, barRoom);
            ctx.font = "700 11.5px 'Atkinson Hyperlegible', Arial, sans-serif";
            ctx.fillText(g.zoneAlarm ? ZONE_SAYS[g.zoneAlarm] : (g.resAlarm > 0 ? "Lane centring not available" : "Red light ahead: brake now"), barMid, 89, barRoom);
            if (g.zoneAlarm) {                                 // a cross to tap: "I have it"
              ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.strokeRect(DW - 36, 64, 22, 22);
              ctx.beginPath(); ctx.moveTo(DW - 30.5, 69.5); ctx.lineTo(DW - 19.5, 80.5); ctx.moveTo(DW - 19.5, 69.5); ctx.lineTo(DW - 30.5, 80.5); ctx.stroke();
            }
            ctx.textAlign = "left";
          } else
          if (g.done) {
            api.big(ctx, "You have arrived", DW / 2, 92);
            if (g.pay) api.plate(ctx, (g.pay.won >= 0 ? "+" : "\u2212") + Math.abs(g.pay.won) + " coins" + (g.pay.bonus ? " \u00b7 weather +" + g.pay.bonus : "") + (g.pay.aid ? " \u00b7 " + g.pay.aid + " \u2212" + Math.round(g.pay.cut * 100) + "%" : "") + (g.minors && MINOR_COST ? " \u00b7 minors \u2212" + g.minors * MINOR_COST : ""), DW / 2, 128, g.pay.won > 0 ? "go" : "signal");
            if (g.minors) minorsPlate(ctx, 229);
            endButtons(ctx);
          }
          else if (g.noteT > 0) notePlate(ctx, g.note, DW / 2, (g.waiting && !selfDriving() ? 104 : 74) + routeTall, /Bump|Brake!|blowout|Pothole|Off the road|red light|Zebra|give way|pedestrian|Lane departure|Emergency|Corrective steering|violation|Wrong way|Solid line|Head-on|Cannot proceed|is red|not available|Turn-only|now to take|Minor/.test(g.note) ? "signal" : "ink");
          else if (!g.started && g.screen === "drive") notePlate(ctx, selfDriving() ? "Tap Self-driving and let the car drive" : "Tap ACC and let the car drive", DW / 2, 74 + routeTall, "ink");

          // Traffic light control at work: a banner with a picture of the light, for as long as the
          // car is slowing for it or stopped at it. At a green light that needs your say-so it
          // turns green and asks for Go.
          ctx.restore(); ctx.save(); ctx.translate(TOP.x, TOP.y);
          if (g.waiting && !selfDriving() && !g.over && !g.done && !g.takeOver) {
            var lit = nextLight(g.s + 2.3, nearestLane()).show, askGo = lit === "green" && !selfDriving();
            var bx = 46, by = 55 + routeTall, bw = DW - 92, bh = 32;
            ctx.globalAlpha = 0.94; ctx.fillStyle = col.card; ctx.fillRect(bx, by, bw, bh); ctx.globalAlpha = 1;
            ctx.strokeStyle = askGo ? col.go : "#e2352b"; ctx.lineWidth = 2; ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
            // the picture: a small traffic light with the lit lamp showing
            ctx.fillStyle = "#1b1f26"; ctx.fillRect(bx + 9, by + 3, 13, 26);
            [["red", "#ff3b2f"], ["amber", "#ffb52e"], ["green", "#3ddc84"]].forEach(function (lampIs, n) {
              ctx.fillStyle = lampIs[0] === lit || (lit === "ready" && lampIs[0] !== "green") ? lampIs[1] : "#454b55";
              ctx.beginPath(); ctx.arc(bx + 15.5, by + 8 + n * 8, 3, 0, Math.PI * 2); ctx.fill();
            });
            ctx.fillStyle = askGo ? col.go : col.ink; ctx.textAlign = "center";
            ctx.font = "700 13px 'Atkinson Hyperlegible', Arial, sans-serif";
            ctx.fillText(askGo ? "Press Go to proceed" : "Stopping for traffic control", bx + 14 + (bw - 14) / 2, by + 20.5, bw - 40);
            ctx.textAlign = "left";
          }
          ctx.restore();
          BLOCKS.forEach(function (blk) {                      // the dashboard, one block at a time
            ctx.save(); ctx.translate(blk.x, blk.y); ctx.scale(blk.k, blk.k); ctx.translate(0, -blk.from);
            ctx.beginPath(); ctx.rect(0, blk.from, DW, blk.to - blk.from); ctx.clip();
            drawDash(ctx);
            var limitHere = limitAt(g.s), tooFast = g.v * KMH >= limitHere + 10, ev = isEV(), numX = ev ? 96 : 114;      // with no AVH button, an electric car's sign and speed sit further left
            signFace(ctx, ev ? 42 : 72, set.region === "na" && limitShown(g.s) > 0 ? 436 : 438, set.region === "na" && limitShown(g.s) > 0 ? 11.5 : 14, limitShown(g.s));              // this road's speed limit
            if (holdShown()) {
              // Held at a stop: in place of the 0, an H inside a grey brake sign (a ring with a bracket on each side).
              ctx.strokeStyle = "#8a9299"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
              ctx.beginPath(); ctx.arc(numX, 436, 13.5, 0, Math.PI * 2); ctx.stroke();
              ctx.beginPath(); ctx.arc(numX, 436, 18.5, -0.72, 0.72); ctx.stroke();
              ctx.beginPath(); ctx.arc(numX, 436, 18.5, Math.PI - 0.72, Math.PI + 0.72); ctx.stroke();
              ctx.lineCap = "butt";
              ctx.fillStyle = col.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
              ctx.font = "700 19px 'Bricolage Grotesque', 'Avenir Next', sans-serif";
              ctx.fillText("H", numX, 437.5); ctx.textBaseline = "alphabetic";
              ctx.font = "400 11px 'Atkinson Hyperlegible', Arial, sans-serif";
              ctx.fillStyle = col.muted; ctx.fillText("hold", numX, 463);
            } else if (ev && g.gear === "P") {
              // Parked: an electric car shows no speed at all, just a blank space.
            } else {
              ctx.fillStyle = tooFast ? col.signal : col.ink; ctx.textAlign = "center";
              ctx.font = "700 34px 'Bricolage Grotesque', 'Avenir Next', sans-serif";
              ctx.fillText(String(shown(g.v)), numX, 450);
              ctx.font = "400 11px 'Atkinson Hyperlegible', Arial, sans-serif";
              ctx.fillStyle = col.muted; ctx.fillText(unitName(), numX, 463);
            }
            ctx.restore();
          });
          ctx.save(); ctx.translate(MID.x, MID.y);
          if (g.over) {
            ctx.globalAlpha = 0.6; ctx.fillStyle = "#000000"; ctx.fillRect(-MID.x, 0, VW, VIEW_H); ctx.globalAlpha = 1;
            api.big(ctx, "Game over", DW / 2, 118, "signal");
            api.plate(ctx, g.over, DW / 2, 150, "ink");
            if (g.minors && !g.free) minorsPlate(ctx, 229);
            endButtons(ctx);
            if (g.noteT > 0 && /locked/.test(g.note)) api.plate(ctx, g.note, DW / 2, 244, "signal");
          }
          if (g.blown && g.blown.ask && !g.over && !g.pause && !g.menu) blowAsk(ctx);
          if (!g.over && !g.done && !g.menu && g.screen === "drive") backDraw(ctx);
          else if (g.screen !== "drive" && g.screen !== "cond") { var wasPaused = g.pause; g.pause = false; backDraw(ctx); g.pause = wasPaused; }      // before the start too: every control the car has is on show (dimmed, like the dashboard; not where you choose the conditions: the Drive button sits there)
          ctx.restore();
          if (g.menu) { var lay = layoutPanel(); ctx.save(); ctx.translate(PANEL_X, 0); ctx.scale(PANEL_K, PANEL_K); drawPanel(ctx, lay); ctx.restore(); }
          if (g.screen !== "drive") drawMenus(ctx);
        },

        down: function (pos, e) {
          startSound();                                      // the first tap is what lets the browser play sound
          var raw = pos;
          if (g.screen !== "drive") {
            // Choosing a car: a drag that starts on the picture of the car turns it round.
            if (g.screen === "car" && pos.y < MY + 134 && !mIn({ x: pos.x - MX, y: pos.y - MY }, M.back)) pointers[e && e.pointerId !== undefined ? e.pointerId : 0] = { name: "show", x: pos.x, turn: g.showTurn };
            menuTap({ x: pos.x - MX, y: pos.y - MY }); return;
          }
          if (g.menu) { layoutPanel(); tapPanel({ x: (pos.x - PANEL_X) / PANEL_K, y: pos.y / PANEL_K }); return; }
          pos = onDash(raw);                                 // measured as on the phone layout of the dashboard
          if (g.over || g.done) { endTap({ x: raw.x - MID.x, y: raw.y - MID.y }); return; }
          if (backTap({ x: raw.x - MID.x, y: raw.y - MID.y })) return;
          if (lightsTap({ x: raw.x - MID.x, y: raw.y - MID.y })) return;   // the drive is over: only the round buttons do anything
          if (g.blown && g.blown.ask) { blowTap({ x: raw.x - MID.x, y: raw.y - MID.y }); return; }      // after a blowout: fix it or end the drive
          var id = e && e.pointerId !== undefined ? e.pointerId : 0, name = hit(pos);
          if (g.zoneAlarm && !name && raw.x - MID.x > 0 && raw.x - MID.x < DW && raw.y - MID.y > 52 && raw.y - MID.y < 100) { g.alarmTap = true; return; }   // tapping the red bar answers the take-over alarm
          if (name === "acc") toggleAcc();
          else if (name === "centring") { if (selfDriving()) selfButton(); else toggleCentring(); }
          else if (name === "minus") setSpeed(-1);
          else if (name === "plus") setSpeed(1);
          else if (name === "set") { if (selfDriving()) setProfile(pos.x < B.set.x + B.set.w / 2 ? -1 : 1); else setSpeed(0); }
          else if (name === "gap") setFollow(set.follow + (pos.x < B.gap.x + B.gap.w / 2 ? -1 : 1));     // left half is minus, right half is plus
          else if (name === "sigL") signal(-1);
          else if (name === "sigR") signal(1);
          else if (name === "hazard") { g.hazard = !g.hazard; g.hazardT = 0; say(g.hazard ? "Hazard lights on" : "Hazard lights off", 1.5); }
          else if (name === "horn") { horn(true); pointers[id] = { name: "horn" }; }
          else if (name === "avh") toggleHold();
          else if (name === "settings") { release(); g.menu = true; g.page = "settings"; return; }
          else if (name && name.indexOf("gear") === 0) shift(name.charAt(4));
          else if (name === "laneL" || name === "laneR") {
            pointers[id] = { name: name };                 // holding the button steers, and takes over from lane centring
            begin();
          } else if (name === "go" || name === "brake") { pointers[id] = { name: name }; if (name === "brake") g.brakeTap = true; begin(); }
          else if (raw.y < VIEW_H && raw.x < VW) pointers[id] = { name: "wheel", x: raw.x };   // drag on the road to steer by hand
          pedals();
        },
        move: function (pos, e) {
          var p = pointers[e && e.pointerId !== undefined ? e.pointerId : 0];
          if (p && p.name === "wheel") g.steer = clamp((pos.x - p.x) / 55, -1, 1);
          if (p && p.name === "show" && g.screen === "car") {   // the side of the car under your finger goes where the finger goes
            g.showTurn = p.turn - (pos.x - p.x) * SHOW_TURN;
            if (Math.abs(pos.x - p.x) > 6) g.showDragged = true;
          }
        },
        up: function (pos, e) {
          var id = e && e.pointerId !== undefined ? e.pointerId : 0;
          if (pointers[id] && pointers[id].name === "wheel") g.steer = 0;
          if (pointers[id] && pointers[id].name === "horn") hornUp();
          if (g.ahbHold && !g.ahbHold.key) ahbRelease();
          if (g.flashTouch) { g.flashTouch = false; g.flashHeld = false; }
          delete pointers[id];
          pedals();
        },
        cancel: release,
        // Called by the app when you leave the game or the level starts again: stop the sound for good.
        destroy: function () {
          document.removeEventListener("visibilitychange", quietWhenHidden);
          if (sound) { try { sound.ac.close(); } catch (e) {} sound = null; }
          if (three.view) { three.view.dispose(); three.view = null; }
        },
        key: function (key, isDown, e) {
          var first = isDown && !(e && e.repeat);
          // Letting go of an arrow key always counts, even while Settings is open or the drive is
          // over. Otherwise the car would carry on steering or braking after you had let go.
          if (!isDown) { if (key === "h" || key === "H") hornUp(); if (key === "b" || key === "B") { g.flashHeld = false; if (g.ahbHold && g.ahbHold.key) ahbRelease(); } if (key === "ArrowLeft") keys.left = false; if (key === "ArrowRight") keys.right = false; if (key === "ArrowUp") keys.up = false; if (key === "ArrowDown") keys.down = false; }
          if (first) startSound();
          if (g.screen !== "drive") {
            if (first && (key === "Enter" || key === " ")) { if (g.screen === "home") toCars(); else if (g.screen === "car") carGo(); else if (g.screen === "cond") startDrive(); }
            if (first && key === "Escape") menuBack();
            // Choosing a car: left and right step through the models, up and down through the versions, and C through the colours.
            if (g.screen === "car" && first) { if (key === "ArrowLeft") carStep(-1); else if (key === "ArrowRight") carStep(1); else if (key === "ArrowUp") carStep(0, -1); else if (key === "ArrowDown") carStep(0, 1); else if (key === "c" || key === "C") carStep(0, 0, 1); }
            if (g.screen === "car" && isDown && (key === "a" || key === "A" || key === "d" || key === "D")) { g.showTurn += (key === "a" || key === "A" ? 1 : -1) * Math.PI / 12; g.showDragged = true; return true; }      // A and D turn the car, a little each press (hold to keep turning)
            if (g.screen === "car" && (key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown" || key === "c" || key === "C")) return true;
            return key === "Enter" || key === " " || key === "Escape";
          }
          if (g.over) { if (first && (key === "Enter" || key === " ") && Date.now() - g.overAt > 700) again(); return key === "Enter" || key === " "; }
          if (g.menu) { if (first && (key === "Escape" || key === "Enter")) g.menu = false; return key === "Escape" || key === "Enter"; }
          if (key === "Escape" && g.screen === "drive" && !g.over && !g.done) { if (first) { release(); g.pause = !g.pause; } return true; }
          if (key === "ArrowLeft" || key === "ArrowRight") {
            var side = key === "ArrowLeft" ? "left" : "right";
            keys[side] = isDown;
            if (first) begin();
            return true;
          }
          if (key === "ArrowUp") { keys.up = isDown; if (first) begin(); return true; }
          if (key === "ArrowDown") { keys.down = isDown; return true; }
          if (key.length !== 1 || "cClLgG+-=pPrRnNdDqQeEhHaAzZfFbB".indexOf(key) < 0) return false;
          if (!first) return true;
          var low = key.toLowerCase();
          if (low === "c" || low === "l") { if (selfDriving()) selfButton(); else if (low === "c") toggleAcc(); else toggleCentring(); }
          else if (low === "a") toggleHold();
          else if (low === "q") signal(-1);
          else if (low === "e") signal(1);
          else if (low === "h") horn(true);
          else if (low === "f") { var nextAt = LIGHT_AT[(LIGHT_AT.indexOf(set.lights) + 1) % 3]; setLights(nextAt === "off" && ahbLocked() ? "auto" : nextAt); }      // F: the headlight switch, one step on (off is skipped while the car is steering itself)
          else if (low === "b" && e && e.shiftKey) { g.flashHeld = true; g.flashT = 0.45; }      // Shift+B: flash the high beams, for as long as it is held
          else if (low === "b") { ahbPress(); if (g.ahbHold) g.ahbHold.key = true; }      // B: a tap when you let go, or held for manual high beam
          else if (low === "z") { g.hazard = !g.hazard; g.hazardT = 0; say(g.hazard ? "Hazard lights on" : "Hazard lights off", 1.5); }
          else if (low === "g") setFollow(set.follow >= 4 ? 2 : set.follow + 1);
          else if (key === "+" || key === "=") setSpeed(1);
          else if (key === "-") setSpeed(-1);
          else shift(key.toUpperCase());
          return true;
        },
        // Nothing is written under the game: the minors are in the top right corner of the road
        // picture and the gear and the driving mode are on the dashboard. Only the time is left there.
        // The page's "Sound" button beside the game's name is the switch for this: Settings has no row of its own for it.
        sound: function (v) {
          if (v === undefined) return !!set.sound;
          set.sound = !!v; saveSettings();
          if (v) { startSound(); chime("on"); } else { g.hornHeld = false; hornOff(true); if (sound) sound.master.gain.value = 0; }
        },
        status: function () { return ["", ""]; }
      };
    }
  });
})();
