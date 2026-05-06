import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadAtlases } from './atlas-loader';
import type { AtlasDefinition } from '../../schema/atlas';

type FakeImg = {
  src: string;
  onload: (() => void) | null;
  onerror: (() => void) | null;
};

describe('loadAtlases', () => {
  let created: FakeImg[];

  beforeEach(() => {
    created = [];
    vi.stubGlobal(
      'Image',
      class {
        src = '';
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor() {
          created.push(this as unknown as FakeImg);
        }
      }
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns empty cache for empty atlases array', async () => {
    const cache = await loadAtlases([]);
    expect(cache.size).toBe(0);
  });

  it('sets img.src to atlas url and caches by atlas id on load', async () => {
    const atlas: AtlasDefinition = {
      id: 'player',
      url: '/sprites/player.png',
      frameW: 32,
      frameH: 32,
    };
    const promise = loadAtlases([atlas]);
    created[0]!.onload!();
    const cache = await promise;
    expect(created[0]!.src).toBe('/sprites/player.png');
    expect(cache.has('player')).toBe(true);
  });

  it('rejects with descriptive error when image fails to load', async () => {
    const atlas: AtlasDefinition = {
      id: 'missing',
      url: '/sprites/missing.png',
      frameW: 32,
      frameH: 32,
    };
    const promise = loadAtlases([atlas]);
    created[0]!.onerror!();
    await expect(promise).rejects.toThrow('Failed to load atlas "missing"');
  });

  it('loads multiple atlases concurrently and caches all by id', async () => {
    const atlases: AtlasDefinition[] = [
      { id: 'a', url: '/a.png', frameW: 16, frameH: 16 },
      { id: 'b', url: '/b.png', frameW: 32, frameH: 32 },
    ];
    const promise = loadAtlases(atlases);
    // Resolve out-of-order to verify concurrent loading
    created[1]!.onload!();
    created[0]!.onload!();
    const cache = await promise;
    expect(cache.has('a')).toBe(true);
    expect(cache.has('b')).toBe(true);
  });

  it('throws on duplicate atlas ids', async () => {
    const atlases: AtlasDefinition[] = [
      { id: 'player', url: '/a.png', frameW: 32, frameH: 32 },
      { id: 'player', url: '/b.png', frameW: 32, frameH: 32 },
    ];
    await expect(loadAtlases(atlases)).rejects.toThrow('Duplicate atlas id: "player"');
  });
});
