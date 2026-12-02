import React, { useState, useEffect, useLayoutEffect, useRef, Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { VscDiffSingle, VscFolderOpened, VscLink, VscLiveShare, VscNewFile } from 'react-icons/vsc';
import { MdSpellcheck } from 'react-icons/md';
import { AiOutlineFullscreen, AiOutlineFullscreenExit } from 'react-icons/ai';
import {
    enableLspAtom,
    editorValueAtom,
    outputAtom,
    permalinkAtom,
    languageAtom,
    isExecutingAtom,
    isFullScreenAtom,
    lineToHighlightAtom,
    isDiffViewModeAtom,
    originalCodeAtom,
    panelHeightAtom,
    fittedPanelHeightAtom,
    jotaiStore,
} from '@/atoms';
import ConfirmModal from '@/components/Utils/Modals/ConfirmModal';
import FileUploadButton from '@/components/Utils/FileUpload';
import FileDownload from '@/components/Utils/FileDownload';
import CopyToClipboardBtn from '@/components/Utils/CopyToClipboardBtn';
import { additionalInputAreaUiMap, lspSupportMap } from '@/ToolMaps';
import { collabSessionIdAtom } from '@/collab/collabAtoms';
import { runShortcutLabel } from '@/utils/platform';
import { ActionMenu, ActionMenuDivider, ActionMenuItem, Button, IconButton, PanelHeader } from '@/components/ui';

// The editors pull in Monaco and the VS Code API (several MB), 
// So we arte loading it after the rest of the page has rendered.
const LspEditor = React.lazy(() => import('./LspEditor'));
const Editor = React.lazy(() => import('./Editor'));

const EditorPlaceholder: React.FC<{ height: string }> = ({ height }) => (
    <div className='editor-placeholder' style={{ height }} role='status'>
        Loading editor…
    </div>
);

// Fitting the editor to the window: never smaller than this, never taller than this share of
// the window, and this much room left under the Run button.
const MIN_EDITOR_HEIGHT = 240;
const MAX_EDITOR_SHARE = 0.75;
const GAP_BELOW_RUN = 16;

// Collaborative editing - lazy-loaded and gated behind env var
const COLLAB_ENABLED = import.meta.env.VITE_COLLAB_ENABLED === 'true';
const CollabToolbar = COLLAB_ENABLED
    ? React.lazy(() => import('@/collab/CollabToolbar'))
    : null;
const CollabEditorBridge = COLLAB_ENABLED
    ? React.lazy(() => import('@/collab/CollabEditorBridge'))
    : null;


interface InputAreaProps {
    editorTheme: string;
    onRunButtonClick: () => void;
    onFullScreenButtonClick: () => void;
    /** On phones the Run button lives in the fixed bar at the bottom of the screen instead. */
    hideRunButton?: boolean;
}

const InputArea: React.FC<InputAreaProps> = ({
    editorTheme,
    onRunButtonClick,
    onFullScreenButtonClick,
    hideRunButton = false,
}) => {
    const location = useLocation();
    const [enableLsp, setEnableLsp] = useAtom(enableLspAtom);
    const [editorValue, setEditorValue] = useAtom(editorValueAtom);
    const [, setOutput] = useAtom(outputAtom);
    const [permalink, setPermalink] = useAtom(permalinkAtom);
    const [language] = useAtom(languageAtom);
    const [isExecuting] = useAtom(isExecutingAtom);
    const [isFullScreen] = useAtom(isFullScreenAtom);
    const setFittedHeight = useSetAtom(fittedPanelHeightAtom);
    const editorSlotRef = useRef<HTMLDivElement>(null);
    const belowEditorRef = useRef<HTMLDivElement>(null);

    // Size the editor so the tool options and the Run button stay on screen on short (laptop)
    // windows, e.g. Alloy's two option rows. The output box follows the same height.
    useLayoutEffect(() => {
        if (hideRunButton) {
            setFittedHeight(null); // phones: Run is in the fixed bar at the bottom
            return;
        }
        const fit = () => {
            const slot = editorSlotRef.current;
            const below = belowEditorRef.current;
            if (!slot || !below) return;
            const editorTop = slot.getBoundingClientRect().top + window.scrollY;
            const available = window.innerHeight - editorTop - below.offsetHeight - GAP_BELOW_RUN;
            const height = Math.min(Math.max(available, MIN_EDITOR_HEIGHT), window.innerHeight * MAX_EDITOR_SHARE);
            setFittedHeight(Math.round(height));
        };
        fit();
        const observer = new ResizeObserver(fit); // option rows appear/disappear with the tool
        if (belowEditorRef.current) observer.observe(belowEditorRef.current);
        window.addEventListener('resize', fit);
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', fit);
        };
    }, [hideRunButton, setFittedHeight]);
    const [lineToHighlight, setLineToHighlight] = useAtom(lineToHighlightAtom);
    const [, setIsDiffViewMode] = useAtom(isDiffViewModeAtom);
    const [, setOriginalCode] = useAtom(originalCodeAtom);

    const [isNewSpecModalOpen, setIsNewSpecModalOpen] = useState(false); // state to control the new spec modal
    // The frame around the editor adds a 1px border on each side; subtract it so the editor
    // frame is exactly as tall as the output box next to it.
    const panelHeight = useAtomValue(panelHeightAtom);
    const editorHeight = `calc(${panelHeight} - 2px)`;

    // Track the active Monaco editor instance for collab binding
    const activeEditorRef = useRef<any>(null);
    const activeMonacoRef = useRef<any>(null);
    const [editorInstanceKey, setEditorInstanceKey] = useState(0);

    const handleBasicEditorReady = (editor: any, monaco: any) => {
        activeEditorRef.current = editor;
        activeMonacoRef.current = monaco;
        setEditorInstanceKey((prev) => prev + 1);
        // Already loaded by the editor chunk, so these resolve immediately.
        import('@/../tools/alloy/features').then((m) => m.setupAlloyRedundancyCodeLens(monaco));
        import('@/../tools/smt/features').then((m) => m.setupSmtRedundancyCodeLens(monaco));
    };

    const onRunButtonClickRef = useRef(onRunButtonClick);
    const lastRunTimeRef = useRef<number>(0);

    useEffect(() => {
        onRunButtonClickRef.current = onRunButtonClick;
    }, [onRunButtonClick]);

    const handleRunShortcut = () => {
        const now = Date.now();
        if (now - lastRunTimeRef.current < 300) return;
        if (!jotaiStore.get(isExecutingAtom)) {
            lastRunTimeRef.current = now;
            onRunButtonClickRef.current();
        }
    };

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
                e.preventDefault();
                handleRunShortcut();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const AdditionalUi = additionalInputAreaUiMap[language.short];

    // Check if current language supports LSP using the configuration from ToolMaps
    const isLspSupported = lspSupportMap[language.short] ?? false;

    // Tools with a language server always use LspEditor. "Syntax checking" only switches its
    // language client on/off (languageFeatures), so highlighting and theme stay the same.
    // Once mounted, LspEditor stays mounted (hidden) while a tool without a language server
    // is selected, keeping the last supported language to avoid re-initialization.
    const lastLspLanguageRef = useRef(isLspSupported ? language : null);
    const lspMountedRef = useRef(false);
    if (isLspSupported) {
        lastLspLanguageRef.current = language;
        lspMountedRef.current = true;
    }
    const shouldShowLsp = isLspSupported;

    // Secondary actions live in two small menus next to the main icons.
    const [fileAnchor, setFileAnchor] = useState<HTMLElement | null>(null);
    const [shareAnchor, setShareAnchor] = useState<HTMLElement | null>(null);
    const closeFileMenu = () => setFileAnchor(null);
    const closeShareMenu = () => setShareAnchor(null);
    const isInCollabSession = useAtomValue(collabSessionIdAtom) !== null;

    const openModal = () => setIsNewSpecModalOpen(true); // open the new spec modal
    const closeModal = () => setIsNewSpecModalOpen(false); // close the new spec modal

    const handleReset = () => {
        setEditorValue('');
        setOutput('');
        const infoElement = document.getElementById('info');
        if (infoElement) {
            infoElement.innerHTML = '';
        }
        setPermalink({ check: null, permalink: null });
        closeModal();
    };

    const handleFileUpload = (file: File) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            if (e.target) {
                const content = e.target.result as string;
                setEditorValue(content);
                // Reset permalink but keep the check status
                setPermalink((prev) => ({ ...prev, permalink: null }));
            }
        };
        reader.readAsText(file);
    };

    const downloadFileName = new URLSearchParams(location.search).get('p') || 'code';
    const downloadExtension = language.id ?? 'txt';
    const hasPermalink = Boolean(permalink.check && permalink.permalink);

    const handleEnterDiffView = () => {
        // Store current code as original
        setOriginalCode(editorValue);
        // Enter diff view mode
        setIsDiffViewMode(true);
    };

    const fullscreenLabel = isFullScreen ? 'Exit fullscreen' : 'Fullscreen';
    const FullscreenIcon = isFullScreen ? AiOutlineFullscreenExit : AiOutlineFullscreen;

    // The same icons on every screen size: main features first, then the File and Share menus.
    const toolbar = (
        <>
            <IconButton label='New spec' onClick={openModal}>
                <VscNewFile />
            </IconButton>
            <IconButton label='Compare specs' onClick={handleEnterDiffView}>
                <VscDiffSingle />
            </IconButton>
            {isLspSupported && (
                <IconButton
                    label={`Syntax checking: ${enableLsp ? 'on' : 'off'}`}
                    aria-pressed={enableLsp}
                    onClick={() => setEnableLsp(!enableLsp)}
                >
                    <MdSpellcheck />
                </IconButton>
            )}
            <IconButton
                label='File'
                aria-haspopup='true'
                aria-expanded={Boolean(fileAnchor)}
                onClick={(e) => setFileAnchor(e.currentTarget)}
            >
                <VscFolderOpened />
            </IconButton>
            <IconButton
                label={isInCollabSession ? 'Share (in a collaboration session)' : 'Share'}
                className={isInCollabSession ? 'fmp-icon-btn--dot' : undefined}
                aria-haspopup='true'
                aria-expanded={Boolean(shareAnchor)}
                onClick={(e) => setShareAnchor(e.currentTarget)}
            >
                <VscLiveShare />
            </IconButton>
            <IconButton label={fullscreenLabel} onClick={onFullScreenButtonClick}>
                <FullscreenIcon />
            </IconButton>
        </>
    );

    return (
        <section className='fmp-panel' aria-labelledby='input-panel-title'>
            <PanelHeader title='Input' titleId='input-panel-title' actions={toolbar} />
            <ActionMenu title='File' anchorEl={fileAnchor} open={Boolean(fileAnchor)} onClose={closeFileMenu}>
                <FileUploadButton variant='menu' onFileSelect={handleFileUpload} onDone={closeFileMenu} />
                <FileDownload
                    variant='menu'
                    content={editorValue}
                    fileName={downloadFileName}
                    fileExtension={downloadExtension}
                    onDone={closeFileMenu}
                />
            </ActionMenu>
            <ActionMenu title='Share' anchorEl={shareAnchor} open={Boolean(shareAnchor)} onClose={closeShareMenu}>
                {hasPermalink ? (
                    <CopyToClipboardBtn variant='menu' onDone={closeShareMenu} />
                ) : (
                    <ActionMenuItem
                        icon={<VscLink />}
                        label='Copy permalink'
                        description='Available after you run the spec'
                        disabled
                    />
                )}
                {CollabToolbar && (
                    <>
                        <ActionMenuDivider />
                        <Suspense fallback={null}>
                            <CollabToolbar onDone={closeShareMenu} />
                        </Suspense>
                    </>
                )}
            </ActionMenu>
            <ConfirmModal
                isOpen={isNewSpecModalOpen}
                onClose={closeModal}
                title='New Spec'
                message={'Are you sure? This will reset the editor and the output areas'}
                onConfirm={handleReset}
            />
            <div ref={editorSlotRef}>
            {lspMountedRef.current && (
                <div style={{ display: shouldShowLsp ? undefined : 'none' }}>
                    <Suspense fallback={<EditorPlaceholder height={panelHeight} />}>
                        <LspEditor
                            height={editorHeight}
                            editorTheme={editorTheme}
                            setEditorValue={setEditorValue}
                            editorValue={editorValue}
                            language={lastLspLanguageRef.current!}
                            languageFeatures={enableLsp}
                            lineToHighlight={lineToHighlight}
                            setLineToHighlight={setLineToHighlight}
                            onEditorReady={handleBasicEditorReady}
                            onRunShortcut={handleRunShortcut}
                        />
                    </Suspense>
                </div>
            )}
            {!shouldShowLsp && (
                <Suspense fallback={<EditorPlaceholder height={panelHeight} />}>
                    <Editor
                        height={editorHeight}
                        editorTheme={editorTheme}
                        onEditorReady={handleBasicEditorReady}
                        onRunShortcut={handleRunShortcut}
                    />
                </Suspense>
            )}

            </div>

            {CollabEditorBridge && (
                <Suspense fallback={null}>
                    <CollabEditorBridge
                        getEditor={() => activeEditorRef.current}
                        getMonaco={() => activeMonacoRef.current}
                        editorInstanceKey={editorInstanceKey}
                    />
                </Suspense>
            )}

            <div ref={belowEditorRef}>
            {AdditionalUi && (
                <div className='additional-input-ui'>
                    <AdditionalUi />
                </div>
            )}
            {!hideRunButton && (
                <Button
                    variant='primary'
                    block
                    className='fmp-run-button'
                    onClick={onRunButtonClick}
                    disabled={isExecuting}
                    aria-keyshortcuts='Control+S Meta+S'
                >
                    {isExecuting ? (
                        'Running...'
                    ) : (
                        <>
                            Run
                            <kbd className='fmp-kbd'>{runShortcutLabel}</kbd>
                        </>
                    )}
                </Button>
            )}
            </div>
        </section>
    );
};

export default InputArea;
