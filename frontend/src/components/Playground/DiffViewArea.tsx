import React, { useState, useRef, Suspense } from 'react';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { useFitPanelToWindow } from '@/hooks/useFitPanelToWindow';
import { useAtom, useAtomValue } from 'jotai';
import { VscArrowLeft, VscNewFile } from 'react-icons/vsc';
import { Button, IconButton, PanelHeader } from '@/components/ui';
import { IoLogoYoutube } from 'react-icons/io5';
import { AiOutlineFullscreen, AiOutlineFullscreenExit } from 'react-icons/ai';
import {
    editorValueAtom,
    outputAtom,
    permalinkAtom,
    languageAtom,
    isFullScreenAtom,
    panelHeightAtom,
    isExecutingAtom,
    isDiffAnalyzeModeAtom,
    diffComparisonCodeAtom,
    diffComparisonHistoryIdAtom,
    smtDiffWitnessAtom,
    limbooleDiffWitnessAtom,
    alloyDiffWitnessAtom,
} from '@/atoms';
import ConfirmModal from '@/components/Utils/Modals/ConfirmModal';
import MessageModal from '@/components/Utils/Modals/MessageModal';
import CopyToClipboardBtn from '@/components/Utils/CopyToClipboardBtn';
import DiffOutput from './DiffOutput';
import { getCodeByParmalink } from '@/api/playgroundApi';
import { saveCode } from '@/api/playgroundApi';
import { diffToolInputUIMap, toolExecutionMap } from '@/ToolMaps';
import { fmpConfig } from '@/ToolMaps';

// Loaded on demand: the diff editor pulls in Monaco. LspDiffEditor uses the language-server
// editor when available and falls back to the CDN-based DiffEditor otherwise.
const CodeDiffEditor = React.lazy(() => import('./LspDiffEditor'));

interface DiffViewAreaProps {
    editorTheme: string;
    onBackToEditingClick: () => void;
    onFullScreenButtonClick: () => void;
    originalValue?: string;
}

