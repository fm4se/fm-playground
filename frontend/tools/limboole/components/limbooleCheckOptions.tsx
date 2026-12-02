import Select, { SingleValue } from 'react-select';
import { OptionRow } from '@/components/ui/Panel';
import { useSelectStyles } from '@/components/ui/selectStyles';
import { useAtom } from 'jotai';
import { limbooleCliOptionsAtom } from '@/atoms';

const LimbooleCheckOptions = () => {
    const options = [
        { value: '0', label: 'Validity' },
        { value: '1', label: 'Satisfiability' },
        { value: '2', label: 'QBF Satisfiability' },
    ];
    const [, setLimbooleCheckOption] = useAtom(limbooleCliOptionsAtom);
    const selectStyles = useSelectStyles();

    const handleOptionChange = (selectedOption: SingleValue<{ value: string; label: string }>) => {
        if (selectedOption) {
            setLimbooleCheckOption(selectedOption);
        }
    };

    return (
        <OptionRow label='Check:'>
            <Select
                className='basic-single react-select-container'
                classNamePrefix='select'
                defaultValue={options[1] || null}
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
    );
};

export default LimbooleCheckOptions;
