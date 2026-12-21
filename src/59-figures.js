/* ---------- 59-figures.js: one animation for every exercise, station and stretch ---------- */
// Each entry is the poses of one rep (see 58-figure.js for what the numbers mean), the equipment drawn around the
// figure, the tempo, and one or two markers for the position that matters most. `keys` is the side view; `front`
// is a front view, used alone where the move is judged from the front, or as a second view for knee tracking.
const fqF = FG.FLOOR;
const fqT = lean => fgU(180 - lean);                                                    // along the torso, hip to shoulder
const fqB = lean => { const r = lean * Math.PI / 180; return [-Math.cos(r), -Math.sin(r)]; }; // straight out of the back
const fqOff = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
const fqUp = (p, dx, dy) => [p[0] + dx, p[1] + dy];
// the pad a back rests on: a line just behind the torso, from below the hips to the shoulders
const fqBackPad = (J, lean, len, drop) => EQ.pad(fqOff(fqOff(J.H, fqB(lean), 8.8), fqT(lean), -(drop == null ? 3 : drop)), len || 36, 180 - lean, 4.6);
const fqBarOnBack = (J, lean) => fqOff(J.S, fqB(lean), 4.2);
const fqRack = () => EQ.post(70, 18) + EQ.post(140, 18) + EQ.bar([70, 18], [140, 18], 3) + EQ.bar([70, 95], [140, 95], 2.6) + EQ.bar([136, 57], [144, 57], 3);
// the barbell seen from the front: the bar across the shoulders and a plate on each sleeve
const fqBarFront = (J, y) => EQ.bar([J.cx - 62, y], [J.cx + 62, y], 2) + fgBox(J.cx - 52, y - 12.4, 3, 24.8, 1.2, 'fgw fgfill') + fgBox(J.cx + 49, y - 12.4, 3, 24.8, 1.2, 'fgw fgfill');
const fqStand = { at: [100, fqF - 4], lean: 0, thigh: 2, shin: -2 };
const fqSquatFront = { view: 'front', tempo: 'down', labels: ['Lower', 'Drive up'],
  keys: [{ hip: 53, torso: 28, kneeY: 28, kneeX: 9, stance: 10.5, e: [5, 13], w: [9, -1] }, { hip: 23.5, torso: 24, kneeY: 26.5, kneeX: 14, stance: 10.5, e: [5, 13], w: [9, -1] }],
  eq: J => ({ back: fqBarFront(J, J.S[1] - 1) }),
  marks: [{ j: 'K', t: 'knees track out over your toes' }, { j: 'A', t: 'feet about shoulder width, toes slightly out', dy: 6 }] };
const fqLungeFront = { view: 'front', tempo: 'down', labels: ['Lower', 'Push back up'],
  keys: [{ hip: 50, kneeY: 27, kneeX: 7.5, stance: 7.5, kneeX2: 7.5, kneeY2: 27, stance2: 7.5, ankleY2: 4, e: [3, 16], w: [4, 31] }, { hip: 31, kneeY: 27.5, kneeX: 8, stance: 7.5, kneeX2: 7.5, kneeY2: 7, stance2: 8, ankleY2: 5, e: [3, 16], w: [4, 31] }],
  eq: J => ({ front: EQ.db(fqUp(J.W, 0, 3.5)) + EQ.db(fqUp(J.W2, 0, 3.5)) }),
  marks: [{ j: 'K', t: 'front knee stays over the middle of the foot' }, { j: J => [J.cx, J.A[1] + 1.5], t: 'feet on two tracks, hip width apart' }] };
// a seated person from the front: thighs come toward the viewer, so the knees sit just under the hips
const fqSeatFront = { hip: 27, kneeY: 25, kneeX: 9.5, stance: 9.5 };
const fqSeatFrontEq = J => fgBox(J.cx - 14, J.S[1] - 7, 28, 38, 3, 'fge fgpad fgfill') + fgBox(J.cx - 14, J.H[1] + 2, 28, 4, 2, 'fge fgfill') + EQ.post(J.cx, J.H[1] + 6);

