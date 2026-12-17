import {beforeEach, describe, expect, it, vi} from 'vitest';
import {EditorView} from 'codemirror';
import {codeEditor} from '../../src/code/index.js';

beforeEach(() => {
    document.body.innerHTML = `
        <form>
            <label for="f-code">Tag</label>
            <textarea id="f-code" name="code">&lt;script&gt;tag&lt;/script&gt;</textarea>
        </form>`;
});

const field = (): HTMLTextAreaElement => document.querySelector('textarea')!;

/** Makes the editor on the page's textarea and returns its view: the package returns nothing. */
const editor = (): EditorView => {
    codeEditor(field());

    return EditorView.findFromDOM(document.querySelector<HTMLElement>('.cm-editor')!)!;
};

const submit = (): boolean => document.querySelector('form')!.dispatchEvent(new Event('submit', {cancelable: true}));

describe('codeEditor', () => {
    it('puts an editor on the code in the textarea\'s place, named by its label', () => {
        expect(codeEditor(field())).toBeUndefined();

        const view = EditorView.findFromDOM(document.querySelector<HTMLElement>('.cm-editor')!)!;

        expect(field().hidden).toBe(true);
        expect(field().nextElementSibling).toBe(view.dom);
        expect(view.dom.classList).toContain('editors-code');
        expect(view.state.doc.toString()).toBe('<script>tag</script>');
        expect(view.contentDOM.getAttribute('aria-label')).toBe('Tag');
    });

    it('writes every edit into the textarea, which stays the posted field', () => {
        const view = editor();

        view.dispatch({changes: {from: 0, to: view.state.doc.length, insert: '<div>new</div>'}});

        expect(field().value).toBe('<div>new</div>');
        expect(new FormData(document.querySelector('form')!).get('code')).toBe('<div>new</div>');
    });

    it('writes the code into the textarea again on submit', () => {
        const view = editor();
        field().value = 'stale';

        submit();

        expect(field().value).toBe(view.state.doc.toString());
    });

    it('is focused by a click on its label, which points at the hidden textarea', () => {
        const view = editor();

        document.querySelector('label')!.click();

        expect(document.activeElement).toBe(view.contentDOM);
    });

    it('is named by its aria-labelledby, then its aria-label, then its labels, and gets no name without any', () => {
        field().setAttribute('aria-label', 'Ad code');

        expect(editor().contentDOM.getAttribute('aria-label')).toBe('Ad code');

        document.body.innerHTML = '<label for="f-code">Tag</label>'
            + '<textarea id="f-code" aria-labelledby="f-heading"></textarea>';

        expect(editor().contentDOM.hasAttribute('aria-label')).toBe(false);

        document.body.innerHTML = '<textarea></textarea>';

        expect(editor().contentDOM.hasAttribute('aria-label')).toBe(false);
    });

    it('takes the focus of a textarea focused when it is made, such as a refused field, and centres it', () => {
        field().setAttribute('aria-invalid', 'true');
        field().focus();
        const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');

        const view = editor();

        expect(document.activeElement).toBe(view.contentDOM);
        expect(view.contentDOM.getAttribute('aria-invalid')).toBe('true');
        expect(scroll).toHaveBeenCalledExactlyOnceWith({block: 'center'});
        expect(scroll.mock.contexts[0]).toBe(view.dom);
    });

    it('leaves the focus where it is when the textarea is not focused', () => {
        document.body.insertAdjacentHTML('beforeend', '<input id="other">');
        document.querySelector<HTMLInputElement>('#other')!.focus();
        const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');

        editor();

        expect(document.activeElement).toBe(document.querySelector('#other'));
        expect(scroll).not.toHaveBeenCalled();
    });

    it('keeps its text named as the hidden textarea\'s focus proxy through edits', () => {
        const view = editor();

        view.dispatch({changes: {from: 0, insert: '<p>'}});

        expect(view.contentDOM.id).toBe('f-code-editor');
        expect(document.getElementById(field().dataset.focusProxy!)).toBe(view.contentDOM);
    });

    it('takes the hint, error and required state the textarea carries', () => {
        field().setAttribute('aria-describedby', 'f-code-error');
        field().setAttribute('aria-invalid', 'true');
        field().required = true;

        const {contentDOM} = editor();

        expect(contentDOM.getAttribute('aria-describedby')).toBe('f-code-error');
        expect(contentDOM.getAttribute('aria-invalid')).toBe('true');
        expect(contentDOM.getAttribute('aria-required')).toBe('true');
    });

    it('lifts required while it is the field, so an empty one does not block the submit unseen', () => {
        field().value = '';
        field().required = true;

        codeEditor(field());

        expect(field().required).toBe(false);
        expect(document.querySelector('form')!.checkValidity()).toBe(true);
    });

    it('takes the textarea\'s readonly and disabled states', () => {
        field().readOnly = true;

        const {contentDOM, state} = editor();

        expect(state.readOnly).toBe(true);
        expect(contentDOM.getAttribute('contenteditable')).toBe('true');
        expect(contentDOM.getAttribute('aria-readonly')).toBe('true');

        document.body.innerHTML = '<textarea disabled></textarea>';

        const disabled = editor().contentDOM;

        expect(disabled.getAttribute('contenteditable')).toBe('false');
        expect(disabled.getAttribute('aria-disabled')).toBe('true');
    });

    it('follows a label that wraps the textarea, named by its text without the code or hidden markers', () => {
        document.body.innerHTML = '<form><label>Tag <span aria-hidden="true">*</span><span hidden>(required)</span>'
            + '<textarea name="code">&lt;script&gt;tag&lt;/script&gt;</textarea></label></form>';

        const view = editor();
        const focus = vi.spyOn(view, 'focus');

        expect(view.contentDOM.getAttribute('aria-label')).toBe('Tag');
        expect(document.querySelector('label')!.nextElementSibling).toBe(view.dom);

        view.contentDOM.click();

        expect(focus).not.toHaveBeenCalled();
    });

    it('nonces the styles it mounts with the page\'s csp-nonce meta, so a CSP without unsafe-inline applies them', () => {
        const meta = document.head.appendChild(Object.assign(document.createElement('meta'), {nonce: 'n0nce'}));
        meta.setAttribute('property', 'csp-nonce');

        try {
            const view = editor();

            expect(view.state.facet(EditorView.cspNonce)).toBe('n0nce');
            expect(document.head.querySelector('style')!.getAttribute('nonce')).toBe('n0nce');
        } finally {
            meta.remove();
        }
    });
});
