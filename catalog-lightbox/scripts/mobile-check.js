// Paste into the browser console. Lists interactive elements under 48px and reports sideways overflow.
(() => {
    const root = document.querySelector('dialog[open]') ?? document;
    const small = [...root.querySelectorAll('a, button, input:not([type=hidden]), select, textarea, [role=button]')]
        .map(el => (el.matches('[type=radio], [type=checkbox]') && el.closest('label')) || el)
        .filter(el => el.checkVisibility({ visibilityProperty: true }))
        .map(el => ({ el, box: el.getBoundingClientRect() }))
        .filter(({ box }) => box.width > 0 && (box.width < 47.5 || box.height < 47.5))
        .map(({ el, box }) => `${el.tagName} "${(el.id || el.textContent.trim()).slice(0, 30)}" ${Math.round(box.width)}x${Math.round(box.height)}`);
    const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    return { width: innerWidth, overflowPx: wide, under48: small };
})();
