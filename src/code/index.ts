import {basicSetup, EditorView} from 'codemirror';
import {EditorState} from '@codemirror/state';
import {html} from '@codemirror/lang-html';
import {oneDark} from '@codemirror/theme-one-dark';
import {proxyFocus, takeOver, textboxAttributes, textId} from '../shared/field.js';

// Vite's convention for a page's CSP nonce. Browsers hide a nonce attribute from getAttribute once a CSP applies, so
// the property is read first.
const cspNonce = (): string => {
    const meta = document.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]');

    return meta?.nonce || meta?.getAttribute('nonce') || '';
};

/**
 * Puts an HTML editor in the textarea's place; the hidden textarea stays the posted field and holds every edit, and
 * its `data-focus-proxy` names the editor's text. There is no teardown, so the attribute stays for the page's life.
 */
export function codeEditor(textarea: HTMLTextAreaElement): void {
    // A disabled field is never posted: its editor takes no focus and no edits.
    const disabled = textarea.matches(':disabled');
    const id = textId(textarea);

    const sync = (): void => {
        textarea.value = view.state.doc.toString();
    };

    const view = new EditorView({
        doc: textarea.value,
        extensions: [
            basicSetup,
            html(),
            oneDark,
            // CodeMirror mounts its styles as a <style> element, which a CSP without 'unsafe-inline' refuses unnonced.
            EditorView.cspNonce.of(cspNonce()),
            // style.css draws the frame on this class.
            EditorView.editorAttributes.of({class: 'editors-code'}),
            EditorView.contentAttributes.of({...textboxAttributes(textarea), id}),
            // Matches the aria-readonly the textbox takes from the textarea; CodeMirror sets it from this too.
            EditorState.readOnly.of(disabled || textarea.readOnly),
            EditorView.editable.of(!disabled),
            EditorView.updateListener.of((update) => {
                if (update.docChanged) {
                    sync();
                }
            }),
        ],
    });

    // view.focus() focuses the text with preventScroll.
    takeOver(textarea, view.dom, {focus: () => view.focus(), sync});
    proxyFocus(textarea, id);
}
