import { openSheet } from './sheet';

/**
 * The catalog lightbox: one dialog, one <article data-lightbox-item> per listed item, one shown at a time.
 *
 * sheet.js opens and closes it (focus return, outside tap, scroll lock). This file picks the item, keeps
 * ?item={slug} in the address (so a shared link's preview can show that item), and puts the open item back after a Livewire morph. Only the add button talks
 * to the server. Listeners sit on the document because Livewire can add or remove the dialog.
 */

// Marks history entries this page load pushed, so Back closes only what we opened
const token = Math.random().toString(36).slice(2);
// Gesture tuning, in px and px/ms: how far a finger moves before a direction is chosen, the space between photos
// while one slides past the next, and the flick speed that finishes a swipe or a pull on its own
const axisLock = 8;
const photoGap = 24;
const flickSpeed = 0.4;
// The curve iOS sheets settle on
const sheetEasing = 'cubic-bezier(0.32, 0.72, 0, 1)';

let activeSlug = null;
let owned = false;
let closingFromHistory = false;
let statusTimer = null;
let photoDrag = null;
let pull = null;
let pillDrag = null;
let pillGlide = 0;
let swallowClicksUntil = 0;

const lightbox = () => document.querySelector('dialog[data-lightbox]');
const slugs = (dialog) => [...dialog.querySelectorAll('[data-lightbox-item]')].map((item) => item.dataset.lightboxItem);
const part = (dialog, name, slug) => dialog.querySelector(`[data-lightbox-${name}="${CSS.escape(slug)}"]`);
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isSheet = () => !window.matchMedia('(min-width: 1024px)').matches;
// ?item= is read by the server for link previews. #item- is the older form, still opened from old links.
const itemParam = 'item';

function pageUrl() {
    const params = new URLSearchParams(window.location.search);
    params.delete(itemParam);
    const query = params.toString();

    return window.location.pathname + (query ? `?${query}` : '');
}

function itemUrl(slug) {
    const params = new URLSearchParams(window.location.search);
    params.set(itemParam, slug);

    return `${window.location.pathname}?${params}`;
}
const currentState = () => (history.state && typeof history.state === 'object' ? history.state : {});

