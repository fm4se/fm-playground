import path from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    resolve: {
        alias: {
            '@': path.resolve(import.meta.dirname, './src'),
        },
    },
    test: {
        include: ['src/**/*.test.{ts,tsx}', 'tools/**/*.test.{ts,tsx}'],
        // Tests run in Node by default; UI tests opt into a DOM with `// @vitest-environment jsdom`.
        setupFiles: ['./src/test/setup.ts'],
    },
});
