// Build-time specialization hints substituted only in engine-scoped slim prebuilt runtimes.
// Always neutral in TypeScript source, ESM modules, openvfx.js and openvfx.all.js.
export const FIXED_TARGET: 'gl2' | 'three' | null = null;
export const SLIM_2D = false;
export const SLIM_RUNTIME = false;
