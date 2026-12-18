/**
 * Both editors take a textarea's place through src/shared/field.js, so each case here runs against both: the textbox
 * is named, described, focused and posted alike whichever engine draws it.
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {EditorView} from 'codemirror';
import type {Editor} from '@tiptap/core';
import {codeEditor} from '../../src/code/index.js';
import {richTextEditor} from '../../src/rich-text/index.js';
import {proxyFocus, takeOver, textboxAttributes, textId} from '../../src/shared/field.js';
import {LABELS} from '../rich-text/labels.js';

const editors: (EditorView | Editor)[] = [];

afterEach(() => editors.splice(0).forEach((editor) => editor.destroy()));

/** The element an editor was put after: a wrapping label, or the textarea itself. */
const anchor = (textarea: HTMLTextAreaElement): Element => textarea.closest('label') ?? textarea;

/** An engine as the cases see it: its textbox, its frame, and whether its engine refuses edits. */
interface Engine {
    textbox: HTMLElement;
    frame: Element | null;
    text: () => string;
    readOnly: () => boolean;
}

const ENGINES: {name: string, make: (textarea: HTMLTextAreaElement) => Engine}[] = [
    {
        name: 'code',
        make(textarea) {
            codeEditor(textarea);

            const view = EditorView.findFromDOM(anchor(textarea).nextElementSibling as HTMLElement)!;

            editors.push(view);

            return {
                textbox: view.contentDOM,
                frame: view.dom,
                text: () => view.state.doc.toString(),
                readOnly: () => view.state.readOnly,
            };
        },
    },
    {
        name: 'rich-text',
        make(textarea) {
            const editor = richTextEditor(textarea, {labels: LABELS});

            editors.push(editor);

            return {
                textbox: editor.view.dom,
                frame: editor.view.dom.closest('.editors-rich'),
                text: () => editor.getText(),
                readOnly: () => !editor.isEditable,
            };
        },
    },
];

