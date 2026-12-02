import React from 'react';
import Button from '@/components/ui/Button';
import {
    MDBBtn,
    MDBModal,
    MDBModalDialog,
    MDBModalContent,
    MDBModalHeader,
    MDBModalTitle,
    MDBModalBody,
    MDBModalFooter,
} from 'mdb-react-ui-kit';
import '@/assets/style/Modal.css';
interface ConfirmModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    message: string;
    onConfirm: () => void;
}

const ConfirmModal: React.FC<ConfirmModalProps> = ({ isOpen, onClose, title, message, onConfirm }) => {
    const toggleOpen = () => onClose();
    const handleConfirm = () => {
        toggleOpen();
        if (onConfirm && typeof onConfirm === 'function') {
            onConfirm();
        }
    };

    return (
        <>
            <MDBModal open={isOpen} onClose={toggleOpen} tabIndex='-1'>
                <MDBModalDialog>
                    <MDBModalContent className='model-content'>
                        <MDBModalHeader className='modal-header'>
                            <MDBModalTitle className='modal-title'>{title}</MDBModalTitle>
                            <MDBBtn className='btn-close' color='none' onClick={toggleOpen}></MDBBtn>
                        </MDBModalHeader>
                        <MDBModalBody className='modal-body'>
                            {' '}
                            <p>{message}</p>
                        </MDBModalBody>
                        <MDBModalFooter className='modal-footer'>
                            <Button variant='light' onClick={toggleOpen}>
                                Close
                            </Button>
                            <Button variant='danger' onClick={handleConfirm}>
                                Confirm
                            </Button>
                        </MDBModalFooter>
                    </MDBModalContent>
                </MDBModalDialog>
            </MDBModal>
        </>
    );
};

export default ConfirmModal;
