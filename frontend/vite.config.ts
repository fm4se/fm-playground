import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import vsixPlugin from '@codingame/monaco-vscode-rollup-vsix-plugin';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
    legacy: {
        // Vite 8 changed CJS interop: default imports from CJS modules in ESM
        // packages now return module.exports instead of module.exports.default.
        // This restores the previous behavior for packages like react-toggle.
        inconsistentCjsInterop: true,
    },
    plugins: [
        {
            // Plugin code is from https://github.com/chaosprint/vite-plugin-cross-origin-isolation
            name: 'configure-response-headers',
            configureServer: (server) => {
                server.middlewares.use((_req, res, next) => {
                    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
                    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
                    next();
                });
            },
        },
        react(),
        vsixPlugin(),
        VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['logo_se.png', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
            manifest: {
                name: 'FM Playground',
                short_name: 'FM Playground',
                description:
                    'A Formal Methods playground for Limboole, Z3 (SMT-LIB), nuXmv, Alloy, Spectra, and Dafny.',
                theme_color: '#ffffff',
                background_color: '#ffffff',
                display: 'standalone',
                start_url: '/',
                scope: '/',
                icons: [
                    { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
                    { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
                    { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
                ],
            },
            workbox: {
                globPatterns: [
                    'index.html',
                    'assets/index-*.{js,css}',
                    'assets/rolldown-runtime-*.js',
                    'assets/vendor~index-*.css',
                ],
                cleanupOutdatedCaches: true,
                clientsClaim: true,
                skipWaiting: true,
                navigateFallback: '/index.html',
                navigateFallbackDenylist: [
                    /^\/api\b/,
                    /^\/alloy\b/,
                    /^\/diff-alloy\b/,
                    /^\/smt\b/,
                    /^\/diff-smt\b/,
                    /^\/nuxmv\b/,
                    /^\/spectra\b/,
                    /^\/dafny\b/,
                    /^\/lsp-dafny\b/,
                    /^\/diff-limboole\b/,
                    /^\/collab-ws\b/,
                    /^\/analytics\b/,
                    /^\/assets\//,
                ],
                runtimeCaching: [
                    {
                        // Never cache backend solver APIs, auth, permalinks, WebSockets
                        urlPattern: ({ sameOrigin, url }) =>
                            sameOrigin &&
                            /^\/(api|alloy|diff-alloy|smt|diff-smt|nuxmv|spectra|dafny|lsp-dafny|diff-limboole|collab-ws|analytics)(\/|$)/.test(
                                url.pathname
                            ),
                        handler: 'NetworkOnly',
                    },
                    {
                        // Content-hashed build assets (editor, LSP workers, wasm, fonts)
                        urlPattern: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith('/assets/'),
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'fmp-hashed-assets',
                            expiration: {
                                maxEntries: 150,
                                maxAgeSeconds: 60 * 60 * 24 * 90,
                            },
                            cacheableResponse: {
                                statuses: [200],
                            },
                        },
                    },
                    {
                        // Client-side WASM tools in public/
                        urlPattern: ({ sameOrigin, url }) =>
                            sameOrigin && /^\/(limboole|dimacs2boole)\.(js|wasm)$/.test(url.pathname),
                        handler: 'StaleWhileRevalidate',
                        options: {
                            cacheName: 'fmp-wasm-tools',
                            expiration: {
                                maxEntries: 10,
                                maxAgeSeconds: 60 * 60 * 24 * 30,
                            },
                            cacheableResponse: {
                                statuses: [200],
                            },
                        },
                    },
                ],
            },
        }),
    ],
    resolve: {
        alias: {
            '@': path.resolve(import.meta.dirname, './src'),
        },
    },
    build: {
        chunkSizeWarningLimit: 3000,
        rolldownOptions: {
            onwarn(warning, warn) {
                if (warning.code === 'MODULE_LEVEL_DIRECTIVE') {
                    return;
                }
                warn(warning);
            },
            output: {
                // Keep third-party code out of the app's own chunks so that a deploy
                // which only changes app code does not invalidate the multi-MB editor
                // libraries in users' browser caches. `entriesAware` keeps libraries
                // that are only reached through dynamic import() (e.g. the Monaco
                // language packs) in their own lazily-loaded chunks.
                codeSplitting: {
                    groups: [
                        {
                            name: 'vendor-editor',
                            test: /node_modules[\\/](@codingame|@monaco-editor|monaco-|vscode|langium)/,
                            priority: 2,
                            entriesAware: true,
                        },
                        {
                            name: 'vendor',
                            test: /node_modules[\\/]/,
                            priority: 1,
                            entriesAware: true,
                        },
                    ],
                },
            },
        },
    },
    preview: {
        port: 5173,
        strictPort: true,
        host: '0.0.0.0',
        allowedHosts: true,
        proxy: {
            '/diff-limboole': {
                target: 'http://limboole-diff:8080',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/diff-limboole/, ''),
            },
            '/nuxmv': {
                target: 'http://nuxmv:8080',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/nuxmv/, ''),
            },
            '/smt': {
                target: 'http://smt-z3:8080',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/smt/, ''),
            },
            '/diff-smt': {
                target: 'http://smt-diff:8080',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/diff-smt/, ''),
            },
            '/alloy': {
                target: 'http://alloy:8080',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/alloy/, ''),
            },
            '/diff-alloy': {
                target: 'http://alloy-diff:8080',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/diff-alloy/, ''),
            },
            '/spectra': {
                target: 'http://spectra:8080',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/spectra/, ''),
            },
            '/dafny': {
                target: 'http://dafny-api:8080',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/dafny/, ''),
            },
            '/lsp-dafny': {
                target: 'ws://dafny-lsp:8080',
                changeOrigin: true,
                secure: false,
                ws: true,
                rewrite: (path) => path.replace(/^\/lsp-dafny/, ''),
            },
            '/collab-ws': {
                target: 'ws://collab-server:4444',
                changeOrigin: true,
                secure: false,
                ws: true,
                rewrite: (path) => path.replace(/^\/collab-ws/, ''),
            },
        },
    },
    server: {
        watch: {
            usePolling: true,
        },
        port: 5173,
        strictPort: true,
        host: '0.0.0.0',
        allowedHosts: true,
        proxy: {
            '/diff-limboole': {
                target: 'http://localhost:8051',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/diff-limboole/, ''),
            },
            '/nuxmv': {
                target: 'http://localhost:8081',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/nuxmv/, ''),
            },
            '/smt': {
                target: 'http://localhost:8082',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/smt/, ''),
            },
            '/diff-smt': {
                target: 'http://localhost:8052',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/diff-smt/, ''),
            },
            '/alloy': {
                target: 'http://localhost:8080',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/alloy/, ''),
            },
            '/diff-alloy': {
                target: 'http://localhost:8080',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/diff-alloy/, ''),
            },
            '/spectra': {
                target: 'http://localhost:8083',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/spectra/, ''),
            },
            '/dafny': {
                target: 'http://localhost:8085',
                changeOrigin: true,
                secure: false,
                rewrite: (path) => path.replace(/^\/dafny/, ''),
            },
            '/lsp-dafny': {
                target: 'ws://localhost:8091',
                changeOrigin: true,
                secure: false,
                ws: true,
                rewrite: (path) => path.replace(/^\/lsp-dafny/, ''),
            },
            '/collab-ws': {
                target: 'ws://localhost:4444',
                changeOrigin: true,
                secure: false,
                ws: true,
                rewrite: (path) => path.replace(/^\/collab-ws/, ''),
            },
        },
    },
    worker: {
        format: 'es',
    },
});
