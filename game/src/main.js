// LAST HAMMER — match flow. Menu of pictured modes, ten ends of
// sixteen stones, four shot calls, sweeping that bends the line,
// hammer advantage, star drills and a debrief with the cup.
import { SHEET, MATCH, WEIGHTS, TEAMS, iceForEnd, mulberry } from './config.js';
import { makeStone, launch, stepStones, anyMoving, distToButton, inHouse }
  from './stone-physics.js';
import { judgeDelivery, markGuards, scoreEnd, nextHammer, endStory,
         freeGuardViolation, shotStone } from './rules-and-scoring.js';
import { broomTarget, weightFor, callAdvice, CALL_INFO } from './shot-calls.js';
import { SKIPS, planThrow, skipTaunt } from './ai-skip.js';
import { SweepControl, predictPath, weightVerdict }
  from './sweep-and-trajectory.js';
import { CameraDirector } from './camera-director.js';
import { GraniteAudio } from './audio-granite.js';
import { DRILLS, gradeDrill, debriefGrade, endTableRows }
  from './drills-and-debrief.js';
import { Renderer } from './gl-core.js';
import { drawArena, drawStone, drawTrail, drawSweeper, drawTrajectory,
         drawParticles, drawCup } from './arena-scene.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const rng = mulberry(parseInt(params.get('seed') || '7', 10));
const renderer = new Renderer($('gl'));
const camera = new CameraDirector();
const audio = new GraniteAudio();
const sweepCtl = new SweepControl();

const G = {
  mode: 'championship', ends: MATCH.championshipEnds,
  end: 1, score: [0, 0], hammer: 0, endScores: [],
  stones: [], stoneIndex: 0, phase: 'menu', // menu|aim|sliding|aiWait|endDone|debrief
  call: 'draw', aimZ: 0, curlDir: 1, weightTrim: 1,
  movingStone: null, aiPlan: null, aiTimer: 0, settleTimer: 0,
  particles: [], stats: { sweptStones: 0, takeouts: 0 },
  drillIndex: 0, banner: '', time: 0, shotScene: params.get('shot'),
  touched: false, removedThisThrow: [], preThrow: [],
};
const skip = SKIPS[2];

function ice() { return iceForEnd(G.end, G.ends); }
function turnTeam() {
  // hammer team throws stones 2,4,..16 — last stone of the end
  const first = 1 - G.hammer;
  return G.stoneIndex % 2 === 0 ? first : G.hammer;
}
function setBanner(text) { G.banner = text; $('banner').textContent = text; }
function setHint(html) { $('hint').innerHTML = html; }
function setSkip(text) { $('skipText').textContent = text; }

function refreshHud() {
  $('scoreYou').textContent = G.score[0];
  $('scoreRival').textContent = G.score[1];
  $('hamYou').className = 'hammerTag' + (G.hammer === 0 ? ' on' : '');
  $('hamRival').className = 'hammerTag' + (G.hammer === 1 ? ' on' : '');
  $('endLabel').textContent = G.mode === 'drills'
    ? `DRILL ${G.drillIndex + 1} / ${DRILLS.length}`
    : `END ${G.end} / ${G.ends}`;
  $('stoneLabel').textContent = `STONE ${Math.min(16, G.stoneIndex + 1)} / 16`;
  $('iceVal').textContent = ice().label;
  $('curlVal').textContent = G.curlDir > 0 ? 'IN-TURN →' : '← OUT-TURN';
  document.querySelectorAll('.call').forEach(el =>
    el.classList.toggle('sel', el.dataset.call === G.call));
  const target = broomTarget(G.call, G.stones, 0);
  const speed = weightFor(G.call, target, ice()) * G.weightTrim;
  const frac = Math.max(0, Math.min(1, (speed - 7) / 8.5));
  $('weightMark').style.left = `calc(${(frac * 100).toFixed(1)}% - 3px)`;
  $('weightLabel').textContent =
    `WEIGHT · ${WEIGHTS[G.call].label.replace(' WEIGHT', '')} ${speed.toFixed(1)}`;
}

