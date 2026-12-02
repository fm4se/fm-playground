import { useState } from 'react';
import Select, { SingleValue } from 'react-select';
import { useSelectStyles } from '@/components/ui/selectStyles';
import { useAtom } from 'jotai';
import { limbooleDiffOptionsAtom, limbooleDiffFilterAtom } from '@/atoms';
import { MDBInput } from 'mdb-react-ui-kit';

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
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '5px' }}>
                <p style={{ marginRight: '10px', marginTop: '5px' }}>Analysis:</p>
                <div style={{ width: '70%' }}>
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
                </div>
            </div>

            {showFilter && (
                <div style={{ marginTop: '15px', paddingLeft: '15px', paddingRight: '15px' }}>
                    <MDBInput
                        label='Witness Filter (Limboole Expression)'
                        id='limbooleFilterForm'
                        type='text'
                        value={filterExpression}
                        onChange={(e) => handleFilterChange(e.target.value)}
                    />
                </div>
            )}
        </div>
    );
};

export default LimbooleDiffOptions;
