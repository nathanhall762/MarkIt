import useItemBuilderStore, { useAuthStore } from './StateStore';
import { firebaseApp } from './firebase';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import { useVaultStore } from './lib/vaultStore';
import type { Item } from './types/item';

const db = getFirestore(firebaseApp);

const useItemBuilderSubmit = () => {
  const user = useAuthStore((state) => state.user);
  const QRCode = useItemBuilderStore((state) => state.QRCode);
  const selectedCollection = useItemBuilderStore(
    (state) => state.selectedCollection,
  );
  const actionType = useItemBuilderStore((state) => state.actionType);
  const photo1 = useItemBuilderStore((state) => state.photo1);
  const photo2 = useItemBuilderStore((state) => state.photo2);
  const photo3 = useItemBuilderStore((state) => state.photo3);
  const title = useItemBuilderStore((state) => state.title);
  const description = useItemBuilderStore((state) => state.description);
  const priceRange = useItemBuilderStore((state) => state.priceRange);
  const setCurrentStep = useItemBuilderStore((state) => state.setCurrentStep);
  const toggleFetchFlag = useItemBuilderStore((state) => state.toggleFetchFlag);

  const submit = async () => {
    if (!user) {
      console.error('User is not logged in');
      return;
    }

    const nowIso = new Date().toISOString();
    const localItem: Item = {
      userID: user.uid,
      actionType: actionType || 'store',
      itemDetails: {
        collectionName: selectedCollection || 'col-b104',
        title,
        description,
        photos: [photo1, photo2, photo3].filter(Boolean),
        priceRange: {
          min: priceRange[0],
          max: priceRange[1],
        },
        QRCode,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    };

    // Always persist in local Vault store immediately so Vault & /shop reflect it cleanly
    useVaultStore.getState().upsertVaultItem(localItem);

    if (user.uid !== 'demo-tenant') {
      const itemDocRef = doc(db, 'Items', QRCode);
      try {
        const existing = await getDoc(itemDocRef);
        if (!existing.exists()) {
          await setDoc(itemDocRef, {
            ...localItem,
            itemDetails: {
              ...localItem.itemDetails,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          });
        }
      } catch (error) {
        console.warn('Firestore save fallback to local Vault store:', error);
      }
    }

    toggleFetchFlag();
    setCurrentStep('select-collection');
  };

  return submit;
};

export default useItemBuilderSubmit;