function slugFromAddress() {
    const fromQuery = new URLSearchParams(window.location.search).get(itemParam);
    if (fromQuery) return fromQuery;

    const match = window.location.hash.match(/^#item-(.+)$/);

    return match ? decodeURIComponent(match[1]) : null;
}

function dropItem() {
    const { lightbox: _, ...state } = currentState();
    history.replaceState(state, '', pageUrl());
}

function setStatus(dialog, message) {
    const status = dialog?.querySelector('[data-lightbox-status]');
    clearTimeout(statusTimer);
    if (!status) return;

    status.textContent = message;
    if (message) statusTimer = setTimeout(() => (status.textContent = ''), 6000);
}

function scrollPillIntoView(dialog, slug, behavior) {
    const pill = part(dialog, 'pill', slug);
    if (!pill) return;

    // By hand, because scrollIntoView would also move the vertical scroll region. An absolute target
    // replaces a smooth scroll still under way, where a relative one would land short.
    const row = pill.parentElement;
    const margin = 16;
    const left = pill.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
    const right = left + pill.offsetWidth;
    const target = left - margin < row.scrollLeft ? left - margin : right + margin > row.scrollLeft + row.clientWidth ? right + margin - row.clientWidth : null;

    if (target !== null)
        row.scrollTo({
            left: Math.max(0, target),
            behavior: reducedMotion() ? 'auto' : behavior,
        });
}

/**
 * Shows one item and marks its pill. Safe to repeat: the side effects of a change only run when the item changes.
 */
function show(dialog, slug, { direction = 0, swiped = false } = {}) {
    const previous = activeSlug;
    const focused = document.activeElement;
    const focusWasInItem = focused?.closest?.('[data-lightbox-item], [data-lightbox-action]');

    activeSlug = slug;

    dialog.querySelectorAll('[data-lightbox-item], [data-lightbox-action]').forEach((element) => {
        element.hidden = (element.dataset.lightboxItem ?? element.dataset.lightboxAction) !== slug;
    });
    dialog.querySelectorAll('[data-lightbox-title]').forEach((heading) => {
        if (heading.closest('[data-lightbox-item]').dataset.lightboxItem === slug) {
            heading.id = dialog.getAttribute('aria-labelledby');
        } else {
            heading.removeAttribute('id');
        }
    });
    dialog.querySelectorAll('[data-lightbox-pill]').forEach((pill) => {
        if (pill.dataset.lightboxPill === slug) {
            pill.setAttribute('aria-current', 'true');
        } else {
            pill.removeAttribute('aria-current');
        }
    });

    if (!previous || previous === slug) return;

    setStatus(dialog, '');

    const list = slugs(dialog);
    const name = part(dialog, 'item', slug).querySelector('[data-lightbox-title]').textContent.trim();
    dialog.querySelector('[data-lightbox-announce]').textContent = `${name}, ${list.indexOf(slug) + 1} of ${list.length}`;

    if (!reducedMotion()) {
        const item = part(dialog, 'item', slug);
        const fade = [{ opacity: 0 }, { opacity: 1 }];

        [...item.querySelectorAll('[data-lightbox-fade]'), part(dialog, 'action', slug)].forEach((element) =>
            element?.animate(fade, { duration: 150, easing: 'ease-out' }),
        );

        // A swiped photo is already in place. Otherwise it slides in from the side it came from.
        if (!swiped) {
            item.querySelector('[data-lightbox-track]')?.animate(
                direction
                    ? [
                          {
                              opacity: 0,
                              transform: `translateX(${direction * 48}px)`,
                          },
                          { opacity: 1, transform: 'none' },
                      ]
                    : fade,
                {
                    duration: direction ? 260 : 150,
                    easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
                },
            );
        }
    }

    // The button that was pressed is now hidden: hand focus to its twin in the new item
    if (focusWasInItem) {
        const step = focused.dataset.lightboxStep;
        const twin = step && part(dialog, 'item', slug).querySelector(`[data-lightbox-step="${step}"]`);
        (twin ?? dialog).focus({ preventScroll: true });
    }

    scrollPillIntoView(dialog, slug, 'smooth');
}

function open(dialog, slug, opener, { push }) {
    if (push) {
        history.pushState({ ...currentState(), lightbox: token }, '', itemUrl(slug));
        owned = true;
    }

    show(dialog, slug);
    openSheet(dialog, opener);
    dialog.focus({ preventScroll: true });
    scrollPillIntoView(dialog, slug, 'auto');
}

function select(dialog, slug, options = {}) {
    if (!dialog?.open || slug === activeSlug || !part(dialog, 'item', slug)) return;

    if (!options.direction) {
        const list = slugs(dialog);
        options = {
            ...options,
            direction: Math.sign(list.indexOf(slug) - list.indexOf(activeSlug)),
        };
    }

    history.replaceState(history.state, '', itemUrl(slug));
    show(dialog, slug, options);
}

function neighbour(dialog, direction) {
    const list = slugs(dialog);

    return list.length < 2 ? null : list[(list.indexOf(activeSlug) + direction + list.length) % list.length];
}

function step(dialog, direction, options = {}) {
    const slug = dialog?.open && neighbour(dialog, direction);

    if (slug) select(dialog, slug, { ...options, direction });
}

/**
 * Runs once the dialog has closed, however that happened. An entry this page pushed is stepped back over,
 * so the item never lingers in the address; a shared link or reload only loses its item.
 */
function afterClose(dialog) {
    const slug = activeSlug;

    activeSlug = null;
    setStatus(dialog, '');
    hideDates(dialog);

    if (closingFromHistory) {
        closingFromHistory = false;
    } else if (owned && currentState().lightbox === token) {
        history.back();
    } else if (slugFromAddress() !== null) {
        dropItem();
        document.querySelector(`[data-lightbox-open="${CSS.escape(slug ?? '')}"]`)?.scrollIntoView({ block: 'nearest' });
    }

    owned = false;
}

function closeFromHistory(dialog) {
    if (!dialog?.open) return;

    closingFromHistory = true;
    dialog.close();
}

/**
 * One reader of the address for page load, Back and Forward.
 */
function syncFromUrl() {
    const dialog = lightbox();
    const slug = slugFromAddress();

    if (slug === null) {
        closeFromHistory(dialog);
        return;
    }

    if (!dialog || !part(dialog, 'item', slug)) {
        dropItem();
        closeFromHistory(dialog);
        return;
    }

    owned = currentState().lightbox === token;

    if (dialog.open) {
        show(dialog, slug);
    } else {
        open(dialog, slug, document.querySelector(`[data-lightbox-open="${CSS.escape(slug)}"]`), { push: false });
    }
}

/**
 * A morph puts back the server's markup, where every item is hidden. The incoming element takes the live state
 * first so nothing flickers, then the list is checked: the open item may have been filtered away.
 */
function registerLivewireHooks() {
    window.Livewire.hook('morph.updating', ({ el, toEl }) => {
        if (!activeSlug || el.nodeType !== 1) return;

        if (el.matches('[data-lightbox-item], [data-lightbox-action]')) {
            toEl.hidden = el.hidden;
        } else if (el.matches('[data-lightbox-pill]')) {
            if (el.hasAttribute('aria-current')) {
                toEl.setAttribute('aria-current', 'true');
            } else {
                toEl.removeAttribute('aria-current');
            }
        } else if (el.matches('[data-lightbox-title]') && el.id) {
            toEl.id = el.id;
        }
    });

    window.Livewire.hook('morphed', () => {
        if (!activeSlug) return;

        const dialog = lightbox();

        if (!dialog) {
            // The list emptied underneath: the dialog went with it, so tidy up after it by hand
            document.documentElement.classList.remove('sheet-open');
            afterClose(null);
        } else if (!part(dialog, 'item', activeSlug)) {
            dialog.close();
        } else {
            show(dialog, activeSlug);
        }
    });
}

/**
 * wire:loading disables the add button while it saves, and a disabled button drops focus out of the dialog.
 * Hands focus back once the button wakes up, unless the visitor has moved on.
 */
function keepFocusThroughLoading(button) {
    const startedAt = performance.now();
    let wasDisabled = false;

    const restore = () => {
        const waited = performance.now() - startedAt;
        if (!button.isConnected || !button.closest('dialog[data-lightbox]')?.open || waited > 15000 || (!wasDisabled && waited > 1000)) return;

        wasDisabled ||= button.disabled;
        if (!wasDisabled || button.disabled) {
            requestAnimationFrame(restore);
            return;
        }
        if (document.activeElement === document.body && !button.closest('[hidden]')) button.focus({ preventScroll: true });
    };

    requestAnimationFrame(restore);
}

/**
 * A finger's recent positions, for the speed it is moving at when it lifts.
 */
function tracker(position) {
    const samples = [{ t: performance.now(), position }];

    return {
        add(position) {
            const now = performance.now();
            samples.push({ t: now, position });
            while (samples.length > 2 && now - samples[0].t > 100) samples.shift();
        },
        velocity() {
            const first = samples[0];
            const last = samples.at(-1);

            return last.t - first.t > 0 ? (last.position - first.position) / (last.t - first.t) : 0;
        },
    };
}

// Past an edge the content follows less and less of the finger, the way iOS does
const rubberBand = (distance, dimension) => Math.sign(distance) * (1 - 1 / ((Math.abs(distance) * 0.55) / dimension + 1)) * dimension;

// A pointer can lift before the drag claims it, and then capture throws
function capture(element, pointerId) {
    try {
        element.setPointerCapture(pointerId);
    } catch {
        // The drag still works while the pointer stays over the element
    }
}

function swallowNextClick() {
    swallowClicksUntil = performance.now() + 400;
}

/**
 * The photo follows the finger (or a mouse drag), with its neighbours' photos waiting either side, and lets go
 * onto the next item once it has travelled a quarter of the way or been flicked.
 */
function initPhotoSwipe() {
    const addPeek = (dialog, track, slug, side) => {
        const source = part(dialog, 'item', slug)?.querySelector('[data-lightbox-track]');
        if (!source) return;

        const peek = document.createElement('div');
        peek.dataset.lightboxPeek = '';
        peek.setAttribute('aria-hidden', 'true');
        peek.className = 'absolute inset-y-0 flex w-full items-center justify-center';
        peek.style[side < 0 ? 'right' : 'left'] = `calc(100% + ${photoGap}px)`;
        source.querySelectorAll(':scope > *').forEach((child) => {
            const copy = child.cloneNode(true);
            if (copy.loading) copy.loading = 'eager';
            peek.append(copy);
        });
        track.append(peek);
    };

    const reset = (track) => {
        track.querySelectorAll('[data-lightbox-peek]').forEach((peek) => peek.remove());
        track.style.transform = '';
    };

    const settle = (track, from, to, duration, done) => {
        track.style.transform = `translate3d(${to}px, 0, 0)`;
        if (reducedMotion() || from === to) return done();

        const animation = track.animate([{ transform: `translate3d(${from}px, 0, 0)` }, { transform: `translate3d(${to}px, 0, 0)` }], {
            duration,
            easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        });
        animation.onfinish = animation.oncancel = done;
    };

    const release = (cancelled) => {
        const { dialog, frame, track, offset, velocity, id } = photoDrag;
        const width = frame.clientWidth;
        const direction = offset < 0 ? 1 : -1;
        const flicked = Math.abs(velocity) > flickSpeed && Math.sign(velocity) === Math.sign(offset) && Math.abs(offset) > 16;
        const commit = !cancelled && photoDrag.hasNeighbours && (Math.abs(offset) > width / 4 || flicked);

        photoDrag = { settling: true };
        if (frame.hasPointerCapture?.(id)) frame.releasePointerCapture(id);

        if (commit) {
            const target = -direction * (width + photoGap);
            const duration = Math.min(320, Math.max(160, Math.abs(target - offset) / Math.max(Math.abs(velocity), 1.2)));
            settle(track, offset, target, duration, () => {
                step(dialog, direction, { swiped: true });
                reset(track);
                photoDrag = null;
            });
        } else {
            settle(track, offset, 0, 300, () => {
                reset(track);
                photoDrag = null;
            });
        }
    };

    document.addEventListener('pointerdown', (event) => {
        const frame = event.target.closest('dialog[data-lightbox] [data-lightbox-photo]');

        if (photoDrag || !frame || !event.isPrimary || event.button !== 0 || event.target.closest('button, a')) return;

        photoDrag = {
            id: event.pointerId,
            frame,
            dialog: frame.closest('dialog'),
            track: frame.querySelector('[data-lightbox-track]'),
            x: event.clientX,
            y: event.clientY,
            axis: null,
            offset: 0,
            velocity: 0,
        };
    });

    document.addEventListener('pointermove', (event) => {
        if (!photoDrag || photoDrag.settling || event.pointerId !== photoDrag.id) return;

        const dx = event.clientX - photoDrag.x;
        const dy = event.clientY - photoDrag.y;

        if (!photoDrag.axis) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) < axisLock) return;

            if (Math.abs(dy) >= Math.abs(dx)) {
                // Vertical: the page scrolls, or the sheet is pulled
                photoDrag = null;
                return;
            }

            const { dialog, frame, track } = photoDrag;
            photoDrag.axis = 'x';
            photoDrag.hasNeighbours = slugs(dialog).length > 1;
            photoDrag.motion = tracker(dx);
            capture(frame, event.pointerId);

            if (photoDrag.hasNeighbours) {
                addPeek(dialog, track, neighbour(dialog, -1), -1);
                addPeek(dialog, track, neighbour(dialog, 1), 1);
            }
        }

        event.preventDefault();
        photoDrag.motion.add(dx);
        photoDrag.offset = photoDrag.hasNeighbours ? dx : rubberBand(dx, photoDrag.frame.clientWidth);
        photoDrag.track.style.transform = `translate3d(${photoDrag.offset}px, 0, 0)`;
    });

    const end = (event) => {
        if (!photoDrag || photoDrag.settling || event.pointerId !== photoDrag.id) return;

        if (!photoDrag.axis) {
            photoDrag = null;
            return;
        }

        photoDrag.velocity = photoDrag.motion.velocity();
        swallowNextClick();
        release(event.type === 'pointercancel');
    };

    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
}

