import { useState } from 'react';
import Select, { SingleValue } from 'react-select';
import { OptionRow } from '@/components/ui/Panel';
import { useSelectStyles } from '@/components/ui/selectStyles';
import { useAtom } from 'jotai';
import { limbooleDiffOptionsAtom, limbooleDiffFilterAtom } from '@/atoms';

const LimbooleDiffOptions = () => {
    // current-vs-left (Not Previous But Current), left-vs-current (Not Current But Previous)
    const options = [
        { value: 'common-witness', label: 'Common Witness' },
        { value: 'not-current-but-previous', label: 'Not Current But Previous' },
        { value: 'not-previous-but-current', label: 'Not Previous But Current' },
        { value: 'semantic-relation', label: 'Semantic Relation' },
    ];
    const [selectedOption, setSelectedOption] = useState(options[0].value);
    const [, setLimbooleDiffOption] = useAtom(limbooleDiffOptionsAtom);
    const [filterExpression, setFilterExpression] = useAtom(limbooleDiffFilterAtom);

    const selectStyles = useSelectStyles();

    const handleOptionChange = (selectedOption: SingleValue<{ value: string; label: string }>) => {
        if (selectedOption) {
            setLimbooleDiffOption(selectedOption.value);
            setSelectedOption(selectedOption.value);
        }
    };

    const handleFilterChange = (value: string) => {
        setFilterExpression(value);
    };

    // Show filter input for all analyses except semantic-relation
    const showFilter = selectedOption !== 'semantic-relation';

    return (
        <div>
            <OptionRow label='Analysis:'>
                <Select
                    className='basic-single react-select-container'
                    classNamePrefix='select'
                    defaultValue={options[0] || null}
                    isDisabled={false}
                    isLoading={false}
                    isClearable={false}
                    isRtl={false}
                    isSearchable={true}
                    options={options}
                    onChange={handleOptionChange}
                    menuPortalTarget={document.body}
                    styles={selectStyles}
                />
            </OptionRow>

            {showFilter && (
                <OptionRow label='Filter:' labelId='limbooleFilterForm-label'>
                    <input
                        id='limbooleFilterForm'
                        type='text'
                        className='fmp-input'
                        placeholder='Limboole expression, e.g. a & !b'
                        aria-labelledby='limbooleFilterForm-label'
                        value={filterExpression}
                        onChange={(e) => handleFilterChange(e.target.value)}
                    />
                </OptionRow>
            )}
        </div>
    );
};

export default LimbooleDiffOptions;
