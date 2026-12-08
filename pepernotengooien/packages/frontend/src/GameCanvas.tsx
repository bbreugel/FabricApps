import { useEffect, useRef, useState } from 'react';
import { KIDS } from './game-constants';

export interface ThrowRecord {
  throwNo: number;
  angle: number;
  speed: number;
  wind: number;
  choc: boolean;
  caught: boolean;
  kid: number;
  endX: number;
  endY: number;
  flightMs: number;
}

export interface GameRunPayload {
  playerName: string;
  score: number;
  throws: number;
  catches: number;
  chocolateCatches: number;
  bestStreak: number;
  startedAt: string;
  throwsJson: string;
}

interface Props {
  playerName: string;
  onPlayerNameChange: (value: string) => void;
  onSaveRun: (run: GameRunPayload) => Promise<void>;
}

interface Overlay {
  title: string;
  text: string;
  buttonLabel: string;
  visible: boolean;
  busy: boolean;
  failed: boolean;
}

const W = 960;
const H = 560;
const GROUND = 500;
const GRAV = 980;
const THROWS = 20;
const PS = 1.25;
const KS = 1.3;
const HAND = { x: 128, y: 392 };
const ORIGIN = {
  x: 92 + (HAND.x - 92) * PS,
  y: GROUND + (HAND.y - GROUND) * PS,
};
const WINDS = [-180, -120, -60, 0, 60, 120, 180];
type Kid = (typeof KIDS)[number] & {
  i: number;
  x: number;
  min: number;
  max: number;
  dir: number;
  speed: number;
  phase: number;
  happy: number;
};

interface Nut {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  alive: boolean;
  choc: boolean;
  wind: number;
  throwNo: number;
  t0: number;
  angle: number;
  speed: number;
}

interface Pop {
  x: number;
  y: number;
  text: string;
  life: number;
  good: boolean;
}

interface GameState {
  score: number;
  left: number;
  thrown: number;
  catches: number;
  chocCatches: number;
  streak: number;
  best: number;
  startedAt: string;
  done: boolean;
  wind: number;
  nextChoc: boolean;
  chocDone: boolean;
  log: ThrowRecord[];
}

const INITIAL_OVERLAY: Overlay = {
  title: 'Ready, Piet?',
  text: 'You get 20 pepernoten. Drag back and let go to throw. Watch the weather vane: the wind changes every 4 throws. A chocolate pepernoot scores triple, and every catch makes the children a little faster.',
  buttonLabel: 'Start throwing',
  visible: true,
  busy: false,
  failed: false,
};