/**
 * Below lg the lightbox is a bottom sheet: drag its top bar, or its content once scrolled to the top, and it
 * follows the finger down; let go past a third of the way (or with a flick) and it slides away. The close
 * button and Escape slide it away too. Back, Forward and a tap outside still close it at once.
 */
function dismiss(dialog, velocity = 0) {
    if (!dialog?.open || dialog.dataset.dismissing !== undefined) return;

    if (reducedMotion() || !isSheet()) {
        dialog.close();
        return;
    }

    const offset = new DOMMatrixReadOnly(getComputedStyle(dialog).transform).m42;
    const remaining = dialog.offsetHeight - offset;
    const duration = Math.min(320, Math.max(160, remaining / Math.max(velocity, 1.6)));

    dialog.dataset.dismissing = '';
    const animation = dialog.animate(
        [
            {
                transform: `translate3d(0, ${offset}px, 0)`,
                '--sheet-pull': offset / dialog.offsetHeight,
            },
            { transform: 'translate3d(0, 100%, 0)', '--sheet-pull': 1 },
        ],
        {
            duration,
            easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
            fill: 'forwards',
        },
    );

    animation.onfinish = animation.oncancel = () => {
        dialog.close();
        animation.cancel();
        dialog.style.removeProperty('transform');
        dialog.style.removeProperty('--sheet-pull');
        delete dialog.dataset.dismissing;
    };
}

