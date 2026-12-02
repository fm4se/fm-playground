import Select from 'react-select';
import { OptionRow } from '@/components/ui/Panel';
import { useSelectStyles } from '@/components/ui/selectStyles';
import { useAtom } from 'jotai';
import { spectraCliOptionsAtom } from '@/atoms';

const SpectraCliOptions = () => {
    const [, setSpectraCliOption] = useAtom(spectraCliOptionsAtom);
    const selectStyles = useSelectStyles();
    const options = [
        { value: 'check-realizability', label: 'Check Realizability' },
        { value: 'concrete-controller', label: 'Synthesize Controller' },
        { value: 'concrete-counter-strategy', label: 'Counter-strategy' },
        { value: 'unrealizable-core', label: 'Unrealizable core' },
        { value: 'check-well-sep', label: 'Check well-separation' },
        { value: 'non-well-sep-core', label: 'Non-well-separated core' },
    ];

    const handleOptionChange = (selectedOption: { value: string; label: string } | null) => {
        if (selectedOption) {
            setSpectraCliOption(selectedOption.value);
        }
    };

    return (
        <OptionRow label='Command:'>
            <Select
                className='basic-single react-select-container'
                classNamePrefix='select'
                defaultValue={options[0]}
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

export default SpectraCliOptions;
