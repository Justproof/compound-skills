# Design: layout, overlays, motion, tuning

Breakpoints are Tailwind 4 defaults: base, `sm` 640px, `lg` 1024px. Built mobile first, with min-width queries only.

## Shell (`.lightbox` grid in `lightbox.css`)

```
base: a bottom sheet (inset-x-0 bottom-0, w-full, max-h-[94dvh], rounded-t-2xl)
  columns: minmax(0,1fr)        rows: auto minmax(0,1fr) auto
  areas:   "close" "scroll" "footer"
    close  = 20px grab bar with a 6×40px handle. The close button (48px target, 36px disc) hangs at top-1 right-1 over the photo
    scroll = [data-sheet-body]: photo (order 1), pills (order 2), details (order 3)
    footer = status line, then [details link | add button], padded max(env(safe-area-inset-bottom), .75rem)

lg+: centred (inset-0 m-auto h-fit, w-[calc(100%-4rem)] max-w-5xl, max-h-[85dvh], rounded-2xl)
  columns: minmax(0,3fr) minmax(0,2fr)    rows: minmax(0,1fr) auto
  areas:   "photo details" "pills footer"
    [data-sheet-body] turns into display:contents; the details column scrolls on its own; the close button sits top right
```

## On the photo

- **Top left:** 44px `bg-white/90` discs with blur. The list shortcut (`document` + count badge) shows only when the list has something. The dates button (`calendar` + day-count badge) shows only with the dates module. Both stay put while the photo slides.
- **Arrows:** 48px. Bottom left below `lg`, 8px apart. From `lg` they sit at the left and right edges, mid-height.
- **Bottom right:** a `n / count` chip, `aria-hidden`.
- **The photo:** `object-contain` (never cropped), `max-h-[50dvh]` below `lg`, `max-h-[calc(85dvh-5rem)]` from `lg`.
- **With one item:** no pills, arrows or counter. A swipe rubber-bands.

## Details

- Eyebrow: the category, `text-xs uppercase tracking-wide text-gray-600`.
- Name: `clamp(1.375rem, 1.2rem+0.8vw, 1.875rem)`, `text-balance text-brand`.
- "N on your list" beside the name, at **half the name's size** (`clamp(0.6875rem, 0.6rem+0.4vw, 0.9375rem)`), `whitespace-nowrap`, on a tinted chip. Shown only when N > 0.
- The shared price block.
- Description.

## Footer

- Below `lg`, one row: the details link, then the add button taking the remaining width (`flex-row-reverse`, add first in DOM order).
- From `lg`: a full-width add button with the link under it.
- The add button's label carries `<span class="sr-only">: {name}</span>`.

## Pills

- A nowrap row with `gap-2`, `overflow-x-auto overscroll-x-contain`, a hidden scrollbar and faded edges (`mask-image`).
- Each pill has a 28px round thumbnail from `-480.webp` (`loading="lazy"`, `alt=""`) and the full name. No ellipsis.
- The active pill is filled `bg-brand text-white` with `aria-current="true"`.
- A mouse can grab and throw the row. Scrolling the row never changes the item.

## Motion (all skipped under `prefers-reduced-motion`)

| What | How |
| ---- | --- |
| Open, below `lg` | Rises from `translateY(100%)`, 420ms, `cubic-bezier(0.32, 0.72, 0, 1)` (iOS's sheet curve) |
| Open, from `lg` | Settles from opacity 0 and scale .97, 220ms |
| Backdrop | Dims over 300ms. During a pull its opacity is `1 - --sheet-pull` |
| Item change | Details and action crossfade in 150ms. A tapped change slides the photo 48px in from its side over 260ms. A swiped one is already in place |
| Swipe | The photo follows the finger with both neighbours peeking 24px away. Release past ¼ width, or on a flick, commits (160 to 320ms, scaled by speed). Otherwise it springs back in 300ms |
| Pull | The sheet follows the finger, with a rubber band upward. Release past `min(⅓ height, 200px)`, or on a flick past 24px, slides it away. Otherwise it springs back in 380ms |
| Close / Esc | Slide the sheet away below `lg`. Back, Forward and a backdrop tap close at once |

## Tuning (top of `lightbox.js`)

| Constant | Value | Meaning |
| -------- | ----- | ------- |
| `axisLock` | 8px | How far a finger moves before the gesture picks an axis |
| `photoGap` | 24px | The space between the sliding photo and its neighbour |
| `flickSpeed` | 0.4 px/ms | A release faster than this finishes the gesture on its own |
| `sheetEasing` | `cubic-bezier(0.32, 0.72, 0, 1)` | Rise and spring back |
| rubber band | `(1 - 1/(d·0.55/dim + 1))·dim` | Resistance past an edge |

## Accessibility

- Native `showModal()`: the page behind is inert and Esc works. `html.sheet-open` stops the page scrolling.
- Opening focuses the dialog (`tabindex="-1"`), so its label (the active heading) is read first. Close is the next tab stop.
- Every close path returns focus to the photo link that opened it.
- A polite status announces "{name}, {n} of {count}" on change. The add confirmation is a second polite status inside the dialog.
- The arrow keys step only when focus is not in a text field and no modifier key is held.
- Every `hover:` has an `active:` and a `focus-visible:` twin. Targets are 48px, except the two 44px photo discs.
- Nothing works by hover alone. Everything works by touch alone.

## Non-goals (keep out unless the site asks)

- A price chip on the photo (the price would show twice), a quantity stepper, specs or photo zoom. The detail page keeps those, one tap away through the details link.
- Analytics events. If the site has GA, add `lightbox_open` and an add-source parameter (Strouderosa's menu lightbox has them).
