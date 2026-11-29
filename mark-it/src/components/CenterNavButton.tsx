
import React, { useRef } from 'react';
import { Icon } from '@iconify/react';
import useItemBuilderStore, { useAuthStore } from '../StateStore';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getAuth } from 'firebase/auth';
import { firebaseApp, storage } from '../firebase';

export default function CenterNavButton(): React.ReactElement | null {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const currentStep = useItemBuilderStore((state) => state.currentStep);
    const setCurrentStep = useItemBuilderStore((state) => state.setCurrentStep);
    const setPhoto1 = useItemBuilderStore((state) => state.setPhoto1);
    const user = useAuthStore((state) => state.user);
    const QRCode = useItemBuilderStore((state) => state.QRCode);

    const handleCapture = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];

        if (!file) return;

        const authUser = getAuth(firebaseApp).currentUser;
        if (!authUser) {
            console.error('Cannot upload photo without an authenticated Firebase user.');
            alert('Your Firebase sign-in is not active. Please sign out and sign in again.');
            return;
        }

        if (!QRCode) {
            console.error('Cannot upload photo without a QR code.');
            alert('Please scan a QR code or use the "Skip QR code and take photo" option first.');
            return;
        }

        if (!file.type.startsWith('image/')) {
            alert('Please select a valid image.');
            return;
        }

        try {
            setPhoto1('');
            const fileRef = storageRef(storage, `${authUser.uid}/${QRCode}`);
            const snapshot = await uploadBytes(fileRef, file, {
                contentType: file.type,
            });
            const downloadURL = await getDownloadURL(snapshot.ref);

            setPhoto1(downloadURL);
        } catch (error) {
            console.error('Error uploading file:', error);
            alert('Photo upload failed. Please try again.');
        }
    };

    const handleClick = () => {
        if (currentStep === 'select-collection') {
            if (!user?.uid) {
                alert('Please sign in before adding an item.');
                return;
            }

            // Existing add-item behavior: advance into the Item Builder.
            const nextStep = 'scan-qr';
            setCurrentStep(nextStep);
            return;
        }

        if (currentStep === 'take-photo') {
            fileInputRef.current?.click();
        }
    };

    if (currentStep !== 'select-collection' && currentStep !== 'take-photo') {
        return null;
    }

    const isAddingItem = currentStep === 'select-collection';

    return (
        <>
            <input
                id="CenterNavButtonFileInput"
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleCapture}
                style={{ display: 'none' }}
                ref={fileInputRef}
            />

            <button
                id="CenterNavButton"
                className="bg-action-primary hover:bg-action_primary rounded-2xl"
                onClick={handleClick}
            >
                <Icon
                    icon={isAddingItem ? 'tabler:plus' : 'tabler:camera'}
                    height={76}
                    width={112}
                    //color="green"
                />
            </button>
        </>
    );
}
