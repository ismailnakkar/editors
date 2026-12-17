import {Editor} from '@tiptap/core';
import {proxyFocus, takeOver, textboxAttributes, textId} from '../shared/field.js';
import {EXTENSIONS} from './schema.js';
import {TOOLBAR_FORMATS, toolbar} from './toolbar.js';

/** The toolbar's name, each button's, and the Link button's dialog texts. */
export interface Labels {
    toolbar: string;
    bold: string;
    italic: string;
    orderedList: string;
    bulletList: string;
    link: string;
    clearFormatting: string;
    /** The Link button's window.prompt. */
    linkPrompt: string;
    /** The window.alert for an address that can't be kept as a link. */
    linkRefused: string;
}

export interface RichTextOptions {
    /** Merged over the English defaults: one left out, undefined or null keeps its default. */
    labels?: {[Key in keyof Labels]?: string | null};
}

/** English defaults; the app passes its own wording. */
const LABELS: Labels = {
    toolbar: 'Formatting',
    bold: 'Bold',
    italic: 'Italic',
    orderedList: 'Numbered list',
    bulletList: 'Bulleted list',
    link: 'Link',
    clearFormatting: 'Clear formatting',
    linkPrompt: 'Link address: http://, https://, mailto: or a path on this site. Leave it empty to remove the link.',
    linkRefused: 'This address can\'t be kept as a link. Start it with http://, https://, mailto: or /.',
};

/**
 * Puts a rich-text editor in the textarea's place; the hidden textarea stays the posted field and holds its HTML, and
 * its `data-focus-proxy` names the editor's text until `editor.destroy()`.
 */
export function richTextEditor(textarea: HTMLTextAreaElement, {labels = {}}: RichTextOptions = {}): Editor {
    // A label left undefined or null, as a missing translation is, keeps its default.
    const wording = Object.fromEntries(Object.entries(LABELS)
        .map(([key, text]) => [key, labels[key as keyof Labels] ?? text])) as Labels;
    const host = document.createElement('div');
    const id = textId(textarea);

    host.className = 'editors-rich';

    // Stored markup is parsed into the schema, so it can't run handlers and loses what the schema lacks.
    const editor = new Editor({
        element: host,
        editable: !(textarea.readOnly || textarea.matches(':disabled')),
        extensions: EXTENSIONS,
        enableInputRules: TOOLBAR_FORMATS,
        // Off, or a pasted URL becomes a link nobody made.
        enablePasteRules: false,
        content: textarea.value,
        editorProps: {attributes: {...textboxAttributes(textarea), id, class: 'editors-rich-content'}},
    });

    const sync = (): void => {
        textarea.value = editor.isEmpty ? '' : editor.getHTML();
    };

    editor.on('update', sync);
    host.prepend(toolbar(editor, wording));

    // ProseMirror focuses only an editable view, without scrolling; a read-only one takes focus as a plain element.
    const focus = (): void => (editor.isEditable ? editor.view.focus() : editor.view.dom.focus({preventScroll: true}));
    takeOver(textarea, host, {focus, sync});
    editor.on('destroy', proxyFocus(textarea, id));

    return editor;
}
