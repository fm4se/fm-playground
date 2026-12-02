import Select from 'react-select';
import { useSelectStyles } from '@/components/ui/selectStyles';
import { useAtom } from 'jotai';
import { dafnyCliOptionsAtom } from '@/atoms';

const DafnyCliOptions = () => {
    const [, setDafnyCliOption] = useAtom(dafnyCliOptionsAtom);
    const selectStyles = useSelectStyles();
    const options = [
        //['py', 'cs', 'java', 'go', 'js']
        { value: 'verify', label: 'Verify' },
        { value: 'run', label: 'Run' },
        { value: 'translate-cs', label: 'Translate to C#' },
        { value: 'translate-py', label: 'Translate to Python' },
        { value: 'translate-java', label: 'Translate to Java' },
        { value: 'translate-go', label: 'Translate to Go' },
        { value: 'translate-js', label: 'Translate to JavaScript' },
    ];

    const handleOptionChange = (selectedOption: { value: string; label: string } | null) => {
        if (selectedOption) {
            setDafnyCliOption(selectedOption);
        }
    };

    return (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '15px' }}>
            <p style={{ marginRight: '10px', marginTop: '5px' }}>Command:</p>
            <div style={{ width: '70%' }}>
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
            </div>
        </div>
    );
};

export default DafnyCliOptions;
