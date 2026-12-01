import * as THREE from 'three';
import { LAYOUT, DUR, STEPS, STEP_INDEX as S, WALK_SPEED, STRIDE_RATE, MAX_ACTIVE_LOTS, lerp } from '../config.js';
import { findPath, pathLength } from './nav.js';
import { poseFor, place, CARRY_AT } from '../scene/cast.js';
import { C, LOT_HUES } from '../core/palette.js';

/**
 * The lot flow as a discrete-event toy. Lots move through STEPS; three MH and
 * one operator pick tasks off shared queues and run them as action lists
 * (walk / work / wait / do). Pull order for an idle MH: unload the Ricmar,
 * then outbound (N2 → Check Map → Visual/QA → Die Bank), then withdraw new
 * lots, so finished work never stalls behind new work.
 */
const tmp = new THREE.Vector3();
const angleTo = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createSim({ cast, room, buildLotMesh, scene }) {
  const L = LAYOUT;
  const slots = room.slots;
  const lots = [];
  let nextN = 1;
  let time = 0;

  // ---- stations
  const occ = (n) => new Array(n).fill(null);
  const shelf = occ(slots.shelf.length);
  const rack = occ(slots.rack.length);
  const n2 = occ(slots.n2.length);
  const staging = occ(slots.ricmarIn.length); // Ricmar input table
  const ricmar = { lot: null, t: 0, reservedBy: null };
  const testers = L.testers.map((t, i) => ({ i, lot: null, t: 0, reserved: false, state: 'idle' }));
  const bankQueue = []; // lots added while the shelves are full

  const takeSlot = (arr, lot) => {
    const k = arr.indexOf(null);
    if (k >= 0) arr[k] = lot;
    return k;
  };
  const freeSlot = (arr, lot) => {
    const k = arr.indexOf(lot);
    if (k >= 0) arr[k] = null;
  };

  // ---- actors
  const mkActor = (p, role, name, color, home, homeFace) => ({
    p,
    role,
    name,
    color,
    home,
    homeFace,
    pos: [...home],
    heading: homeFace,
    actions: [],
    cur: null,
    task: null,
    label: 'ว่าง · Idle',
    phase: 0,
    carry: null,
    pose: 'idle',
    poseP: 0,
    busyTime: 0,
  });
  const mhs = cast.mh.map((p, i) => mkActor(p, 'MH', p.look.name, p.look.cap, L.desks[i].stand, 0));
  mhs.forEach((a, i) => (a.desk = i));
  const op = mkActor(cast.op, 'OP', 'Operator', C.n7, L.operatorHome, Math.PI);
  const actors = [...mhs, op];

  // ---- lots
  function setHolder(lot, holder) {
    lot.holder = holder;
  }
  function addLot(type) {
    const active = lots.filter((l) => l.state !== 'done').length;
    if (active >= MAX_ACTIVE_LOTS) return null;
    const n = nextN++;
    const hue = LOT_HUES[(n - 1) % LOT_HUES.length];
    const lot = {
      n,
      name: `Lot ${n}`,
      type: type ?? (Math.random() < 0.5 ? 'STD' : 'CSP'),
      hue,
      color: C[hue],
      state: 'bank',
      step: S.withdraw,
      frac: 0,
      claimed: false,
      who: null,
      tester: null,
      t0: time,
      mesh: buildLotMesh(scene, C[hue]),
      holder: null,
    };
    const k = takeSlot(shelf, lot);
    if (k >= 0) setHolder(lot, { slot: slots.shelf[k] });
    else {
      setHolder(lot, { slot: slots.shelf[slots.shelf.length - 1], hidden: true });
      bankQueue.push(lot);
    }
    lot.mesh.group.position.copy(lot.holder.slot);
    lot.mesh.group.visible = !lot.holder.hidden;
    lots.push(lot);
    return lot;
  }

  const progress = (lot) => (lot.state === 'done' ? 1 : Math.min(0.999, (lot.step + lot.frac) / STEPS.length));

  // ---- action builders
  const walk = (to, label, lot, step, f0, f1, face) => ({ k: 'walk', to, label, lot, step, f0, f1, face });
  const work = (dur, label, pose, lot, step, f0, f1, extra = {}) => ({ k: 'work', dur, label, pose, lot, step, f0, f1, ...extra });
  const wait = (until, label, lot) => ({ k: 'wait', until, label, lot });
  const act = (fn) => ({ k: 'do', fn });

  const carry = (a, lot) => {
    a.carry = lot;
    setHolder(lot, { actor: a });
  };
  const put = (a, lot, slot) => {
    if (a.carry === lot) a.carry = null;
    setHolder(lot, { slot });
  };
  const screen = (i, on) => (room.dyn.deskScreens[i].material = on ? room.dyn.screenMats.on : room.dyn.screenMats.off);

  function inbound(a, lot) {
    const desk = L.desks[a.desk];
    const pb = L.passBox;
    return [
      walk(pb.stand, 'เดินไป Die Bank', lot, S.withdraw, 0, 0.6, pb.face),
      act(() => {
        freeSlot(shelf, lot);
        put(a, lot, slots.passBox);
        refillShelf();
      }),
      work(DUR.pick, 'เบิกลอต · Withdraw', 'pick', lot, S.withdraw, 0.6, 0.8, { onEnd: () => carry(a, lot) }),
      walk(desk.stand, 'ถือลอตกลับสถานี', lot, S.withdraw, 0.8, 1, 0),
      act(() => {
        put(a, lot, slots.desk[a.desk]);
        screen(a.desk, true);
      }),
      work(DUR.lotCheck, 'รับลอต · Setup sheet + Ink map', 'desk', lot, S.lotcheck, 0, 0.85),
      act(() => {
        screen(a.desk, false);
        carry(a, lot);
      }),
      walk(L.ricmarIn.stand, 'วางลอตรอ Ricmar', lot, S.lotcheck, 0.85, 1, L.ricmarIn.face),
      work(DUR.place, 'วางลอตรอ Ricmar', 'pick', lot, S.lotcheck, 1, 1, {
        onEnd: () => {
          put(a, lot, slots.ricmarIn[staging.indexOf(lot)]);
          lot.state = 'ricmarQ';
          lot.claimed = false;
          lot.who = 'รอ Ricmar';
          lot.step = S.ricmar;
          lot.frac = 0;
        },
      }),
    ];
  }

  function loadRicmar(a, lot) {
    return [
      walk(L.ricmarIn.stand, 'ไปหยิบลอตเข้า Ricmar', lot, S.ricmar, 0, 0, L.ricmarIn.face),
      work(DUR.pick, 'หยิบลอตเข้า Ricmar', 'pick', lot, S.ricmar, 0, 0, {
        onEnd: () => {
          freeSlot(staging, lot);
          carry(a, lot);
        },
      }),
      walk(L.ricmar.stand, 'ไป Ricmar', lot, S.ricmar, 0, 0, L.ricmar.face),
      work(DUR.ricmarLoad, 'โหลด Ricmar', 'pick', lot, S.ricmar, 0, 0.05, {
        onEnd: () => {
          put(a, lot, slots.ricmar);
          ricmar.lot = lot;
          ricmar.t = 0;
          ricmar.reservedBy = null;
          lot.state = 'ricmar';
          lot.claimed = false;
          lot.who = 'Ricmar';
          lot.step = S.ricmar;
          lot.frac = 0.05;
        },
      }),
    ];
  }

  function putaway(a, lot) {
    const k = rack.indexOf(lot);
    return [
      walk(L.ricmar.stand, 'ไปถอดลอตจาก Ricmar', lot, S.ricmar, 1, 1, L.ricmar.face),
      work(DUR.pick, 'ถอดลอตจาก Ricmar', 'pick', lot, S.rack, 0, 0.05, {
        onEnd: () => {
          carry(a, lot);
          ricmar.lot = null;
        },
      }),
      walk(L.rack.stand, 'เก็บเข้า Rack', lot, S.rack, 0.05, 0.1, L.rack.face),
      work(DUR.place, 'เก็บเข้า Rack', 'pick', lot, S.rack, 0.1, 0.12, {
        onEnd: () => {
          put(a, lot, slots.rack[k]);
          lot.state = 'rack';
          lot.claimed = false;
          lot.who = 'Rack';
        },
      }),
    ];
  }

  function outbound(a, lot) {
    const desk = L.desks[a.desk];
    const std = lot.type === 'STD';
    const fin = std ? L.visual : L.qa;
    return [
      walk(L.n2.stand, 'ไปรับลอตจาก N2', lot, S.n2, 0.2, 0.85, L.n2.face),
      work(DUR.pick, 'หยิบลอตจาก N2', 'pick', lot, S.n2, 0.85, 1, {
        onEnd: () => {
          freeSlot(n2, lot);
          carry(a, lot);
        },
      }),
      walk(desk.stand, 'ถือลอตกลับสถานี', lot, S.checkmap, 0, 0.12, 0),
      act(() => {
        put(a, lot, slots.desk[a.desk]);
        screen(a.desk, true);
      }),
      work(DUR.checkMap, 'Check Map · IGS/Camstar/TS', 'desk', lot, S.checkmap, 0.12, 1),
      act(() => {
        screen(a.desk, false);
        carry(a, lot);
      }),
      walk(fin.stand, std ? 'ไป Visual' : 'ไป QA', lot, S.final, 0, 0.3, fin.face),
      act(() => put(a, lot, std ? slots.visual : slots.qa)),
      work(std ? DUR.visual : DUR.qa, std ? 'Visual Inspection' : 'ส่ง QA ตรวจ', std ? 'look' : 'idle', lot, S.final, 0.3, 1, {
        onEnd: () => carry(a, lot),
      }),
      walk(L.passBox.stand, 'คืนลอต Die Bank', lot, S.return, 0, 0.85, L.passBox.face),
      work(DUR.place, 'คืนลอต Die Bank', 'pick', lot, S.return, 0.85, 1, {
        onEnd: () => {
          put(a, lot, slots.passBox);
          finish(lot);
        },
      }),
    ];
  }

  function toTester(a, lot, tester) {
    const T = L.testers[tester.i];
    return [
      walk(L.rack.stand, 'ไปรับลอตจาก Rack', lot, S.toTester, 0, 0.3, L.rack.face),
      work(DUR.pick, 'หยิบลอตจาก Rack', 'pick', lot, S.toTester, 0.3, 0.4, {
        onEnd: () => {
          freeSlot(rack, lot);
          carry(a, lot);
        },
      }),
      walk(T.stand, `ส่งเข้า Tester ${tester.i + 1}`, lot, S.toTester, 0.4, 0.85, T.face),
      work(DUR.testerLoad, 'โหลดเข้าเครื่อง', 'pick', lot, S.toTester, 0.85, 1, {
        onEnd: () => {
          put(a, lot, slots.tester[tester.i]);
          tester.lot = lot;
          tester.t = 0;
          tester.reserved = false;
          lot.state = 'sort';
          lot.claimed = false;
          lot.who = `Tester ${tester.i + 1}`;
          lot.step = S.sort;
          lot.frac = 0;
        },
      }),
    ];
  }

  function toN2(a, lot, tester) {
    const T = L.testers[tester.i];
    const k = n2.indexOf(lot);
    return [
      walk(T.stand, 'ไปรับลอตเทสเสร็จ', lot, S.toN2, 0, 0.2, T.face),
      work(DUR.testerLoad, 'ถอดลอตจากเครื่อง', 'pick', lot, S.toN2, 0.2, 0.3, {
        onEnd: () => {
          carry(a, lot);
          tester.lot = null;
        },
      }),
      walk(L.n2.stand, 'ส่งลอตเข้า N2', lot, S.toN2, 0.3, 0.9, L.n2.face),
      work(DUR.place, 'ส่งลอตเข้า N2', 'pick', lot, S.toN2, 0.9, 1, {
        onEnd: () => {
          put(a, lot, slots.n2[k]);
          lot.state = 'n2';
          lot.claimed = false;
          lot.who = 'N2';
          lot.step = S.n2;
          lot.frac = 0;
        },
      }),
    ];
  }

  function finish(lot) {
    lot.state = 'done';
    lot.step = STEPS.length;
    lot.frac = 0;
    lot.who = 'Die Bank';
    lot.tDone = time;
    lot.claimed = false;
    // Slide back through the pass box into the bank, then go.
    setHolder(lot, { slot: slots.passBox.clone().setX(slots.passBox.x - 0.9), fade: true });
  }

  function refillShelf() {
    while (bankQueue.length && shelf.includes(null)) {
      const lot = bankQueue.shift();
      const k = takeSlot(shelf, lot);
      setHolder(lot, { slot: slots.shelf[k] });
      lot.mesh.group.visible = true;
      lot.mesh.group.position.copy(slots.shelf[k]);
    }
  }

  // ---- dispatch
  function claim(a, lot, state, actions) {
    lot.claimed = true;
    lot.state = state;
    lot.who = a.name;
    a.task = lot;
    a.actions = actions;
    a.cur = null;
  }
  const oldest = (state) => lots.filter((l) => l.state === state && !l.claimed).sort((x, y) => x.n - y.n)[0];

  function dispatch() {
    for (const a of mhs) {
      if (a.task) continue;
      let lot;
      // Slots downstream are reserved at claim time, so nobody ever stands
      // holding a lot waiting for space (that is how three MH deadlock).
      if ((lot = oldest('ricmarDone')) && rack.includes(null)) {
        takeSlot(rack, lot);
        claim(a, lot, 'putaway', putaway(a, lot));
      } else if (!ricmar.lot && !ricmar.reservedBy && (lot = oldest('ricmarQ'))) {
        ricmar.reservedBy = a;
        claim(a, lot, 'loadRicmar', loadRicmar(a, lot));
      } else if ((lot = oldest('n2'))) claim(a, lot, 'outbound', outbound(a, lot));
      else if (staging.includes(null) && (lot = lots.filter((l) => l.state === 'bank' && !l.claimed && !l.holder.hidden).sort((x, y) => x.n - y.n)[0])) {
        takeSlot(staging, lot);
        claim(a, lot, 'inbound', inbound(a, lot));
      }
    }
    if (!op.task) {
      const done = testers.find((t) => t.lot && t.state === 'done' && !t.lot.claimed);
      const free = testers.find((t) => !t.lot && !t.reserved);
      let lot;
      if (done && n2.includes(null)) {
        takeSlot(n2, done.lot);
        claim(op, done.lot, 'toN2', toN2(op, done.lot, done));
      }
      else if (free && (lot = oldest('rack'))) {
        free.reserved = true;
        claim(op, lot, 'toTester', toTester(op, lot, free));
      }
    }
  }

  // ---- action runner
  function startAction(a, ac) {
    if (ac.k === 'walk') {
      ac.path = findPath(a.pos, ac.to);
      ac.len = Math.max(0.001, pathLength(ac.path));
      ac.d = 0;
      ac.seg = 1;
    } else if (ac.k === 'work') ac.t = 0;
  }

  function stepActor(a, dt) {
    if (!a.cur) {
      if (!a.actions.length) {
        if (a.task) a.task = null;
        // Head home when free; a new task interrupts the walk.
        const away = Math.hypot(a.pos[0] - a.home[0], a.pos[1] - a.home[1]) > 0.05;
        if (away) {
          a.cur = walk(a.home, 'กลับจุดประจำ', null, 0, 0, 0, a.homeFace);
          a.cur.homing = true;
          startAction(a, a.cur);
        } else {
          a.label = 'ว่าง · Idle';
          a.pose = 'idle';
          a.heading = lerpAngle(a.heading, a.homeFace, dt * 6);
          return;
        }
      } else {
        a.cur = a.actions.shift();
        startAction(a, a.cur);
      }
    }
    const ac = a.cur;
    if (ac.homing && a.task) {
      a.cur = null;
      return;
    }
    if (ac.label) a.label = ac.label;
    if (!ac.homing) a.busyTime += dt;
    const prog = (p) => {
      if (ac.lot && ac.step != null && ac.f0 != null) {
        ac.lot.step = ac.step;
        ac.lot.frac = lerp(ac.f0, ac.f1, p);
      }
    };
    if (ac.k === 'do') {
      ac.fn();
      a.cur = null;
      return;
    }
    if (ac.k === 'wait') {
      a.pose = 'idle';
      if (ac.until()) a.cur = null;
      return;
    }
    if (ac.k === 'work') {
      ac.t += dt;
      a.pose = ac.pose;
      a.poseP = ac.t / ac.dur;
      if (ac.face != null) a.heading = lerpAngle(a.heading, ac.face, dt * 8);
      prog(Math.min(1, ac.t / ac.dur));
      if (ac.t >= ac.dur) {
        ac.onEnd?.();
        a.cur = null;
      }
      return;
    }
    // walk
    let move = WALK_SPEED * dt;
    while (move > 0 && ac.seg < ac.path.length) {
      const [tx, tz] = ac.path[ac.seg];
      const dx = tx - a.pos[0];
      const dz = tz - a.pos[1];
      const dist = Math.hypot(dx, dz);
      if (dist < 1e-4) {
        ac.seg++;
        continue;
      }
      const s = Math.min(move, dist);
      a.pos[0] += (dx / dist) * s;
      a.pos[1] += (dz / dist) * s;
      a.heading = lerpAngle(a.heading, Math.atan2(dx, dz), Math.min(1, dt * 12));
      a.phase += s * STRIDE_RATE;
      ac.d += s;
      move -= s;
      if (s === dist) ac.seg++;
    }
    a.pose = 'walk';
    prog(Math.min(1, ac.d / ac.len));
    if (ac.seg >= ac.path.length) {
      if (ac.face != null) a.heading = lerpAngle(a.heading, ac.face, 0.5);
      a.cur = null;
    }
  }

  function lerpAngle(a, b, k) {
    return a + wrap(b - a) * Math.min(1, k);
  }

  // ---- machines
  function stepMachines(dt) {
    if (ricmar.lot && ricmar.lot.state === 'ricmar') {
      ricmar.t += dt;
      ricmar.lot.frac = Math.min(1, 0.05 + (ricmar.t / DUR.ricmar) * 0.95);
      if (ricmar.t >= DUR.ricmar) {
        ricmar.lot.state = 'ricmarDone';
        ricmar.lot.mesh.setForm('foup');
        ricmar.lot.who = 'Ricmar (เสร็จ)';
      }
    }
    room.dyn.ricmar.set(!ricmar.lot ? 'idle' : ricmar.lot.state === 'ricmar' ? 'run' : 'done');
    for (const t of testers) {
      if (t.lot && t.lot.state === 'sort') {
        t.t += dt;
        t.lot.frac = Math.min(1, t.t / DUR.sort);
        if (t.t >= DUR.sort) {
          t.lot.state = 'sortDone';
          t.lot.who = `Tester ${t.i + 1} (เสร็จ)`;
        }
      }
      t.state = t.lot ? (t.lot.state === 'sort' ? 'run' : 'done') : t.reserved ? 'reserved' : 'idle';
      room.dyn.testers[t.i].set(t.state);
    }
  }

  function update(dt) {
    time += dt;
    stepMachines(dt);
    dispatch();
    for (const a of actors) stepActor(a, dt);
  }

  // ---- render-side sync (every frame, after update)
  const extraPeople = [
    { p: cast.qa, x: L.qa.stand[0] + 0.2, z: (L.qa.z0 + L.qa.z1) / 2 + 0.95, h: Math.PI, pose: 'idle' },
    { p: cast.clerk, x: -8.25, z: -4.0, h: Math.PI / 2, pose: 'idle' },
  ];
  function sync(realT, dt) {
    for (const a of actors) {
      place(a.p, a.pos[0], a.pos[1], a.heading);
      poseFor(a.p, a.pose, realT + a.p.group.id, { phase: a.phase, carry: !!a.carry, p: a.poseP });
    }
    for (const e of extraPeople) {
      place(e.p, e.x, e.z, e.h);
      poseFor(e.p, e.pose, realT * 0.8 + e.x);
    }
    const k = 1 - Math.exp(-dt * 12);
    for (const lot of lots) {
      const g = lot.mesh.group;
      if (!g.visible) continue;
      const h = lot.holder;
      if (h.actor) {
        h.actor.p.group.updateMatrixWorld();
        tmp.copy(CARRY_AT).applyMatrix4(h.actor.p.group.matrixWorld);
        g.position.copy(tmp);
        g.rotation.y = h.actor.heading;
      } else {
        g.position.lerp(h.slot, k);
        g.rotation.y *= 1 - k;
        if (h.fade && g.position.distanceTo(h.slot) < 0.05) {
          g.visible = false;
          lot.mesh.dispose();
        }
      }
    }
  }

  function reset() {
    for (const l of lots) l.mesh.dispose();
    lots.length = 0;
    bankQueue.length = 0;
    shelf.fill(null);
    rack.fill(null);
    n2.fill(null);
    staging.fill(null);
    Object.assign(ricmar, { lot: null, t: 0, reservedBy: null });
    for (const t of testers) Object.assign(t, { lot: null, t: 0, reserved: false, state: 'idle' });
    for (const a of actors) Object.assign(a, { pos: [...a.home], heading: a.homeFace, actions: [], cur: null, task: null, carry: null, label: 'ว่าง · Idle', pose: 'idle', busyTime: 0 });
    for (let i = 0; i < 3; i++) screen(i, false);
    nextN = 1;
    time = 0;
  }

  return { lots, actors, mhs, op, testers, ricmar, addLot, update, sync, reset, progress, get time() { return time; } };
}
