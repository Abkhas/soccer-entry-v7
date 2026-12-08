// Team brains. Each tick they publish an intent on p.ai; world.js executes it.
import { FIELD, PHYS } from './config.js';
import { clamp, dist, norm } from './util.js';

const GOAL_Y = FIELD.h / 2;
const attackX = (team) => (team === 0 ? FIELD.w : 0);
const ownX = (team) => (team === 0 ? 0 : FIELD.w);

function blank() {
  return { mx: 0, my: 0, sprint: false, shoot: 0, aim: null, pass: false, trick: null, tackle: false };
}

export function updateAI(state) {
  const b = state.ball;
  for (const team of [0, 1]) {
    const mates = state.players.filter((p) => p.team === team);
    const outs = mates.filter((p) => p.role === 'out');
    const opp = state.players.filter((p) => p.team !== team);
    const carrier = b.owner;
    const weHave = !!carrier && carrier.team === team;
    const theyHave = !!carrier && carrier.team !== team;
    const gx = attackX(team);
    const ox = ownX(team);

    // Which of our outfielders is closest to the ball (for pressing / loose balls)?
    let chaser = null;
    let chaserD = 1e9;
    for (const p of outs) {
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < chaserD) {
        chaserD = d;
        chaser = p;
      }
    }
    const oppCarrier = theyHave ? carrier : null;

    for (const p of outs) {
      if (state.players[state.controlled] === p) continue;
      p.ai = p.ai && typeof p.ai === 'object' ? p.ai : blank();
      const ai = p.ai;
      Object.assign(ai, blank());
      if (p.stun > 0) continue;

      if (weHave && carrier === p) {
        planCarrier(state, p, ai, team, gx, opp, outs, mates);
      } else if (weHave) {
        planSupport(state, p, ai, team, gx, carrier, opp);
      } else if (oppCarrier) {
        planDefend(state, p, ai, team, ox, oppCarrier, opp, chaser === p);
      } else {
        // Loose ball: nearest chases, partner holds a screening position.
        if (p === chaser) {
          const d = norm(b.x - p.x, b.y - p.y);
          ai.mx = d.x;
          ai.my = d.y;
          ai.sprint = p.stamina > 22;
        } else {
          const guardX = clamp((p.x + b.x) / 2, 6, FIELD.w - 6);
          const guardY = clamp(GOAL_Y + (p.y < GOAL_Y ? -9 : 9), 4, FIELD.h - 4);
          const d = norm(guardX - p.x, guardY - p.y);
          ai.mx = d.x * 0.85;
          ai.my = d.y * 0.85;
        }
      }
    }

    // Keeper: hold a line, shuffle across, come out for a loose ball in the box.
    const gk = mates.find((p) => p.role === 'gk');
    if (gk && gk.stun <= 0) {
      gk.ai = blank();
      const home = team === 0 ? 2.6 : FIELD.w - 2.6;
      const trackY = clamp(b.y, GOAL_Y - 4.2, GOAL_Y + 4.2);
      let tx = home;
      let ty = trackY;
      if (b.owner && b.owner.team !== team && Math.abs(b.owner.x - ox) < 13) {
        tx = team === 0 ? 4.2 : FIELD.w - 4.2;
        ty = clamp(b.owner.y, GOAL_Y - 3.6, GOAL_Y + 3.6);
      }
      const d = norm(tx - gk.x, ty - gk.y);
      gk.ai.mx = d.x * 0.75;
      gk.ai.my = d.y * 0.75;
    }
  }
}

function planCarrier(state, p, ai, team, gx, opp, outs, mates) {
  const b = state.ball;
  const goal = { x: gx, y: GOAL_Y };
  const dGoal = dist(p.x, p.y, goal.x, goal.y);
  let nearest = null;
  let nd = 1e9;
  for (const o of opp) {
    if (o.role === 'gk') continue;
    const d = dist(p.x, p.y, o.x, o.y);
    if (d < nd) {
      nd = d;
      nearest = o;
    }
  }
  const towardsGoal = norm(goal.x - p.x, goal.y - p.y);
  const angleOk = dGoal > 4.5;
  const power = clamp(0.4 + (dGoal / 32) * 0.6, 0.35, 0.98);

  if (dGoal < 22 && angleOk && p.kickCd <= 0) {
    ai.shoot = power;
    const side = state.rand() < 0.5 ? -1 : 1;
    ai.aim = { x: gx, y: GOAL_Y + side * (1.4 + state.rand() * 2.6) };
    return;
  }

  // Under pressure: slip a pass to the open partner, or try a trick.
  if (nearest && nd < 3.0) {
    const mate = outs.find((q) => q !== p);
    if (mate && state.rand() < 0.1) {
      ai.pass = true;
      return;
    }
    if (state.rand() < 0.055 && p.trickCd) {
      const ready = ['nutmeg', 'stepover', 'rainbow'].filter((k) => p.trickCd[k] <= 0 && p.stamina > 26);
      if (ready.length) {
        ai.trick = ready[Math.floor(state.rand() * ready.length)];
        return;
      }
    }
  }
  if (nearest && nd < 1.55 && p.tackleCd <= 0) {
    // no-op: carriers do not tackle; keeps them from freezing
  }

  // Dribble: head for goal, bend away from the nearest defender.
  let mx = towardsGoal.x;
  let my = towardsGoal.y;
  if (nearest && nd < 6) {
    const away = norm(p.x - nearest.x, p.y - nearest.y);
    const w = (6 - nd) / 6;
    mx += away.x * 0.9 * w;
    my += away.y * 0.9 * w;
  }
  // Stay off the touchline when carrying.
  if (p.y < 4) my += 0.7;
  if (p.y > FIELD.h - 4) my -= 0.7;
  const n = norm(mx, my);
  ai.mx = n.x;
  ai.my = n.y;
  ai.sprint = p.stamina > 30 && nd < 5.5;
}

