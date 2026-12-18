# @ismailnakkar/editors

Two editors that take a `<textarea>`'s place:

- **Code** (`@ismailnakkar/editors/code`): an HTML code editor ([CodeMirror 6](https://codemirror.net)).
- **Rich text** (`@ismailnakkar/editors/rich-text`): a [Tiptap 3](https://tiptap.dev) rich-text editor that writes
  only the HTML [laravel-safe-html](https://github.com/ismailnakkar/laravel-safe-html) keeps.

The textarea stays in the form, hidden, and holds the editor's content, so the form still posts it, the page works
without JavaScript, and old input refills it. Both editors take the textarea's place the same way (see
[The field](#the-field)), and an app imports only the one it uses.

> [!IMPORTANT]
> The rich-text editor is not a sanitizer. Clean the posted HTML on the server (with laravel-safe-html) before
> printing it.

## Install

```bash
npm i @ismailnakkar/editors
```

Then install the peers of each editor you use. They are optional peers, so npm installs none of them by itself, and an
app that uses one editor never downloads the other's engine. Type declarations are included.

| Editor | Peers |
| --- | --- |
| Code | `codemirror` (`^6.0.2`), `@codemirror/lang-html` (`^6.4.12`), `@codemirror/state` (`^6.0.0`), `@codemirror/theme-one-dark` (`^6.1.3`) |
| Rich text | `@tiptap/core`, `@tiptap/pm` and `@tiptap/starter-kit` (`^3.33.0`) |

```bash
# Code
npm i codemirror @codemirror/lang-html @codemirror/state @codemirror/theme-one-dark

# Rich text
npm i @tiptap/core @tiptap/pm @tiptap/starter-kit
```

On the server, clean what the rich-text editor posts with laravel-safe-html (`^0.3.0`), whose policy the editor
mirrors:

```bash
composer require ismailnakkar/laravel-safe-html
```

## The field

Each editor goes after the textarea, or after a `<label>` that wraps it. Every edit is written into the textarea, and
again on `submit`.

The textarea is read once, when the editor is made:

- `readonly` makes the text read-only, and still focusable. `disabled`, on the textarea or its `<fieldset>`, makes it
  one that can't be focused or edited, since the form won't post it. In the rich-text editor, either one disables the
  toolbar.
- `required` is lifted: a hidden field can't show the browser's message, so an empty one would block the submit
  without a word. Validate on the server.
- `dir` and `lang` carry over to the text, so an Arabic field on a left-to-right page is typed right to left.
- A focused textarea, such as a refused field a script focused on load, hands its focus to the text, and the editor
  is centred on the screen. Otherwise the editor takes no focus.
- The text gets an id, and the hidden textarea's `data-focus-proxy` names it, so
  [@ismailnakkar/ui-behaviours](https://github.com/ismailnakkar/ui-behaviours) 5.5 focuses the text when an
  error-summary link or its on-load focus of a refused field targets the textarea. Keep the textarea's `id`, so the
  summary's link has a target. The text's id is `{textarea id}-editor`; when the textarea has no id, or another
  element already holds that one, it is the next free `editors-text-{n}`. The rich-text editor's `editor.destroy()`
  removes the attribute; the code editor has no teardown, so it stays for the page's life.

## Code editor

```blade
<label for="ad-code">Ad code</label>
<textarea id="ad-code" name="code" data-code-editor>{{ old('code', $ad->code) }}</textarea>
```

CodeMirror weighs a few hundred kB, so load the editor only on pages that have a field:

```js
const fields = document.querySelectorAll('textarea[data-code-editor]');

if (fields.length > 0) {
    import('@ismailnakkar/editors/code/style.css');
    const {codeEditor} = await import('@ismailnakkar/editors/code');

    fields.forEach((field) => codeEditor(field));
}
```

| Name | What it is |
| --- | --- |
| `codeEditor(textarea)` | Puts the editor in the textarea's place. It takes no options and returns nothing. |
| `@ismailnakkar/editors/code/style.css` | The stylesheet. |

### Content Security Policy

CodeMirror mounts its styles as a `<style>` element, which a policy without `'unsafe-inline'` in `style-src` refuses,
leaving the editor unstyled. Give the page a nonce the way Vite reads one, and the editor puts it on that element:

```blade
<meta property="csp-nonce" nonce="{{ Vite::cspNonce() }}">
```

The policy then allows it: `style-src 'self' 'nonce-…'`, the same nonce (in Laravel, `Vite::useCspNonce()` in a
middleware). The first editor on a page sets it for every editor after.

## Rich-text editor

```blade
<form method="POST" action="{{ route('posts.update', $post) }}" data-rich-text-labels="{{ json_encode(__('editor')) }}">
    @csrf
    <label for="content">Content</label>
    <textarea id="content" name="content" data-rich-text-editor>{{ old('content', $post->content) }}</textarea>
</form>
```

Tiptap weighs a few hundred kB, so load the editor only on pages that have a field. The package holds no wording:
pass your app's as `labels`, every one of them (see [Labels](#labels)). Here the form carries the app's
`lang/{locale}/editor.php` as JSON in a `data-*` attribute, which Blade escapes, so the page needs no `<script>` body:

```js
const fields = document.querySelectorAll('textarea[data-rich-text-editor]');

if (fields.length > 0) {
    import('@ismailnakkar/editors/rich-text/style.css');
    const {richTextEditor} = await import('@ismailnakkar/editors/rich-text');
    const labels = JSON.parse(document.querySelector('[data-rich-text-labels]').dataset.richTextLabels);

    fields.forEach((field) => richTextEditor(field, {labels}));
}
```

An empty editor posts an empty string.

| Name | What it is |
| --- | --- |
| `richTextEditor(textarea, options)` | Puts the editor in the textarea's place and returns Tiptap's `Editor`. To change the content from a script, use `editor.commands.setContent(html)`: a value set on the textarea is overwritten on submit. |
| `options` | A `RichTextOptions`. Its one key, `labels`, holds the app's wording; see [Labels](#labels). |
| `RichTextOptions` | The type of `options`. |
| `Labels` | The type of the full set of labels. |
| `@ismailnakkar/editors/rich-text/style.css` | The stylesheet. |

### Labels

Every label is required. One missing, not a string or blank throws a `TypeError` naming each such label, before the
editor is made, so the textarea stays in place.

| Label | Used for | Example |
| --- | --- | --- |
| `toolbar` | The toolbar's `aria-label` | Formatting |
| `bold` | Each button's `aria-label` and `title` | Bold |
| `italic` | | Italic |
| `orderedList` | | Numbered list |
| `bulletList` | | Bulleted list |
| `link` | | Link |
| `clearFormatting` | | Clear formatting |
| `linkPrompt` | The Link button's `window.prompt` | Link address: http://, https://, mailto: or a path on this site. Leave it empty to remove the link. |
| `linkRefused` | The `window.alert` when an address is refused | This address can't be kept as a link. Start it with http://, https://, mailto: or /. |

### The HTML it writes

The editor mirrors the policy of laravel-safe-html **0.3.0** without depending on it, so what it writes is stored as
written and reloads unchanged.

- **Elements**: `p`, `br`, `hr`, `strong`, `em`, `u`, `s`, `sub`, `sup`, `code`, `ul`, `ol`, `li`, `blockquote`,
  `pre`, `h1` to `h6` and `a`. `b`, `i` and `strike` become `strong`, `em` and `s`, a list item's text is wrapped in
  `p`, and `pre` becomes `<pre><code>`. Any other element is unwrapped to its text.
- **Attributes**: only a link's `href` and `title`, plus the `target="_blank"` and `rel="noopener noreferrer"` the
  policy forces. Lists are bare, so one typed from 3 or pasted as a, b, c shows numbered 1, 2, 3, as it will be stored.
- **Links**: `http:`, `https:`, `mailto:` and relative hrefs a browser can parse. A link with any other scheme keeps
  its text and loses the link. The Link button refuses such an address, and a relative one not starting with `/`, `?`,
  `#` or `.`, so `www.example.com` isn't linked as a path on this site. The check is looser than the policy on purpose,
  so the editor never drops a stored link the policy keeps. A link only the policy refuses (a backslash or Unicode
  space in it, a space in its host) loses its link on save.
- **Typing**: markdown shortcuts work only for the toolbar's formats (`**bold**`, `*italic*`, `- `, `1. `). Typing
  `3. ` right after a two-item list continues it. `# `, `> `, backticks and the rest stay text, and a paste runs no
  rules, so a pasted URL stays text.

## Styling

Import each editor's stylesheet once, then override these on `:root` or any ancestor of the field. The shared ones
have the same name and default in both stylesheets, so an app using both editors sets them once, and either
stylesheet may load last.

| Property | Default | Styles | Editor |
| --- | --- | --- | --- |
| `--editors-border` | `1px solid #ced4da` | The frame, and the line under the rich-text toolbar | Both |
| `--editors-radius` | `.375rem` | The frame and the toolbar buttons | Both |
| `--editors-focus-color` | `#2563eb` | Focus rings, a hovered button's border, and a pressed button's border and icon | Both |
| `--editors-disabled-opacity` | `.6` | A disabled editor and disabled toolbar buttons | Both |
| `--editors-code-font` | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | The code | Code |
| `--editors-code-min-height` | `16em` | The code area's minimum height | Code |
| `--editors-code-max-height` | `600px` | The code area's height before it scrolls | Code |
| `--editors-rich-min-height` | `12rem` | The text | Rich text |
| `--editors-rich-toolbar-background` | `#f8f9fa` | The toolbar | Rich text |
| `--editors-rich-pressed-background` | `#dbe4ff` | A pressed button | Rich text |

The code area's colours are CodeMirror's One Dark theme. For anything else, target `.editors-code` (the class on
CodeMirror's `.cm-editor`), or `.editors-rich` (the rich-text frame), `.editors-rich-toolbar`, `.editors-rich-button`
and `.editors-rich-content` (the text). The stylesheets use logical properties only, so a right-to-left field mirrors,
and rich-text lists keep the browser's markers under a host reset that removes them.

## Accessibility

- The text is a multi-line `textbox` (`role="textbox"`, `aria-multiline="true"`). It takes the textarea's `aria-*`
  attributes (so its `aria-describedby` hint or error and `aria-invalid` reach it), and `aria-required` when the
  textarea is `required`, all read once, when the editor is made. A `readonly` textarea gives it `aria-readonly`, a
  disabled one `aria-disabled`.
- Without `aria-labelledby` or `aria-label`, the text is named by the textarea's labels, minus any `hidden` or
  `aria-hidden` content. Clicking a label focuses the text.
- The frame is ringed while the text has focus.
- Code: Tab leaves the editor; it does not indent.
- Rich text: the toolbar has `role="toolbar"` and is named by `labels.toolbar`. Each button is a
  `<button type="button">` named by its label, with its icon hidden from assistive technology. Bold, Italic and the
  two lists report `aria-pressed`; Link and Clear formatting are actions. Each button is a tab stop (there is no
  arrow-key navigation), with its own `:focus-visible` ring. Tab nests a list item and Shift+Tab lifts it; anywhere
  else, Tab leaves the editor.

## Testing

The editors need a DOM, so run your app's tests in happy-dom or jsdom (Vitest: `environment: 'happy-dom'`). Outside
Vitest, set jsdom's `window`, `document`, `Node`, `HTMLElement`, `DOMParser`, `MutationObserver` and
`requestAnimationFrame` globals before importing the rich-text editor, because ProseMirror reads them at import. To
drive its Link button, stub `window.prompt` and `window.alert`.

`npm test` runs oxlint, the typecheck and this package's suite (Vitest on happy-dom). `npm run build` compiles `src`
into `dist`.

## Upgrading

### From 1.2

Require `^2.0.0`.

- `richTextEditor(textarea, options)` takes the app's wording, every label of it: the package has no English defaults
  any more. `options` and its `labels` are required, `Labels` is the full set, and a label missing, not a string or
  blank throws a `TypeError` naming it, before the editor is made. An app that passed no `labels`, or only some, passes
  all nine now, from its own lang files; the [Labels](#labels) table's examples are the 1.x English defaults, word for
  word, to copy into an English lang file.
- New: `--editors-code-max-height` (default `600px`, the height the code area scrolled past before) sets how tall the
  code area grows before it scrolls. Nothing to change to keep it.

### From 1.1

Nothing to change: require `^1.2.0`, with @ismailnakkar/ui-behaviours `^5.5.0`, to have an error-summary link or the
on-load focus that targets the textarea reach the editor. The editor's text now has an `id`, `{textarea id}-editor`
(a made `editors-text-{n}` if another element holds it).

### From 1.0

Nothing to change.

### From @ismailnakkar/code-editor 3.x

- Replace the package: `npm uninstall @ismailnakkar/code-editor`, then `npm i @ismailnakkar/editors`.
- Install the CodeMirror peers yourself (see [Install](#install)): they are now optional peers, which npm no longer
  installs. An app that already lists them in its own `package.json` has nothing to add.
- Imports move under `/code`:
  - `@ismailnakkar/code-editor` → `@ismailnakkar/editors/code`
  - `@ismailnakkar/code-editor/style.css` → `@ismailnakkar/editors/code/style.css`
- `codeEditor(textarea)`, the custom properties and the classes are unchanged.
- The textarea's `dir` and `lang` now carry over to the code, and a `readonly` one gives the code a `tabindex="0"`,
  as in the rich-text editor. A field without `dir`, `lang` or `readonly` renders as before.
- From 1.x or 2.x, first follow the Upgrading steps in
  [@ismailnakkar/code-editor's README](https://github.com/ismailnakkar/code-editor#upgrading) up to 3.1.

### From @ismailnakkar/rich-text-editor 3.x

- Replace the package: `npm uninstall @ismailnakkar/rich-text-editor`, then `npm i @ismailnakkar/editors`.
- Install the Tiptap peers yourself (see [Install](#install)): they are now optional peers, which npm no longer
  installs. An app that already lists them in its own `package.json` has nothing to add.
- Imports move under `/rich-text`:
  - `@ismailnakkar/rich-text-editor` → `@ismailnakkar/editors/rich-text`
  - `@ismailnakkar/rich-text-editor/style.css` → `@ismailnakkar/editors/rich-text/style.css`
- `richTextEditor(textarea, options?)`, its `labels`, the `Labels` and `RichTextOptions` types, the custom properties,
  the classes and the HTML it writes are unchanged.
- From 1.x or 2.x, first follow the Upgrading steps in
  [@ismailnakkar/rich-text-editor's README](https://github.com/ismailnakkar/rich-text-editor#upgrading) up to 3.1.
