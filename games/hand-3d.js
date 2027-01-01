// One human hand with fingers that bend, shared by the games that show your hands
// (Pressure wall, Marble pipes and Slime lab), so that a hand shows what it is doing:
// flat when it rests or lets go, one finger out when it presses, open as it reaches for
// something and curled round the thing while it holds it.
//
// Hand3D.build(THREE, side, materials) makes a hand. Its wrist is at the middle, the fingers
// point up (+y) and the back of the hand faces you (+z); the palm is on the far side. side is
// 1 for a right hand and -1 for a left hand. hand.pose(name, k) moves the fingers a part k
// (0 to 1) of the way to a named shape, so calling it every frame bends them smoothly.
//
// Hand3D.arm(THREE, options) makes a hand on a forearm for a table seen from above or from
// your seat (x to the right, y away from you, z up): arm.update(dt, what) reaches the hand to
// a spot on the table and back.
(function () {
  // Each shape: how far the four fingers bend at the knuckle and at the middle joint (index
  // finger first), how far they spread, and the thumb's bend, spread and middle joint.
  var POSES = {
    flat:  { f: [[0.08, 0.05], [0.08, 0.05], [0.08, 0.05], [0.08, 0.05]], spread: 1, thumb: [0.15, 0.85, 0.05] },
    open:  { f: [[0.1, 0.06], [0.06, 0.05], [0.1, 0.06], [0.14, 0.08]], spread: 2.6, thumb: [0.1, 1.15, 0.05] },      // every finger out and apart: pressing with the whole hand
    point: { f: [[0.04, 0.03], [1.45, 1.6], [1.5, 1.6], [1.5, 1.55]], spread: 0.3, thumb: [0.95, 0.2, 0.9] },
    reach: { f: [[0.36, 0.3], [0.32, 0.3], [0.36, 0.3], [0.42, 0.34]], spread: 2.2, thumb: [0.35, 1.1, 0.2] },
    grab:  { f: [[0.8, 0.95], [0.86, 1.0], [0.9, 1.0], [0.95, 1.0]], spread: 0.6, thumb: [0.78, 0.5, 0.6] },
    claw:  { f: [[0.5, 0.55], [0.46, 0.55], [0.5, 0.55], [0.58, 0.6]], spread: 1.9, thumb: [0.5, 1.0, 0.35] },      // palm down, fingers hanging open: about to take something from above
    hold:  { f: [[0.5, 0.9], [0.55, 0.95], [0.6, 0.95], [0.68, 0.95]], spread: 0.9, thumb: [0.62, 0.72, 0.45] },
    pinch: { f: [[0.72, 0.8], [1.2, 1.4], [1.3, 1.45], [1.35, 1.45]], spread: 0.4, thumb: [0.7, 0.4, 0.55] }
  };
  var FANS = [0.07, 0.02, -0.03, -0.1];
  // Where on the hand a thing is touched or held, measured from the wrist of a right hand:
  // the tip of the index finger, the hollow of the curled fingers, and the middle of the palm.
  var SPOTS = { tip: [-3.25, 15.6, 0.15], grip: [-0.5, 12.5, -4], palm: [0, 6, -1], tips: [-0.6, 15.8, 0.1], cup: [0, 8.8, -3.8] };      // cup: just off the palm, where a small thing rests in the hand      // tips: the ends of the fingers of an open hand

  function build(THREE, s, mats) {
    var h = new THREE.Group(), ball1 = new THREE.SphereGeometry(1, 20, 14);
    function mesh(geo, mat, parent, shadow) { var m = new THREE.Mesh(geo, mat); m.castShadow = shadow !== false; m.receiveShadow = true; parent.add(m); return m; }
    // The back of the hand: narrow at the wrist, wide at the knuckles, with rounded edges.
    var o = new THREE.Shape();
    o.moveTo(-2.7 * s, -0.6); o.lineTo(2.7 * s, -0.6); o.quadraticCurveTo(4.3 * s, 0.6, 4.3 * s, 3.4); o.lineTo(4.2 * s, 7.6); o.quadraticCurveTo(4.1 * s, 8.7, 3.1 * s, 8.7);
    o.lineTo(-3.3 * s, 9.0); o.quadraticCurveTo(-4.4 * s, 9.0, -4.4 * s, 7.9); o.lineTo(-4.5 * s, 3.6); o.quadraticCurveTo(-4.4 * s, 0.5, -2.7 * s, -0.6);
    var slab = new THREE.ExtrudeGeometry(o, { depth: 1.3, bevelEnabled: true, bevelThickness: 0.75, bevelSize: 0.75, bevelSegments: 4, curveSegments: 10 }); slab.translate(0, 0, -0.65);
    mesh(slab, mats.back, h);
    var ball = mesh(ball1, mats.palm, h); ball.scale.set(2.3, 3.2, 1.7); ball.position.set(-3.3 * s, 2.7, -0.5);      // the base of the thumb
    var heel = mesh(ball1, mats.palm, h); heel.scale.set(3.0, 2.2, 1.75); heel.position.set(0, -0.2, 0);
    // A finger: two parts with a joint between them. It bends at the knuckle and at the joint.
    function finger(x, y, z, len, rad) {
      var f = new THREE.Group(); f.position.set(x, y, z); h.add(f);
      var k = mesh(ball1, mats.fine, f); k.scale.set(rad * 1.14, rad * 1.14, rad * 1.14);
      var a = mesh(new THREE.CylinderGeometry(rad * 0.92, rad, len * 0.52, 12), mats.fine, f); a.position.y = len * 0.26;
      var mid = new THREE.Group(); mid.position.y = len * 0.52; f.add(mid);
      var j = mesh(ball1, mats.fine, mid); j.scale.set(rad * 0.95, rad * 0.95, rad * 0.95);
      var b = mesh(new THREE.CylinderGeometry(rad * 0.8, rad * 0.9, len * 0.48, 12), mats.fine, mid); b.position.y = len * 0.24;
      var tip = mesh(ball1, mats.fine, mid); tip.scale.set(rad * 0.8, rad * 0.8, rad * 0.8); tip.position.y = len * 0.48;
      var n = mesh(ball1, mats.nail, mid, false); n.scale.set(rad * 0.62, rad * 0.8, rad * 0.24); n.position.set(0, len * 0.48 - rad * 0.5, rad * 0.62);
      return { base: f, mid: mid };
    }
    var fingers = [[-3.25, 7.0], [-1.1, 7.9], [1.05, 7.3], [3.05, 5.7]].map(function (q) { return finger(q[0] * s, 8.6, 0.15, q[1], 0.98); });
    var thumb = finger(-3.9 * s, 2.4, -0.2, 6.2, 1.14);      // on the inside
    var now = JSON.parse(JSON.stringify(POSES.flat));
    function show() {
      fingers.forEach(function (f, i) { f.base.rotation.set(-now.f[i][0], 0, FANS[i] * s * now.spread); f.mid.rotation.x = -now.f[i][1]; });
      thumb.base.rotation.set(-now.thumb[0], 0, now.thumb[1] * s); thumb.mid.rotation.x = -now.thumb[2];
    }
    show();
    return {
      group: h, side: s,
      // Bend the fingers a part k (0 to 1) of the way to a named shape.
      pose: function (name, k) {
        var to = POSES[name] || POSES.flat, i;
        k = k === undefined ? 1 : Math.max(0, Math.min(1, k));
        for (i = 0; i < 4; i++) { now.f[i][0] += (to.f[i][0] - now.f[i][0]) * k; now.f[i][1] += (to.f[i][1] - now.f[i][1]) * k; }
        for (i = 0; i < 3; i++) now.thumb[i] += (to.thumb[i] - now.thumb[i]) * k;
        now.spread += (to.spread - now.spread) * k;
        show();
      },
      // A named spot on this hand, measured from its wrist: "tip", "grip" or "palm".
      spot: function (name, out) { var q = SPOTS[name] || SPOTS.palm; return out.set(q[0] * s, q[1], q[2]); },
      bend: function () { return now; }
    };
  }

  // Plain skin, for a scene that has no skin of its own.
  function skin(THREE) {
    var tone = new THREE.MeshStandardMaterial({ color: new THREE.Color("#c48b62"), roughness: 0.7, metalness: 0 });
    return { back: tone, palm: tone, fine: tone, nail: new THREE.MeshStandardMaterial({ color: new THREE.Color("#ecc9af"), roughness: 0.35 }) };
  }

  // A hand on a forearm, over a table. o: side (1 right, -1 left), scale, shoulder [x, y, z]
  // (where the arm comes from, off the picture), rest [x, y, z] (where the hand waits).
  function arm(THREE, o) {
    var mats = o.mats || skin(THREE), s = o.side < 0 ? -1 : 1, k = o.scale || 1;
    var root = new THREE.Group(), hand = build(THREE, s, mats); root.add(hand.group); hand.group.scale.set(k, k, k);
    var fore = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 3.95, 1, 18), mats.fine); fore.castShadow = true; fore.receiveShadow = true; root.add(fore);
    var knob = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mats.fine); knob.castShadow = true; root.add(knob);
    var V = THREE.Vector3, Q = THREE.Quaternion;
    var shoulder = new V(o.shoulder[0], o.shoulder[1], o.shoulder[2]), rest = new V(o.rest[0], o.rest[1], o.rest[2]);
    var wrist = rest.clone(), q = new Q(), goal = new V(), qGoal = new Q(), qz = new Q(), qx = new Q(), v = new V(), elbow = new V(), UP = new V(0, 1, 0), X = new V(1, 0, 0), Z = new V(0, 0, 1), first = true;
    function aim(to, tilt, spot, twist, turn) {                   // the wrist that puts a spot of the hand at "to", with the fingers dipped by "tilt" and the wrist turned by "twist"
      var yaw = turn !== undefined ? turn : Math.atan2(-(to.x - shoulder.x), Math.max(1, to.y - shoulder.y)) * 0.75 + (twist || 0);
      qz.setFromAxisAngle(Z, yaw); qx.setFromAxisAngle(X, tilt); qGoal.copy(qz).multiply(qx);
      hand.spot(spot, v).multiplyScalar(k).applyQuaternion(qGoal);
      goal.copy(to).sub(v);
    }
    return {
      group: root, hand: hand,
      // what: null (the hand waits at its resting place, flat), or { x, y, z, pose, spot, tilt, twist }:
      // the spot of the hand ("tip", "tips", "grip", "cup" or "palm") goes to x, y, z with the fingers in that pose.
      // twist turns the hand at the wrist, to the left or right; turn says outright which way the fingers point (0 is straight away from you).
      // tilt above 0 bends the wrist back, so that past a quarter turn the palm faces up and away. { rest: true, pose } waits at the resting place with the fingers in that pose.
      update: function (dt, what, reduce) {
        var e = reduce || first ? 1 : 1 - Math.exp(-dt * 13);
        if (what && !what.rest) { v.set(what.x, what.y, what.z); var to = v.clone(); aim(to, what.tilt === undefined ? -0.55 : what.tilt, what.spot || "tip", what.twist, what.turn); }
        else { aim(rest.clone(), -0.3, "palm"); }
        wrist.lerp(goal, e); q.slerp(qGoal, e); first = false;
        hand.pose(what ? what.pose || "flat" : "flat", reduce ? 1 : 1 - Math.exp(-dt * 16));
        hand.group.position.copy(wrist); hand.group.quaternion.copy(q);
        // The forearm: from the wrist back towards where the arm comes from.
        v.subVectors(shoulder, wrist); var len = v.length() || 1; v.multiplyScalar(1 / len);
        elbow.copy(wrist).addScaledVector(v, Math.min(len, 60 * k));
        fore.position.copy(elbow).add(wrist).multiplyScalar(0.5); fore.quaternion.setFromUnitVectors(UP, v.negate()); fore.scale.set(k, elbow.distanceTo(wrist), k * 0.86);
        knob.position.copy(wrist); knob.scale.set(2.9 * k, 2.4 * k, 2.3 * k); knob.quaternion.copy(q);
      },
      wrist: wrist,
      // Where a spot of the hand is at this moment.
      at: function (name, out) { return hand.spot(name, out).multiplyScalar(k).applyQuaternion(q).add(wrist); }
    };
  }

  window.Hand3D = { build: build, arm: arm, skin: skin, POSES: POSES };
})();
