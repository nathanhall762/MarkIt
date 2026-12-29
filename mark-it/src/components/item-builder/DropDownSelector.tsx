import { useEffect, useState, useRef } from 'react';
import { Icon } from '@iconify/react';
import useItemBuilderStore, {
  getUserCollections,
  useAuthStore,
} from '../../StateStore';
import type { Collection } from '../../StateStore';
import { addDoc, collection, doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { usePlatformStore } from '../../lib/platformStore';
import { useVaultStore } from '../../lib/vaultStore';

const DropdownSelector = () => {
  const user = useAuthStore((state) => state.user);
  const setSelectedCollection = useItemBuilderStore(
    (state) => state.setSelectedCollection,
  );
  const selectedCollection = useItemBuilderStore(
    (state) => state.selectedCollection,
  );

  const facilities = usePlatformStore((s) => s.facilities);
  const {
    collections: localCollections,
    addCollection,
    linkCollectionUnit,
  } = useVaultStore();

  const [remoteCollections, setRemoteCollections] = useState<Collection[]>([]);
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);
  const [newColModalOpen, setNewColModalOpen] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [linkFacilityId, setLinkFacilityId] = useState(
    facilities[0]?.id || '',
  );
  const [linkUnitNumber, setLinkUnitNumber] = useState('B-104');
  const [inlineMsg, setInlineMsg] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isDemoUser = user?.uid === 'demo-tenant';

  useEffect(() => {
    if (!user?.uid || isDemoUser) {
      setRemoteCollections([]);
      return;
    }
    getUserCollections(user.uid)
      .then((fetched) => {
        setRemoteCollections(fetched);
        if (fetched.length > 0 && !useItemBuilderStore.getState().selectedCollection) {
          setSelectedCollection(fetched[0].id);
        }
      })
      .catch(() => {
        setRemoteCollections([]);
      });
  }, [user?.uid, isDemoUser, setSelectedCollection]);

  // Combined list so collections always appear offline/demo and online
  const collections: Collection[] = (() => {
    if (!isDemoUser && remoteCollections.length > 0) {
      const seen = new Set(remoteCollections.map((c) => c.id));
      return [
        ...remoteCollections,
        ...localCollections.filter((c) => !seen.has(c.id)),
      ];
    }
    return localCollections;
  })();

  useEffect(() => {
    if (!selectedCollection && collections.length > 0) {
      setSelectedCollection(collections[0].id);
    }
  }, [selectedCollection, collections, setSelectedCollection]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownVisible(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectCollection = (collectionId: string) => {
    setSelectedCollection(collectionId);
    setIsDropdownVisible(false);
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newColName.trim();
    if (!trimmed || !user) return;

    const newCol: Collection = {
      id: `col-${Date.now().toString(36)}`,
      ownerId: user.uid,
      collectionName: trimmed,
      description: '',
    };

    if (!isDemoUser) {
      try {
        const ref = await addDoc(
          collection(db, `users/${user.uid}/Collections`),
          {
            collectionName: trimmed,
            description: '',
            ownerID: user.uid,
          },
        );
        newCol.id = ref.id;
        setRemoteCollections((prev) => [...prev, newCol]);
      } catch {
        // Fallback to local persisted collection cleanly
      }
    }

    addCollection(newCol);
    setSelectedCollection(newCol.id);
    setNewColName('');
    setNewColModalOpen(false);
    setInlineMsg(`Created collection “${trimmed}”.`);
  };

  const activeCol =
    collections.find((c) => c.id === selectedCollection) || collections[0];

  const handleSaveUnitLink = async () => {
    if (!activeCol) return;
    const fac = facilities.find((f) => f.id === linkFacilityId);
    const trimmedUnit = linkUnitNumber.trim().toUpperCase();

    linkCollectionUnit(
      activeCol.id,
      trimmedUnit ? linkFacilityId : undefined,
      trimmedUnit ? fac?.name || linkFacilityId : undefined,
      trimmedUnit || undefined,
    );

    if (!isDemoUser && user?.uid) {
      try {
        await updateDoc(
          doc(db, `users/${user.uid}/Collections`, activeCol.id),
          {
            facilityId: trimmedUnit ? linkFacilityId : '',
            facilityName: trimmedUnit ? fac?.name || linkFacilityId : '',
            unitNumber: trimmedUnit,
          },
        );
      } catch {
        // Local collection link remains saved
      }
    }

    setUnitModalOpen(false);
    setInlineMsg(
      trimmedUnit
        ? `Linked privately to Unit ${trimmedUnit}.`
        : 'Removed storage unit link.',
    );
  };

  return (
    <div
      id="DropDownSelector"
      className="relative w-full max-w-sm px-4 pt-3 z-40 shrink-0"
      ref={dropdownRef}
    >
      <button
        type="button"
        onClick={() => setIsDropdownVisible((v) => !v)}
        className="w-full bg-surface border border-border rounded-2xl flex items-center justify-between px-4 py-2.5 shadow-sm hover:border-action-primary transition cursor-pointer text-left"
      >
        <div className="min-w-0 pr-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-secondary">
            Active Collection / Bin
          </div>
          <div className="text-sm font-bold text-primary truncate">
            {activeCol?.collectionName || 'Select a Collection'}
          </div>
        </div>
        <Icon
          icon={isDropdownVisible ? 'bi:caret-up-fill' : 'bi:caret-down-fill'}
          height={16}
          width={16}
          className="text-secondary shrink-0"
        />
      </button>

      {activeCol && (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              setLinkFacilityId(
                activeCol.facilityId || facilities[0]?.id || '',
              );
              setLinkUnitNumber(activeCol.unitNumber || 'B-104');
              setUnitModalOpen(true);
            }}
            className="px-3 py-1 rounded-full text-[11px] font-semibold border border-border bg-surface text-secondary hover:text-primary hover:border-brand-primary transition cursor-pointer"
          >
            {activeCol.unitNumber
              ? `🔒 Unit ${activeCol.unitNumber} • ${activeCol.facilityName || activeCol.facilityId}`
              : '🏢 Link Collection to Storage Unit (Private)'}
          </button>
          <button
            type="button"
            onClick={() => setNewColModalOpen(true)}
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold border border-border bg-surface-subtle text-primary hover:border-brand-primary transition cursor-pointer"
          >
            + New Bin
          </button>
        </div>
      )}

      {inlineMsg && (
        <div className="mt-2 px-3 py-1.5 rounded-xl bg-success-background border border-border text-[11px] font-semibold text-success flex items-center justify-between gap-2">
          <span>{inlineMsg}</span>
          <button
            type="button"
            onClick={() => setInlineMsg(null)}
            className="text-secondary hover:text-primary cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {isDropdownVisible && (
        <div className="absolute left-4 right-4 mt-1.5 rounded-2xl border border-border bg-surface shadow-xl overflow-hidden z-50">
          <div className="max-h-56 overflow-y-auto divide-y divide-border">
            {collections.map((col) => {
              const isSel = col.id === activeCol?.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => handleSelectCollection(col.id)}
                  className={`w-full px-4 py-2.5 text-left text-xs transition cursor-pointer flex items-center justify-between gap-2 ${
                    isSel
                      ? 'bg-surface-brand font-bold text-brand-primary'
                      : 'text-primary hover:bg-surface-subtle'
                  }`}
                >
                  <span className="truncate">{col.collectionName}</span>
                  {col.unitNumber && (
                    <span className="text-[10px] font-mono text-secondary shrink-0">
                      {col.unitNumber}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              setIsDropdownVisible(false);
              setNewColModalOpen(true);
            }}
            className="w-full px-4 py-2.5 text-left text-xs font-bold text-brand-primary border-t border-border bg-surface-subtle hover:bg-surface cursor-pointer"
          >
            + Create New Collection / Bin
          </button>
        </div>
      )}

      {newColModalOpen && (
        <form
          onSubmit={handleCreateCollection}
          className="mt-2 p-4 rounded-2xl bg-surface border border-border shadow-xl space-y-3 text-left"
        >
          <div className="text-xs font-bold text-primary">
            New Vault Collection / Storage Bin
          </div>
          <input
            type="text"
            required
            placeholder="e.g., Holiday Totes or Jobsite Gear"
            value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle text-xs text-primary"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewColModalOpen(false)}
              className="px-3 py-1.5 rounded-xl border border-border text-xs font-semibold text-secondary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold cursor-pointer"
            >
              Create Collection
            </button>
          </div>
        </form>
      )}

      {unitModalOpen && activeCol && (
        <div className="mt-2 p-4 rounded-2xl bg-surface border border-border shadow-xl space-y-3 text-left">
          <div className="text-xs font-bold text-primary">
            Link “{activeCol.collectionName}” to a Storage Unit
          </div>
          <p className="text-[11px] text-secondary">
            Stored privately on your account. Facility operators cannot see your stored items or photos.
          </p>
          <select
            value={linkFacilityId}
            onChange={(e) => setLinkFacilityId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-primary"
          >
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.city})
              </option>
            ))}
          </select>
          <input
            type="text"
            value={linkUnitNumber}
            onChange={(e) => setLinkUnitNumber(e.target.value)}
            placeholder="Unit # (e.g. B-104, leave blank to unlink)"
            className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle text-xs text-primary"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setUnitModalOpen(false)}
              className="px-3 py-1.5 rounded-xl border border-border text-xs font-semibold text-secondary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveUnitLink}
              className="px-3.5 py-1.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold cursor-pointer"
            >
              Save Link
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DropdownSelector;