function startMatch(mode) {
  G.mode = mode;
  G.ends = mode === 'club' ? MATCH.clubEnds : MATCH.championshipEnds;
  G.end = 1; G.score = [0, 0]; G.hammer = 0; G.endScores = [];
  G.stats = { sweptStones: 0, takeouts: 0 };
  G.drillIndex = 0;
  $('menu').classList.remove('on');
  $('debrief').classList.remove('on');
  if (mode === 'drills') startDrill(0); else startEnd();
}
function startEnd() {
  G.stones = []; G.stoneIndex = 0; G.phase = 'aim';
  G.call = 'draw'; G.weightTrim = 1;
  camera.frame('house');
  setBanner(G.end === G.ends
    ? 'FINAL END — HAMMER DECIDES THE CUP'
    : `END ${G.end} — ${G.hammer === 0 ? 'YOUR' : 'RIVAL'} HAMMER`);
  beginTurn();
}
function startDrill(i) {
  G.drillIndex = i;
  const drill = DRILLS[i];
  G.stones = drill.setup.map(s => makeStone(s.team, s.x, s.z));
  G.stoneIndex = 8; G.hammer = 0; G.phase = 'aim';
  G.call = drill.call; G.weightTrim = 1;
  camera.frame('house');
  setBanner(`DRILL — ${drill.name.toUpperCase()}`);
  setSkip(drill.goal + '. ★★★ for perfection.');
  refreshHud();
}
function beginTurn() {
  refreshHud();
  if (G.phase !== 'aim') return;
  const team = turnTeam();
  if (G.mode !== 'drills' && team === 1) {
    G.phase = 'aiWait'; G.aiTimer = 1.15;
    G.aiPlan = planThrow(G.stones, 1, G.stoneIndex, G.hammer, ice(), rng, skip);
    setSkip(skipTaunt(G.aiPlan.call, skip));
    setHint(`<b>${skip.name}</b> is reading the house…`);
    camera.frame('house');
  } else {
    const advice = callAdvice(G.call, G.stones, 0, G.stoneIndex, G.hammer);
    setSkip(advice);
    setHint('<b>Mouse</b> aims the broom · <b>Q/E</b> turn · <b>W/S</b> weight · ' +
            '<b>SPACE</b> throw · then <b>scrub mouse</b> to sweep and bend it home');
    camera.frame(G.stoneIndex < 2 ? 'aim' : 'house');
  }
}

function throwStone(team, speed, aimZ, curlDir, call) {
  const stone = makeStone(team, SHEET.hackX, 0);
  G.preThrow = G.stones.map(s => ({ s, x: s.x, z: s.z, live: s.live }));
  markGuards(G.stones);
  G.touched = false; G.removedThisThrow = [];
  launch(stone, speed, aimZ, curlDir);
  G.stones.push(stone);
  G.movingStone = stone;
  G.phase = 'sliding';
  G.throwCall = call;
  sweepCtl.reset();
  audio.ensure(); audio.release();
  setBanner(call === 'takeout' ? 'PEEL WEIGHT — GRANITE FLYING'
    : call === 'guard' ? 'GUARD GOING UP IN FRONT OF THE HOUSE'
    : call === 'freeze' ? 'FREEZE WEIGHT — ARRIVE DYING'
    : 'DRAW WEIGHT — SWEEP BENDS IT HOME');
  refreshHud();
}
function playerThrow() {
  if (G.phase !== 'aim') return;
  const target = broomTarget(G.call, G.stones, 0);
  const speed = weightFor(G.call, target, ice()) * G.weightTrim;
  throwStone(0, speed, G.aimZ, G.curlDir, G.call);
}
function aiThrow() {
  const p = G.aiPlan;
  throwStone(1, p.speed, p.aimZ, p.curlDir, p.call);
}