const FIG = {
  /* --- legs --- */
  squat: { tempo: 'down', labels: ['Lower', 'Drive up'],
    keys: [{ at: [104, 132], lean: 6, thigh: 2, shin: -1, ua: -28, fa: 163 }, { at: [104, 132], lean: 34, thigh: 96, shin: -27, ua: -30, fa: 158 }],
    eq: (J, p) => ({ back: fqRack(), front: EQ.plate(fqBarOnBack(J, p.lean)) }),
    marks: [{ j: 'H', t: 'hips at or below knee height' }, { j: J => J.F.heel, t: 'heels stay down, knees over toes', dx: 2 }],
    front: fqSquatFront },
  goblet: { tempo: 'down', labels: ['Lower', 'Drive up'],
    keys: [{ at: [104, 132], lean: 4, thigh: 2, shin: -1, ua: 24, fa: 152 }, { at: [104, 132], lean: 24, thigh: 97, shin: -27, ua: 32, fa: 150 }],
    eq: J => ({ front: EQ.kb(fqUp(J.W, 1, -5)) }),
    marks: [{ j: 'H', t: 'hips at or below knee height' }, { j: 'E', t: 'elbows drop inside your knees' }],
    front: Object.assign({}, fqSquatFront, { keys: [{ hip: 53, torso: 28, kneeY: 28, kneeX: 9, stance: 10.5, e: [2, 14], w: [-6, 5] }, { hip: 23.5, torso: 26, kneeY: 26.5, kneeX: 14, stance: 10.5, e: [2, 14], w: [-6, 5] }], eq: J => ({ front: EQ.kb([J.cx, J.W[1] - 5]) }) }) },
  legpress: { tempo: 'down', labels: ['Lower', 'Press'],
    keys: [{ anchor: 'hip', at: [70, 112], lean: -28, footAt: [115.3, 104], ft: 190, hand: [76, 117] }, { anchor: 'hip', at: [70, 112], lean: -28, footAt: [102.5, 106.3], ft: 190, hand: [76, 117] }],
    eq: (J, p) => ({ back: fqBackPad(J, p.lean, 40, 5) + EQ.pad([64, 118.5], 22, 90, 4.4) + EQ.bar([84, fqF], [150, fqF - 12], 2.6) + EQ.post(150, fqF - 60) + EQ.stack(162, 60),
      front: EQ.pad(fqOff(J.F.heel, fgU(190), -5), 24, 190, 3.4) + EQ.bar(fqUp(J.A, 6, 3), [150, fqF - 12 + (J.A[0] - 115.3) * 0], 2) }),
    marks: [{ j: 'K', t: 'knees bend to about 90 degrees, in line with your toes' }, { j: 'H', t: 'hips and lower back stay on the pad' }] },
  legext: { tempo: 'up', labels: ['Lift', 'Lower slowly'],
    keys: [{ anchor: 'hip', at: [88, 100], lean: -10, thigh: 88, shin: 2, hand: [93, 105] }, { anchor: 'hip', at: [88, 100], lean: -10, thigh: 88, shin: 80, hand: [93, 105] }],
    eq: (J, p) => { const s = [(J.A[0] - J.K[0]) / 24, (J.A[1] - J.K[1]) / 24], n = [s[1], -s[0]], roll = [J.A[0] - 4 * s[0] + 6 * n[0], J.A[1] - 4 * s[1] + 6 * n[1]];
      return { back: fqBackPad(J, p.lean, 34, 4) + EQ.pad([80, 106.6], 30, 90, 4.4) + EQ.post(95, 108.8) + EQ.stack(56, 64), front: EQ.bar(fqUp(J.K, 0, 2), roll, 2) + EQ.roll(roll) + fgDot(fqUp(J.K, 0, 2), 1.8, 'fge fgfill') }; },
    marks: [{ j: 'K', t: 'knees line up with the machine\'s pivot' }, { j: 'A', t: 'straighten without snapping your knees', dy: -6 }] },
  legcurl: { tempo: 'up', labels: ['Curl', 'Return slowly'],
    keys: [{ anchor: 'hip', at: [84, 100], lean: -12, thigh: 88, shin: 84, hand: [92, 94] }, { anchor: 'hip', at: [84, 100], lean: -12, thigh: 88, shin: -22, hand: [92, 94] }],
    eq: (J, p) => { const s = [(J.A[0] - J.K[0]) / 24, (J.A[1] - J.K[1]) / 24], n = [s[1], -s[0]], roll = [J.A[0] - 4 * s[0] - 6 * n[0], J.A[1] - 4 * s[1] - 6 * n[1]];
      return { back: fqBackPad(J, p.lean, 34, 4) + EQ.pad([76, 106.6], 24, 90, 4.4) + EQ.post(84, 108.8) + EQ.stack(52, 64), front: EQ.bar(fqUp(J.K, 0, 3), roll, 2) + EQ.roll(roll) + EQ.roll(fqUp(J.K, -7, -7.5)) + fgDot(fqUp(J.K, 0, 3), 1.8, 'fge fgfill') }; },
    marks: [{ j: 'A', t: 'heels pull under the seat' }, { j: 'H', t: 'hips stay down on the seat' }] },
  splitsquat: { tempo: 'down', labels: ['Lower', 'Drive up'],
    keys: [{ anchor: 'hip', at: [95, 87], lean: 6, footAt: [114, 132], foot2At: [66, 124.4], ft2: 45, ua: 0, fa: 0 }, { anchor: 'hip', at: [94, 104], lean: 10, footAt: [114, 132], foot2At: [66, 124.4], ft2: 45, ua: 0, fa: 0 }],
    eq: J => ({ front: EQ.dbSide(fqUp(J.W, 0, 3.5), 90) }),
    marks: [{ j: 'K', t: 'front knee over the ankle' }, { j: 'K2', t: 'back knee just above the floor' }],
    front: fqLungeFront },
  lunge: { tempo: 'down', labels: ['Step and lower', 'Push back up'],
    keys: [{ anchor: 'hip', at: [94, 83.4], lean: 3, footAt: [98, 132], foot2At: [90, 132], ft2: 90, ua: 0, fa: 0 }, { anchor: 'hip', at: [95, 104], lean: 8, footAt: [117, 132], foot2At: [67, 124.4], ft2: 45, ua: 0, fa: 0 }],
    eq: J => ({ front: EQ.dbSide(fqUp(J.W, 0, 3.5), 90) }),
    marks: [{ j: 'K', t: 'front knee over the ankle' }, { j: 'K2', t: 'back knee just above the floor' }],
    front: fqLungeFront },
  calf: { tempo: 'up', labels: ['Rise', 'Lower slowly'],
    keys: [{ anchor: 'toe', at: [112, 124], thigh: 0, shin: 0, lean: 1, ft: 104, hand: [121, 82], ua2: 0, fa2: 0 }, { anchor: 'toe', at: [112, 124], thigh: 0, shin: 0, lean: 1, ft: 62, hand: [121, 76], ua2: 0, fa2: 0 }],
    eq: J => ({ back: fgBox(103, 124, 22, fqF - 124, 1.5, 'fge fgfill') + EQ.post(124, 30), front: EQ.dbSide(fqUp(J.W2, 0, 3.5), 90) }),
    marks: [{ j: J => J.F.heel, t: 'heels as high as they go' }, { j: 'K', t: 'knees straight, not locked' }] },
  // three poses, so the arms can angle back in the middle of the hinge and the weight stays on the legs all the way
  dbrdl: { tempo: 'down3', still: 2, labels: ['Hinge and lower', 'Stand tall'],
    keys: [{ at: [104, 132], lean: 4, thigh: 3, shin: -3, ua: 0, fa: 0 }, { at: [104, 132], lean: 45, thigh: 17, shin: -5, ua: -22, fa: -22 }, { at: [104, 132], lean: 84, thigh: 30, shin: -6, ua: -20, fa: -20 }],
    eq: J => ({ front: EQ.db(fqUp(J.W, 0, 3)) }),
    marks: [{ j: 'M', t: 'back flat from hips to head' }, { j: 'K', t: 'knees soft, hips pushed back' }] },
  bbrdl: { tempo: 'down3', still: 2, labels: ['Hinge and lower', 'Stand tall'],
    keys: [{ at: [104, 132], lean: 4, thigh: 3, shin: -3, ua: 0, fa: 0 }, { at: [104, 132], lean: 45, thigh: 17, shin: -5, ua: -22, fa: -22 }, { at: [104, 132], lean: 84, thigh: 30, shin: -6, ua: -20, fa: -20 }],
    eq: J => ({ front: EQ.plate(fqUp(J.W, 0, 3)) }),
    marks: [{ j: 'W', t: 'bar slides close along your legs, past your knees' }, { j: 'M', t: 'back flat, hips pushed back' }] },
  hipthrust: { tempo: 'up', labels: ['Drive up', 'Lower'],
    keys: [{ anchor: 'shoulder', at: [66, 109], lean: -52, neck: -6, footAt: [118, 132], handH: [3, -8] }, { anchor: 'shoulder', at: [66, 109], lean: -90, neck: -24, footAt: [118, 132], handH: [3, -8] }],
    eq: J => ({ back: EQ.bench(46, 70), front: EQ.db(fqUp(J.H, 3, -9)) }),
    marks: [{ j: 'H', t: 'hips level with knees and shoulders' }, { j: 'K', t: 'shins vertical, feet flat' }] },
  /* --- push --- */
  dbbench: { tempo: 'down', labels: ['Lower', 'Press'],
    keys: [{ anchor: 'hip', at: [112, 107], lean: -90, footAt: [136, 132], handS: [1, -31.5], uaF: 1 }, { anchor: 'hip', at: [112, 107], lean: -90, footAt: [136, 132], handS: [7, -8], uaF: 0.55 }],
    eq: J => ({ back: EQ.bench(62, 124), front: EQ.db(fqUp(J.W, 0, -2)) }),
    marks: [{ j: 'E', t: 'elbows about 45 degrees from your sides' }, { j: 'W', t: 'wrists stacked over elbows' }] },
  inclinedb: { tempo: 'down', labels: ['Lower', 'Press'],
    keys: [{ anchor: 'hip', at: [104, 110], lean: -52, footAt: [128, 132], handS: [2, -31], uaF: 1 }, { anchor: 'hip', at: [104, 110], lean: -52, footAt: [128, 132], handS: [8, -7], uaF: 0.6 }],
    eq: (J, p) => ({ back: fqBackPad(J, p.lean, 40, 2) + EQ.pad([99, 117], 20, 90, 4.4) + EQ.post(88, 119) + EQ.post(112, 119) + EQ.bar([84, fqF], [116, fqF], 2.4), front: EQ.db(fqUp(J.W, 0, -2)) }),
    marks: [{ j: 'E', t: 'elbows under the wrists' }, { j: J => fqOff(fqOff(J.H, fqB(-52), 14), fqT(-52), 12), t: 'bench back set at 30 to 45 degrees' }] },
  chestpress: { tempo: 'up', labels: ['Press', 'Return slowly', 'Pause'], still: 0,
    keys: [{ anchor: 'hip', at: [78, 108], lean: -8, footAt: [100, 132], handS: [6, 9], uaF: 0.6 }, { anchor: 'hip', at: [78, 108], lean: -8, footAt: [100, 132], handS: [29, 8], uaF: 1 }],
    eq: (J, p) => ({ back: fqBackPad(J, p.lean, 36, 3) + EQ.seat(72, 94, 114.6) + EQ.stack(52, 40) + EQ.bar([52, 44], [J.S[0] + 8, 44], 2.6), front: EQ.bar([J.S[0] + 8, 44], fqUp(J.W, 0, -3), 2) + EQ.cable(fqUp(J.W, 0, 0), J.W, 'handle') }),
    marks: [{ j: 'W', k: 0, t: 'handles level with the middle of your chest' }, { j: 'E', k: 1, t: 'elbows soft at full reach, not locked' }] },
  shoulderpress: { tempo: 'up', labels: ['Press', 'Lower slowly', 'Pause'], still: 0,
    keys: [{ anchor: 'hip', at: [84, 108], lean: -6, footAt: [106, 132], handS: [5, -9], uaF: 0.65 }, { anchor: 'hip', at: [84, 108], lean: -6, footAt: [106, 132], handS: [3, -31], uaF: 1 }],
    eq: (J, p) => ({ back: fqBackPad(J, p.lean, 38, 3) + EQ.seat(78, 100, 114.6) + EQ.stack(56, 30) + fgDot([62, 62], 2, 'fge fgfill'), front: EQ.bar([62, 62], fqUp(J.W, 0, 0), 2) + EQ.cable(J.W, J.W, 'handle') }),
    marks: [{ j: 'W', k: 0, t: 'hands start between your shoulders and ears' }, { j: 'M', k: 1, t: 'back stays on the pad' }] },
  dbshoulder: { tempo: 'up', labels: ['Press', 'Lower slowly', 'Pause'], still: 0,
    keys: [{ anchor: 'hip', at: [92, 108], lean: -8, footAt: [114, 132], handS: [5, -6], uaF: 0.65 }, { anchor: 'hip', at: [92, 108], lean: -8, footAt: [114, 132], handS: [2, -31.5], uaF: 1 }],
    eq: (J, p) => ({ back: fqBackPad(J, p.lean, 38, 3) + EQ.pad([86, 114.8], 20, 90, 4.4) + EQ.post(96, 117) + EQ.bar([84, fqF], [108, fqF], 2.4), front: EQ.db(fqUp(J.W, 0, -1)) }),
    marks: [{ j: 'E', k: 0, t: 'forearms vertical, weights level with your ears' }, { j: 'W', k: 1, t: 'weights finish over your shoulders' }] },
  pushdown: { tempo: 'up', labels: ['Push down', 'Return slowly'],
    keys: [{ at: [92, 132], lean: 12, thigh: 5, shin: -5, ua: 6, fa: 112 }, { at: [92, 132], lean: 12, thigh: 5, shin: -5, ua: 6, fa: 10 }],
    eq: J => ({ back: EQ.stack(152, 14) + EQ.bar([152, 18], [120, 18], 2.6), front: EQ.cable([120, 20], fqUp(J.W, 1, 0), 'bar') }),
    marks: [{ j: 'E', t: 'elbows pinned to your sides' }, { j: 'W', t: 'arms straight at the bottom' }] },
  dbtri: { tempo: 'down', labels: ['Lower behind your head', 'Press up'],
    keys: [{ at: [100, 132], lean: 2, thigh: 2, shin: -2, ua: 174, fa: -182 }, { at: [100, 132], lean: 2, thigh: 2, shin: -2, ua: 168, fa: -42 }],
    eq: (J, p) => ({ front: EQ.dbSide(fgAdd(J.W, 3.5, p.fa), p.fa) }),
    marks: [{ j: 'E', t: 'elbows point up, close to your ears' }, { j: 'M', t: 'ribs down, no arching' }] },
  // judged from the front: the arms sweep in a wide arc, so from the side they would only seem to shorten
  pecdeck: { front: { view: 'front', tempo: 'up', labels: ['Squeeze together', 'Open slowly'],
    keys: [Object.assign({}, fqSeatFront, { e: [16.5, 3], w: [28.5, 4.5] }), Object.assign({}, fqSeatFront, { e: [7, 4.5], w: [-8, 5.5] })],
    eq: J => { const top = J.S[1] - 26, arm = W => EQ.bar([W[0], top], W, 2.2) + fgDot(W, 3.4, 'fgw');
      return { back: EQ.bar([J.cx - 40, top], [J.cx + 40, top], 3) + EQ.post(J.cx, top, J.S[1] - 7) + fqSeatFrontEq(J), front: arm(J.W) + arm(J.W2) }; },
    marks: [{ j: 'E', k: 0, t: 'elbows soft, just below shoulder height' }, { j: 'W', k: 1, t: 'hands meet in front of your chest', dy: 7 }] } },
  latraise: { front: { view: 'front', tempo: 'up', labels: ['Raise', 'Lower slowly', 'Pause'],
    keys: [Object.assign({ hip: 53 }, fgArm(8, 6)), Object.assign({ hip: 53 }, fgArm(86, 8))],
    eq: J => ({ front: EQ.db(J.W) + EQ.db(J.W2) }),
    marks: [{ j: 'W', t: 'hands level with your shoulders, no higher' }, { j: 'E', t: 'soft elbows lead the way' }] } },
  cablelat: { front: { view: 'front', tempo: 'up', labels: ['Raise', 'Lower slowly', 'Pause'],
    keys: [Object.assign({ hip: 53, e2: [4, 15], w2: [14, 24] }, fgArm(-14, 10)), Object.assign({ hip: 53, e2: [4, 15], w2: [14, 24] }, fgArm(86, 8))],
    eq: J => ({ back: EQ.stack(60, 20), front: EQ.cable([66, 128], J.W, 'handle') }),
    marks: [{ j: 'W', t: 'hand to shoulder height' }, { j: 'M', t: 'body still, no leaning away' }] } },
  /* --- pull --- */
  latpull: { tempo: 'up3', labels: ['Pull down', 'Return slowly'], still: 2,
    keys: [{ anchor: 'hip', at: [92, 106], lean: -6, footAt: [116, 132], handS: [5, -31.4], uaF: 1 }, { anchor: 'hip', at: [92, 106], lean: -9, footAt: [116, 132], handS: [4.5, -16], uaF: 0.36 }, { anchor: 'hip', at: [92, 106], lean: -12, footAt: [116, 132], handS: [5, 1], uaF: 0.85 }],
    eq: (J, p) => ({ back: EQ.seat(84, 104, 112.4) + EQ.post(134, 10) + EQ.bar([134, 12], [J.W[0], 12], 2.6) + EQ.stack(146, 50), front: EQ.roll(fqUp(J.K, -6, -7.5)) + EQ.cable([J.W[0], 13], J.W, 'bar') }),
    marks: [{ j: 'W', t: 'bar to your upper chest' }, { j: 'E', t: 'elbows drive down and back' }] },
  assistpull: { tempo: 'up3', labels: ['Pull up', 'Lower slowly'], still: 2,
    keys: [{ anchor: 'hand', at: [100, 26], lean: 0, thigh: 12, shin: -88, ua: 176, fa: 180, uaF: 1 }, { anchor: 'hand', at: [100, 26], lean: -3, thigh: 12, shin: -88, ua: 110, fa: 176, uaF: 0.45 }, { anchor: 'hand', at: [100, 26], lean: -6, thigh: 12, shin: -88, ua: 5, fa: 172, uaF: 0.9 }],
    eq: J => ({ back: EQ.post(72, 14) + EQ.post(128, 14) + EQ.bar([72, 16], [128, 16], 3) + EQ.bar([100, 16], [100, 24], 2) + EQ.stack(140, 60), front: fgDot([100, 26], 2.6, 'fgw fgfill') + EQ.pad(fqUp(J.A, -3, 5.4), 30, 90, 4.2) + EQ.bar(fqUp(J.K, 0, 7.5), [128, fqUp(J.K, 0, 7.5)[1] + 6], 2.2) }),
    marks: [{ j: 'Hd', t: 'chin clears your hands', dy: 5 }, { j: 'S', t: 'shoulders down, away from your ears' }] },
  seatedrow: { tempo: 'up', labels: ['Pull', 'Return slowly'],
    keys: [{ anchor: 'hip', at: [78, 107], lean: 4, footAt: [118, 110], ft: 172, handS: [27, 15] }, { anchor: 'hip', at: [78, 107], lean: -3, footAt: [118, 110], ft: 172, handS: [8, 17] }],
    eq: J => ({ back: EQ.bench(64, 96, 113.2) + EQ.stack(166, 60) + EQ.post(152, 92) + EQ.pad([124, 98], 22, 6, 3.2), front: EQ.cable([152, 96], J.W, 'handle') }),
    marks: [{ j: 'E', t: 'elbows drive straight back' }, { j: 'M', t: 'chest tall, torso still' }] },
  dbrow: { tempo: 'up', labels: ['Row', 'Lower slowly'],
    keys: [{ anchor: 'hip', at: [84, 83], lean: 82, footAt: [80, 132], foot2At: [61, 106], ft2: -80, hand2: [112, 108.5], handS: [0.5, 30.5] }, { anchor: 'hip', at: [84, 83], lean: 82, footAt: [80, 132], foot2At: [61, 106], ft2: -80, hand2: [112, 108.5], handS: [-15, 11] }],
    eq: J => ({ back: EQ.bench(52, 122), front: EQ.dbSide(fqUp(J.W, 0, 3.5), 90) }),
    marks: [{ j: 'E', t: 'elbow passes your ribs, close to your side' }, { j: 'M', t: 'back flat, hips square' }] },
  dbcurl: { tempo: 'up', labels: ['Curl', 'Lower slowly'],
    keys: [Object.assign({}, fqStand, { ua: 2, fa: 4 }), Object.assign({}, fqStand, { ua: 4, fa: 152 })],
    eq: J => ({ front: EQ.db(J.W) }),
    marks: [{ j: 'E', t: 'elbows stay by your ribs' }, { j: 'W', t: 'palms face up the whole way' }] },
  hammer: { tempo: 'up', labels: ['Curl', 'Lower slowly'],
    keys: [Object.assign({}, fqStand, { ua: 2, fa: 4 }), Object.assign({}, fqStand, { ua: 4, fa: 150 })],
    eq: (J, p) => ({ front: EQ.dbSide(J.W, p.fa + 90) }),
    marks: [{ j: 'E', t: 'elbows stay by your ribs' }, { j: 'W', t: 'thumbs up, palms facing in' }] },
  cablecurl: { tempo: 'up', labels: ['Curl', 'Lower slowly'],
    keys: [{ at: [92, 132], lean: 0, thigh: 2, shin: -2, ua: 4, fa: 16 }, { at: [92, 132], lean: 0, thigh: 2, shin: -2, ua: 5, fa: 150 }],
    eq: J => ({ back: EQ.stack(152, 30), front: EQ.cable([138, 128], J.W, 'bar') }),
    marks: [{ j: 'E', t: 'elbows stay by your ribs' }, { j: 'M', t: 'stand tall, no swinging' }] },
  // Version 34: the preacher curl machine (seated, upper arms on the pad) and the incline curl (back on a 45-degree bench)
  machinecurl: { tempo: 'up', labels: ['Curl', 'Lower slowly'],
    keys: [{ anchor: 'hip', at: [84, 108], lean: 8, footAt: [106, 132], ua: 50, fa: 62 }, { anchor: 'hip', at: [84, 108], lean: 8, footAt: [106, 132], ua: 50, fa: 158 }],
    eq: J => ({ back: EQ.seat(72, 96, 114.6) + EQ.post(84, 118) + EQ.pad(fqUp(J.E, 2, 4.5), 18, 230, 4.2) + EQ.stack(150, 40), front: EQ.cable([J.W[0] + 2, J.W[1]], J.W, 'handle') }),
    marks: [{ j: 'E', t: 'upper arms stay flat on the pad' }, { j: 'W', t: 'lower slowly until the arms are almost straight' }] },
  inclinecurl: { tempo: 'up', labels: ['Curl', 'Lower slowly'],
    keys: [{ anchor: 'hip', at: [104, 110], lean: -52, footAt: [128, 132], ua: -6, fa: -2 }, { anchor: 'hip', at: [104, 110], lean: -52, footAt: [128, 132], ua: -6, fa: 140 }],
    eq: (J, p) => ({ back: fqBackPad(J, p.lean, 40, 2) + EQ.pad([99, 117], 20, 90, 4.4) + EQ.post(88, 119) + EQ.post(112, 119) + EQ.bar([84, fqF], [116, fqF], 2.4), front: EQ.db(J.W) }),
    marks: [{ j: 'M', t: 'back and head stay on the bench' }, { j: 'E', t: 'elbows stay pointing at the floor' }] },
  facepull: { front: { view: 'front', tempo: 'up', labels: ['Pull apart', 'Return slowly'],
    keys: [{ hip: 53, stance: 9, e: [-1, 4], w: [-6.5, -9] }, { hip: 53, stance: 9, e: [16, -3], w: [5, -13] }],
    eq: J => { const c = [J.cx, J.S[1] - 10]; return { front: fgLine([J.W, c], 1.6, 'fgw') + fgLine([J.W2, c], 1.6, 'fgw') + fgDot(c, 2.2, 'fgc') }; },
    marks: [{ j: 'E', t: 'elbows high and wide' }, { j: 'W', t: 'rope to eye level' }] } },
  reardelt: { tempo: 'up', labels: ['Raise', 'Lower slowly'],
    keys: [{ at: [100, 132], lean: 62, thigh: 35, shin: -8, handS: [0, 30.5], armF: 1 }, { at: [100, 132], lean: 62, thigh: 35, shin: -8, handS: [1, 3], armF: 0.2 }],
    eq: J => ({ front: EQ.db(fqUp(J.W, 0, 2)) }),
    marks: [{ j: 'W', t: 'arms lift out to the sides, level with your back' }, { j: 'M', t: 'back flat, neck long' }],
    // from the front the chest faces the floor, so the body looks short and the arms open wide
    front: { view: 'front', tempo: 'up', labels: ['Raise', 'Lower slowly'],
      keys: [Object.assign({ hip: 49, torso: 13, headY: 7, kneeX: 8, kneeY: 26 }, fgArm(4, 4)), Object.assign({ hip: 49, torso: 13, headY: 7, kneeX: 8, kneeY: 26 }, fgArm(84, 10))],
      eq: J => ({ front: EQ.db(J.W) + EQ.db(J.W2) }),
      marks: [{ j: 'E', t: 'elbows lead, arms level with your back' }, { j: 'W', t: 'no swinging, lift slowly' }] } },
  /* --- core --- */
  crunch: { tempo: 'up', labels: ['Curl up', 'Lower slowly'],
    keys: [{ anchor: 'hip', at: [112, 129.6], lean: -90, neck: 0, footAt: [138, 132], handS: [9, -5], eb: -1 }, { anchor: 'hip', at: [112, 129.6], lean: -66, neck: 12, footAt: [138, 132], handS: [9, -5], eb: -1 }],
    eq: () => ({ back: EQ.mat(58, 152) }),
    marks: [{ j: 'S', t: 'shoulder blades just off the floor' }, { j: 'H', t: 'lower back stays down', dx: -8 }] },
  legraise: { tempo: 'up', labels: ['Raise', 'Lower slowly'], still: 0,
    keys: [{ anchor: 'hip', at: [96, 129.6], lean: -90, thigh: 93, shin: 93, ft: 180, ua: 90, fa: 90 }, { anchor: 'hip', at: [96, 129.6], lean: -90, thigh: 176, shin: 176, ft: 262, ua: 90, fa: 90 }],
    eq: () => ({ back: EQ.mat(50, 156) }),
    marks: [{ j: 'H', k: 0, t: 'lower back pressed into the floor', dx: -9 }, { j: 'A', k: 0, t: 'stop just above the floor' }] },
  benchtuck: { tempo: 'up', labels: ['Tuck', 'Extend slowly'],
    keys: [{ anchor: 'hip', at: [100, 107], lean: -38, thigh: 98, shin: 92, ft: 180, hand: [88, 111] }, { anchor: 'hip', at: [100, 107], lean: -30, thigh: 152, shin: 55, ft: 140, hand: [88, 111] }],
    eq: () => ({ back: EQ.bench(52, 106) }),
    marks: [{ j: 'K', t: 'knees come to your chest' }, { j: 'M', t: 'lean back a little, chest open' }] },
  /* --- stretches --- */
  sx_chest: { tempo: 'hold',
    keys: [Object.assign({}, fqStand, { neck: 0, ua: -8, fa: -14 }), Object.assign({}, fqStand, { lean: -5, neck: -4, ua: -32, fa: -38 })],
    marks: [{ j: 'S', t: 'chest lifts, shoulders roll back' }] },
  sx_shoulder: { front: { view: 'front', tempo: 'hold',
    keys: [{ hip: 53, e: [1, 16], w: [2, 31], e2: [1, 16], w2: [2, 31] }, { hip: 53, e: [-13, 3], w: [-27, 4], e2: [1, 15], w2: [-9, 6] }],
    marks: [{ j: 'S', t: 'feel it across the back of the shoulder' }] } },
  sx_calf: { tempo: 'hold',
    keys: [{ anchor: 'hip', at: [94, 86], lean: 6, footAt: [110, 132], foot2At: [75, 132], ft2: 90, hand: [124.5, 64] }, { anchor: 'hip', at: [99, 89.6], lean: 16, footAt: [110, 132], foot2At: [75, 132], ft2: 90, hand: [124.5, 64] }],
    eq: () => ({ back: EQ.post(129.5, 14, fqF, 4) }),
    marks: [{ j: J => J.F2.heel, t: 'back heel stays down' }, { j: 'K2', t: 'back knee straight' }] },
  sx_reach: { tempo: 'hold',
    keys: [{ anchor: 'hip', at: [78, 129.6], lean: 4, thigh: 90, shin: 90, ft: 172, hand: [100, 123] }, { anchor: 'hip', at: [78, 129.6], lean: 52, thigh: 90, shin: 90, ft: 172, hand: [124, 121] }],
    eq: () => ({ back: EQ.mat(56, 150) }),
    marks: [{ j: 'M', t: 'long back, fold from the hips' }, { j: 'K', t: 'soft knees are fine' }] },
  sx_butterfly: { front: { view: 'front', tempo: 'hold',
    keys: [{ hip: 8, torso: 28, stance: 3, ankleY: 5, kneeX: 21, kneeY: 16, e: [3, 16], w: [-6, 30] }, { hip: 8, torso: 27, stance: 3, ankleY: 5, kneeX: 23.5, kneeY: 9, e: [3, 16], w: [-6, 29] }],
    eq: () => ({ back: EQ.mat(60, 140) }),
    marks: [{ j: 'K', t: 'knees relax toward the floor' }, { j: 'M', t: 'sit tall' }] } },
  sx_figure4: { tempo: 'hold',
    keys: [{ anchor: 'hip', at: [104, 129.6], lean: -90, thigh2: 165, shin2: 95, footAt: [108.5, 109], kb: 1, hand: [102, 118] }, { anchor: 'hip', at: [104, 129.6], lean: -90, thigh2: 200, shin2: 95, footAt: [96, 109.5], kb: 1, hand: [98, 114] }],
    eq: () => ({ back: EQ.mat(50, 150) }),
    marks: [{ j: 'H', t: 'feel it in the hip of the crossed leg' }, { j: 'Hd', t: 'head and shoulders stay down' }] },
  sx_knees: { tempo: 'hold',
    keys: [{ anchor: 'hip', at: [104, 129.6], lean: -90, thigh: 150, shin: 11, hand: [108, 116] }, { anchor: 'hip', at: [104, 129.6], lean: -90, thigh: 215, shin: 75, hand: [101, 111] }],
    eq: () => ({ back: EQ.mat(50, 150) }),
    marks: [{ j: 'H', t: 'lower back relaxes into the floor', dx: -7 }] },
  sx_child: { tempo: 'hold',
    keys: [{ anchor: 'hip', at: [78, 119], lean: 8, neck: 0, thigh: 60, shin: -89, ft: -90, hand: [97, 116] }, { anchor: 'hip', at: [78, 119], lean: 104, neck: -8, thigh: 60, shin: -89, ft: -90, hand: [138, 131] }],
    eq: () => ({ back: EQ.mat(50, 152) }),
    marks: [{ j: 'H', t: 'hips sink back toward your heels' }, { j: 'M', t: 'let your back round and relax' }] }
};
// The seated row machine of the circuit: a chest pad to lean on and two handles on a lever, not the cable row's foot plate.
FIG.st_row = { tempo: 'up', labels: ['Pull', 'Return slowly'],
  keys: [{ anchor: 'hip', at: [80, 108], lean: 2, footAt: [102, 132], handS: [29, 7] }, { anchor: 'hip', at: [80, 108], lean: 2, footAt: [102, 132], handS: [8, 14] }],
  eq: J => ({ back: EQ.seat(72, 94, 114.6) + EQ.pad(fqUp(J.S, 9.4, 3), 22, 0, 4.6) + EQ.post(J.S[0] + 9.4, J.S[1] + 25) + EQ.stack(150, 48) + EQ.post(138, 60, 96), front: EQ.bar([138, 64], J.W, 2) + fgDot(J.W, 3.4, 'fgw') }),
  marks: [{ j: 'E', t: 'elbows drive straight back past your sides' }, { j: J => fqUp(J.S, 9.4, 12), t: 'chest stays on the pad' }] };