function initPullToClose() {
    const begin = (dialog, y) => {
        dialog.getAnimations().forEach((animation) => animation.cancel());
        pull = { dialog, y, offset: 0, motion: tracker(y) };
    };

    const move = (y) => {
        const { dialog } = pull;
        const height = dialog.offsetHeight;
        const dy = y - pull.y;

        pull.motion.add(y);
        pull.offset = dy > 0 ? dy : rubberBand(dy, height / 4);
        dialog.style.transform = `translate3d(0, ${pull.offset}px, 0)`;
        dialog.style.setProperty('--sheet-pull', Math.min(Math.max(pull.offset / height, 0), 1));
    };

    const finish = () => {
        const { dialog, offset } = pull;
        const velocity = pull.motion.velocity();
        pull = null;

        if (offset > 4) swallowNextClick();

        if ((offset > Math.min(dialog.offsetHeight / 3, 200) || (velocity > flickSpeed && offset > 24)) && velocity > -0.1) {
            dismiss(dialog, velocity);
            return;
        }

        dialog.style.removeProperty('transform');
        dialog.style.removeProperty('--sheet-pull');
        if (!reducedMotion() && offset !== 0) {
            dialog.animate(
                [
                    {
                        transform: `translate3d(0, ${offset}px, 0)`,
                        '--sheet-pull': Math.max(offset / dialog.offsetHeight, 0),
                    },
                    { transform: 'translate3d(0, 0, 0)', '--sheet-pull': 0 },
                ],
                { duration: 380, easing: sheetEasing },
            );
        }
    };

    // Touch: decided after the first few pixels, so horizontal swipes and ordinary scrolling are left alone
    let touch = null;

    document.addEventListener(
        'touchstart',
        (event) => {
            const dialog = event.target.closest?.('dialog[data-lightbox]');

            touch =
                dialog?.open && isSheet() && event.touches.length === 1 && dialog.dataset.dismissing === undefined && !event.target.closest('[popover]')
                    ? {
                          dialog,
                          x: event.touches[0].clientX,
                          y: event.touches[0].clientY,
                          onGrab: !!event.target.closest('[data-lightbox-grab]'),
                          decided: false,
                      }
                    : null;
        },
        { passive: true },
    );

    document.addEventListener(
        'touchmove',
        (event) => {
            if (!touch) return;

            const { clientX, clientY } = event.touches[0];

            if (!touch.decided) {
                const dx = clientX - touch.x;
                const dy = clientY - touch.y;
                if (Math.max(Math.abs(dx), Math.abs(dy)) < axisLock) return;

                const atTop = touch.dialog.querySelector('[data-sheet-body]').scrollTop <= 0;
                touch.decided = true;

                if (Math.abs(dy) <= Math.abs(dx) || !(touch.onGrab || (dy > 0 && atTop)) || !event.cancelable) {
                    touch = null;
                    return;
                }

                begin(touch.dialog, touch.y);
            }

            event.preventDefault();
            move(clientY);
        },
        { passive: false },
    );

    const touchEnd = () => {
        if (touch && pull) finish();
        touch = null;
    };

    document.addEventListener('touchend', touchEnd);
    document.addEventListener('touchcancel', touchEnd);

    // A mouse can drag the top bar too
    document.addEventListener('pointerdown', (event) => {
        const grab = event.target.closest('dialog[data-lightbox] [data-lightbox-grab]');

        if (event.pointerType !== 'mouse' || event.button !== 0 || !grab || event.target.closest('button') || !isSheet()) return;

        capture(grab, event.pointerId);
        begin(grab.closest('dialog'), event.clientY);
        pull.pointerId = event.pointerId;
    });

    document.addEventListener('pointermove', (event) => {
        if (pull?.pointerId === event.pointerId) move(event.clientY);
    });

    const pointerEnd = (event) => {
        if (pull?.pointerId === event.pointerId) finish();
    };

    document.addEventListener('pointerup', pointerEnd);
    document.addEventListener('pointercancel', pointerEnd);

    // The close button and Escape slide the sheet away instead of dropping it. This runs before sheet.js hears the click.
    document.addEventListener(
        'click',
        (event) => {
            const dialog = event.target.closest?.('dialog[data-lightbox]');

            if (!dialog || !event.target.closest('[data-sheet-close]') || reducedMotion() || !isSheet()) return;

            event.preventDefault();
            event.stopPropagation();
            dismiss(dialog);
        },
        true,
    );

    document.addEventListener(
        'cancel',
        (event) => {
            if (!event.target.matches?.('dialog[data-lightbox]') || reducedMotion() || !isSheet()) return;

            event.preventDefault();
            dismiss(event.target);
        },
        true,
    );
}

