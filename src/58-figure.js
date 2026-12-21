/* ---------- 58-figure.js: an articulated figure, drawn from joint angles, with the equipment to scale ---------- */
// One animation per exercise (FIG, in 59-figures.js). A pose is a handful of numbers: where the body is anchored,
// the lean of the torso, and for each limb either its two joint directions or the point its hand or foot must reach
// (the elbow or knee is then solved). The rep is played by blending between two or three poses on a real tempo:
// about 2 s lowering, a short pause, about 1 s lifting. Everything is drawn in a 200 x 150 box where 1 unit is about
// 1.77 cm, so a 175 cm person stands 99 units tall, a bench is 24 high and a 45 lb plate is 25 across.
// Directions are in degrees: 0 points straight down, 90 forward (the figure faces right), 180 up, negative backward.
const FG = { W: 200, H: 150, FLOOR: 136, shin: 24, thigh: 25, torso: 28, neck: 5, head: 6.5, ua: 17, fa: 15, ankle: 4, heel: 4, toe: 11, sh: 9.5, hw: 6 };
const fgU = a => { const r = a * Math.PI / 180; return [Math.sin(r), Math.cos(r)]; };
const fgAdd = (p, len, a) => { const u = fgU(a); return [p[0] + len * u[0], p[1] + len * u[1]]; };
const fgN = v => Math.round(v * 10) / 10;
const fgP = p => fgN(p[0]) + ' ' + fgN(p[1]);
// Two-bone reach: from root A to target T with bone lengths l1 and l2. `bend` picks the side the joint folds to.
function fgIK(A, T, l1, l2, bend) {
  let dx = T[0] - A[0], dy = T[1] - A[1], d = Math.hypot(dx, dy) || 0.001; const max = l1 + l2 - 0.05, min = Math.abs(l1 - l2) + 0.05;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; } else if (d < min) { dx *= min / d; dy *= min / d; d = min; }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return { J: [A[0] + dx * a / d - bend * h * dy / d, A[1] + dy * a / d + bend * h * dx / d], T: [A[0] + dx, A[1] + dy] };
}
const fgNum = (p, k, d) => p[k] == null ? d : p[k];
// Side view: every joint position for a pose.
function fgSolve(p) {
  const L = FG, tA = 180 - (p.lean || 0), nA = tA - (p.neck || 0);
  let H = [0, 0], S = fgAdd(H, L.torso, tA), N = fgAdd(S, L.neck, nA), Hd = fgAdd(N, L.head, nA);
  const leg = (th, sh) => { const K = fgAdd(H, L.thigh, th), A = fgAdd(K, L.shin, sh); return { K, A }; };
  const arm = (ua, fa, f) => { const E = fgAdd(S, L.ua * f, ua), W = fgAdd(E, L.fa, fa); return { E, W }; };
  let l1 = leg(p.thigh || 0, p.shin || 0), l2 = leg(fgNum(p, 'thigh2', p.thigh || 0), fgNum(p, 'shin2', p.shin || 0));
  let a1 = arm(p.ua || 0, fgNum(p, 'fa', p.ua || 0), fgNum(p, 'uaF', 1)), a2 = arm(fgNum(p, 'ua2', p.ua || 0), fgNum(p, 'fa2', fgNum(p, 'fa', p.ua || 0)), fgNum(p, 'uaF2', fgNum(p, 'uaF', 1)));
  const anchor = p.anchor || 'foot', at = p.at || [100, L.FLOOR - L.ankle];
  const foot = (A, ft) => { const f = fgU(ft), n = fgU(ft - 90); return { heel: [A[0] - L.heel * f[0] + L.ankle * n[0], A[1] - L.heel * f[1] + L.ankle * n[1]], toe: [A[0] + L.toe * f[0] + L.ankle * n[0], A[1] + L.toe * f[1] + L.ankle * n[1]] }; };
  const ref = anchor === 'hip' ? H : anchor === 'hand' ? a1.W : anchor === 'shoulder' ? S : anchor === 'toe' ? foot(l1.A, fgNum(p, 'ft', 90)).toe : l1.A;
  const dx = at[0] - ref[0], dy = at[1] - ref[1], mv = q => [q[0] + dx, q[1] + dy];
  H = mv(H); S = mv(S); N = mv(N); Hd = mv(Hd); l1 = { K: mv(l1.K), A: mv(l1.A) }; l2 = { K: mv(l2.K), A: mv(l2.A) }; a1 = { E: mv(a1.E), W: mv(a1.W) }; a2 = { E: mv(a2.E), W: mv(a2.W) };
  // limbs with a fixed end are solved from the point they must reach
  if (p.footAt) { const r = fgIK(H, p.footAt, L.thigh, L.shin, fgNum(p, 'kb', -1)); l1 = { K: r.J, A: r.T }; }
  if (p.foot2At) { const r = fgIK(H, p.foot2At, L.thigh, L.shin, fgNum(p, 'kb2', fgNum(p, 'kb', -1))); l2 = { K: r.J, A: r.T }; }
  else if (p.footAt && p.thigh2 == null) l2 = l1;
  const rel = (k, s2) => p[k + 'S' + s2] ? [S[0] + p[k + 'S' + s2][0], S[1] + p[k + 'S' + s2][1]] : p[k + 'H' + s2] ? [H[0] + p[k + 'H' + s2][0], H[1] + p[k + 'H' + s2][1]] : p[k + s2] || null, h1 = rel('hand', ''), h2 = rel('hand', '2');
  if (h1) { const f = fgNum(p, 'armF', 1), r = fgIK(S, h1, L.ua * fgNum(p, 'uaF', 1) * f, L.fa * fgNum(p, 'faF', 1) * f, fgNum(p, 'eb', 1)); a1 = { E: r.J, W: r.T }; }
  if (h2) { const f = fgNum(p, 'armF2', fgNum(p, 'armF', 1)), r = fgIK(S, h2, L.ua * fgNum(p, 'uaF2', 1) * f, L.fa * f, fgNum(p, 'eb2', fgNum(p, 'eb', 1))); a2 = { E: r.J, W: r.T }; }
  else if (h1 && p.ua2 == null) a2 = a1;
  const flat = A => A[1] > L.FLOOR - 9; // a foot near the floor lies flat; otherwise it follows the shin
  const dirOf = (K, A) => Math.atan2(A[0] - K[0], A[1] - K[1]) * 180 / Math.PI;
  const f1 = foot(l1.A, fgNum(p, 'ft', flat(l1.A) ? 90 : dirOf(l1.K, l1.A) + 80)), f2 = foot(l2.A, fgNum(p, 'ft2', fgNum(p, 'ft', flat(l2.A) ? 90 : dirOf(l2.K, l2.A) + 80)));
  return { H, S, N, Hd, K: l1.K, A: l1.A, K2: l2.K, A2: l2.A, E: a1.E, W: a1.W, E2: a2.E, W2: a2.W, F: f1, F2: f2, M: [(H[0] + S[0]) / 2, (H[1] + S[1]) / 2], twoLegs: l2 !== l1, twoArms: a2 !== a1 };
}
// Front view: the body faces the viewer and is the same on both sides unless a "2" field says otherwise (side 1 is
// on the right of the picture). Heights are above the floor; arm points are offsets from the shoulder, outward positive.
function fgFrontSolve(p) {
  const L = FG, cx = fgNum(p, 'cx', 100), fl = L.FLOOR, hipY = fl - fgNum(p, 'hip', 53), tl = fgNum(p, 'torso', L.torso), shY = hipY - tl, o = { front: true, cx };
  [1, -1].forEach(sd => { const s = sd === 1 ? '' : '2', g = k => fgNum(p, k + s, p[k]);
    const S = [cx + sd * L.sh, shY], H = [cx + sd * L.hw, hipY], A = [cx + sd * fgNum(p, 'stance' + s, fgNum(p, 'stance', 8)), fl - fgNum(p, 'ankleY' + s, fgNum(p, 'ankleY', L.ankle))];
    const K = [cx + sd * fgNum(p, 'kneeX' + s, fgNum(p, 'kneeX', 7)), fl - fgNum(p, 'kneeY' + s, fgNum(p, 'kneeY', 28))], e = g('e') || [2, 17], w = g('w') || [3, 32];
    o['S' + s] = S; o['H' + s] = H; o['A' + s] = A; o['K' + s] = K; o['E' + s] = [S[0] + sd * e[0], S[1] + e[1]]; o['W' + s] = [S[0] + sd * w[0], S[1] + w[1]]; });
  o.N = [cx, shY - L.neck + 1]; o.Hd = [cx, shY - L.neck - L.head + fgNum(p, 'headY', 0)]; o.M = [cx, (shY + hipY) / 2];
  return o;
}
// an arm in the front view from how far it is lifted out to the side (abd) and how much the elbow is bent inward
const fgArm = (abd, bend) => { const u = fgU(abd), v = fgU(abd + (bend || 0)); return { e: [FG.ua * u[0], FG.ua * u[1]], w: [FG.ua * u[0] + FG.fa * v[0], FG.ua * u[1] + FG.fa * v[1]] }; };
// blend two poses: numbers and points are blended, everything else is taken from the nearer pose
function fgLerp(a, b, f) {
  if (a === b || f <= 0) return a; if (f >= 1) return b;
  const o = {}, keys = Object.keys(a).concat(Object.keys(b).filter(k => !(k in a)));
  keys.forEach(k => { const x = a[k], y = b[k];
    if (typeof x === 'number' && typeof y === 'number') o[k] = x + (y - x) * f;
    else if (Array.isArray(x) && Array.isArray(y)) o[k] = x.map((v, i) => v + (y[i] - v) * f);
    else o[k] = f < 0.5 ? (x == null ? y : x) : (y == null ? x : y); });
  return o;
}

