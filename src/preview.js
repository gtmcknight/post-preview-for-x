// Photo Preview for X. X's post box crops every attached photo to the same tile. This puts the post's real
// look in their place: the row of 2 to 20 photos as x.com will show it, at the same width, each photo its own
// shape, sized by X's own rule (carousel.js). Each photo keeps X's Edit and remove (they press X's own), and
// photos can be dragged into a new order, which X's post box can't do.
//
// It runs in the page so it can read X's list of attachments (React props: their order, ids and handlers).
// Without them it falls back to the page: X's tiles in reading order and their own buttons.
(() => {
  if (window.__xPhotoPreview) return;
  window.__xPhotoPreview = true;
  const C = window.X_CAROUSEL;

  // The 1px edge X draws round each photo in a post (light mode's is darker than its dividers).
  const THEMES = {
    light: { sub: '#536471', edge: '#CFD9DE' },
    dim: { sub: '#8B98A5', edge: '#38444D' },
    dark: { sub: '#71767B', edge: '#2F3336' },
  };
  let themeKey = null;
  let themeAt = 0;
  function applyTheme() {
    if (themeKey && Date.now() - themeAt < 2000) return;
    themeAt = Date.now();
    const rgb = (getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [255, 255, 255]).map(Number);
    const name = rgb[0] > 200 ? 'light' : rgb[0] + rgb[1] + rgb[2] === 0 ? 'dark' : 'dim';
    if (name === themeKey) return;
    themeKey = name;
    let style = document.getElementById('xpp-vars');
    if (!style) {
      style = document.createElement('style');
      style.id = 'xpp-vars';
      (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = `:root{--xpp-sub:${THEMES[name].sub};--xpp-edge:${THEMES[name].edge};}`;
  }

  // ---------- reading X's post box ----------
  // The block that holds a post box's toolbar; attachments inside a posted tweet never count.
  function composerOf(att) {
    if (att.closest('article')) return null;
    let el = att.parentElement;
    for (let i = 0; el && i < 30; i++, el = el.parentElement) {
      if (el.querySelector('[data-testid="toolBar"]')) return el.querySelector('[data-testid^="tweetTextarea_"]') ? el : null;
    }
    return null;
  }

  function propsUp(el, test, depth = 40) {
    const key = Object.keys(el).find((k) => k.startsWith('__reactFiber'));
    let f = key ? el[key] : null;
    for (let i = 0; f && i < depth; i++, f = f.return) {
      const p = f.memoizedProps;
      if (p && typeof p === 'object' && test(p)) return p;
    }
    return null;
  }

  // X's tiles: one per attachment, each a role=group with Edit (last of the buttons before remove) and remove (last).
  const tilesIn = (att) => [...att.querySelectorAll('[role="group"]')].filter((g) => g.querySelector('img, video'));
  function buttonsOf(tile) {
    const all = [...tile.querySelectorAll('button')];
    const remove = all[all.length - 1] || null;
    const box = remove && remove.previousElementSibling;
    const inBox = box ? [...box.querySelectorAll('button')] : [];
    return { remove, edit: inBox[inBox.length - 1] || null };
  }

  // The attachments in the order X will post them. Stills only: null while any is a video or GIF, or still loading.
  function readAttachments(att) {
    const tiles = tilesIn(att);
    if (!tiles.length) return null;
    const list = propsUp(tiles[0], (p) => Array.isArray(p.media) && typeof p.onRemoveMedia === 'function');
    let items;
    if (list) {
      const byId = new Map();
      for (const t of tiles) {
        const p = propsUp(t, (q) => q.mediaItem && q.mediaItem.id != null, 12);
        if (p) byId.set(p.mediaItem.id, t);
      }
      items = list.media.map((m) => ({
        id: m.id,
        tile: byId.get(m.id) || null,
        name: (m.originalMediaFile && m.originalMediaFile.name) || '',
        described: !!(m.mediaMetadata && m.mediaMetadata.altText),
        remove: () => {
          const h = list.onRemoveMedia(m.id);
          if (typeof h === 'function') h();
        },
        edit: typeof list.onEditMedia === 'function' ? () => {
          const h = list.onEditMedia(m.id);
          if (typeof h === 'function') h();
        } : null,
      }));
      if (items.some((it) => !it.tile)) return null;
    } else {
      // X's grid is built column by column; it posts in reading order, top row first.
      items = tiles
        .map((tile) => ({ tile, r: tile.getBoundingClientRect() }))
        .sort((a, b) => Math.round(a.r.top) - Math.round(b.r.top) || a.r.left - b.r.left)
        .map(({ tile }, k) => {
          const b = buttonsOf(tile);
          return { id: 'tile' + k, tile, name: '', described: false, remove: b.remove && (() => b.remove.click()), edit: b.edit && (() => b.edit.click()) };
        });
    }
    for (const it of items) {
      const img = it.tile.querySelector('img');
      if (!img || it.tile.querySelector('video')) return null;
      if (!img.complete || !img.naturalWidth) {
        img.addEventListener('load', schedule, { once: true });
        return null;
      }
      it.src = img.currentSrc || img.src;
      it.w = img.naturalWidth;
      it.h = img.naturalHeight;
    }
    return items;
  }

  // ---------- drawing ----------
  const ICON = {
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.23 2.854a3 3 0 0 1 4.243 0l2.673 2.673a3 3 0 0 1 0 4.243L9.857 21.06l-6.682 1.43a1 1 0 0 1-1.187-1.187l1.43-6.682L14.23 2.854zm2.828 1.414a1 1 0 0 0-1.414 0L13.39 6.52l4.09 4.09 2.253-2.253a1 1 0 0 0 0-1.414l-2.673-2.673zM16.068 12.024l-4.09-4.09-6.74 6.74-.995 4.646 4.645-.996 7.18-6.3z"/></svg>',
    remove: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.59 12 4.54 5.96l1.42-1.42L12 10.59l6.04-6.05 1.42 1.42L13.41 12l6.05 6.04-1.42 1.42L12 13.41l-6.04 6.05-1.42-1.42z"/></svg>',
  };
  const state = new WeakMap(); // preview element -> { items, att, canMove }

  function render(att, root) {
    const prev = att.previousElementSibling;
    let pv = prev && prev.classList.contains('xpp') ? prev : null;
    if (pv && pv.dataset.busy) return; // a move is under way: X is re-adding the photos
    const items = att.offsetWidth ? readAttachments(att) : null;
    if (!items || items.length < 2) {
      if (pv) pv.remove();
      if (att.dataset.xpp) delete att.dataset.xpp;
      return;
    }
    // Moving re-adds photos through the post box's own file picker, so only a single post (not a thread) moves.
    const posts = [...root.querySelectorAll('[data-testid^="tweetTextarea_"]')].filter((e) => /^tweetTextarea_\d+$/.test(e.dataset.testid));
    const canMove = posts.length === 1 && !!root.querySelector('input[type="file"]');
    const sig = items.map((p) => `${p.src}:${p.w}x${p.h}`).join(',') + (canMove ? '|m' : '');
    if (!pv) {
      pv = document.createElement('div');
      pv.className = 'xpp';
      pv.setAttribute('role', 'group');
      pv.setAttribute('aria-label', 'How it shows on x.com');
      wire(pv);
    }
    state.set(pv, { items, att, root, canMove });
    if (pv.dataset.sig !== sig) {
      pv.dataset.sig = sig;
      // X's own trick: the row's height is a padding-bottom share of the width, so it follows the column with no
      // redraw (the post dialog's scrollbar coming and going changes the width under it).
      const L = C.layout(items.map((p) => p.w / p.h));
      pv.innerHTML = `<div class="xpp-label"><span>How it shows on x.com</span>${canMove ? '<span class="xpp-hint">Drag to reorder</span>' : ''}</div><div class="xpp-sizer"><div class="xpp-row"></div></div>`;
      pv.querySelector('.xpp-sizer').style.paddingBottom = L.paddingBottom;
      const row = pv.querySelector('.xpp-row');
      items.forEach((p, k) => {
        const card = document.createElement('div');
        card.className = 'xpp-card';
        card.dataset.k = String(k);
        card.style.aspectRatio = String(L.items[k]);
        if (canMove) {
          card.tabIndex = 0;
          card.setAttribute('aria-label', `Photo ${k + 1} of ${items.length}. Shift and arrow keys move it.`);
        }
        const img = document.createElement('img');
        img.alt = '';
        img.draggable = false;
        img.src = p.src;
        const tools = document.createElement('div');
        tools.className = 'xpp-tools';
        tools.innerHTML =
          `<button type="button" class="xpp-tool" data-act="remove" aria-label="Remove photo ${k + 1}">${ICON.remove}</button>` +
          (p.edit ? `<button type="button" class="xpp-tool" data-act="edit" aria-label="Edit photo ${k + 1}">${ICON.edit}</button>` : '');
        card.append(img, tools);
        row.append(card);
      });
    }
    if (pv.nextElementSibling !== att) att.before(pv);
    if (att.dataset.xpp !== 'on') att.dataset.xpp = 'on';
  }

  // ---------- edit, remove, reorder ----------
  function wire(pv) {
    pv.addEventListener('mousedown', (e) => {
      if (e.target.closest('.xpp-tool')) e.preventDefault(); // keep the post's text in focus
    });
    pv.addEventListener('click', (e) => {
      const b = e.target.closest('.xpp-tool');
      const s = state.get(pv);
      if (!b || !s || pv.dataset.busy) return;
      e.preventDefault();
      e.stopPropagation();
      const it = s.items[Number(b.closest('.xpp-card').dataset.k)];
      if (b.dataset.act === 'remove' && it.remove) it.remove();
      if (b.dataset.act === 'edit' && it.edit) it.edit();
      schedule();
    });
    pv.addEventListener('keydown', (e) => {
      const card = e.target.closest('.xpp-card');
      const s = state.get(pv);
      // Shift, not Alt: Alt+Left is Back in Chrome on Windows, which would drop the draft
      if (!card || !s || !s.canMove || !e.shiftKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      const from = Number(card.dataset.k);
      const to = from + (e.key === 'ArrowLeft' ? -1 : 1);
      if (to < 0 || to >= s.items.length) return;
      const order = s.items.map((_, k) => k);
      order.splice(to, 0, order.splice(from, 1)[0]);
      move(pv, order, to);
    });
    pv.addEventListener('pointerdown', (e) => {
      const card = e.target.closest('.xpp-card');
      const s = state.get(pv);
      if (!card || e.button !== 0 || e.target.closest('.xpp-tool') || !s || !s.canMove || pv.dataset.busy) return;
      const row = pv.querySelector('.xpp-row');
      const x0 = e.clientX;
      let dragging = false;
      const onMove = (ev) => {
        if (!dragging && Math.abs(ev.clientX - x0) < 6) return;
        if (!dragging) {
          dragging = true;
          card.classList.add('is-dragging');
          row.classList.add('is-sorting');
        }
        ev.preventDefault();
        const box = row.getBoundingClientRect();
        if (ev.clientX < box.left + 40) row.scrollLeft -= 12;
        else if (ev.clientX > box.right - 40) row.scrollLeft += 12;
        // the card goes before the first other card whose middle is right of the pointer
        const others = [...row.children].filter((c) => c !== card);
        const after = others.find((c) => {
          const r = c.getBoundingClientRect();
          return ev.clientX < r.left + r.width / 2;
        });
        if (after) {
          if (card.nextElementSibling !== after) row.insertBefore(card, after);
        } else if (row.lastElementChild !== card) row.append(card);
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('pointerup', onUp, true);
        window.removeEventListener('pointercancel', onUp, true);
        if (!dragging) return;
        card.classList.remove('is-dragging');
        row.classList.remove('is-sorting');
        const order = [...row.children].map((c) => Number(c.dataset.k));
        if (order.some((v, k) => v !== k)) move(pv, order, order.indexOf(Number(card.dataset.k)));
      };
      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('pointercancel', onUp, true);
    });
  }

  // X's post box has no way to reorder, so a move removes the photos from the first one that changed place and
  // adds them back in the new order through the post box's own file picker. The files are X's own copies (byte
  // for byte what was attached), so nothing is re-compressed; a moved photo's description has to be added again.
  async function move(pv, order, focusAt) {
    const s = state.get(pv);
    if (!s || pv.dataset.busy) return;
    const first = order.findIndex((v, k) => v !== k);
    if (first < 0) return;
    pv.dataset.busy = '1';
    const label = pv.querySelector('.xpp-label span');
    if (label) label.textContent = 'Reordering…';
    try {
      const tail = order.slice(first).map((k) => s.items[k]);
      const files = await Promise.all(
        tail.map(async (it, k) => {
          const blob = await (await fetch(it.src)).blob();
          const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
          return new File([blob], it.name || `photo-${first + k + 1}.${ext}`, { type: blob.type });
        })
      );
      const cleared = tail.some((it) => it.described);
      // X may swap the attachments block for a new one as the count changes, so count from the post box
      const count = () => {
        const a = s.root.querySelector('[data-testid="attachments"]');
        return a ? tilesIn(a).length : 0;
      };
      const until = async (ok, ms) => {
        for (let t = 0; t < ms / 50 && !ok(); t++) await new Promise((r) => setTimeout(r, 50));
      };
      for (const it of s.items.slice(first)) if (it.remove) it.remove();
      await until(() => count() <= first, 3000);
      const input = s.root.querySelector('input[type="file"]');
      const dt = new DataTransfer();
      files.forEach((f) => dt.items.add(f));
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await until(() => count() >= s.items.length, 8000);
      if (cleared) pv.dataset.note = 'Moved photos lose their descriptions: add them again.';
    } finally {
      delete pv.dataset.busy;
      pv.dataset.sig = ''; // redraw from X's new list
      pv.dataset.focus = String(focusAt);
      schedule();
    }
  }

  function run() {
    if (!document.body) return;
    applyTheme();
    for (const pv of document.querySelectorAll('.xpp')) {
      if (pv.dataset.busy) continue; // mid-move X may drop and rebuild its attachments block: hold the preview
      const att = pv.nextElementSibling;
      if (!att || att.dataset.testid !== 'attachments' || !composerOf(att)) pv.remove();
    }
    for (const att of document.querySelectorAll('[data-testid="attachments"][data-xpp]')) {
      const prev = att.previousElementSibling;
      if (!prev || !prev.classList.contains('xpp')) delete att.dataset.xpp;
    }
    // A thread holds one attachments block per post: each gets its own row.
    for (const att of document.querySelectorAll('[data-testid="attachments"]')) {
      const root = composerOf(att);
      if (root) render(att, root);
    }
    for (const pv of document.querySelectorAll('.xpp[data-focus]')) {
      const card = pv.querySelectorAll('.xpp-card')[Number(pv.dataset.focus)];
      if (card) {
        card.focus({ preventScroll: true });
        delete pv.dataset.focus;
      }
    }
    for (const pv of document.querySelectorAll('.xpp[data-note]')) {
      const label = pv.querySelector('.xpp-label');
      if (label && !label.querySelector('.xpp-note')) {
        const n = document.createElement('span');
        n.className = 'xpp-note';
        n.textContent = pv.dataset.note;
        label.append(n);
        delete pv.dataset.note;
      }
    }
  }

  let queued = false;
  let lastRun = 0;
  function schedule() {
    if (queued) return;
    queued = true;
    setTimeout(() => {
      requestAnimationFrame(() => {
        queued = false;
        lastRun = Date.now();
        try {
          run();
        } catch (e) {
          /* never get in X's way */
        }
      });
    }, Math.max(0, 150 - (Date.now() - lastRun)));
  }

  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  schedule();
})();
