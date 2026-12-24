(() => {
  'use strict';
  const key = 'thirteen-classics-reading-view';
  let view = {punct: true, pages: true};
  function read() {
    try { const saved = JSON.parse(localStorage.getItem(key) || '{}');
      for (const name of ['punct', 'pages']) if (typeof saved[name] === 'boolean') view[name] = saved[name];
    } catch (_) {}
  }
  function apply() {
    document.documentElement.classList.toggle('hide-punct', !view.punct);
    document.documentElement.classList.toggle('hide-pages', !view.pages);
    for (const name of ['punct', 'pages']) {
      const input = document.getElementById('show-' + name);
      if (input) input.checked = view[name];
    }
  }
  read(); apply();
  function ready() {
    for (const name of ['punct', 'pages']) {
      const input = document.getElementById('show-' + name);
      if (!input) continue;
      input.addEventListener('change', () => {
        view[name] = input.checked; apply();
        try { localStorage.setItem(key, JSON.stringify(view)); } catch (_) {}
      });
    }
    apply();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();
  window.addEventListener('storage', event => { if (event.key === key) { read(); apply(); } });
})();

(() => {
  'use strict';
  const selector = '#text :is(.correction, .sus)[data-tooltip]';
  const gap = 12;
  const inset = 5;
  let tooltip;
  let active;

  function hide() {
    if (tooltip) tooltip.hidden = true;
    active = null;
  }

  function point(event) {
    if (event.pointerType === 'touch' || !(event.target instanceof Element)) return;
    const mark = event.target.closest(selector);
    if (!mark) {
      hide();
      return;
    }
    if (!tooltip) {
      tooltip = document.createElement('div');
      tooltip.id = 'experimental-reading-tooltip';
      tooltip.setAttribute('role', 'tooltip');
      document.body.append(tooltip);
    }
    if (mark !== active) {
      active = mark;
      tooltip.textContent = mark.dataset.tooltip;
      tooltip.hidden = false;
    }
    const { width, height } = tooltip.getBoundingClientRect();
    const maxLeft = document.documentElement.clientWidth - width - inset;
    tooltip.style.left = Math.max(inset, Math.min(event.clientX + gap, maxLeft)) + 'px';
    tooltip.style.top = Math.max(inset, event.clientY - height - gap) + 'px';
  }

  document.addEventListener('pointerover', point);
  document.addEventListener('pointermove', point);
  document.addEventListener('pointerout', event => {
    if (active?.contains(event.target) && !active.contains(event.relatedTarget)) hide();
  });
  document.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
})();
