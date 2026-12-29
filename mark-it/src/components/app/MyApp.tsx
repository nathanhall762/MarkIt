import Nav from '../item-builder/Nav';
import { useItemBuilderStepComponents } from '../../ItemBuilderConfiguration';
import React, { useEffect, useRef, useState } from 'react';
import useItemBuilderStore, { useAuthStore } from '../../StateStore';
import { itemBuilderOrder } from '../../ItemBuilderSteps';
import ItemPageContainer from './ItemPageContainer';
import { doc, getDoc } from 'firebase/firestore';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { db, firebaseApp } from '../../firebase';
import { useVaultStore } from '../../lib/vaultStore';
import { usePlatformStore } from '../../lib/platformStore';

const STEP_LABELS: Record<string, string> = {
  'scan-qr': 'Scan QR Label',
  'take-photo': 'Add Photos',
  'choose-action': 'Choose Purpose',
  'edit-title': 'Item Title',
  'edit-description': 'Description & Comps',
  'set-price': 'Set Price / Value',
  review: 'Review & Save',
};

const MyApp: React.FC = () => {
  const stepComponents = useItemBuilderStepComponents();
  const currentStep = useItemBuilderStore((state) => state.currentStep);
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
  const setSelectedCollection = useItemBuilderStore(
    (state) => state.setSelectedCollection,
  );
  const selectedCollection = useItemBuilderStore(
    (state) => state.selectedCollection,
  );
  const itemPageVisible = useItemBuilderStore((state) => state.itemPageVisible);
  const setItemPageVisible = useItemBuilderStore(
    (state) => state.setItemPageVisible,
  );
  const setItemID = useItemBuilderStore((state) => state.setItemID);

  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [authReady, setAuthReady] = useState(false);
  const [appBanner, setAppBanner] = useState<{
    tone: 'info' | 'warning' | 'success';
    text: string;
  } | null>(null);
  const [cureUnitId, setCureUnitId] = useState<string | null>(null);

  const { demoUserActive, setDemoUserActive, addCollection, vaultItems } =
    useVaultStore();
  const facilities = usePlatformStore((s) => s.facilities);
  const units = usePlatformStore((s) => s.units);

  useEffect(() => {
    const auth = getAuth(firebaseApp);
    return onAuthStateChanged(
      auth,
      (firebaseUser) => {
        if (firebaseUser) {
          setUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            username: firebaseUser.displayName,
          });
        } else if (useVaultStore.getState().demoUserActive) {
          setUser({
            uid: 'demo-tenant',
            email: 'tenant.b104@markit-demo.com',
            username: 'Hannah Cho (Unit B-104)',
          });
        } else {
          setUser(null);
        }
        setAuthReady(true);
      },
      () => {
        if (useVaultStore.getState().demoUserActive) {
          setUser({
            uid: 'demo-tenant',
            email: 'tenant.b104@markit-demo.com',
            username: 'Hannah Cho (Unit B-104)',
          });
        } else {
          setUser(null);
        }
        setAuthReady(true);
      },
    );
  }, [setUser]);

  // Handle magic deep links: ?facility=...&unit=..., ?cureUnit=..., and ?qrCode=...
  useEffect(() => {
    if (!authReady) return;
    const params = new URLSearchParams(window.location.search);
    const qFacility = params.get('facility');
    const qUnit = params.get('unit');
    const qCureUnit = params.get('cureUnit');
    const qrCode = params.get('qrCode');

    if (qCureUnit) {
      setCureUnitId(qCureUnit);
      if (!user) {
        setDemoUserActive(true);
        setSelectedCollection('col-b104');
        setUser({
          uid: 'demo-tenant',
          email: 'tenant.b104@markit-demo.com',
          username: 'Hannah Cho (Unit B-104)',
        });
      }
      return;
    }

    if (qFacility && qUnit) {
      const fac = facilities.find((f) => f.id === qFacility);
      const colId = `col-${qFacility.toLowerCase()}-${qUnit.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      addCollection({
        id: colId,
        ownerId: user?.uid || 'demo-tenant',
        collectionName: `Unit ${qUnit} — ${fac?.city || qFacility}`,
        description: `Paired at move-in for ${fac?.name || qFacility}`,
        facilityId: qFacility,
        facilityName: fac?.name || qFacility,
        unitNumber: qUnit,
      });
      if (!user) {
        setDemoUserActive(true);
        setUser({
          uid: 'demo-tenant',
          email: 'tenant.b104@markit-demo.com',
          username: `Tenant (Unit ${qUnit})`,
        });
      }
      setSelectedCollection(colId);
      setAppBanner({
        tone: 'success',
        text: `✓ QR Starter Pack paired to Unit ${qUnit}! Scan items to privately organize your unit or earn 0%-fee rent credits.`,
      });
      return;
    }

    if (qrCode) {
      const localMatch = vaultItems.find(
        (i) => i.itemDetails.QRCode === qrCode,
      );
      if (localMatch) {
        if (
          localMatch.actionType === 'sell' ||
          localMatch.actionType === 'rent' ||
          (user && user.uid === localMatch.userID)
        ) {
          setItemID(qrCode);
          setItemPageVisible(true);
        } else {
          setAppBanner({
            tone: 'warning',
            text: 'This stored item is private. Sign in as the item owner to view it.',
          });
        }
        return;
      }

      const searchItemInFirestore = async () => {
        try {
          const itemDocRef = doc(db, 'Items', qrCode);
          const docSnapshot = await getDoc(itemDocRef);

          if (docSnapshot.exists()) {
            const actionType = docSnapshot.data().actionType;
            if (actionType === 'sell' || actionType === 'rent') {
              setItemID(qrCode);
              setItemPageVisible(true);
            } else if (actionType === 'store') {
              if (user && user.uid === docSnapshot.data().userID) {
                setItemID(qrCode);
                setItemPageVisible(true);
              } else {
                setAppBanner({
                  tone: 'warning',
                  text: 'This item is stored privately. Please login as the owner to inspect it.',
                });
              }
            }
          } else {
            if (!user) {
              setAppBanner({
                tone: 'info',
                text: `New QR tag ${qrCode} detected — sign in or click Explore Interactive Demo Vault to claim it.`,
              });
            } else {
              if (!selectedCollection) {
                const fallbackCol = useVaultStore.getState().collections[0]?.id;
                if (fallbackCol) setSelectedCollection(fallbackCol);
              }
              setQRCode(qrCode);
              setCurrentStep('take-photo');
            }
          }
        } catch {
          if (user) {
            if (!selectedCollection) {
              const fallbackCol = useVaultStore.getState().collections[0]?.id;
              if (fallbackCol) setSelectedCollection(fallbackCol);
            }
            setQRCode(qrCode);
            setCurrentStep('take-photo');
          } else {
            setAppBanner({
              tone: 'info',
              text: `QR tag ${qrCode} ready — sign in or open Demo Vault to claim it.`,
            });
          }
        }
      };

      searchItemInFirestore();
    }
  }, [
    authReady,
    user,
    demoUserActive,
    facilities,
    addCollection,
    setUser,
    setDemoUserActive,
    setSelectedCollection,
    setQRCode,
    setCurrentStep,
    setItemID,
    setItemPageVisible,
    selectedCollection,
    vaultItems,
  ]);

  // Run step-specific side effects only when entering a different step.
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

  const cureUnit = cureUnitId
    ? units.find((u) => u.id === cureUnitId)
    : undefined;

  const builderIdx = itemBuilderOrder.indexOf(currentStep);
  const inBuilder = currentStep !== 'select-collection';

  return (
    <div
      id="MyApp"
      className="relative mx-auto box-border h-dvh max-h-dvh w-full overflow-hidden bg-page pt-24 flex flex-col"
    >
      {inBuilder && (
        <div className="px-4 py-2 bg-surface border-b border-border flex items-center justify-between text-xs z-30">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full bg-surface-brand text-brand-primary font-bold">
              Step {builderIdx} of {itemBuilderOrder.length - 1}
            </span>
            <span className="font-bold text-primary">
              {STEP_LABELS[currentStep] || currentStep}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCurrentStep('select-collection')}
            className="font-semibold text-secondary hover:text-primary cursor-pointer"
          >
            ✕ Cancel
          </button>
        </div>
      )}

      {appBanner && (
        <div
          className={`mx-4 mt-3 p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 z-30 ${
            appBanner.tone === 'success'
              ? 'bg-success-background text-success border-success'
              : appBanner.tone === 'warning'
                ? 'bg-warning-background text-warning border-border'
                : 'bg-surface-brand text-primary border-border'
          }`}
        >
          <span className="font-semibold">{appBanner.text}</span>
          <button
            type="button"
            onClick={() => setAppBanner(null)}
            className="font-bold cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {cureUnit && cureUnit.status === 'Past Due' && (
        <div className="mx-4 mt-3 p-3.5 rounded-2xl bg-warning-background border border-border text-xs space-y-1 z-30">
          <div className="font-bold text-warning">
            🤝 Private Debt-Cure Offer • Unit {cureUnit.unitNumber} ($
            {cureUnit.monthlyRent}.00 Due)
          </div>
          <p className="text-primary">
            Select any item below and tap <strong>Sell / Apply to Rent</strong> — facility staff never see your vault, and proceeds apply directly to unlock your gate.
          </p>
        </div>
      )}

      <div
        id="ItemBuilderContainer"
        className="relative flex flex-1 min-h-0 w-full flex-col items-center justify-start overflow-y-auto"
      >
        {stepComponents.map((Component, index) => (
          <React.Fragment key={index}>{Component}</React.Fragment>
        ))}
      </div>

      {itemPageVisible && <ItemPageContainer cureUnitId={cureUnitId || undefined} />}

      <Nav />
    </div>
  );
};

export default MyApp;
