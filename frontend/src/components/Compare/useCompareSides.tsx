import { useEffect, useState } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import {
    jotaiStore,
    compareLoadRequestAtom,
    diffComparisonCodeAtom,
    diffComparisonHistoryIdAtom,
    diffComparisonSourceAtom,
    diffCurrentSourceAtom,
    editorValueAtom,
    languageAtom,
    permalinkAtom,
    type CompareSource,
} from '@/atoms';
import { saveCode } from '@/api/playgroundApi';
import ConfirmModal from '@/components/Utils/Modals/ConfirmModal';
import type { PickedSpec } from './specSources';

/**
 * Loading specs into the two sides of the Compare view: Previous (left, read-only) and
 * Current (right, the editor), plus swapping them.
 */
export function useCompareSides() {
    const [comparisonCode, setComparisonCode] = useAtom(diffComparisonCodeAtom);
    const [comparisonHistoryId, setComparisonHistoryId] = useAtom(diffComparisonHistoryIdAtom);
    const [previousSource, setPreviousSource] = useAtom(diffComparisonSourceAtom);
    const [currentSource, setCurrentSource] = useAtom(diffCurrentSourceAtom);
    const [editorValue, setEditorValue] = useAtom(editorValueAtom);
    const language = useAtomValue(languageAtom);
    const permalink = useAtomValue(permalinkAtom);
    const [pendingCurrent, setPendingCurrent] = useState<PickedSpec | null>(null);

    const isCurrentEdited = currentSource !== null && editorValue !== currentSource.code;

    const loadPrevious = (spec: PickedSpec) => {
        setComparisonCode(spec.code);
        setComparisonHistoryId(spec.historyId);
        setPreviousSource({ ...spec });
        // Loading never saves anything; a comparison is saved when it is analysed or shared.
    };

    /**
     * Makes sure Previous is a saved spec and returns its history id, so a comparison can point to
     * it (meta.leftSideCodeId). Content from an upload or the editor is saved once, here.
     */
    const ensurePreviousSaved = async (): Promise<number | null> => {
        const id = jotaiStore.get(diffComparisonHistoryIdAtom);
        const code = jotaiStore.get(diffComparisonCodeAtom);
        if (id !== null || !code) return id;
        const response = await saveCode(code, language.short, null, { comparePrevious: true });
        const newId: number | null = response?.data?.id ?? null;
        if (newId !== null) {
            setComparisonHistoryId(newId);
            setPreviousSource((source) => (source ? { ...source, historyId: newId } : source));
        }
        return newId;
    };

    /** Saves the comparison (Previous + Current) and returns a link that reopens it. */
    const createComparisonLink = async (): Promise<string | null> => {
        const previousId = await ensurePreviousSaved();
        if (previousId === null) return null;
        const response = await saveCode(
            jotaiStore.get(editorValueAtom),
            language.short + 'SynDiff',
            permalink.permalink ?? null,
            { leftSideCodeId: previousId }
        );
        const saved = response?.data;
        return saved?.permalink ? `${window.location.origin}/?check=${saved.check}&p=${saved.permalink}` : null;
    };

    const applyCurrent = (spec: PickedSpec) => {
        setEditorValue(spec.code);
        setCurrentSource({ ...spec });
    };

    /** Replaces the editor content; asks first if the editor holds code that was not loaded as-is. */
    const loadCurrent = (spec: PickedSpec) => {
        const hasOwnCode = editorValue.trim() !== '' && (currentSource === null || isCurrentEdited);
        if (hasOwnCode) setPendingCurrent(spec);
        else applyCurrent(spec);
    };

    // Loads requested from outside the Compare view (History drawer) go through the same path.
    const [loadRequest, setLoadRequest] = useAtom(compareLoadRequestAtom);
    useEffect(() => {
        if (!loadRequest) return;
        if (loadRequest.target === 'previous') loadPrevious(loadRequest.spec);
        else loadCurrent(loadRequest.spec);
        setLoadRequest(null);
    }, [loadRequest]);

    const swap = () => {
        if (!comparisonCode) return;
        const newPrevious: CompareSource =
            currentSource && !isCurrentEdited
                ? { ...currentSource }
                : { label: 'Your editor', detail: 'swapped', historyId: null, code: editorValue };
        const newCurrent: CompareSource = previousSource
            ? { ...previousSource }
            : { label: 'Previous spec', historyId: comparisonHistoryId, code: comparisonCode };
        setComparisonCode(newPrevious.code);
        setComparisonHistoryId(newPrevious.historyId);
        setPreviousSource(newPrevious);
        setEditorValue(newCurrent.code);
        setCurrentSource(newCurrent);
    };

    const describe = (source: CompareSource | null, edited: boolean, fallback: string) => {
        if (!source) return fallback;
        const detail = edited ? 'edited' : source.detail;
        return detail ? `${source.label} · ${detail}` : source.label;
    };

    const confirmReplaceCurrent = (
        <ConfirmModal
            isOpen={pendingCurrent !== null}
            onClose={() => setPendingCurrent(null)}
            title='Replace your code?'
            message='The code in your editor will be replaced. Run it first if you want to keep it in your history.'
            onConfirm={() => {
                if (pendingCurrent) applyCurrent(pendingCurrent);
                setPendingCurrent(null);
            }}
        />
    );

    return {
        hasPrevious: comparisonCode !== '',
        previousLabel: describe(previousSource, false, comparisonCode ? 'Loaded spec' : 'Load a spec to compare with'),
        currentLabel: describe(currentSource, isCurrentEdited, 'Your editor'),
        loadPrevious,
        loadCurrent,
        swap,
        ensurePreviousSaved,
        createComparisonLink,
        confirmReplaceCurrent,
    };
}

export type CompareSides = ReturnType<typeof useCompareSides>;