export function GameCanvas({
  playerName,
  onPlayerNameChange,
  onSaveRun,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerNameRef = useRef(playerName);
  const saveRunRef = useRef(onSaveRun);
  const startRef = useRef<() => void>(() => undefined);
  const retryRef = useRef<() => void>(() => undefined);
  const [overlay, setOverlay] = useState(INITIAL_OVERLAY);
  const [hud, setHud] = useState({
    score: 0,
    left: THROWS,
    streak: 0,
    wind: 'calm',
    nextChoc: false,
  });

  useEffect(() => {
    playerNameRef.current = playerName;
    saveRunRef.current = onSaveRun;
  }, [onSaveRun, playerName]);

  useEffect(() => {
    const cv = canvasRef.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;

    let kids: Kid[] = [];
    let nuts: Nut[] = [];
    let pops: Pop[] = [];
    let game: GameState | null = null;
    let drag: {
      x0: number;
      y0: number;
      x: number;
      y: number;
      moved: boolean;
    } | null = null;
    const aim = { ang: 52, pow: 0.66, show: false };
    let last = 0;
    let pietSwing = 0;
    let frame = 0;
    let pendingRun: GameRunPayload | null = null;

    const windLabel = (wind: number) =>
      wind === 0 ? 'calm' : wind > 0 ? '→'.repeat(wind / 60) : '←'.repeat(-wind / 60);
    const syncHud = () => {
      const next = {
        score: game?.score ?? 0,
        left: game?.left ?? THROWS,
        streak: game?.streak ?? 0,
        wind: game ? windLabel(game.wind) : 'calm',
        nextChoc: Boolean(game && !game.done && game.left > 0 && game.nextChoc),
      };
      setHud((old) =>
        old.score === next.score &&
        old.left === next.left &&
        old.streak === next.streak &&
        old.wind === next.wind &&
        old.nextChoc === next.nextChoc
          ? old
          : next
      );
    };

    const newKids = (): Kid[] =>
      KIDS.map((kid, i) => ({
        ...kid,
        i,
        x: 360 + i * 150,
        min: 300 + i * 150,
        max: 450 + i * 150,
        dir: i % 2 ? -1 : 1,
        speed: 55 + i * 14,
        phase: i * 1.7,
        happy: 0,
      }));

    const hands = (kid: Kid, time: number) => {
      const wave = Math.sin(time * 2.6 + kid.phase) * 22;
      const bob = Math.abs(Math.sin(time * 5 + kid.phase)) * 3;
      const y = GROUND - 138 * KS;
      return [
        { x: kid.x - 22 * KS, y: y + wave - bob },
        { x: kid.x + 22 * KS, y: y - wave - bob },
      ];
    };

    const pickChoc = () => {
      if (!game?.chocDone && game?.left === 3) return true;
      return Math.random() < 0.18;
    };

    const velFromAim = () => {
      const angle = (aim.ang * Math.PI) / 180;
      const velocity = 380 + aim.pow * 620;
      return {
        vx: Math.cos(angle) * velocity,
        vy: -Math.sin(angle) * velocity,
      };
    };

    const velFromDrag = (value: NonNullable<typeof drag>) => {
      const dx = value.x0 - value.x;
      const dy = value.y0 - value.y;
      const len = Math.hypot(dx, dy);
      const factor = Math.min(len * 4.2, 1000) / (len || 1);
      return { vx: dx * factor, vy: dy * factor, len };
    };

    const showSaveError = (error: unknown) => {
      const message =
        error instanceof Error ? error.message : 'Please try saving again.';
      setOverlay({
        title: 'Run could not be saved',
        text: message,
        buttonLabel: 'Retry saving',
        visible: true,
        busy: false,
        failed: true,
      });
    };

    const savePendingRun = async () => {
      if (!pendingRun) return;
      setOverlay({
        title: 'Saving your run…',
        text: 'Your score and throw log are being saved.',
        buttonLabel: 'Saving…',
        visible: true,
        busy: true,
        failed: false,
      });
      try {
        await saveRunRef.current(pendingRun);
        pendingRun = null;
        setOverlay({
          title: 'Run saved!',
          text: 'Your score is on the board. Check Piet’s analyses to see where your throws landed.',
          buttonLabel: 'Throw again',
          visible: true,
          busy: false,
          failed: false,
        });
      } catch (error) {
        showSaveError(error);
      }
    };
    retryRef.current = () => {
      void savePendingRun();
    };

    const start = () => {
      game = {
        score: 0,
        left: THROWS,
        thrown: 0,
        catches: 0,
        chocCatches: 0,
        streak: 0,
        best: 0,
        startedAt: new Date().toISOString(),
        done: false,
        wind: WINDS[Math.floor(Math.random() * WINDS.length)],
        nextChoc: false,
        chocDone: false,
        log: [],
      };
      game.nextChoc = pickChoc();
      kids = newKids();
      nuts = [];
      pops = [];
      pendingRun = null;
      setOverlay({ ...INITIAL_OVERLAY, visible: false });
      syncHud();
      cv.focus();
    };
    startRef.current = start;

    const finish = () => {
      if (!game || game.done) return;
      game.done = true;
      const run: GameRunPayload = {
        playerName: playerNameRef.current.trim().slice(0, 24) || 'Player',
        score: game.score,
        throws: game.thrown,
        catches: game.catches,
        chocolateCatches: game.chocCatches,
        bestStreak: game.best,
        startedAt: game.startedAt,
        throwsJson: JSON.stringify(game.log),
      };
      pendingRun = run;
      void savePendingRun();
    };

    const launch = (vx: number, vy: number) => {
      if (!game || game.done || game.left <= 0) return;
      game.left--;
      game.thrown++;
      pietSwing = 1;
      const choc = game.nextChoc;
      if (choc) game.chocDone = true;
      nuts.push({
        x: ORIGIN.x,
        y: ORIGIN.y,
        vx,
        vy,
        rot: 0,
        alive: true,
        choc,
        wind: game.wind,
        throwNo: game.thrown,
        t0: performance.now(),
        angle: Math.round((Math.atan2(-vy, vx) * 180) / Math.PI),
        speed: Math.round(Math.hypot(vx, vy)),
      });
      if (game.thrown % 4 === 0) {
        game.wind = WINDS[Math.floor(Math.random() * WINDS.length)];
        pops.push({
          x: 720,
          y: 120,
          text: `wind ${windLabel(game.wind)}`,
          life: 1.4,
          good: true,
        });
      }
      game.nextChoc = game.left > 0 && pickChoc();
      syncHud();
    };

    const logThrow = (nut: Nut, caught: boolean, kid: number) => {
      if (!game) return;
      game.log.push({
        throwNo: nut.throwNo,
        angle: nut.angle,
        speed: nut.speed,
        wind: nut.wind,
        choc: nut.choc,
        caught,
        kid,
        endX: Math.round(nut.x),
        endY: Math.round(nut.y),
        flightMs: Math.round(performance.now() - nut.t0),
      });
    };

    const nearestKid = (x: number) => {
      let nearest = 0;
      kids.forEach((kid, index) => {
        if (Math.abs(kid.x - x) < Math.abs(kids[nearest].x - x)) {
          nearest = index;
        }
      });
      return nearest;
    };

    const update = (dt: number, time: number) => {
      const multiplier = game ? 1 + game.catches * 0.08 : 0.6;
      for (const kid of kids) {
        kid.x += kid.dir * kid.speed * multiplier * dt;
        if (kid.x < kid.min) {
          kid.x = kid.min;
          kid.dir = 1;
        }
        if (kid.x > kid.max) {
          kid.x = kid.max;
          kid.dir = -1;
        }
        if (Math.random() < 0.004 * multiplier) kid.dir *= -1;
        kid.happy = Math.max(0, kid.happy - dt);
      }
      pietSwing = Math.max(0, pietSwing - dt * 3);

      for (const nut of nuts) {
        if (!nut.alive || !game) continue;
        nut.vx += nut.wind * dt;
        nut.vy += GRAV * dt;
        nut.x += nut.vx * dt;
        nut.y += nut.vy * dt;
        nut.rot += dt * 10;

        for (const kid of kids) {
          for (const hand of hands(kid, time)) {
            if (
              nut.alive &&
              nut.vy > 0 &&
              Math.hypot(nut.x - hand.x, nut.y - hand.y) < 15
            ) {
              nut.alive = false;
              kid.happy = 0.9;
              game.catches++;
              game.streak++;
              game.best = Math.max(game.best, game.streak);
              if (nut.choc) game.chocCatches++;
              const points =
                (10 + Math.min(25, 5 * (game.streak - 1))) *
                (nut.choc ? 3 : 1);
              game.score += points;
              pops.push({
                x: hand.x,
                y: hand.y - 16,
                text:
                  '+' +
                  points +
                  (nut.choc
                    ? ' chocolate!'
                    : game.streak > 1
                      ? `  streak ${game.streak}`
                      : ''),
                life: 1.2,
                good: true,
              });
              logThrow(nut, true, kid.i);
            }
          }
        }
        if (
          nut.alive &&
          (nut.y > GROUND || nut.x > W + 30 || nut.x < -30)
        ) {
          nut.alive = false;
          game.streak = 0;
          pops.push({
            x: Math.max(40, Math.min(nut.x, W - 40)),
            y: GROUND - 10,
            text: 'mis!',
            life: 0.9,
            good: false,
          });
          logThrow(nut, false, nearestKid(nut.x));
        }
      }
      nuts = nuts.filter((nut) => nut.alive);
      pops.forEach((pop) => {
        pop.life -= dt;
        pop.y -= 30 * dt;
      });
      pops = pops.filter((pop) => pop.life > 0);
      if (game && !game.done && game.left === 0 && nuts.length === 0) {
        finish();
      }
      syncHud();
    };

    const rr = (
      x: number,
      y: number,
      width: number,
      height: number,
      radius: number,
      fill: string
    ) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, radius);
      ctx.fill();
    };
    const circ = (x: number, y: number, radius: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    const vane = (time: number) => {
      const wind = game ? game.wind : 0;
      const px = 575;
      const base = 181;
      const top = 120;
      ctx.strokeStyle = '#E8B64C';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, base);
      ctx.lineTo(px, top);
      ctx.stroke();
      circ(px, top, 4, '#E8B64C');
      const length = 14 + Math.abs(wind) / 4;
      const direction = wind === 0 ? 0 : Math.sign(wind);
      const flap = Math.sin(time * 8) * (Math.abs(wind) / 60);
      ctx.fillStyle = '#C8102E';
      ctx.beginPath();
      if (direction === 0) {
        ctx.moveTo(px, top + 4);
        ctx.lineTo(px + 6, top + 24);
        ctx.lineTo(px - 6, top + 24);
      } else {
        ctx.moveTo(px, top + 2);
        ctx.lineTo(px + direction * length, top + 8 + flap);
        ctx.lineTo(px, top + 16);
      }
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 13px Montserrat, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        wind === 0 ? 'no wind' : `wind ${windLabel(wind)}`,
        px,
        top - 12
      );
    };

    const scene = (time: number) => {
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
      sky.addColorStop(0, '#0f1930');
      sky.addColorStop(1, '#263a66');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      circ(860, 70, 30, '#fff3c4');
      circ(872, 62, 30, '#1a2846');
      for (let i = 0; i < 40; i++) {
        circ(
          (i * 137) % W,
          ((i * 71) % 200) + 10,
          (i % 3) * 0.6 + 0.6,
          'rgba(255,255,255,.7)'
        );
      }
      const houses = [
        [0, 150, 230],
        [140, 120, 270],
        [250, 140, 210],
        [380, 130, 250],
        [500, 150, 225],
        [640, 120, 265],
        [750, 140, 235],
        [880, 120, 255],
      ];
      for (const [x, width, top] of houses) {
        ctx.fillStyle = '#0d162b';
        ctx.beginPath();
        ctx.moveTo(x, GROUND);
        const step = width / 6;
        ctx.lineTo(x, top);
        for (let i = 1; i <= 2; i++) {
          ctx.lineTo(x + step * i, top);
          ctx.lineTo(x + step * i, top - 22 * i);
        }
        ctx.lineTo(x + width - step * 2, top - 44);
        ctx.lineTo(x + width - step * 2, top - 22);
        ctx.lineTo(x + width - step, top - 22);
        ctx.lineTo(x + width - step, top);
        ctx.lineTo(x + width, top);
        ctx.lineTo(x + width, GROUND);
        ctx.fill();
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 2; col++) {
            const lit = (x + row * 7 + col * 3) % 5 !== 0;
            rr(
              x + width * 0.22 + col * width * 0.34,
              top + 30 + row * 58,
              width * 0.2,
              34,
              3,
              lit ? 'rgba(245,158,11,.75)' : '#1b2645'
            );
          }
        }
      }
      vane(time);
      ctx.fillStyle = '#3a3a48';
      ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.strokeStyle = '#4a4a5a';
      ctx.lineWidth = 2;
      for (let x = -20; x < W; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, GROUND + 18);
        ctx.lineTo(x + 26, GROUND + 18);
        ctx.moveTo(x + 18, GROUND + 40);
        ctx.lineTo(x + 44, GROUND + 40);
        ctx.stroke();
      }
    };

    const piet = () => {
      const x = 92;
      ctx.save();
      ctx.translate(x, GROUND);
      ctx.scale(PS, PS);
      ctx.translate(-x, -GROUND);
      rr(34, 446, 46, 54, 14, '#d8c39a');
      rr(46, 440, 22, 10, 4, '#b89f70');
      for (let i = 0; i < 5; i++) {
        circ(44 + i * 7, 446 - (i % 2) * 4, 5, '#a8692f');
      }
      rr(x - 16, 452, 12, 44, 5, '#E8B64C');
      rr(x + 4, 452, 12, 44, 5, '#7A3E9D');
      rr(x - 18, 492, 16, 8, 4, '#222');
      rr(x + 2, 492, 16, 8, 4, '#222');
      rr(x - 24, 408, 48, 52, 18, '#7A3E9D');
      rr(x - 24, 440, 48, 6, 3, '#E8B64C');
      ctx.strokeStyle = '#7A3E9D';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 18, 418);
      ctx.lineTo(x - 32, 446);
      ctx.stroke();
      const hx = HAND.x - 4 - pietSwing * 28;
      const hy = HAND.y + 4 + pietSwing * 30;
      ctx.beginPath();
      ctx.moveTo(x + 16, 416);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      circ(hx, hy, 6, '#222');
      if (game && !game.done && game.left > 0 && pietSwing < 0.2) {
        circ(hx + 2, hy - 7, 6, game.nextChoc ? '#4a2a17' : '#a8692f');
        if (game.nextChoc) circ(hx, hy - 9, 1.8, '#c98e62');
      }
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2;
        circ(x + Math.cos(angle) * 18, 404 + Math.sin(angle) * 7, 6, '#fff');
      }
      circ(x, 380, 22, '#E7B48C');
      ctx.fillStyle = 'rgba(40,40,48,.45)';
      ctx.beginPath();
      ctx.ellipse(x - 11, 386, 6, 3, 0.3, 0, 7);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + 9, 371, 5, 2.5, -0.4, 0, 7);
      ctx.fill();
      circ(x - 6, 377, 2.6, '#222');
      circ(x + 8, 377, 2.6, '#222');
      ctx.strokeStyle = '#7a2f2f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x + 1, 386, 7, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.fillStyle = '#C8102E';
      ctx.beginPath();
      ctx.ellipse(x + 4, 360, 30, 11, -0.18, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#E8B64C';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + 24, 356);
      ctx.quadraticCurveTo(x + 44, 330, x + 30, 316);
      ctx.stroke();
      ctx.restore();
    };

    const kid = (person: Kid, time: number) => {
      const unscale = (hand: { x: number; y: number }) => ({
        x: person.x + (hand.x - person.x) / KS,
        y: GROUND + (hand.y - GROUND) / KS,
      });
      const [left, right] = hands(person, time).map(unscale);
      const step = Math.sin(time * 9 + person.phase) * 4;
      ctx.save();
      ctx.translate(person.x, GROUND);
      ctx.scale(KS, KS);
      ctx.translate(-person.x, -GROUND);
      rr(person.x - 11, GROUND - 34 + Math.max(0, step), 9, 34, 4, '#2b2b36');
      rr(person.x + 2, GROUND - 34 + Math.max(0, -step), 9, 34, 4, '#2b2b36');
      rr(person.x - 17, GROUND - 82, 34, 52, 12, person.coat);
      ctx.strokeStyle = person.coat;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(person.x - 12, GROUND - 74);
      ctx.lineTo(left.x, left.y + 6);
      ctx.moveTo(person.x + 12, GROUND - 74);
      ctx.lineTo(right.x, right.y + 6);
      ctx.stroke();
      circ(left.x, left.y, 8, '#fff');
      circ(right.x, right.y, 8, '#fff');
      rr(person.x - 16, GROUND - 86, 32, 9, 4, '#C8102E');
      const headY = GROUND - 104;
      circ(person.x, headY, 17, person.skin);
      ctx.fillStyle = person.hat;
      ctx.beginPath();
      ctx.arc(person.x, headY - 4, 17, Math.PI, 0);
      ctx.fill();
      circ(person.x, headY - 23, 6, '#fff');
      circ(person.x - 6, headY + 2, 2.2, '#222');
      circ(person.x + 6, headY + 2, 2.2, '#222');
      circ(person.x - 10, headY + 8, 3, 'rgba(232,90,90,.35)');
      circ(person.x + 10, headY + 8, 3, 'rgba(232,90,90,.35)');
      ctx.strokeStyle = '#6b2b2b';
      ctx.lineWidth = 2;
      if (person.happy > 0) {
        ctx.beginPath();
        ctx.arc(person.x, headY + 7, 6, 0.1, Math.PI - 0.1);
        ctx.stroke();
      } else {
        circ(person.x, headY + 10, 3.4, '#6b2b2b');
      }
      ctx.restore();
    };

    const nut = (value: Nut) => {
      ctx.save();
      ctx.translate(value.x, value.y);
      ctx.rotate(value.rot);
      if (value.choc) {
        circ(0, 0, 8.5, '#4a2a17');
        circ(-2.5, -2.5, 2.4, '#8a5a3a');
        circ(3, 2, 1.2, '#2c170b');
      } else {
        circ(0, 0, 7, '#a8692f');
        circ(-2, -2, 1.6, '#d29a5c');
        circ(2.5, 1.5, 1.3, '#7a4a1e');
      }
      ctx.restore();
    };

    const aimGuide = () => {
      let velocity: { vx: number; vy: number } | null = null;
      if (drag?.moved) {
        const dragged = velFromDrag(drag);
        if (dragged.len > 12) velocity = dragged;
      } else if (aim.show && game && !game.done) {
        velocity = velFromAim();
      }
      if (!velocity) return;
      for (let i = 1; i <= 7; i++) {
        const time = i * 0.045;
        circ(
          ORIGIN.x + velocity.vx * time,
          ORIGIN.y + velocity.vy * time + 0.5 * GRAV * time * time,
          3.2 - i * 0.3,
          'rgba(255,255,255,.85)'
        );
      }
    };

    const draw = (time: number) => {
      scene(time);
      piet();
      kids.forEach((person) => kid(person, time));
      nuts.forEach(nut);
      aimGuide();
      ctx.textAlign = 'center';
      ctx.font = '800 20px Montserrat, sans-serif';
      for (const pop of pops) {
        ctx.globalAlpha = Math.min(1, pop.life * 1.5);
        ctx.fillStyle = pop.good ? '#E8B64C' : '#ffb3bf';
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;
    };

    const size = () => {
      const ratio = window.devicePixelRatio || 1;
      cv.width = W * ratio;
      cv.height = H * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const loop = (timestamp: number) => {
      const time = timestamp / 1000;
      const dt = Math.min(0.033, last ? time - last : 0);
      last = time;
      update(dt, time);
      draw(time);
      frame = requestAnimationFrame(loop);
    };
    const point = (event: PointerEvent) => {
      const bounds = cv.getBoundingClientRect();
      return {
        x: ((event.clientX - bounds.left) * W) / bounds.width,
        y: ((event.clientY - bounds.top) * H) / bounds.height,
      };
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!game || game.done) return;
      const p = point(event);
      drag = { x0: p.x, y0: p.y, x: p.x, y: p.y, moved: false };
      cv.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!drag) return;
      const p = point(event);
      drag.x = p.x;
      drag.y = p.y;
      drag.moved = true;
    };
    const onPointerUp = () => {
      if (!drag) return;
      const velocity = velFromDrag(drag);
      drag = null;
      if (velocity.len > 15) launch(velocity.vx, velocity.vy);
    };
    const onPointerCancel = () => {
      drag = null;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (!game || game.done) return;
      let used = true;
      if (event.key === 'ArrowLeft') aim.ang = Math.min(85, aim.ang + 2);
      else if (event.key === 'ArrowRight')
        aim.ang = Math.max(5, aim.ang - 2);
      else if (event.key === 'ArrowUp') aim.pow = Math.min(1, aim.pow + 0.03);
      else if (event.key === 'ArrowDown')
        aim.pow = Math.max(0, aim.pow - 0.03);
      else if (event.key === ' ') {
        const velocity = velFromAim();
        launch(velocity.vx, velocity.vy);
      } else used = false;
      if (used) {
        aim.show = true;
        event.preventDefault();
      }
    };

    cv.tabIndex = 0;
    cv.addEventListener('pointerdown', onPointerDown);
    cv.addEventListener('pointermove', onPointerMove);
    cv.addEventListener('pointerup', onPointerUp);
    cv.addEventListener('pointercancel', onPointerCancel);
    cv.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', size);
    size();
    kids = newKids();
    syncHud();
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      cv.removeEventListener('pointerdown', onPointerDown);
      cv.removeEventListener('pointermove', onPointerMove);
      cv.removeEventListener('pointerup', onPointerUp);
      cv.removeEventListener('pointercancel', onPointerCancel);
      cv.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', size);
    };
  }, []);

  return (
    <section aria-label="Game">
      <div className="bar">
        <label htmlFor="name">
          Player
          <input
            id="name"
            maxLength={24}
            value={playerName}
            autoComplete="nickname"
            onChange={(event) => {
              const value = event.currentTarget.value.slice(0, 24);
              onPlayerNameChange(value);
              playerNameRef.current = value;
            }}
          />
        </label>
        <div className="hud" aria-live="polite">
          <span>
            <small>Score</small>
            <b>{hud.score}</b>
          </span>
          <span>
            <small>Left</small>
            <b>{hud.left}</b>
          </span>
          <span>
            <small>Streak</small>
            <b>{hud.streak}</b>
          </span>
          <span>
            <small>Wind</small>
            <b>{hud.wind}</b>
          </span>
          {hud.nextChoc && (
            <span className="choc">Next: chocolate ×3</span>
          )}
        </div>
      </div>
      <div className="stage">
        <canvas
          ref={canvasRef}
          aria-label="Piet throws pepernoten into the raised hands of walking children"
        />
        {overlay.visible && (
          <div className="over">
            <div className="panel">
              <h2>{overlay.title}</h2>
              <p role={overlay.failed ? 'alert' : 'status'}>{overlay.text}</p>
              <button
                className="go"
                type="button"
                disabled={overlay.busy}
                onClick={() =>
                  overlay.failed
                    ? retryRef.current()
                    : startRef.current()
                }
              >
                {overlay.buttonLabel}
              </button>
            </div>
          </div>
        )}
      </div>
      <p className="help">
        Keyboard: ← → aim, ↑ ↓ power, Space to throw. Every run and every throw
        is saved to the game database.
      </p>
    </section>
  );
}