function settleThrow() {
  const stone = G.movingStone;
  const verdict = judgeDelivery(stone, G.touched);
  // free-guard zone: illegal peel restores the guard, pulls the shooter
  const removed = G.preThrow.filter(p => p.live && !p.s.live).map(p => p.s);
  if (freeGuardViolation(removed, stone, G.stoneIndex)) {
    for (const p of G.preThrow) { p.s.x = p.x; p.s.z = p.z; p.s.live = p.live; }
    stone.live = false;
    setBanner('FREE-GUARD ZONE — GUARD RESTORED, SHOOTER PULLED');
  } else if (verdict === 'hogged') {
    setBanner('HOGGED — NEVER CROSSED THE HOG LINE');
  } else if (G.throwCall === 'takeout' && removed.length) {
    G.stats.takeouts++;
    setBanner('TAKEOUT! GRANITE REMOVED FROM THE HOUSE');
    audio.cheer(false);
  } else if (inHouse(stone) && distToButton(stone) < 0.75) {
    setBanner('ON THE BUTTON — WHAT A DRAW');
    audio.cheer(false);
  }
  if (stone.swept > 0.45) G.stats.sweptStones++;
  G.movingStone = null;
  if (G.mode === 'drills') return finishDrill(stone);
  G.stoneIndex++;
  if (G.stoneIndex >= 16) return finishEnd();
  G.phase = 'aim';
  beginTurn();
}
function finishDrill(stone) {
  const drill = DRILLS[G.drillIndex];
  const grade = gradeDrill(drill, stone, G.stones);
  setBanner(`${'★'.repeat(grade.stars)}${'☆'.repeat(3 - grade.stars)} — ${grade.note.toUpperCase()}`);
  setHint(G.drillIndex + 1 < DRILLS.length
    ? 'Press <b>SPACE</b> for the next drill'
    : 'Drills done — press <b>SPACE</b> for the menu');
  G.phase = 'drillDone';
  refreshHud();
}
function finishEnd() {
  const result = scoreEnd(G.stones);
  if (result.team >= 0) G.score[result.team] += result.points;
  G.endScores.push({ ...result, hammer: G.hammer });
  G.hammer = nextHammer(result, G.hammer);
  setBanner(endStory(result, G.hammer, G.end, G.ends).toUpperCase());
  camera.frame('house');
  if (G.end >= G.ends) return showDebrief();
  G.phase = 'endDone';
  setHint(`End ${G.end} scored. Press <b>SPACE</b> for end ${G.end + 1} — ` +
          `${G.hammer === 0 ? 'you hold' : 'rival holds'} the hammer`);
  refreshHud();
}
function showDebrief() {
  G.phase = 'debrief';
  const grade = debriefGrade(G.score, G.ends, G.stats);
  $('debTitle').textContent = `END ${G.ends} — HAMMER FALLS`;
  $('debSub').textContent = grade.title;
  const rows = endTableRows(G.endScores);
  let html = '<tr><th>END</th>' + rows.map(r => `<th>${r.end}</th>`).join('') +
             '<th>TOTAL</th></tr>';
  html += '<tr><td>YOU</td>' + rows.map(r =>
    `<td class="you">${r.you || '·'}</td>`).join('') +
    `<td class="you">${G.score[0]}</td></tr>`;
  html += '<tr><td>RIVAL</td>' + rows.map(r =>
    `<td class="riv">${r.rival || '·'}</td>`).join('') +
    `<td class="riv">${G.score[1]}</td></tr>`;
  html += '<tr><td>🔨</td>' + rows.map(r =>
    `<td>${r.hammer === 0 ? 'YOU' : 'RIV'}</td>`).join('') + '<td></td></tr>';
  $('debTable').innerHTML = html;
  $('debGrade').innerHTML = `<b>${grade.title}.</b> ${grade.body}`;
  $('debrief').classList.add('on');
  setBanner('LAST STONE ON THE BUTTON — HAMMER TAKES THE CUP');
  setHint('Press <b>SPACE</b> to play again');
  camera.frame('debrief');
  audio.cheer(true);
  refreshHud();
}

