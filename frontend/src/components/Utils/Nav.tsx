import React, { useContext, useState } from 'react';
import { useAtom, useSetAtom } from 'jotai';
import { VscDiffSingle, VscLayoutSidebarLeft, VscLayoutSidebarRight } from 'react-icons/vsc';
import { Tooltip } from 'react-tooltip';
import { FaGithub } from 'react-icons/fa';
import {
    MdDarkMode,
    MdDeleteOutline,
    MdDownload,
    MdHistory,
    MdLightMode,
    MdLogin,
    MdLogout,
    MdOutlineAccountCircle,
    MdOutlineMenu,
} from 'react-icons/md';
import { ActionMenu, ActionMenuDivider, ActionMenuItem, Button, buttonClassName, IconButton } from '@/components/ui';
import { useIsMobile } from '@/hooks/useMediaQuery';
import AuthContext from '@/contexts/AuthContext';
import DrawerComponent from '@/components/Utils/DrawerComponent';
import CustomSnackbar from '@/components/Utils/Modals/CustomSnackbar';
import ConfirmModal from '@/components/Utils/Modals/ConfirmModal';
import { downloadUserData, deleteProfile, getMetadataByPermalink, getCodeById } from '@/api/playgroundApi';
import axiosAuth from '@/api/axiosAuth';
import SessionExpiredModal from '@/components/Utils/Modals//SessionExpiredModal';
import {
    compareLoadRequestAtom,
    originalCodeAtom,
    editorValueAtom,
    languageAtom,
    isDiffViewModeAtom,
    isDiffAnalyzeModeAtom,
    diffComparisonCodeAtom,
    diffComparisonHistoryIdAtom,
    permalinkAtom,
    smtDiffOptionsAtom,
    limbooleDiffOptionsAtom,
    alloyDiffOptionsAtom,
    smtDiffWitnessAtom,
    limbooleDiffWitnessAtom,
    alloyDiffWitnessAtom,
} from '@/atoms';
import { fmpConfig } from '@/ToolMaps';
import { firstLine, relativeTime } from '@/components/Compare/specSources';
import type { HistoryItemAction, HistoryItemDTO } from '@/components/HistoryDrawer/types';
import '@/assets/style/Nav.css';

interface NavbarProps {
    isDarkTheme: boolean;
    setIsDarkTheme: (value: boolean) => void;
}

