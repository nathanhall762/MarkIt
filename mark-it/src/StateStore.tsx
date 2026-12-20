import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { StateStorage } from 'zustand/middleware';
import { db } from './firebase';
import { collection, query, getDocs } from 'firebase/firestore';
import type { ItemBuilderStep } from './ItemBuilderSteps';
import {
  clearDraftPhotos,
  loadDraftPhotos,
  saveDraftPhoto,
} from './lib/draftPhotos';

export const MAX_ITEM_PRICE = 1000;

const resilientLocalStorage: StateStorage = {
  getItem: (name) =>
    typeof localStorage === 'undefined' ? null : localStorage.getItem(name),
  setItem: (name, value) => {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(name, value);
    } catch (error) {
      console.warn(`Could not persist ${name}; continuing with in-memory state.`, error);
      try {
        localStorage.removeItem(name);
      } catch {
        // Storage can be unavailable entirely (for example, privacy mode).
      }
    }
  },
  removeItem: (name) => {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.removeItem(name);
    } catch {
      // Storage can be unavailable entirely (for example, privacy mode).
    }
  },
};

const resilientItemBuilderStorage = createJSONStorage<Partial<ItemBuilderState>>(
  () => resilientLocalStorage,
);

export interface Collection {
  id: string;
  ownerId: string;
  collectionName: string;
  description: string;
  facilityId?: string;
  facilityName?: string;
  unitNumber?: string;
}

export interface User {
  uid: string;
  email: string | null;
  username: string | null;
}

// TODO: Does this get used anywhere?
// get user collections from firebase using user
export const getUserCollections = async (
  uid: string
): Promise<Collection[]> => {
  const q = query(collection(db, `users/${uid}/Collections`));
  const querySnapshot = await getDocs(q);
  const fetchedCollections = querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...(doc.data() as Omit<Collection, 'id'>),
  }));
  return fetchedCollections;
};

interface AuthState {
  user: User | null;
  setUser: (user: User | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  (set) => ({
    user: null,
    setUser: (user) => set({ user }),
    logout: () => set({ user: null }),
  })
);

interface ItemBuilderState {
  currentStep: ItemBuilderStep;
  setCurrentStep: (step: ItemBuilderStep) => void;
  isCenterButtonEnabled: boolean;
  setIsCenterButtonEnabled: (isCenterButtonEnabled: boolean) => void;
  centerButtonIcon: string;
  setCenterButtonIcon: (centerButtonIcon: string) => void;
  leftButtonIcon: string;
  setLeftButtonIcon: (leftButtonIcon: string) => void;
  titlePreview: string;
  setTitlePreview: (titlePreview: string) => void;
  descriptionPreview: string;
  setDescriptionPreview: (descriptionPreview: string) => void;
  fetchFlag: boolean;
  toggleFetchFlag: () => void;
  itemPageVisible: boolean;
  setItemPageVisible: (itemPageVisible: boolean) => void;
  itemID: string;
  setItemID: (itemID: string) => void;


