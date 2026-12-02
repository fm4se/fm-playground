import React from 'react';
import { VscArrowDown } from 'react-icons/vsc';
import IconButton from '@/components/ui/IconButton';
import { ActionMenuItem } from '@/components/ui/ActionMenu';
import { downloadTextFile } from '@/utils/downloadTextFile';

interface FileDownloadProps {
    content: string;
    fileName: string;
    fileExtension: string;
    /** 'icon' for a toolbar button, 'menu' for an entry in an ActionMenu. */
    variant?: 'icon' | 'menu';
    onDone?: () => void;
}

const FileDownload: React.FC<FileDownloadProps> = ({ content, fileName, fileExtension, variant = 'icon', onDone }) => {
    const handleDownload = () => {
        downloadTextFile(content, fileName, fileExtension);
        onDone?.();
    };

    return variant === 'menu' ? (
        <ActionMenuItem icon={<VscArrowDown />} label='Download file' onClick={handleDownload} />
    ) : (
        <IconButton label='Download file' onClick={handleDownload}>
            <VscArrowDown />
        </IconButton>
    );
};

export default FileDownload;
