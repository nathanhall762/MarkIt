import { useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import useAddSequenceStore from '../ZustandStore';
import QRScanner from './QRScanner';

const QRScannerViewport = () => {
  const [isScanning, setIsScanning] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');
  const setQRCode = useAddSequenceStore((state) => state.setQRCode);
  const setCurrentStep = useAddSequenceStore((state) => state.setCurrentStep);

  const startWithoutQr = async () => {
    setIsGenerating(true);
    setError('');

    try {
      // Match the six lowercase hexadecimal characters printed on MarkIt labels.
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const bytes = crypto.getRandomValues(new Uint8Array(3));
        const itemId = Array.from(bytes, (byte) =>
          byte.toString(16).padStart(2, '0'),
        ).join('');
        const existingItem = await getDoc(doc(db, 'Items', itemId));

        if (!existingItem.exists()) {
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
      <div className='flex flex-col text-center items-center'>
        <div className='aspect-square w-[100vw] bg-ltbg1 dark:bg-dkbg1 mb-2 max-w-md'>
          <QRScanner />
        </div>
        <button className='underline' onClick={() => setIsScanning(false)}>
          Back to options
        </button>
      </div>
    );
  }

  return (
    <div className='z-40 flex w-full flex-col items-center gap-4 px-6 py-10 text-center'>
      <h2>How would you like to add this item?</h2>
      <button
        className='w-full max-w-sm rounded-xl bg-action-primary p-4'
        onClick={() => setIsScanning(true)}
      >
        Scan QR code
      </button>
      <button
        className='w-full max-w-sm rounded-xl border border-border p-4'
        onClick={startWithoutQr}
        disabled={isGenerating}
      >
        {isGenerating ? 'Preparing item…' : 'Skip QR code and take photo'}
      </button>
      {error && <p role='alert'>{error}</p>}
    </div>
  );
};

export default QRScannerViewport;
