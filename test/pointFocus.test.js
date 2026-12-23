import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Mesh, PerspectiveCamera, PlaneGeometry } from 'three';
import { bindPointFocus, pickView } from '../src/scene/pointFocus.js';

test('point focus uses canvas coordinates and nearest visible surface', () => {
  const canvas = { getBoundingClientRect: () => ({ left: 60, top: 20, width: 200, height: 200 }) };
  const camera = new PerspectiveCamera(60, 1, .1, 200);
  camera.position.z = 50;
  camera.updateMatrixWorld();
  const root = new Group();
  const hidden = new Group();
  hidden.visible = false;
  const surface = new Mesh(new PlaneGeometry(12, 12));
  const nearer = surface.clone();
  nearer.position.z = 20;
  hidden.add(nearer);
  root.add(surface, hidden);
  root.updateMatrixWorld();
  const pick = (x = 160) => pickView({ clientX: x, clientY: 120 }, canvas, camera, root, 50);
  assert.deepEqual(pick().target, [0, 0, 0]);
  assert.ok(pick().position[2] < 50);
  hidden.visible = true;
  assert.equal(pick().target[2], 20);
  assert.equal(pick(62), undefined);
  assert.equal(pick(270), undefined);
});

test('drag, secondary button, pinch, cancellation and non-orbit mode do not trigger flights', () => {
  const canvas = new EventTarget();
  globalThis.window = new EventTarget();
  let count = 0, orbit = true;
  bindPointFocus(canvas, () => orbit, () => count++);
  const send = (type, fields) => canvas.dispatchEvent(Object.assign(new Event(type),
    { pointerId: 1, isPrimary: true, button: 0, clientX: 20, clientY: 10 }, fields));
  for (const cancel of [
    () => send('pointermove', { clientX: 32 }), () => send('pointercancel'),
    () => send('pointerdown', { pointerId: 2, isPrimary: false }), () => send('wheel'),
    () => window.dispatchEvent(new Event('blur')),
  ]) {
    send('pointerdown');
    cancel();
    send('pointerup');
  }
  send('pointerdown', { button: 2 });
  send('pointerup');
  orbit = false;
  send('pointerdown');
  send('pointerup');
  assert.equal(count, 0);
  orbit = true;
  send('pointerdown');
  send('pointerup', { clientX: 23 });
  assert.equal(count, 1);
  delete globalThis.window;
});
