import type { SceneState } from '../../runtime/state';
import type { AtlasCache } from './atlas-loader';
import type { AtlasDefinition } from '../../schema/atlas';

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  state: SceneState,
  fps: number,
  atlasCache: AtlasCache = new Map(),
  atlases: AtlasDefinition[] = []
): void {
  ctx.fillStyle = state.background;
  ctx.fillRect(0, 0, state.width, state.height);

  for (const entity of state.entities) {
    const { shape } = entity.def;

    if (shape.type === 'rect') {
      ctx.fillStyle = shape.color;
      ctx.fillRect(entity.x - shape.w / 2, entity.y - shape.h / 2, shape.w, shape.h);
    } else if (shape.type === 'circle') {
      ctx.fillStyle = shape.color;
      ctx.beginPath();
      ctx.arc(entity.x, entity.y, shape.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // shape.type === 'sprite'
      const img = atlasCache.get(shape.atlas);
      const atlasDef = atlases.find((a) => a.id === shape.atlas);
      if (img && atlasDef) {
        const cols = Math.max(1, Math.floor(img.naturalWidth / atlasDef.frameW));
        const rows = Math.max(1, Math.floor(img.naturalHeight / atlasDef.frameH));
        const totalFrames = cols * rows;
        // modulo keeps frameIdx in [0, totalFrames-1], so col and row are always in-bounds
        const frameIdx = shape.frame % totalFrames;
        const col = frameIdx % cols;
        const row = Math.floor(frameIdx / cols);
        const sx = col * atlasDef.frameW;
        const sy = row * atlasDef.frameH;
        const dw = shape.w ?? atlasDef.frameW;
        const dh = shape.h ?? atlasDef.frameH;
        ctx.save();
        ctx.translate(entity.x, entity.y);
        if (shape.flipX) ctx.scale(-1, 1);
        if (shape.flipY) ctx.scale(1, -1);
        ctx.drawImage(img, sx, sy, atlasDef.frameW, atlasDef.frameH, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      }
    }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '12px monospace';
  ctx.fillText(`tick: ${state.tick}  fps: ${Math.round(fps)}`, 8, 16);
}