/* --- the tempo of a rep --- */
// A phase is [label, seconds, from pose, to pose]. `down` lowers first (squat, press on a bench); `up` lifts or pulls
// first and returns slowly (pulldown, curl, raise); `hold` eases into a stretch and stays there.
const FG_TEMPO = {
  down: l => [[l[0] || 'Lower', 2, 0, 1], ['Pause', 0.5, 1, 1], [l[1] || 'Drive up', 1, 1, 0], ['', 0.5, 0, 0]],
  up: l => [[l[0] || 'Lift', 1, 0, 1], [l[2] || 'Squeeze', 0.5, 1, 1], [l[1] || 'Lower slowly', 2, 1, 0], ['', 0.5, 0, 0]],
  hold: l => [[l[0] || 'Ease in', 2, 0, 1], [l[1] || 'Hold and breathe', 2.5, 1, 1], [l[2] || 'Ease out', 1.5, 1, 0], ['', 0.5, 0, 0]],
  // through a middle pose without stopping in it: the first half speeds up, the second slows down
  up3: l => [[l[0] || 'Lift', 0.5, 0, 1, 'in'], [l[0] || 'Lift', 0.5, 1, 2, 'out'], [l[2] || 'Squeeze', 0.5, 2, 2], [l[1] || 'Lower slowly', 1, 2, 1, 'in'], [l[1] || 'Lower slowly', 1, 1, 0, 'out'], ['', 0.5, 0, 0]],
  down3: l => [[l[0] || 'Lower', 1, 0, 1, 'in'], [l[0] || 'Lower', 1, 1, 2, 'out'], ['Pause', 0.5, 2, 2], [l[1] || 'Drive up', 0.5, 2, 1, 'in'], [l[1] || 'Drive up', 0.5, 1, 0, 'out'], ['', 0.5, 0, 0]]
};
const fgDef = key => FIG[FIG_ALIAS[key] || key] || null;
const fgViewOf = (def, view) => def.gen ? def : view === 'front' && def.front ? def.front : view === 'side' && def.keys ? def : def.keys ? def : def.front;
function fgPhases(v) { return v.phases || FG_TEMPO[v.tempo || 'down'](v.labels || []); }
const fgEase = (t, kind) => kind === 'in' ? t * t : kind === 'out' ? 1 - (1 - t) * (1 - t) : t * t * (3 - 2 * t);
// How hard the working muscle is lit, 0 to 1: most in the lifting half of the rep, a little in the lowering half
function fgWork(v, x, u) {
  const still = x[2] === x[3]; if (v.tempo === 'hold') return still && x[2] === 1 ? 1 : 0.65;
  if (still) return x[2] ? 0.5 : 0.2;
  return (/^up/.test(v.tempo || 'down') ? x[3] > x[2] : x[3] < x[2]) ? 0.5 + 0.5 * Math.sin(Math.PI * u) : 0.35;
}
// Where the rep is at `pos` (0 to 1 around the loop): the pose, the phase label, and the pose it is resting in, if any.
function fgAt(v, pos) {
  if (v.gen) return { pose: v.gen(((pos % 1) + 1) % 1), label: '', rest: -1, total: v.sec, k: 0.75 };
  const ph = fgPhases(v), total = ph.reduce((t, x) => t + x[1], 0); let t = ((pos % 1) + 1) % 1 * total;
  for (let i = 0; i < ph.length; i++) { const x = ph[i]; if (t <= x[1] || i === ph.length - 1) { const u = clamp(t / x[1], 0, 1), f = x[2] === x[3] ? 0 : fgEase(u, x[4]);
    return { pose: fgLerp(v.keys[x[2]], v.keys[x[3]], f), label: x[0] || ph[0][0], rest: x[2] === x[3] ? x[2] : f > 0.97 ? x[3] : f < 0.03 ? x[2] : -1, total, k: fgWork(v, x, u) }; } t -= x[1]; }
}
// the loop position where the figure rests in its key pose (the bottom of a squat, the top of a curl)
function fgKeyPos(v) { if (v.gen) return 0.1; const ph = fgPhases(v), total = ph.reduce((t, x) => t + x[1], 0), k = fgNum(v, 'still', 1); let t = 0;
  for (let i = 0; i < ph.length; i++) { if (ph[i][2] === k && ph[i][3] === k) return (t + ph[i][1] / 2) / total; t += ph[i][1]; } return 0; }

