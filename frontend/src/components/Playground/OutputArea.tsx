import React from 'react';
import { useAtom } from 'jotai';
import { AiOutlineFullscreen, AiOutlineFullscreenExit } from 'react-icons/ai';
import { isFullScreenAtom, languageAtom } from '@/atoms';
import { additonalOutputAreaUiMap, toolOutputMap } from '@/ToolMaps';
import { IconButton, PanelHeader } from '@/components/ui';

interface OutputAreaProps {
    onFullScreenButtonClick: () => void;
}

const OutputArea: React.FC<OutputAreaProps> = ({ onFullScreenButtonClick }) => {
    const [language] = useAtom(languageAtom);
    const [isFullScreen] = useAtom(isFullScreenAtom);

    const AdditionalUi = additonalOutputAreaUiMap[language.short];
    const OutputComponent = toolOutputMap[language.short];
    const fullscreenLabel = isFullScreen ? 'Exit fullscreen' : 'Fullscreen';

    return (
        <section className='fmp-panel' aria-labelledby='output-panel-title'>
            <PanelHeader
                title='Output'
                titleId='output-panel-title'
                actions={
                    <IconButton label={fullscreenLabel} onClick={onFullScreenButtonClick}>
                        {isFullScreen ? <AiOutlineFullscreenExit /> : <AiOutlineFullscreen />}
                    </IconButton>
                }
            />
            {OutputComponent ? <OutputComponent /> : <div>No output component available for {language.short}</div>}
            {/* Tool notes (e.g. the nuXmv copyright notice) go below the output so the output box
                starts on the same line as the editor. */}
            {AdditionalUi && (
                <div className='fmp-output-notes'>
                    <AdditionalUi />
                </div>
            )}
        </section>
    );
};

export default OutputArea;
