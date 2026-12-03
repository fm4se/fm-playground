import React from 'react';
import { Drawer, Popover } from '@mui/material';
import { VscClose } from 'react-icons/vsc';
import { useIsMobile } from '@/hooks/useMediaQuery';
import IconButton from './IconButton';
import './ui.css';

interface ActionMenuProps {
    title: string;
    anchorEl: HTMLElement | null;
    open: boolean;
    onClose: () => void;
    children: React.ReactNode;
}

/**
 * A list of actions: a popover under its button on desktop, a bottom sheet on phones.
 * Kept mounted while closed so feedback an item shows (e.g. a "Copied" snackbar) survives closing.
 */
export const ActionMenu: React.FC<ActionMenuProps> = ({ title, anchorEl, open, onClose, children }) => {
    const isMobile = useIsMobile();

    if (isMobile) {
        return (
            <Drawer
                anchor='bottom'
                open={open}
                onClose={onClose}
                keepMounted
                PaperProps={{ className: 'fmp-sheet', role: 'dialog', 'aria-label': title } as object}
            >
                <div className='fmp-sheet__handle' aria-hidden='true' />
                <div className='fmp-sheet__header'>
                    <h2 className='fmp-sheet__title'>{title}</h2>
                    <IconButton label='Close' tooltipId={null} onClick={onClose}>
                        <VscClose />
                    </IconButton>
                </div>
                {children}
            </Drawer>
        );
    }

    return (
        <Popover
            open={open}
            anchorEl={anchorEl}
            onClose={onClose}
            keepMounted
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            PaperProps={{ className: 'fmp-menu', role: 'group', 'aria-label': title } as object}
        >
            {children}
        </Popover>
    );
};

interface ActionMenuItemProps {
    icon?: React.ReactNode;
    label: string;
    /** Smaller second line, e.g. why the item is disabled. */
    description?: string;
    onClick?: () => void;
    href?: string;
    disabled?: boolean;
}

/** One action in an ActionMenu. Renders a link when `href` is given. */
export const ActionMenuItem: React.FC<ActionMenuItemProps> = ({
    icon,
    label,
    description,
    onClick,
    href,
    disabled,
}) => {
    const text = description ? (
        <span className='fmp-menu-item__text'>
            <span>{label}</span>
            <span className='fmp-menu-item__description'>{description}</span>
        </span>
    ) : (
        <span>{label}</span>
    );
    return href ? (
        <a className='fmp-menu-item' href={href} target='_blank' rel='noopener noreferrer' onClick={onClick}>
            {icon}
            {text}
        </a>
    ) : (
        <button type='button' className='fmp-menu-item' onClick={onClick} disabled={disabled}>
            {icon}
            {text}
        </button>
    );
};

export const ActionMenuDivider: React.FC = () => <div className='fmp-menu-divider' role='separator' />;