/* --- drawing --- */
const fgLine = (pts, w, cls) => '<path class="' + cls + '" d="M' + pts.map(fgP).join('L') + '" stroke-width="' + w + '"/>';
const fgDot = (c, r, cls) => '<circle class="' + cls + '" cx="' + fgN(c[0]) + '" cy="' + fgN(c[1]) + '" r="' + r + '"/>';
const fgBox = (x, y, w, h, r, cls, rot, o) => '<rect class="' + cls + '" x="' + fgN(x) + '" y="' + fgN(y) + '" width="' + fgN(w) + '" height="' + fgN(h) + '" rx="' + (r || 0) + '"' + (rot ? ' transform="rotate(' + fgN(rot) + ' ' + fgP(o || [x, y]) + ')"' : '') + '/>';
// The body, version 45: every limb is a tapered shape, shorts and shoes are darker, and the muscles the move works are
// lit in the accent color (the first one named the most). `mus` lists them, `k` is how hard they work right now.
const fg2 = v => Math.round(v * 100) / 100, fgQ = p => fg2(p[0]) + ' ' + fg2(p[1]);
const fgCirc = (c, r) => 'M' + fgQ([c[0] - r, c[1]]) + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + -2 * r + ' 0Z';
function fgLimb(a, b, ra, rb) { // a limb: two circles and the sides that join them
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); if (d <= Math.abs(ra - rb) + 0.05) return ra > rb ? fgCirc(a, ra) : fgCirc(b, rb);
  const th = Math.atan2(dy, dx), k = Math.acos((ra - rb) / d), p = (c, r, t) => fgQ([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]);
  return 'M' + p(a, ra, th + k) + 'L' + p(b, rb, th + k) + 'A' + fg2(rb) + ' ' + fg2(rb) + ' 0 ' + (2 * k > Math.PI ? 1 : 0) + ' 0 ' + p(b, rb, th - k) + 'L' + p(a, ra, th - k) + 'A' + fg2(ra) + ' ' + fg2(ra) + ' 0 ' + (2 * k < Math.PI ? 1 : 0) + ' 0 ' + p(a, ra, th + k) + 'Z'; }
