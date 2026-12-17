@props([
    'items',
    'detailUrl',
    'priceBlock' => null,
    'priceProps' => [],
    'eyebrow' => null,
    'quantities' => [],
    'listUrl' => null,
    'listLabel' => 'View your list',
    'addAction' => 'add',
    'addLabel' => 'Add to list',
    'detailLabel' => 'Details',
    'photoDir' => 'images/items',
    'dates' => false,
    'days' => null,
    'firstDay' => '',
    'lastDay' => '',
    'today' => null,
])

{{-- Props:
     'items': the same collection the cards render, in card order
     'detailUrl': fn ($item): string, the item's own page
     'priceBlock': Blade component name shared with the card, rendered as <x-{priceBlock} :item /> plus priceProps; null to skip
     'priceProps': extra props for the price block, the same ones the card passes (for example ['days' => $days])
     'eyebrow': fn ($item): ?string, the category label above the name
     'quantities': [item id => count already on the list]
     'listUrl': the cart / quote / order page; the shortcut shows once the list has something
     'addAction': Livewire method taking the item id; it must dispatch the window event passed to initLightbox()
     'photoDir': {slug}.webp (1200x900) and {slug}-480.webp
     'dates': the event-dates popover: needs $firstDay/$lastDay wire properties and resetDates() --}}

{{-- The catalog lightbox. lightbox.js shows one item at a time and keeps ?item={slug} in the address; sheet.js opens and closes it.
     Below lg a bottom sheet with one scroll region; from lg photo and details side by side.
     Articles are display: contents, so their photo and details can land in different grid areas around the shared pills.
     Skill: catalog-lightbox (its docs/contract.md lists every data- attribute). --}}
@php
    $isTour = $items->count() > 1;
    $units = array_sum($quantities);
    $datesLabel = $days === null ? 'Pick your dates' : "Dates: {$days} ".Str::plural('day', $days);
    $glyph = 'pointer-events-auto relative flex size-11 cursor-pointer items-center justify-center rounded-full bg-white/90 text-brand shadow-md ring-1 ring-gray-200 backdrop-blur-sm hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand active:scale-95 active:bg-gray-100 motion-safe:transition-transform';
    $photo = fn ($item, $suffix = '') => "{$photoDir}/{$item->slug}{$suffix}.webp";
@endphp
<dialog
    id="item-lightbox"
    data-sheet
    data-lightbox
    wire:ignore.self
    tabindex="-1"
    aria-labelledby="item-lightbox-title"
    class="lightbox fixed inset-x-0 top-auto bottom-0 m-0 max-h-[94dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-white p-0 text-ink shadow-xl backdrop:bg-ink/50 open:grid focus:outline-none lg:inset-0 lg:m-auto lg:h-fit lg:max-h-[85dvh] lg:w-[calc(100%-4rem)] lg:max-w-5xl lg:rounded-2xl"
