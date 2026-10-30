// The game is laid out on a fixed 1280x720 stage that is scaled to fit the window.
export const STAGE_W = 1280, STAGE_H = 720;
let stageEl: HTMLElement | null = null;
export const setStage = (el: HTMLElement | null) => { stageEl = el; };

// Pointer position in stage pixels.
export function stagePoint(e: { clientX: number; clientY: number }): [number, number] {
  const r = stageEl!.getBoundingClientRect();
  const k = r.width / STAGE_W;
  return [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
}