describe.each(ENGINES)('the $name editor in a textarea\'s place', ({make}) => {
    /** One field in a form, as an app's page holds it. */
    function mount(attributes = '', value = 'text'): Engine & {textarea: HTMLTextAreaElement} {
        document.body.innerHTML = '<form><label for="field">Content</label>'
            + `<textarea id="field" name="content"${attributes}></textarea></form>`;

        const textarea = document.querySelector('textarea')!;
        textarea.value = value;

        return {textarea, ...make(textarea)};
    }

    it('goes after the textarea, which stays hidden as the posted field and is written again on submit', () => {
        const {textarea, frame, text} = mount();

        expect(textarea.hidden).toBe(true);
        expect(textarea.nextElementSibling).toBe(frame);
        expect(text()).toBe('text');

        textarea.value = 'stale';
        textarea.form!.dispatchEvent(new Event('submit', {cancelable: true}));

        expect(textarea.value).not.toBe('stale');
        expect(new FormData(textarea.form!).get('content')).toBe(textarea.value);
    });

    it('goes after a label that wraps the textarea, named by its text without the field or hidden markers', () => {
        document.body.innerHTML = '<form><label>Content <span aria-hidden="true">*</span><span hidden>hint</span>'
            + '<span class="sr-only">(required)</span><textarea name="content"></textarea></label></form>';

        const label = document.querySelector('label')!;
        const {textbox, frame} = make(document.querySelector('textarea')!);

        expect(label.nextElementSibling).toBe(frame);
        expect(label.contains(frame)).toBe(false);
        expect(textbox.getAttribute('aria-label')).toBe('Content (required)');
    });

    it('is named as a browser names the textarea: aria-labelledby, then aria-label, then its labels', () => {
        expect(mount().textbox.getAttribute('aria-label')).toBe('Content');
        expect(mount(' aria-label="Body"').textbox.getAttribute('aria-label')).toBe('Body');

        const {textbox} = mount(' aria-labelledby="heading"');

        expect(textbox.getAttribute('aria-labelledby')).toBe('heading');
        expect(textbox.hasAttribute('aria-label')).toBe(false);

        document.body.innerHTML = '<textarea></textarea>';

        expect(make(document.querySelector('textarea')!).textbox.hasAttribute('aria-label')).toBe(false);
    });

    it('takes the hint, error and required state, and lifts required so an empty one does not block the submit', () => {
        const {textarea, textbox} = mount(' required aria-describedby="hint error" aria-invalid="true"', '');

        expect(textbox.getAttribute('aria-describedby')).toBe('hint error');
        expect(textbox.getAttribute('aria-invalid')).toBe('true');
        expect(textbox.getAttribute('aria-required')).toBe('true');
        expect(textarea.required).toBe(false);
        expect(textarea.form!.checkValidity()).toBe(true);
    });

    it('is a multi-line textbox in the textarea\'s direction and language', () => {
        const {textbox} = mount(' dir="rtl" lang="ar"');

        expect(textbox.getAttribute('role')).toBe('textbox');
        expect(textbox.getAttribute('aria-multiline')).toBe('true');
        expect(textbox.getAttribute('dir')).toBe('rtl');
        expect(textbox.getAttribute('lang')).toBe('ar');

        const plain = mount().textbox;

        expect(plain.getAttribute('aria-multiline')).toBe('true');
        expect(plain.hasAttribute('dir')).toBe(false);
        expect(plain.hasAttribute('lang')).toBe(false);
    });

    it('is focused by a click on its label, which points at the hidden textarea', () => {
        const {textbox} = mount();

        document.querySelector('label')!.click();

        expect(document.activeElement).toBe(textbox);
    });

    it('takes the focus of a textarea focused when it is made, such as a refused field, and centres itself once', () => {
        document.body.innerHTML = '<form><label for="field">Content</label>'
            + '<textarea id="field" name="content" aria-invalid="true"></textarea></form>';

        const textarea = document.querySelector('textarea')!;
        const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');

        textarea.focus();

        const {textbox, frame} = make(textarea);

        expect(document.activeElement).toBe(textbox);
        expect(scroll).toHaveBeenCalledExactlyOnceWith({block: 'center'});
        expect(scroll.mock.contexts[0]).toBe(frame);
    });

    it('takes no focus the textarea did not have', () => {
        document.body.innerHTML = '<form><input name="title"><label for="field">Content</label>'
            + '<textarea id="field" name="content"></textarea></form>';

        const title = document.querySelector('input')!;
        const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');

        title.focus();
        make(document.querySelector('textarea')!);

        expect(document.activeElement).toBe(title);
        expect(scroll).not.toHaveBeenCalled();
    });

    it('is read-only for a readonly textarea, and still focusable, as the textarea is', () => {
        const {textbox, readOnly} = mount(' readonly');

        expect(readOnly()).toBe(true);
        expect(textbox.getAttribute('aria-readonly')).toBe('true');
        expect(textbox.hasAttribute('aria-disabled')).toBe(false);

        document.querySelector('label')!.click();

        expect(document.activeElement).toBe(textbox);
    });

    it('takes the focus of a focused readonly textarea', () => {
        document.body.innerHTML = '<textarea readonly></textarea>';

        const textarea = document.querySelector('textarea')!;

        textarea.focus();

        const {textbox} = make(textarea);

        expect(document.activeElement).toBe(textbox);
    });

    it('names its text as the hidden textarea\'s focus proxy, so a script focusing the field reaches the text', () => {
        const {textarea, textbox} = mount(' aria-invalid="true"');

        expect(textbox.id).toBe('field-editor');
        expect(textarea.dataset.focusProxy).toBe('field-editor');

        // What @ismailnakkar/ui-behaviours does with it: the proxy takes the focus the hidden textarea can't.
        document.getElementById(textarea.dataset.focusProxy!)!.focus();

        expect(document.activeElement).toBe(textbox);
    });

    it('gives the text of each textarea without an id an id of its own', () => {
        document.body.innerHTML = '<form><textarea name="a"></textarea><textarea name="b"></textarea></form>';

        const textareas = Array.from(document.querySelectorAll('textarea'));
        const textboxes = textareas.map((textarea) => make(textarea).textbox);

        expect(textboxes[0]!.id).toMatch(/^editors-text-\d+$/);
        expect(textboxes[1]!.id).toMatch(/^editors-text-\d+$/);
        expect(textboxes[0]!.id).not.toBe(textboxes[1]!.id);
        expect(textareas.map((textarea) => document.getElementById(textarea.dataset.focusProxy!)))
            .toEqual(textboxes);
    });

    it('takes a made id when another element holds {textarea id}-editor', () => {
        document.body.innerHTML = '<form><textarea id="a-editor"></textarea><textarea id="a"></textarea></form>';

        const textareas = Array.from(document.querySelectorAll('textarea'));
        const textboxes = textareas.map((textarea) => make(textarea).textbox);

        expect(textboxes[0]!.id).toBe('a-editor-editor');
        expect(textboxes[1]!.id).toMatch(/^editors-text-\d+$/);
        expect(document.querySelectorAll('[id="a-editor"]')).toHaveLength(1);
        expect(textareas.map((textarea) => document.getElementById(textarea.dataset.focusProxy!)))
            .toEqual(textboxes);
    });

    // A disabled <fieldset> shuts it through the same :disabled match, which happy-dom leaves unmatched.
    it('is shut for a disabled textarea: neither editable nor focusable', () => {
        document.body.innerHTML = '<textarea disabled readonly></textarea>';

        const {textbox, readOnly} = make(document.querySelector('textarea')!);

        expect(readOnly()).toBe(true);
        expect(textbox.getAttribute('contenteditable')).toBe('false');
        expect(textbox.getAttribute('aria-disabled')).toBe('true');
        expect(textbox.hasAttribute('tabindex')).toBe(false);
    });
});

