# Post Preview for 𝕏

𝕏's post box crops every photo you attach to the same small tile, so you can't see a post until it's out. This Chrome extension shows it first: attach 2 to 20 photos, GIFs or videos and they appear in the post box at their real shape, size and crop, ready to arrange. [taylor.fyi/post-preview-for-x](https://taylor.fyi/post-preview-for-x/)

![𝕏's post box today (two cropped tiles) next to the same seven photos with Post Preview (a whole sunset)](docs/preview.jpg)

- The real layout: tall photos, wide ones, and the row that peeks at the next, by the sizing rule from 𝕏's own web client, checked against 28 live posts.
- Drag into any order, or move one with Shift and the arrow keys. 𝕏's post box can't reorder on its own.
- Fit: a photo 𝕏 would crop says how much gets cut off, and Fit shows all of it on 𝕏's widest card, padded in its own edge colour. Fit all does every one.
- Split: a panorama becomes big pieces that line up as you swipe, the gap between cards skipped so the horizon runs straight.
- More than 4 GIFs or videos: 𝕏's website stops at 4. This posts up to 20, in your order.
  - Off on 𝕏's new post box (rolling out December 2026) until its media count rule is read: it sends a post the same way, but a pick of photos and GIFs together stops at 4. There, drag to reorder goes through 𝕏's own reorder: nothing is re-uploaded.
- Undo steps back through every move, fit and split. Descriptions stay with their photos throughout.
- Edit and remove on each photo, the same ones 𝕏 gives you. Follows 𝕏's light, dim and dark themes.

A single photo keeps 𝕏's own tile, unless it's a panorama, which gets Split. The phone apps aren't measured.

## Privacy

It reads what you attach in 𝕏's post box, on your computer. It asks Chrome for no permissions, stores nothing and sends nothing anywhere. It changes your post only when you ask, and only through 𝕏's own post box. Details in [PRIVACY.md](PRIVACY.md).

## Install

Add it from the [Chrome Web Store](https://chromewebstore.google.com/detail/post-preview-for-%F0%9D%95%8F/ikdbklgoggoopcefeldbpljoncbeklek), then open [x.com](https://x.com) and attach 2 or more photos to a post.

## Install from source

In Chrome, open `chrome://extensions`, turn on Developer mode, click **Load unpacked**, and pick this folder. There's no build step.

## Develop

- `npm test` checks the sizing against real posts.
- `npm run e2e` loads the extension in Chromium against a mock of 𝕏's post box (its attachment list, file picker, uploader, description store and Post button) and saves screenshots to `.shots/`. It needs [Playwright](https://playwright.dev) installed globally.
  - Both builds of the post box are mocked: the old one (data-testids, role=group tiles) and the new one (`data-composer`, `li[data-media-tile]` tiles, 𝕏's own keyboard reorder). `XPP_INJECT=1 npm run e2e` runs on Playwright's headless shell with the files added by hand, for when its full Chromium isn't installed.
- `npm run zip` packs the extension for the Chrome Web Store. `npm run icons` redraws the icons.
- After a change, reload the extension at `chrome://extensions` and refresh x.com: open tabs keep the old script.

## How it fits together

- `src/carousel.js`: 𝕏's carousel sizing, ported line for line from its web client. Aspect ratios in, the row's height and each photo's box out.
- `src/preview.js`: runs in the page (MAIN world) so it can read 𝕏's attachment list from React's props: order, upload ids, descriptions, and 𝕏's own Edit and remove for each. It hides 𝕏's tiles and draws the row in their place.
  - Two builds of the post box (December 2026): the old one marks its parts with data-testids and holds the media list in one component's props; the new one (`data-composer`) marks nothing, each `li[data-media-tile]` tile carries its own `mediaItem` and `onRemove`, and the post box is the nearest block holding the textarea and the file picker. Both are read into the same item shape.
  - The row is the source of truth. One worker makes 𝕏's list match it, removing and re-adding files through the post box's own file picker: a move, Fit's padded copy, Split's pieces. Descriptions go back through 𝕏's own store.
  - Past 4 GIFs or videos, each extra one goes up through 𝕏's uploader and is set aside with its id. When the post is sent, its media list is rewritten to the row's, in the row's order.
- `src/preview.css`: the row as 𝕏 draws it: 1px edges, 8px corners, 4px gaps.
- `site/`: the page at taylor.fyi/post-preview-for-x. `store/`: the Chrome Web Store listing and images.

## License

MIT

X is a trademark of X Corp. This extension is not made or endorsed by X Corp.