// the other three circuit stations use the lifts' own pictures
const FIG_ALIAS = { st_legpress: 'legpress', st_chest: 'chestpress', st_latpull: 'latpull' };
// The muscles each move works, the main one first: those are lit in the picture and named beside it (version 45).
const FIG_MUS = { squat: ['quads', 'glutes'], goblet: ['quads', 'glutes'], legpress: ['quads', 'glutes'], legext: ['quads'], legcurl: ['hams'], splitsquat: ['quads', 'glutes'], lunge: ['quads', 'glutes'], calf: ['calves'],
  dbrdl: ['hams', 'glutes', 'lowback'], bbrdl: ['hams', 'glutes', 'lowback'], hipthrust: ['glutes', 'hams'], dbbench: ['chest', 'triceps'], inclinedb: ['chest', 'delts', 'triceps'], chestpress: ['chest', 'triceps'],
  shoulderpress: ['delts', 'triceps'], dbshoulder: ['delts', 'triceps'], pushdown: ['triceps'], dbtri: ['triceps'], pecdeck: ['chest'], latraise: ['delts'], cablelat: ['delts'], latpull: ['lats', 'biceps'], assistpull: ['lats', 'biceps'],
  seatedrow: ['lats', 'upperback', 'biceps'], dbrow: ['lats', 'upperback', 'biceps'], st_row: ['lats', 'upperback', 'biceps'], dbcurl: ['biceps'], hammer: ['biceps', 'forearms'], cablecurl: ['biceps'], machinecurl: ['biceps'], inclinecurl: ['biceps'],
  facepull: ['reardelts', 'upperback'], reardelt: ['reardelts', 'upperback'], crunch: ['abs'], legraise: ['abs'], benchtuck: ['abs'],
  sx_chest: ['chest'], sx_shoulder: ['reardelts'], sx_calf: ['calves'], sx_reach: ['hams'], sx_butterfly: ['groin'], sx_figure4: ['glutes'], sx_knees: ['lowback'], sx_child: ['lowback', 'lats'],
  walk: ['calves', 'quads'], treadmill: ['calves', 'quads'], bike: ['quads', 'glutes'], stair: ['glutes', 'quads'] };
