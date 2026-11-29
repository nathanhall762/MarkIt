import Nav from './Nav';
import { useItemBuilderStepComponents } from '../ItemBuilderConfiguration';
import React, { useEffect, useRef } from 'react';
import useItemBuilderStore, { useAuthStore } from '../StateStore';
import ItemPageContainer from './ItemPageContainer';
import { doc, getDoc } from 'firebase/firestore';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { db, firebaseApp } from '../firebase';

const MyApp: React.FC = () => {
  const stepComponents = useItemBuilderStepComponents();
  const currentStep = useItemBuilderStore((state) => state.currentStep);
  const centerStepContent = currentStep === 'choose-action';
  const stepNeedsTopSpacing =
    currentStep === 'scan-qr' ||
    currentStep === 'take-photo' ||
    currentStep === 'edit-title' ||
    currentStep === 'edit-description' ||
    currentStep === 'set-price' ||
    currentStep === 'review';
  const setCurrentStep = useItemBuilderStore((state) => state.setCurrentStep);
  const dumpWorkingItem = useItemBuilderStore((state) => state.dumpWorkingItem);
  const titlePreview = useItemBuilderStore((state) => state.titlePreview);
  const setTitle = useItemBuilderStore((state) => state.setTitle);
  const descriptionPreview = useItemBuilderStore(
    (state) => state.descriptionPreview,
  );
  const setDescription = useItemBuilderStore((state) => state.setDescription);
  const previousStepRef = useRef<typeof currentStep | null>(null);
  const setQRCode = useItemBuilderStore((state) => state.setQRCode);
  const itemPageVisible = useItemBuilderStore((state) => state.itemPageVisible);
  const setItemPageVisible = useItemBuilderStore(
    (state) => state.setItemPageVisible,
  );
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [authReady, setAuthReady] = React.useState(false);
  const setItemID = useItemBuilderStore((state) => state.setItemID);

  useEffect(() => {
    const auth = getAuth(firebaseApp);

    return onAuthStateChanged(
      auth,
      (firebaseUser) => {
        setUser(
          firebaseUser
            ? {
                uid: firebaseUser.uid,
                email: firebaseUser.email,
                username: firebaseUser.displayName,
              }
            : null,
        );
        setAuthReady(true);
      },
      (error) => {
        console.error('Error observing Firebase authentication state:', error);
        setUser(null);
        setAuthReady(true);
      },
    );
  }, [setUser]);

  // Handle QR codes supplied through URLs, either opening an existing item
  // or starting the Item Builder flow for a new one.
  useEffect(() => {
    if (!authReady) return;

    const queryParams = new URLSearchParams(window.location.search);
    const qrCode = queryParams.get('qrCode');

    if (qrCode) {
      const searchItemInFirestore = async () => {
        try {
          const itemDocRef = doc(db, 'Items', qrCode);
          const docSnapshot = await getDoc(itemDocRef);

          if (docSnapshot.exists()) {
            // Existing item: decide whether it can be viewed based on its action type and owner.
            console.log(docSnapshot.data().userID);
            console.log('DB hit!');

            const actionType = docSnapshot.data().actionType;

            if (actionType === 'sell' || actionType === 'rent') {
              setItemID(qrCode);
              setItemPageVisible(true);
            } else if (actionType === 'store') {
              // Stored items are only viewable through this flow by their owner.
              if (user && user.uid === docSnapshot.data().userID) {
                setItemID(qrCode);
                setItemPageVisible(true);
              } else {
                console.log(
                  `User: ${user}, Item owner: ${docSnapshot.data().userID}`,
                ); // FIXME: user was previously observed as null here.
                alert(
                  'This item is not for sale. Is this your item? Please login to view it.',
                );
              }
            }
          } else {
            // New QR code: require authentication before starting the Item Builder flow.
            console.log('DB miss!');

            if (!user) {
              alert('Please login to add an item.');
            } else {
              setQRCode(qrCode);
              setCurrentStep('choose-action');
            }
          }
        } catch (error) {
          console.error('Error searching for item in Firestore:', error);
        }
      };

      searchItemInFirestore();
    }
  }, [authReady, user]);

  // Run step-specific side effects only when entering a different step.
  // Run side effects only when entering a different Item Builder step.
  useEffect(() => {
    if (previousStepRef.current === currentStep) return;

    previousStepRef.current = currentStep;

    switch (currentStep) {
      case 'select-collection':
        dumpWorkingItem();
        break;

      case 'edit-description':
        setTitle(titlePreview);
        break;

      case 'set-price':
        setDescription(descriptionPreview);
        break;
    }
  }, [
    currentStep,
    dumpWorkingItem,
    setTitle,
    titlePreview,
    setDescription,
    descriptionPreview,
  ]);

  return (
    <div
      id='MyApp'
      className='absolute size-full mx-auto box-border min-h-screen bg-page pt-[7.5vh]'>
      <div
        aria-hidden='true'
        className='pointer-events-none absolute inset-x-0 top-[7.5vh] z-30 h-[5vh]'
        style={{
          background:
            'linear-gradient(to bottom, var(--page-background) 0%, transparent 100%)',
        }}
      />
      <div
        id='ItemBuilderContainer'
        className={`relative flex h-full w-full flex-col items-center overflow-clip ${
          centerStepContent ? 'justify-center' : 'justify-start'
        } ${
          stepNeedsTopSpacing ? 'pt-16 sm:pt-16' : ''
        }`}>
        {/* Item Builder elements are configured in ItemBuilderConfiguration rather than
    hardcoded into the app shell. */}
        {stepComponents.map((Component, index) => (
          <React.Fragment key={index}>{Component}</React.Fragment>
        ))}
      </div>

      {/* The item detail page is shown separately from the Item Builder steps. */}
      {itemPageVisible && <ItemPageContainer />}

      <Nav />
      <div
        aria-hidden='true'
        className='pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[25vh]'
        style={{
          background:
            'linear-gradient(to bottom, transparent 0%, var(--page-background) 100%)',
        }}
      />
    </div>
  );
};

export default MyApp;
