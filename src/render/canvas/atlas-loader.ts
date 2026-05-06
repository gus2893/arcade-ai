import type { AtlasDefinition } from '../../schema/atlas';

export type AtlasCache = Map<string, HTMLImageElement>;

export async function loadAtlases(atlases: AtlasDefinition[]): Promise<AtlasCache> {
  const seen = new Set<string>();
  for (const atlas of atlases) {
    if (seen.has(atlas.id)) throw new Error(`Duplicate atlas id: "${atlas.id}"`);
    seen.add(atlas.id);
  }
  const cache: AtlasCache = new Map();
  await Promise.all(
    atlases.map(
      (atlas) =>
        new Promise<void>((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            cache.set(atlas.id, img);
            resolve();
          };
          img.onerror = () =>
            reject(new Error(`Failed to load atlas "${atlas.id}": ${atlas.url}`));
          img.src = atlas.url;
        })
    )
  );
  return cache;
}