/**
 * A mouse can grab the pill row and throw it; fingers and wheels already scroll it.
 */
function initPillDrag() {
    const glide = (row, velocity) => {
        let last = performance.now();

        const frame = (now) => {
            const elapsed = now - last;
            last = now;
            row.scrollLeft -= velocity * elapsed;
            velocity *= Math.pow(0.95, elapsed / 16);

            if (Math.abs(velocity) > 0.02) pillGlide = requestAnimationFrame(frame);
        };

        pillGlide = requestAnimationFrame(frame);
    };

    document.addEventListener('pointerdown', (event) => {
        const row = event.target.closest('dialog[data-lightbox] [data-lightbox-pills]');

        cancelAnimationFrame(pillGlide);
        if (!row || event.pointerType !== 'mouse' || event.button !== 0) return;

        pillDrag = {
            row,
            id: event.pointerId,
            x: event.clientX,
            left: row.scrollLeft,
            moved: false,
            motion: tracker(event.clientX),
        };
    });

    document.addEventListener('pointermove', (event) => {
        if (!pillDrag || event.pointerId !== pillDrag.id) return;

        const dx = event.clientX - pillDrag.x;

        if (!pillDrag.moved) {
            if (Math.abs(dx) < 4) return;

            pillDrag.moved = true;
            pillDrag.row.dataset.dragging = '';
            capture(pillDrag.row, event.pointerId);
        }

        pillDrag.motion.add(event.clientX);
        pillDrag.row.scrollLeft = pillDrag.left - dx;
    });

    const end = (event) => {
        if (!pillDrag || event.pointerId !== pillDrag.id) return;

        const { row, moved, motion } = pillDrag;
        pillDrag = null;
        if (!moved) return;

        delete row.dataset.dragging;
        swallowNextClick();
        if (!reducedMotion()) glide(row, motion.velocity());
    };

    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
}