const DiffViewArea: React.FC<DiffViewAreaProps> = ({ editorTheme, onBackToEditingClick, onFullScreenButtonClick }) => {
    const [editorValue, setEditorValue] = useAtom(editorValueAtom);
    const [, setOutput] = useAtom(outputAtom);
    const [permalink, setPermalink] = useAtom(permalinkAtom);
    const [language] = useAtom(languageAtom);
    const [isFullScreen] = useAtom(isFullScreenAtom);
    const [isExecuting, setIsExecuting] = useAtom(isExecutingAtom);
    const [diffComparisonCode, setDiffComparisonCode] = useAtom(diffComparisonCodeAtom);
    const [, setDiffComparisonHistoryId] = useAtom(diffComparisonHistoryIdAtom);
    const [, setSmtDiffWitness] = useAtom(smtDiffWitnessAtom);
    const [, setLimbooleDiffWitness] = useAtom(limbooleDiffWitnessAtom);
    const [, setAlloyDiffWitness] = useAtom(alloyDiffWitnessAtom);

    const [isNewSpecModalOpen, setIsNewSpecModalOpen] = useState(false);
    const isMobile = useIsMobile();
    const [permalinkInput, setPermalinkInput] = useState('');
    const [isLoadingFromPermalink, setIsLoadingFromPermalink] = useState(false);
    const [permalinkError, setPermalinkError] = useState('');

    const [isAnalyzeMode, setIsAnalyzeMode] = useAtom(isDiffAnalyzeModeAtom);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [isErrorMessageModalOpen, setIsErrorMessageModalOpen] = useState(false);

    // Same height rules as the playground: fitted to the window so Semantic Analysis stays visible.
    const editorSlotRef = useRef<HTMLDivElement>(null);
    const belowEditorRef = useRef<HTMLDivElement>(null);
    useFitPanelToWindow(editorSlotRef, belowEditorRef, !isMobile);
    const panelHeight = useAtomValue(panelHeightAtom);
    // The frame around the diff editor adds a 1px border on each side.
    const editorHeight = `calc(${panelHeight} - 2px)`;

    const openModal = () => setIsNewSpecModalOpen(true);
    const closeModal = () => setIsNewSpecModalOpen(false);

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

    const extractPermalinkParams = (url: string) => {
        try {
            const urlObj = new URL(url);
            const check = urlObj.searchParams.get('check');
            const permalink = urlObj.searchParams.get('p');
            return { check, permalink };
        } catch {
            // If URL parsing fails, try to extract from a simple permalink format
            const match = url.match(/[?&]check=([^&]+).*[?&]p=([^&]+)/);
            if (match) {
                return { check: match[1], permalink: match[2] };
            }
            return { check: null, permalink: null };
        }
    };

    const saveDiffComparisonCode = async (loadedCheck: string, loadedPermalink: string) => {
        const res = await getCodeByParmalink(loadedCheck, loadedPermalink);
        try {
            const metadata = {
                leftSideCodeId: res.data_id,
            };

            await saveCode(editorValue, language.short + 'SynDiff', permalink.permalink ?? null, metadata);
        } catch (error) {
            console.error('Failed to save diff comparison code:', error);
        }
    };

    const handleLoadSpecButton = async () => {
        if (!permalinkInput.trim()) return;

        setIsLoadingFromPermalink(true);
        setPermalinkError('');

        try {
            const { check, permalink } = extractPermalinkParams(permalinkInput);

            if (!check || !permalink) {
                throw new Error('Invalid permalink format. Please provide a valid URL with check and p parameters.');
            }

            const response = await getCodeByParmalink(check, permalink);
            setDiffComparisonCode(response.code);
            setDiffComparisonHistoryId(response.data_id);
            setPermalinkError('');
            // setPermalinkInput('');

            // Save the diff comparison code after successful load
            await saveDiffComparisonCode(check, permalink);
        } catch (error: any) {
            if (error.response && error.response.status === 404) {
                setPermalinkError('Code not found. Please check the permalink and try again.');
            } else {
                setPermalinkError(
                    error.message || 'Failed to load code from permalink. Please check the URL and try again.'
                );
            }
            setDiffComparisonCode('');
        } finally {
            setIsLoadingFromPermalink(false);
        }
    };

    const handlePermalinkKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            handleLoadSpecButton();
        }
    };

    const handleAnalyzeClick = async () => {
        // if diffComparisonCode is empty, show error modal
        if (!diffComparisonCode) {
            showErrorModal(
                'No Specification to compare with. Please load a specification using the permalink field above or from history.'
            );
            return;
        }
        // Entering analyze mode - run the semantic diff analysis
        setIsAnalyzeMode(true);
        setOutput('');
        setSmtDiffWitness(null);
        setLimbooleDiffWitness(null);
        setAlloyDiffWitness(null);

        try {
            setIsExecuting(true);
            const currentTool = toolExecutionMap[language.short + 'Diff'];
            // if currentTool is not in the map, show error modal
            if (currentTool) {
                currentTool().catch(() => {
                    setIsExecuting(false);
                    showErrorModal('Could not load the tool. Please check your internet connection and try again.');
                });
            } else {
                showErrorModal('You can not perform semantic analysis with different tools.');
                setIsExecuting(false);
            }
        } catch (err: any) {
            if (err.code === 'ERR_NETWORK') {
                showErrorModal('Network Error. Please check your internet connection.');
            } else if (err.response?.status === 413) {
                showErrorModal('Code too long. Please reduce the size of the code.');
            } else {
                showErrorModal(
                    `Something went wrong. If the problem persists, open an <a href="${fmpConfig.issues}" target="_blank">issue</a>`
                );
            }
        }
    };

    const showErrorModal = (message: string) => {
        setErrorMessage(message);
        setIsErrorMessageModalOpen(true);
    };

    const hideErrorModal = () => {
        setErrorMessage(null);
        setIsErrorMessageModalOpen(!isErrorMessageModalOpen);
    };

    const handleShowDiffViewClick = () => {
        if (isAnalyzeMode) {
            setIsAnalyzeMode(false);
        } else {
            setIsAnalyzeMode(true);
        }
    };

    const fullscreenLabel = isFullScreen ? 'Exit fullscreen' : 'Fullscreen';
    const hasPermalink = Boolean(permalink.check && permalink.permalink);

    const toolbar = (
        <>
            <Button variant='light' onClick={onBackToEditingClick}>
                <VscArrowLeft aria-hidden='true' />
                Back
            </Button>
            <IconButton label='New spec' onClick={openModal}>
                <VscNewFile />
            </IconButton>
            {hasPermalink && <CopyToClipboardBtn />}
            <IconButton label={fullscreenLabel} onClick={onFullScreenButtonClick}>
                {isFullScreen ? <AiOutlineFullscreenExit /> : <AiOutlineFullscreen />}
            </IconButton>
        </>
    );

    // Analysis options and the Semantic Analysis button of the current language.
    const AdditionalUi = diffToolInputUIMap[language.short];
    const analysisControls = (
        <div ref={belowEditorRef}>
            {AdditionalUi && (
                <div className='additional-input-ui'>
                    <AdditionalUi />
                </div>
            )}
            <Button
                variant='primary'
                block
                className='fmp-run-button'
                onClick={handleAnalyzeClick}
                disabled={isExecuting}
            >
                {isExecuting ? 'Analyzing...' : 'Semantic Analysis'}
            </Button>
        </div>
    );
    const editor = (
        <div ref={editorSlotRef} className='custom-code-editor'>
            <Suspense
                fallback={
                    <div className='editor-placeholder' style={{ height: editorHeight, border: 0 }} role='status'>
                        Loading editor…
                    </div>
                }
            >
                <CodeDiffEditor
                    height={editorHeight}
                    editorTheme={editorTheme}
                    originalValue={diffComparisonCode}
                    modifiedValue={editorValue}
                    readOnly={false}
                    showDiffActions={!!diffComparisonCode}
                    isAnalyzeMode={isAnalyzeMode}
                />
            </Suspense>
        </div>
    );
    const hasControls = language.short === 'SAT' || language.short === 'SMT' || language.short === 'ALS';

    let body: React.ReactNode;
    if (isAnalyzeMode && !isMobile && language.short === 'SMT') {
        // SMT: the output column spans the editor and the controls, with its buttons at the bottom.
        body = (
            <div className='analyze-mode-layout' style={{ display: 'flex', gap: 'var(--fmp-space-4)' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ overflow: 'hidden' }}>{editor}</div>
                    {analysisControls}
                </div>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                    {/* Absolutely positioned so the output never makes the column taller. */}
                    <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
                        <div style={{ position: 'absolute', inset: 0 }}>
                            <DiffOutput editorTheme={editorTheme} onFullScreenButtonClick={onFullScreenButtonClick} />
                        </div>
                    </div>
                    <div id='diff-navigation-portal-target' />
                </div>
            </div>
        );
    } else {
        body = (
            <>
                {!isAnalyzeMode ? (
                    editor
                ) : (
                    <div
                        className='analyze-mode-layout'
                        style={{
                            display: 'flex',
                            flexDirection: isMobile ? 'column' : 'row',
                            gap: 'var(--fmp-space-4)',
                            height: isMobile ? 'auto' : panelHeight,
                        }}
                    >
                        <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>{editor}</div>
                        <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
                            <DiffOutput editorTheme={editorTheme} onFullScreenButtonClick={onFullScreenButtonClick} />
                        </div>
                    </div>
                )}
                {hasControls && (
                    <div className='row'>
                        <div className='col-md-6'>{analysisControls}</div>
                        <div className='col-md-6' id='diff-navigation-portal-target'>
                            {/* Right half intentionally left for auxiliary controls or output previews */}
                        </div>
                    </div>
                )}
            </>
        );
    }

    return (
        <section className='fmp-panel' aria-labelledby='compare-panel-title'>
            <PanelHeader title='Compare' titleId='compare-panel-title' actions={toolbar} />
            <ConfirmModal
                isOpen={isNewSpecModalOpen}
                onClose={closeModal}
                title='New Spec'
                message={'Are you sure? This will reset the editor and the output areas'}
                onConfirm={handleReset}
            />
            <p className='fmp-help-text'>
                The left side shows the specification you compare with (read-only), the right side your current,
                editable code. Load a saved specification with its permalink below or from History. See the{' '}
                <a
                    href='https://www.youtube.com/playlist?list=PLGyeoukah9NYq9ULsIuADG2r2QjX530nf'
                    target='_blank'
                    rel='noopener noreferrer'
                >
                    <IoLogoYoutube aria-hidden='true' /> video tutorial
                </a>{' '}
                for details.
            </p>

            <div className='fmp-compare-load'>
                <input
                    id='permalink-input'
                    type='text'
                    className='fmp-input'
                    placeholder='Paste a permalink to compare with'
                    aria-label='Permalink of the specification to compare with'
                    value={permalinkInput}
                    onChange={(e) => setPermalinkInput(e.target.value)}
                    onKeyDown={handlePermalinkKeyDown}
                />
                <Button
                    variant='light'
                    onClick={handleLoadSpecButton}
                    disabled={!permalinkInput.trim() || isLoadingFromPermalink}
                >
                    {isLoadingFromPermalink ? 'Loading...' : 'Load spec'}
                </Button>
                <Button variant='light' onClick={handleShowDiffViewClick}>
                    Toggle diff view
                </Button>
            </div>
            {permalinkError && (
                <p role='alert' className='fmp-status fmp-status--error'>
                    {permalinkError}
                </p>
            )}
            {diffComparisonCode && !permalinkError && (
                <p role='status' className='fmp-status fmp-status--ok'>
                    ✓ Specification loaded for comparison
                </p>
            )}

            {body}

            {errorMessage && (
                <MessageModal
                    isErrorMessageModalOpen={isErrorMessageModalOpen}
                    setIsErrorMessageModalOpen={hideErrorModal}
                    toggleErrorMessageModal={hideErrorModal}
                    title='Error'
                    errorMessage={errorMessage}
                />
            )}
        </section>
    );
};

export default DiffViewArea;
