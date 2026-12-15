import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {describe, expect, it} from 'vitest';

const root = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));

describe('package.json', () => {
    it('exports each editor and its stylesheet under its own path, each with types, and no root entry', () => {
        expect(Object.keys(manifest.exports)).toEqual(['./code', './code/style.css', './rich-text', './rich-text/style.css']);

        for (const [path, {types, default: entry}] of Object.entries(manifest.exports)) {
            expect(existsSync(resolve(root, types)), `${path} types`).toBe(true);
            expect(existsSync(resolve(root, entry)), path).toBe(true);
        }
    });

    it('marks every peer optional, so an app installs only the engine it imports, and tests against each', () => {
        const peers = Object.keys(manifest.peerDependencies);

        expect(Object.keys(manifest.peerDependenciesMeta).sort()).toEqual([...peers].sort());

        for (const peer of peers) {
            expect(manifest.peerDependenciesMeta[peer], peer).toEqual({optional: true});
            expect(manifest.devDependencies[peer], peer).toBe(manifest.peerDependencies[peer]);
        }
    });
});
