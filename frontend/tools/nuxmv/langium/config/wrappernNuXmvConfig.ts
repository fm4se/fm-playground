import getKeybindingsServiceOverride from '@codingame/monaco-vscode-keybindings-service-override';
import getLifecycleServiceOverride from '@codingame/monaco-vscode-lifecycle-service-override';
import getLocalizationServiceOverride from '@codingame/monaco-vscode-localization-service-override';
import { createDefaultLocaleConfiguration } from 'monaco-languageclient/vscodeApiLocales';
import { BrowserMessageReader, BrowserMessageWriter } from 'vscode-languageclient/browser.js';
import nuXmvLanguageConfig from './language-configuration.json?raw';
import responseNuXmvTm from '@se-buw/nu-xmv-language/syntaxes/nu-xmv.tmLanguage.json?raw';
import { configureMonacoWorkers } from '../utils';
import workerPortUrlNuXmv from '../worker/nusmv-server-port?worker&url';
import type { LspConfig, LspConfigOptions } from '@/../tools/common/lspTypes';
import { monitorWorker } from '@/monitoring';
import { nuxmvLspTelemetry } from './nuxmvLspTelemetry';

const loadLangiumWorkerPort = () => {
    return monitorWorker(
        new Worker(workerPortUrlNuXmv, {
            type: 'module',
            name: 'nuXmv Server Port',
        })
    );
};

export const createLangiumNuXmvConfig = async (options: LspConfigOptions = {}): Promise<LspConfig> => {
    const telemetry = options.telemetry ?? true;
    if (telemetry && (options.startNewTelemetryEpisode ?? true)) {
        nuxmvLspTelemetry.resetEpisodeCounters();
    }
    const extensionFilesOrContents = new Map<string, string | URL>();
    extensionFilesOrContents.set(`/nuxmv-configuration.json`, nuXmvLanguageConfig);
    extensionFilesOrContents.set(`/nuxmv-grammar.json`, responseNuXmvTm);

    const nuXmvWorkerPort = loadLangiumWorkerPort();

    const channel = new MessageChannel();
    nuXmvWorkerPort.postMessage({ port: channel.port2 }, [channel.port2]);

    const reader = new BrowserMessageReader(channel.port1);
    const writer = new BrowserMessageWriter(channel.port1);

    return {
        vscodeApiConfig: {
            $type: 'extended',
            viewsConfig: { $type: 'EditorService' },
            serviceOverrides: {
                ...getKeybindingsServiceOverride(),
                ...getLifecycleServiceOverride(),
                ...getLocalizationServiceOverride(createDefaultLocaleConfiguration()),
            },
            extensions: [
                {
                    config: {
                        name: 'nuxmv-example',
                        publisher: 'soaibuzzaman',
                        version: '1.0.0',
                        engines: {
                            vscode: '*',
                        },
                        contributes: {
                            languages: [
                                {
                                    id: 'nu-xmv',
                                    extensions: ['.smv', '.xmv'],
                                    aliases: ['NuSMV', 'nuXmv'],
                                    configuration: `./nuxmv-configuration.json`,
                                },
                            ],
                            grammars: [
                                {
                                    language: 'nu-xmv',
                                    scopeName: 'source.nuxmv',
                                    path: `./nuxmv-grammar.json`,
                                },
                            ],
                        },
                    },
                    filesOrContents: extensionFilesOrContents,
                },
            ],
            userConfiguration: {
                json: JSON.stringify({
                    'workbench.colorTheme': 'Default Light Modern',
                    'editor.guides.bracketPairsHorizontal': 'active',
                    'editor.wordBasedSuggestions': 'off',
                    'editor.experimental.asyncTokenization': true,
                    'editor.semanticHighlighting.enabled': true,
                }),
            },
            monacoWorkerFactory: configureMonacoWorkers,
        },
        editorAppConfig: {
            editorOptions: {
                minimap: {
                    enabled: false,
                },
                automaticLayout: true,
                mouseWheelZoom: true,
                bracketPairColorization: {
                    enabled: true,
                    independentColorPoolPerBracketType: true,
                },
                glyphMargin: false,
                // The package's per-property "Check" lens has no backend support (nuxmv-api runs the whole file).
                codeLens: false,
            },
            codeResources: {
                modified: {
                    text: '',
                    uri: '/workspace/example.smv',
                },
            },
            useDiffEditor: false,
        },
        languageClientConfig: {
            languageId: 'nu-xmv',
            connection: {
                options: {
                    $type: 'WorkerDirect',
                    worker: nuXmvWorkerPort,
                    messagePort: channel.port1,
                },
                messageTransports: { reader, writer },
            },
            clientOptions: {
                documentSelector: ['nu-xmv'],
                middleware: telemetry ? nuxmvLspTelemetry.createMiddleware() : undefined,
            },
        },
    };
};
