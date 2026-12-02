import React from 'react';
import './ui.css';

type IconButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & {
    /** Accessible name; also shown as the tooltip. */
    label: string;
    /**
     * react-tooltip id to show the label on hover. Defaults to the playground tooltip;
     * pass null to fall back to the native `title` tooltip.
     */
    tooltipId?: string | null;
};

const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
    ({ label, tooltipId = 'playground-tooltip', className, type = 'button', children, ...rest }, ref) => (
        <button
            ref={ref}
            type={type}
            aria-label={label}
            className={['fmp-icon-btn', className].filter(Boolean).join(' ')}
            {...(tooltipId
                ? { 'data-tooltip-id': tooltipId, 'data-tooltip-content': label }
                : { title: label })}
            {...rest}
        >
            {children}
        </button>
    )
);
IconButton.displayName = 'IconButton';

export default IconButton;