>
    <p data-lightbox-announce wire:ignore role="status" aria-live="polite" class="sr-only"></p>

    {{-- Below lg the top bar is the sheet's handle: drag it, or the content from its top, down to close. The close button hangs over the photo's corner. --}}
    <div data-lightbox-grab class="relative z-10 flex h-5 touch-none items-start justify-center [grid-area:close] select-none lg:absolute lg:top-2 lg:right-2 lg:z-10 lg:h-auto lg:touch-auto">
        <span aria-hidden="true" class="mt-2 h-1.5 w-10 rounded-full bg-gray-300 lg:hidden"></span>
        <button type="button" data-sheet-close aria-label="Close" class="absolute top-1 right-1 flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full text-gray-700 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand active:bg-gray-200 lg:static lg:bg-white">
            <span class="flex size-9 items-center justify-center rounded-full bg-white/90 shadow-md ring-1 ring-gray-200 backdrop-blur-sm lg:size-8 lg:bg-gray-100 lg:shadow-none lg:ring-0">
                <x-icon name="x" class="size-5" />
            </span>
        </button>
    </div>

    <div data-sheet-body class="flex min-h-0 flex-col overflow-y-auto overscroll-contain [grid-area:scroll] lg:contents">
        @foreach ($items as $item)
            <article wire:key="lightbox-item-{{ $item->id }}" data-lightbox-item="{{ $item->slug }}" hidden class="contents">
                <div data-lightbox-photo class="relative order-1 flex shrink-0 touch-pan-y items-center justify-center overflow-hidden bg-white select-none lg:min-h-0 lg:[grid-area:photo] {{ $isTour ? 'cursor-grab active:cursor-grabbing' : '' }}">
                    <div data-lightbox-track class="relative w-full will-change-transform">
                        @if (is_file(public_path($photo($item))))
                            <img src="{{ asset($photo($item)) }}" srcset="{{ asset($photo($item, '-480')) }} 480w, {{ asset($photo($item)) }} 1200w" sizes="(min-width: 1024px) 640px, 100vw" width="1200" height="900" alt="" loading="lazy" decoding="async" draggable="false" class="pointer-events-none block aspect-4/3 h-auto max-h-[50dvh] w-full object-contain lg:max-h-[calc(85dvh-5rem)]">
                        @else
                            {{-- Replace with the site's placeholder or drawing for items without a photo --}}
                            <div class="aspect-4/3 w-full bg-gray-100"></div>
                        @endif
                    </div>

                    {{-- Shortcuts that stay put while the photo slides: the list, once something is on it, and the dates --}}
                    @if (($listUrl && $units > 0) || $dates)
                        <div class="pointer-events-none absolute top-3 left-3 flex gap-2">
                            @if ($listUrl && $units > 0)
                                <a href="{{ $listUrl }}" class="{{ $glyph }}">
                                    <x-icon name="document" class="size-5" />
                                    <span class="sr-only">{{ $listLabel }}</span>
                                    <span aria-hidden="true" class="absolute -top-1 -right-1 min-w-5 rounded-full bg-brand px-1 text-center text-xs leading-5 font-semibold text-white tabular-nums">{{ $units > 999 ? '999+' : $units }}</span>
                                </a>
                            @endif
                            @if ($dates)
                                <button type="button" popovertarget="lightbox-dates" data-lightbox-dates-open aria-label="{{ $datesLabel }}" class="{{ $glyph }}">
                                    <x-icon name="calendar" class="size-5" />
                                    @if ($days !== null)
                                        <span aria-hidden="true" class="absolute -top-1 -right-1 min-w-5 rounded-full bg-brand px-1 text-center text-xs leading-5 font-semibold text-white tabular-nums">{{ $days > 99 ? '99+' : $days }}</span>
                                    @endif
                                </button>
                            @endif
                        </div>
                    @endif

                    @if ($isTour)
                        <div class="pointer-events-none absolute bottom-3 left-3 flex gap-2 lg:inset-x-3 lg:top-1/2 lg:bottom-auto lg:-translate-y-1/2 lg:justify-between">
                            @foreach ([-1 => ['chevron-left', 'Previous item'], 1 => ['chevron-right', 'Next item']] as $direction => [$icon, $label])
                                <button type="button" data-lightbox-step="{{ $direction }}" aria-label="{{ $label }}" class="pointer-events-auto flex size-12 cursor-pointer items-center justify-center rounded-full bg-white/90 text-brand shadow-md ring-1 ring-gray-200 backdrop-blur-sm hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand active:scale-95 active:bg-gray-100 motion-safe:transition-transform">
                                    <x-icon :name="$icon" class="size-6" />
                                </button>
                            @endforeach
                        </div>
                        <p aria-hidden="true" class="pointer-events-none absolute right-3 bottom-3 rounded-full bg-ink/75 px-2.5 py-1 text-xs font-semibold text-white tabular-nums backdrop-blur-sm">{{ $loop->iteration }} / {{ $loop->count }}</p>
                    @endif
                </div>

                <div data-lightbox-fade class="order-3 flex min-w-0 shrink-0 flex-col px-4 pb-4 sm:px-6 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:p-6 lg:[grid-area:details]">
                    <div class="flex min-w-0 flex-col gap-1 lg:pr-12">
                        @if ($eyebrow && ($label = $eyebrow($item)))
                            <p class="text-xs font-semibold tracking-wide text-gray-600 uppercase">{{ $label }}</p>
                        @endif
                        <div class="flex items-center justify-between gap-3 leading-tight">
                            <h2 data-lightbox-title class="min-w-0 text-[clamp(1.375rem,1.2rem+0.8vw,1.875rem)] font-semibold text-balance text-brand">{{ $item->name }}</h2>
                            @if ($onList = $quantities[$item->id] ?? 0)
                                <p class="shrink-0 rounded-md bg-brand/10 px-2 py-1 text-[clamp(0.6875rem,0.6rem+0.4vw,0.9375rem)] whitespace-nowrap tabular-nums">{{ number_format($onList) }} on your list</p>
                            @endif
                        </div>
                    </div>
                    @if ($priceBlock)
                        {{-- Blade only spreads a bag named $attributes onto a component tag; the dialog itself takes no attributes --}}
                        @php $attributes = new Illuminate\View\ComponentAttributeBag($priceProps); @endphp
                        <x-dynamic-component :component="$priceBlock" :item="$item" {{ $attributes }} />
                    @endif
                    <p class="mt-3 min-w-0 text-gray-700">{{ $item->description }}</p>
                </div>
            </article>
        @endforeach

        @if ($isTour)
            <div role="group" aria-label="Items on this page" data-lightbox-pills class="lightbox-pills order-2 flex shrink-0 items-center gap-2 overflow-x-auto overscroll-x-contain px-4 py-3 select-none sm:px-6 lg:border-t lg:border-gray-200 lg:[grid-area:pills]">
                @foreach ($items as $item)
                    <button type="button" wire:key="lightbox-pill-{{ $item->id }}" data-lightbox-pill="{{ $item->slug }}" class="lightbox-pill">
                        @if (is_file(public_path($photo($item, '-480'))))
                            <img src="{{ asset($photo($item, '-480')) }}" width="28" height="28" alt="" draggable="false" loading="lazy" decoding="async" class="size-7 shrink-0 rounded-full bg-white object-cover">
                        @else
                            <span aria-hidden="true" class="size-7 shrink-0 rounded-full bg-gray-200"></span>
                        @endif
                        <span>{{ $item->name }}</span>
                    </button>
                @endforeach
            </div>
        @endif
    </div>

    @if ($dates)
        {{-- The dates, in a popover centred over everything, so the item stays open underneath --}}
        <div id="lightbox-dates" popover data-lightbox-dates wire:ignore.self aria-labelledby="lightbox-dates-heading" class="fixed inset-0 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl bg-white p-5 text-ink shadow-2xl ring-1 ring-gray-200 backdrop:bg-ink/40 sm:w-[28rem]">
            <div class="flex items-baseline justify-between gap-3">
                <h2 id="lightbox-dates-heading" class="text-lg font-semibold">When do you need it?</h2>
                <p aria-live="polite" class="text-sm text-gray-600">{{ $days === null ? 'No dates yet' : $days.' '.Str::plural('day', $days) }}</p>
            </div>
            <div class="mt-4 grid gap-4 sm:grid-cols-2 sm:gap-3">
                @foreach (['firstDay' => ['From', $today], 'lastDay' => ['Until', $firstDay > $today ? $firstDay : $today]] as $field => [$label, $min])
                    <div class="flex min-w-0 flex-col gap-1.5">
                        <label for="lightbox-{{ $field }}" class="text-sm font-medium">{{ $label }}</label>
                        <input type="date" id="lightbox-{{ $field }}" min="{{ $min }}" wire:model.live.debounce.400ms="{{ $field }}" aria-invalid="{{ $errors->has($field) ? 'true' : 'false' }}" @error($field) aria-describedby="lightbox-{{ $field }}-error" @enderror class="field">
                        @error($field)
                            <p id="lightbox-{{ $field }}-error" class="text-sm font-medium text-red-700">{{ $message }}</p>
                        @enderror
                    </div>
                @endforeach
            </div>
            <div class="mt-5 flex items-center justify-between gap-3">
                @if ($firstDay !== '' || $lastDay !== '')
                    <button type="button" wire:click="resetDates" class="btn-quiet"><x-icon name="undo" /> Reset</button>
                @else
                    <span></span>
                @endif
                <button type="button" popovertarget="lightbox-dates" popovertargetaction="hide" class="btn-action px-6">Done</button>
            </div>
        </div>
    @endif

    <div class="flex flex-col gap-2 border-t border-gray-200 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] [grid-area:footer] sm:px-6 lg:border-l">
        <p data-lightbox-status wire:ignore role="status" aria-live="polite" class="text-sm font-medium text-green-800"></p>
        @foreach ($items as $item)
            <div wire:key="lightbox-action-{{ $item->id }}" data-lightbox-action="{{ $item->slug }}" data-lightbox-fade hidden class="flex flex-row-reverse items-center gap-4 lg:flex-col lg:gap-2">
                <button type="button" wire:click="{{ $addAction }}({{ $item->id }})" wire:loading.attr="disabled" wire:target="{{ $addAction }}({{ $item->id }})" class="btn-action min-w-0 flex-1 lg:w-full lg:flex-none">
                    <x-icon name="plus" />
                    {{ $addLabel }}<span class="sr-only">: {{ $item->name }}</span>
                </button>
                <a href="{{ $detailUrl($item) }}" class="link shrink-0">{{ $detailLabel }}</a>
            </div>
        @endforeach
    </div>
</dialog>