const fgMid = (a, b, t, n, o) => [a[0] + (b[0] - a[0]) * t + n[0] * o, a[1] + (b[1] - a[1]) * t + n[1] * o];
const fgDirTo = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
const fgFore = (a, b) => { const u = fgDirTo(a, b); return [u[1], -u[0]]; };            // the front of a limb hanging down
const fgSeg = (a, b, n, t0, t1, o0, o1, r0, r1) => fgLimb(fgMid(a, b, t0, n, o0), fgMid(a, b, t1, n, o1), r0, r1);
const fgPath = (d, c, x) => '<path class="' + c + '" d="' + d + '"' + (x || '') + '/>';

function fgBodySide(J, mus, k, farLeg) {
  const M = (id, d) => { const i = mus.indexOf(id); return i < 0 ? '' : fgPath(d, 'fgmus' + (i ? ' sec' : ''), ' style="opacity:' + fg2(i ? 0.38 + 0.2 * k : 0.62 + 0.38 * k) + '"'); };
  const nT = (() => { const f = fgFore(J.H, J.S); return [-f[0], -f[1]]; })(), uT = fgDirTo(J.H, J.S);
  const shoe = F => { const u = fgDirTo(F.heel, F.toe), n = [u[1], -u[0]]; return fgLimb([F.heel[0] + u[0] * 1.9 + n[0] * 1.9, F.heel[1] + u[1] * 1.9 + n[1] * 1.9], [F.toe[0] - u[0] * 1.5 + n[0] * 1.2, F.toe[1] - u[1] * 1.5 + n[1] * 1.2], 2.3, 1.4); };
  const leg = (K, A, F, far) => { const c = far ? ' far' : '', nK = fgFore(J.H, K), nS = fgFore(K, A);
    return fgPath(fgLimb(J.H, K, 5.6, 3.7) + fgLimb(K, A, 3.6, 2.2) + fgSeg(K, A, nS, 0.14, 0.52, -1.2, -0.6, 3.1, 2.3) + fgLimb(A, [(F.heel[0] + A[0]) / 2, (F.heel[1] + A[1]) / 2], 2.2, 2), 'fgbd' + c) + fgPath(shoe(F), 'fgcl' + c) +
      (far !== !!farLeg ? '' : M('calves', fgSeg(K, A, nS, 0.12, 0.56, -1.7, -0.9, 2.5, 1.5))) + fgPath(fgLimb(J.H, fgMid(J.H, K, 0.46, nK, 0), 6, 5.1), 'fgcl' + c) +
      (far ? '' : M('quads', fgSeg(J.H, K, nK, 0.2, 0.88, 2.2, 1.1, 3.1, 2.1)) + M('groin', fgSeg(J.H, K, nK, 0.1, 0.7, 0, 0, 3, 2)) + M('hams', fgSeg(J.H, K, nK, 0.2, 0.9, -2.5, -1.4, 2.8, 1.9)) + M('glutes', fgLimb([J.H[0] - nT[0] * 2.7 + uT[0] * 1.6, J.H[1] - nT[1] * 2.7 + uT[1] * 1.6], fgMid(J.H, K, 0.12, nK, -2.6), 3.6, 3.1))); };
  const arm = (E, W, far) => { const c = far ? ' far' : '', n = fgFore(J.S, E), nf = fgFore(E, W), u = fgDirTo(E, W);
    return fgPath(fgLimb(J.S, E, 3.7, 2.7) + fgSeg(E, W, nf, 0.08, 1, 0, 0, 2.7, 1.8) + fgLimb(W, [W[0] + u[0] * 1.6, W[1] + u[1] * 1.6], 2.2, 2), 'fgbd' + c) +
      (far ? '' : M('triceps', fgSeg(J.S, E, n, 0.24, 0.86, -1.2, -0.9, 2.5, 1.7)) + M('biceps', fgSeg(J.S, E, n, 0.34, 0.86, 1.1, 0.9, 2.5, 1.9)) + M('forearms', fgSeg(E, W, nf, 0.1, 0.55, 0.3, 0.2, 2.1, 1.6)) + M('delts', fgSeg(J.S, E, n, -0.04, 0.26, 0, 0, 3.5, 2.7)) + M('reardelts', fgSeg(J.S, E, n, -0.02, 0.28, -1.2, -0.9, 3, 2.3))); };
  const T = (t, o) => fgMid(J.H, J.S, t, nT, o), nk = fgDirTo(J.S, J.Hd), fk = [-nk[1], nk[0]];
  const torso = fgLimb(J.H, T(0.36, 0.2), 5.8, 5.1) + fgLimb(T(0.36, 0.2), T(0.74, 0.8), 5.1, 6.4) + fgLimb(T(0.74, 0.8), J.S, 6.4, 4.4) + fgLimb(J.S, J.N, 3, 2.5) + fgLimb(J.N, J.Hd, 2.5, 2.6);
  return (J.twoLegs ? leg(J.K2, J.A2, J.F2, true) : '') + (J.twoArms ? arm(J.E2, J.W2, true) : '') + fgPath(torso, 'fgbd') +
    fgPath(fgCirc([J.Hd[0] - fk[0] * 0.7 + nk[0] * 0.7, J.Hd[1] - fk[1] * 0.7 + nk[1] * 0.7], 6), 'fgcl') + fgPath(fgLimb([J.Hd[0] + fk[0] * 1.3 + nk[0] * 0.4, J.Hd[1] + fk[1] * 1.3 + nk[1] * 0.4], [J.Hd[0] + fk[0] * 1.7 - nk[0] * 3, J.Hd[1] + fk[1] * 1.7 - nk[1] * 3], 4.7, 3.1), 'fgbd plain') +
    M('lats', fgLimb(T(0.38, -2.6), T(0.8, -2.6), 2.2, 3.7)) + M('upperback', fgLimb(T(0.76, -3.2), T(0.98, -1.7), 2.7, 2.4)) + M('lowback', fgLimb(T(0.12, -3.4), T(0.46, -2.7), 2, 2.1)) + M('chest', fgLimb(T(0.68, 4), T(0.9, 2.7), 2.9, 2.7)) + M('abs', fgLimb(T(0.16, 3.2), T(0.58, 3.4), 2, 2.4)) +
    leg(J.K, J.A, J.F, false) + arm(J.E, J.W, false);
}
function fgBodyFront(J, mus, k) {
  const M = (id, d) => { const i = mus.indexOf(id); return i < 0 ? '' : fgPath(d, 'fgmus' + (i ? ' sec' : ''), ' style="opacity:' + fg2(i ? 0.38 + 0.2 * k : 0.62 + 0.38 * k) + '"'); };
  const z = [0, 0], both = f => f('', 1) + f('2', -1), cx = J.cx, sy = J.S[1], hy = J.H[1], h = hy - sy, L = t => sy + h * t;
  const leg = s => { const H = J['H' + s], K = J['K' + s], A = J['A' + s]; return fgPath(fgLimb(H, K, 5.4, 3.8) + fgLimb(K, A, 3.6, 2.2) + fgSeg(K, A, z, 0.15, 0.5, 0, 0, 3.7, 2.8), 'fgbd') + fgPath(fgLimb([A[0], A[1] + 1.6], [A[0], A[1] + 2.1], 2.5, 3.1), 'fgcl') + fgPath(fgLimb(H, fgMid(H, K, 0.44, z, 0), 5.9, 5.2), 'fgcl') +
      M('quads', fgSeg(H, K, z, 0.26, 0.86, 0, 0, 3.5, 2.5)) + M('groin', fgSeg([H[0] * 0.8 + cx * 0.2, H[1] + 1], K, z, 0.08, 0.72, 0, 0, 2.8, 1.9)); };
  const arm = (s, sd) => { const S = J['S' + s], E = J['E' + s], W = J['W' + s], u = fgDirTo(E, W); return fgPath(fgLimb(S, E, 3.9, 2.7) + fgLimb(E, W, 2.7, 1.8) + fgLimb(W, [W[0] + u[0] * 1.6, W[1] + u[1] * 1.6], 2.2, 2), 'fgbd') +
      M('biceps', fgSeg(S, E, z, 0.36, 0.86, 0, 0, 2.6, 2)) + M('delts', fgLimb([S[0] + sd * 0.3, S[1] - 0.2], fgMid(S, E, 0.3, z, 0), 3.9, 2.8)) + M('reardelts', fgLimb([S[0] + sd * 0.3, S[1] - 0.2], fgMid(S, E, 0.3, z, 0), 3.9, 2.8)); };
  const w = (x, t) => [cx + x, L(t)], torso = 'M' + fgQ(w(-4, -0.1)) + 'Q' + fgQ(w(-9, -0.08)) + ' ' + fgQ(w(-11, 0.1)) + 'Q' + fgQ(w(-11.6, 0.34)) + ' ' + fgQ(w(-9, 0.62)) + 'Q' + fgQ(w(-8.4, 0.8)) + ' ' + fgQ(w(-10.4, 1.06)) + 'L' + fgQ(w(10.4, 1.06)) + 'Q' + fgQ(w(8.4, 0.8)) + ' ' + fgQ(w(9, 0.62)) + 'Q' + fgQ(w(11.6, 0.34)) + ' ' + fgQ(w(11, 0.1)) + 'Q' + fgQ(w(9, -0.08)) + ' ' + fgQ(w(4, -0.1)) + 'Z';
  const pec = sd => 'M' + fgQ(w(sd * 0.7, 0.1)) + 'Q' + fgQ(w(sd * 6, 0.02)) + ' ' + fgQ(w(sd * 9.6, 0.15)) + 'Q' + fgQ(w(sd * 9, 0.38)) + ' ' + fgQ(w(sd * 4.6, 0.4)) + 'Q' + fgQ(w(sd * 1, 0.38)) + ' ' + fgQ(w(sd * 0.7, 0.1)) + 'Z';
  return both(leg) + fgPath(torso + fgLimb([cx, sy - 1], J.N, 3.2, 2.7) + fgLimb(J.N, J.Hd, 2.7, 2.7), 'fgbd') + fgPath(fgLimb(w(-6, 0.94), w(6, 0.94), 3.4, 3.4), 'fgcl') +
    fgPath(fgCirc([cx, J.Hd[1] - 0.8], 6), 'fgcl') + fgPath(fgLimb([cx, J.Hd[1] + 0.6], [cx, J.Hd[1] + 2.6], 5, 3.9), 'fgbd plain') + M('chest', pec(1) + pec(-1)) + M('abs', fgLimb(w(0, 0.5), w(0, 0.8), 3.6, 3.2)) + both(arm);
}
// equipment, drawn from a few shapes. Weights and handles (what you hold) take the accent color.
let fgBehind = ''; // plates of the frame being drawn
const EQ = {
  floor: x => '<path class="fgl" d="M-200 ' + FG.FLOOR + 'H400V190H-200Z"/><ellipse class="fgsd" cx="' + fg2(x) + '" cy="' + (FG.FLOOR + 1.2) + '" rx="24" ry="1.9"/>',
  mat: (x0, x1) => fgBox(x0, FG.FLOOR - 2.2, x1 - x0, 2.2, 1, 'fge fgfill'),
  bench: (x0, x1, top) => { const y = fgNum({ t: top }, 't', FG.FLOOR - 24); return fgBox(x0, y, x1 - x0, 4, 2, 'fge fgfill') + fgLine([[x0 + 6, y + 4], [x0 + 6, FG.FLOOR]], 2.4, 'fge') + fgLine([[x1 - 6, y + 4], [x1 - 6, FG.FLOOR]], 2.4, 'fge') + fgLine([[x0 + 2, FG.FLOOR], [x0 + 10, FG.FLOOR]], 2.4, 'fge') + fgLine([[x1 - 10, FG.FLOOR], [x1 - 2, FG.FLOOR]], 2.4, 'fge'); },
  // a pad of a machine or an adjustable bench: from point a, `len` long, pointing at `ang`
  pad: (a, len, ang, th) => { const b = fgAdd(a, len, ang); return fgLine([a, b], th || 4.4, 'fge fgpad'); },
  post: (x, y0, y1, w) => fgLine([[x, y0], [x, y1 == null ? FG.FLOOR : y1]], w || 3, 'fge'),
  bar: (a, b, w) => fgLine([a, b], w || 2.2, 'fge'),
  seat: (x0, x1, y) => fgBox(x0, y, x1 - x0, 3.6, 1.8, 'fge fgfill') + fgLine([[(x0 + x1) / 2, y + 3.6], [(x0 + x1) / 2, FG.FLOOR]], 3, 'fge'),
  roll: c => fgDot(c, 3.6, 'fge fgpad fgfill'),
  plate: c => { fgBehind += fgDot(c, 12.4, 'fgpl') + fgDot(c, 8.6, 'fgplr'); return fgDot(c, 2.1, 'fgpl'); }, // a 45 lb plate, seen from the end of the bar: the disc behind the body, the hub in front
  db: c => fgDot(c, 4.4, 'fgw fgfill'),                                        // a dumbbell, seen from its end
  dbSide: (c, ang) => { const a = fgAdd(c, 5.5, ang), b = fgAdd(c, -5.5, ang); return fgLine([a, b], 2, 'fgw') + fgDot(a, 3.2, 'fgw fgfill') + fgDot(b, 3.2, 'fgw fgfill'); },
  kb: c => fgDot([c[0], c[1] + 5], 5.6, 'fgw fgfill') + '<path class="fgw" stroke-width="1.8" d="M' + fgP([c[0] - 3.4, c[1] + 1]) + 'Q' + fgP([c[0], c[1] - 5]) + ' ' + fgP([c[0] + 3.4, c[1] + 1]) + '"/>',
  // a cable from a pulley to the hand, with what is clipped to it
  cable: (pul, to, att, ang) => fgDot(pul, 2.6, 'fge') + fgLine([pul, to], 0.9, 'fgc') + (att === 'rope' ? fgLine([to, fgAdd(to, 5, fgNum({ a: ang }, 'a', 200))], 1.8, 'fgw') : att === 'handle' ? fgDot(to, 3.4, 'fgw') : fgDot(to, 2.3, 'fgw fgfill')),
  stack: (x, top) => fgBox(x - 5, top, 10, FG.FLOOR - top, 2, 'fge') + fgBox(x - 3.4, FG.FLOOR - 34, 6.8, 30, 1, 'fge fgfill fgsoft')
};
// The smallest window that holds the whole rep, at the shape of the box it is shown in (`asp`, width over height), so a
// lying press and a standing curl both fill it.
const fgBoxes = {};
function fgViewBox(key, view, asp) {
  const id = key + ' ' + view + ' ' + asp; if (fgBoxes[id]) return fgBoxes[id];
  const v = fgViewOf(fgDef(key), view); let x0 = 999, x1 = -999, y0 = 999, y1 = -999;
  const add = (p, r) => { x0 = Math.min(x0, p[0] - r); x1 = Math.max(x1, p[0] + r); y0 = Math.min(y0, p[1] - r); y1 = Math.max(y1, p[1] + r); };
  for (let i = 0; i < 14; i++) { const pose = fgAt(v, i / 14).pose, J = v.view === 'front' ? fgFrontSolve(pose) : fgSolve(pose); add(J.Hd, 8);
    ['H', 'S', 'K', 'A', 'E', 'W', 'K2', 'A2', 'E2', 'W2'].forEach(j => { if (J[j]) add(J[j], /W/.test(j) ? 7 : 5); }); if (J.F) { add(J.F.toe, 2); add(J.F.heel, 2); add(J.F2.toe, 2); } }
  if (y1 > FG.FLOOR - 16) y1 = FG.FLOOR + 7; x0 -= 7; x1 += 7; y0 -= 4;
  let w = Math.max(x1 - x0, 84), h = Math.max(y1 - y0, 62); const cx = (x0 + x1) / 2; if (w / h < asp) w = h * asp; else h = w / asp;
  return (fgBoxes[id] = [cx - w / 2, y1 - h, w, h].map(fg2));
}
// one frame as SVG markup (without the outer <svg>): equipment behind, the body, equipment in front, then markers
function fgFrame(key, view, pos, marks, asp) {
  const def = fgDef(key); if (!def) return '';
  const v = fgViewOf(def, view), at = fgAt(v, pos), front = v.view === 'front', J = front ? fgFrontSolve(at.pose) : fgSolve(at.pose), mus = FIG_MUS[key] || FIG_MUS[FIG_ALIAS[key]] || [], R = fgViewBox(key, view, asp || FG_ASP)[2] * 0.03;
  fgBehind = ''; const eq = v.eq ? v.eq(J, at.pose) : {}, feet = front ? J.cx : (J.F.heel[0] + J.F.toe[0] + J.F2.heel[0] + J.F2.toe[0]) / 4;
  let h = EQ.floor((feet + J.M[0]) / 2) + (eq.back || '') + fgBehind + (front ? fgBodyFront(J, mus, at.k) : fgBodySide(J, mus, at.k, key === 'sx_calf')) + (eq.front || ''); // the calf stretch works the leg that is behind
  if (marks) (v.marks || []).forEach((m, i) => { if (fgNum(m, 'k', fgNum(v, 'still', 1)) !== at.rest) return; const c0 = typeof m.j === 'function' ? m.j(J) : J[m.j], c = [c0[0] + (m.dx || 0), c0[1] + (m.dy || 0)];
    h += fgDot(c, fg2(R), 'fgm' + (i ? ' more' : '')) + '<text class="fgmt' + (i ? ' more' : '') + '" style="font-size:' + fg2(R * 1.4) + 'px" x="' + fg2(c[0]) + '" y="' + fg2(c[1] + R * 0.5) + '" text-anchor="middle">' + (i + 1) + '</text>'; });
  return h;
}
const FG_ASP = 1.34; // the box's shape when nothing else is asked for (about 4 by 3)
const fgSVG = (key, view, pos, marks, label, asp) => '<svg class="figs" viewBox="' + fgViewBox(key, view, asp || FG_ASP).join(' ') + '" role="img" aria-label="' + esc(label || 'How the move looks') + '">' + fgFrame(key, view, pos, marks, asp) + '</svg>';

