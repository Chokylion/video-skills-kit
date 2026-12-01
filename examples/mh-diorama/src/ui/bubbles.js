import * as THREE from 'three';
import { HEAD } from '../scene/cast.js';

/**
 * Activity bubbles: one HTML pill per actor, projected from a point above
 * the head every frame. Text only changes when the activity does.
 */
const v = new THREE.Vector3();
const BUBBLE_H = 34;

export function createBubbles(layer, actors) {
  const items = actors.map((a) => {
    const el = document.createElement('div');
    el.className = 'bubble';
    el.style.setProperty('--who', a.color);
    el.innerHTML = '<i></i><span></span>';
    layer.appendChild(el);
    return { a, el, text: el.querySelector('span'), last: '' };
  });

  function update(camera, canvas) {
    const rect = canvas.getBoundingClientRect();
    const host = layer.getBoundingClientRect();
    for (const it of items) {
      const g = it.a.p.group;
      g.updateMatrixWorld();
      v.copy(HEAD).applyMatrix4(g.matrixWorld).project(camera);
      it.x = rect.left - host.left + (v.x * 0.5 + 0.5) * rect.width;
      it.y = rect.top - host.top + (-v.y * 0.5 + 0.5) * rect.height;
      it.depth = v.z;
      const label = it.a.label;
      if (label !== it.last) {
        it.last = label;
        it.text.textContent = label;
        it.el.classList.toggle('idle', label.startsWith('ว่าง'));
        it.el.classList.remove('pop');
        void it.el.offsetWidth;
        it.el.classList.add('pop');
        it.w = it.el.offsetWidth;
      }
      it.w = it.w || it.el.offsetWidth;
    }
    // Stack bubbles that would overlap: nearer people keep their spot, the
    // farther one lifts above it (like name tags in a crowd).
    const order = [...items].sort((p, q) => p.depth - q.depth);
    const placed = [];
    for (const it of order) {
      let y = it.y;
      for (let pass = 0; pass < 4; pass++) {
        let moved = false;
        for (const o of placed) {
          if (Math.abs(o.x - it.x) < (o.w + it.w) / 2 + 4 && Math.abs(o.yy - y) < BUBBLE_H) {
            y = o.yy - BUBBLE_H;
            moved = true;
          }
        }
        if (!moved) break;
      }
      it.yy = y;
      placed.push(it);
      it.el.style.transform = `translate(${it.x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      const lift = Math.max(0, it.y - y);
      it.el.style.setProperty('--lift', `${lift.toFixed(0)}px`);
      it.el.classList.toggle('lifted', lift > 1);
    }
  }
  return { update };
}
