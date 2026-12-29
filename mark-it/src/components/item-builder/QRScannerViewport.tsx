import { useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import useItemBuilderStore, { useAuthStore } from '../../StateStore';
import QRScanner from './QRScanner';

const QRScannerViewport = () => {
  const [isScanning, setIsScanning] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');
  const setQRCode = useItemBuilderStore((state) => state.setQRCode);
  const setCurrentStep = useItemBuilderStore((state) => state.setCurrentStep);
  const userId = useAuthStore((state) => state.user?.uid);

  const startWithoutQr = async () => {
    setIsGenerating(true);
    setError('');

    try {
      const makeHex = () => {
        const bytes = crypto.getRandomValues(new Uint8Array(6));
        return Array.from(bytes, (byte) =>
          byte.toString(16).padStart(2, '0'),
        ).join('');
      };

      if (userId === 'demo-tenant') {
        setQRCode(makeHex());
        setCurrentStep('take-photo');
        return;
      }

      for (let attempt = 0; attempt < 5; attempt += 1) {
        const itemId = makeHex();
        try {
          const existingItem = await getDoc(doc(db, 'Items', itemId));
          if (!existingItem.exists()) {
            setQRCode(itemId);
            setCurrentStep('take-photo');
            return;
          }
        } catch {
          setQRCode(itemId);
          setCurrentStep('take-photo');
          return;
        }
      }

      setError('Could not create an item ID. Please try again.');
    } catch (generationError) {
      console.error('Error generating item ID:', generationError);
      setError('Could not create an item ID. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  if (isScanning) {
    return (
      <div className="flex flex-col text-center items-center px-4 pb-6 w-full">
        <div className="aspect-square w-full bg-surface-subtle rounded-2xl overflow-hidden border border-border mb-3 max-w-md">
          <QRScanner />
        </div>
        <button
          type="button"
          className="px-4 py-2 rounded-xl border border-border bg-surface text-xs font-semibold text-primary cursor-pointer"
          onClick={() => setIsScanning(false)}
        >
          Back to options
        </button>
      </div>
    );
  }

  return (
    <div className="z-40 flex w-full flex-col items-center gap-4 px-6 py-8 text-center">
      <div className="space-y-1">
        <span className="text-xs font-bold uppercase tracking-wider text-brand-primary">
          Label Verification
        </span>
        <h2 className="text-lg font-bold text-primary">
          How would you like to tag this item?
        </h2>
        <p className="text-xs text-secondary max-w-xs mx-auto">
          Scan a printed MarkIt QR sticker or generate a digital vault ID automatically.
        </p>
      </div>

      <button
        type="button"
        className="w-full max-w-sm rounded-2xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary p-4 text-sm font-bold shadow-sm transition cursor-pointer"
        onClick={() => setIsScanning(true)}
      >
        📷 Scan Printed QR Label
      </button>

      <button
        type="button"
        className="w-full max-w-sm rounded-2xl border border-border bg-surface hover:bg-surface-subtle text-primary p-4 text-sm font-semibold transition cursor-pointer"
        onClick={startWithoutQr}
        disabled={isGenerating}
      >
        {isGenerating
          ? 'Generating Digital Vault Tag…'
          : '✨ Skip QR & Generate Tag'}
      </button>

      {error && (
        <p role="alert" className="text-xs font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
};

export default QRScannerViewport;
