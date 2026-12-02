import Select, { SingleValue } from 'react-select';
import { useSelectStyles } from '@/components/ui/selectStyles';
import { useAtom } from 'jotai';
import { smtDiffOptionsAtom, smtDiffFilterAtom } from '@/atoms';
import { MDBInput } from 'mdb-react-ui-kit';

const SmtDiffOptions = () => {
    const selectStyles = useSelectStyles();
    const options = [
        { value: 'common-witness', label: 'Common Witness' },
        { value: 'not-current-but-previous', label: 'Not Current But Previous' },
        { value: 'not-previous-but-current', label: 'Not Previous But Current' },
        { value: 'semantic-relation', label: 'Semantic Relation' },
    ];
    // The selection lives in the atom so it survives remounts (e.g. when entering analyze mode).
    const [selectedOption, setSmtDiffOption] = useAtom(smtDiffOptionsAtom);
    const [filterExpression, setFilterExpression] = useAtom(smtDiffFilterAtom);

    const handleOptionChange = (selectedOption: SingleValue<{ value: string; label: string }>) => {
        if (selectedOption) {
            setSmtDiffOption(selectedOption.value);
        }
    };

    const handleFilterChange = (value: string) => {
        setFilterExpression(value);
    };

    const showFilter = selectedOption !== 'semantic-relation';
    // const showFilter = false;

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '5px' }}>
                <p style={{ marginRight: '10px', marginTop: '5px' }}>Analysis:</p>
                <div style={{ width: '70%' }}>
                    <Select
                        className='basic-single react-select-container'
                        classNamePrefix='select'
                        value={options.find((o) => o.value === selectedOption) ?? options[0]}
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
                        label='Witness Filter (SMT-LIB Assertion)'
                        id='smtLibAssertionFilterForm'
                        type='text'
                        value={filterExpression}
                        onChange={(e) => handleFilterChange(e.target.value)}
                    />
                </div>
            )}
        </div>
    );
};

export default SmtDiffOptions;
