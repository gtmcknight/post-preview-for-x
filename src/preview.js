// Post Preview for X. X's post box crops every attached photo to the same tile. This puts the post's real
// look in their place: the row of 2 to 20 photos as x.com will show it, at the same width, each photo its own
// shape, sized by X's own rule (carousel.js). Each photo keeps X's Edit and remove (they press X's own), photos
// can be dragged into a new order, which X's post box can't do, a photo X would crop can be fitted whole or, if
// it's a panorama, split into pieces you swipe across, and a post can carry more than the 4 GIFs or videos
// X's website allows.
//
// It runs in the page so it can read X's list of attachments (React props: their order, ids and handlers).
// Without them it falls back to the page: X's tiles in reading order and their own buttons.
(() => {
  if (window.__xPhotoPreview) return;
  window.__xPhotoPreview = true;
  const C = window.X_CAROUSEL;
  const WAIT = 'wait'; // X's list is mid-change (a photo still loading): hold what's shown

  // The 1px edge X draws round each photo in a post (light mode's is darker than its dividers).
  const THEMES = {
    light: { sub: '#536471', edge: '#CFD9DE' },
    dim: { sub: '#8B98A5', edge: '#38444D' },
    dark: { sub: '#71767B', edge: '#2F3336' },
  };
  let themeKey = null;
  let themeAt = 0;
  let pageColor = '#ffffff'; // the page behind the post box: what a fitted photo with uneven edges is padded with
  function applyTheme() {
    if (themeKey && Date.now() - themeAt < 2000) return;
    themeAt = Date.now();
    // the body's colour, or (the new build paints the body nothing) the first painted block behind a post box
    let rgb = null;
    for (const el of [document.body, document.documentElement, ...(function* () {
      for (let e = document.querySelector(`${NEW_TILE}, [data-composer], textarea`); e; e = e.parentElement) yield e;
    })()]) {
      const c = (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) || []).map(Number);
      if (c.length >= 3 && (c.length === 3 || c[3] > 0.5)) {
        rgb = c;
        break;
      }
    }
    if (!rgb) {
      themeAt = 0; // nothing painted yet: look again next time, keep the stylesheet's own (dark) colours
      return;
    }
    const name = rgb[0] > 200 ? 'light' : rgb[0] + rgb[1] + rgb[2] === 0 ? 'dark' : 'dim';
    pageColor = `rgb(${rgb.slice(0, 3).join(',')})`;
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
  // The post box something belongs to (the one on the page and the pop-up alike): the nearest block holding the
  // post's text and its toolbar. Climbing stops at a block with two toolbars, which is past any one post box.
  function postBoxOf(start) {
    let el = start.parentElement;
    for (let i = 0; el && i < 40; i++, el = el.parentElement) {
      const bars = el.querySelectorAll('[data-testid="toolBar"]').length;
      if (bars > 1) return null;
      if (bars === 1 && el.querySelector('[data-testid^="tweetTextarea_"]')) return el;
    }
    return null;
  }
  // The new post box (data-composer, read live 2026-12-19) has no data-testids: the nearest block holding both
  // the post's textarea and its file picker is the post box (the pop-up's and the page's alike).
  function newBoxOf(start) {
    let el = start.parentElement;
    for (let i = 0; el && i < 40; i++, el = el.parentElement) {
      if (el.querySelector('textarea') && el.querySelector('input[type="file"]')) return el;
    }
    return null;
  }
  const boxOf = (start) => postBoxOf(start) || newBoxOf(start);
  function composerOf(att) {
    if (att.closest('article')) return null; // photos in a posted tweet
    return isOldAtt(att) ? postBoxOf(att) : newBoxOf(att);
  }

  // ---------- two builds of X's post box ----------
  // The old one marks its parts (attachments, toolBar, tweetTextarea_N) and draws each attachment as a role=group
  // tile, with the media list in React props. The new one (data-composer, 2026-12) marks nothing: a ul of
  // li[data-media-tile] tiles, each with its own mediaItem and onRemove in props, under a block that also holds
  // its reorder hint. That block stands in for the old attachments block: the row goes before it, and its ul
  // steps aside (preview.css).
  const NEW_TILE = 'li[data-media-tile]';
  const isOldAtt = (el) => !!el && el.nodeType === 1 && el.dataset.testid === 'attachments';
  const newAttOf = (tile) => (tile && tile.parentElement && tile.parentElement.tagName === 'UL' ? tile.parentElement.parentElement : null);
  const isNewAtt = (el) => !!el && el.nodeType === 1 && el.tagName !== 'UL' && !!el.querySelector(`:scope > ul > ${NEW_TILE}`);
  const isAtt = (el) => isOldAtt(el) || isNewAtt(el);
  const attIn = (root) => root.querySelector('[data-testid="attachments"]') || newAttOf(root.querySelector(NEW_TILE));
  const allAtts = () => {
    const out = [...document.querySelectorAll('[data-testid="attachments"]')];
    for (const tile of document.querySelectorAll(NEW_TILE)) {
      const a = newAttOf(tile);
      if (a && !out.includes(a)) out.push(a);
    }
    return out;
  };
  // a post box of the new build: its tiles, or a textarea where the old build has its marked text box
  const isNew = (root) => !!root && (!!root.querySelector(NEW_TILE) || (!!root.querySelector('textarea') && !root.querySelector('[data-testid^="tweetTextarea_"]')));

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
  // In the new build, one li per attachment (a tile on its way out stays a moment, marked data-leaving).
  const tilesIn = (att) =>
    isNewAtt(att)
      ? [...att.querySelectorAll(NEW_TILE)].filter((g) => !g.hasAttribute('data-leaving') && g.querySelector('img, video'))
      : [...att.querySelectorAll('[role="group"]')].filter((g) => g.querySelector('img, video'));
  function buttonsOf(tile) {
    const labelled = tile.querySelector('button[data-remove-media], button[aria-label^="Remove"]');
    if (labelled) return { remove: labelled, edit: tile.querySelector('button[aria-label^="Edit"]') };
    const all = [...tile.querySelectorAll('button')];
    const remove = all[all.length - 1] || null;
    const box = remove && remove.previousElementSibling;
    const inBox = box ? [...box.querySelectorAll('button')] : [];
    return { remove, edit: inBox[inBox.length - 1] || null };
  }
  // The new build's media item: { id, previewUrl, source: { file }, content: { kind: 0 GIF, 1 photo }, status:
  // { stage: 'ready', mediaId }, metadata }.
  const newAlt = (m) => (m.metadata && (m.metadata.altText || m.metadata.alt || m.metadata.description)) || '';
  function newItem(tile) {
    const el = tile.querySelector('img, video');
    const p = el && propsUp(el, (q) => q.mediaItem && q.mediaItem.id != null && typeof q.onRemove === 'function', 12);
    if (!p) return null;
    const m = p.mediaItem;
    const file = m.source && m.source.file && typeof m.source.file.type === 'string' ? m.source.file : null;
    const type = (file && file.type) || '';
    const kind =
      type.startsWith('video/') || el.tagName === 'VIDEO' ? 'video' : type === 'image/gif' || (!type && m.content && m.content.kind === 0) ? 'gif' : 'photo';
    const st = m.status || {};
    const stage = String(st.stage || '');
    const editBtn = tile.querySelector('button[aria-label^="Edit"]');
    return {
      id: m.id,
      media: m,
      kind,
      tile,
      file,
      url: m.previewUrl || '',
      name: (file && file.name) || tile.getAttribute('aria-label') || '',
      described: !!newAlt(m) || !!(m.metadata && typeof m.metadata === 'object' && Object.keys(m.metadata).length),
      alt: newAlt(m),
      uploadId: st.mediaId != null ? String(st.mediaId) : null,
      uploading: st.mediaId == null && !/fail|error/i.test(stage),
      uploadFailed: /fail|error/i.test(stage),
      uploadProgress: typeof st.progress === 'number' ? st.progress : null,
      remove: () => p.onRemove(),
      edit: editBtn ? () => editBtn.click() : null,
    };
  }

  // The attachments in the order X will post them, WAIT while one loads. Each: src (X's blob URL), w, h, kind
  // ('photo', 'gif' or 'video'), and from X's props its media item (upload id, upload state) when they're there.
  // With props, src is the media item's own file URL, not the tile's: a GIF in a post that isn't the active one
  // shows a still X makes for each tile it draws (module 412594, read 2026-12-02), so the tile's address changes
  // under the same GIF, and a row keyed on it lost the place of every GIF X held.
  function readAttachments(att) {
    const tiles = tilesIn(att);
    if (!tiles.length) return null;
    const list = isNewAtt(att) ? null : propsUp(tiles[0], (p) => Array.isArray(p.media) && typeof p.onRemoveMedia === 'function');
    let items;
    if (isNewAtt(att) && tiles.every((t) => newItem(t))) {
      // the new build: the tiles sit in posting order, each with its own props
      items = tiles.map(newItem);
    } else if (list) {
      const byId = new Map();
      for (const t of tiles) {
        const p = propsUp(t, (q) => q.mediaItem && q.mediaItem.id != null, 12);
        if (p) byId.set(p.mediaItem.id, t);
      }
      items = list.media.map((m) => ({
        id: m.id,
        media: m,
        kind: m.originalMediaFile && m.originalMediaFile.isVideo ? 'video' : m.originalMediaFile && m.originalMediaFile.isGif ? 'gif' : 'photo',
        tile: byId.get(m.id) || null,
        url: (m.mediaFile && m.mediaFile.url) || (m.originalMediaFile && m.originalMediaFile.url) || '',
        name: (m.originalMediaFile && m.originalMediaFile.name) || '',
        described: !!(m.mediaMetadata && m.mediaMetadata.altText),
        alt: (m.mediaMetadata && m.mediaMetadata.altText) || '',
        uploadId: m.uploadId != null ? String(m.uploadId) : null,
        uploading: !!m.uploading,
        uploadFailed: !!m.uploadFailed,
        uploadProgress: typeof m.uploadProgress === 'number' ? m.uploadProgress : null,
        uploadPromise: m.uploadPromise,
        remove: () => {
          const h = list.onRemoveMedia(m.id);
          if (typeof h === 'function') h();
        },
        edit: typeof list.onEditMedia === 'function' ? () => {
          const h = list.onEditMedia(m.id);
          if (typeof h === 'function') h();
        } : null,
      }));
      if (items.some((it) => !it.tile)) return WAIT;
    } else {
      // X's grid is built column by column; it posts in reading order, top row first.
      items = tiles
        .map((tile) => ({ tile, r: tile.getBoundingClientRect() }))
        .sort((a, b) => Math.round(a.r.top) - Math.round(b.r.top) || a.r.left - b.r.left)
        .map(({ tile }, k) => {
          const b = buttonsOf(tile);
          return { id: 'tile' + k, tile, kind: 'photo', name: '', described: false, remove: b.remove && (() => b.remove.click()), edit: b.edit && (() => b.edit.click()) };
        });
    }
    for (const it of items) {
      const video = it.tile.querySelector('video');
      if (video) {
        // a video: X's tile plays the file itself
        const f = it.media && it.media.originalMediaFile;
        it.kind = 'video';
        it.src = it.url || video.currentSrc || video.src || (f && f.url) || '';
        it.w = video.videoWidth || (f && f.width) || 0;
        it.h = video.videoHeight || (f && f.height) || 0;
        if (!it.src || !it.w || !it.h) {
          video.addEventListener('loadedmetadata', schedule, { once: true });
          return WAIT;
        }
        continue;
      }
      const img = it.tile.querySelector('img');
      if (!img) return WAIT;
      if (!img.complete || !img.naturalWidth) {
        img.addEventListener('load', schedule, { once: true });
        return WAIT;
      }
      it.src = it.url || img.currentSrc || img.src;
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
  const TITLE = 'How it shows on x.com';
  const state = new WeakMap(); // preview -> X's list as last read: { items, att, root }
  const CUT = 0.05; // a photo losing at least this much of its width to X's crop gets a Fit button
  const CAP = (0.8 / 0.68) * 0.995; // the widest a card can be (a hair under, so rounding never trims a pixel)
  const PANO = 2.4; // a photo at least this wide can also be split into pieces
  const MAX = 20; // photos, GIFs and videos in one post

  // Motion. Fit and Undo are one move: the photo pulls back from X's crop to the whole picture, or pushes back in.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ZOOM = 320; // ms
  const WAVE = 30; // ms between photos when several move at once
  const MORPH = 'cubic-bezier(0.77, 0, 0.175, 1)'; // something on screen changing shape
  const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)'; // things arriving and leaving
  const reflow = (el) => void el.offsetWidth;
  function enter(el, delay = 0) {
    const frames = calm.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, filter: 'blur(2px)', scale: 0.96 }, { opacity: 1, filter: 'blur(0)', scale: 1 }];
    el.animate(frames, { duration: 200, delay, easing: OUT, fill: 'backwards' });
  }
  // Leaving: out of the way at once (pinned where it was, so what replaces it can take its place), then fades.
  function leave(el, animate) {
    if (!animate) return el.remove();
    el.classList.add('is-out');
    if (getComputedStyle(el).position !== 'absolute') {
      const x = el.offsetLeft;
      const y = el.offsetTop;
      Object.assign(el.style, { position: 'absolute', left: `${x}px`, top: `${y}px`, margin: '0' });
    }
    const frames = calm.matches ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, filter: 'blur(0)', scale: 1 }, { opacity: 0, filter: 'blur(2px)', scale: 0.96 }];
    el.animate(frames, { duration: 150, easing: OUT, fill: 'forwards' }).onfinish = () => el.remove();
  }

  // A card stands for what the post will have at its place. The row is what you asked for; X's own list catches
  // up behind it (see reconcile).
  //   _want   what X should hold there: { key: X's blob URL for it }, { fit: { from, a, pad } },
  //           { split: { from, x, w, name } }, or { parked: <entry> } (a GIF or video past X's 4, see park)
  //   _aspect its shape (a fitted photo is the shape of its card)
  //   _whole  null, or the colour around a photo drawn whole (a fitted one)
  //   _kind   'photo', 'gif' or 'video'
  const mediaOf = (card) => card.querySelector('img, video');
  function makeCard(it, want) {
    const card = document.createElement('div');
    card.className = 'xpp-card';
    let el;
    if (it.kind === 'video') {
      el = document.createElement('video');
      Object.assign(el, { muted: true, loop: true, autoplay: true, playsInline: true });
      el.setAttribute('muted', '');
    } else {
      el = document.createElement('img');
      el.alt = '';
    }
    el.draggable = false;
    el.src = it.src;
    const tools = document.createElement('div');
    tools.className = 'xpp-tools';
    tools.innerHTML =
      `<button type="button" class="xpp-tool" data-act="remove">${ICON.remove}</button>` +
      (it.edit ? `<button type="button" class="xpp-tool" data-act="edit">${ICON.edit}</button>` : '');
    card.append(el, tools);
    card._want = want || { key: it.src };
    card._aspect = it.w / it.h;
    card._whole = null;
    card._kind = it.kind || 'photo';
    // a wide photo learns whether it's a photo or a screenshot once it has loaded (see paint: Split)
    if (el.tagName === 'IMG' && card._aspect >= PANO && !el.complete) {
      el.addEventListener('load', () => {
        const pv = card.closest('.xpp');
        if (pv && card._flat == null && !pv.dataset.busy) paint(pv, false);
      }, { once: true });
    }
    return card;
  }

  // X's list, plus what's parked, in the order last asked for (after a pick of more than 4 GIFs) or X's order.
  function build(pv, items, canMove, root) {
    const old = pv.querySelector('.xpp-row');
    const scroll = old ? old.scrollLeft : 0;
    pv.innerHTML = `<div class="xpp-label"><span class="xpp-title">${TITLE}</span><span class="xpp-acts"></span></div><div class="xpp-sizer"><div class="xpp-row"></div></div>`;
    // what the row showed: with parked ones in it, X's list alone can't say where they go, so a redraw keeps them
    const was = old && (parkedOf.get(root) || []).length ? [...old.children].map((c) => c._want.parked || c._want.key) : null;
    const row = pv.querySelector('.xpp-row');
    const cards = items.map((it) => makeCard(it)).concat((parkedOf.get(root) || []).map((p) => makeCard({ src: p.url, w: p.w, h: p.h, kind: p.kind }, { parked: p })));
    const order = orderOf.get(root) || was;
    orderOf.delete(root);
    if (order) {
      const rank = (c) => {
        const i = order.findIndex((o) => o === (c._want.parked || c._want.key));
        return i < 0 ? order.length : i;
      };
      cards.sort((a, b) => rank(a) - rank(b));
    }
    row.append(...cards);
    row.scrollLeft = scroll;
    pv.dataset.mv = canMove ? '1' : '';
    pv._undo = []; // every move, fit and split since X's list last changed on its own, newest last
    pv._note = noteOf.get(root) || '';
    noteOf.delete(root);
    paint(pv, false);
  }

  // Lay the row out from the cards (X's rule), and bring each card's look, its cut-off chip and the row's
  // buttons up to date. With `animate`, what changed moves there.
  function paint(pv, animate) {
    const canMove = pv.dataset.mv === '1';
    const cards = [...pv.querySelector('.xpp-row').children];
    const n = cards.length;
    // Solo: one wide photo. No row (X's own strip shows it as it will post); the bar offers Split.
    if (canMove && n === 1) {
      const card = cards[0];
      const ok = card._kind === 'photo' && card._aspect >= PANO && flatOf(card) === false;
      const plan = ok && splitPlan(cards, 0, card._aspect, pv.clientWidth || 516);
      pv.dataset.solo = '1';
      pv.hidden = !plan;
      if (plan) {
        title(pv, 'Posts as a thin strip');
        acts(pv, canMove, 0, animate, 0, plan.n);
      }
      return;
    }
    if (pv.dataset.solo) {
      delete pv.dataset.solo;
      pv.hidden = false;
      title(pv, TITLE);
    }
    // X's own trick: the row's height is a padding-bottom share of the width, so it follows the column with no
    // redraw (the post dialog's scrollbar coming and going changes the width under it).
    const L = C.layout(cards.map((c) => c._aspect));
    pv.querySelector('.xpp-sizer').style.paddingBottom = L.paddingBottom;
    let cut = 0;
    let wave = 0;
    cards.forEach((card, k) => {
      card.dataset.k = String(k);
      card.style.aspectRatio = String(L.items[k]);
      const what = card._kind === 'video' ? 'Video' : card._kind === 'gif' ? 'GIF' : 'Photo';
      if (canMove) {
        card.tabIndex = 0;
        card.setAttribute('aria-label', `${what} ${k + 1} of ${n}. Shift and arrow keys move it.`);
      } else {
        card.removeAttribute('tabindex');
        card.removeAttribute('aria-label');
      }
      for (const b of card.querySelectorAll('.xpp-tool')) b.setAttribute('aria-label', `${b.dataset.act === 'edit' ? 'Edit' : 'Remove'} ${what.toLowerCase()} ${k + 1}`);
    });
    cards.forEach((card, k) => {
      const delay = wave * WAVE;
      if (look(card, animate, delay)) wave++;
      // how much X cuts off: anything wider than its card is cropped to the card's shape
      const hidden = card._whole ? 0 : Math.max(0, 1 - L.items[k] / card._aspect);
      const fits = canMove && card._kind === 'photo';
      if (hidden >= CUT && fits) cut++;
      // Split is for photos: a screenshot (one flat colour along its edges) gets Fit only
      const splits = fits && card._aspect >= PANO && n < MAX && flatOf(card) === false;
      chip(card, hidden >= CUT ? Math.round(hidden * 100) : 0, fits, splits, k, animate, delay + ZOOM * 0.7);
    });
    acts(pv, canMove, cut, animate, wave ? ZOOM * 0.6 : 0);
  }

  // A screenshot or a photo: one flat colour along its top and bottom edges, or not (once its image has loaded).
  function flatOf(card) {
    if (card._flat == null) {
      const el = mediaOf(card);
      if (el && el.naturalWidth) card._flat = !!edgeColour(el);
    }
    return card._flat;
  }

  // Drawn whole, a photo sits in its card on the padding colour (object-fit: contain). X's crop is that same
  // image scaled up about its centre until it fills the card, so Fit and Undo animate one `scale`.
  function look(card, animate, delay) {
    const goal = card._whole ? 'whole' : 'crop';
    if (card._goal === goal) return false; // there already, or on its way: leave the motion alone
    card._goal = goal;
    const img = mediaOf(card);
    const p = img.naturalWidth / img.naturalHeight || card._aspect;
    const box = card.clientWidth / card.clientHeight || p;
    const crop = Math.max(p / box, box / p);
    const go = animate && !calm.matches;
    const t = (card._t = (card._t || 0) + 1);
    if (goal === 'whole') {
      card.style.backgroundColor = card._whole;
      if (!card.classList.contains('is-whole')) {
        card.classList.add('is-whole');
        img.style.transition = 'none';
        img.style.scale = String(crop); // looks just as it did: X's crop
        reflow(img);
      }
      img.style.transition = go ? `scale ${ZOOM}ms ${MORPH} ${delay}ms` : 'none';
      img.style.scale = '1';
      return go;
    }
    if (!card.classList.contains('is-whole')) return false;
    const done = () => {
      if (card._t !== t) return; // something newer took over
      card.classList.remove('is-whole');
      card.style.backgroundColor = '';
      img.style.transition = '';
      img.style.scale = '';
    };
    if (!go) {
      done();
      return false;
    }
    img.style.transition = `scale ${ZOOM}ms ${MORPH} ${delay}ms`;
    img.style.scale = String(crop);
    const end = (e) => {
      if (e.propertyName !== 'scale') return;
      img.removeEventListener('transitionend', end);
      done();
    };
    img.addEventListener('transitionend', end);
    return true;
  }

  // What X cuts off, and what to do about it: Fit (all of it on one card) and, for a panorama, Split (pieces you
  // swipe across). Read-only where nothing can change (a thread, a GIF, a video).
  function chip(card, pct, fits, splits, k, animate, delay) {
    let el = card.querySelector('.xpp-fit:not(.is-out)');
    if (!pct) {
      if (el) leave(el, animate);
      return;
    }
    const text = `${pct}% cut off`;
    const sig = `${text}|${fits}|${splits}`;
    if (!el) {
      el = document.createElement('div');
      el.className = 'xpp-fit';
      card.append(el);
      if (animate) enter(el, delay); // back as the crop lands
    }
    if (el.dataset.t === sig) return;
    el.dataset.t = sig;
    el.innerHTML =
      `<span>${text}</span>` +
      (fits ? `<button type="button" data-do="fit" aria-label="Fit photo ${k + 1} so all of it shows">Fit</button>` : '') +
      (splits ? `<button type="button" data-do="split" aria-label="Split photo ${k + 1} into pieces you swipe across">Split</button>` : '');
  }

  // The label's right side: Undo after a change, Fit all when two or more are cut off, else the hint.
  function acts(pv, canMove, cut, animate, delay, soloN) {
    const box = pv.querySelector('.xpp-acts');
    const want = soloN ? [pv._undo.length && 'undo', 'split'].filter(Boolean) : canMove ? [pv._undo.length && 'undo', cut > 1 && 'fitall'].filter(Boolean) : [];
    if (canMove && !want.length) want.push('hint');
    const splitText = `Split into ${soloN}`;
    for (const e of box.children) if (e.dataset.a === 'split' && soloN && e.textContent !== splitText) e.textContent = splitText;
    const have = [...box.children].filter((e) => !e.classList.contains('is-out'));
    for (const e of have) if (!want.includes(e.dataset.a)) leave(e, animate);
    let prev = null;
    for (const a of want) {
      let e = have.find((x) => x.dataset.a === a);
      if (!e) {
        e = document.createElement(a === 'hint' ? 'span' : 'button');
        if (a === 'hint') {
          e.className = 'xpp-hint';
          e.textContent = 'Drag to reorder';
        } else {
          e.type = 'button';
          e.className = `xpp-act xpp-${a}`;
          e.textContent = a === 'undo' ? 'Undo' : a === 'split' ? splitText : 'Fit all';
        }
        e.dataset.a = a;
        if (prev) prev.after(e);
        else box.prepend(e);
        if (animate) enter(e, delay); // after a zoom, as it lands
      }
      prev = e;
    }
    note(pv);
  }

  // Said once, under the label, when a re-added photo had a description.
  function note(pv) {
    const label = pv.querySelector('.xpp-label');
    if (!pv._note || !label || label.querySelector('.xpp-note')) return;
    const el = document.createElement('span');
    el.className = 'xpp-note';
    el.textContent = pv._note;
    label.append(el);
    enter(el);
  }

  function title(pv, text) {
    const t = pv.querySelector('.xpp-title');
    if (!t || t.textContent === text) return;
    t.textContent = text;
    enter(t);
  }

  // In the new build a thread's active post holds the file picker itself, so its own block would pass for a single
  // post: the count is taken over the whole composer (data-composer: the pop-up's surface, or the page's block).
  const singlePost = (root) =>
    isNew(root)
      ? (root.closest('[data-composer]') || root.querySelector('[data-composer]') || root).querySelectorAll('textarea').length === 1
      : [...root.querySelectorAll('[data-testid^="tweetTextarea_"]')].filter((e) => /^tweetTextarea_\d+$/.test(e.dataset.testid)).length === 1;

  function render(att, root) {
    const prev = att.previousElementSibling;
    let pv = prev && prev.classList.contains('xpp') ? prev : null;
    if (!pv) {
      // Mid-change X may drop its attachments block and put up a new one: the row moves to the new block.
      pv = [...root.querySelectorAll('.xpp')].find((x) => !isAtt(x.nextElementSibling)) || null;
      if (pv) att.before(pv);
    }
    if (parking.has(root) && jobOf.has(root)) {
      if (!pv) {
        pv = document.createElement('div');
        pv.className = 'xpp';
        pv.setAttribute('role', 'group');
        pv.setAttribute('aria-label', TITLE);
        wire(pv);
      }
      if (pv.nextElementSibling !== att) att.before(pv);
      pv._job = root;
      delete pv.dataset.solo;
      pv.hidden = false;
      drawJob(pv, jobOf.get(root), att.offsetWidth ? readAttachments(att) : null);
      if (att.dataset.xpp !== 'on') att.dataset.xpp = 'on'; // X's tiles stay hidden under the strip
      return;
    }
    if ((pv && (pv.dataset.busy || pv.dataset.drag)) || parking.has(root)) {
      if (!att.dataset.xpp && pv && pv.dataset.solo !== '1') att.dataset.xpp = 'on'; // X's tiles stay hidden while it catches up
      return; // mid-drag the row is ahead of X on purpose
    }
    const items = att.offsetWidth ? readAttachments(att) : null;
    if (items === WAIT && pv) return; // a photo still loading: keep the row as it is
    const parked = parkedOf.get(root) || [];
    // one wide photo alone: X posts it whole but as a thin strip, so it gets Split (see paint: solo)
    const lone = Array.isArray(items) && items.length === 1 && !parked.length && items[0].kind === 'photo' && items[0].w / items[0].h >= PANO;
    if (!items || items === WAIT || (items.length + parked.length < 2 && !lone)) {
      if (pv) pv.remove();
      if (att.dataset.xpp) delete att.dataset.xpp;
      return;
    }
    // Moving re-adds photos through the post box's own file picker, so only a single post (not a thread) moves.
    const canMove = singlePost(root) && !!root.querySelector('input[type="file"]');
    if (lone && !canMove) {
      if (pv) pv.remove();
      if (att.dataset.xpp) delete att.dataset.xpp;
      return;
    }
    if (!pv) {
      pv = document.createElement('div');
      pv.className = 'xpp';
      pv.setAttribute('role', 'group');
      pv.setAttribute('aria-label', TITLE);
      wire(pv);
    }
    state.set(pv, { items, att, root });
    // The row already shows X's list (photo for photo, as after a change X has caught up with) and what's parked:
    // keep it, motion and all. Anything else (a photo added or removed in X's own post box) draws it afresh.
    const row = pv.querySelector('.xpp-row');
    const cards = row ? [...row.children] : [];
    const live = cards.filter((c) => !c._want.parked);
    const same =
      !orderOf.has(root) &&
      live.length === items.length &&
      live.every((c, k) => c._want.key === items[k].src) &&
      cards.length - live.length === parked.length;
    if (pv.nextElementSibling !== att) att.before(pv);
    if (!same) build(pv, items, canMove, root);
    else if (pv.dataset.mv !== (canMove ? '1' : '')) {
      // only whether it can move changed (X takes its file picker away while a post sends): same row, new buttons
      pv.dataset.mv = canMove ? '1' : '';
      paint(pv, false);
    }
    // X's tiles step aside for the row; a lone panorama keeps X's own strip in view under the bar
    if (pv.dataset.solo === '1') {
      if (att.dataset.xpp) delete att.dataset.xpp;
    } else if (att.dataset.xpp !== 'on') att.dataset.xpp = 'on';
  }

  // ---------- edit, remove, reorder, fit, split, undo ----------
  function wire(pv) {
    pv.addEventListener('mousedown', (e) => {
      if (e.target.closest('.xpp-tool, .xpp-fit button, .xpp-act')) e.preventDefault(); // keep the post's text in focus
    });
    pv.addEventListener('click', (e) => {
      const act = e.target.closest('.xpp-undo, .xpp-fitall, .xpp-split, .xpp-fit [data-do]');
      if (act && pv.dataset.mv === '1') {
        e.preventDefault();
        e.stopPropagation();
        if (act.classList.contains('xpp-undo')) return undo(pv);
        const cards = [...pv.querySelector('.xpp-row').children];
        if (act.dataset.do === 'split') return split(pv, act.closest('.xpp-card'));
        if (act.classList.contains('xpp-split')) return split(pv, cards[0]);
        const ks = act.classList.contains('xpp-fitall')
          ? cards.map((c, k) => (c.querySelector('.xpp-fit:not(.is-out) [data-do="fit"]') ? k : -1)).filter((k) => k >= 0)
          : [cards.indexOf(act.closest('.xpp-card'))];
        return fit(pv, ks);
      }
      const b = e.target.closest('.xpp-tool');
      const s = state.get(pv);
      if (!b || !s || pv.dataset.busy) return;
      e.preventDefault();
      e.stopPropagation();
      const card = b.closest('.xpp-card');
      if (card._want.parked) {
        // parked: it was never in X's post box, so it just leaves the row
        if (b.dataset.act === 'remove') unparkEntry(s.root, card._want.parked, card, pv);
        return;
      }
      const it = s.items.find((x) => x.src === card._want.key);
      if (b.dataset.act === 'remove' && it && it.remove) {
        const parked = parkedOf.get(s.root) || [];
        // the last thing in X's post box goes: one parked GIF or video takes its place there, so X still has a post
        if (parked.length && s.items.length === 1) return swapIn(pv, it);
        it.remove();
      }
      if (b.dataset.act === 'edit' && it && it.edit) it.edit();
      schedule();
    });
    pv.addEventListener('keydown', (e) => {
      const card = e.target.closest('.xpp-card');
      // Shift, not Alt: Alt+Left is Back in Chrome on Windows, which would drop the draft
      if (!card || pv.dataset.mv !== '1' || !e.shiftKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      const sib = e.key === 'ArrowLeft' ? card.previousElementSibling : card.nextElementSibling;
      if (!sib) return;
      const snap = snapshot(pv);
      // move the neighbour, not the card: a focused element that leaves the page loses focus
      if (e.key === 'ArrowLeft') card.after(sib);
      else card.before(sib);
      pv._focus = card;
      changed(pv, snap, false); // keys: no motion
    });
    pv.addEventListener('pointerdown', (e) => {
      const card = e.target.closest('.xpp-card');
      if (!card || e.button !== 0 || e.target.closest('.xpp-tool, .xpp-fit') || pv.dataset.mv !== '1') return;
      const row = pv.querySelector('.xpp-row');
      const x0 = e.clientX;
      let snap = null;
      const onMove = (ev) => {
        if (!snap && Math.abs(ev.clientX - x0) < 6) return;
        if (!snap) {
          snap = snapshot(pv);
          pv.dataset.drag = '1';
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
        if (!snap) return;
        delete pv.dataset.drag;
        card.classList.remove('is-dragging');
        row.classList.remove('is-sorting');
        if ([...row.children].some((c, k) => !snap[k] || c !== snap[k].card)) changed(pv, snap, true);
      };
      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('pointercancel', onUp, true);
    });
  }

  // What Undo goes back to: every card, in order, as it was. Each Undo steps back one change.
  const snapshot = (pv) => [...pv.querySelector('.xpp-row').children].map((card) => ({ card, want: card._want, aspect: card._aspect, whole: card._whole }));

  function changed(pv, snap, animate) {
    pv._undo.push(snap);
    if (pv._undo.length > 40) pv._undo.shift();
    paint(pv, animate);
    reconcile(pv);
  }

  // The widest a photo can be in this row and still show whole: X's card for a wide photo at the row's height,
  // found again with the fitted photos in place (their new shape can change the row).
  function fitShape(aspects, ks) {
    let a = 0.8 / 0.68;
    for (let i = 0; i < 4; i++) {
      const L = C.layout(aspects.map((v, k) => (ks.includes(k) ? a : v)));
      const room = Math.min(...ks.map((k) => L.items[k]));
      if (room >= a - 1e-6) break;
      a = room;
    }
    return a * 0.995;
  }

  // The colour of a photo's top and bottom edges when they're one solid colour (a screenshot's), else null.
  function edgeColour(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return null;
    try {
      const probe = new OffscreenCanvas(64, 2);
      const px = probe.getContext('2d', { willReadFrequently: true });
      px.drawImage(img, 0, 0, w, 1, 0, 0, 64, 1);
      px.drawImage(img, 0, h - 1, w, 1, 0, 1, 64, 1);
      const d = px.getImageData(0, 0, 64, 2).data;
      // the median, not the mean: a thread line or a corner of an avatar in the edge row mustn't tint it
      const mid = [0, 1, 2, 3].map((c) => {
        const v = [];
        for (let i = c; i < d.length; i += 4) v.push(d[i]);
        return v.sort((x, y) => x - y)[v.length >> 1];
      });
      // one colour: nearly every sample sits on the median
      let off = 0;
      for (let i = 0; i < d.length; i += 4) if ([0, 1, 2, 3].some((c) => Math.abs(d[i + c] - mid[c]) > 12)) off++;
      return off <= 12 && mid[3] > 250 ? `rgb(${mid.slice(0, 3).join(',')})` : null;
    } catch {
      return null;
    }
  }

  // Fit: the photo, whole, on the widest card X shows, padded above and below in its own edge colour (else the
  // page's). The preview shows it at once; the padded file is made from the same colour, so the two agree.
  function fit(pv, ks) {
    const cards = [...pv.querySelector('.xpp-row').children];
    ks = ks.filter((k) => cards[k] && cards[k]._kind === 'photo' && !cards[k]._whole);
    if (!ks.length) return;
    const snap = snapshot(pv);
    applyTheme();
    const a = fitShape(cards.map((c) => c._aspect), ks);
    for (const k of ks) {
      const card = cards[k];
      const pad = edgeColour(mediaOf(card)) || pageColor;
      card._want = { fit: { from: card._want, a, pad } };
      card._aspect = a;
      card._whole = pad;
    }
    changed(pv, snap, true);
  }

  // Split: a panorama becomes pieces the shape of X's widest card, so each shows big and a swipe goes across it.
  // Between two cards X leaves 4px and two 1px edges; that much of the picture is skipped at each seam (at the
  // size the row shows here), so the horizon runs straight on from piece to piece.
  function split(pv, card) {
    const row = pv.querySelector('.xpp-row');
    const cards = [...row.children];
    const k0 = cards.indexOf(card);
    const img = mediaOf(card);
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    if (k0 < 0 || !W || !H || card._kind !== 'photo') return;
    const p = splitPlan(cards, k0, W / H, pv.clientWidth || 516);
    if (!p) return;
    const plan = { n: p.n, a: p.a, seam: p.seam * H, w: p.a * H };
    const snap = snapshot(pv);
    const base = (card._want.key && (state.get(pv).items.find((it) => it.src === card._want.key) || {}).name) || 'panorama.jpg';
    const pieces = Array.from({ length: plan.n }, (_, i) => {
      const x = Math.round(i * (plan.w + plan.seam));
      const w = Math.min(Math.round(plan.w), W - x);
      const piece = makeCard({ src: img.currentSrc || img.src, w, h: H, kind: 'photo' }, { split: { from: card._want, i, x, w, name: base.replace(/(\.\w+)?$/, (m) => `-${i + 1}of${plan.n}${m || '.jpg'}`) } });
      // until X has the piece's own file, the card shows that slice of the whole picture
      const el = mediaOf(piece);
      Object.assign(el.style, { width: `${(W / w) * 100}%`, maxWidth: 'none', objectFit: 'fill', marginLeft: `${(-x / w) * 100}%` });
      piece._slice = true;
      return piece;
    });
    const before = new Map(cards.map((c) => [c, c.getBoundingClientRect().left]));
    card.replaceWith(...pieces);
    if (pv.dataset.solo) {
      // a lone panorama: the row takes over from X's own strip
      const s = state.get(pv);
      if (s && s.att) s.att.dataset.xpp = 'on';
    }
    pv._undo.push(snap);
    paint(pv, true);
    glide(row, before);
    pieces.forEach((p, i) => enter(p, i * 40));
    reconcile(pv);
  }

  // How many pieces a panorama makes, each the shape of X's widest card or a little under, with the seam (as a
  // share of the photo's height) that the gap between two cards covers at this row's height.
  function splitPlan(cards, k0, aspect, colW) {
    for (let n = Math.max(2, Math.ceil(aspect / CAP)); n <= MAX - cards.length + 1; n++) {
      let a = CAP;
      let seam = 0;
      for (let i = 0; i < 3; i++) {
        const L = C.layout(cards.flatMap((c, j) => (j === k0 ? Array(n).fill(a) : [c._aspect])));
        const rowH = L.heightRatio * colW + L.heightOffset;
        seam = 6 / Math.max(1, rowH - 2);
        a = (aspect - (n - 1) * seam) / n;
      }
      if (a <= CAP) return { n, a, seam };
    }
    return null;
  }

  // FLIP: cards that changed place glide there; new ones come in.
  function glide(row, before) {
    if (calm.matches) return;
    for (const c of row.children) {
      if (!before.has(c)) continue;
      const dx = before.get(c) - c.getBoundingClientRect().left;
      if (Math.abs(dx) >= 1) c.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 300, easing: MORPH });
    }
  }

  function undo(pv) {
    const snap = pv._undo.pop();
    if (!snap) return;
    const row = pv.querySelector('.xpp-row');
    const before = new Map([...row.children].map((c) => [c, c.getBoundingClientRect().left]));
    row.replaceChildren(...snap.map((e) => e.card));
    for (const e of snap) Object.assign(e.card, { _want: e.want, _aspect: e.aspect, _whole: e.whole });
    paint(pv, true);
    glide(row, before);
    for (const c of row.children) if (!before.has(c)) enter(c);
    const s = state.get(pv);
    if (pv.dataset.solo === '1' && s && s.att) delete s.att.dataset.xpp;
    reconcile(pv);
  }

  // ---------- X catches up ----------
  // X's post box has no way to reorder or replace a photo. So one worker at a time makes X's list match the
  // cards: it removes X's photos from the first that differs and adds the wanted ones back through the post box's
  // own file picker. Every photo X lets go of is kept first (its file, byte for byte), for Undo. A re-added
  // photo's description has to be added again.
  const kept = new WeakMap(); // post box -> Map(X's blob URL -> its file)
  const descOf = new WeakMap(); // post box -> Map(X's blob URL -> its description)

  // Descriptions travel with the photo. X keeps them in its page store; its own description editor saves one with
  // rweb/mediaUpload/UPDATE_MEDIA (read 2026-11-30), so a re-added photo gets its description back the same way.
  const stores = new WeakMap();
  function xStore(root) {
    if (stores.has(root)) return stores.get(root);
    let found = null;
    for (const el of [root, root.querySelector('[role="group"]')]) {
      const key = el && Object.keys(el).find((k) => k.startsWith('__reactFiber'));
      let f = key ? el[key] : null;
      for (let i = 0; f && i < 400 && !found; i++, f = f.return) {
        const p = f.memoizedProps;
        if (p && p.store && typeof p.store.dispatch === 'function' && typeof p.store.getState === 'function') found = p.store;
      }
      if (found) break;
    }
    if (found) stores.set(root, found);
    return found;
  }
  function describe(root, it, alt) {
    const store = xStore(root);
    if (!store || !it.media) return false;
    try {
      store.dispatch({ type: 'rweb/mediaUpload/UPDATE_MEDIA', payload: { id: it.id, mediaMetadata: { ...(it.media.mediaMetadata || {}), altText: alt } } });
      return true;
    } catch {
      return false;
    }
  }
  // The description a wanted photo should carry: its own, a fitted photo's original's, a panorama's on its first piece.
  const altFor = (want, descs) =>
    !want ? '' : want.key ? descs.get(want.key) || '' : want.fit ? altFor(want.fit.from, descs) : want.split && want.split.i === 0 ? altFor(want.split.from, descs) : '';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (ok, ms) => {
    for (let t = 0; t < ms / 50 && !ok(); t++) await sleep(50);
  };
  const asFile = async (it, k) => {
    if (it.file && !(it.media && it.media.source && it.media.source.edit)) return it.file; // the new build keeps the file itself (unedited)
    const blob = await (await fetch(it.src)).blob();
    const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
    return new File([blob], it.name || `photo-${k + 1}.${ext}`, { type: blob.type });
  };
  const countIn = (root) => {
    const a = attIn(root);
    return a ? tilesIn(a).length : 0;
  };
  // Through the post box's own file picker, as if picked there. Ours: the GIF-and-video check below lets it by.
  let selfAdd = 0;
  async function addFiles(root, files, n) {
    const input = root.querySelector('input[type="file"]');
    const dt = new DataTransfer();
    files.forEach((f) => dt.items.add(f));
    input.files = dt.files;
    selfAdd++;
    try {
      input.dispatchEvent(new Event('change', { bubbles: true }));
    } finally {
      selfAdd--;
    }
    await until(() => countIn(root) >= n, 8000);
  }

  async function readBack(root) {
    for (let t = 0; t < 80; t++) {
      const att = attIn(root);
      const items = att ? readAttachments(att) : null;
      if (items && items !== WAIT) return items;
      await sleep(50);
    }
    return null;
  }

  async function fileFor(want, store) {
    if (want.file) return want.file;
    if (want.key) return store.get(want.key) || null;
    if (want.fit) {
      const from = await fileFor(want.fit.from, store);
      want.file = from && (await padded(from, want.fit.a, want.fit.pad));
    } else if (want.split) {
      const from = await fileFor(want.split.from, store);
      want.file = from && (await slice(from, want.split));
    }
    return want.file || null;
  }

  // The new post box reorders on its own (read live 2026-12-19): Space or Enter on a tile picks it up, the arrow
  // keys move it, Space or Enter drops it, and its key handler takes the events this sends. Tiles are put in
  // place left to right, each one's landing checked; a tile that lands elsewhere ends it (false).
  const press = (el, key) => {
    for (const type of ['keydown', 'keyup']) el.dispatchEvent(new KeyboardEvent(type, { key, code: key === ' ' ? 'Space' : key, bubbles: true, cancelable: true }));
  };
  async function reorderNative(root, target) {
    const att = attIn(root);
    if (!att) return false;
    // the tiles are hidden (visibility), which no focus reaches: while this runs they're only out of sight
    att.dataset.xpp = 'move';
    const had = document.activeElement;
    try {
      return await reorderKeys(root, target);
    } finally {
      if (att.dataset.xpp === 'move') att.dataset.xpp = 'on';
      if (document.activeElement !== had) {
        if (had && had.isConnected && had !== document.body) had.focus({ preventScroll: true });
        else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      }
    }
  }
  // X redraws its tiles when one drops, so a tile is known by its id, not its node.
  const tileId = (li) => (li ? li.getAttribute('data-media-tile') : null);
  async function reorderKeys(root, target) {
    const at = (k) => {
      const a = attIn(root);
      return tileId(a ? tilesIn(a)[k] : null);
    };
    for (let k = 0; k < target.length; k++) {
      const now = await readBack(root);
      if (!now || now.length !== target.length) return false;
      const j = now.findIndex((it) => it.src === target[k].key);
      if (j < 0) return false;
      if (j === k) continue;
      const li = now[j].tile;
      const id = tileId(li);
      if (!id) return false;
      li.focus({ preventScroll: true });
      press(li, ' ');
      await sleep(80);
      for (let n = 0; n < j - k; n++) {
        press(li, 'ArrowLeft');
        await sleep(60);
      }
      press(li, ' ');
      await until(() => at(k) === id, 1500);
      if (at(k) !== id) {
        press(li, 'Escape');
        return false;
      }
      await sleep(120); // X's tiles glide into place
    }
    return true;
  }

  async function padded(file, aspect, pad) {
    const bmp = await createImageBitmap(file);
    const w = bmp.width;
    const h = bmp.height;
    const H = Math.ceil(w / aspect);
    const c = new OffscreenCanvas(w, H);
    const x = c.getContext('2d');
    x.fillStyle = pad;
    x.fillRect(0, 0, w, H);
    x.drawImage(bmp, 0, Math.round((H - h) / 2));
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const out = await c.convertToBlob({ type, quality: 0.92 });
    const ext = type === 'image/png' ? '.png' : '.jpg';
    const name = (file.name || `photo${ext}`).replace(/(\.\w+)?$/, (m) => `-fit${m || ext}`);
    return new File([out], name, { type });
  }

  async function slice(file, { x, w, name }) {
    const bmp = await createImageBitmap(file);
    const c = new OffscreenCanvas(w, bmp.height);
    c.getContext('2d').drawImage(bmp, x, 0, w, bmp.height, 0, 0, w, bmp.height);
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const out = await c.convertToBlob({ type, quality: 0.92 });
    return new File([out], name, { type });
  }

  async function reconcile(pv) {
    if (pv._running) {
      pv._again = true;
      return;
    }
    pv._running = true;
    pv.dataset.busy = '1';
    const slow = setTimeout(() => title(pv, 'Updating your post…'), 900);
    try {
      for (let i = 0; i < 6; i++) {
        pv._again = false;
        if ((await pass(pv)) && !pv._again) break;
      }
    } catch {
      /* the redraw below shows whatever X has */
    } finally {
      clearTimeout(slow);
      title(pv, TITLE);
      note(pv);
      pv._running = false;
      delete pv.dataset.busy;
      // a key move: X took focus to the post's text when it re-added the files; give it back to the card
      if (pv._focus && pv._focus.isConnected) pv._focus.focus({ preventScroll: true });
      pv._focus = null;
      schedule();
    }
  }

  // One round: true when X already matches the cards. Parked GIFs and videos aren't in X's list: they go in at
  // posting time (see hookPosting), so X only needs to match the rest.
  async function pass(pv) {
    const s = state.get(pv);
    const items = s && (await readBack(s.root));
    if (!items) return true;
    const root = s.root;
    const cards = [...pv.querySelector('.xpp-row').children].filter((c) => !c._want.parked);
    const target = cards.map((c) => c._want);
    const first = target.findIndex((w, k) => !items[k] || w.key !== items[k].src);
    if (first < 0) return true;
    let store = kept.get(root);
    if (!store) kept.set(root, (store = new Map()));
    let descs = descOf.get(root);
    if (!descs) descOf.set(root, (descs = new Map()));
    for (const it of items) if (it.alt) descs.set(it.src, it.alt);
    await Promise.all(items.slice(first).map(async (it, i) => {
      if (!store.has(it.src)) store.set(it.src, await asFile(it, first + i));
    }));
    const files = await Promise.all(target.slice(first).map((w) => fileFor(w, store)));
    if (files.some((f) => !f)) return true;
    // A plain move on the new build goes through X's own reorder: nothing is re-added, so ids, uploads and
    // descriptions stay. If X doesn't follow, the file picker below does it the long way.
    const plainMove = target.every((w) => w.key) && target.length === items.length && target.every((w) => items.some((it) => it.src === w.key));
    if (plainMove && isNew(root) && !pv._noNative) {
      if (await reorderNative(root, target)) {
        const now = await readBack(root);
        if (now) state.set(pv, { ...s, items: now });
        return false;
      }
      pv._noNative = true;
    }
    // the new build has no store to give a re-added photo its description back (describe): say so up front
    if (isNew(root) && items.slice(first).some((it) => it.described)) pv._note = 'Moved or fitted photos lose their descriptions: add them again.';
    const old = new Set(items.slice(first).map((it) => it.src));
    const motion = items.some((it) => it.kind !== 'photo') || files.some(isGV);
    if (first === 0 && !motion && items.length + files.length <= MAX) {
      // Everything changes: add first, then remove, so X's list never empties (an empty list makes X take down
      // its attachments block and put up a new one, and the post box jumps). Not with GIFs or videos: X would
      // count past its 4.
      await addFiles(root, files, items.length + files.length);
      const mid = await readBack(root);
      if (!mid) return false;
      for (const it of mid) if (old.has(it.src) && it.remove) it.remove();
      await until(() => countIn(root) <= first + files.length, 3000);
    } else {
      for (const it of items.slice(first)) if (it.remove) it.remove();
      await until(() => countIn(root) <= first, 3000);
      await addFiles(root, files, first + files.length);
    }
    const now = await readBack(root);
    if (!now || now.length !== first + files.length) return false;
    // Each wanted photo is now X's copy at its place. Cards still wanting it (not changed again meanwhile) say so,
    // and point at X's copy once it's decoded, so the swap can't blink. A photo drawn whole keeps showing its
    // original, from the kept file, ready for Undo.
    const all = [...pv.querySelector('.xpp-row').children];
    await Promise.all(target.slice(first).map(async (w, i) => {
      const it = now[first + i];
      store.set(it.src, files[i]);
      const alt = altFor(w, descs);
      if (alt) {
        descs.set(it.src, alt);
        if (!describe(root, it, alt)) pv._note = 'Moved or fitted photos lose their descriptions: add them again.';
      }
      const card = all.find((c) => c._want === w);
      if (!card) return;
      card._want = { key: it.src };
      const el = mediaOf(card);
      if (el.tagName === 'VIDEO') {
        if (el.src !== it.src) el.src = it.src;
        return;
      }
      const orig = w.fit ? await fileFor(w.fit.from, store) : null;
      const url = card._whole ? orig && URL.createObjectURL(orig) : it.src;
      if (!url || el.src === url) return;
      const pre = new Image();
      pre.src = url;
      try {
        await pre.decode();
        el.src = url;
        if (card._slice) {
          // a split piece: its own file now, so no more showing a slice of the whole
          for (const p of ['width', 'maxWidth', 'objectFit', 'marginLeft']) el.style[p] = '';
          card._slice = false;
        }
      } catch {
        /* keep what's shown */
      }
    }));
    state.set(pv, { ...s, items: now });
    return false;
  }

  // ---------- more than 4 GIFs and videos ----------
  // X's website takes 4 GIFs or videos in a post, but X itself takes more (posts sent another way carry 20). So
  // past the 4th, each one still goes up through X's own uploader, a few at a time, and is then set aside
  // ("parked") with the id X gave it, out of X's post box. When the post is sent, the full list of ids goes with
  // it in the row's order (hookPosting).
  const GV = 4;
  const isGV = (f) => !!f && (f.type === 'image/gif' || f.type.startsWith('video/'));
  const parkedOf = new WeakMap(); // post box -> [{ id, file, url, w, h, kind, name }]
  const orderOf = new WeakMap(); // post box -> the row's order to draw next (after a pick of many)
  const noteOf = new WeakMap(); // post box -> a note for the next draw
  const parking = new Set(); // post boxes mid-park
  const jobOf = new WeakMap(); // post box -> what's being added: { files, urls, st: 'wait' | 'up' | 'done' | 'fail' each, src: X's blob URL -> file }
  const mark = (root, src, st) => {
    const job = jobOf.get(root);
    const k = job && job.src.get(src);
    if (k == null) return;
    job.st[k] = st;
    schedule();
  };

  // While a pick of many goes up: one card per file in the order picked, each with its upload's progress (X's own
  // uploadProgress, 0 to 1), and a count of what's ready. X's tiles stay hidden under it.
  function drawJob(pv, job, items) {
    if (!pv.querySelector('.xpp-jrow')) {
      pv.innerHTML = '<div class="xpp-label" aria-live="polite"><span class="xpp-title"></span></div><div class="xpp-jrow"></div>';
      const row = pv.querySelector('.xpp-jrow');
      job.files.forEach((f, k) => {
        const card = document.createElement('div');
        card.className = 'xpp-jc';
        const video = f.type.startsWith('video/');
        const el = document.createElement(video ? 'video' : 'img');
        if (video) Object.assign(el, { muted: true, preload: 'metadata' });
        else el.alt = '';
        el.src = job.urls[k];
        const bar = document.createElement('i');
        bar.className = 'xpp-jbar';
        card.append(el, bar);
        row.append(card);
      });
    }
    const live = new Map((Array.isArray(items) ? items : []).map((it) => [it.src, it]));
    const srcOf = new Map([...job.src].map(([src, k]) => [k, src]));
    const cards = pv.querySelectorAll('.xpp-jc');
    let ready = 0;
    let failed = 0;
    job.st.forEach((st, k) => {
      if (st === 'done') ready++;
      if (st === 'fail') failed++;
      const card = cards[k];
      if (!card) return;
      const it = st === 'up' ? live.get(srcOf.get(k)) : null;
      const p = st === 'done' ? 1 : it && typeof it.uploadProgress === 'number' ? it.uploadProgress : 0;
      if (card.dataset.s !== st) card.dataset.s = st;
      card.style.setProperty('--p', String(Math.max(0, Math.min(1, p))));
    });
    const n = job.files.length;
    const t = pv.querySelector('.xpp-title');
    const text = `${ready} of ${n} uploaded` + (failed ? `, ${failed} failed` : '');
    if (t && t.textContent !== text) t.textContent = text;
  }
  const rootOfInput = (input) => boxOf(input); // on x.com the picker sits inside the toolbar, in a branch of its own

  // Whether files added to a post box are ours to take: more GIFs and videos than X's 4, in a single post.
  function takesMany(root, files) {
    if (!root || !singlePost(root) || parking.has(root) || !root.querySelector('input[type="file"]')) return false;
    // Both builds take it. The new box sends a post the same way (fetch to api.x.com/graphql/…/CreateTweet,
    // variables.media.media_entities of { media_id }, no tagged_users): six GIFs parked three and three posted
    // all six from it, live, 2026-12-20. Its count for a mixed pick of photos and GIFs is still its own
    // (2 photos and 6 GIFs picked together left 4, read 2026-12-19); GIFs and videos alone are what park counts.
    const att = attIn(root);
    const items = att ? readAttachments(att) : [];
    if (items === WAIT) return false; // still loading: X decides, as usual
    const held = items || [];
    if (held.length && !held[0].media) return false; // without X's props there are no upload ids to keep
    const parked = parkedOf.get(root) || [];
    const gv = held.filter((it) => it.kind !== 'photo').length + files.filter(isGV).length;
    if (gv <= GV) return false; // X takes it as usual
    if (held.length + parked.length + files.length > MAX) return false; // past X's 20: X says so
    return true;
  }

  // Picked with the post box's file picker.
  window.addEventListener(
    'change',
    (e) => {
      const input = e.target;
      if (selfAdd || !(input instanceof HTMLInputElement) || input.type !== 'file' || !input.files || !input.files.length) return;
      const root = rootOfInput(input);
      const files = [...input.files];
      if (!takesMany(root, files)) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      input.value = '';
      park(root, files);
    },
    true
  );

  // Dropped on the post box. X reads a drop itself (no file picker, read live 2026-12-01) and turns away more than
  // 4 GIFs or videos ("Please choose up to 4 photos, videos, or GIFs.") with nothing added.
  window.addEventListener(
    'drop',
    (e) => {
      const dt = e.dataTransfer;
      if (selfAdd || !dt || !dt.files || !dt.files.length || !(e.target instanceof Element)) return;
      const root = boxOf(e.target);
      const files = [...dt.files]; // now: the list empties once this returns
      if (!takesMany(root, files)) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      // X saw the drag come in: an empty drop where this one landed lets it go (it adds nothing, says nothing)
      try {
        e.target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: new DataTransfer(), clientX: e.clientX, clientY: e.clientY }));
      } catch {
        /* X keeps its drop look a moment longer */
      }
      park(root, files);
    },
    true
  );

  // Wait until X has finished uploading an attachment (its own promise, then its state), and return its id.
  async function uploaded(root, it) {
    if (it.uploadPromise) {
      try {
        await Promise.race([it.uploadPromise, sleep(120000)]);
      } catch {
        /* its state below says */
      }
    }
    for (let t = 0; t < 600; t++) {
      const now = (await readBack(root)) || [];
      const m = now.find((x) => x.src === it.src);
      if (!m || !m.media || m.uploadFailed) return null;
      if (m.uploadId && !m.uploading) return m.uploadId;
      await sleep(200);
    }
    return null;
  }

  // Take uploaded attachments out of X's post box and keep them (file, id) for the post.
  async function parkItems(root, items) {
    const store = parkedOf.get(root) || [];
    parkedOf.set(root, store);
    const out = [];
    for (const it of items) {
      const id = await uploaded(root, it);
      mark(root, it.src, id ? 'done' : 'fail');
      if (!id) continue;
      const file = await asFile(it);
      // src: X's blob URL it had, so the row can find it again
      const entry = { id, file, url: URL.createObjectURL(file), w: it.w, h: it.h, kind: it.kind, name: file.name, src: it.src };
      store.push(entry);
      out.push(entry);
      const now = (await readBack(root)) || [];
      const live = now.find((x) => x.src === it.src);
      if (live && live.remove) live.remove();
      const gone = () => {
        const a = attIn(root);
        const r = a ? readAttachments(a) : [];
        return Array.isArray(r) && !r.some((x) => x.src === it.src);
      };
      await until(gone, 3000);
    }
    return out;
  }

  // Many GIFs or videos picked at once (or added past 4): X takes what it can hold; the rest go up through it in
  // turns and are parked. The row then shows everything in the order picked, after what was there.
  async function park(root, files) {
    parking.add(root);
    const pv = [...root.querySelectorAll('.xpp')][0] || null;
    const row0 = pv && pv.querySelector('.xpp-row');
    const before = row0 ? [...row0.children].map((c) => c._want.parked || c._want.key) : [];
    const placed = new Map(); // file -> parked entry or X's blob URL
    // uploads through X take a while: from the first second, a card per file shows where it is (see drawJob)
    const job = { files, urls: files.map((f) => URL.createObjectURL(f)), st: files.map(() => 'wait'), src: new Map() };
    jobOf.set(root, job);
    const tick = setInterval(schedule, 400);
    schedule();
    const empty = !attIn(root);
    try {
      let pending = files.slice();
      for (let guard = 0; pending.length && guard < 40; guard++) {
        // an empty post box has nothing to read back (readBack would wait out X's mid-change grace for nothing)
        const held = guard === 0 && empty ? [] : (await readBack(root)) || [];
        const room = GV - held.filter((it) => it.kind !== 'photo').length;
        if (room <= 0) {
          // X's GIF and video slots are full: park those already uploaded, keeping one so X still has a post
          const gvs = held.filter((it) => it.kind !== 'photo');
          const keep = held.length > gvs.length ? 0 : 1;
          const moved = await parkItems(root, gvs.slice(0, gvs.length - keep));
          if (!moved.length) break;
          continue;
        }
        const batch = [];
        let g = 0;
        while (pending.length && (!isGV(pending[0]) || g < room)) {
          if (isGV(pending[0])) g++;
          batch.push(pending.shift());
        }
        const had = new Set(held.map((it) => it.src));
        await addFiles(root, batch, held.length + batch.length);
        const now = (await readBack(root)) || [];
        const fresh = now.filter((it) => !had.has(it.src));
        batch.forEach((f, i) => {
          if (!fresh[i]) return;
          placed.set(f, fresh[i].src);
          const k = files.indexOf(f);
          job.src.set(fresh[i].src, k);
          job.st[k] = 'up';
        });
        schedule();
        if (pending.some(isGV)) {
          // more to come: park this turn's GIFs and videos to free their slots
          const gvs = fresh.filter((it) => it.kind !== 'photo');
          const keep = now.length - gvs.length > 0 ? 0 : 1;
          await parkItems(root, gvs.slice(0, gvs.length - keep));
        }
      }
      // what stays in X's post box goes up too before the strip gives way to the row
      for (const it of (await readBack(root)) || []) {
        if (job.st[job.src.get(it.src)] === 'up') mark(root, it.src, (await uploaded(root, it)) ? 'done' : 'fail');
      }
    } finally {
      clearInterval(tick);
      jobOf.delete(root);
      setTimeout(() => job.urls.forEach((u) => URL.revokeObjectURL(u)), 4000);
      // the row's order: what was there, then the new ones as picked (anything parked on the way is found again
      // by the blob URL X had given it)
      const store = parkedOf.get(root) || [];
      const order = before.concat(files.map((f) => placed.get(f)).filter(Boolean)).map((v) => (typeof v === 'string' ? store.find((p) => p.src === v) || v : v));
      orderOf.set(root, order);
      const got = files.filter((f) => placed.has(f)).length;
      if (got < files.length) noteOf.set(root, `X took ${got} of the ${files.length}: add the rest again.`);
      parking.delete(root);
      schedule();
    }
  }

  // A parked card's remove: gone from the row and from what's sent.
  function unparkEntry(root, entry, card, pv) {
    const store = parkedOf.get(root) || [];
    const i = store.indexOf(entry);
    if (i >= 0) store.splice(i, 1);
    card.remove();
    pv._undo = [];
    paint(pv, true);
    schedule();
  }

  // Removing the last thing X holds while others are parked: a parked one goes into X's post box in its place.
  async function swapIn(pv, it) {
    const s = state.get(pv);
    const root = s.root;
    const store = parkedOf.get(root) || [];
    const entry = store.shift();
    if (!entry) return it.remove();
    parking.add(root);
    try {
      await addFiles(root, [entry.file], 2);
      it.remove();
      await until(() => countIn(root) <= 1, 3000);
      const now = (await readBack(root)) || [];
      const card = [...pv.querySelector('.xpp-row').children].find((c) => c._want.parked === entry);
      if (card && now[0]) card._want = { key: now[0].src };
    } finally {
      parking.delete(root);
      schedule();
    }
  }

  // When the post goes out, the media it carries are the row's, in the row's order, parked ones included. Only
  // when something is parked; otherwise X's own list already matches the row. The list is found wherever it sits
  // in the request (media_entities: [{ media_id }], or media_ids: [id]) and only when it holds this row's own
  // media, so a scheduled post or a draft gets the same. If a post goes out with no list this can find, it's
  // stopped and the row says why, rather than posting without the parked ones.
  function hookPosting() {
    const parkedRow = () =>
      [...document.querySelectorAll('.xpp')].find((p) => {
        const s = state.get(p);
        return s && (parkedOf.get(s.root) || []).length;
      });
    const lists = (o, out = [], depth = 0) => {
      if (!o || typeof o !== 'object' || depth > 10) return out;
      for (const [k, v] of Object.entries(o)) {
        if (Array.isArray(v) && (k === 'media_entities' || k === 'media_ids')) out.push({ holder: o, key: k });
        else if (v && typeof v === 'object') lists(v, out, depth + 1);
      }
      return out;
    };
    const isPost = (url) => /\/Create\w*(Tweet|Post)\b/.test(String(url || ''));
    const rewrite = (url, body) => {
      const pv = parkedRow();
      if (!pv || typeof body !== 'string') return null;
      let j;
      try {
        j = JSON.parse(body);
      } catch {
        return null;
      }
      const s = state.get(pv);
      const cards = [...pv.querySelector('.xpp-row').children];
      const idOfCard = (c) => {
        if (c._want.parked) return c._want.parked.id;
        const it = s.items.find((x) => x.src === c._want.key);
        return (it && it.uploadId) || null;
      };
      const ours = new Set(cards.filter((c) => !c._want.parked).map(idOfCard).filter(Boolean));
      let done = false;
      for (const { holder, key } of lists(j)) {
        const asIds = key === 'media_ids';
        const idOf = (e) => String(asIds ? e : e && e.media_id);
        if (!holder[key].some((e) => ours.has(idOf(e)))) continue; // some other list: not this post's
        const byId = new Map(holder[key].map((e) => [idOf(e), e]));
        const sample = asIds ? null : holder[key][0];
        const out = [];
        for (const c of cards) {
          const id = idOfCard(c);
          if (!id) continue;
          out.push(byId.has(id) ? byId.get(id) : asIds ? id : sample && 'tagged_users' in sample ? { media_id: id, tagged_users: [] } : { media_id: id });
          byId.delete(id);
        }
        for (const e of byId.values()) out.push(e); // anything X sends that the row doesn't know about still goes
        holder[key] = out;
        done = true;
      }
      if (done) return { body: JSON.stringify(j), root: s.root };
      if (!isPost(url)) return null;
      pv._note = "This post would go without the extra GIFs and videos (X changed how posts are sent). Remove some to post 4.";
      note(pv);
      return { block: true };
    };
    const sent = (root, ok) => {
      if (root && ok) parkedOf.delete(root);
    };
    const fetch0 = window.fetch;
    window.fetch = function (input, init) {
      const url = typeof input === 'string' ? input : input && input.url;
      const r = init && rewrite(url, init.body);
      if (!r) return fetch0.apply(this, arguments);
      if (r.block) return Promise.reject(new TypeError('Post Preview for X stopped this post: its extra GIFs and videos could not be added.'));
      const p = fetch0.call(this, input, { ...init, body: r.body });
      p.then((res) => sent(r.root, res.ok), () => {});
      return p;
    };
    const open0 = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) {
      this.__xppUrl = url;
      return open0.apply(this, arguments);
    };
    const send0 = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (body) {
      const r = rewrite(this.__xppUrl, body);
      if (!r) return send0.call(this, body);
      if (r.block) {
        setTimeout(() => {
          this.dispatchEvent(new Event('error'));
          this.dispatchEvent(new Event('loadend'));
        });
        return undefined;
      }
      this.addEventListener('loadend', () => sent(r.root, this.status >= 200 && this.status < 300));
      return send0.call(this, r.body);
    };
  }
  hookPosting();

  function run() {
    if (!document.body) return;
    applyTheme();
    // A thread holds one attachments block per post: each gets its own row.
    for (const att of allAtts()) {
      const root = composerOf(att);
      if (root) render(att, root);
    }
    for (const pv of document.querySelectorAll('.xpp')) {
      if (pv.dataset.busy || pv.dataset.drag) continue; // mid-change X may drop and rebuild its attachments block: hold the row
      const s = state.get(pv);
      if ((s && parking.has(s.root)) || (pv._job && parking.has(pv._job))) continue;
      const att = pv.nextElementSibling;
      // The row stays while X's tiles are there, even with the post box unfindable for a moment (the old build
      // takes its toolbar away while a post sends, and from a thread's post that isn't the active one): what's
      // parked has to be in the post that goes out.
      if (!isAtt(att) || att.closest('article')) {
        // the post box emptied (sent, or closed): nothing stays parked for the next post
        if (s && !attIn(s.root)) parkedOf.delete(s.root);
        pv.remove();
      }
    }
    for (const att of document.querySelectorAll('[data-xpp]')) {
      const prev = att.previousElementSibling;
      if (!prev || !prev.classList.contains('xpp')) delete att.dataset.xpp;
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
