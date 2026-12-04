/**
 * Source rect (in image pixels) with aspect `outAspect` (w / h) whose height is `heightShare` of the
 * image height, centered on `focusX` with `focusY` at 60% of the rect height. The rect is clamped
 * inside the image, so the focus point stays inside it.
 */
export function focusCropRect(
  imgW: number,
  imgH: number,
  focusX: number,
  focusY: number,
  outAspect: number,
  heightShare: number,
): { x: number; y: number; w: number; h: number } {
  let h = imgH * heightShare;
  let w = h * outAspect;
  if (w > imgW) {
    w = imgW;
    h = w / outAspect;
  }
  if (h > imgH) {
    h = imgH;
    w = h * outAspect;
  }
  const x = Math.min(Math.max(focusX - w / 2, 0), imgW - w);
  const y = Math.min(Math.max(focusY - h * 0.6, 0), imgH - h);
  return { x, y, w, h };
}
