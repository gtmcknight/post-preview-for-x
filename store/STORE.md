# Chrome Web Store listing: Post Preview for 𝕏

Upload: `post-preview-for-x-<version>.zip` from `npm run zip` (repo root). Submitted 2026-11-30 as item ikdbklgoggoopcefeldbpljoncbeklek. Images: `store/1.png` to `4.png` (1280x800, in that order), `store/tile.png` (440x280 small promo tile). Icon comes from the zip (128x128).

## Store listing (1.1.0, submitted for review 2026-12-02)

**Name** (from the manifest): Post Preview for 𝕏

**Summary** (from the manifest, 121 characters): See how 𝕏 (Twitter) will crop your photos before you post: fit or split them, drag into any order, post more than 4 GIFs.

**Category:** Social & Communication (or Social, whichever the dashboard lists)

**Language:** English

**Description:**

```
See how 𝕏 (Twitter) will crop your photos before you post.

𝕏's post box crops every picture you attach to the same small tile, so you can't see what a multi-image post will look like until it's out. Post Preview shows you first: attach 2 to 20 images, GIFs or videos and they appear in the post box at their real shape, size and crop, laid out the way x.com will show them.

What it does:
- Shows the real layout, built on the same sizing rule the website uses and checked against live posts: tall images, wide ones, and the row that peeks at the next.
- Fit: a picture that would be cropped says how much, and Fit shows all of it on the widest card, padded in its own edge colour.
- Split: a panorama becomes big pieces that line up as you swipe across them.
- Drag into any order, or move one with Shift and the arrow keys. Descriptions stay with their pictures.
- Undo steps back through every move, fit and split.
- More than 4 GIFs or videos: the website stops at 4; this takes them all, picked or dragged in, shows each one uploading, and posts them in your order.
- Edit and remove on each one when you hover it, the same ones 𝕏 gives you.
- Follows the light, dim and dark themes.

No permissions, no account, nothing collected. It runs only on x.com, and changes your post only when you ask it to.

Not affiliated with X Corp. X is a trademark of X Corp., which doesn't make or endorse this extension.
```

**What changed in 1.2.0** (zipped 2026-12-20, not yet submitted): works in 𝕏's new post box (`data-composer`, no data-testids, `li[data-media-tile]` tiles), which 1.1.0 drew nothing in; there a plain reorder goes through 𝕏's own keyboard reorder (no re-upload), and more than 4 GIFs or videos is off there: the new box sends a post the same way (media_entities, read 2026-12-20 with the request blocked), but how it counts a mixed pick of photos and GIFs is unread. The old post box is unchanged, except that the row now stays while a post sends. The listing text still says "post more than 4 GIFs": true on the old box only.

**What changed in 1.1.0:** more than 4 GIFs or videos can be dragged in from the desktop as well as picked; while they go up, a card per file shows its upload progress and a count ("9 of 15 uploaded"); no wait before the first upload on an empty post box. Listing: "𝕏 (Twitter)" in the summary and first line.

1.0.0 (submitted 2026-11-30) had the summary "See your post as 𝕏 will show it: fit or split photos 𝕏 would crop, drag into any order, and post more than 4 GIFs or videos." and the description without the first line.

## Privacy practices

**Single purpose:**

```
Shows how the photos, GIFs and videos attached in X's post box will look once posted, and lets you arrange them there before posting: reorder, fit, split, edit, remove, and attach more than 4 GIFs or videos.
```

**Permission justification:** the extension requests no permissions. If the dashboard asks about host access (the content script runs on x.com):

```
The content script runs only on x.com, where it draws the photo preview inside the post box. It reads what you attached in that post box and nothing else, and when you post more than 4 GIFs or videos it adds their upload ids to that post, in your order.
```

**Remote code:** No. All code ships in the package.

**Data usage:** tick none. It collects and sends nothing; it stores nothing.

**Certifications:** tick all three (no selling data, no unrelated use, no creditworthiness use).

**Privacy policy URL:** not required when no data is collected. If the dashboard insists, it needs a page first (a taylor.fyi path, his call).
