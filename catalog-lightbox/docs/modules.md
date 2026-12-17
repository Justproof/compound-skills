# Optional modules for date-priced catalogs (rentals, bookings, hire)

Skip this file for a shop or a menu. Use it when the price depends on a start and end date.

## 1. The dates popover in the lightbox

Pass `:dates="true"` with `:days`, `first-day`, `last-day` and `today`. The page component needs public `$firstDay`/`$lastDay` strings and a `resetDates()` method.

- The popover is a native `popover`, centred over a dim backdrop and kept inside the dialog with `wire:ignore.self`.
- Its fields use `wire:model.live.debounce.400ms`, so the open item reprices as the dates change, without closing.
- The `calendar` disc on the photo shows the day count.

## 2. Clamp past dates on the server

Safari on iPhone ignores `min`, so the server moves a past day up to today. Rentals keeps this in an abstract `EventDatesComponent`:

```php
public function updatedFirstDay(): void
{
    if ($this->isPast($this->firstDay)) {
        $this->firstDay = today()->toDateString();
    }
    $this->datesChanged();
}
// updatedLastDay: the same for lastDay

public function mount(): void
{
    // Saved dates can slip into the past: an event still under way starts today, one that is over is forgotten
    if ($this->isPast($this->firstDay) || $this->isPast($this->lastDay)) {
        if ($this->isPast($this->lastDay)) {
            $this->firstDay = $this->lastDay = '';
        } else {
            $this->firstDay = today()->toDateString();
        }
    }
}

private function isPast(string $date): bool
{
    return CarbonImmutable::hasFormat($date, 'Y-m-d') && $date < today()->toDateString();
}
```

Show a date error only for a field that has been filled in. Test it: set `firstDay` to yesterday, then assert it equals today.

## 3. A dates form that fits a phone's first screen

- The heading row holds the title, a Reset icon button (`max-sm:sr-only` label, `max-sm:min-h-10 max-sm:min-w-10`) and a rental-length pill (`aria-live="polite"`, sr-only "Rental length:").
- The grid is `grid-cols-2`. Search spans both columns, From and Until sit side by side even at 360px, and the calendar toggle spans both. From `lg` the columns are `minmax(0,1fr) 11rem 11rem auto`.
- The hero tightens on phones: the heading uses `clamp(1.5rem, 1.1rem+1.8vw, 2.75rem)`, the lead `text-[0.9375rem] leading-snug`, and the gaps drop to `gap-2`/`gap-3` below `sm`.

## 4. Glide to an inline calendar

The calendar stays inline, not a popup. iOS already pops its own picker from the date fields, a tapped day visibly fills From above it, and the lightbox and dates popups already crowd a phone. A bottom sheet becomes the better shape only if the calendar grows past one screen.

The toggle (Alpine, `wire:show="calendarOpen"` on `#availability`) carries `scroll-mt-3`:

```js
$wire.calendarOpen = ! $wire.calendarOpen;
const panel = document.getElementById('availability');
const reveal = (tries) => panel.offsetParent
    ? panel.getBoundingClientRect().bottom > window.innerHeight && $el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    : tries > 0 && requestAnimationFrame(() => reveal(tries - 1));
if ($wire.calendarOpen) requestAnimationFrame(() => reveal(10));
```

It scrolls only when the calendar's bottom would land below the fold. The polling is there because `wire:show` applies after `$nextTick` (see `gotchas.md`).