function spawnSpray(x, z, force) {
  for (let i = 0; i < Math.min(26, 6 + force * 7); i++) {
    G.particles.push({
      x, y: 0.25, z,
      vx: (rng() - 0.3) * 2.4, vy: 1 + rng() * 2.2, vz: (rng() - 0.5) * 3,
      size: 0.05 + rng() * 0.09, life: 0.7 + rng() * 0.5,
    });
  }
}

// ---------- deterministic screenshot scenes (real game state) ----------
function placeStone(team, x, z) {
  const s = makeStone(team, x, z); G.stones.push(s); return s;
}
function setupShot(name) {
  G.mode = 'championship'; G.ends = 10;
  $('menu').classList.remove('on');
  $('debrief').classList.remove('on');
  if (name === 'cover') {
    G.end = 7; G.score = [4, 3]; G.hammer = 0; G.stoneIndex = 11;
    G.call = 'draw'; G.phase = 'sliding';
    placeStone(1, SHEET.teeX - 0.55, -0.75);
    placeStone(0, SHEET.teeX + 0.85, 0.95);
    placeStone(1, SHEET.teeX + 1.55, -1.35);
    placeStone(0, SHEET.teeX - 3.6, 0.55);          // centre guard
    placeStone(1, SHEET.teeX - 4.6, -1.15);         // corner guard
    const hero = placeStone(0, 8.3, -1.25);         // sliding, curling in
    hero.moving = true; hero.vx = 3.4; hero.vz = 0.55; hero.spin = 1;
    hero.swept = 0.95;
    hero.trail = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      hero.trail.push({ x: 1.6 + t * 6.7, z: -2.55 + t * t * 1.3,
                        heat: 0.35 + t * 0.65 });
    }
    G.movingStone = hero;
    setBanner('SWEEP BENDS THE STONE — HAMMER TAKES THE BUTTON');
    setSkip('Skip calls DRAW around the centre guard — sweepers bend it in. ' +
            'Ice: worn, curling late. Mechanics live: physics, sweep, FGZ.');
    setHint('<b>Scrub mouse / hold S</b> — sweeping bends the line and carries ' +
            'the stone to the button');
    camera.frame('cover'); camera.snap();
  } else if (name === 'menu') {
    G.end = 1; G.score = [0, 0]; G.hammer = 0; G.stoneIndex = 0; G.phase = 'menu';
    placeStone(0, SHEET.teeX - 0.3, 0.35);
    placeStone(1, SHEET.teeX + 0.9, -0.8);
    placeStone(0, SHEET.teeX - 3.7, -0.4);
    const hero = placeStone(0, 8.6, 1.15);
    hero.moving = true; hero.vx = 3; hero.vz = -0.3; hero.swept = 0.8;
    hero.trail = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      hero.trail.push({ x: 3 + t * 5.6, z: 1.9 - t * t * 0.75, heat: 0.4 + t * 0.6 });
    }
    G.movingStone = hero;
    $('menu').classList.add('on');
    setBanner('SWEEP BENDS THE STONE — HAMMER TAKES THE BUTTON');
    setSkip('Championship, club night or star drills — pick your ice.');
    setHint('<b>Click a mode</b>, then TO THE ICE');
    camera.frame('menu'); camera.snap();
  } else if (name === 'takeout') {
    G.end = 9; G.score = [5, 5]; G.hammer = 1; G.stoneIndex = 13;
    G.call = 'takeout'; G.phase = 'sliding';
    placeStone(0, SHEET.teeX + 0.25, 0.45);          // shot stone, about to go
    placeStone(0, SHEET.teeX - 1.15, -1.25);
    placeStone(1, SHEET.teeX + 1.7, 1.5);
    placeStone(1, SHEET.teeX - 3.9, 0.9);
    const hero = placeStone(1, SHEET.teeX - 1.05, -0.15); // peel arriving
    hero.moving = true; hero.vx = 6.5; hero.vz = 0.4; hero.swept = 0.25;
    hero.trail = [];
    for (let i = 0; i <= 22; i++) {
      const t = i / 22;
      hero.trail.push({ x: 4.5 + t * 8.4, z: -0.75 + t * 0.6, heat: 0.12 });
    }
    G.movingStone = hero;
    spawnSpray(SHEET.teeX - 0.4, 0.15, 2.6);
    setBanner('TAKEOUT! PEEL WEIGHT REMOVES THE SHOT STONE');
    setSkip('Rival peels your shot stone in end 9 — tied 5–5, hammer theirs. ' +
            'Your last two stones must rebuild the house.');
    setHint('<b>Takeout</b> vs <b>draw</b>: both worth playing — the end rewards the plan');
    camera.frame('takeout'); camera.snap();
  } else if (name === 'debrief') {
    G.end = 10; G.score = [7, 5]; G.hammer = 0; G.stoneIndex = 15;
    G.endScores = [
      { team: 0, points: 2, hammer: 0 }, { team: 1, points: 1, hammer: 1 },
      { team: -1, points: 0, hammer: 0 }, { team: 0, points: 1, hammer: 0 },
      { team: 1, points: 2, hammer: 1 }, { team: 0, points: 2, hammer: 0 },
      { team: 1, points: 1, hammer: 1 }, { team: 0, points: 1, hammer: 0 },
      { team: 1, points: 1, hammer: 1 }, { team: 0, points: 1, hammer: 0 },
    ];
    G.stats = { sweptStones: 9, takeouts: 6 };
    placeStone(0, SHEET.teeX - 0.12, 0.1);           // last stone, button
    placeStone(1, SHEET.teeX + 1.05, -0.95);
    placeStone(0, SHEET.teeX - 3.8, 0.7);
    G.phase = 'debrief';
    showDebrief();
    camera.frame('debrief'); camera.snap();
  }
  refreshHud();
}

