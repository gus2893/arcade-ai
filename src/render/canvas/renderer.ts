import type { SceneState } from '../../runtime/state';

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  state: SceneState,
  fps: number
): void {
  ctx.fillStyle = state.background;
  ctx.fillRect(0, 0, state.width, state.height);

  for (const entity of state.entities) {
    const { shape } = entity.def;
    if (shape.type !== 'sprite') ctx.fillStyle = shape.color;

    if (shape.type === 'rect') {
      ctx.fillRect(
        entity.x - shape.w / 2,
        entity.y - shape.h / 2,
        shape.w,
        shape.h
      );
    } else if (shape.type === 'circle') {
      ctx.beginPath();
      ctx.arc(entity.x, entity.y, shape.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // sprite rendering handled in Task 4 renderer rewrite
    }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '12px monospace';
  ctx.fillText(`tick: ${state.tick}  fps: ${Math.round(fps)}`, 8, 16);
}
