# Photo Preview for X

X's post box crops every photo you attach to the same tile. This Chrome extension shows the post as it will look instead: attach 2 to 20 photos and they appear in the post box at their real shape, size and crop, and you can drag them into a new order. [taylor.fyi/x-preview](https://taylor.fyi/x-preview/)

![X's post box today (two cropped tiles) next to the same seven photos with Photo Preview (a whole sunset)](docs/preview.jpg)

- The real layout, built on the sizing rule X's website uses (ported from its web client in `src/carousel.js`) and checked against 28 live posts: tall photos stand up to 124.446% of the column's width, wide ones crop at 1.17647, and a row with room to spare peeks at the next photo.
- Drag photos into any order, or move one with Shift and the arrow keys. X's post box can't reorder photos on its own.
- Edit and remove on each photo when you hover it: the same ones X's post box gives you.
- Follows X's light, dim and dark themes. See-through PNGs show the page behind them, as they will once posted.

One photo keeps X's own tile, since X lays out a single photo differently. Videos and GIFs aren't previewed yet, and the phone apps aren't measured.

## Privacy

It reads the photos you attach in X's post box, on your computer. It asks Chrome for no permissions, stores nothing and sends nothing anywhere. It changes your post only when you remove or drag a photo, and then through X's own controls. Details in [PRIVACY.md](PRIVACY.md).

## Install

1. Download [photo-preview-for-x.zip](https://taylor.fyi/x-preview/photo-preview-for-x.zip) and unzip it.
2. In Chrome, open `chrome://extensions`, turn on Developer mode, click **Load unpacked**, and pick the unzipped folder.
3. Open [x.com](https://x.com) and attach 2 or more photos to a post.

## Install from source

Load this folder unpacked the same way (step 2). There's no build step.

## Develop

- `npm test` checks the sizing against real posts. `npm run e2e` loads the extension in Chromium against a mock x.com post box (grid and strip layouts, X's attachment list, its file picker) and saves screenshots to `.shots/`. The e2e run needs [Playwright](https://playwright.dev) installed globally.
- `npm run zip` packs the extension for the Chrome Web Store. `npm run icons` redraws the icons.
- After a change, reload the extension at `chrome://extensions` and refresh x.com: open tabs keep the old script.

## How it fits together

- `src/carousel.js`: X's carousel sizing, ported line for line from its web client. Aspect ratios in, the row's height and each photo's box out.
- `src/preview.js`: runs in the page (MAIN world) so it can read X's list of attachments from React's props: their posting order, ids, and X's own Edit and remove for each. Without those props it falls back to the page (X's tiles in reading order, their own buttons). It hides X's tiles, draws the row in their place, and reorders by removing photos from the first one that moved and adding them back through the post box's file picker, using X's own copies of the files.
- `src/preview.css`: the row as X draws it: 1px edges, 8px corners, 4px gaps, and X's own trick of a padding-bottom share so the row follows the column's width.
- `site/`: the page at taylor.fyi/x-preview, with the live sort-the-sunset demo. `store/`: the Chrome Web Store listing and images.

## License

MIT

X is a trademark of X Corp. This extension is not made or endorsed by X Corp.
