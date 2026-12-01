// On a phone the extension can't be installed, so the button copies the page's link to open on a computer.
(() => {
  const b = document.querySelector('.button.phone');
  if (!b) return;
  const label = b.textContent;
  let timer = 0;
  b.addEventListener('click', async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(b.dataset.url);
      b.textContent = 'Link copied';
    } catch {
      b.textContent = 'taylor.fyi/post-preview-for-x'; // no clipboard: show the link to type instead
    }
    timer = setTimeout(() => (b.textContent = label), 2400);
  });
})();