/**
 * The dates popover opens centred in the top layer; it closes with the lightbox.
 */
function hideDates(dialog) {
    const dates = dialog?.querySelector('[data-lightbox-dates]');

    if (dates?.matches(':popover-open')) dates.hidePopover();
}

function isTextField(element) {
    return element.matches('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
}

/**
 * @param {{ addedEvent?: string }} options addedEvent: the window event the site's add action dispatches, with detail { message }
 */
export function initLightbox({ addedEvent = 'item-added' } = {}) {
    document.addEventListener('click', (event) => {
        const link = event.target.closest('[data-lightbox-open]');

        if (link) {
            const dialog = lightbox();
            const slug = link.dataset.lightboxOpen;
            const plain = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

            if (plain && !event.defaultPrevented && dialog && !dialog.open && part(dialog, 'item', slug)) {
                event.preventDefault();
                open(dialog, slug, link, { push: true });
            }
            return;
        }

        const dialog = event.target.closest('dialog[data-lightbox]');
        const pill = event.target.closest('[data-lightbox-pill]');
        const stepper = event.target.closest('[data-lightbox-step]');
        const add = event.target.closest('[data-lightbox-action] button');

        if (dialog && add) {
            keepFocusThroughLoading(add);
        } else if (dialog && pill) {
            select(dialog, pill.dataset.lightboxPill);
        } else if (dialog && stepper) {
            step(dialog, Number(stepper.dataset.lightboxStep));
        }
    });

    document.addEventListener('keydown', (event) => {
        const dialog = event.target.closest?.('dialog[data-lightbox]');
        const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];

        if (!dialog?.open || !direction || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || isTextField(event.target)) return;

        event.preventDefault();
        step(dialog, direction);
    });

    // A drag that ends over a button must not press it
    document.addEventListener(
        'click',
        (event) => {
            if (performance.now() > swallowClicksUntil || !event.target.closest?.('dialog[data-lightbox]')) return;

            swallowClicksUntil = 0;
            event.preventDefault();
            event.stopImmediatePropagation();
        },
        true,
    );

    initPhotoSwipe();
    initPullToClose();
    initPillDrag();

    // A close event does not bubble, so it is caught on the way down
    document.addEventListener(
        'close',
        (event) => {
            if (event.target.matches?.('dialog[data-lightbox]')) afterClose(event.target);
        },
        true,
    );

    window.addEventListener(addedEvent, (event) => {
        const dialog = lightbox();

        if (dialog?.open && event.detail?.message) setStatus(dialog, event.detail.message);
    });

    window.addEventListener('popstate', syncFromUrl);

    if (window.Livewire) {
        registerLivewireHooks();
    } else {
        document.addEventListener('livewire:init', registerLivewireHooks);
    }

    syncFromUrl();
}
