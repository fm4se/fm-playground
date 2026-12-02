import React from 'react';
import './ui.css';

interface SegmentedControlProps<T extends string> {
    /** Accessible name of the group, e.g. "View". */
    label: string;
    options: { value: T; label: string; icon?: React.ReactNode }[];
    value: T;
    onChange: (value: T) => void;
    className?: string;
}

/** A small switch between a few views (e.g. Differences | Results); one option is always selected. */
function SegmentedControl<T extends string>({ label, options, value, onChange, className }: SegmentedControlProps<T>) {
    return (
        <div role='radiogroup' aria-label={label} className={['fmp-segmented', className].filter(Boolean).join(' ')}>
            {options.map((option) => (
                <button
                    key={option.value}
                    type='button'
                    role='radio'
                    aria-checked={option.value === value}
                    className='fmp-segmented__option'
                    onClick={() => onChange(option.value)}
                >
                    {option.icon}
                    {option.label}
                </button>
            ))}
        </div>
    );
}

export default SegmentedControl;
