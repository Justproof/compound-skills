# Contract: what the page provides, and the attributes the script reads

`assets/js/lightbox.js` knows nothing about the site. It finds everything through `data-` attributes, and it hears adds through one window event. If you keep both, the script needs no edits.

## The host page must provide

1. **A server-rendered list of items.** Each item needs a unique, URL-safe `slug`, a `name`, a short `description` and a detail-page URL. The lightbox gets the **same collection** the cards render, in card order. It never runs a second query.
2. **Photos at fixed paths:** `{photoDir}/{slug}.webp` at 1200×900 (4:3) and `{slug}-480.webp`. `scripts/make-item-photo.sh` makes both from any picture. Any item without a photo needs a placeholder. Swap the grey box in the component for the site's drawing, if it has one.
3. **An add action:** a Livewire method (default `add(int $id)`) that dispatches a window event with `detail: { message, count }`. Pass the event's name to `initLightbox({ addedEvent: '…' })`. The default is `item-added`. The lightbox shows `message` in its own status line for 6 seconds.
4. **Livewire 4**, if the list re-renders on the server. The script registers its morph hooks only when Livewire starts, so a static page needs no change.
5. **Tailwind 4**, with theme colours `brand` and `ink`, and the component classes `btn-action`, `btn-quiet`, `link` and `field`. Rename them in the component and CSS to the site's own.
6. **Icons:** `<x-icon name>` with `x`, `chevron-left`, `chevron-right`, `plus`, `expand` (the card's disc), plus `document`, `calendar` and `undo` if the list shortcut and the dates popover are used. Stroke paths, 24px viewBox:

   | Key | Path |
   | --- | ---- |
   | `expand` | `M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5` |
   | `calendar` | `M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z` |
   | `document` | `M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.6a1 1 0 01.7.3l5.4 5.4a1 1 0 01.3.7V19a2 2 0 01-2 2z` |

## The card

The photo and the name get **two separate links** to the same URL, at least 8px apart:

```blade
<a href="{{ route('items.show', $item) }}" data-lightbox-open="{{ $item->slug }}" aria-haspopup="dialog" aria-label="View {{ $item->name }}"
   class="relative mx-auto block w-full max-w-64 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand active:opacity-80">
    {{-- the card photo --}}
    <span class="absolute right-1 bottom-1 flex size-8 items-center justify-center rounded-full bg-white text-brand shadow-sm ring-1 ring-gray-200" aria-hidden="true">
        <x-icon name="expand" class="size-4" />
    </span>
</a>
<a href="{{ route('items.show', $item) }}" class="group flex flex-col gap-3 ...">
    <h2>{{ $item->name }}</h2>
    <p>{{ $item->description }}</p>
</a>
<x-price-block :item="$item" ... />   {{-- the SAME component the lightbox renders --}}
```

Render the lightbox once, after the list, only when it has items:

```blade
@if ($items->isNotEmpty())
    <x-item-lightbox :items="$items" :detail-url="fn ($i) => route('items.show', $i)" price-block="price-block" :price-props="['days' => $days]"
        :eyebrow="fn ($i) => $i->category->name" :quantities="$quantities" :list-url="route('cart')" add-label="Add to cart" />
@endif
```

## Attributes

| Attribute | On | Role |
| --------- | -- | ---- |
| `data-lightbox-open="{slug}"` | the card's photo `<a href>` | A plain primary click opens the modal. Modifier and middle clicks, and visits without JavaScript, follow the link |
| `data-lightbox` + `data-sheet` + `wire:ignore.self` | the `<dialog>` | Lets both scripts find it, and stops Livewire from removing `open` |
| `aria-labelledby="{id}"` | the `<dialog>` | The script moves this id onto the active item's heading |
| `data-lightbox-item="{slug}"` | one `<article class="contents" hidden>` per item | `display: contents`, so the photo and details land in different grid areas |
| `data-lightbox-action="{slug}"` | one footer block per item | That item's add button, shown with its article |
| `data-lightbox-photo` | the photo frame (`touch-pan-y`) | Where swipes start. A gesture starting on a button or link inside does not swipe |
| `data-lightbox-track` | the element inside the frame that slides | Gets `translate3d` and the neighbours' peek clones |
| `data-lightbox-title` | each item's heading | Gets the dialog's label id while active |
| `data-lightbox-fade` | the details and the action | Crossfades over 150ms on change |
| `data-lightbox-pills` / `data-lightbox-pill="{slug}"` | the pill row / each pill `<button>` | Jump to an item. The active pill gets `aria-current="true"` |
| `data-lightbox-step="-1"` / `"1"` | the arrow buttons | Previous or next, wrapping. Their twin in the new item takes focus |
| `data-lightbox-grab` | the top bar | The pull-to-close handle below `lg`. A mouse can drag it too |
| `data-lightbox-status` + `wire:ignore` | the footer status line | Add confirmation, cleared after 6s or when the item changes |
| `data-lightbox-announce` + `wire:ignore` | an sr-only `role="status"` | "{name}, {n} of {count}" |
| `data-lightbox-dates` / `data-lightbox-dates-open` | the dates popover / its button | Optional. The popover is closed along with the lightbox |
| `data-sheet-body` | the scroll region | `openSheet()` resets its scroll. A pull only starts once it is at the top |
| `data-sheet-close` | the close button | Slides away below `lg`. Closes at once from `lg` or under reduced motion |
| `data-toast` | the site's page toast | Hidden by CSS while the lightbox is open |

## URL and history

- Opening from a card pushes one entry: `?item={slug}` (other query parameters are kept), with a token in `history.state`. Pills, arrows, swipes and keys **replace** that entry.
- Every close on an entry this page pushed calls `history.back()` once, so the item never lingers in the address. Back closes the modal.
- Loading `?item={slug}` (or the old form `#item-{slug}`) opens that item. Closing it drops the parameter with `replaceState` and scrolls its card into view.
- An unknown slug, or one filtered out of the list, opens nothing and is dropped.
- The server reads `?item=` for link previews (`assets/share-meta.blade.php`, `assets/ItemShareImage.php.stub`). Keep `<link rel="canonical">` on the bare list URL.
