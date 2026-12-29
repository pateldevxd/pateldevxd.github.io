// Illustration: 240 made-up pages. Each search rule that is switched on hides the pages that break it.
const demo = document.querySelector('.finder');
const rules = [...demo.querySelectorAll('button')];
const field = demo.querySelector('.pages');
const count = demo.querySelector('.count');

let seed = 11;
const chance = p => (seed = (seed * 16807) % 2147483647) / 2147483647 < p;
const pages = Array.from({ length: 240 }, () => {
  const el = field.appendChild(document.createElement('i'));
  return { el, passes: [chance(.4), chance(.35), chance(.45), chance(.7)] };
});

function draw() {
  const on = rules.map(r => r.getAttribute('aria-pressed') === 'true');
  let left = 0;
  for (const { el, passes } of pages) {
    const hit = passes.every((ok, i) => ok || !on[i]);
    el.classList.toggle('hit', hit);
    left += hit;
  }
  count.textContent = `${left} of ${pages.length} pages left`;
}
const set = (rule, on) => { rule.setAttribute('aria-pressed', on); draw(); };

let timers = [];
rules.forEach(rule => rule.addEventListener('click', () => {
  timers.forEach(clearTimeout);
  set(rule, rule.getAttribute('aria-pressed') !== 'true');
}));
demo.classList.add('ready');
draw();

// Add the rules one by one the first time the demo scrolls into view
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
  rules.forEach(rule => set(rule, false));
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    timers = rules.map((rule, i) => setTimeout(set, 900 * (i + 1), rule, true));
  }, { threshold: .4 });
  seen.observe(demo);
}
