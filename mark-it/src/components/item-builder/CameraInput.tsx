import React, { useRef } from 'react';
import { getAuth } from 'firebase/auth';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import useItemBuilderStore, { useAuthStore } from '../../StateStore';
import { firebaseApp, storage } from '../../firebase';
import { buildDemoVaultItems } from '../../lib/demoVaultItems';

const CameraInput: React.FC = () => {
  const photo1 = useItemBuilderStore((state) => state.photo1);
  const photo2 = useItemBuilderStore((state) => state.photo2);
  const photo3 = useItemBuilderStore((state) => state.photo3);
  const setPhoto1 = useItemBuilderStore((state) => state.setPhoto1);
  const setPhoto2 = useItemBuilderStore((state) => state.setPhoto2);
  const setPhoto3 = useItemBuilderStore((state) => state.setPhoto3);
  const QRCode = useItemBuilderStore((state) => state.QRCode);
  const userId = useAuthStore((state) => state.user?.uid);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeSlotRef = useRef<0 | 1 | 2>(0);

  const slots = [
    { index: 0 as const, label: 'Main Photo *', val: photo1, setter: setPhoto1 },
    { index: 1 as const, label: 'Angle 2', val: photo2, setter: setPhoto2 },
    { index: 2 as const, label: 'Label / Serial', val: photo3, setter: setPhoto3 },
  ];

  const triggerSlotUpload = (idx: 0 | 1 | 2) => {
    activeSlotRef.current = idx;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;

    const slot = slots[activeSlotRef.current];
    const localDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    }).catch(() => URL.createObjectURL(file));

    if (localDataUrl) {
      slot.setter(localDataUrl);
    }

    const authUser = getAuth(firebaseApp).currentUser;
    if (!authUser || !QRCode || userId === 'demo-tenant') return;

    try {
      const suffix = slot.index === 0 ? '' : `-${slot.index + 1}`;
      const fileRef = storageRef(storage, `${authUser.uid}/${QRCode}${suffix}`);
      const snap = await uploadBytes(fileRef, file, { contentType: file.type });
      const downloadURL = await getDownloadURL(snap.ref);
      slot.setter(downloadURL);
    } catch {
      // Keep instant local preview when Storage isn't available locally
    }
  };

  const applySamplePhoto = () => {
    const sample = buildDemoVaultItems('demo-tenant', 'col-b104')[0].itemDetails.photos[0];
    setPhoto1(sample);
  };

  return (
    <div className="my-5 px-6 flex flex-col items-center justify-center gap-3 text-on-action-primary">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />
      <div className="text-center">
        <h2 className="text-sm font-bold">Capture or Upload Photos</h2>
        <p className="text-xs opacity-90">
          Tap any slot below to add up to 3 photos for insurance &amp; resale proof.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2.5 w-full max-w-sm">
        {slots.map((s) => (
          <button
            key={s.index}
            type="button"
            onClick={() => triggerSlotUpload(s.index)}
            className="h-20 rounded-2xl border border-white/30 bg-black/20 hover:bg-black/30 overflow-hidden flex flex-col items-center justify-center text-xs font-semibold transition cursor-pointer"
          >
            {s.val ? (
              <img
                src={s.val}
                alt={s.label}
                className="w-full h-full object-cover"
              />
            ) : (
              <>
                <span className="text-lg">+</span>
                <span className="text-[11px]">{s.label}</span>
              </>
            )}
          </button>
        ))}
      </div>

      {!photo1 && (
        <button
          type="button"
          onClick={applySamplePhoto}
          className="px-3.5 py-1.5 rounded-full bg-surface text-primary text-xs font-bold shadow-sm hover:bg-surface-subtle cursor-pointer"
        >
          ✨ Use Sample Item Photo
        </button>
      )}
    </div>
  );
};

export default CameraInput;
