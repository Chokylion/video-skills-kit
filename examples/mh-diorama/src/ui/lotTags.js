import * as THREE from 'three';

/**
 * Small numbered chips over each physical lot, in the lot's colour, so a
 * card in the panel can be found on the floor at a glance.
 */
const v = new THREE.Vector3();

export function createLotTags(layer, sim) {
  const tags = new Map();
  function update(camera, canvas) {
    const rect = canvas.getBoundingClientRect();
    const host = layer.getBoundingClientRect();
    for (const lot of sim.lots) {
      let el = tags.get(lot);
      const g = lot.mesh.group;
      if (!el) {
        el = document.createElement('div');
        el.className = 'lot-tag';
        el.style.setProperty('--lot', lot.color);
        el.textContent = String(lot.n);
        layer.appendChild(el);
        tags.set(lot, el);
      }
      if (!g.visible || !g.parent) {
        el.remove();
        continue;
      }
      if (!el.isConnected) layer.appendChild(el);
      v.set(0, 0.42, 0).add(g.position).project(camera);
      const x = rect.left - host.left + (v.x * 0.5 + 0.5) * rect.width;
      const y = rect.top - host.top + (-v.y * 0.5 + 0.5) * rect.height;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
    for (const [lot, el] of tags) if (!sim.lots.includes(lot)) (el.remove(), tags.delete(lot));
  }
  function highlight(lot, on) {
    tags.get(lot)?.classList.toggle('hl', on);
  }
  return { update, highlight };
}