/** The page's one textarea, once `html` is the page. */
const textarea = (html: string): HTMLTextAreaElement => {
    document.body.innerHTML = html;

    return document.querySelector('textarea')!;
};

describe('textboxAttributes', () => {
    it('describes the textarea once, as the textbox that stands in for it', () => {
        expect(textboxAttributes(textarea('<label for="f">Body</label>'
            + '<textarea id="f" required readonly dir="rtl" lang="ar" aria-describedby="hint" class="x"></textarea>')))
            .toEqual({
                'aria-describedby': 'hint',
                'aria-label': 'Body',
                'aria-required': 'true',
                'aria-readonly': 'true',
                tabindex: '0',
                dir: 'rtl',
                lang: 'ar',
                'aria-multiline': 'true',
            });
    });

    it('keeps an aria-required the textarea sets itself', () => {
        expect(textboxAttributes(textarea('<textarea required aria-required="false"></textarea>'))['aria-required'])
            .toBe('false');
    });

    it('marks a disabled textarea disabled, not read-only, and gives it no tab stop', () => {
        expect(textboxAttributes(textarea('<textarea disabled readonly></textarea>')))
            .toEqual({'aria-disabled': 'true', 'aria-multiline': 'true'});
    });
});

describe('takeOver', () => {
    it('reads the focus from the textarea\'s own document, before hiding it', () => {
        const page = document.implementation.createHTMLDocument('');
        page.body.innerHTML = '<textarea></textarea>';

        const field = page.querySelector('textarea')!;
        const editor = page.createElement('div');
        const focus = vi.fn();

        vi.spyOn(page, 'activeElement', 'get').mockReturnValue(field);
        editor.scrollIntoView = vi.fn();

        takeOver(field, editor, {focus, sync: vi.fn()});

        expect(field.hidden).toBe(true);
        expect(field.nextElementSibling).toBe(editor);
        expect(focus).toHaveBeenCalledOnce();
        expect(editor.scrollIntoView).toHaveBeenCalledExactlyOnceWith({block: 'center'});
    });
});

describe('textId', () => {
    it('is {textarea id}-editor while no element holds it, else the next made id', () => {
        expect(textId(textarea('<textarea id="f"></textarea>'))).toBe('f-editor');

        const held = textarea('<textarea id="f"></textarea><p id="f-editor"></p>');
        const first = textId(held);

        expect(first).toMatch(/^editors-text-\d+$/);
        expect(textId(held)).not.toBe(first);
    });

    it('skips a made id another element holds', () => {
        const field = textarea('<textarea></textarea>');
        const next = Number(textId(field).split('-').pop()) + 1;

        document.body.insertAdjacentHTML('beforeend', `<p id="editors-text-${next}"></p>`);

        expect(textId(field)).toBe(`editors-text-${next + 1}`);
    });
});

describe('proxyFocus', () => {
    it('names the text on the textarea, and its teardown removes the name it set, not one set since', () => {
        const field = textarea('<textarea></textarea>');
        const release = proxyFocus(field, 'text');

        expect(field.getAttribute('data-focus-proxy')).toBe('text');

        release();

        expect(field.hasAttribute('data-focus-proxy')).toBe(false);

        const stale = proxyFocus(field, 'old');

        field.dataset.focusProxy = 'new';
        stale();

        expect(field.dataset.focusProxy).toBe('new');
    });
});
