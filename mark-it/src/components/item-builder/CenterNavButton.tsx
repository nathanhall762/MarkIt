import React, { useRef } from 'react';
import { Icon } from '@iconify/react';
import useItemBuilderStore, { useAuthStore } from '../../StateStore';
import { useVaultStore } from '../../lib/vaultStore';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getAuth } from 'firebase/auth';
import { firebaseApp, storage } from '../../firebase';

export default function CenterNavButton(): React.ReactElement | null {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentStep = useItemBuilderStore((state) => state.currentStep);
  const setCurrentStep = useItemBuilderStore((state) => state.setCurrentStep);
  const setPhoto1 = useItemBuilderStore((state) => state.setPhoto1);
  const selectedCollection = useItemBuilderStore(
    (state) => state.selectedCollection,
  );
  const setSelectedCollection = useItemBuilderStore(
    (state) => state.setSelectedCollection,
  );
  const user = useAuthStore((state) => state.user);
  const QRCode = useItemBuilderStore((state) => state.QRCode);

  const handleCapture = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      return;
    }

    const localDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    }).catch(() => URL.createObjectURL(file));

    if (localDataUrl) {
      setPhoto1(localDataUrl);
    }

    const authUser = getAuth(firebaseApp).currentUser;
    if (!authUser || !QRCode || user?.uid === 'demo-tenant') {
      return;
    }

    try {
      const fileRef = storageRef(storage, `${authUser.uid}/${QRCode}`);
      const snapshot = await uploadBytes(fileRef, file, {
        contentType: file.type,
      });
      const downloadURL = await getDownloadURL(snapshot.ref);
      setPhoto1(downloadURL);
    } catch (error) {
      console.warn(
        'Firebase Storage upload skipped/failed; using local photo preview:',
        error,
      );
    }
  };

  const handleClick = () => {
    if (currentStep === 'select-collection') {
      if (!user?.uid) {
        return;
      }
      if (!selectedCollection) {
        const firstCol = useVaultStore.getState().collections[0]?.id;
        if (firstCol) setSelectedCollection(firstCol);
      }
      setCurrentStep('scan-qr');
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
  const disabledAdd = isAddingItem && !user?.uid;

  return (
    <>
      <input
        id="CenterNavButtonFileInput"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleCapture}
        className="hidden"
        ref={fileInputRef}
      />

      <button
        id="CenterNavButton"
        type="button"
        disabled={disabledAdd}
        onClick={handleClick}
        className="px-4 py-2.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold shadow-sm flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
      >
        <Icon
          icon={isAddingItem ? 'tabler:plus' : 'tabler:camera'}
          height={18}
          width={18}
        />
        <span>{isAddingItem ? 'Scan / Add Item' : 'Take Photo'}</span>
      </button>
    </>
  );
}
