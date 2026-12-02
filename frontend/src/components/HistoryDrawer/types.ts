import type { ReactNode } from 'react';

export interface HistoryItemDTO {
    id: number;
    time?: string;
    time_iso?: string | null;
    check: string;
    code: string;
    permalink: string;
    title?: string;
    tags?: string | string[] | null;
    pinned?: boolean;
}

export type OnItemSelect = (check: string, permalink: string, code: string, itemId?: number) => void;

/** An extra button on a history entry, e.g. "Load as Previous". */
export interface HistoryItemAction {
    id: string;
    label: string;
    icon?: ReactNode;
}

export interface DrawerComponentProps {
    isOpen: boolean;
    onClose: () => void;
    onItemSelect: OnItemSelect;
    /** Extra buttons for an entry (depends on whether the Compare view is open). */
    itemActions?: (item: HistoryItemDTO) => HistoryItemAction[];
    /** Called with the entry's full code when one of its extra buttons is clicked. */
    onItemAction?: (actionId: string, item: HistoryItemDTO, code: string) => void;
    /** If set, clicking an entry that offers this action runs it instead of onItemSelect. */
    clickActionId?: string;
    isDarkTheme?: boolean;
    isLoggedIn: boolean;
    selectedTool?: string;
}