const FIG_MUS_NAME = { quads: 'Quads', glutes: 'Glutes', hams: 'Hamstrings', calves: 'Calves', chest: 'Chest', triceps: 'Triceps', delts: 'Shoulders', reardelts: 'Rear shoulders', lats: 'Lats', upperback: 'Upper back', lowback: 'Lower back', biceps: 'Biceps', forearms: 'Forearms', abs: 'Abs', groin: 'Inner thighs' };
/* --- moves on a machine that keeps going: made from a formula, so a stride never stutters (version 45) --- */
const fqGait = (ph, len, lift) => { ph = ((ph % 1) + 1) % 1; const st = 0.6; // one foot: on the floor going back, then swinging forward
  if (ph < st) { const t = ph / st; return { x: len * (1 - 2 * t), y: 0, ft: t < 0.15 ? 90 + 16 * (1 - t / 0.15) : t > 0.7 ? 90 - 42 * (t - 0.7) / 0.3 : 90 }; }
  const t = (ph - st) / (1 - st), e = t * t * (3 - 2 * t); return { x: -len + 2 * len * e, y: lift * Math.sin(Math.PI * Math.min(1, t * 1.05)), ft: 48 + 58 * e }; };
const fqWalk = (x0, fl) => t => { const a = fqGait(t, 13, 6), b = fqGait(t + 0.5, 13, 6), s = Math.sin(2 * Math.PI * (t + 0.2)), bob = 0.9 * Math.cos(4 * Math.PI * (t + 0.05));
  const foot = q => [x0 + q.x, fl - 4 - q.y - (q.ft < 90 ? (90 - q.ft) * 0.11 : 0)];
  return { anchor: 'hip', at: [x0, fl - 52 + bob], lean: 5, footAt: foot(a), ft: a.ft, foot2At: foot(b), ft2: b.ft, ua: -26 * s, fa: -26 * s + 38, ua2: 26 * s, fa2: 26 * s + 38 }; };
