import React, { useState } from 'react';
import { VscArrowSwap, VscChevronDown } from 'react-icons/vsc';
import { ActionMenu, IconButton } from '@/components/ui';
import SpecPicker from './SpecPicker';
import type { CompareSides } from './useCompareSides';
import './compare.css';

interface SideProps {
    role: string;
    source: string;
    onLoadClick: (anchor: HTMLElement) => void;
    menuOpen: boolean;
    /** Highlight the Load button (Previous is still empty). */
    emphasize?: boolean;
}

const Side: React.FC<SideProps> = ({ role, source, onLoadClick, menuOpen, emphasize = false }) => (
    <div className='fmp-compare-side'>
        <span className='fmp-compare-side__role'>{role}</span>
        <span className='fmp-compare-side__source' title={source}>
            {source}
        </span>
        <button
            type='button'
            className={`fmp-compare-side__load${emphasize ? ' fmp-compare-side__load--emphasis' : ''}`}
            aria-haspopup='true'
            aria-expanded={menuOpen}
            aria-label={`Load a specification into ${role}`}
            onClick={(e) => onLoadClick(e.currentTarget)}
        >
            Load
            <VscChevronDown aria-hidden='true' />
        </button>
    </div>
);

/** "Previous" and "Current" headers above the diff editor, with Load menus and a Swap button. */
const CompareSideHeaders: React.FC<{ sides: CompareSides }> = ({ sides }) => {
    const [previousAnchor, setPreviousAnchor] = useState<HTMLElement | null>(null);
    const [currentAnchor, setCurrentAnchor] = useState<HTMLElement | null>(null);

    return (
        <>
            <div className='fmp-compare-sides'>
                <Side
                    role='Previous'
                    source={sides.previousLabel}
                    onLoadClick={setPreviousAnchor}
                    menuOpen={Boolean(previousAnchor)}
                    emphasize={!sides.hasPrevious}
                />
                <IconButton label='Swap Previous and Current' onClick={sides.swap} disabled={!sides.hasPrevious}>
                    <VscArrowSwap />
                </IconButton>
                <Side
                    role='Current'
                    source={sides.currentLabel}
                    onLoadClick={setCurrentAnchor}
                    menuOpen={Boolean(currentAnchor)}
                />
            </div>

            <ActionMenu
                title='Load into Previous'
                anchorEl={previousAnchor}
                open={Boolean(previousAnchor)}
                onClose={() => setPreviousAnchor(null)}
            >
                {previousAnchor && (
                    <SpecPicker
                        onPick={(spec) => {
                            setPreviousAnchor(null);
                            sides.loadPrevious(spec);
                        }}
                    />
                )}
            </ActionMenu>
            <ActionMenu
                title='Load into Current'
                anchorEl={currentAnchor}
                open={Boolean(currentAnchor)}
                onClose={() => setCurrentAnchor(null)}
            >
                {currentAnchor && (
                    <SpecPicker
                        onPick={(spec) => {
                            setCurrentAnchor(null);
                            sides.loadCurrent(spec);
                        }}
                    />
                )}
            </ActionMenu>
            {sides.confirmReplaceCurrent}
        </>
    );
};

export default CompareSideHeaders;
