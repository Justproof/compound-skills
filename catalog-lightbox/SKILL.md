---
name: catalog-lightbox
description: Add the catalog lightbox to any category-driven website (product catalog, rental inventory, restaurant menu, service list). A tap on a card's photo opens the item enlarged in a native <dialog>. It becomes a bottom sheet on phones that rises, follows a pull and flicks away. Pills, arrows, a finger-following swipe and the arrow keys step between items. Add-to-list confirms in place. Each open item gets a ?item= URL that Back closes and that previews the item in iMessage, Slack and social apps. Ships the working JS, CSS, Blade component, image scripts and tests from rentals.pcdrama.com. Use when building or redesigning a catalog, menu, shop or category grid, or when the user says "lightbox", "quick view", "product modal", "open items in a popup", "swipe between products", "catalog-lightbox", or wants per-item link previews on a list page.
---

# Catalog Lightbox

A shopper can look over, compare and add every item without leaving the list page. That's the outcome. Everything below exists to get it onto a new site in hours instead of rebuilding it.

The source build is **rentals.pcdrama.com**, commits `e1b931d` to `c85cf87`. Its PRD, with every decision and why it was made, is `tasks/prd-equipment-lightbox.md` in that project. An earlier variant, which this one replaces, is Strouderosa's menu lightbox.

## What's here

| Path | Port as |
| ---- | ------- |
| `assets/js/lightbox.js` | **Copy unchanged.** It reads only `data-lightbox-*` attributes. `initLightbox({ addedEvent })` names the site's add event |
| `assets/js/sheet.js` | **Copy** unless the site already has a dialog helper with `openSheet()`, outside-tap closing and focus return |
| `assets/lightbox.css` | **Copy** after Tailwind. Rename `brand`, `ink` and `.field` to the site's tokens |
| `assets/views/item-lightbox.blade.php` | **Copy to `resources/views/components/`, then adapt** labels, colours, the placeholder, and drop modules the site doesn't use |
| `assets/views/share-meta.blade.php`, `assets/ItemShareImage.php.stub` | **Adapt:** link-preview tags, plus the model and page snippet that reads `?item=` |
| `assets/tests/CatalogLightboxTest.php` | **Adapt:** six feature tests with placeholder names |
| `scripts/make-item-photo.sh` | Makes `{slug}.webp` (1200×900) and `{slug}-480.webp` from any picture, without cropping |
| `scripts/make-share-images.sh` | Makes `og/{slug}.jpg` (1200×630) for every photo, plus `og/default.jpg` |
| `scripts/mobile-check.js` | Paste into the console with the dialog open. It lists targets under 48px and any sideways overflow |
| `docs/contract.md` | What the page must provide, the card markup, every attribute, and the URL and history rules. **Read it before editing markup** |
| `docs/design.md` | Grid areas, overlays, motion timings, tuning constants and accessibility |
| `docs/gotchas.md` | What broke on the source build, and which code exists because of it. **Read it before "simplifying" anything** |
| `docs/modules.md` | Optional extras for date-priced catalogs: the dates popover, the past-date clamp, a phone-fit dates form and the calendar glide |

## Workflow

### 1. Research, then ask only what the code can't answer

Read the project's CLAUDE.md, `.ai/rules`, the list page, its card markup, the add action, the toast, the icon component and the Tailwind theme. Then settle these four answers. Ask the user only about the ones the code leaves open, in a single round:

1. **What is an item called,** and what does adding do? "Add to cart", "Add to order", "Add to quote". That sets `addLabel`, the list shortcut's label and `listUrl`.
2. **Which window event does the add action dispatch,** with a `message`? If none, add a `$this->dispatch('item-added', message: …, count: …)` to the action.
3. **Is the price date-based?** If yes, pull in `docs/modules.md`. If not, leave `dates` off.
4. **Is the page Livewire 4, plain Blade or static?** On a static page, drop the `wire:` attributes from the component. The script needs no change.

The rentals defaults go unasked: photo opens and name navigates; step through the cards on screen in order, wrapping; brand colours, not a mockup's; the bottom sheet below `lg`.

### 2. Port, in this order, with tests green after each step

1. **One price component.** If the card's price markup is inline, extract it into a component first. The card and the lightbox must render prices through the same component. The existing tests pass unchanged before the lightbox exists.
2. **Split the card link** into a photo link and a name link, with the `expand` disc (`docs/contract.md`, "The card").
3. **Copy the scripts and CSS.** In `app.js`:
   ```js
   import { initSheets } from './sheet';
   import { initLightbox } from './lightbox';
   initSheets();
   initLightbox({ addedEvent: 'cart-updated' });
   ```
   Put `data-toast` on the page toast.
4. **Render `<x-item-lightbox>`** once, after the list, when it isn't empty. Pass the collection the cards use.
5. **Photos and previews.** Run `make-item-photo.sh` for any item missing a photo, then `make-share-images.sh`. Add `shareImage()`, the `?item=` read in `render()` and `share-meta` in the head. Canonical stays on the bare URL.
6. **Tests.** Adapt `CatalogLightboxTest.php` and run it with the site's narrowest test command. Run Pint if PHP changed.
7. **Optional modules** from `docs/modules.md`, each with its own test.

### 3. Verify in a real browser

The gestures, history and morph re-sync have no automated test, so this pass is the test. Use Claude in Chrome at 360, 640, 1024 and 1280px, then a real iPhone. Run `scripts/mobile-check.js` with the dialog open at each width.

- [ ] The photo opens the lightbox. Cmd-click opens the detail page in a new tab. The name link navigates.
- [ ] Network: no extra photo requests before the first open.
- [ ] Every item is reachable by pill. The arrows wrap at both ends. Left and Right keys step, except in a text field.
- [ ] A slow swipe under ¼ width springs back, and a flick commits. A vertical drag on the photo scrolls the sheet.
- [ ] Below `lg`, a pull on the grab bar, or on content scrolled to the top, past ⅓ closes it. A short pull springs back. Close and Esc slide it away.
- [ ] Add twice: the status line says so, "2 on your list" appears beside the name and on the card, the lightbox stays open, and the page toast is hidden.
- [ ] The prices in the lightbox match the card's. With dates, changing them in the popover reprices the open item.
- [ ] Open, step twice, then Back: the lightbox closes and the URL is as before. A pasted `?item=slug` opens that item, and closing it drops the parameter.
- [ ] `curl -s 'https://{site}/?item={slug}' | rg 'og:(image|title|url)'` shows the item's tags once it is live.
- [ ] Reduced motion: nothing slides, rises or crossfades.
- [ ] No sideways scroll at 360px or at 200% text zoom.

Report what was verified and what was not, for example "swipe checked in touch emulation, not yet on a phone".

### 4. Feed it back

The skill's `assets/` folder is the master copy. When a port turns up a bug or a better approach:

1. Fix it in this skill's `assets/` first, then copy it to the site.
2. Add the lesson to `docs/gotchas.md`, naming the code that exists because of it.
3. Add the site to the list below, then commit and push the compound-skills repo.

## Sites using it

| Site | Item noun | Modules | Notes |
| ---- | --------- | ------- | ----- |
| rentals.pcdrama.com | equipment, "Add to quote" | dates popover, past-date clamp, phone dates form, calendar glide | Source build. `equipment-lightbox.blade.php`, `<x-rate-block>` |
