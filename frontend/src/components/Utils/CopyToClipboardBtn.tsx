import { useState } from 'react';
import { useAtom } from 'jotai';
import { Snackbar } from '@mui/material';
import { VscShare } from 'react-icons/vsc';
import { permalinkAtom } from '@/atoms';
import IconButton from '@/components/ui/IconButton';
import { ActionMenuItem } from '@/components/ui/ActionMenu';

interface CopyToClipboardBtnProps {
    /** 'icon' for a toolbar button, 'menu' for an entry in an ActionMenu. */
    variant?: 'icon' | 'menu';
    onDone?: () => void;
}

const CopyToClipboardBtn = ({ variant = 'icon', onDone }: CopyToClipboardBtnProps) => {
    const [open, setOpen] = useState(false);
    const [snackbarMessage, setSnackbarMessage] = useState('Copied to clipboard');
    const [permalink] = useAtom(permalinkAtom);

    const handleCopyClick = async () => {
        try {
            setOpen(true);
            await navigator.clipboard.writeText(
                `${window.location.origin}/?check=${permalink.check}&p=${permalink.permalink}`
            );
            setSnackbarMessage('Copied to clipboard');
        } catch (err) {
            setSnackbarMessage('Failed to copy to clipboard');
        }
        onDone?.();
    };

    return (
        <>
            {variant === 'menu' ? (
                <ActionMenuItem icon={<VscShare />} label='Copy permalink' onClick={handleCopyClick} />
            ) : (
                <IconButton label='Copy permalink' onClick={handleCopyClick}>
                    <VscShare />
                </IconButton>
            )}
            <Snackbar
                anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
                open={open}
                onClose={() => setOpen(false)}
                autoHideDuration={2000}
                message={snackbarMessage}
            />
        </>
    );
};

export default CopyToClipboardBtn;
