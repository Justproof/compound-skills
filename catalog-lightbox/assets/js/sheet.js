/**
 * Opens and closes <x-sheet> dialogs. The browser supplies the focus trap, Escape and the inert page.
 *
 * Listeners sit on the document because Livewire replaces buttons as a page changes.
 */
export function openSheet(sheet, opener = document.activeElement) {
    if (!sheet || sheet.open) return;

    sheet.opener = opener;
    sheet.showModal();
    sheet.querySelector('[data-sheet-body]').scrollTop = 0;
    document.documentElement.classList.add('sheet-open');
}

function isOutside(sheet, event) {
    const box = sheet.getBoundingClientRect();

    return (
        event.target === sheet &&
        (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)
    );
}

export function initSheets() {
    let pressedOutside = false;

    document.addEventListener('pointerdown', (event) => {
        pressedOutside = event.target.matches('dialog[data-sheet]') && isOutside(event.target, event);
    });

    document.addEventListener('click', (event) => {
        const sheet = event.target.closest('dialog[data-sheet]');
        const button = event.target.closest('[data-sheet-open]');

        if (button) {
            // From inside the More sheet, focus must come back to the button that opened it
            const opener = sheet?.opener ?? button;
            sheet?.close();
            openSheet(document.getElementById(button.dataset.sheetOpen), opener);
        } else if (sheet && (event.target.closest('[data-sheet-close]') || (pressedOutside && isOutside(sheet, event)))) {
            // Both ends of the tap must be outside, so dragging a text selection off the edge doesn't close it
            sheet.close();
        }
    });

    // A close event does not bubble, so it is caught on the way down
    document.addEventListener(
        'close',
        (event) => {
            if (!event.target.matches('dialog[data-sheet]') || document.querySelector('dialog[data-sheet][open]')) return;

            document.documentElement.classList.remove('sheet-open');
            event.target.opener?.focus({ preventScroll: true });
        },
        true,
    );

    // Sent once a change is saved or refused. The timeout lets the message reach the DOM first.
    window.addEventListener('sheet-done', () => {
        document.querySelectorAll('dialog[data-sheet][open]').forEach((sheet) => sheet.close());
        setTimeout(() => document.querySelector('[data-result]')?.focus(), 50);
    });
}
