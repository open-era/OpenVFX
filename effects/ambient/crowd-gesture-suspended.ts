import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { heldSpectator, suspendedBeat } from '../../shapes/ambient-crowd-gesture-suspended.ts';

type Controls = 'count' | 'span' | 'tiers' | 'reach' | 'holdTime' | 'lift' | 'badge' | 'sway';
const duration = 2.8;
const freeze = 0.29;
const unit = (n: number) => Math.max(0, Math.min(1, n));
const step = (n: number) => ease.smooth(unit(n));

function crowd(fx: Fx<Controls>, calm: boolean) {
  const { count, span, tiers, reach, holdTime, lift, badge, sway } = fx.p;
  const seats = Math.round(count);
  const pitch = 2 * span / seats;
  const resume = freeze + holdTime;
  const strength = Math.min(1.2, Math.sqrt(fx.intensity));
  // Arrest the gesture mid-stroke, not at the natural top of the cheer.
  const clock = (u: number) => Math.min(u, freeze) + Math.max(0, u - resume) * 0.32 / (0.88 - resume);
  const entry = (u: number, offset: number) => step((u - offset) / 0.105) * (1 - step((u - 0.785 - offset) / 0.14));
  for (const back of [true, false]) {
    const n = seats - (back ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const center = i - (n - 1) * 0.5;
      const x = center * pitch;
      const variation = fx.rand.next();
      const reveal = (u: number) => entry(u, (back ? 0 : 0.032) + 0.018 * variation);
      const scale = pitch * (back ? 0.82 : 0.96) * (0.94 + variation * 0.1);
      const y = pitch * ((back ? 0.5 : -0.5) * tiers - 0.2 + (variation - 0.5) * 0.13);
      const lead = fx.rand.next() < 0.5 ? -1 : 1;
      const lag = 0.055 * fx.rand.next();
      // Stand each spectator upright in space on its own depth lane: the upper tier sits
      // behind, the front tier in front, seats stagger a little, and every figure turns
      // slightly toward the centre of the section as the cheer lifts it off its seat.
      const arc = center / Math.max(1, n * 0.5);
      const z = (back ? -0.5 : 0.5) + (variation - 0.5) * 0.36 + (i % 2 ? 0.09 : -0.09) - 0.24 * arc * arc;
      const yaw = Math.max(-0.4, Math.min(0.4, -center * 0.09 + lead * (0.04 + 0.05 * variation)));
      const facing: [number, number, number] = [Math.sin(yaw), 0, Math.cos(yaw)];
      const arm = (side: number) => {
        const delay = lag + (side === lead ? 0 : 0.055 + 0.115 * fx.rand.next());
        const top = lift * (0.9 + 0.1 * fx.rand.next());
        return (u: number) => {
          const t = clock(u) - delay;
          const rise = step((t - 0.03) / 0.32);
          const lower = step((t - 0.36) / 0.215);
          const pose = rise * (1 - lower);
          return 0.15 + (top - 0.15) * (calm ? 0.49 + 0.27 * pose : pose);
        };
      };
      const spring = (u: number) => Math.sin(Math.PI * unit((clock(u) - lag) / 0.55));
      fx.shape(heldSpectator, {
        name: back ? 'upperTier' : 'frontTier', dur: duration, facing,
        pos: (u): [number, number, number] => [x, y + scale * spring(u) * (calm ? 0.035 : 0.17) * strength,
          z + scale * spring(u) * (calm ? 0.02 : 0.07) * strength],
        size: scale, alpha: u => reveal(u) > 0 ? 1 : 0, glow: 0,
        color: back ? 'secondary' : i % 3 === 1 ? 'accent' : 'primary',
        color2: back ? 'primary' : 'secondary', color3: back ? 'primary' : 'accent',
        p: {
          reveal, left: arm(-1), right: arm(1), reach, build: 0.94 + 0.13 * variation, trim: lead,
          lean: u => lead * sway * (calm ? 0.25 : 1) * Math.sin((clock(u) - lag) * 8.2),
        },
      });
    }
  }
  const lock = (u: number) => step((u - freeze + 0.04) / 0.068) * (1 - step((u - resume) / 0.067));
  const markPos: [number, number, number] = [0, pitch * (tiers * 0.5 + 0.94), 0.78];
  fx.shape(suspendedBeat, {
    name: 'pauseMark', dur: duration, pos: markPos, facing: 'upright',
    size: u => badge * pitch * lock(u), color: 'primary', color2: 'accent', glow: 0.18,
    p: { lock },
  });
  fx.signal('freeze', freeze * duration);
  fx.signal('resume', resume * duration);
  fx.sound('rise', { at: 0.14, pitch: 0.8, volume: 0.32 });
  fx.sound('click' as Parameters<typeof fx.sound>[0], { at: freeze * duration, volume: 0.56 });
  fx.sound('whoosh', { at: resume * duration, pitch: 1.25, volume: 0.38 });
}

export default defineEffect({
  id: 'ambient.crowd-gesture-suspended',
  title: 'Crowd frozen mid-cheer',
  category: 'ambient',
  use: 'Place at the centre of a spectator section when time stops with hands halfway up, then let the crowd finish the cheer on release.',
  find: {
    en: ['crowd gesture suspended', 'audience frozen mid gesture', 'time stop in the stands', 'spectators caught mid cheer', 'raised arms freeze and resume'],
    zh: ['人群动作悬停', '观众举手定格', '看台时间暂停', '欢呼到一半静止', '球迷恢复欢呼'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 4.4, extentMax: 5.7,
  kind: 'figure', objects: ['upperTier', 'frontTier'],
  params: {
    count: { default: 6, min: 5, max: 8, about: 'Number of spectators across the front tier, rounded to whole people.' },
    span: { default: 4.2, min: 3, max: 5.4, about: 'Half the width of the crowd in world units.' },
    tiers: { default: 0.85, min: 0.65, max: 1.12, about: 'Height between the two tiers in seat widths.' },
    reach: { default: 1, min: 0.78, max: 1.18, about: 'Length of the raised arms relative to the jerseys.' },
    holdTime: { default: 0.33, min: 0.15, max: 0.43, about: 'Fraction of the play held completely still between the two signals.' },
    lift: { default: 0.96, min: 0.74, max: 1, about: 'How far the crowd lifts its hands to finish the cheer.' },
    badge: { default: 0.76, min: 0.48, max: 1.06, about: 'Size of the pause mark in seat widths.' },
    sway: { default: 0.09, min: 0.02, max: 0.15, about: 'Sideways lean of the shoulders as the leading hand goes up.' },
  },
  variants: {
    closeUp: {
      about: 'A small group leans into a slow, high reach for a close reaction shot.',
      params: { count: 5, sway: 0.15, reach: 1.18, holdTime: 0.42, tiers: 1.04 }, speed: 0.8,
    },
    packedHouse: {
      about: 'A wide bank of tightly seated fans stops for a beat during a fast match.',
      params: { count: 8, span: 5.35, tiers: 0.69, holdTime: 0.17, badge: 1 }, speed: 1.24,
      colors: ['#ffad37', '#9e2355', '#ffe8bc'],
    },
    silentGallery: {
      about: 'A quiet blue gallery holds a restrained salute without a pause symbol.',
      colors: ['#659bff', '#3e498f', '#a2f6e9'], parts: { pauseMark: { off: true } },
      params: { lift: 0.76, reach: 0.8, span: 3.3, sway: 0.03 }, volume: 0,
    },
  },
  build(fx) { crowd(fx, false); },
  reduced(fx) { crowd(fx, true); },
});
