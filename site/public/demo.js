// The page's demo: the extension's own preview row, sized by X's rule (carousel.js), holding one sunset cut into
// seven photos and dealt out of order. Drag them (or Shift and the arrow keys) until the picture comes together.
(() => {
  const demo = document.getElementById('demo');
  const row = demo.querySelector('.row');
  const status = demo.querySelector('.status');
  const hint = demo.querySelector('.hint');
  const shuffle = demo.querySelector('.shuffle');
  const sr = demo.querySelector('.sr');
  const N = 7;
  const START = [4, 1, 6, 3, 7, 2, 5]; // the order the demo kit's files attach in
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // X's row: 124.446% of the width for seven 214x2046 photos, each its own shape
  const L = window.X_CAROUSEL.layout(Array(N).fill(214 / 2046));
  demo.querySelector('.sizer').style.paddingBottom = L.paddingBottom;

  function deal(order) {
    row.replaceChildren(
      ...order.map((n) => {
        const li = document.createElement('li');
        li.className = 'card';
        li.dataset.n = String(n);
        li.tabIndex = 0;
        li.style.aspectRatio = String(L.items[0]);
        const img = document.createElement('img');
        img.src = `img/s${n}.webp`;
        img.alt = '';
        img.draggable = false;
        li.append(img);
        return li;
      })
    );
    label();
  }

  const order = () => [...row.children].map((c) => Number(c.dataset.n));
  const solved = () => order().every((n, k) => n === k + 1);

  function label() {
    [...row.children].forEach((c, k) => c.setAttribute('aria-label', `Piece ${c.dataset.n}, in place ${k + 1} of ${N}`));
  }

  // FLIP: cards that change place slide there instead of jumping
  function moveWith(fn, except, animate = true) {
    const before = new Map([...row.children].map((c) => [c, c.getBoundingClientRect().left]));
    fn();
    if (calm.matches || !animate) return; // keyboard moves land at once
    for (const c of row.children) {
      if (c === except) continue;
      const dx = before.get(c) - c.getBoundingClientRect().left;
      if (!dx) continue;
      c.style.transition = 'none';
      c.style.transform = `translateX(${dx}px)`;
      requestAnimationFrame(() => {
        c.style.transition = 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)';
        c.style.transform = '';
      });
    }
  }

  let done = false;
  function check(byKeys = false) {
    label();
    const now = solved();
    if (now === done) return;
    done = now;
    status.textContent = now ? "That's the post" : 'How it shows on x.com';
    hint.hidden = now;
    shuffle.hidden = !now;
    sr.textContent = now ? 'All seven in order. The sunset is whole.' : '';
    demo.classList.toggle('is-solved', now);
    if (now && !calm.matches && !byKeys) {
      // the one beat: a wave across the finished picture
      [...row.children].forEach((c, k) => {
        c.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)' }, { transform: 'translateY(0)' }], {
          duration: 340,
          delay: k * 45,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        });
      });
    }
  }

  // drag: the card follows the pointer, the others make room; vertical swipes still scroll the page
  row.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.card');
    if (!card || e.button !== 0) return;
    const x0 = e.clientX;
    const grab = x0 - card.getBoundingClientRect().left;
    let dragging = false;
    const follow = (x) => {
      card.style.transform = 'none';
      const slot = card.getBoundingClientRect().left;
      card.style.transform = `translateX(${x - grab - slot}px)`;
    };
    const onMove = (ev) => {
      if (!dragging && Math.abs(ev.clientX - x0) < 5) return;
      if (!dragging) {
        dragging = true;
        card.classList.add('is-dragging');
        card.style.transition = 'none';
        try {
          card.setPointerCapture(e.pointerId);
        } catch {
          /* the pointer already went */
        }
      }
      ev.preventDefault();
      const others = [...row.children].filter((c) => c !== card);
      const after = others.find((c) => {
        const r = c.getBoundingClientRect();
        return ev.clientX < r.left + r.width / 2;
      });
      if ((after && card.nextElementSibling !== after) || (!after && row.lastElementChild !== card)) {
        moveWith(() => (after ? row.insertBefore(card, after) : row.append(card)), card);
      }
      follow(ev.clientX);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (!dragging) return;
      card.classList.remove('is-dragging');
      card.style.transition = calm.matches ? 'none' : 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)';
      card.style.transform = '';
      check();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });

  // keyboard: arrows move between photos, Shift and the arrows move the photo
  row.addEventListener('keydown', (e) => {
    const card = e.target.closest('.card');
    if (!card || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    const sib = e.key === 'ArrowLeft' ? card.previousElementSibling : card.nextElementSibling;
    if (!sib) return;
    if (!e.shiftKey) return sib.focus();
    moveWith(() => (e.key === 'ArrowLeft' ? row.insertBefore(card, sib) : row.insertBefore(sib, card)), null, false);
    card.focus();
    sr.textContent = `Piece ${card.dataset.n} moved to place ${[...row.children].indexOf(card) + 1}`;
    check(true);
  });

  shuffle.addEventListener('click', () => {
    let next;
    do next = [...Array(N).keys()].map((k) => k + 1).sort(() => Math.random() - 0.5);
    while (next.every((n, k) => n === k + 1));
    moveWith(() => {
      const cards = new Map([...row.children].map((c) => [Number(c.dataset.n), c]));
      row.replaceChildren(...next.map((n) => cards.get(n)));
    });
    check();
    row.firstElementChild.focus({ preventScroll: true });
  });

  deal(START);

  // the first time the demo is in view, one strip nudges sideways once, so it reads as something to drag
  let touched = false;
  row.addEventListener('pointerdown', () => (touched = true), { once: true });
  row.addEventListener('keydown', () => (touched = true), { once: true });
  if (!calm.matches && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      setTimeout(() => {
        if (touched) return;
        row.children[2]?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-14px)' }, { transform: 'translateX(0)' }], {
          duration: 340,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        });
      }, 600);
    }, { threshold: 0.6 });
    io.observe(row);
  }
})();
