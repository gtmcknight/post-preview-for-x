# Chrome Web Store listing: Photo Preview for X 1.0.0

Upload: `photo-preview-for-x-1.0.0.zip` (repo root). Images: `store/1.png` to `4.png` (1280x800, in that order), `store/tile.png` (440x280 small promo tile). Icon comes from the zip (128x128).

## Store listing

**Name** (from the manifest): Photo Preview for X

**Summary** (from the manifest, 118 characters): See how 2 to 20 photos will really show in your post, edit or remove them in place, and drag them into a new order.

**Category:** Social & Communication (or Social, whichever the dashboard lists)

**Language:** English

**Description:**

```
The post box crops every picture you attach to the same small tile, so you can't see what a multi-image post will look like until it's out. Photo Preview shows you first: attach 2 to 20 images and they appear in the post box at their real shape, size and crop, laid out the way the website will show them.

What it does:
- Shows the real layout, built on the same sizing rule the website uses and checked against live posts: tall images, wide ones, and the row that peeks at the next.
- Lets you drag them into any order, or move one with Shift and the arrow keys. The post box can't reorder on its own. Moved images are added back in the new order, so add their descriptions again.
- Puts Edit and remove on each one when you hover it, the same ones X gives you.
- Follows the light, dim and dark themes. See-through PNGs show the page behind them, as they will once posted.

No permissions, no account, nothing sent anywhere. It runs only on x.com and twitter.com, and only changes your post when you remove or drag something.

A single picture keeps the post box's own tile, since it's laid out differently. Videos and GIFs aren't previewed yet.

Not affiliated with X Corp. X is a trademark of X Corp., which doesn't make or endorse this extension.
```

## Privacy practices

**Single purpose:**

```
Shows how the photos attached in X's post box will look once posted, and lets you edit, remove and reorder them there.
```

**Permission justification:** the extension requests no permissions. If the dashboard asks about host access (the content script runs on x.com and twitter.com):

```
The content script runs only on x.com and twitter.com, where it draws the photo preview inside the post box. It reads the photos you attached in that post box and nothing else.
```

**Remote code:** No. All code ships in the package.

**Data usage:** tick none. It collects and sends nothing; it stores nothing.

**Certifications:** tick all three (no selling data, no unrelated use, no creditworthiness use).

**Privacy policy URL:** not required when no data is collected. If the dashboard insists, it needs a page first (a taylor.fyi path, his call).