const Navbar: React.FC<NavbarProps> = ({ isDarkTheme, setIsDarkTheme }) => {
    const [editorValue, setEditorValue] = useAtom(editorValueAtom);
    const [language, setLanguage] = useAtom(languageAtom);
    const [isDiffViewMode, setIsDiffViewMode] = useAtom(isDiffViewModeAtom);
    const [, setIsDiffAnalyzeMode] = useAtom(isDiffAnalyzeModeAtom);
    const [, setDiffComparisonCode] = useAtom(diffComparisonCodeAtom);
    const [, setDiffComparisonHistoryId] = useAtom(diffComparisonHistoryIdAtom);
    const setCompareLoadRequest = useSetAtom(compareLoadRequestAtom);
    const setOriginalCode = useSetAtom(originalCodeAtom);
    const [, setPermalink] = useAtom(permalinkAtom);
    const [, setSmtDiffOption] = useAtom(smtDiffOptionsAtom);
    const [, setLimbooleDiffOption] = useAtom(limbooleDiffOptionsAtom);
    const [, setAlloyDiffOption] = useAtom(alloyDiffOptionsAtom);
    const [, setSmtDiffWitness] = useAtom(smtDiffWitnessAtom);
    const [, setLimbooleDiffWitness] = useAtom(limbooleDiffWitnessAtom);
    const [, setAlloyDiffWitness] = useAtom(alloyDiffWitnessAtom);
    const authContext = useContext(AuthContext);
    const isLoggedIn = authContext?.isLoggedIn ?? false;
    const setIsLoggedIn = authContext?.setIsLoggedIn ?? (() => {});
    const [isDrawerOpen, setDrawerOpen] = useState(false);
    const [snackbarMessage, setSnackbarMessage] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);

    function handleLogout() {
        axiosAuth
            .get(`${import.meta.env.VITE_FMP_API_URL}/logout`)
            .then((_res) => {
                setIsLoggedIn(false);
                setSnackbarMessage('Logout successful');
            })
            .catch((err) => {
                console.log(err);
            });
    }

    /**
     * Fetch the user history from the API.
     * @todo: This function is moved to DrawerComponent.jsx.  Remove this function if it's not used anywhere else.
     * @param {*} pageNumber
     */
    const handleUserDataDownload = async () => {
        try {
            await downloadUserData()
                .then((res) => {
                    const user = res.email;
                    const history = res.data;
                    const data = { user, history };
                    const url = window.URL.createObjectURL(new Blob([JSON.stringify(data)]));
                    const link = document.createElement('a');
                    link.href = url;
                    link.setAttribute('download', `${user}.json`);
                    document.body.appendChild(link);
                    link.click();
                })
                .catch((err) => {
                    console.log(err);
                });
        } catch (error) {
            console.error('Error fetching data:', error);
        }
    };

    const handleUserProfileDelete = async () => {
        try {
            await deleteProfile()
                .then((res) => {
                    console.log(res);
                    setIsLoggedIn(false);
                })
                .catch((err) => {
                    console.log(err);
                });
        } catch (error) {
            console.error('Error fetching data:', error);
        }
    };

    const handleDrawerOpen = () => {
        setDrawerOpen(true);
    };

    const handleDrawerClose = () => {
        setDrawerOpen(false);
    };

    const handleSnackbarClose = () => {
        setSnackbarMessage('');
    };

    /**
     * Handle the drawer item click. Update the state in the Playground component to set the code in the Editor
     * @param {*} check  - The short name of the tool.
     * @param {*} permalink - The for the specification.
     * @param {*} code - Specification code.
     * @param {*} itemId - The history item ID (optional).
     */
    const handleDrawerItemClick = async (check: string, permalinkParam: string, code: string, itemId?: number) => {
        // A diff run (e.g. ``SMTSemDiff``) reopens the diff editor with both of its scripts.
        if (/SemDiff$/.test(check)) {
            await openDiffHistoryItem(check, permalinkParam, code);
            return;
        }
        if (isDiffViewMode) {
            // In the Compare view a click loads the spec as Previous (same as its "Load as Previous" button).
            setCompareLoadRequest({
                target: 'previous',
                spec: { code, label: firstLine(code), detail: 'from History', historyId: itemId ?? null },
            });
        } else {
            // In normal mode, load into main editor
            setEditorValue(code);
            const options = Object.entries(fmpConfig.tools).map(([key, tool]) => ({
                id: key,
                value: tool.extension,
                label: tool.name,
                short: tool.shortName,
            }));
            const selectedOption = options.find((option) => option.short === check);
            if (selectedOption) {
                setLanguage(selectedOption);
            }
            window.history.pushState(null, '', `/?check=${check}&p=${permalinkParam}`);
            const info = document.getElementById('info');
            if (info) {
                info.innerText = '';
            }
        }
    };

    /**
     * Open a saved diff run in the diff editor: the run's own code is the current (right)
     * script, and meta.leftSideCodeId points to the previous (left) script.
     */
    const openDiffHistoryItem = async (check: string, permalinkParam: string, code: string) => {
        const baseCheck = check.replace(/SemDiff$/, '');
        const tool = Object.entries(fmpConfig.tools).find(([, t]) => t.shortName === baseCheck);
        if (tool) {
            const [key, t] = tool;
            setLanguage({ id: key, value: t.extension, label: t.name, short: t.shortName });
        }

        let previousCode = '';
        let previousId: number | null = null;
        let diffOption: string | undefined;
        try {
            const metadataResponse = await getMetadataByPermalink(check, permalinkParam);
            const parsed = typeof metadataResponse === 'string' ? JSON.parse(metadataResponse) : metadataResponse;
            diffOption = parsed?.meta?.diff_option;
            const leftSideCodeId = parsed?.meta?.leftSideCodeId;
            if (leftSideCodeId !== undefined && leftSideCodeId !== null) {
                const originalRes = await getCodeById(leftSideCodeId);
                previousCode = originalRes?.code ?? '';
                previousId = leftSideCodeId;
            }
        } catch (error) {
            console.error('Failed to load the previous script of the diff history item:', error);
        }

        if (diffOption) {
            if (baseCheck === 'SMT') setSmtDiffOption(diffOption);
            else if (baseCheck === 'SAT') setLimbooleDiffOption(diffOption);
            else if (baseCheck === 'ALS') setAlloyDiffOption(diffOption);
        }

        setIsDiffAnalyzeMode(false);
        setSmtDiffWitness(null);
        setLimbooleDiffWitness(null);
        setAlloyDiffWitness(null);
        setEditorValue(code);
        setDiffComparisonCode(previousCode);
        setDiffComparisonHistoryId(previousId);
        setPermalink({ check, permalink: permalinkParam });
        setIsDiffViewMode(true);
        window.history.pushState(null, '', `/?check=${check}&p=${permalinkParam}`);
    };

    // Extra buttons on History entries: load into a side of the Compare view, or open Compare.
    const historyItemActions = (item: HistoryItemDTO): HistoryItemAction[] => {
        if (item.check.endsWith('Diff')) return []; // saved comparisons open as a whole
        if (isDiffViewMode) {
            return [
                { id: 'previous', label: 'Load as Previous', icon: <VscLayoutSidebarLeft aria-hidden='true' /> },
                { id: 'current', label: 'Load as Current', icon: <VscLayoutSidebarRight aria-hidden='true' /> },
            ];
        }
        return item.check === language.short
            ? [{ id: 'compare', label: 'Compare with current', icon: <VscDiffSingle aria-hidden='true' /> }]
            : [];
    };

    const handleHistoryItemAction = (actionId: string, item: HistoryItemDTO, code: string) => {
        const spec = {
            code,
            label: item.title || firstLine(code),
            detail: relativeTime(item.time_iso, item.time),
            historyId: item.id,
        };
        if (actionId === 'compare') {
            // Open the Compare view with the current editor as Current and this spec as Previous.
            setOriginalCode(editorValue);
            setIsDiffAnalyzeMode(false);
            setIsDiffViewMode(true);
            setCompareLoadRequest({ target: 'previous', spec });
        } else if (actionId === 'previous' || actionId === 'current') {
            setCompareLoadRequest({ target: actionId, spec });
        }
    };

    const openModal = () => setIsModalOpen(true);
    const closeModal = () => setIsModalOpen(false);

    const isPhone = useIsMobile();
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
    const [accountAnchor, setAccountAnchor] = useState<HTMLElement | null>(null);
    const closeMenus = () => {
        setMenuAnchor(null);
        setAccountAnchor(null);
    };
    // The icon shows what you switch to: a moon in light mode, a sun in dark mode.
    const themeLabel = isDarkTheme ? 'Switch to light theme' : 'Switch to dark theme';
    const toggleTheme = () => setIsDarkTheme(!isDarkTheme);

    // Close the menu first, then run the action.
    const fromMenu = (action: () => void) => () => {
        closeMenus();
        action();
    };

    const accountItems = (
        <>
            <ActionMenuItem
                icon={<MdDownload />}
                label='Download your data'
                onClick={fromMenu(handleUserDataDownload)}
            />
            <ActionMenuItem icon={<MdDeleteOutline />} label='Delete profile' onClick={fromMenu(openModal)} />
        </>
    );

    return (
        <div>
            <ConfirmModal
                isOpen={isModalOpen}
                onClose={closeModal}
                title='Delete Profile'
                message={`This is a destructive action. This will unlink all specifications from your history (this information will be lost forever).
        Are you sure you want to delete your profile?`}
                onConfirm={handleUserProfileDelete}
            />
            <SessionExpiredModal />
            <Tooltip id='nav-tooltip' />
            <header className='header'>
                <a href='/' className='nav-brand'>
                    <img className='nav-se-logo' src='/logo_se.png' alt='' />
                    <span className='nav-title'>FM Playground</span>
                </a>

                <nav className='nav-right' aria-label='Account and settings'>
                    {isPhone ? (
                        <>
                            <IconButton label='History' tooltipId={null} onClick={handleDrawerOpen}>
                                <MdHistory />
                            </IconButton>
                            <IconButton
                                label='Menu'
                                tooltipId={null}
                                aria-haspopup='true'
                                aria-expanded={Boolean(menuAnchor)}
                                onClick={(e) => setMenuAnchor(e.currentTarget)}
                            >
                                <MdOutlineMenu />
                            </IconButton>
                            <ActionMenu
                                title='Menu'
                                anchorEl={menuAnchor}
                                open={Boolean(menuAnchor)}
                                onClose={closeMenus}
                            >
                                {isLoggedIn ? (
                                    <>
                                        <ActionMenuItem
                                            icon={<MdLogout />}
                                            label='Logout'
                                            onClick={fromMenu(handleLogout)}
                                        />
                                        {accountItems}
                                    </>
                                ) : (
                                    <ActionMenuItem
                                        icon={<MdLogin />}
                                        label='Login'
                                        onClick={fromMenu(() => window.location.assign('/login'))}
                                    />
                                )}
                                <ActionMenuDivider />
                                <ActionMenuItem
                                    icon={isDarkTheme ? <MdLightMode /> : <MdDarkMode />}
                                    label={themeLabel}
                                    onClick={fromMenu(toggleTheme)}
                                />
                                <ActionMenuItem
                                    icon={<FaGithub />}
                                    label='Source code on GitHub'
                                    href={fmpConfig.repository}
                                    onClick={closeMenus}
                                />
                            </ActionMenu>
                        </>
                    ) : (
                        <>
                            <Button variant='light' onClick={handleDrawerOpen}>
                                History
                            </Button>
                            {isLoggedIn ? (
                                <>
                                    <Button variant='light' onClick={handleLogout}>
                                        Logout
                                    </Button>
                                    <IconButton
                                        label='Account'
                                        tooltipId='nav-tooltip'
                                        aria-haspopup='true'
                                        aria-expanded={Boolean(accountAnchor)}
                                        onClick={(e) => setAccountAnchor(e.currentTarget)}
                                    >
                                        <MdOutlineAccountCircle />
                                    </IconButton>
                                    <ActionMenu
                                        title='Account'
                                        anchorEl={accountAnchor}
                                        open={Boolean(accountAnchor)}
                                        onClose={closeMenus}
                                    >
                                        {accountItems}
                                    </ActionMenu>
                                </>
                            ) : (
                                <a className={buttonClassName('primary')} href='/login'>
                                    Login
                                </a>
                            )}
                            <IconButton label={themeLabel} tooltipId='nav-tooltip' onClick={toggleTheme}>
                                {isDarkTheme ? <MdLightMode /> : <MdDarkMode />}
                            </IconButton>
                            <a
                                className='fmp-icon-btn'
                                href={fmpConfig.repository}
                                target='_blank'
                                rel='noopener noreferrer'
                                aria-label='Source code on GitHub'
                                data-tooltip-id='nav-tooltip'
                                data-tooltip-content='Source code on GitHub'
                            >
                                <FaGithub />
                            </a>
                        </>
                    )}
                </nav>
                <DrawerComponent
                    isOpen={isDrawerOpen}
                    onClose={handleDrawerClose}
                    onItemSelect={handleDrawerItemClick}
                    itemActions={historyItemActions}
                    onItemAction={handleHistoryItemAction}
                    clickActionId={isDiffViewMode ? 'previous' : undefined}
                    isDarkTheme={isDarkTheme}
                    isLoggedIn={isLoggedIn}
                    selectedTool={language.short}
                />
            </header>

            <CustomSnackbar message={snackbarMessage} onClose={handleSnackbarClose} />
        </div>
    );
};

export default Navbar;
