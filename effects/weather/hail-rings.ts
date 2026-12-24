import { clamp01, defineEffect, ease, fade, keys, parseColor, ramp, Rng } from '../../core/index.ts';
import type { Fx, Pen, Rgb, Role, SimIo, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Params =
  | 'density'
  | 'stoneSize'
  | 'ringSize'
  | 'ringDuration'
  | 'bounce'
  | 'area'
  | 'height'
  | 'droplets'
  | 'mist';

/** Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps, 24 at 12 fps). */
const PERIOD = 2;
/** Seconds after stop() for in-flight stones, rings and mist to finish cleanly. */
const RELEASE = 0.75;
/** Seconds after stop() by which every simulated mark reaches zero, well before the last stepped frame. */
const GONE = 0.52;
/** Base downward gravity for falling and bouncing hailstones, in units per second squared. */
const GRAVITY = 22;
/** Cool icy-cyan hue in degrees, used to select cool roles from an unrecoloured theme palette. */
const ICE_HUE = 200;

interface RingEvent {
  at: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  echo: boolean;
  seed: number;
}

interface DropSpec {
  ang: number;
  speed: number;
  size: number;
  life: number;
  rot: number;
  spin: number;
  r: number;
}

interface BounceEvent {
  at: number;
  x: number;
  y: number;
  size: number;
  strength: number;
  r: number;
  drops: DropSpec[];
}

interface StoneCycle {
  phase: number;
  startX: number;
  yTop: number;
  groundY: number;
  depth: number;
  v0: number;
  vx0: number;
  fallDur: number;
  x1: number;
  vy1: number;
  vx1: number;
  hop1Dur: number;
  x2: number;
  vy2: number;
  vx2: number;
  hop2Dur: number;
  x3: number;
  hasHop2: boolean;
  size: number;
  rot0: number;
  spin0: number;
  spin1: number;
  r: number;
  shade: number;
}

/** Angular distance from icy blue (ICE_HUE) in degrees; 180 for neutral greys. */
function iceDistance(c: Rgb): number {
  const max = Math.max(c[0], c[1], c[2]);
  const chroma = max - Math.min(c[0], c[1], c[2]);
  if (chroma < 0.14) return 180;
  const h = max === c[0] ? (c[1] - c[2]) / chroma : max === c[1] ? (c[2] - c[0]) / chroma + 2 : (c[0] - c[1]) / chroma + 4;
  const d = Math.abs((((h * 60) % 360) + 360) % 360 - ICE_HUE);
  return Math.min(d, 360 - d);
}

/** Wrap a phase offset cleanly into [0, PERIOD). */
function wrapPeriod(t: number): number {
  const m = t % PERIOD;
  return m < 0 ? m + PERIOD : m;
}

/** Shared builder for full and reduced-motion bouncing hailstones with tiny surface rings. */
function make(fx: Fx<Params>, calm: boolean): void {
  const half = fx.p.area * 0.5;
  const top = fx.p.height * 0.5;
  const bandH = Math.min(1.85, fx.p.height * 0.34);
  const bandBase = -top + 0.32;
  const stoneScale = fx.p.stoneSize;
  const ringScale = fx.p.ringSize;
  const ringDur = Math.min(0.72, fx.p.ringDuration * (calm ? 1.1 : 1));
  const bounceFactor = fx.p.bounce * (calm ? 0.62 : 1);
  const dropCount = calm ? fx.p.droplets * 0.5 : fx.p.droplets;
  const mistAmt = fx.p.mist;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  // Pick cool icy roles from the theme's unshifted palette so hue/saturation shifts turn them cleanly.
  // When recoloured or elemental, distribute primary, secondary, accent and core across stones, rings,
  // droplets, glints and mist so every colour in a 1-, 2- or 3-colour list has a strong visual share.
  const paletteRole = (r: Role): Rgb =>
    parseColor((onDark ? undefined : fx.look.theme.onLight?.[r]) ?? fx.look.theme.roles[r]) ?? fx.look.rgb[r];
  const cool = (['primary', 'secondary', 'accent'] as const)
    .map((r) => ({ r, d: iceDistance(paletteRole(r)) }))
    .sort((a, b) => a.d - b.d);
  const iceMain: Role = cool[0]?.r ?? 'primary';
  const iceDeep: Role = cool[1] && cool[1].d <= 75 ? cool[1].r : iceMain;

  const hasElement = fx.look.element !== null;
  const stonesRec = fx.recoloured('stones') || hasElement;
  const ringsRec = fx.recoloured('rings') || hasElement;
  const ringsOwn = fx.recoloured('rings', true);
  const dropletsRec = fx.recoloured('droplets') || hasElement;
  const dropletsOwn = fx.recoloured('droplets', true);
  const glintsRec = fx.recoloured('glints') || hasElement;
  const glintsOwn = fx.recoloured('glints', true);
  const mistRec = fx.recoloured('mist') || hasElement;
  const mistOwn = fx.recoloured('mist', true);

  const stoneFallRole: Role = stonesRec ? 'primary' : iceMain;
  const stoneBounceRole: Role = stonesRec ? 'secondary' : iceDeep;
  const stoneCoreRole: Role = onDark ? 'core' : stoneFallRole;

  const ringMainRole: Role = ringsOwn ? 'primary' : ringsRec ? 'accent' : iceMain;
  const ringEchoRole: Role = ringsOwn ? 'secondary' : ringsRec ? 'secondary' : iceDeep;
  const ringRimRole: Role = onDark ? 'core' : ringMainRole;

  const dropletRole: Role = dropletsOwn ? 'primary' : dropletsRec ? 'accent' : iceMain;
  const glintCoreRole: Role = glintsOwn ? 'primary' : onDark ? 'core' : glintsRec ? 'primary' : iceMain;
  const glintRimRole: Role = glintsOwn ? 'secondary' : glintsRec ? 'accent' : iceMain;
  const mistRole: Role = mistOwn ? 'primary' : mistRec ? 'secondary' : iceDeep;

  // Resolve active forces from the look so hailstone kinematics, rings and floor contacts stay locked together.
  const rawGrav = fx.look.gravity;
  const gravSign = rawGrav < -0.05 ? -1 : 1;
  const gravMag = Math.abs(rawGrav);
  const zeroG = gravMag <= 0.05;
  const gEff = Math.max(0.5, GRAVITY * gravMag);
  const windEff = fx.look.wind;
  const extFloor = fx.look.floor ?? null;

  // Number of hailstone bounce cycles per 2-second period: lively and airy at default, dense in a squall.
  const rawCount = Math.round(2.35 * fx.p.area * fx.p.density * Math.min(1.6, Math.sqrt(fx.intensity)) * (calm ? 0.62 : 1));
  // Even count so half-period pairs pack cleanly without overlapping.
  const pairCount = Math.max(3, Math.min(13, Math.round(rawCount * 0.5)));
  const stoneCount = pairCount * 2;

  const rng = new Rng(fx.rand.int(0x7fffffff));
  const depthForY = (gy: number): number => {
    const frac = clamp01((gy - bandBase) / Math.max(0.3, bandH));
    return 1.08 - 0.24 * frac;
  };

  // Build deterministic stone bounce cycles with stratified horizontal spread across the ground band.
  const cycles: StoneCycle[] = [];
  const primaryRings: RingEvent[] = [];
  const secondaryRings: RingEvent[] = [];
  const echoRings: RingEvent[] = [];
  const bounces: BounceEvent[] = [];

  // Create a shuffled horizontal slot list so rings dot the entire ground plane without clumping.
  const slots: number[] = [];
  for (let i = 0; i < stoneCount; i += 1) slots.push(i);
  for (let i = slots.length - 1; i > 0; i -= 1) {
    const j = rng.int(i + 1);
    const tmp = slots[i]!;
    slots[i] = slots[j]!;
    slots[j] = tmp;
  }

  for (let i = 0; i < stoneCount; i += 1) {
    // Stagger phases cleanly across [0, PERIOD); pair i and i + pairCount are always ~1.0 s apart.
    const halfIdx = i % pairCount;
    const isSecondHalf = i >= pairCount;
    const phase = wrapPeriod(((halfIdx + rng.range(0.15, 0.85)) / pairCount) * (PERIOD * 0.5) + (isSecondHalf ? PERIOD * 0.5 : 0));

    const slot = slots[i]!;
    const laneFrac = (slot + rng.range(0.15, 0.85)) / stoneCount;
    const targetX1 = (laneFrac * 2 - 1) * half * 0.82;

    const rawGroundY = bandBase + rng.range(0, bandH);
    const groundY = extFloor ? Math.max(rawGroundY, extFloor.y) : rawGroundY;
    const depth = depthForY(groundY);
    const yTop = Math.max(top - 0.12, groundY + Math.max(1.5, fx.p.height * 0.48));
    const dropH = Math.max(0.8, yTop - groundY);

    const v0 = (3.4 + rng.range(0, 1.5)) * (calm ? 0.65 : 1);
    const vx0 = rng.range(-0.35, 0.35);
    const fallDur = zeroG
      ? rng.range(0.95, 1.25)
      : Math.min(0.75, (-v0 + Math.sqrt(v0 * v0 + 2 * gEff * dropH)) / gEff);

    // Offset spawn X upwind so the stone strikes right at targetX1 under wind.
    const windDriftFall = Math.max(-half * 0.55, Math.min(half * 0.55, 0.5 * windEff * fallDur * fallDur));
    const startX = Math.max(-half * 0.9, Math.min(half * 0.9, targetX1 - vx0 * fallDur - windDriftFall));
    const x1 = Math.max(-half * 0.84, Math.min(half * 0.84, startX + vx0 * fallDur + windDriftFall));

    const hitSpeed1 = v0 + gEff * fallDur;
    const extRest = extFloor ? Math.min(0.86, 0.5 * bounceFactor + 0.5 * extFloor.bounce) : bounceFactor;
    const vy1 = zeroG ? 0 : Math.min(9.2, Math.max(3.0, hitSpeed1 * (0.26 + 0.5 * extRest) * rng.range(0.86, 1.14)));
    const hop1Dur = zeroG ? 0 : Math.min(0.62, (2 * vy1) / gEff);
    // Bias rebound slightly inward near the sides so bounced stones and their rings stay neatly inside the area.
    const edgeNudge = x1 > half * 0.55 ? -0.9 : x1 < -half * 0.55 ? 0.9 : 0;
    const vx1 = (rng.range(-2.1, 2.1) + edgeNudge) * (0.45 + 0.55 * extRest);
    const windDrift1 = Math.max(-half * 0.45, Math.min(half * 0.45, 0.5 * windEff * hop1Dur * hop1Dur));
    const x2 = Math.max(-half * 0.84, Math.min(half * 0.84, x1 + vx1 * hop1Dur + windDrift1));

    const hasHop2 = !zeroG && bounceFactor >= 0.28;
    const vy2 = hasHop2 ? vy1 * (0.44 + 0.22 * extRest) : 0;
    const hop2Dur = hasHop2 ? Math.min(0.36, (2 * vy2) / gEff) : 0;
    const vx2 = vx1 * 0.62;
    const windDrift2 = Math.max(-half * 0.3, Math.min(half * 0.3, 0.5 * windEff * hop2Dur * hop2Dur));
    const x3 = Math.max(-half * 0.86, Math.min(half * 0.86, x2 + vx2 * hop2Dur + windDrift2));

    const size = rng.range(0.82, 1.22);
    const stoneUnit = size * stoneScale;
    const r = rng.next();
    const shade = rng.next();

    cycles.push({
      phase, startX, yTop, groundY, depth,
      v0, vx0, fallDur,
      x1, vy1, vx1, hop1Dur,
      x2, vy2, vx2, hop2Dur, x3, hasHop2,
      size, rot0: rng.angle(), spin0: rng.range(-8, 8), spin1: rng.range(-15, 15),
      r, shade,
    });

    if (!zeroG && gravSign > 0) {
      const hit1At = wrapPeriod(phase + fallDur);
      const baseR1 = (0.24 + 0.072 * stoneUnit) * ringScale * depth;
      const life1 = Math.min(0.82, ringDur * rng.range(0.88, 1.12));

      primaryRings.push({
        at: hit1At,
        x: x1,
        y: groundY,
        radius: baseR1,
        life: life1,
        echo: false,
        seed: rng.next(),
      });

      // Concentric trailing echo ring on primary strikes for unmistakable tiny ripple depth.
      echoRings.push({
        at: wrapPeriod(hit1At + 0.075),
        x: x1,
        y: groundY,
        radius: baseR1 * 0.68,
        life: Math.min(0.68, life1 * 0.78),
        echo: true,
        seed: rng.next(),
      });

      const makeDrops = (strength: number): DropSpec[] => {
        const list: DropSpec[] = [];
        const want = Math.round(dropCount * strength * (0.65 + 0.5 * rng.next()) * Math.min(1.4, Math.sqrt(fx.intensity)));
        for (let c = 0; c < want; c += 1) {
          const side = rng.sign();
          list.push({
            ang: Math.PI * 0.5 + side * rng.range(0.22, 0.96),
            speed: rng.range(2.1, 4.5) * (0.65 + 0.5 * bounceFactor) * (0.75 + 0.35 * strength),
            size: rng.range(0.8, 1.25) * Math.sqrt(stoneScale) * depth,
            life: rng.range(0.22, 0.36),
            rot: rng.angle(),
            spin: rng.range(-14, 14),
            r: rng.next(),
          });
        }
        return list;
      };

      bounces.push({
        at: hit1At,
        x: x1,
        y: groundY,
        size: stoneUnit * depth,
        strength: 1,
        r: rng.next(),
        drops: makeDrops(1),
      });

      // Secondary bounce ring right where the stone lands after Hop 1.
      const hit2At = wrapPeriod(phase + fallDur + hop1Dur);
      const baseR2 = baseR1 * 0.72;
      const life2 = Math.min(0.66, life1 * 0.78);
      secondaryRings.push({
        at: hit2At,
        x: x2,
        y: groundY,
        radius: baseR2,
        life: life2,
        echo: true,
        seed: rng.next(),
      });

      bounces.push({
        at: hit2At,
        x: x2,
        y: groundY,
        size: stoneUnit * depth * 0.78,
        strength: 0.58,
        r: rng.next(),
        drops: makeDrops(0.55),
      });
    }
  }

  /** Pack ring events into at most `maxTracks` non-overlapping circular tracks on [0, PERIOD). */
  const packRingTracks = (events: readonly RingEvent[], maxTracks: number): RingEvent[][] => {
    const tracks: RingEvent[][] = [];
    const pad = 0.03;
    for (const ev of events) {
      let placed = false;
      for (const track of tracks) {
        if (!placed) {
          let fits = true;
          for (const other of track) {
            const gapAfterOther = wrapPeriod(ev.at - other.at);
            const gapAfterEv = wrapPeriod(other.at - ev.at);
            if (gapAfterOther < other.life + pad || gapAfterEv < ev.life + pad) {
              fits = false;
            }
          }
          if (fits) {
            track.push(ev);
            placed = true;
          }
        }
      }
      if (!placed && tracks.length < maxTracks) {
        tracks.push([ev]);
      }
    }
    return tracks;
  };

  /** Helper: add one `fx.shape(ring)` layer serving a track of non-overlapping ring events. */
  const emitRingTrack = (events: readonly RingEvent[], mainColor: Role, innerColor: Role): void => {
    const first = events[0];
    if (!first) return;
    const activeEvent = (u: number): { ev: RingEvent; lu: number } | null => {
      const t = u * PERIOD;
      let found: { ev: RingEvent; lu: number } | null = null;
      for (const ev of events) {
        if (!found) {
          const dt = wrapPeriod(t - ev.at);
          if (dt < ev.life) found = { ev, lu: dt / ev.life };
        }
      }
      return found;
    };

    const aspect = pix ? 2.0 : 2.22;
    const quadPad = flat ? 1.48 : 1.58;
    const baseExpand = (lu: number): number => 0.24 + 0.76 * ease.outCubic(lu);

    fx.shape(ring, {
      name: 'rings',
      dur: PERIOD,
      pos: (u): Vec2 => {
        const hit = activeEvent(u);
        return hit ? [hit.ev.x, hit.ev.y] : [first.x, first.y];
      },
      size: [
        (u): number => {
          const hit = activeEvent(u);
          if (!hit) return 0;
          if (flat && hit.lu > 0.9) return 0;
          return hit.ev.radius * aspect * quadPad;
        },
        (u): number => {
          const hit = activeEvent(u);
          if (!hit) return 0;
          if (flat && hit.lu > 0.9) return 0;
          return hit.ev.radius * quadPad;
        },
      ],
      color: mainColor,
      color2: innerColor,
      alpha: (u): number => {
        const hit = activeEvent(u);
        if (!hit) return 0;
        if (flat) return hit.lu <= 0.9 ? 1 : 0;
        const fadeIn = clamp01(hit.lu / 0.1);
        const fadeOut = clamp01((1 - hit.lu) / (onDark ? 0.56 : 0.36));
        const peak = hit.ev.echo ? (onDark ? 0.78 : 0.92) : (onDark ? 0.96 : 1);
        return peak * fadeIn * fadeOut;
      },
      glow: flat ? 0 : onDark ? 0.84 : 0.04,
      p: {
        radius: (u): number => {
          const hit = activeEvent(u);
          if (!hit) return 0.14;
          return (onDark ? 0.58 : 0.62) * baseExpand(hit.lu);
        },
        width: (u): number => {
          const hit = activeEvent(u);
          if (!hit) return 0.01;
          if (flat) {
            // Keep flat-theme ring strokes bold inside the padded quad so toon shows vivid colour and pixel stays crisp.
            const w0 = pix ? 0.24 : 0.25;
            const w1 = pix ? 0.135 : 0.14;
            return w0 + (w1 - w0) * ease.out(hit.lu);
          }
          const s0 = onDark ? 0.18 : 0.26;
          const s1 = onDark ? 0.07 : 0.13;
          return s0 + (s1 - s0) * ease.out(hit.lu);
        },
        bloom: flat ? 0 : onDark ? 0.85 : 0.12,
      },
      close: flat ? { size: keys([0, 1], [0.38, 0]) } : { alpha: keys([0, 1], [0.55, 0]) },
    });
  };

  /** Smooth shrink-out near the end of release so flat and soft themes clear completely before GONE. */
  const releaseScale = (io: SimIo): number => {
    if (!io.stopped) return 1;
    const startShrink = GONE * 0.55;
    if (io.sinceStop <= startShrink) return 1;
    return clamp01((GONE - io.sinceStop) / (GONE - startShrink));
  };

  /** Quick settle-in over the first 0.08s while keeping frame 1 readable. */
  const openScale = (t: number): number => 0.72 + 0.28 * clamp01(t / 0.08);

  // ---- Part 1: mist (low chilled frost-spray hovering over the ringed ground plane, drawn behind)
  if (mistAmt > 0) {
    const mistY = Math.max(bandBase + bandH * 0.45, (extFloor?.y ?? -top) + 0.45);
    const mistRate = (flat ? (pix ? 1.3 : 1.7) : 3.0) * fx.p.area * mistAmt * fx.p.density * fx.intensity * (calm ? 0.65 : 1);
    const mistCap = Math.min(130, mistRate);
    fx.sprites({
      name: 'mist',
      sprite: 'puff',
      rate: mistCap,
      life: [0.5, 1],
      from: { shape: 'box', w: fx.p.area * 0.78, h: flat ? 0.7 : 0.6, at: [0, mistY] },
      dir: Math.PI * 0.5,
      spread: 1.2,
      speed: [0.16, 0.44],
      gravity: -0.45,
      drag: 2.4,
      wobble: { amp: 0.12, freq: 1.3 },
      size: flat ? (pix ? [0.072, 0.115] : [0.088, 0.145]) : [0.32, 0.54],
      aspect: flat ? 1.45 : 2.1,
      rot: 0,
      sizeOver: flat ? keys([0, 0], [0.2, 1], [0.68, 0.82], [1, 0]) : ramp(0.65, 1.18, ease.out),
      alpha: flat ? 1 : onDark ? 0.23 : 0.15,
      alphaOver: flat ? 1 : fade(0.24, 0.45),
      color: mistRole,
      glow: flat ? 0 : onDark ? 0.32 : 0.05,
      close: flat ? { size: keys([0, 1], [0.4, 0]) } : { alpha: keys([0, 1], [0.58, 0]) },
    });
  }

  // ---- Part 2: rings (crisp tiny expanding rings at every bounce point; capped at 11 tracks to stay well under draw budget)
  if (primaryRings.length > 0) {
    const primaryTracks = packRingTracks(primaryRings, 6);
    for (const track of primaryTracks) {
      emitRingTrack(track, ringMainRole, ringRimRole);
    }
    // Combine rebound rings and selected concentric echoes into up to 5 secondary tracks.
    const secondaryPool: RingEvent[] = [];
    for (let i = 0; i < secondaryRings.length; i += 1) {
      const sr = secondaryRings[i];
      if (sr) secondaryPool.push(sr);
      if (i % 2 === 0) {
        const er = echoRings[i];
        if (er) secondaryPool.push(er);
      }
    }
    const secondaryTracks = packRingTracks(secondaryPool, 5);
    for (const track of secondaryTracks) {
      emitRingTrack(track, ringEchoRole, ringMainRole);
    }
  } else {
    // Zero-gravity / inverted-gravity fallback: gentle drifting surface ring markers so `rings` stays alive.
    const gentleR = 0.22 * ringScale * 1.5;
    fx.shape(ring, {
      name: 'rings',
      dur: PERIOD,
      pos: [0, bandBase + bandH * 0.4],
      size: [gentleR * 2.1, gentleR],
      color: ringMainRole,
      color2: ringRimRole,
      alpha: flat ? 1 : fade(0.2, 0.4),
      glow: flat ? 0 : 0.5,
      p: { radius: ramp(0.16, 0.56, ease.outCubic), width: ramp(0.18, 0.08, ease.out), bloom: flat ? 0 : 0.6 },
      close: flat ? { size: keys([0, 1], [0.38, 0]) } : { alpha: keys([0, 1], [0.55, 0]) },
    });
  }

  // ---- Part 3: glints (crisp pinpoint contact flash right inside each opening ring)
  fx.sim<null>({
    name: 'glints',
    init: () => null,
    step() {},
    draw(_s, pen, lt, io) {
      if (io.density <= 0) return;
      const out = releaseScale(io);
      const intro = openScale(lt);
      if (out <= 0.005 || intro <= 0.005) return;
      const floorY = io.floor ? io.floor.y : -Infinity;
      const stopT = io.stopped ? lt - io.sinceStop : Infinity;
      const activeCount = Math.max(1, Math.round(bounces.length * clamp01(io.density)));

      for (let i = 0; i < activeCount; i += 1) {
        const b = bounces[i]!;
        const life = 0.15;
        const k = Math.floor((lt - b.at) / PERIOD);
        const start = k * PERIOD + b.at;
        const age = lt - start;
        if (age >= 0 && age < life && start <= stopT + 0.08) {
          const u = clamp01(age / life);
          const vis = (1 - ease.out(u)) * intro * out;
          if (vis > 0.02) {
            const y = Math.max(floorY, b.y);
            if (soft) {
              pen.mark({
                x: b.x, y,
                size: (0.075 + 0.05 * u) * b.size * vis,
                aspect: 1.9,
                rot: 0,
                sprite: 'flare',
                color: glintCoreRole,
                alpha: (onDark ? 0.92 : 0.96) * vis,
                glow: onDark ? 0.9 : 0.15,
                rand: b.r,
              });
              pen.mark({
                x: b.x, y,
                size: (0.085 + 0.075 * ease.outCubic(u)) * b.size,
                aspect: 2.0,
                rot: 0,
                sprite: 'mote',
                color: glintRimRole,
                alpha: (onDark ? 0.55 : 0.65) * vis,
                glow: onDark ? 0.78 : 0.12,
                rand: b.r,
              });
            } else {
              const r = (0.078 + 0.042 * (1 - u)) * b.size * Math.sqrt(vis);
              if (r >= 0.024) {
                pen.mark({
                  x: b.x, y,
                  size: r,
                  aspect: pix ? 1.5 : 1.85,
                  rot: 0,
                  sprite: 'flare',
                  color: u < 0.38 ? glintCoreRole : glintRimRole,
                  alpha: 1,
                  glow: 0,
                  rand: b.r,
                });
              }
            }
          }
        }
      }
    },
  });

  // ---- Part 4: stones (crisp falling and bouncing hailstones synchronized to every tiny ring)
  fx.sim<null>({
    name: 'stones',
    init: () => null,
    step() {},
    draw(_s, pen, lt, io) {
      if (io.density <= 0) return;
      const out = releaseScale(io);
      const intro = openScale(lt);
      if (out <= 0.005 || intro <= 0.005) return;
      const floorY = io.floor ? io.floor.y : -Infinity;
      const stopT = io.stopped ? lt - io.sinceStop : Infinity;
      const activeCount = Math.max(2, Math.round(cycles.length * clamp01(io.density)));

      for (let i = 0; i < activeCount; i += 1) {
        const c = cycles[i]!;
        const settleDur = 0.14;
        const totalDur = zeroG ? c.fallDur : c.fallDur + c.hop1Dur + c.hop2Dur + settleDur;
        const k = Math.floor((lt - c.phase) / PERIOD);
        const start = k * PERIOD + c.phase;
        const age = lt - start;
        if (age >= 0 && age < totalDur && start <= stopT + 0.05) {
          let x = c.startX;
          let y = c.yTop;
          let vx = c.vx0;
          let vy = -c.v0;
          let bounced = false;
          let settleFade = 1;
          let rot = c.rot0 + c.spin0 * age;
          const fy = Math.max(c.groundY, floorY);

          if (zeroG || io.gravity <= 0.05) {
            // Zero or reversed gravity: stones float gently with wind instead of slamming and bouncing.
            const u = clamp01(age / totalDur);
            const dirY = io.gravity < -0.05 ? 1 : -0.18;
            x = c.startX + (c.vx0 + io.wind * 0.25) * age;
            y = Math.max(floorY, (io.gravity < -0.05 ? fy + 0.2 : c.yTop - 0.8) + dirY * (1.8 * age));
            vy = dirY * 1.8;
            settleFade = fade(0.18, 0.3)(u);
          } else if (age < c.fallDur) {
            const dt = age;
            x = c.startX + c.vx0 * dt + Math.max(-half * 0.55, Math.min(half * 0.55, 0.5 * windEff * dt * dt));
            y = Math.max(fy, c.yTop - c.v0 * dt - 0.5 * gEff * dt * dt);
            vx = c.vx0 + windEff * dt;
            vy = -(c.v0 + gEff * dt);
          } else if (age < c.fallDur + c.hop1Dur) {
            bounced = true;
            const dt = age - c.fallDur;
            x = c.x1 + c.vx1 * dt + Math.max(-half * 0.45, Math.min(half * 0.45, 0.5 * windEff * dt * dt));
            y = Math.max(fy, fy + c.vy1 * dt - 0.5 * gEff * dt * dt);
            vx = c.vx1 + windEff * dt;
            vy = c.vy1 - gEff * dt;
            rot = c.rot0 + c.spin0 * c.fallDur + c.spin1 * dt;
          } else if (c.hasHop2 && age < c.fallDur + c.hop1Dur + c.hop2Dur) {
            bounced = true;
            const dt = age - c.fallDur - c.hop1Dur;
            x = c.x2 + c.vx2 * dt + Math.max(-half * 0.3, Math.min(half * 0.3, 0.5 * windEff * dt * dt));
            y = Math.max(fy, fy + c.vy2 * dt - 0.5 * gEff * dt * dt);
            vx = c.vx2 + windEff * dt;
            vy = c.vy2 - gEff * dt;
            rot = c.rot0 + c.spin1 * (age - c.fallDur);
          } else {
            bounced = true;
            const dt = age - c.fallDur - c.hop1Dur - c.hop2Dur;
            x = c.x3 + c.vx2 * 0.25 * dt;
            y = fy;
            vx = c.vx2 * 0.25;
            vy = 0;
            settleFade = clamp01(1 - dt / settleDur);
          }

          const topFade = clamp01((top + 0.2 - y) / 0.65);
          const sideFade = clamp01((half - Math.abs(x)) / 0.45);
          const vis = topFade * sideFade * settleFade * intro * out;
          if (vis > 0.02) {
            const bodyRole: Role = stonesRec
              ? (bounced ? (c.shade < 0.72 ? stoneBounceRole : stoneFallRole) : (c.shade < 0.22 ? stoneBounceRole : stoneFallRole))
              : (bounced && c.shade < 0.4 ? stoneBounceRole : stoneFallRole);
            const speed = Math.hypot(vx, vy);
            const baseR = (soft ? (onDark ? 0.17 : 0.185) : pix ? 0.115 : 0.118) * c.size * stoneScale * c.depth * (bounced ? 0.94 : 1);

            if (soft) {
              const r = baseR * (0.7 + 0.3 * vis);
              if (!bounced && speed > 5.5) {
                const tailLen = Math.min(0.4, speed * 0.022) * stoneScale;
                const ang = Math.atan2(vy, vx);
                pen.mark({
                  x: x - Math.cos(ang) * tailLen * 0.5,
                  y: Math.max(floorY, y - Math.sin(ang) * tailLen * 0.5),
                  size: r * 0.46,
                  aspect: Math.max(1.3, (tailLen / Math.max(0.04, r * 0.46)) * 0.85),
                  rot: ang,
                  sprite: 'spark',
                  color: bodyRole,
                  alpha: (onDark ? 0.28 : 0.34) * vis,
                  glow: onDark ? 0.62 : 0.12,
                  rand: c.r,
                });
              }
              if (onDark) {
                pen.mark({ x, y, size: r * 1.9, sprite: 'mote', color: bodyRole, alpha: 0.36 * vis, glow: 0.8, rand: c.r });
              } else {
                pen.mark({ x, y, size: r * 1.5, sprite: 'mote', color: bodyRole, alpha: 0.45 * vis, glow: 0.04, rand: c.r });
              }
              pen.mark({ x, y, size: r * (onDark ? 1 : 1.08), sprite: 'disc', color: bodyRole, alpha: (onDark ? 0.98 : 1) * vis, glow: onDark ? 0.45 : 0.02, rand: c.r });
              pen.mark({
                x: x - r * 0.2,
                y: Math.max(floorY, y + r * 0.2),
                size: r * 0.5,
                sprite: 'disc',
                color: stoneCoreRole,
                alpha: (onDark ? 0.95 : 0.65) * vis,
                glow: onDark ? 0.85 : 0.02,
                rand: c.r,
              });
            } else {
              const r = baseR * Math.sqrt(vis);
              if (r >= 0.028) {
                pen.mark({ x, y, size: r, sprite: 'mote', color: bodyRole, alpha: 1, glow: 0, rot, rand: c.r });
                if (!pix && r >= 0.052) {
                  pen.mark({
                    x: x - r * 0.22,
                    y: Math.max(floorY, y + r * 0.22),
                    size: r * 0.38,
                    sprite: 'mote',
                    color: stoneCoreRole,
                    alpha: 1,
                    glow: 0,
                    rand: c.r,
                  });
                }
              }
            }
          }
        }
      }
    },
  });

  // ---- Part 5: droplets (tiny splash flecks springing from each hailstone bounce)
  if (dropCount > 0) {
    fx.sim<null>({
      name: 'droplets',
      init: () => null,
      step() {},
      draw(_s, pen, lt, io) {
        if (io.density <= 0) return;
        const out = releaseScale(io);
        const intro = openScale(lt);
        if (out <= 0.005 || intro <= 0.005) return;
        const floorY = io.floor ? io.floor.y : -Infinity;
        const stopT = io.stopped ? lt - io.sinceStop : Infinity;
        const activeCount = Math.max(1, Math.round(bounces.length * clamp01(io.density)));
        const gDrop = GRAVITY * 0.85 * io.gravity;

        for (let i = 0; i < activeCount; i += 1) {
          const b = bounces[i]!;
          const k = Math.floor((lt - b.at) / PERIOD);
          const start = k * PERIOD + b.at;
          const age = lt - start;
          if (age >= 0 && age < 0.4 && start <= stopT + 0.06) {
            const fy = Math.max(b.y, floorY);
            for (const d of b.drops) {
              if (age < d.life) {
                const u = clamp01(age / d.life);
                const vis = clamp01((1 - u) / 0.45) * intro * out;
                if (vis > 0.02) {
                  const vx0 = Math.cos(d.ang) * d.speed;
                  const vy0 = Math.sin(d.ang) * d.speed;
                  const x = b.x + vx0 * age + 0.5 * io.wind * age * age;
                  if (Math.abs(x) <= half * 0.96) {
                    const y = Math.max(fy, fy + 0.04 + vy0 * age - 0.5 * gDrop * age * age);
                    const rot = d.rot + d.spin * age;
                    const baseR = (soft ? 0.095 : pix ? 0.064 : 0.082) * d.size;

                    if (soft) {
                      pen.mark({
                        x, y,
                        size: baseR * (0.52 + 0.48 * vis),
                        aspect: 1.5,
                        rot,
                        sprite: 'shard',
                        color: dropletRole,
                        alpha: (onDark ? 0.94 : 0.96) * vis,
                        glow: onDark ? 0.78 : 0.14,
                        rand: d.r,
                      });
                    } else {
                      const r = baseR * Math.sqrt(vis);
                      if (r >= 0.024) {
                        pen.mark({
                          x, y,
                          size: r,
                          aspect: pix ? 1 : 1.28,
                          rot,
                          sprite: 'shard',
                          color: dropletRole,
                          alpha: 1,
                          glow: 0,
                          rand: d.r,
                        });
                      }
                    }
                  }
                }
              }
            }
          }
        }
      },
    });
  }

  // Cool ambient shimmer paired with the contact glints along the bounce surface.
  fx.light({
    name: 'glints',
    pos: [0, bandBase + bandH * 0.5],
    color: ringMainRole,
    intensity: (u) => (0.38 + 0.12 * Math.sin(u * Math.PI * 6)) * Math.min(1.5, fx.p.density),
    radius: fx.p.area * 0.78,
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  fx.sound('rain', { loop: true, pitch: 1.5, volume: Math.min(1, 0.28 + 0.24 * fx.p.density) });
  fx.sound('hit', { at: 0.16, pitch: 1.9, volume: Math.min(0.55, 0.2 + 0.14 * stoneScale) });
  fx.sound('pop', { when: 'stop', at: 0.14, pitch: 1.75, volume: 0.28 });
  fx.feel({ at: 0.16, shake: Math.min(0.14, 0.04 * stoneScale * fx.intensity) });
}

export default defineEffect({
  id: 'weather.hail-rings',
  title: 'Bouncing hailstones with tiny rings',
  category: 'weather',
  use: 'Hailstones fall and bounce across a surface while opening tiny concentric rings at every impact; play centred on the stormy ground and stop it when the hail passes.',
  find: {
    en: [
      'bouncing hailstones with tiny rings',
      'hailstones with tiny rings',
      'bouncing hail rings',
      'hail ripples',
      'hailstone ripples',
      'hail puddle rings',
      'bouncing ice rings',
      'hail impact rings',
      'weather',
    ],
    zh: ['弹跳冰雹小水圈', '冰雹涟漪', '冰雹弹跳波纹', '冰粒水圈', '天气'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.14,
  extent: 4.1,
  extentMax: 8.2,
  elemental: true,
  kind: 'drops',
  objects: [],
  params: {
    density: { default: 1, min: 0.35, max: 2.4, about: 'How heavily hailstones fall and ring the surface: 0.35 scattered taps, 1 steady hail, 2.4 dense storm.' },
    stoneSize: { default: 1, min: 0.6, max: 1.75, about: 'Size of each falling and bouncing hailstone: 0.6 fine pellets, 1 pea-sized hail, 1.75 heavy stones.' },
    ringSize: { default: 1, min: 0.55, max: 1.85, about: 'Radius of the tiny expanding rings blooming at each hailstone bounce.' },
    ringDuration: { default: 0.4, min: 0.18, max: 0.68, about: 'How long each tiny bounce ring expands and lingers in seconds before vanishing.' },
    bounce: { default: 0.58, min: 0.18, max: 0.85, about: 'How high and how many times hailstones rebound: 0.18 short hops, 0.85 lively multi-bounces.' },
    area: { default: 6.8, min: 3.2, max: 13.5, about: 'Horizontal width of the hail and ring zone in units, centred on the origin.' },
    height: { default: 5.6, min: 3.4, max: 9.0, about: 'Vertical fall height in units, from where hailstones enter above to the bounce plane below.' },
    droplets: { default: 2.5, min: 0, max: 6, about: 'Tiny splash droplets and ice flecks kicked up by each hailstone bounce; 0 for none.' },
    mist: { default: 0.85, min: 0, max: 2.0, about: 'Thickness of the low chilled mist hanging over the ringed ground; 0 for none.' },
  },
  variants: {
    puddlePatter: {
      about: 'Light bouncing hailstones on wet ground with wider, slower-lingering tiny rings and no ground mist.',
      params: { density: 0.82, stoneSize: 0.92, ringSize: 1.55, ringDuration: 0.64, mist: 0 },
      pitch: 1.15,
    },
    squall: {
      about: 'A fierce hail squall: dense rapid hailstones with high rebounds, snappy tight rings and busy splash droplets.',
      params: { density: 2.1, bounce: 0.8, ringDuration: 0.24, droplets: 5 },
      volume: 1.25,
    },
    heavyStones: {
      about: 'Oversized heavy hailstones slamming down with bold surface rings and thick cold ground mist.',
      params: { density: 0.68, stoneSize: 1.68, ringSize: 1.48, bounce: 0.7, mist: 1.7 },
      pitch: 0.78,
    },
    acidDrop: {
      about: 'Glowing toxic green hailstones sizzling into bright caustic rings across the ground.',
      colors: ['#8aff3d', '#249e48', '#e8ff70'],
      params: { ringSize: 1.32, ringDuration: 0.52, droplets: 4 },
      glow: 1.35,
    },
    emberHail: {
      about: 'Scorching orange-gold cinder stones skipping off the ground in bright glowing ember rings.',
      colors: ['#ff8822', '#c82418', '#ffe052'],
      params: { density: 1.35, bounce: 0.74, ringSize: 1.22, droplets: 4 },
      glow: 1.3,
      pitch: 0.9,
    },
    screenRipples: {
      about: 'A broad field of smaller hailstones bouncing gently so wide, slow rings spread right across the screen at every strike.',
      params: { area: 9, density: 1.7, stoneSize: 0.95, ringSize: 1.85, ringDuration: 0.68, bounce: 0.58, droplets: 4, mist: 0.25 },
      pitch: 1.06,
    },
    dryPatter: {
      about: 'Soft sparse patter of small warm dry pellets tapping the ground with barely a bounce, brief tiny rings and no mist or splash.',
      colors: ['#e6b45a', '#9a6a2a', '#fff0c8'], params: { density: 0.84, stoneSize: 0.95, ringSize: 1.32, ringDuration: 0.52, bounce: 0.24, height: 4.6, area: 6.4, droplets: 0, mist: 0 },
      edge: 0.8, intensity: 0.72, speed: 0.88, glow: 0.85, volume: 0.8, pitch: 1.35,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
