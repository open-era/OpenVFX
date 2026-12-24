import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { aperturePull, lakePrint, printFinish } from '../../shapes/sepia-photo-focus.ts';

export default defineEffect({
  id: 'screen.sepia-photo-focus',
  title: 'Sepia photo fading into focus',
  category: 'screen',
  kind: 'wash',
  objects: [],
  use: 'Play at the centre of a flashback to bring a blurred scene into focus as a warm photographic print.',
  find: {
    en: ['sepia photo fading into focus', 'old photograph slowly sharpening', 'vintage snapshot developing', 'soft focus flashback', 'sepia lens pull'],
    zh: ['棕褐色老照片逐渐清晰', '旧照片对焦', '复古相片显影', '回忆渐显'],
  },
  events: ['scene.change'],
  needs: ['scene-image'],
  timing: 'once',
  duration: 3.6,
  extent: 2.5,
  params: {
    blur: { default: 1, min: 0.45, max: 1.5, about: 'Initial lens softness relative to the normal defocus.' },
    focusTime: { default: 0.56, min: 0.32, max: 0.72, about: 'Fraction of the play before the detail resolves completely.' },
    exposure: { default: 0.32, min: 0.16, max: 0.5, about: 'Fraction of the play taken to bring up the print.' },
    tone: { default: 0.56, min: 0.25, max: 0.85, about: 'Density of the warm photographic wash.' },
    vignette: { default: 0.72, min: 0.3, max: 1, about: 'Depth of the burned-in corners.' },
    grain: { default: 0.38, min: 0.1, max: 0.95, about: 'Strength of the fine silver grain as the image resolves.' },
  },
  variants: {
    album: { about: 'A slowly developed, heavily vignetted album print.', speed: 0.78, params: { blur: 1.45, focusTime: 0.71, vignette: 1, grain: 0.85 } },
    cyanotype: { about: 'A deep blue sun print with a long exposure.', colors: ['#4282aa', '#142f51', '#c3eded'], params: { exposure: 0.49, tone: 0.72, grain: 0.2 } },
    proof: { about: 'A quick silver proof with light corners and little grain.', colors: ['#98948b', '#292527', '#f9f8ef'], speed: 1.4, params: { focusTime: 0.33, blur: 0.6, grain: 0.12, vignette: 0.32 } },
    logbook: { about: 'Warm sepia ink on aged paper, slowly fading in like a logbook entry.', colors: ['#8f6034', '#3f2615', '#efe0c4'], speed: 0.78, params: { exposure: 0.46, tone: 0.72, vignette: 0.38, grain: 0.16, blur: 0.75, focusTime: 0.64 } },
  },
  build(fx) {
    const { blur, focusTime, exposure, tone, vignette, grain } = fx.p as Record<
      'blur' | 'focusTime' | 'exposure' | 'tone' | 'vignette' | 'grain', number>;
    const phase = fx.rand.next();
    const calm = !!fx.reduced;
    const focus = (u: number) => ease.smooth(clamp01((u - 0.06) / (focusTime - 0.06)));
    const opening = (u: number) => ease.smooth(clamp01(u / exposure));
    const lift = (u: number) => 1 - ease.smooth(clamp01((u - 0.77) / 0.2));
    const visible = (u: number) => opening(u) * lift(u);
    const softness = (u: number) => (1 - focus(u)) * blur * (calm ? 0.45 : 1);
    const strength = Math.min(1.25, Math.sqrt(fx.intensity));
    const tinted = fx.recoloured('image');
    const image = {
      name: 'image', size: 2.4, alpha: visible,
      color: tinted ? 'primary' : 'gold', color2: tinted ? 'secondary' : 'gold', color3: tinted ? 'accent' : 'gold',
      p: { blur: softness, exposure: opening, phase, natural: tinted ? 0 : 1 },
    } as const;
    // Symmetric lens samples converge on the original pixel. Without a scene, soften
    // the actual contours and high frequencies of a little lakeside photograph.
    if (calm) fx.shape(lakePrint, image);
    else fx.post(aperturePull, {
      name: 'image', alpha: u => ease.smooth(clamp01(u / 0.09)) * lift(u),
      p: { blur: softness, phase }, fallback: { shape: lakePrint, spec: image },
    });
    for (const [mode, name, role] of [[0, 'emulsion', 'primary'], [1, 'corners', 'secondary'], [2, 'grain', 'accent']] as const) {
      const natural = !fx.recoloured(name);
      fx.post(printFinish, {
        name, color: natural ? 'gold' : role, alpha: visible,
        p: { mode, phase, natural: natural ? 1 : 0, focus,
          amount: strength * (mode === 0 ? tone : mode === 1 ? vignette : grain) * (calm ? 0.65 : 1) },
      });
    }
    fx.sound('sweep', { at: 0.08, volume: 0.24, pitch: 0.82 });
    fx.signal('focused', 3.6 * focusTime);
  },
});
