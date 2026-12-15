import devConfig from '@ismailnakkar/dev-config/oxlint';
import {defineConfig} from 'oxlint';

export default defineConfig({
    extends: [devConfig],
    // The package's own: oxlint reads ignorePatterns from the config it loads, never from one it extends.
    ignorePatterns: ['dist/**', 'node_modules/**'],
    overrides: [
        {
            // A stylesheet's declaration exports nothing, and `export {}` is what makes it a module an import can name.
            files: ['src/**/*.d.css.ts'],
            rules: {'unicorn/require-module-specifiers': 'off'},
        },
    ],
});
