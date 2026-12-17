# Gotchas

Each of these cost time on the rentals build (rentals.pcdrama.com, December 2026). Where the fix is in the assets, it's named so it won't be "cleaned up" by mistake.

## Layering and state

- **A modal `<dialog>` covers the page toast.** It sits in the top layer, above every z-index. So the lightbox shows the add message in its own `data-lightbox-status` line, and `lightbox.css` hides `[data-toast]` while it is open. Otherwise the shopper sees nothing, or a screen reader hears the message twice.
- **A Livewire morph resets client state.** The server's markup has every article `hidden`, no `aria-current` and no title id. The `morph.updating` hook copies the live values onto `toEl` before the morph, so nothing flickers. The `morphed` hook re-shows the open item, or closes the modal if a filter removed it.
- **`wire:ignore.self` on the dialog** keeps its `open` attribute through a morph. Its children still morph, which is what keeps prices current. Don't widen it to `wire:ignore`, or the prices freeze.
- **`wire:loading.attr="disabled"` drops focus out of the dialog,** because a disabled button can't hold focus. `keepFocusThroughLoading()` hands focus back once the button is enabled again.
- **Prices must come from one component,** shared by the card and the panel. Copy-pasted markup drifts within a week.

## Gestures

- **A drag that ends over a button presses it.** A capture-phase click listener swallows the next click for 400ms after any swipe, pull or pill drag.
- **Pull-to-close needs touch events, not pointer events.** Only a non-passive `touchmove` can `preventDefault` a scroll once the gesture turns out to be a pull. Pointer events are used only for a mouse dragging the grab bar.
- **Pick an axis first.** Wait 8px (`axisLock`) before choosing between a horizontal swipe and a vertical scroll or pull. A vertical drag on the photo has to scroll the sheet.
- **`setPointerCapture` throws when the pointer has already lifted.** `capture()` wraps it in `try`.
- **`scrollIntoView` on a pill also scrolls the sheet.** `scrollPillIntoView()` scrolls the row by hand, to an absolute target, so a second call during a smooth scroll doesn't land short.
- **Never put `touch-action: none` on the dialog.** That kills vertical scroll and pinch zoom. The photo gets `pan-y`, the grab bar `none`, and nothing else.

## URLs and previews

- **Link-preview crawlers never see the hash.** `#item-x` previewed as the plain catalog. The item lives in `?item=` so the server can set OG tags. The old hash form still opens client-side.
- **Write the address with `pushState`/`replaceState` only.** Setting `location.hash` adds history entries and jumps the scroll.

## Safari on iPhone

- **It ignores `min` on date inputs.** Clamp past dates on the server (see `modules.md`) instead of showing an error the shopper can't avoid.
- **It sizes a date field to its content and leaves an empty one blank.** `.field[type='date']` in `lightbox.css` uses `appearance-none` and gives `::-webkit-date-and-time-value` a min-height.

## Livewire timing

- **`wire:show` applies a few milliseconds after `$nextTick`.** Code that measures a just-shown panel polls `offsetParent` on `requestAnimationFrame`, up to 10 frames (see the calendar glide in `modules.md`).

## Tests

- **Every price renders twice,** in the card and then in the panel. Use `assertSeeInOrder` with the card first, or scope to `data-lightbox-item`. A future "card A's price before card B's name" assertion breaks, because the panels come after all the cards.
- **There is no browser test package.** Gestures, history and the morph re-sync are checked by hand with the checklist in `SKILL.md`. Don't claim them as tested.

## Sizing check

- `scripts/mobile-check.js` reports everything under 48px. The two 44px photo-overlay discs (list and dates) are a deliberate exception: they float over the photo with 8px gaps. Everything else (close, arrows, pills, add) is 48px.
