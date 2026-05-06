import { describe, it, expect, vi } from 'vitest';
import { drawFrame } from './renderer';
import type { SceneState, EntityState } from '../../runtime/state';
import type { AtlasCache } from './atlas-loader';
import type { AtlasDefinition } from '../../schema/atlas';
import type { EntityDefinition } from '../../schema/entity';

function makeCtx() {
  return {
    fillStyle: '' as string,
    font: '',
    fillRect: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
}

function makeScene(entities: EntityState[]): SceneState {
  return {
    id: 'main',
    background: '#000',
    width: 800,
    height: 600,
    entities,
    tick: 0,
    elapsed: 0,
  };
}

function spriteEntity(
  overrides: Partial<{ frame: number; w: number; h: number; flipX: boolean; flipY: boolean }>
): EntityState {
  const shape = {
    type: 'sprite' as const,
    atlas: 'player',
    frame: overrides.frame ?? 0,
    ...(overrides.w !== undefined && { w: overrides.w }),
    ...(overrides.h !== undefined && { h: overrides.h }),
    ...(overrides.flipX !== undefined && { flipX: overrides.flipX }),
    ...(overrides.flipY !== undefined && { flipY: overrides.flipY }),
  };
  return {
    id: 'e',
    x: 100,
    y: 200,
    vx: 0,
    vy: 0,
    def: { id: 'e', x: 100, y: 200, shape } as EntityDefinition,
  };
}

const playerAtlas: AtlasDefinition = {
  id: 'player',
  url: '/sprites/player.png',
  frameW: 32,
  frameH: 32,
};

// 64x32 image = 2 columns, 1 row
const fakeImg = { naturalWidth: 64, naturalHeight: 32 } as HTMLImageElement;

describe('drawFrame — sprite shape', () => {
  it('calls drawImage with correct source rect for frame 0', () => {
    const ctx = makeCtx();
    const cache: AtlasCache = new Map([['player', fakeImg]]);
    const state = makeScene([spriteEntity({ frame: 0 })]);

    drawFrame(ctx, state, 60, cache, [playerAtlas]);

    // frame 0: col=0, row=0, sx=0, sy=0; dest centered at (100, 200): -16, -16, 32, 32
    expect(ctx.translate).toHaveBeenCalledWith(100, 200);
    expect(ctx.drawImage).toHaveBeenCalledWith(fakeImg, 0, 0, 32, 32, -16, -16, 32, 32);
  });

  it('selects correct column and row for frame 3 in 2-column atlas (64x64 image)', () => {
    const ctx = makeCtx();
    const img = { naturalWidth: 64, naturalHeight: 64 } as HTMLImageElement;
    const cache: AtlasCache = new Map([['player', img]]);
    const state = makeScene([spriteEntity({ frame: 3 })]);

    drawFrame(ctx, state, 60, cache, [playerAtlas]);

    // 2 cols; frame 3: col = 3%2 = 1, row = floor(3/2) = 1; sx=32, sy=32
    expect(ctx.drawImage).toHaveBeenCalledWith(img, 32, 32, 32, 32, -16, -16, 32, 32);
  });

  it('uses shape.w and shape.h as render dimensions when provided', () => {
    const ctx = makeCtx();
    const cache: AtlasCache = new Map([['player', fakeImg]]);
    const state = makeScene([spriteEntity({ frame: 0, w: 64, h: 64 })]);

    drawFrame(ctx, state, 60, cache, [playerAtlas]);

    // dest size is 64x64, offset -32, -32
    expect(ctx.drawImage).toHaveBeenCalledWith(fakeImg, 0, 0, 32, 32, -32, -32, 64, 64);
  });

  it('calls ctx.scale(-1, 1) when flipX is true', () => {
    const ctx = makeCtx();
    const cache: AtlasCache = new Map([['player', fakeImg]]);
    const state = makeScene([spriteEntity({ flipX: true })]);

    drawFrame(ctx, state, 60, cache, [playerAtlas]);

    expect(ctx.scale).toHaveBeenCalledWith(-1, 1);
  });

  it('calls ctx.scale(1, -1) when flipY is true', () => {
    const ctx = makeCtx();
    const cache: AtlasCache = new Map([['player', fakeImg]]);
    const state = makeScene([spriteEntity({ flipY: true })]);

    drawFrame(ctx, state, 60, cache, [playerAtlas]);

    expect(ctx.scale).toHaveBeenCalledWith(1, -1);
  });

  it('wraps sprite draw in save/restore', () => {
    const ctx = makeCtx();
    const cache: AtlasCache = new Map([['player', fakeImg]]);
    const state = makeScene([spriteEntity({})]);

    drawFrame(ctx, state, 60, cache, [playerAtlas]);

    expect(ctx.save).toHaveBeenCalled();
    expect(ctx.restore).toHaveBeenCalled();
  });

  it('skips drawImage when atlas id is not in cache', () => {
    const ctx = makeCtx();
    const cache: AtlasCache = new Map(); // empty — atlas not loaded
    const state = makeScene([spriteEntity({})]);

    drawFrame(ctx, state, 60, cache, [playerAtlas]);

    expect(ctx.drawImage).not.toHaveBeenCalled();
  });

  it('skips drawImage when atlas definition is not in atlases array', () => {
    const ctx = makeCtx();
    const cache: AtlasCache = new Map([['player', fakeImg]]);
    const state = makeScene([spriteEntity({})]);

    // Pass empty atlases array — definition missing
    drawFrame(ctx, state, 60, cache, []);

    expect(ctx.drawImage).not.toHaveBeenCalled();
  });

  it('wraps out-of-bounds frame index via modulo', () => {
    const ctx = makeCtx();
    // 64x32 image = 2 cols, 1 row = 2 total frames
    // frame:99 → 99 % 2 = 1 → col=1, row=0 → sx=32, sy=0
    const cache: AtlasCache = new Map([['player', fakeImg]]);
    const state = makeScene([spriteEntity({ frame: 99 })]);
    drawFrame(ctx, state, 60, cache, [playerAtlas]);
    expect(ctx.drawImage).toHaveBeenCalledWith(fakeImg, 32, 0, 32, 32, -16, -16, 32, 32);
  });

  it('applies both scale calls when flipX and flipY are both true', () => {
    const ctx = makeCtx();
    const cache: AtlasCache = new Map([['player', fakeImg]]);
    const state = makeScene([spriteEntity({ flipX: true, flipY: true })]);
    drawFrame(ctx, state, 60, cache, [playerAtlas]);
    expect(ctx.scale).toHaveBeenNthCalledWith(1, -1, 1);
    expect(ctx.scale).toHaveBeenNthCalledWith(2, 1, -1);
  });
});

describe('drawFrame — rect and circle shapes still work', () => {
  it('renders a rect entity with fillRect', () => {
    const ctx = makeCtx();
    const entity: EntityState = {
      id: 'r',
      x: 50,
      y: 50,
      vx: 0,
      vy: 0,
      def: {
        id: 'r',
        x: 50,
        y: 50,
        shape: { type: 'rect', w: 20, h: 10, color: '#ff0000' },
      } as EntityDefinition,
    };
    drawFrame(ctx, makeScene([entity]), 60);
    expect(ctx.fillRect).toHaveBeenCalledWith(40, 45, 20, 10);
  });

  it('renders a circle entity with arc', () => {
    const ctx = makeCtx();
    const entity: EntityState = {
      id: 'c',
      x: 100,
      y: 100,
      vx: 0,
      vy: 0,
      def: {
        id: 'c',
        x: 100,
        y: 100,
        shape: { type: 'circle', r: 15, color: '#00ff00' },
      } as EntityDefinition,
    };
    drawFrame(ctx, makeScene([entity]), 60);
    expect(ctx.arc).toHaveBeenCalledWith(100, 100, 15, 0, Math.PI * 2);
  });
});
