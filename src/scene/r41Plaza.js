// The export retains complete material batches, including shared fixtures outside the square.
export function installPlaza(root, patch) {
  const swaps = new Map();
  patch.traverse(node => {
    if (!node.isMesh) return;
    const name = node.name.replace(/^R41_/, '');
    const target = root.getObjectByName(name);
    if (!target?.isMesh || !node.geometry.getAttribute('position') || swaps.has(name)) {
      throw new Error('Plaza batch mismatch ' + name);
    }
    swaps.set(name, [target, node.geometry]);
  });
  if (swaps.size !== 21) throw new Error('Incomplete plaza model');
  for (const [name, [target, geometry]] of swaps) {
    target.geometry = geometry;
    // These three old nodes had separate vertical offsets baked into their transforms.
    if (name.startsWith('V8_WP_')) target.position.y = 0;
  }
}
