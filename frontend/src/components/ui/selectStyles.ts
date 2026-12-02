import { useMemo } from 'react';
import { useAtomValue } from 'jotai';
import type { GroupBase, StylesConfig } from 'react-select';
import { isDarkThemeAtom } from '@/atoms';

/** Dark-mode colours for react-select (from tokens.css). In light mode react-select keeps its own defaults. */
const DARK = {
    background: 'var(--editor-background-color)',
    border: 'var(--border-color)',
    text: 'var(--primary-text-color)',
    accent: 'var(--fmp-primary)',
    hover: 'var(--fmp-hover-bg)',
    placeholder: 'var(--secondary-text-color)',
};

/** The one react-select style set used by every dropdown in the app (tool picker and tool options). */
export function getSelectStyles<
    Option,
    IsMulti extends boolean = false,
    Group extends GroupBase<Option> = GroupBase<Option>,
>(isDark: boolean): StylesConfig<Option, IsMulti, Group> {
    return {
        menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        control: (base, state) => ({
            ...base,
            backgroundColor: isDark ? DARK.background : base.backgroundColor,
            borderColor: isDark ? DARK.border : base.borderColor,
            color: isDark ? DARK.text : base.color,
            '&:hover': {
                borderColor: isDark ? DARK.accent : base.borderColor,
            },
            boxShadow: state.isFocused && isDark ? `0 0 0 1px ${DARK.accent}` : base.boxShadow,
        }),
        menu: (base) => ({
            ...base,
            backgroundColor: isDark ? DARK.background : base.backgroundColor,
            border: isDark ? `1px solid ${DARK.border}` : base.border,
        }),
        option: (base, state) => ({
            ...base,
            backgroundColor: !isDark
                ? base.backgroundColor
                : state.isSelected
                  ? DARK.accent
                  : state.isFocused
                    ? DARK.hover
                    : DARK.background,
            color: isDark ? DARK.text : base.color,
            '&:hover': {
                backgroundColor: isDark ? DARK.hover : base.backgroundColor,
            },
        }),
        singleValue: (base) => ({ ...base, color: isDark ? DARK.text : base.color }),
        input: (base) => ({ ...base, color: isDark ? DARK.text : base.color }),
        placeholder: (base) => ({ ...base, color: isDark ? DARK.placeholder : base.color }),
    };
}

/** Select styles for the current theme. */
// Option defaults to `any` so each <Select> keeps inferring its own option type from `options`.
export function useSelectStyles<
    Option = any,
    IsMulti extends boolean = false,
    Group extends GroupBase<Option> = GroupBase<Option>,
>(): StylesConfig<Option, IsMulti, Group> {
    const isDark = useAtomValue(isDarkThemeAtom);
    return useMemo(() => getSelectStyles<Option, IsMulti, Group>(isDark), [isDark]);
}
