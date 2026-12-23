// Custom shape for tech.race-telemetry-wall: a dark pit-wall bank of twelve monitors whose bezels light up
// left-to-right, flicker through static, and settle into crisp telemetry grids with scrolling scan lines.
import { defineShape } from '../core/define.ts';

/**
 * Multi-screen motorsport pit-wall monitor bank (default 4x3 = 12 screens) powering on in a left-to-right stagger.
 * - c0: illuminated monitor bezels and crisp telemetry grid lines (primary)
 * - c1: pit-wall chassis, recessed standby glass and settled grid backing (secondary)
 * - c2: power-on static burst, scrolling scan lines and active status pips (accent)
 * Clean on flat themes (EDGE < 0.2): crisp inked console frame, solid screen panels, clean close cutoff.
 */
export const telemetryWall = defineShape({
  name: 'telemetry-wall',
  about: 'A multi-screen race pit-wall bank powering on left-to-right from static flicker into telemetry grids and scan lines.',
  params: {
    power: 0.0,
    stagger: 0.52,
    glow: 1.0,
    bezel: 1.0,
    cols: 4.0,
    scan: 1.4,
    aspect: 2.15,
    open: 1.0,
    bloom: 1.0,
    phase: 0.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float aspect = max(p_aspect, 1.0);
  float scale = clamp(p_open, 0.0, 1.2);
  float halfW = 0.88 * scale;
  float halfH = 0.76 * scale;

  // Outer pit-wall monitor bank housing SDF in isotropic coordinates.
  vec2 iso = vec2(uv.x * aspect, uv.y);
  vec2 box = vec2(halfW * aspect, halfH);
  float cornerR = min(halfH * 0.1, 0.08);
  vec2 q = abs(iso) - max(box - vec2(cornerR), vec2(0.0));
  float dOuter = (length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - cornerR) / aspect;

  // Clean cutoff on flat themes during close so it shuts cleanly without shrinking to a tiny badge.
  float flatAlive = step(max(0.75 * px, 0.16), halfH);
  float alive = mix(flatAlive, 1.0, step(0.2, EDGE));
  float bodyCov = fillw(dOuter, 0.28) * alive;

  // Soft pit-wall glow outside the console on soft themes only, scaling with glowRamp and power progress.
  float outerFade = (1.0 - smoothstep(0.9, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.y)));
  float glowAmt = clamp(p_glow, 0.35, 1.8) * smoothstep(0.02, 0.35, p_power);
  float haloAmt = EDGE * p_bloom * 0.34 * glowAmt * halo(max(dOuter, 0.0), 0.17) * outerFade * step(0.04, halfH);
  float cover = max(bodyCov, haloAmt);

  // ---- Subdivide inner bank into cols x 3 individual monitors (default 4 x 3 = 12 screens).
  float cols = clamp(floor(p_cols + 0.5), 3.0, 6.0);
  float rows = 3.0;
  vec2 norm = (uv / max(vec2(halfW, halfH), vec2(0.05))) * 0.5 + 0.5;
  vec2 grid = clamp(norm, 0.0, 0.999) * vec2(cols, rows);
  vec2 cell = floor(grid);
  vec2 cf = fract(grid);

  // Per-panel bezel frame inset (controlled by bezelDepth), with a crisp dark chassis seam separating all 12 screens.
  float bz = clamp(0.1 * p_bezel, 0.05, 0.19);
  float bx = bz * (rows / cols) * 1.15;
  float gapY = 0.042;
  float gapX = gapY * (rows / cols) * 1.15;
  float inPanel = step(gapX, cf.x) * step(cf.x, 1.0 - gapX) * step(gapY, cf.y) * step(cf.y, 1.0 - gapY);
  float inGlass = step(bx + gapX, cf.x) * step(cf.x, 1.0 - bx - gapX) * step(bz + gapY, cf.y) * step(cf.y, 1.0 - bz - gapY);
  float onBezel = inPanel * (1.0 - inGlass);

  // Left-to-right staggered boot clock per monitor panel (slight row cascade for organic race-wall boot).
  float colFrac = cell.x / max(cols - 1.0, 1.0);
  float rowFrac = (rows - 1.0 - cell.y) / max(rows - 1.0, 1.0);
  float tOn = colFrac * p_stagger + rowFrac * (p_stagger * 0.16);
  float age = p_power - tOn;

  // Boot states for this panel:
  // 1) Standby (age < 0): dark recessed glass + tiny standby LED pip
  // 2) Bezel wake + static burst (0 <= age < 0.22): lit bezel + flickering static grains
  // 3) Settled telemetry grid (age >= 0.22): crisp data grid + rolling green/accent scan line
  float awake = smoothstep(-0.01, 0.04, age);
  float staticEnv = smoothstep(0.0, 0.03, age) * (1.0 - smoothstep(0.14, 0.24, age));
  float settled = smoothstep(0.14, 0.24, age);
  float wakeFlash = exp(-max(age, 0.0) * 14.0) * awake;

  // Stepped static burst noise inside the panel glass during boot flicker.
  float statStep = floor(T * 24.0);
  vec2 statCell = floor(cf * vec2(10.0, 7.0));
  float statNoise = hash21(mod(statCell + cell * 13.0 + vec2(statStep * 3.1, p_phase * 29.0), 47.0));
  float staticBurst = step(0.42, statNoise) * staticEnv;

  // Settled telemetry grid (4x3 fine sub-divisions inside each monitor) + rolling scan line + waveform tick.
  vec2 gLocal = (cf - vec2(bx, bz)) / max(vec2(1.0 - 2.0 * bx, 1.0 - 2.0 * bz), vec2(0.1));
  float gx = (1.0 - smoothstep(0.03, 0.09, abs(fract(gLocal.x * 4.0) - 0.5)));
  float gy = (1.0 - smoothstep(0.04, 0.11, abs(fract(gLocal.y * 3.0) - 0.5)));
  float gridLines = max(gx, gy);

  // Rolling telemetry scan line drifting smoothly down each settled monitor.
  float scanPos = fract(1.0 - T * p_scan * 0.45 + cell.x * 0.19 + cell.y * 0.31 + p_phase);
  float scanLine = (1.0 - smoothstep(0.0, 0.14, abs(gLocal.y - scanPos)));
  float scanTrail = (1.0 - smoothstep(0.0, 0.32, fract(gLocal.y - scanPos))) * 0.32;

  // Subtle per-panel live telemetry bar/wave tick on the grid.
  float waveY = 0.5 + 0.22 * sin(gLocal.x * 6.28318 + cell.x * 1.7 + cell.y * 2.3 + T * 2.5);
  float waveTrace = (1.0 - smoothstep(0.02, 0.09, abs(gLocal.y - waveY)));

  // Corner status LED pip on every bezel.
  float led = (1.0 - smoothstep(0.025, 0.07, length(cf - vec2(1.0 - bx * 0.55, bz * 0.55))));

  // ---- Colour composition (100% driven by c0 primary, c1 secondary, c2 accent).
  vec3 chassisCol = c1 * 0.36;
  vec3 bezelOff = mix(c1 * 0.65, c0 * 0.42, 0.3);
  vec3 bezelOn = mix(c0 * (0.88 + 0.22 * min(glowAmt, 1.35)), c2, wakeFlash * 0.65);
  vec3 bezelCol = mix(bezelOff, bezelOn, awake);
  bezelCol = mix(bezelCol, c2, led * (0.35 + 0.65 * awake));

  // Glass interior: standby slate (c1) -> static burst (c2/c0) -> calm subtle grid (c1 + soft c0 lines) + bright c2 scanline/trace.
  vec3 glassOff = c1 * 0.44;
  vec3 gridRgb = mix(c1 * 0.62, c0 * (0.78 + 0.18 * min(glowAmt, 1.3)), gridLines * 0.44);
  gridRgb = mix(gridRgb, c2, clamp(scanLine * 0.95 + scanTrail * 0.48 + waveTrace * 0.78, 0.0, 1.0));
  vec3 staticRgb = mix(c1 * 0.5, mix(c0, c2, 0.65), staticBurst);

  vec3 glassCol = mix(glassOff, staticRgb, awake);
  glassCol = mix(glassCol, gridRgb, settled);
  glassCol = mix(glassCol, clamp(c2 * 1.2 + c0 * 0.15, vec3(0.0), vec3(1.0)), wakeFlash * 0.55);

  vec3 panelRgb = mix(chassisCol, bezelCol, onBezel);
  panelRgb = mix(panelRgb, glassCol, inGlass);

  float inkScale = max(1.0, 0.08 / max(halfH, 1e-4));
  vec3 inkedRgb = inked(panelRgb, dOuter * inkScale);

  vec3 haloCol = mix(c0, c2, 0.48);
  vec3 finalRgb = mix(haloCol, inkedRgb, clamp(bodyCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