  // State for the working item
  selectedCollection: string;
  setSelectedCollection: (selectedCollection: string) => void;
  initializeCollections: (uid: string) => void;
  QRCode: string;
  setQRCode: (QRCode: string) => void;
  dumpWorkingItem: () => void;
  actionType: string;
  setActionType: (actionType: string) => void;
  photo1: string;
  setPhoto1: (photo1: string) => void;
  photo2: string;
  setPhoto2: (photo2: string) => void;
  photo3: string;
  setPhoto3: (photo3: string) => void;
  title: string;
  setTitle: (title: string) => void;
  description: string;
  setDescription: (description: string) => void;
  priceRange: number[];
  setPriceRange: (priceRange: number[]) => void;
}

const useItemBuilderStore = create<ItemBuilderState>()(
  persist(
    (set, get) => ({
  currentStep: 'select-collection',
  setCurrentStep: (step) => set({ currentStep: step }),
  isCenterButtonEnabled: true,
  setIsCenterButtonEnabled: (isCenterButtonEnabled: boolean) =>
    set({ isCenterButtonEnabled }),
  leftButtonIcon: 'ep:back',
  setCenterButtonIcon: (centerButtonIcon: string) => set({ centerButtonIcon }),
  centerButtonIcon: 'tabler:plus',
  setLeftButtonIcon: (leftButtonIcon: string) => set({ leftButtonIcon }),
  titlePreview: '',
  setTitlePreview: (titlePreview: string) => set({ titlePreview }),
  descriptionPreview: '',
  setDescriptionPreview: (descriptionPreview: string) =>
    set({ descriptionPreview }),
  fetchFlag: false,
  toggleFetchFlag: () => set((state) => ({ fetchFlag: !state.fetchFlag })),
  itemPageVisible: false,
  itemID: '',
  setItemID: (itemID: string) => set({ itemID }),
  setItemPageVisible: (itemPageVisible: boolean) =>
    set({ itemPageVisible }),

  // State for the working item
  selectedCollection: '',
  setSelectedCollection: (selectedCollection: string) =>
    set({ selectedCollection }),
  initializeCollections: async (uid: string) => {
    // This function should be called to initialize collections
    const fetchedCollections = await getUserCollections(uid);
    if (fetchedCollections.length > 0 && !get().selectedCollection) {
  set({ selectedCollection: fetchedCollections[0].id });
}
  },
  QRCode: '',
  setQRCode: (QRCode: string) => set({ QRCode }),
  dumpWorkingItem: () => {
    set({
      QRCode: '',
      actionType: '',
      title: '',
      description: '',
      photo1: '',
      photo2: '',
      photo3: '',
      priceRange: [0, MAX_ITEM_PRICE],
      titlePreview: '',
      descriptionPreview: '',
    });
    void clearDraftPhotos().catch((error) =>
      console.warn('Could not clear saved draft photos:', error),
    );
  },
  actionType: '',
  setActionType: (actionType: string) => set({ actionType }),
  photo1: '',
  setPhoto1: (photo1: string) => {
    set({ photo1 });
    void saveDraftPhoto(1, photo1).catch((error) =>
      console.warn('Could not save draft photo 1:', error),
    );
  },
  photo2: '',
  setPhoto2: (photo2: string) => {
    set({ photo2 });
    void saveDraftPhoto(2, photo2).catch((error) =>
      console.warn('Could not save draft photo 2:', error),
    );
  },
  photo3: '',
  setPhoto3: (photo3: string) => {
    set({ photo3 });
    void saveDraftPhoto(3, photo3).catch((error) =>
      console.warn('Could not save draft photo 3:', error),
    );
  },
  title: '',
  setTitle: (title: string) => set({ title }),
  description: '',
  setDescription: (description: string) => set({ description }),
  priceRange: [0, MAX_ITEM_PRICE],
  setPriceRange: (priceRange: number[]) => set({ priceRange }),
}),
    {
      name: 'markit-item-builder-storage',
      storage: resilientItemBuilderStorage,
      partialize: (state): Partial<ItemBuilderState> => ({
        currentStep: state.currentStep,
        selectedCollection: state.selectedCollection,
        QRCode: state.QRCode,
        actionType: state.actionType,
        title: state.title,
        description: state.description,
        titlePreview: state.titlePreview,
        descriptionPreview: state.descriptionPreview,
        priceRange: state.priceRange,
      }),
      merge: (persistedState, currentState) => {
        const state: Partial<ItemBuilderState> =
          persistedState && typeof persistedState === 'object'
            ? (persistedState as Partial<ItemBuilderState>)
            : {};
        const savedRange = Array.isArray(state.priceRange)
          ? state.priceRange
          : currentState.priceRange;
        const [savedMinimum, savedMaximum] = savedRange;
        const minimum =
          typeof savedMinimum === 'number' && Number.isFinite(savedMinimum)
            ? Math.min(
                Math.max(Math.round(savedMinimum), 0),
                MAX_ITEM_PRICE - 1,
              )
            : 0;
        const maximum =
          typeof savedMaximum === 'number' && Number.isFinite(savedMaximum)
            ? Math.min(
                Math.max(Math.round(savedMaximum), minimum + 1),
                MAX_ITEM_PRICE,
              )
            : MAX_ITEM_PRICE;

        return {
          ...currentState,
          ...state,
          photo1: currentState.photo1,
          photo2: currentState.photo2,
          photo3: currentState.photo3,
          priceRange: [minimum, maximum],
        };
      },
    }
  )
);

const hydrateDraftPhotos = () => {
  if (typeof window === 'undefined') return;

  const state = useItemBuilderStore.getState();
  if (state.currentStep === 'select-collection' && !state.QRCode) return;

  void loadDraftPhotos()
    .then((photos) => {
      useItemBuilderStore.setState(photos);
    })
    .catch((error) =>
      console.warn('Could not restore saved draft photos:', error),
    );
};

if (useItemBuilderStore.persist.hasHydrated()) {
  hydrateDraftPhotos();
} else {
  useItemBuilderStore.persist.onFinishHydration(hydrateDraftPhotos);
}

export default useItemBuilderStore;
