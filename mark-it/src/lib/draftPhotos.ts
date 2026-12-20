interface DraftPhotos {
  photo1: string;
  photo2: string;
  photo3: string;
}

const DATABASE_NAME = 'markit-draft-photos';
const STORE_NAME = 'photos';
const DATABASE_VERSION = 1;

function openDraftPhotoDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }

    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open draft photo database'));
  });
}

export async function saveDraftPhoto(slot: 1 | 2 | 3, photo: string): Promise<void> {
  const database = await openDraftPhotoDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put(photo, `photo${slot}`);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('Could not save draft photo'));
  });
  database.close();
}

export async function loadDraftPhotos(): Promise<DraftPhotos> {
  const database = await openDraftPhotoDatabase();
  const photos = await new Promise<DraftPhotos>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const values = [1, 2, 3].map((slot) => store.get(`photo${slot}`));

    transaction.oncomplete = () => {
      resolve({
        photo1: values[0].result as string || '',
        photo2: values[1].result as string || '',
        photo3: values[2].result as string || '',
      });
    };
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('Could not load draft photos'));
  });
  database.close();
  return photos;
}

export async function clearDraftPhotos(): Promise<void> {
  const database = await openDraftPhotoDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).clear();
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('Could not clear draft photos'));
  });
  database.close();
}
