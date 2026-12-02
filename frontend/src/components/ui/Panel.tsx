import React from 'react';
import './ui.css';

interface PanelHeaderProps {
    title: string;
    titleId?: string;
    /** Controls shown right after the title (e.g. Collaborate / Join). */
    leading?: React.ReactNode;
    /** Controls aligned to the right edge (the panel's toolbar). */
    actions?: React.ReactNode;
}

/**
 * The title row of the Input and Output panels. It has a fixed height and never wraps,
 * so both panels' content starts on the same line whatever the tool adds to the toolbar.
 */
export const PanelHeader: React.FC<PanelHeaderProps> = ({ title, titleId, leading, actions }) => (
    <div className='fmp-panel-header'>
        <div className='fmp-panel-header__lead'>
            <h2 className='fmp-panel-header__title' id={titleId}>
                {title}
            </h2>
            {leading}
        </div>
        {actions && <div className='fmp-panel-header__actions'>{actions}</div>}
    </div>
);

/** Thin vertical line between groups of toolbar controls. */
export const ToolbarDivider: React.FC = () => <span className='fmp-toolbar-divider' aria-hidden='true' />;

interface OptionRowProps {
    label: string;
    labelId?: string;
    children: React.ReactNode;
}

/** A labelled tool option ("Check:", "Command:", ...) shown under the editor. */
export const OptionRow: React.FC<OptionRowProps> = ({ label, labelId, children }) => (
    <div className='fmp-option-row'>
        <span className='fmp-option-row__label' id={labelId}>
            {label}
        </span>
        <div className='fmp-option-row__control'>{children}</div>
    </div>
);
