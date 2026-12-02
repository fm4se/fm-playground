import Select, { SingleValue } from 'react-select';
import { useSelectStyles } from '@/components/ui/selectStyles';
import { useAtom } from 'jotai';
import { smtCliOptionsAtom, isDarkThemeAtom } from '@/atoms';

const SmtCheckOptions = () => {
    const options = [
        { value: 'execute-z3', label: 'Execute SMT' },
        { value: 'check-redundancy', label: 'Check Redundancy' },
        { value: 'explain-redundancy', label: 'Explain Redundancy' },
        { value: 'iterate-models', label: 'Iterate Models' },
    ];
    const [smtCheckOption, setSmtCheckOption] = useAtom(smtCliOptionsAtom);
    const [isDarkTheme] = useAtom(isDarkThemeAtom);
    const selectStyles = useSelectStyles();

    const handleOptionChange = (selectedOption: SingleValue<{ value: string; label: string }>) => {
        if (selectedOption) {
            setSmtCheckOption(selectedOption);
        }
    };

    return (
        <div style={{ marginTop: '15px' }}>
            {smtCheckOption?.value === 'explain-redundancy' && (
                <div
                    style={{
                        marginBottom: '5px',
                        fontSize: '0.85em',
                        color: isDarkTheme ? '#fefefeff' : '#808080ff',
                        fontStyle: 'italic',
                        textAlign: 'center',
                    }}
                >
                    Place your cursor on an assertion line or select an assertion to explain why it's redundant
                </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'center' }}>
                <p style={{ marginRight: '10px', marginTop: '5px' }}>Check:</p>
                <div style={{ width: '50%' }}>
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
        </div>
    );
};

export default SmtCheckOptions;