/* --- the player: pause or play, drag through the rep, side or front --- */
// Each player has an id (data-fid) and keeps its place in figSt across redraws, so a screen that is drawn again does
// not restart the rep. One timer redraws whatever players are on screen, and stops when there are none.
const figSt = {};
let figRaf = 0, figLast = 0;
const figStill = () => motionOf() === 'off'; // Off animations or the phone's reduce-motion setting: the key position, as a still
function figState(fid, key) {
  const def = fgDef(key), s = figSt[fid];
  if (s && s.key === key) return s;
  const view = def && !def.keys ? 'front' : 'side', v = def ? fgViewOf(def, view) : null;
  return (figSt[fid] = { key, view, t0: Date.now(), paused: figStill(), pos: v ? fgKeyPos(v) : 0, drag: false });
}
function figPos(s, v) { if (s.paused) return s.pos; const total = fgAt(v, 0).total * 1000; return ((Date.now() - s.t0) % total) / total; }
// every marker of the view is always listed and the ones on screen are lit, so the legend never changes height
function figLegend(v, rest) { return (v.marks || []).map((m, i) => '<span' + (fgNum(m, 'k', fgNum(v, 'still', 1)) === rest ? ' class="on"' : '') + '><b>' + (i + 1) + '</b> ' + esc(m.t[0].toUpperCase() + m.t.slice(1)) + '</span>').join(''); }
// The player's markup. `name` is read out for the picture.
function figHTML(key, fid, name) {
  const def = fgDef(key); if (!def) return '';
  const s = figState(fid, key), v = fgViewOf(def, s.view), pos = figPos(s, v), at = fgAt(v, pos), both = !!(def.keys && def.front);
  figKick();
  return '<div class="fig" data-fig="' + esc(key) + '" data-fid="' + esc(fid) + '" data-view="' + s.view + '">' +
    fgSVG(key, s.view, pos, true, name + ', ' + (v.view === 'front' ? 'front' : 'side') + ' view') +
    '<div class="figinfo"><b class="figphase" aria-live="off">' + esc(at.label) + '</b><div class="figlegend" aria-live="off">' + figLegend(v, at.rest) + '</div></div>' +
    '<div class="figbar"><button type="button" class="figplay" data-a="fig-play" data-fid="' + esc(fid) + '" aria-label="' + (s.paused ? 'Play' : 'Pause') + '" aria-pressed="' + !s.paused + '">' + (s.paused ? '▶' : '❚❚') + '</button>' +
    '<input type="range" class="figscrub" min="0" max="1000" step="1" value="' + Math.round(pos * 1000) + '" data-fid="' + esc(fid) + '" aria-label="Drag through the rep">' +
    (both ? '<button type="button" class="small figview" data-a="fig-view" data-fid="' + esc(fid) + '" aria-pressed="' + (s.view === 'front') + '">' + (s.view === 'front' ? 'Side view' : 'Front view') + '</button>' : '') + '</div></div>';
}
// The live screen's picture (version 45): what the move works and its cues on the left, with `under` below them, and the
// figure on the right. A tap on the figure opens "How to", where it can be paused, dragged and turned.
const figMus = key => (FIG_MUS[key] || FIG_MUS[FIG_ALIAS[key]] || []).slice(0, 2).map(m => FIG_MUS_NAME[m]).join(', ');
const FG_STAGE = 1.15; // the shape of the live screen's picture box, width over height
function figStageHTML(key, fid, name, under) {
  const def = fgDef(key); if (!def) return '';
  const s = figState(fid, key), v = fgViewOf(def, s.view), pos = figPos(s, v), at = fgAt(v, pos), pic = fgSVG(key, s.view, pos, true, name + ', ' + (v.view === 'front' ? 'front' : 'side') + ' view', FG_STAGE);
  figKick();
  return '<div class="fig stage" data-fig="' + esc(key) + '" data-fid="' + esc(fid) + '" data-view="' + s.view + '" data-asp="' + FG_STAGE + '"><div class="figside"><b class="figmus">' + esc(figMus(key)) + '</b>' +
    '<div class="figlegend" aria-live="off">' + figLegend(v, at.rest) + '</div>' + (under ? '<div class="figunder">' + under + '</div>' : '') + '</div>' +
    (GUIDE[key] ? '<button type="button" class="figtap" data-a="wm-howto" data-k="' + key + '" aria-label="How to do it: ' + esc(name) + '">' + pic + '</button>' : '<div class="figtap">' + pic + '</div>') + '</div>';
}
// a small still of a move, for lists
function fgThumb(key, asp) { const def = fgDef(key); if (!def) return ''; const view = def.keys || def.gen ? 'side' : 'front'; return fgSVG(key, view, fgKeyPos(fgViewOf(def, view)), false, '', asp || 1.25).replace('role="img" aria-label="How the move looks"', 'aria-hidden="true"'); }
function figPaint(el) { // bring one player on screen up to date, in place
  const s = figSt[el.dataset.fid], def = s && fgDef(s.key); if (!def) return;
  const v = fgViewOf(def, s.view), pos = figPos(s, v), at = fgAt(v, pos), svg = el.querySelector('.figs'), ph = el.querySelector('.figphase'), lg = el.querySelector('.figlegend'), sc = el.querySelector('.figscrub');
  const asp = Number(el.dataset.asp) || FG_ASP;
  if (svg) { const box = fgViewBox(s.key, s.view, asp).join(' '); if (svg.getAttribute('viewBox') !== box) svg.setAttribute('viewBox', box); svg.innerHTML = fgFrame(s.key, s.view, pos, true, asp); }
  if (ph && ph.textContent !== at.label) ph.textContent = at.label;
  if (lg) { const t = figLegend(v, at.rest); if (lg.dataset.t !== t) { lg.dataset.t = t; lg.innerHTML = t; } }
  if (sc && !s.drag) sc.value = String(Math.round(pos * 1000));
}
function figTick() {
  figRaf = 0; const els = document.querySelectorAll('.fig[data-fid]'); if (!els.length) return; // nothing to play: the timer stops
  const now = Date.now(); let moving = false;
  els.forEach(el => { const s = figSt[el.dataset.fid]; if (!s || s.paused || document.hidden) return; moving = true; if (now - figLast >= 33) figPaint(el); });
  if (now - figLast >= 33) figLast = now;
  if (moving) figRaf = requestAnimationFrame(figTick);
}
function figKick() { if (!figRaf) figRaf = requestAnimationFrame(figTick); }
function figRedraw(fid) { document.querySelectorAll('.fig[data-fid="' + fid + '"]').forEach(el => { const s = figSt[fid], b = el.querySelector('.figplay'), vb = el.querySelector('.figview'); el.dataset.view = s.view; figPaint(el);
  if (b) { b.textContent = s.paused ? '▶' : '❚❚'; b.setAttribute('aria-label', s.paused ? 'Play' : 'Pause'); b.setAttribute('aria-pressed', String(!s.paused)); }
  if (vb) { vb.textContent = s.view === 'front' ? 'Side view' : 'Front view'; vb.setAttribute('aria-pressed', String(s.view === 'front')); } }); figKick(); }
