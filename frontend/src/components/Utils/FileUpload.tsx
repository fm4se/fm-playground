import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { VscArrowUp } from 'react-icons/vsc';
import MessageModal from '@/components/Utils/Modals/MessageModal';
import IconButton from '@/components/ui/IconButton';
import { ActionMenuItem } from '@/components/ui/ActionMenu';
import { fmpConfig } from '@/ToolMaps';
import '@/assets/style/Playground.css';

interface FileUploadButtonProps {
    onFileSelect: (file: File) => void;
    /** 'icon' for a toolbar button, 'menu' for an entry in an ActionMenu. */
    variant?: 'icon' | 'menu';
    /** Called after the file picker was opened, so a surrounding menu can close. */
    onDone?: () => void;
}

const FileUploadButton: React.FC<FileUploadButtonProps> = ({ onFileSelect, variant = 'icon', onDone }) => {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [isErrorMessageModalOpen, setIsErrorMessageModalOpen] = useState<boolean>(false);

    const handleButtonClick = () => {
        fileInputRef.current?.click();
        onDone?.();
    };

    const showErrorModal = (message: string) => {
        setErrorMessage(message);
        setIsErrorMessageModalOpen(true);
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) {
            showErrorModal('No file selected! Please select a file to upload.');
            return;
        }
        const allowedFileExtensionsFromConfig = Object.values(fmpConfig.tools)
            .map((tool) => (tool.extension.startsWith('.') ? tool.extension : `.${tool.extension}`))
            .join('|');
        const allowedFileExtensions = new RegExp(`(${allowedFileExtensionsFromConfig})$`, 'i');
        if (!allowedFileExtensions.exec(file.name)) {
            showErrorModal(
                `Invalid file type! Only ${allowedFileExtensionsFromConfig.replace(/\|/g, ', ')} files are allowed.`
            );
            return false;
        }

        // check file size
        const fileSize = file.size / 1024 / 1024; // in MB
        if (fileSize > 1) {
            showErrorModal('File is too large. Max file size is 1MB');
            return false;
        }
        onFileSelect(file);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const hideErrorModal = () => {
        setErrorMessage(null);
        setIsErrorMessageModalOpen(!isErrorMessageModalOpen);
    };

    return (
        <>
            {variant === 'menu' ? (
                <ActionMenuItem icon={<VscArrowUp />} label='Upload file' onClick={handleButtonClick} />
            ) : (
                <IconButton label='Upload file' onClick={handleButtonClick}>
                    <VscArrowUp />
                </IconButton>
            )}
            {/* The input and error dialog go to <body> so they keep working when this button sits
                inside a menu that is hidden while closed. */}
            {createPortal(
                <>
                    <input type='file' ref={fileInputRef} style={{ display: 'none' }} onChange={handleFileSelect} />
                    {errorMessage && (
                        <MessageModal
                            isErrorMessageModalOpen={isErrorMessageModalOpen}
                            setIsErrorMessageModalOpen={hideErrorModal}
                            toggleErrorMessageModal={hideErrorModal}
                            title='Error'
                            errorMessage={errorMessage}
                        />
                    )}
                </>,
                document.body
            )}
        </>
    );
};

export default FileUploadButton;
