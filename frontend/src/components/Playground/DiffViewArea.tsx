import React, { useState, useRef, Suspense } from 'react';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { useFitPanelToWindow } from '@/hooks/useFitPanelToWindow';
import { useAtom, useAtomValue } from 'jotai';
import CompareSideHeaders from '@/components/Compare/CompareSideHeaders';
import { useCompareSides } from '@/components/Compare/useCompareSides';
import { VscArrowLeft, VscLink, VscNewFile, VscQuestion } from 'react-icons/vsc';
import { ActionMenu, Button, IconButton, PanelHeader, SegmentedControl } from '@/components/ui';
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
    smtDiffWitnessAtom,
    limbooleDiffWitnessAtom,
    alloyDiffWitnessAtom,
} from '@/atoms';
import ConfirmModal from '@/components/Utils/Modals/ConfirmModal';
import MessageModal from '@/components/Utils/Modals/MessageModal';
import { Snackbar } from '@mui/material';
import DiffOutput from './DiffOutput';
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
    const [, setPermalink] = useAtom(permalinkAtom);
    const [language] = useAtom(languageAtom);
    const [isFullScreen] = useAtom(isFullScreenAtom);
    const [isExecuting, setIsExecuting] = useAtom(isExecutingAtom);
    const diffComparisonCode = useAtomValue(diffComparisonCodeAtom);
    const sides = useCompareSides();
    const [, setSmtDiffWitness] = useAtom(smtDiffWitnessAtom);
    const [, setLimbooleDiffWitness] = useAtom(limbooleDiffWitnessAtom);
    const [, setAlloyDiffWitness] = useAtom(alloyDiffWitnessAtom);

    const [isNewSpecModalOpen, setIsNewSpecModalOpen] = useState(false);
    const [helpAnchor, setHelpAnchor] = useState<HTMLElement | null>(null);
    const [hasRunAnalysis, setHasRunAnalysis] = useState(false);
    // Phones stack the results under the editor: bring them into view when they are asked for.
    const resultsRef = useRef<HTMLDivElement>(null);
    const showResultsOnPhone = () => {
        if (isMobile) setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    };
    const isMobile = useIsMobile();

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

    const handleAnalyzeClick = async () => {
        // if diffComparisonCode is empty, show error modal
        if (!diffComparisonCode) {
            showErrorModal(
                'There is no specification to compare with yet. Choose one on the left (Previous) side first.'
            );
            return;
        }
        // Entering analyze mode - run the semantic diff analysis
        setIsAnalyzeMode(true);
        setHasRunAnalysis(true);
        showResultsOnPhone();
        setOutput('');
        setSmtDiffWitness(null);
        setLimbooleDiffWitness(null);
        setAlloyDiffWitness(null);

        try {
            setIsExecuting(true);
            // The saved comparison must be able to restore Previous, so save it first if needed.
            await sides.ensurePreviousSaved().catch((error) => console.error('Could not save Previous:', error));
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

    // "Syntax" shows both specs side by side; "Semantic" shows the editor next to the analysis output.
    const viewSwitch = (
        <SegmentedControl
            label='View'
            className='fmp-compare-view-switch'
            options={[
                { value: 'syntax', label: 'Syntax' },
                { value: 'semantic', label: 'Semantic' },
            ]}
            value={isAnalyzeMode ? 'semantic' : 'syntax'}
            onChange={(view) => {
                setIsAnalyzeMode(view === 'semantic');
                if (view === 'semantic') showResultsOnPhone();
            }}
        />
    );

    const fullscreenLabel = isFullScreen ? 'Exit fullscreen' : 'Fullscreen';
    const [linkMessage, setLinkMessage] = useState('');
    const copyComparisonLink = async () => {
        try {
            const link = await sides.createComparisonLink();
            if (!link) {
                setLinkMessage('Load a spec into Previous first.');
                return;
            }
            await navigator.clipboard.writeText(link);
            setLinkMessage('Comparison link copied');
        } catch {
            setLinkMessage('Could not create a link. Please try again.');
        }
    };

    const toolbar = (
        <>
            {isMobile ? (
                <>
                    <IconButton label='Back to the editor' onClick={onBackToEditingClick}>
                        <VscArrowLeft />
                    </IconButton>
                </>
            ) : (
                <>
                    <Button variant='light' onClick={onBackToEditingClick}>
                        <VscArrowLeft aria-hidden='true' />
                        Back
                    </Button>
                    {viewSwitch}
                </>
            )}
            {/* Phones: too little room in the header; New spec stays in the playground. */}
            {!isMobile && (
                <IconButton label='New spec' onClick={openModal}>
                    <VscNewFile />
                </IconButton>
            )}
            <IconButton label='Copy comparison link' onClick={copyComparisonLink}>
                <VscLink />
            </IconButton>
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
    const results =
        hasRunAnalysis || isExecuting ? (
            <DiffOutput editorTheme={editorTheme} onFullScreenButtonClick={onFullScreenButtonClick} />
        ) : (
            <div className='plain-output-box fmp-results-placeholder'>
                Run Semantic Analysis to see the results here.
            </div>
        );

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
                        <div style={{ position: 'absolute', inset: 0 }}>{results}</div>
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
                        <div ref={resultsRef} style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
                            {results}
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
            <PanelHeader
                title='Compare'
                titleId='compare-panel-title'
                leading={
                    <IconButton
                        label='How Compare works'
                        aria-haspopup='true'
                        aria-expanded={Boolean(helpAnchor)}
                        onClick={(e) => setHelpAnchor(e.currentTarget)}
                    >
                        <VscQuestion />
                    </IconButton>
                }
                actions={toolbar}
            />
            <ConfirmModal
                isOpen={isNewSpecModalOpen}
                onClose={closeModal}
                title='New Spec'
                message={'Are you sure? This will reset the editor and the output areas'}
                onConfirm={handleReset}
            />
            <ActionMenu
                title='How Compare works'
                anchorEl={helpAnchor}
                open={Boolean(helpAnchor)}
                onClose={() => setHelpAnchor(null)}
            >
                <div className='fmp-help-popover'>
                    <p>
                        <strong>Previous</strong> (left, read-only) is the specification you compare with.{' '}
                        <strong>Current</strong> (right) is the code in your editor.
                    </p>
                    <p>
                        Use <strong>Load</strong> above either side to open a link, a file or one of your recent specs.
                        In History, each spec also has Load as Previous and Load as Current.
                    </p>
                    <p>
                        <strong>Semantic Analysis</strong> compares what the two specifications mean, e.g. a witness
                        both accept, or one only Previous accepts.
                    </p>
                    <p>
                        <a
                            href='https://www.youtube.com/playlist?list=PLGyeoukah9NYq9ULsIuADG2r2QjX530nf'
                            target='_blank'
                            rel='noopener noreferrer'
                        >
                            <IoLogoYoutube aria-hidden='true' /> Watch the video tutorial
                        </a>
                    </p>
                </div>
            </ActionMenu>

            {isMobile && viewSwitch}
            {isAnalyzeMode && !isMobile ? (
                <div className='fmp-compare-results-head'>
                    <div className='fmp-compare-results-head__sides'>
                        <CompareSideHeaders sides={sides} />
                    </div>
                    <div className='fmp-compare-results-head__title'>Results</div>
                </div>
            ) : (
                <CompareSideHeaders sides={sides} />
            )}

            {body}

            <Snackbar
                anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
                open={linkMessage !== ''}
                onClose={() => setLinkMessage('')}
                autoHideDuration={2500}
                message={linkMessage}
            />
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