ACT['fig-play'] = el => { const s = figSt[el.dataset.fid]; if (!s) return; const def = fgDef(s.key), v = fgViewOf(def, s.view);
  if (s.paused) { s.t0 = Date.now() - s.pos * fgAt(v, 0).total * 1000; s.paused = false; } else { s.pos = figPos(s, v); s.paused = true; }
  figRedraw(el.dataset.fid); };
ACT['fig-view'] = el => { const s = figSt[el.dataset.fid]; if (!s) return; const def = fgDef(s.key); if (!(def.keys && def.front)) return;
  s.view = s.view === 'front' ? 'side' : 'front'; const v = fgViewOf(def, s.view); if (s.paused) s.pos = fgKeyPos(v); else s.t0 = Date.now();
  figRedraw(el.dataset.fid); };
// dragging the slider pauses the rep and shows the frame under the thumb
document.addEventListener('input', e => { const el = e.target; if (!el.classList || !el.classList.contains('figscrub')) return; const s = figSt[el.dataset.fid]; if (!s) return;
  s.paused = true; s.drag = true; s.pos = clamp(Number(el.value) / 1000, 0, 0.9999); figRedraw(el.dataset.fid); s.drag = false; });
document.addEventListener('visibilitychange', () => { if (!document.hidden) figKick(); }); // the timer stops while the page is hidden
