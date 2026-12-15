// The textarea stays the posted field: the page works without JS, old input refills it, and the editor writes into it.
// Both editors take a textarea's place through this module, so they name, describe and focus their text alike.

/** What a browser leaves out of a label's text when naming a control: the control and hidden markers. */
const UNNAMED = 'textarea, [hidden], [aria-hidden="true"]';

/** @param {HTMLLabelElement} label */
function labelText(label) {
    const copy = label.cloneNode(true);

    copy.querySelectorAll(UNNAMED).forEach((node) => node.remove());

    return copy.textContent.replace(/\s+/g, ' ').trim();
}

/**
 * The textarea's name, state, direction and language, read once, for the editor's textbox: the hidden textarea's
 * label, hint, error and required state would otherwise reach no one. Both engines add role="textbox"; CodeMirror
 * also sets aria-multiline, and aria-readonly from its read-only state, to the values given here.
 *
 * @param {HTMLTextAreaElement} textarea
 * @return {Record<string, string>}
 */
export function textboxAttributes(textarea) {
    const attributes = Object.fromEntries(Array.from(textarea.attributes)
        .filter(({name}) => name.startsWith('aria-'))
        .map(({name, value}) => [name, value]));
    const label = Array.from(textarea.labels, labelText).filter(Boolean).join(' ');

    // A browser names the textarea by its aria-labelledby, then its aria-label, then its labels.
    if (label && !('aria-labelledby' in attributes || 'aria-label' in attributes)) {
        attributes['aria-label'] = label;
    }

    if (textarea.required) {
        attributes['aria-required'] ??= 'true';
    }

    // A read-only textbox stays focusable, as the textarea is; a disabled one is neither focusable nor posted.
    if (textarea.matches(':disabled')) {
        attributes['aria-disabled'] = 'true';
    } else if (textarea.readOnly) {
        attributes['aria-readonly'] = 'true';
        attributes.tabindex = '0';
    }

    if (textarea.dir) {
        attributes.dir = textarea.dir;
    }

    if (textarea.lang) {
        attributes.lang = textarea.lang;
    }

    attributes['aria-multiline'] = 'true';

    return attributes;
}

/**
 * The editor goes after a wrapping label, not inside it: a label holds only phrasing content and would get every click
 * in the editor. `required` is lifted: hidden, the textarea can't show its message, so an empty one would block the
 * submit. A textarea focused when the editor is made, as a refused field focused on load is, hands its focus on, and
 * the editor is centred the way the focusing script centres a field; the editor takes none otherwise.
 *
 * @param {HTMLTextAreaElement} textarea
 * @param {HTMLElement} editor
 * @param {{focus: () => void, sync: () => void}} hooks focus() must not scroll.
 */
export function takeOver(textarea, editor, {focus, sync}) {
    // Read before the textarea is hidden, which drops its focus.
    const focused = textarea.ownerDocument.activeElement === textarea;

    (textarea.closest('label') ?? textarea).after(editor);
    textarea.hidden = true;
    textarea.required = false;
    Array.from(textarea.labels).forEach((label) => label.addEventListener('click', focus));
    textarea.form?.addEventListener('submit', sync);

    if (focused) {
        focus();
        editor.scrollIntoView({block: 'center'});
    }
}