// ---------- input ----------
document.querySelectorAll('.call').forEach(el => {
  el.addEventListener('click', () => {
    G.call = el.dataset.call; G.weightTrim = 1;
    audio.ensure(); beginTurn(); refreshHud();
  });
});
document.querySelectorAll('.card').forEach(el => {
  el.addEventListener('click', () => {
    document.querySelectorAll('.card').forEach(c => c.classList.remove('sel'));
    el.classList.add('sel');
    G.mode = el.dataset.mode;
  });
});
$('startBtn').addEventListener('click', () => { audio.ensure(); startMatch(G.mode); });
$('throwBtn').addEventListener('click', () => playerThrow());
addEventListener('mousemove', e => {
  sweepCtl.mouseMoved(e.clientX);
  if (G.phase === 'aim') {
    G.aimZ = ((e.clientY / innerHeight) - 0.5) * -5.2;
  }
});
addEventListener('keydown', e => {
  if (e.code === 'KeyQ') G.curlDir = -1;
  if (e.code === 'KeyE') G.curlDir = 1;
  if (e.code === 'KeyW') G.weightTrim = Math.min(1.22, G.weightTrim + 0.02);
  if (e.code === 'KeyS' && G.phase === 'aim') {
    G.weightTrim = Math.max(0.8, G.weightTrim - 0.02);
  }
  if (e.code === 'KeyS') sweepCtl.holding = true;
  if (e.code === 'Space') {
    e.preventDefault();
    if (G.phase === 'aim') playerThrow();
    else if (G.phase === 'endDone') { G.end++; startEnd(); }
    else if (G.phase === 'drillDone') {
      if (G.drillIndex + 1 < DRILLS.length) startDrill(G.drillIndex + 1);
      else { G.phase = 'menu'; $('menu').classList.add('on'); }
    } else if (G.phase === 'debrief') {
      $('debrief').classList.remove('on');
      G.phase = 'menu'; $('menu').classList.add('on');
    } else if (G.phase === 'menu') startMatch(G.mode);
  }
  refreshHud();
});
addEventListener('keyup', e => {
  if (e.code === 'KeyS') sweepCtl.holding = false;
});

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time += dt;
  const canvas = $('gl');
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w; canvas.height = h;
  }
  // simulation (frozen in screenshot scenes so the moment holds)
  if (!G.shotScene) {
    if (G.phase === 'aiWait') {
      G.aiTimer -= dt;
      if (G.aiTimer <= 0) aiThrow();
    }
    if (G.phase === 'sliding') {
      const hero = G.movingStone;
      const playerSweeping = hero && hero.team === 0;
      const pressure = sweepCtl.update(dt, !!hero);
      const aiPressure = hero && hero.team === 1 && G.aiPlan
        ? G.aiPlan.sweep * (hero.x > 3 ? 0.85 : 0.2) : 0;
      const events = [];
      const steps = 3;
      for (let i = 0; i < steps; i++) {
        stepStones(G.stones, dt / steps, ice(),
                   playerSweeping ? pressure : aiPressure,
                   hero ? hero.team : -1, events);
      }
      for (const ev of events) {
        if (ev.type === 'clack') {
          G.touched = true;
          audio.clack(ev.force);
          spawnSpray((ev.a.x + ev.b.x) / 2, (ev.a.z + ev.b.z) / 2, ev.force);
        }
        if (ev.type === 'out') G.touched = G.touched || ev.stone !== hero;
      }
      audio.setSweep(playerSweeping ? pressure : 0);
      if (hero) {
        camera.followStone(hero);
        if (playerSweeping) {
          setHint(`<b>${sweepCtl.label()}</b> · pressure ` +
                  `${Math.round(pressure * 100)}% — the line is bending`);
        }
      }
      if (!anyMoving(G.stones)) {
        G.settleTimer += dt;
        if (G.settleTimer > 0.55) { G.settleTimer = 0; settleThrow(); }
      } else G.settleTimer = 0;
    }
  }
  for (const p of G.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy -= 6.5 * dt;
    if (p.y < 0.04) { p.y = 0.04; p.vy = 0; }
  }
  G.particles = G.particles.filter(p => p.life > 0);
  camera.update(dt);

  renderer.frame(w, h, camera.viewProj(w / h), G.time);
  drawArena(renderer, G.time);
  const shot = shotStone(G.stones);
  for (const s of G.stones) if (s.live) drawTrail(renderer, s);
  if (G.phase === 'aim' && turnTeam() === 0) {
    const target = broomTarget(G.call, G.stones, 0);
    const speed = weightFor(G.call, target, ice()) * G.weightTrim;
    const pred = predictPath(speed, G.aimZ, G.curlDir, ice(), G.stones);
    drawTrajectory(renderer, pred.pts);
    // skip's broom planted at the aim point
    drawSweeper(renderer, SHEET.teeX - 0.4, G.aimZ + 0.75, 0, G.time * 2, -1);
    setSkip(callAdvice(G.call, G.stones, 0, G.stoneIndex, G.hammer) +
            ' ' + weightVerdict(pred.restX, G.call, target.x) + '.');
  }
  for (const s of G.stones) {
    if (s.live) drawStone(renderer, s, shot === s && G.phase !== 'menu');
  }
  // sweepers flank the moving stone, brushes down
  const hero = G.movingStone;
  if (hero && hero.live && (G.phase === 'sliding' || G.shotScene)) {
    const phase = G.time * 13;
    drawSweeper(renderer, hero.x + 0.55, hero.z - 0.95, hero.team, phase, 1);
    drawSweeper(renderer, hero.x + 0.55, hero.z + 0.95, hero.team, phase + 2.4, -1);
  }
  drawParticles(renderer, G.particles);
  if (G.phase === 'debrief') drawCup(renderer, 17.6, 2.6, G.time);
}

window.__gameState = () => ({
  phase: G.phase, end: G.end, score: G.score, hammer: G.hammer,
  stoneIndex: G.stoneIndex, liveStones: G.stones.filter(s => s.live).length,
  shot: shotStone(G.stones)?.team ?? -1, banner: G.banner,
});
if (G.shotScene) setupShot(G.shotScene);
else {
  G.phase = 'menu';
  $('menu').classList.add('on');
  setupShot('menu');
  G.shotScene = null; G.phase = 'menu';
}
refreshHud();
requestAnimationFrame(frame);
