import Select, { SingleValue } from 'react-select';
import { OptionRow } from '@/components/ui/Panel';
import { useSelectStyles } from '@/components/ui/selectStyles';
import { useAtom } from 'jotai';
import { smtCliOptionsAtom } from '@/atoms';

const SmtCheckOptions = () => {
    const options = [
        { value: 'execute-z3', label: 'Execute SMT' },
        { value: 'check-redundancy', label: 'Check Redundancy' },
        { value: 'explain-redundancy', label: 'Explain Redundancy' },
        { value: 'iterate-models', label: 'Iterate Models' },
    ];
    const [smtCheckOption, setSmtCheckOption] = useAtom(smtCliOptionsAtom);
    const selectStyles = useSelectStyles();

    const handleOptionChange = (selectedOption: SingleValue<{ value: string; label: string }>) => {
        if (selectedOption) {
            setSmtCheckOption(selectedOption);
        }
    };

    return (
        <div>
            {smtCheckOption?.value === 'explain-redundancy' && (
                <div className='fmp-option-hint'>
                    Place your cursor on an assertion line or select an assertion to explain why it's redundant
                </div>
            )}
            <OptionRow label='Check:'>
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
        </div>
    );
};

export default SmtCheckOptions;
