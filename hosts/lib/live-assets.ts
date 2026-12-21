import { FIELD_PATH_NAMES, loadFieldPaths, type FieldPath, type FieldPathName } from '../../core/field-paths.ts';
import type { Frame } from '../../core/frame.ts';
import { asSheet } from '../../core/sheet-uniforms.ts';
import type { Picture } from '../../core/types.ts';
import { companions, loadThemeSheets } from './theme-sheets.ts';
import type { Sequence } from '../../core/reach.ts';

// Requests and decoded CPU data are page-wide. GPU handles remain local to each renderer.
const paths = new Map<string, FieldPath | null>();
const panels = new Map<string, Picture | null>();
const bases = new Map<string, Picture | null>();
export function matterPicture(name: Sequence, directory = './vfx/sheets') {
  const key = directory + '/' + name;
  if (!bases.has(key)) {
    bases.set(key, null);
    void loadThemeSheets({ sheets: { [name]: name } }, directory).then(data => bases.set(key, data[name] ?? null));
  }
  return bases.get(key) ?? undefined;
}

export function livePath(name: FieldPathName, directory: boolean | string) {
  if (!directory) return;
  const root = typeof directory === 'string' ? directory : './vfx/paths';
  const key = root + '/' + name;
  if (!paths.has(key)) {
    paths.set(key, null);
    void loadFieldPaths([name], root).then(data => paths.set(key, data[name] ?? null)).catch(() => {});
  }
  return paths.get(key) ?? undefined;
}

async function panel(url: string, columns: number, rows: number) {
  const response = await fetch(url);
  if (!response.ok) return;
  const blob = await response.blob();
  let image: HTMLImageElement | ImageBitmap;
  if (typeof createImageBitmap === 'function') image = await createImageBitmap(blob, { premultiplyAlpha: 'premultiply' });
  else {
    image = new Image(); image.src = URL.createObjectURL(blob);
    try { await image.decode(); } finally { URL.revokeObjectURL(image.src); }
  }
  if (image.width === columns * 64 && image.height === rows * 128) panels.set(url, { image });
  else if ('close' in image) image.close();
}

export function liveAssets(warm?: () => Promise<import('../../core/glsl.ts').WarmReport>, pathFor = livePath) {
  let ready = !warm, warming = false;
  const resident = new WeakSet<object>();
  let spent = false;
  const admit = (data: object, upload: () => boolean) => {
    if (resident.has(data)) return true;
    if (spent || !upload()) return false;
    spent = true; resident.add(data); return true;
  };
  function prepare(frame: Frame, sixWay: boolean, directory: boolean | string, upload: () => boolean) {
    spent = false;
    if (frame.needsSpatial && warm && !warming && upload()) {
      warming = true;
      void warm().then(report => { ready = !report.failed.length && !report.lost; }).catch(() => {});
    }
    let lit = false;
    for (const item of frame.items) {
      if (item.kind === 'field' && directory && !item.path) {
        const name = FIELD_PATH_NAMES[item.data[90]! - 2];
        if (!name) continue;
        const path = pathFor(name, directory);
        if (path && admit(path, upload)) {
          item.path = path; item.data[63] = path.particles; item.data[67] = path.takes;
        }
      }
      const mark = item.kind === 'volume' ? item.sheet : item;
      if (mark?.kind !== 'marks' || !mark.tex) continue;
      const sheet = asSheet(mark.tex);
      if (!sheet?.matter) continue;
      lit = true;
      if (!sixWay || frame.sheetLightLimit === 0) continue;
      const url = companions.get(sheet.image as object);
      if (!url || sheet.sixWay) continue;
      if (!panels.has(url)) {
        panels.set(url, null);
        void panel(url, sheet.columns, sheet.rows).catch(() => {});
      }
      const loaded = panels.get(url);
      if (loaded && admit(loaded, upload)) sheet.sixWay = loaded;
    }
    if (!sixWay) frame.sheetLightLimit = 0;
    return lit ? Math.min(frame.sheetLightLimit ?? 4, frame.lights.length + (frame.sheetLights?.length ?? 0)) : 0;
  }
  return { prepare, get pending() { return !ready; } };
}
