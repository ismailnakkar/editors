import type {Labels} from '../../src/rich-text/index.js';

/** The wording an app passes; English, so the cases find each button by the name a reader hears. */
export const LABELS: Labels = {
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
