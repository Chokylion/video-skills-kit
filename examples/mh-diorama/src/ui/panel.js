import { STEPS } from '../config.js';

/**
 * Right panel: a summary row, the three MH (+ operator) with what they're
 * doing, and one card per lot with % progress, current step and a step trail.
 * Cards are created once and patched in place; nothing re-renders wholesale.
 */
export function createPanel(root, sim, onHover = () => {}) {
  const sumWip = root.querySelector('#sum-wip');
  const sumDone = root.querySelector('#sum-done');
  const sumBank = root.querySelector('#sum-bank');
  const crew = root.querySelector('#crew');
  const list = root.querySelector('#lots');
  const empty = root.querySelector('#empty');

  const crewRows = sim.actors.map((a) => {
    const row = document.createElement('div');
    row.className = 'crew-row';
    row.innerHTML = `<b style="--who:${a.color}">${a.name}</b><span class="act"></span><span class="lot"></span>`;
    crew.appendChild(row);
    return { a, act: row.querySelector('.act'), lot: row.querySelector('.lot'), row };
  });

  const cards = new Map();
  function cardFor(lot) {
    let c = cards.get(lot);
    if (c) return c;
    const el = document.createElement('article');
    el.className = 'lot-card';
    el.style.setProperty('--lot', lot.color);
    el.innerHTML = `
      <header><i class="chip"></i><b>${lot.name}</b><em class="type ${lot.type}">${lot.type === 'STD' ? 'Standard' : 'CSP'}</em><span class="pct">0%</span></header>
      <div class="bar"><div class="fill"></div></div>
      <div class="meta"><span class="step"></span><span class="who"></span></div>
      <ol class="trail">${STEPS.map((s) => `<li title="${s.th} · ${s.en}"></li>`).join('')}</ol>`;
    list.insertBefore(el, list.querySelector('.lot-card.done'));
    el.addEventListener('mouseenter', () => onHover(lot, true));
    el.addEventListener('mouseleave', () => onHover(lot, false));
    c = { el, pct: el.querySelector('.pct'), fill: el.querySelector('.fill'), step: el.querySelector('.step'), who: el.querySelector('.who'), dots: [...el.querySelectorAll('.trail li')], last: '' };
    cards.set(lot, c);
    return c;
  }

  function update() {
    const lots = sim.lots;
    let wip = 0;
    let done = 0;
    let bank = 0;
    for (const lot of lots) {
      if (lot.state === 'done') done++;
      else if (lot.state === 'bank') bank++;
      else wip++;
      const c = cardFor(lot);
      const p = sim.progress(lot);
      const pct = Math.floor(p * 100);
      const s = lot.state === 'done' ? null : STEPS[Math.min(lot.step, STEPS.length - 1)];
      const stepText = lot.state === 'done' ? 'เสร็จ · คืน Die Bank แล้ว' : lot.step === 9 ? (lot.type === 'STD' ? 'Visual Inspection' : 'QA') : `${s.th} · ${s.en}`;
      const key = `${pct}|${stepText}|${lot.who}`;
      if (key === c.last) continue;
      c.last = key;
      c.pct.textContent = lot.state === 'done' ? '✓ 100%' : `${pct}%`;
      c.fill.style.width = `${(p * 100).toFixed(1)}%`;
      c.step.textContent = stepText;
      c.who.textContent = lot.state === 'bank' ? 'รอ MH เบิก' : lot.who ?? '';
      c.dots.forEach((d, i) => {
        d.className = lot.state === 'done' || i < lot.step ? 'on' : i === lot.step ? 'now' : '';
      });
      c.el.classList.toggle('done', lot.state === 'done');
      if (lot.state === 'done' && !c.moved) {
        c.moved = true;
        list.appendChild(c.el);
      }
    }
    for (const [lot, c] of cards) if (!lots.includes(lot)) (c.el.remove(), cards.delete(lot));
    sumWip.textContent = String(wip);
    sumDone.textContent = String(done);
    sumBank.textContent = String(bank);
    empty.hidden = lots.length > 0;
    for (const r of crewRows) {
      if (r.act.textContent !== r.a.label) r.act.textContent = r.a.label;
      const lt = r.a.task ? r.a.task.name : '—';
      if (r.lot.textContent !== lt) r.lot.textContent = lt;
      r.row.classList.toggle('idle', !r.a.task);
    }
  }
  return { update };
}
