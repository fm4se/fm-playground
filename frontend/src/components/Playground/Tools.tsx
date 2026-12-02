import React, { useEffect, useState } from 'react';
import Select from 'react-select';
import { useSelectStyles } from '@/components/ui/selectStyles';
import { fmpConfig } from '@/ToolMaps';
import '@/assets/style/Playground.css';

export type LanguageProps = {
    id: string;
    value: string;
    label: string;
    short: string;
};
interface ToolsProps {
    onChange: (selectedOption: any) => void;
    selected: LanguageProps;
    editorTheme: string;
    isDisabled?: boolean;
    isDiffViewMode?: boolean;
    onExitDiffMode?: () => void;
}

const Tools: React.FC<ToolsProps> = (props: ToolsProps) => {
    const [options, setOptions] = useState<{ id: string; value: string; label: string; short: string }[]>([]);
    const selectStyles = useSelectStyles();

    useEffect(() => {
        const generatedOptions = Object.entries(fmpConfig.tools).map(([key, tool]) => ({
            id: key,
            value: tool.extension,
            label: tool.name,
            short: tool.shortName,
        }));
        setOptions(generatedOptions);
    }, []);

    // Create a temporary diff option when in diff view mode
    const displayValue = props.isDiffViewMode
        ? {
              id: props.selected.id + '-diff',
              value: props.selected.value,
              label: props.selected.label + ' Diff',
              short: props.selected.short + 'Diff',
          }
        : props.selected;

    const handleChange = (selectedOption: any) => {
        // If in diff mode and user selects a different tool, exit diff mode
        if (props.isDiffViewMode && selectedOption.short !== displayValue.short) {
            if (props.onExitDiffMode) {
                props.onExitDiffMode();
            }
            // Then apply the tool change
            props.onChange(selectedOption);
        } else if (!props.isDiffViewMode) {
            // Normal mode - just change the tool
            props.onChange(selectedOption);
        }
    };

    return (
        <div className='tools'>
            <Select
                className='basic-single react-select-container'
                classNamePrefix='select'
                defaultValue={options[0]}
                isDisabled={props.isDisabled || false}
                isLoading={false}
                isClearable={false}
                isRtl={false}
                isSearchable={true}
                name='color'
                options={options}
                onChange={handleChange}
                value={displayValue}
                menuPortalTarget={document.body}
                styles={selectStyles}
            />
        </div>
    );
};

export default Tools;
