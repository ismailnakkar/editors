import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {describe, expect, it} from 'vitest';

interface Manifest {
    exports: Record<string, {types: string, default: string}>;
    files: string[];
    peerDependencies: Record<string, string>;
    peerDependenciesMeta: Record<string, {optional: boolean}>;
    devDependencies: Record<string, string>;
}

const root = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as Manifest;

/** The file in src/ a published one in dist/ is built from: tsc compiles a .ts, the build copies the stylesheets. */
const source = (published: string): string => published
    .replace(/^\.\/dist\//, './src/')
    .replace(/\.(?:d\.ts|js)$/, '.ts');

describe('package.json', () => {
    it('exports each editor and its stylesheet under its own path, each with types, and no root entry', () => {
        expect(Object.keys(manifest.exports)).toEqual(['./code', './code/style.css', './rich-text', './rich-text/style.css']);

        for (const [path, {types, default: entry}] of Object.entries(manifest.exports)) {
            expect(existsSync(resolve(root, source(types))), `${path} types`).toBe(true);
            expect(existsSync(resolve(root, source(entry))), path).toBe(true);
        }
    });

    it('publishes the build alone, which every export points into', () => {
        expect(manifest.files).toEqual(['dist']);

        for (const [path, {types, default: entry}] of Object.entries(manifest.exports)) {
            expect(types, path).toMatch(/^\.\/dist\//);
            expect(entry, path).toMatch(/^\.\/dist\//);
        }
    });

    it('marks every peer optional, so an app installs only the engine it imports, and tests against each', () => {
        const peers = Object.keys(manifest.peerDependencies);

        expect(Object.keys(manifest.peerDependenciesMeta).toSorted()).toEqual(peers.toSorted());

        for (const peer of peers) {
            expect(manifest.peerDependenciesMeta[peer], peer).toEqual({optional: true});
            expect(manifest.devDependencies[peer], peer).toBe(manifest.peerDependencies[peer]);
        }
    });
});
