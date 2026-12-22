// Frees the GPU memory of a whole branch of the scene (geometry, materials, their textures, shadow maps).
// Safe for things shared with other areas: three.js uploads a disposed texture or geometry again the next time it is drawn.
export function disposeTree(root) {
  root.traverse(o => {
    o.geometry?.dispose();
    o.skeleton?.dispose?.();
    o.shadow?.map?.dispose();
    if (o.isInstancedMesh) o.dispose();
    for (const m of [].concat(o.material || [])) {
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
      if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u?.value?.isTexture) u.value.dispose();
      m.dispose();
    }
  });
}
