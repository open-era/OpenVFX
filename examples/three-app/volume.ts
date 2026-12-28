import * as THREE from 'three';
import { mountThree } from '../../hosts/three.ts';
import type { EffectDef } from '../../core/types.ts';
import { cinematic } from '../../themes/cinematic.ts';
import { billow } from '../../shapes/matter.ts';

/** A depth prepass of just the opaque scene, then the ordinary scene with effects. */
export function stage(canvas: HTMLCanvasElement, volumes: boolean, count = 1, sequence?: string, url?: string) {
  const renderer = new THREE.WebGLRenderer({ canvas });
  const w = canvas.width, h = canvas.height;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#141d2a');
  const camera = new THREE.PerspectiveCamera(42, w / h, .1, 40);
  const floor = new THREE.GridHelper(16, 32, 0x596579, 0x303c4f);
  scene.add(floor);
  const post = new THREE.Mesh(new THREE.BoxGeometry(.18, 2.4, .22), new THREE.MeshBasicMaterial({ color: '#e5a454' }));
  post.position.set(.35, 1.2, .13);
  scene.add(post);
  const opaque = new THREE.WebGLRenderTarget(w, h, { depthTexture: new THREE.DepthTexture(w, h) });
  const effect: EffectDef = {
    id: 'smoke.cloud', category: 'smoke', title: 'Cloud', timing: 'once', duration: 3, extent: 2,
    use: 'An upright cloud passing through a post.', find: { en: ['cloud', 'smoke'], zh: ['烟', '云'] }, events: [], params: {},
    build(fx) {
      fx.volume({ name: 'cloud', sequence, fallback: billow, material: 'smoke', pos: [0, 1.05], size: [1.37, 1.2],
        thickness: .62, density: 1.55, turbulence: 1.45, flow: .7, p: { age: u => u, light: 2.4 }, alpha: .98 });
      fx.light({ name: 'key', color: 'accent', intensity: 2.8, pos: [-.85, 1.52], radius: 2.7 });
    },
  };
  const host = mountThree(THREE, { scene, camera, effects: [effect], theme: cinematic, lights: true,
    volumes: volumes && sequence && url ? { sequences: { [sequence]: url }, onError: console.error } : volumes,
    softParticles: { depth: opaque.depthTexture!, distance: .08 }, warm: false });
  for (let i = 0; i < count; i++) host.vfx.play(effect, { seed: i + 31, x: (i - (count - 1) / 2) * Math.min(1.5, 4 / count) });
  function draw(angle: number, age = 1.2) {
    camera.position.set(Math.sin(angle) * 5, 2.15, Math.cos(angle) * 5);
    camera.lookAt(0, 1, 0);
    host.seek(age);
    host.renderer.object.visible = false;
    renderer.setRenderTarget(opaque);
    renderer.render(scene, camera);
    host.renderer.object.visible = true;
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  }
  return { draw, renderer, host, dispose() {
    host.dispose(); opaque.dispose(); post.geometry.dispose(); post.material.dispose(); floor.dispose(); renderer.dispose();
  } };
}

if (typeof document !== 'undefined') {
  const canvases = document.querySelectorAll<HTMLCanvasElement>('canvas[data-cloud]');
  if (canvases.length === 2) {
    const key = new URLSearchParams(location.search).get('sequence');
    const sequence = key === 'plume' || key === 'rolling-smoke' ? key : undefined;
    const views = [stage(canvases[0]!, false), stage(canvases[1]!, true, 1, sequence, sequence && './' + sequence + '.json')];
    function orbit(t: number) {
      for (const view of views) view.draw(t * .00035, 1.2 + .45 * Math.sin(t * .001));
      requestAnimationFrame(orbit);
    }
    requestAnimationFrame(orbit);
  }
}