function planSupport(state, p, ai, team, gx, carrier, opp) {
  const b = state.ball;
  // Run ahead of the ball, on the opposite channel to the carrier.
  const ahead = 8 + Math.max(0, carrier.x - b.x) * 0.15;
  const side = carrier.y < GOAL_Y ? 1 : -1;
  let tx = clamp(carrier.x + (team === 0 ? 1 : -1) * ahead, 6, FIELD.w - 6);
  let ty = clamp(GOAL_Y + side * 8.5, 4.5, FIELD.h - 4.5);
  // If a defender is sitting on us, drift wider.
  let nearest = null;
  let nd = 1e9;
  for (const o of opp) {
    if (o.role === 'gk') continue;
    const d = dist(p.x, p.y, o.x, o.y);
    if (d < nd) {
      nd = d;
      nearest = o;
    }
  }
  if (nearest && nd < 3) {
    const away = norm(p.x - nearest.x, p.y - nearest.y);
    tx += away.x * 3;
    ty += away.y * 3;
  }
  tx = clamp(tx, 3.5, FIELD.w - 3.5);
  ty = clamp(ty, 3.5, FIELD.h - 3.5);
  const d = norm(tx - p.x, ty - p.y);
  const far = dist(p.x, p.y, tx, ty);
  ai.mx = far > 1.2 ? d.x : 0;
  ai.my = far > 1.2 ? d.y : 0;
  ai.sprint = far > 7 && p.stamina > 32;
  // If the carrier is in trouble, offer a short outlet.
  if (dist(b.x, b.y, p.x, p.y) < 12 && state.rand() < 0.012) {
    // The carrier decides; support just gets open.
  }
}

function planDefend(state, p, ai, team, ox, carrier, opp, isChaser) {
  const b = state.ball;
  const goal = { x: ox, y: GOAL_Y };
  if (isChaser) {
    // Get goal-side of the carrier, then press.
    const toGoal = norm(goal.x - carrier.x, goal.y - carrier.y);
    const target = {
      x: carrier.x + toGoal.x * 0.75,
      y: carrier.y + toGoal.y * 0.75,
    };
    const d = norm(target.x - p.x, target.y - p.y);
    const gap = dist(p.x, p.y, carrier.x, carrier.y);
    ai.mx = d.x;
    ai.my = d.y;
    ai.sprint = p.stamina > 18 && gap > 3;
    if (gap < 1.55 && p.tackleCd <= 0) ai.tackle = true;
  } else {
    // Mark the other attacker, sitting between them and our goal.
    let mark = null;
    let md = 1e9;
    for (const o of opp) {
      if (o.role === 'gk' || o === carrier) continue;
      const d = dist(p.x, p.y, o.x, o.y);
      if (d < md) {
        md = d;
        mark = o;
      }
    }
    if (mark) {
      const toGoal = norm(goal.x - mark.x, goal.y - mark.y);
      const tx = mark.x + toGoal.x * 1.7;
      const ty = mark.y + toGoal.y * 1.7;
      const d = norm(tx - p.x, ty - p.y);
      const far = dist(p.x, p.y, tx, ty);
      ai.mx = far > 0.8 ? d.x : 0;
      ai.my = far > 0.8 ? d.y : 0;
      ai.sprint = far > 6 && p.stamina > 28;
    } else {
      const d = norm(goal.x + (team === 0 ? 8 : -8) - p.x, GOAL_Y - p.y);
      ai.mx = d.x * 0.7;
      ai.my = d.y * 0.7;
    }
    // Intercept a loose ball if it comes our way.
    if (!b.owner && dist(p.x, p.y, b.x, b.y) < 6.5 && p.stamina > 12) {
      const d = norm(b.x - p.x, b.y - p.y);
      ai.mx = d.x;
      ai.my = d.y;
      ai.sprint = true;
    }
  }
}
