import React from 'react';
import { buttonClassName, type ButtonVariant } from './buttonClassName';
import './ui.css';

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    /** Stretch to the full width of the container. */
    block?: boolean;
};

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ variant = 'light', block = false, className, type = 'button', ...rest }, ref) => (
        <button ref={ref} type={type} className={buttonClassName(variant, block, className)} {...rest} />
    )
);
Button.displayName = 'Button';

export default Button;