FIG.walk = { sec: 1.15, gen: fqWalk(100, FG.FLOOR), marks: [], labels: [] };
FIG.treadmill = { sec: 1.15, gen: fqWalk(96, FG.FLOOR - 8), marks: [], eq: () => ({ back: fgBox(62, FG.FLOOR - 8, 74, 5, 2.5, 'fge fgfill') + EQ.bar([66, FG.FLOOR - 1.5], [132, FG.FLOOR - 1.5], 3) + EQ.bar([130, FG.FLOOR - 6], [136, 66], 3) + EQ.bar([136, 67], [122, 71], 3) + fgBox(129, 57, 12, 9, 2, 'fge fgfill') }) };
FIG.bike = { sec: 1.2, gen: t => { const c = [106, 112], r = 8.5, p = q => [c[0] + r * Math.sin(q), c[1] - r * Math.cos(q)], w = 2 * Math.PI * t, a = p(w), b = p(w + Math.PI);
    return { anchor: 'hip', at: [88, 77], lean: 24, footAt: [a[0] - 3, a[1] - 4], ft: 84, foot2At: [b[0] - 3, b[1] - 4], ft2: 84, hand: [121, 70] }; }, marks: [],
  eq: (J, p) => ({ back: fgDot([126, 118], 15, 'fge') + fgDot([126, 118], 2.4, 'fge fgfill') + EQ.bar([88, 84], [96, 112], 3) + EQ.bar([96, 112], [126, 118], 3) + EQ.bar([98, 112], [120, 78], 3) + EQ.bar([120, 78], [122, 70], 3) + EQ.pad([81, 83.5], 14, 92, 4.6) + EQ.bar([84, FG.FLOOR], [98, 112], 3) + EQ.bar([78, FG.FLOOR], [138, FG.FLOOR], 3) + EQ.bar([106, 112], [p.foot2At[0] + 3, p.foot2At[1] + 5], 2.2), front: EQ.bar([106, 112], [p.footAt[0] + 3, p.footAt[1] + 5], 2.4) + fgDot([106, 112], 2.6, 'fge fgfill') }) };
FIG.stair = { sec: 1.7, gen: t => { const s = Math.sin(2 * Math.PI * t), y1 = 116 + 7 * s, y2 = 116 - 7 * s; return { anchor: 'hip', at: [92, 69], lean: 14, footAt: [100, y1], ft: 88, foot2At: [100, y2], ft2: 88, hand: [119, 62] }; }, marks: [],
  eq: (J, p) => ({ back: EQ.bar([92, p.foot2At[1] + 5.4], [130, 118], 2.6) + fgBox(92, p.foot2At[1] + 4.2, 20, 2.8, 1.4, 'fge fgfill') + fgBox(122, 100, 18, FG.FLOOR - 100, 3, 'fge fgfill') + EQ.bar([130, 102], [132, 48], 3) + EQ.bar([131, 58], [112, 64], 2.6) + fgBox(126, 38, 13, 10, 2, 'fge fgfill') + EQ.bar([82, FG.FLOOR], [142, FG.FLOOR], 3), front: EQ.bar([92, p.footAt[1] + 5.4], [130, 118], 2.6) + fgBox(92, p.footAt[1] + 4.2, 20, 2.8, 1.4, 'fge fgfill') }) };
