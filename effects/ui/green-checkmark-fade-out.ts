import { defineEffect, ease, fall, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { approvalTick } from '../../shapes/approval-tick.ts';

export default defineEffect({
  id: 'ui.green-checkmark-fade-out',
  title: 'Green checkmark fade out',
  category: 'ui',
  use: 'Center on a saved setting or completed task to show a green tick that holds briefly and fades away.',
  find: {
    en: ['green checkmark fade out', 'success tick fading away', 'check mark confirmation', 'saved indicator', 'completed task check', 'verified icon'],
    zh: ['绿色对勾淡出', '成功打勾', '保存成功提示', '任务完成勾号', '确认标记消失'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 1,
  extent: 1.65,
  extentMax: 2.35,
  kind: 'glyph',
  objects: [],
  params: {
    radius: { default: 1.12, min: 0.78, max: 1.45, about: 'Size of the check and its surrounding accents.' },
    weight: { default: 0.127, min: 0.085, max: 0.18, about: 'Stroke radius of the check relative to its size.' },
    elbow: { default: -0.19, min: -0.32, max: -0.08, about: 'Horizontal position of the bend between the two strokes.' },
    depth: { default: 0.45, min: 0.32, max: 0.59, about: 'How far the bend dips below the center.' },
    hold: { default: 0.34, min: 0.16, max: 0.54, about: 'Seconds at full strength before the tick starts fading.' },
    polish: { default: 0.58, min: 0.15, max: 1, about: 'Strength of the beveled edge and traveling reflection.' },
    count: { default: 8, min: 3, max: 16, about: 'Number of short rays thrown out around the tick.' },
    reach: { default: 0.36, min: 0.17, max: 0.5, about: 'Distance the confirmation rim travels beyond the check.' },
  },
  variants: {
    quiet: { about: 'A small plain tick for a list of saved items.', scale: 0.7, params: { weight: 0.1, polish: 0.15 }, parts: { rays: { off: true }, rim: { off: true } } },
    verified: { about: 'A heavier blue tick with a longer hold for verification.', colors: ['#259cff', '#144391', '#59e4ff'], params: { weight: 0.17, hold: 0.52, depth: 0.51 }, speed: 0.82 },
    milestone: { about: 'A wide gold shower and a deep bend for a major completion.', colors: ['#ffce45', '#b45c12', '#fff2a0'], params: { count: 16, reach: 0.5, depth: 0.56, polish: 1 }, scale: 1.2 },
    cockpit: { about: 'A cool cyan instrument tick that dims out slowly with no burst, for a lit cockpit task list switching off.', colors: ['#35d2f5', '#0f4f6b', '#c9f4ff'], params: { hold: 0.42, weight: 0.11, polish: 0.18, elbow: -0.16, depth: 0.4 }, parts: { rays: { off: true }, rim: { off: true } }, speed: 0.5, glow: 0.45 },
  },
  build(fx) {
    const { radius, weight, elbow, depth, hold, polish, count, reach } = fx.p as Record<
      'radius' | 'weight' | 'elbow' | 'depth' | 'hold' | 'polish' | 'count' | 'reach', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const end = flat ? 0.88 : 0.94;
    const fade = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - hold) / (end - hold)));
      return 1 - t * t * (3 - 2 * t);
    };
    const size = (u: number) => r * (1 + 0.08 * Math.pow(Math.max(0, 1 - u / 0.2), 3)) * (flat ? fade(u) : 1);
    const alpha = flat ? 1 : fade;
    const shine = ramp(-1.1, 1.22, ease.out);
    fx.shape(ring, {
      name: 'rim', dur: 0.32, size: r * (1.1 + reach), color: 'accent', color2: 'core',
      p: { radius: ramp(1.08 / (1.1 + reach), 0.93, ease.outCubic), width: ramp(0.068, 0, ease.out) },
      alpha: flat ? 1 : fall(0.06), glow: 0.32,
    });
    fx.sprites({
      name: 'rays', at: 0.04, count: Math.round(count * fx.intensity), life: [0.2, 0.34],
      from: { shape: 'ring', r: r * 0.96 }, sprite: 'spark', speed: [r * reach * 3, r * reach * 5], drag: 5,
      size: [r * 0.052, r * 0.072], aspect: [2.1, 3.1], sizeOver: fall(0.22),
      color: ['core', 'accent', 'secondary'], glow: 0.4,
    });
    fx.shape(approvalTick, {
      name: 'border', dur: 1, size, alpha: flat ? 1 : u => fade(u) ** 4, color: 'secondary', color2: 'secondary', color3: 'secondary',
      p: { weight: weight + 0.038, elbow, depth, polish: 0, shine },
    });
    fx.shape(approvalTick, {
      name: 'check', dur: 1, size, alpha, color: 'good', color2: 'secondary', color3: 'core', glow: 0.12,
      p: { weight, elbow, depth, polish, shine },
    });
    fx.sound('hit', { volume: 0.16, pitch: 1.6 });
  },
});
