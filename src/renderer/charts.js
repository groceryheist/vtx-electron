// Canvas helpers shared by the live chart, take views, reference graph, and
// language-metrics graph.

/** Size the canvas backing store to its CSS box and device pixel ratio. Returns [ctx, width, height] in CSS px. */
export function prepareCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.round(canvas.clientWidth || canvas.width));
  const height = Math.max(1, Math.round(canvas.clientHeight || canvas.height));
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return [ctx, width, height];
}

export function fillRect(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/**
 * Draw the female / overlap / male reference bands, 50 Hz grid lines, and axis labels.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ left:number, right:number, top:number, bottom:number }} plot plot rectangle in CSS px
 * @param {(hz:number)=>number} y pitch-to-y mapping
 * @param {{ labels?: boolean, bandLabels?: [string,string,string]|null, labelX?: number, gridColor?: string, font?: string }} options
 */
export function drawPitchBands(ctx, plot, y, options = {}) {
  const { left, right, top, bottom } = plot;
  const width = right - left;
  fillRect(ctx, 'rgba(255,77,101,0.125)', left, top, width, y(170) - top);
  fillRect(ctx, 'rgba(160,45,55,0.094)', left, y(170), width, y(130) - y(170));
  fillRect(ctx, 'rgba(90,90,96,0.086)', left, y(130), width, bottom - y(130));
  if (options.bandLabels) {
    ctx.font = `bold 10px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ee7e8f'; ctx.fillText(options.bandLabels[0], right - 6, top + 4);
    ctx.fillStyle = '#cc5762'; ctx.fillText(options.bandLabels[1], right - 6, y(170) + 4);
    ctx.fillStyle = '#979497'; ctx.fillText(options.bandLabels[2], right - 6, y(130) + 4);
    ctx.textAlign = 'left';
  }
  ctx.strokeStyle = options.gridColor ?? '#393546';
  ctx.lineWidth = 1;
  ctx.font = options.font ?? `10px ${FONT}`;
  ctx.fillStyle = '#aaa4b8';
  ctx.textBaseline = 'middle';
  for (let hz = 100; hz <= 300; hz += 50) {
    const yy = Math.round(y(hz)) + 0.5;
    ctx.beginPath(); ctx.moveTo(left, yy); ctx.lineTo(right, yy); ctx.stroke();
    if (options.labels !== false) ctx.fillText(String(hz), options.labelX ?? 8, yy);
  }
  ctx.textBaseline = 'alphabetic';
}

/**
 * Stroke a polyline broken into segments wherever a point is null.
 * @param {Array<{x:number,y:number}|null>} points
 */
export function drawContour(ctx, points, color, lineWidth) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  let count = 0;
  ctx.beginPath();
  for (const p of points) {
    if (p === null) { if (count > 1) ctx.stroke(); ctx.beginPath(); count = 0; continue; }
    if (count === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    count++;
  }
  if (count > 1) ctx.stroke();
}

export const FONT = '"Segoe UI", "Noto Sans", system-ui, sans-serif';
