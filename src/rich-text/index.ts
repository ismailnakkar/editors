import {Editor} from '@tiptap/core';
import {proxyFocus, takeOver, textboxAttributes, textId} from '../shared/field.js';
import {EXTENSIONS} from './schema.js';
import {TOOLBAR_FORMATS, toolbar} from './toolbar.js';

/** The toolbar's name, each button's, and the Link button's dialog texts: the app's wording, every one required. */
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
    labels: Labels;
}

/** Every label's name: wording read from a lang file is typed only by a cast, so each is checked at run time. */
const LABEL_NAMES = Object.keys({
    toolbar: true,
    bold: true,
    italic: true,
    orderedList: true,
    bulletList: true,
    link: true,
    clearFormatting: true,
    linkPrompt: true,
    linkRefused: true,
} satisfies Record<keyof Labels, true>) as (keyof Labels)[];

/** Refuses wording that lacks a label, or leaves one empty, rather than name a button "undefined" or nothing. */
function worded(labels: Labels): Labels {
    const missing = LABEL_NAMES.filter((name) => typeof labels[name] !== 'string' || labels[name].trim() === '');

    if (missing.length > 0) {
        throw new TypeError(`richTextEditor() needs every label; missing or empty: ${missing.join(', ')}.`);
    }

    return labels;
}

/**
 * Puts a rich-text editor in the textarea's place; the hidden textarea stays the posted field and holds its HTML, and
 * its `data-focus-proxy` names the editor's text until `editor.destroy()`.
 */
export function richTextEditor(textarea: HTMLTextAreaElement, {labels}: RichTextOptions): Editor {
    const wording = worded(labels);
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
