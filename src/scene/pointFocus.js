import { Raycaster, Vector2 } from 'three';

// Reuse the original sight line so a nearby roof won't hide the selected point.
export function pickView(event, canvas, camera, root, distance) {
  const { left, top, width, height } = canvas.getBoundingClientRect();
  const x = (event.clientX - left) / width;
  const y = (event.clientY - top) / height;
  if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return;
  const ray = new Raycaster();
  ray.setFromCamera(new Vector2(2 * x - 1, 1 - 2 * y), camera);
  const meshes = [];
  root.traverseVisible(obj => {
    if (obj.isMesh && camera.layers.test(obj.layers)) meshes.push(obj);
  });
  const hit = ray.intersectObjects(meshes, false).find(({ object, face }) => {
    const m = Array.isArray(object.material) ? object.material[face.materialIndex] : object.material;
    return m?.visible && m.opacity > 0;
  });
  if (!hit) return;
  const offset = camera.position.clone().sub(hit.point);
  offset.y = Math.max(offset.y, offset.length() * 0.12);
  offset.setLength(Math.max(8, Math.min(85, distance * .68, hit.distance * .9)));
  return { position: hit.point.clone().add(offset).toArray(), target: hit.point.toArray() };
}

export function bindPointFocus(canvas, enabled, focus) {
  let start;
  const cancel = () => { start = null; };
  const moved = e => !start || e.pointerId !== start.pointerId ||
    Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 5;
  canvas.addEventListener('pointerdown', e => {
    start = enabled() && !start && e.isPrimary && e.button === 0 &&
      !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey ? e : null;
  });
  canvas.addEventListener('pointermove', e => { if (moved(e)) cancel(); });
  canvas.addEventListener('pointerup', e => {
    const tap = !moved(e) && enabled();
    cancel();
    if (tap) focus(e);
  });
  for (const type of ['pointercancel', 'lostpointercapture', 'wheel']) {
    canvas.addEventListener(type, cancel);
  }
  window.addEventListener('blur', cancel);
}
