// Shared three.js renderer helpers (scene root lookup, render-target scoping and error formatting).
import type * as T from 'three';

/** Find the enclosing THREE.Scene of `group`, if it is attached to one. */
export function hostSceneOf(group: T.Object3D): T.Scene | null {
  let root: T.Object3D = group;
  while (root.parent) root = root.parent;
  return root !== group && (root as T.Scene).isScene === true ? (root as T.Scene) : null;
}

/** Run `fn` with `target` bound on `gl`, restoring the previous render target, cube face and mip level. */
export function withRenderTarget<R>(
  gl: T.WebGLRenderer,
  target: T.WebGLRenderTarget | null,
  fn: () => R,
): R {
  const previous = gl.getRenderTarget();
  const face = gl.getActiveCubeFace();
  const mip = gl.getActiveMipmapLevel();
  try {
    if (target !== previous) gl.setRenderTarget(target);
    return fn();
  } finally {
    if (
      gl.getRenderTarget() !== previous
      || gl.getActiveCubeFace() !== face
      || gl.getActiveMipmapLevel() !== mip
    ) {
      gl.setRenderTarget(previous, face, mip);
    }
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
