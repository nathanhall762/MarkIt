import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FacilityUnit } from '../../types/facility';
import {
  LANDMARK_PRESETS,
  MAP_HEIGHT_FT,
  MAP_WIDTH_FT,
  SNAP_FT,
  STORAGE_KEY,
  alignAisleToDoors,
  computeAisleWarnings,
  computeBlockedDoors,
  computeOverlaps,
  createStarterMap,
  defaultRate,
  findOpenSpace,
  generateUnitsForRoof,
  snap,
  type DoorSide,
  type LandmarkKind,
  type MapItem,
  type MapLandmark,
  type MapUnit,
  type TracedRoofRect,
} from './layoutBuilderTypes';

type MapViewMode = 'builder' | 'live' | 'public';

interface DragState {
  ids: string[];
  startClientX: number;
  startClientY: number;
  origins: Record<string, { xFt: number; yFt: number }>;
  snapshotBefore: MapItem[];
  moved: boolean;
}

interface FacilityLayoutBuilderProps {
  facilityId: string;
  facilityName: string;
  crmUnits?: FacilityUnit[];
  onInspectCrmUnit?: (unit: FacilityUnit) => void;
  onImportUnits: (units: FacilityUnit[], sourceLabel: string) => void;
}

function getLandmarkEmoji(kind: LandmarkKind): string {
  return LANDMARK_PRESETS.find((p) => p.kind === kind)?.emoji ?? '📍';
}

function doorBarClass(door: DoorSide): string {
  if (door === 'north') return 'top-0 inset-x-1.5 h-1';
  if (door === 'south') return 'bottom-0 inset-x-1.5 h-1';
  if (door === 'east') return 'right-0 inset-y-1.5 w-1';
  return 'left-0 inset-y-1.5 w-1';
}

export const FacilityLayoutBuilder: React.FC<FacilityLayoutBuilderProps> = ({
  facilityId,
  facilityName,
  crmUnits = [],
  onInspectCrmUnit,
  onImportUnits,
}) => {
  const siteStorageKey = `${STORAGE_KEY}:${facilityId}`;
  const loadSiteItems = useCallback((key: string): MapItem[] => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as MapItem[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return createStarterMap();
  }, []);

  const [items, setItems] = useState<MapItem[]>(() => loadSiteItems(siteStorageKey));

  const [past, setPast] = useState<MapItem[][]>([]);
  const [future, setFuture] = useState<MapItem[][]>([]);
  const [viewMode, setViewMode] = useState<MapViewMode>('builder');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [zoomPxPerFt, setZoomPxPerFt] = useState<number>(7);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [marquee, setMarquee] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [publicReserveUnit, setPublicReserveUnit] = useState<MapUnit | null>(null);
  const [liveStatusFilter, setLiveStatusFilter] = useState<
    'ALL' | 'Vacant' | 'Occupied' | 'Past Due' | 'Overlocked'
  >('ALL');

  // Underlay trace image (satellite screenshot / PDF export)
  const [underlayUrl, setUnderlayUrl] = useState<string | null>(null);
  const [underlayOpacity, setUnderlayOpacity] = useState<number>(35);
  const [underlayRotation, setUnderlayRotation] = useState<number>(0);

  // Tier 2 Smart Satellite Roof Trace & Auto-Fill
  const [traceRoofMode, setTraceRoofMode] = useState<boolean>(false);
  const [tracedRoof, setTracedRoof] = useState<TracedRoofRect | null>(null);
  const [roofBuilding, setRoofBuilding] = useState<string>('F');
  const [roofUnitW, setRoofUnitW] = useState<number>(10);
  const [roofUnitD, setRoofUnitD] = useState<number>(10);
  const [roofLayout, setRoofLayout] = useState<'back-to-back' | 'single'>('back-to-back');
  const [roofDoorSide, setRoofDoorSide] = useState<DoorSide>('south');
  const [roofAutoAlignAisle, setRoofAutoAlignAisle] = useState<boolean>(true);

  // Block Stamp Controls
  const [stampCount, setStampCount] = useState<number>(4);
  const [stampWidth, setStampWidth] = useState<number>(10);
  const [stampDepth, setStampDepth] = useState<number>(10);
  const [stampLayout, setStampLayout] = useState<'single' | 'back-to-back'>('back-to-back');
  const [stampBuilding, setStampBuilding] = useState<string>('F');
  const [stampType, setStampType] = useState<string>('Drive-Up');
  const [stampRate, setStampRate] = useState<number>(115);

  // Bulk Edit Inputs
  const [bulkRate, setBulkRate] = useState<number>(115);
  const [bulkWidth, setBulkWidth] = useState<number>(10);
  const [bulkDepth, setBulkDepth] = useState<number>(10);
  const [bulkBldg, setBulkBldg] = useState<string>('D');

  // Rich Auto-Number Scale Inputs
  const [rangePrefix, setRangePrefix] = useState<string>('D-');
  const [rangeStart, setRangeStart] = useState<number>(101);
  const [rangeEnd, setRangeEnd] = useState<number>(115);
  const [rangeStep, setRangeStep] = useState<number>(1);
  const [rangeSkip, setRangeSkip] = useState<string>('');

  const canvasRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Helper to commit history before mutating items
  const commitItems = useCallback((next: MapItem[]) => {
    setItems((prev) => {
      setPast((p) => [...p.slice(-29), prev]);
      setFuture([]);
      return next;
    });
    setSavedBanner(null);
  }, []);

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setItems((curr) => {
        setFuture((f) => [curr, ...f.slice(0, 29)]);
        return previous;
      });
      return prevPast.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const nextState = prevFuture[0];
      setItems((curr) => {
        setPast((p) => [...p.slice(-29), curr]);
        return nextState;
      });
      return prevFuture.slice(1);
    });
  }, []);

  useEffect(() => {
    setItems(loadSiteItems(siteStorageKey));
    setPast([]);
    setFuture([]);
    setSelectedIds([]);
  }, [siteStorageKey, loadSiteItems]);

  useEffect(() => {
    try {
      localStorage.setItem(siteStorageKey, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [siteStorageKey, items]);

  // Derived collections
  const mapUnits = useMemo(
    () => items.filter((it): it is MapUnit => it.itemKind === 'unit'),
    [items],
  );
  const selectedItems = useMemo(
    () => items.filter((it) => selectedIds.includes(it.id)),
    [items, selectedIds],
  );
  const selectedUnits = useMemo(
    () => selectedItems.filter((it): it is MapUnit => it.itemKind === 'unit'),
    [selectedItems],
  );
  const primarySelected = selectedItems[0] ?? null;
  const primaryUnit =
    primarySelected?.itemKind === 'unit' ? primarySelected : null;

  // Live CRM matching by unitNumber/label
  const crmByNumber = useMemo(() => {
    const map = new Map<string, FacilityUnit>();
    crmUnits.forEach((u) => map.set(u.unitNumber.trim().toUpperCase(), u));
    return map;
  }, [crmUnits]);

  const metrics = useMemo(() => {
    const totalSqft = mapUnits.reduce((s, u) => s + u.widthFt * u.depthFt, 0);
    const totalRent = mapUnits.reduce((s, u) => s + u.rate, 0);
    const avgPerSqft = totalSqft > 0 ? totalRent / totalSqft : 0;
    const buildingCount = new Set(mapUnits.map((u) => u.building)).size;
    return { totalSqft, totalRent, avgPerSqft, buildingCount };
  }, [mapUnits]);

  const overlapIds = useMemo(() => computeOverlaps(items), [items]);
  const blockedDoorReasons = useMemo(() => computeBlockedDoors(items), [items]);
  const aisleWarnings = useMemo(() => computeAisleWarnings(items), [items]);
  const blockedUnitIds = useMemo(
    () => Array.from(blockedDoorReasons.keys()),
    [blockedDoorReasons],
  );

  // Pointer drag-and-drop listeners
  useEffect(() => {
    if (!dragState) return;

    const handleMove = (e: PointerEvent) => {
      const dxPx = e.clientX - dragState.startClientX;
      const dyPx = e.clientY - dragState.startClientY;
      const dxFt = dxPx / zoomPxPerFt;
      const dyFt = dyPx / zoomPxPerFt;
      const moved = Math.abs(dxPx) > 2 || Math.abs(dyPx) > 2;

      setItems((prev) =>
        prev.map((it) => {
          const orig = dragState.origins[it.id];
          if (!orig) return it;
          return {
            ...it,
            xFt: snap(orig.xFt + dxFt, MAP_WIDTH_FT - it.widthFt),
            yFt: snap(orig.yFt + dyFt, MAP_HEIGHT_FT - it.depthFt),
          };
        }),
      );
      if (moved && !dragState.moved) {
        setDragState((prev) => (prev ? { ...prev, moved: true } : null));
      }
      setSavedBanner(null);
    };

    const handleUp = () => {
      if (dragState.moved) {
        setPast((p) => [...p.slice(-29), dragState.snapshotBefore]);
        setFuture([]);
      }
      setDragState(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [dragState, zoomPxPerFt]);

  // Marquee drag-to-select box on empty canvas
  useEffect(() => {
    if (!marquee) return;

    const handleMove = (e: PointerEvent) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const curX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const curY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
      setMarquee((prev) => (prev ? { ...prev, curX, curY } : null));

      const leftFt = Math.min(marquee.startX, curX) / zoomPxPerFt;
      const rightFt = Math.max(marquee.startX, curX) / zoomPxPerFt;
      const topFt = Math.min(marquee.startY, curY) / zoomPxPerFt;
      const bottomFt = Math.max(marquee.startY, curY) / zoomPxPerFt;

      if (
        !traceRoofMode &&
        (Math.abs(curX - marquee.startX) > 4 || Math.abs(curY - marquee.startY) > 4)
      ) {
        const hitIds = items
          .filter(
            (it) =>
              !(it.itemKind === 'landmark' && it.landmarkKind === 'aisle') &&
              it.xFt < rightFt &&
              it.xFt + it.widthFt > leftFt &&
              it.yFt < bottomFt &&
              it.yFt + it.depthFt > topFt,
          )
          .map((it) => it.id);
        setSelectedIds(hitIds);
      }
    };

    const handleUp = () => {
      if (traceRoofMode) {
        const leftFt = Math.min(marquee.startX, marquee.curX) / zoomPxPerFt;
        const rightFt = Math.max(marquee.startX, marquee.curX) / zoomPxPerFt;
        const topFt = Math.min(marquee.startY, marquee.curY) / zoomPxPerFt;
        const bottomFt = Math.max(marquee.startY, marquee.curY) / zoomPxPerFt;
        const w = Math.max(0, snap(rightFt - leftFt, MAP_WIDTH_FT));
        const d = Math.max(0, snap(bottomFt - topFt, MAP_HEIGHT_FT));
        if (w >= 10 && d >= 10) {
          const xFt = snap(leftFt, MAP_WIDTH_FT - w);
          const yFt = snap(topFt, MAP_HEIGHT_FT - d);
          setTracedRoof({ xFt, yFt, widthFt: w, depthFt: d });
          // Suggest next unused building letter
          const used = new Set(
            items
              .filter((it): it is MapUnit => it.itemKind === 'unit')
              .map((u) => u.building.toUpperCase()),
          );
          const nextLetter =
            ['F', 'G', 'H', 'I', 'J', 'K', 'L'].find((ch) => !used.has(ch)) || 'F';
          setRoofBuilding(nextLetter);
        }
      }
      setMarquee(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [marquee, zoomPxPerFt, items, traceRoofMode]);

  const updateSelectedItems = useCallback(
    (patch: Partial<MapItem>) => {
      commitItems(
        items.map((it) =>
          selectedIds.includes(it.id) ? ({ ...it, ...patch } as MapItem) : it,
        ),
      );
    },
    [commitItems, items, selectedIds],
  );

  const updateSelectedUnits = useCallback(
    (patch: Partial<MapUnit>) => {
      commitItems(
        items.map((it) =>
          it.itemKind === 'unit' && selectedIds.includes(it.id)
            ? { ...it, ...patch }
            : it,
        ),
      );
    },
    [commitItems, items, selectedIds],
  );

  const nudgeSelected = useCallback(
    (dxFt: number, dyFt: number) => {
      if (selectedIds.length === 0) return;
      commitItems(
        items.map((it) =>
          selectedIds.includes(it.id)
            ? {
                ...it,
                xFt: snap(it.xFt + dxFt, MAP_WIDTH_FT - it.widthFt),
                yFt: snap(it.yFt + dyFt, MAP_HEIGHT_FT - it.depthFt),
              }
            : it,
        ),
      );
    },
    [commitItems, items, selectedIds],
  );

  const rotateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const nextDoorMap: Record<DoorSide, DoorSide> = {
      north: 'east',
      east: 'south',
      south: 'west',
      west: 'north',
    };
    commitItems(
      items.map((it) => {
        if (!selectedIds.includes(it.id)) return it;
        const rotatedBase = {
          ...it,
          widthFt: it.depthFt,
          depthFt: it.widthFt,
          xFt: Math.min(it.xFt, MAP_WIDTH_FT - it.depthFt),
          yFt: Math.min(it.yFt, MAP_HEIGHT_FT - it.widthFt),
        };
        return it.itemKind === 'unit'
          ? { ...rotatedBase, door: nextDoorMap[it.door] }
          : rotatedBase;
      }),
    );
  }, [commitItems, items, selectedIds]);

  const removeSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    commitItems(items.filter((it) => !selectedIds.includes(it.id)));
    setSelectedIds([]);
  }, [commitItems, items, selectedIds]);

  // Keyboard shortcuts (Builder mode only, ignored when typing in inputs)
  useEffect(() => {
    if (viewMode !== 'builder') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(mapUnits.map((u) => u.id));
        return;
      }
      if (selectedIds.length === 0) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        nudgeSelected(-5, 0);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        nudgeSelected(5, 0);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        nudgeSelected(0, -5);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        nudgeSelected(0, 5);
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        rotateSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        removeSelected();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    viewMode,
    handleUndo,
    handleRedo,
    mapUnits,
    selectedIds,
    nudgeSelected,
    rotateSelected,
    removeSelected,
  ]);

  const startDragItem = (e: React.PointerEvent, item: MapItem) => {
    e.stopPropagation();

    if (viewMode === 'live') {
      if (item.itemKind === 'unit') {
        const crm = crmByNumber.get(item.label.trim().toUpperCase());
        setSelectedIds([item.id]);
        if (crm && onInspectCrmUnit) {
          onInspectCrmUnit(crm);
        }
      }
      return;
    }

    if (viewMode === 'public') {
      if (item.itemKind === 'unit') {
        const crm = crmByNumber.get(item.label.trim().toUpperCase());
        const isVacant = !crm || crm.status === 'Vacant';
        if (isVacant) {
          setPublicReserveUnit(item);
        }
      }
      return;
    }

    if (e.shiftKey) {
      const anchor = items.find(
        (it) => it.id === selectedIds[selectedIds.length - 1],
      );
      if (
        anchor &&
        anchor.id !== item.id &&
        anchor.itemKind === 'unit' &&
        item.itemKind === 'unit'
      ) {
        if (anchor.yFt === item.yFt) {
          const minX = Math.min(anchor.xFt, item.xFt);
          const maxX = Math.max(
            anchor.xFt + anchor.widthFt,
            item.xFt + item.widthFt,
          );
          const rowIds = mapUnits
            .filter(
              (u) =>
                u.yFt === anchor.yFt &&
                u.xFt >= minX &&
                u.xFt + u.widthFt <= maxX,
            )
            .map((u) => u.id);
          setSelectedIds(Array.from(new Set([...selectedIds, ...rowIds])));
          return;
        }
        if (anchor.xFt === item.xFt) {
          const minY = Math.min(anchor.yFt, item.yFt);
          const maxY = Math.max(
            anchor.yFt + anchor.depthFt,
            item.yFt + item.depthFt,
          );
          const colIds = mapUnits
            .filter(
              (u) =>
                u.xFt === anchor.xFt &&
                u.yFt >= minY &&
                u.yFt + u.depthFt <= maxY,
            )
            .map((u) => u.id);
          setSelectedIds(Array.from(new Set([...selectedIds, ...colIds])));
          return;
        }
      }

      setSelectedIds(
        selectedIds.includes(item.id)
          ? selectedIds.filter((id) => id !== item.id)
          : [...selectedIds, item.id],
      );
      return;
    }

    const nextSelected =
      selectedIds.includes(item.id) && selectedIds.length > 1
        ? selectedIds
        : [item.id];
    setSelectedIds(nextSelected);

    const origins: Record<string, { xFt: number; yFt: number }> = {};
    items.forEach((it) => {
      if (nextSelected.includes(it.id)) {
        origins[it.id] = { xFt: it.xFt, yFt: it.yFt };
      }
    });

    setDragState({
      ids: nextSelected,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origins,
      snapshotBefore: items,
      moved: false,
    });
  };

  // Smart Open-Space Block Stamp
  const handleStampBlock = () => {
    const count = Math.max(1, Math.min(20, Math.round(stampCount) || 1));
    const w = Math.max(5, Math.min(40, Math.round(stampWidth) || 10));
    const d = Math.max(5, Math.min(40, Math.round(stampDepth) || 10));
    const bCode = stampBuilding.trim().toUpperCase().slice(0, 3) || 'F';

    const existingNums = mapUnits
      .filter((u) => u.building === bCode)
      .map((u) => parseInt(u.label.replace(/\D/g, ''), 10))
      .filter((n) => !Number.isNaN(n));
    let nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 101;

    const totalBlockW = w * count;
    const totalBlockD = stampLayout === 'back-to-back' ? d * 2 : d;
    const spot = findOpenSpace(items, totalBlockW, totalBlockD);

    const added: MapUnit[] = [];
    for (let i = 0; i < count; i += 1) {
      added.push({
        id: `u-${Date.now()}-n-${i}`,
        itemKind: 'unit',
        label: `${bCode}-${nextNum}`,
        building: bCode,
        xFt: snap(spot.xFt + i * w, MAP_WIDTH_FT - w),
        yFt: spot.yFt,
        widthFt: w,
        depthFt: d,
        door: 'north',
        unitType: stampType,
        rate: stampRate,
      });
      nextNum += 1;
    }

    if (stampLayout === 'back-to-back') {
      for (let i = 0; i < count; i += 1) {
        added.push({
          id: `u-${Date.now()}-s-${i}`,
          itemKind: 'unit',
          label: `${bCode}-${nextNum}`,
          building: bCode,
          xFt: snap(spot.xFt + i * w, MAP_WIDTH_FT - w),
          yFt: snap(spot.yFt + d, MAP_HEIGHT_FT - d),
          widthFt: w,
          depthFt: d,
          door: 'south',
          unitType: stampType,
          rate: stampRate,
        });
        nextNum += 1;
      }
    }

    commitItems([...items, ...added]);
    setSelectedIds(added.map((u) => u.id));
    setSavedBanner(`Placed ${added.length} unit(s) in open space automatically!`);
  };

  const handleAddLandmark = (preset: (typeof LANDMARK_PRESETS)[number]) => {
    const raw: MapLandmark = {
      id: `lm-${preset.kind}-${Date.now()}`,
      itemKind: 'landmark',
      landmarkKind: preset.kind,
      label: preset.label,
      xFt: 0,
      yFt: 0,
      widthFt: preset.widthFt,
      depthFt: preset.depthFt,
    };
    const aligned =
      preset.kind === 'aisle' ? alignAisleToDoors(raw, items) : null;
    const spot = aligned
      ? { xFt: aligned.xFt, yFt: aligned.yFt }
      : findOpenSpace(items, preset.widthFt, preset.depthFt);
    const lm: MapLandmark = aligned ?? {
      ...raw,
      xFt: spot.xFt,
      yFt: spot.yFt,
    };
    commitItems([...items, lm]);
    setSelectedIds([lm.id]);
    setSavedBanner(
      aligned
        ? `Added ${preset.label} aligned flush to unit doors!`
        : `Added ${preset.label} landmark to the map!`,
    );
  };

  const alignAllAisles = () => {
    let changed = 0;
    const next = items.map((it) => {
      if (it.itemKind !== 'landmark' || it.landmarkKind !== 'aisle') return it;
      const target = alignAisleToDoors(it, items);
      if (
        target &&
        (target.xFt !== it.xFt ||
          target.yFt !== it.yFt ||
          target.widthFt !== it.widthFt ||
          target.depthFt !== it.depthFt)
      ) {
        changed += 1;
        return target;
      }
      return it;
    });
    if (changed > 0) {
      commitItems(next);
      setSavedBanner(`Aligned ${changed} drive aisle${changed === 1 ? '' : 's'} flush to unit doors!`);
    }
  };

  const alignSingleAisle = (aisle: MapLandmark) => {
    const target = alignAisleToDoors(aisle, items);
    if (!target) {
      setSavedBanner('No facing unit doors found to align this aisle against.');
      return;
    }
    commitItems(items.map((it) => (it.id === aisle.id ? target : it)));
    setSavedBanner(`Aligned ${aisle.label} flush to facing unit doors!`);
  };

  // Alignment & Row Helper Tools
  const alignTop = () => {
    if (selectedItems.length < 2) return;
    const minY = Math.min(...selectedItems.map((it) => it.yFt));
    commitItems(
      items.map((it) => (selectedIds.includes(it.id) ? { ...it, yFt: minY } : it)),
    );
  };

  const alignLeft = () => {
    if (selectedItems.length < 2) return;
    const minX = Math.min(...selectedItems.map((it) => it.xFt));
    commitItems(
      items.map((it) => (selectedIds.includes(it.id) ? { ...it, xFt: minX } : it)),
    );
  };

  const snapFlush = () => {
    if (selectedItems.length < 2) return;
    const minX = Math.min(...selectedItems.map((it) => it.xFt));
    const maxX = Math.max(...selectedItems.map((it) => it.xFt));
    const minY = Math.min(...selectedItems.map((it) => it.yFt));
    const maxY = Math.max(...selectedItems.map((it) => it.yFt));
    const isVertical = maxY - minY > maxX - minX;

    const sorted = [...selectedItems].sort((a, b) =>
      isVertical ? a.yFt - b.yFt : a.xFt - b.xFt,
    );
    const posMap = new Map<string, { xFt: number; yFt: number }>();
    let cursor = isVertical ? minY : minX;
    sorted.forEach((it) => {
      posMap.set(
        it.id,
        isVertical
          ? { xFt: minX, yFt: snap(cursor, MAP_HEIGHT_FT - it.depthFt) }
          : { xFt: snap(cursor, MAP_WIDTH_FT - it.widthFt), yFt: minY },
      );
      cursor += isVertical ? it.depthFt : it.widthFt;
    });

    commitItems(
      items.map((it) => {
        const nextPos = posMap.get(it.id);
        return nextPos ? { ...it, ...nextPos } : it;
      }),
    );
  };

  const mirrorRowOpposite = () => {
    if (selectedUnits.length === 0) return;
    const opp: Record<DoorSide, DoorSide> = {
      north: 'south',
      south: 'north',
      east: 'west',
      west: 'east',
    };
    const first = selectedUnits[0];
    const isHorizontal = first.door === 'north' || first.door === 'south';
    const clones: MapUnit[] = selectedUnits.map((u, idx) => ({
      ...u,
      id: `mir-${Date.now()}-${idx}`,
      label: `${u.label}M`,
      door: opp[u.door],
      xFt: isHorizontal
        ? u.xFt
        : snap(
            u.door === 'east' ? u.xFt - u.widthFt : u.xFt + u.widthFt,
            MAP_WIDTH_FT - u.widthFt,
          ),
      yFt: !isHorizontal
        ? u.yFt
        : snap(
            u.door === 'south' ? u.yFt - u.depthFt : u.yFt + u.depthFt,
            MAP_HEIGHT_FT - u.depthFt,
          ),
    }));
    commitItems([...items, ...clones]);
    setSelectedIds(clones.map((c) => c.id));
    setSavedBanner(`Mirrored ${clones.length} unit(s) back-to-back with doors flipped!`);
  };

  const flipDoorsSelected = () => {
    const opp: Record<DoorSide, DoorSide> = {
      north: 'south',
      south: 'north',
      east: 'west',
      west: 'east',
    };
    commitItems(
      items.map((it) =>
        it.itemKind === 'unit' && selectedIds.includes(it.id)
          ? { ...it, door: opp[it.door] }
          : it,
      ),
    );
  };

  // Rich Auto-Number Scale (Start, End, Step, Skip list)
  const applyRangeNumbering = () => {
    const sorted = [...selectedUnits].sort((a, b) =>
      a.yFt !== b.yFt ? a.yFt - b.yFt : a.xFt - b.xFt,
    );
    if (sorted.length === 0) return;

    const start = Math.round(rangeStart) || 101;
    const end = Math.round(rangeEnd) || start;
    const stepMag = Math.max(1, Math.round(rangeStep) || 1);
    const dir = end >= start ? 1 : -1;
    const skipSet = new Set(
      rangeSkip
        .split(/[\s,]+/)
        .map((s) => parseInt(s, 10))
        .filter((n) => !Number.isNaN(n)),
    );

    const nums: number[] = [];
    for (
      let cur = start;
      dir > 0 ? cur <= end : cur >= end;
      cur += dir * stepMag
    ) {
      if (!skipSet.has(cur)) nums.push(cur);
      if (nums.length >= 60) break;
    }
    if (nums.length === 0) return;

    const minX = Math.min(...sorted.map((u) => u.xFt));
    const maxX = Math.max(...sorted.map((u) => u.xFt));
    const minY = Math.min(...sorted.map((u) => u.yFt));
    const maxY = Math.max(...sorted.map((u) => u.yFt));
    const isVertical = sorted.length > 1 && maxY - minY > maxX - minX;

    const labelMap = new Map<string, string>();
    const existingCount = Math.min(sorted.length, nums.length);
    for (let i = 0; i < existingCount; i += 1) {
      labelMap.set(sorted[i].id, `${rangePrefix}${nums[i]}`);
    }

    const template = sorted[sorted.length - 1];
    const extraCopies: MapUnit[] = [];
    let cx = template.xFt;
    let cy = template.yFt;

    for (let i = sorted.length; i < nums.length; i += 1) {
      if (isVertical) {
        cy += template.depthFt;
        if (cy + template.depthFt > MAP_HEIGHT_FT) {
          cy = minY;
          cx = Math.min(MAP_WIDTH_FT - template.widthFt, cx + template.widthFt);
        }
      } else {
        cx += template.widthFt;
        if (cx + template.widthFt > MAP_WIDTH_FT) {
          cx = minX;
          cy = Math.min(MAP_HEIGHT_FT - template.depthFt, cy + template.depthFt);
        }
      }
      extraCopies.push({
        ...template,
        id: `rng-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 4)}`,
        label: `${rangePrefix}${nums[i]}`,
        xFt: snap(cx, MAP_WIDTH_FT - template.widthFt),
        yFt: snap(cy, MAP_HEIGHT_FT - template.depthFt),
      });
    }

    commitItems([
      ...items.map((it) =>
        labelMap.has(it.id) ? { ...it, label: labelMap.get(it.id)! } : it,
      ),
      ...extraCopies,
    ]);
    setSelectedIds([
      ...sorted.slice(0, existingCount).map((u) => u.id),
      ...extraCopies.map((c) => c.id),
    ]);
    setSavedBanner(
      `Numbered ${nums.length} units (${rangePrefix}${nums[0]} → ${rangePrefix}${nums[nums.length - 1]})${extraCopies.length ? `, added ${extraCopies.length} aligned copies` : ''}!`,
    );
  };

  const splitSelectedUnit = () => {
    if (!primaryUnit) return;
    const halfW = Math.max(5, Math.floor(primaryUnit.widthFt / 2));
    const halfRate = Math.max(35, Math.round(primaryUnit.rate * 0.58));
    const aId = `${primaryUnit.id}-a-${Date.now()}`;
    const bId = `${primaryUnit.id}-b-${Date.now()}`;
    const next: MapItem[] = [];
    items.forEach((it) => {
      if (it.id === primaryUnit.id) {
        next.push(
          { ...primaryUnit, id: aId, label: `${primaryUnit.label}A`, widthFt: halfW, rate: halfRate },
          {
            ...primaryUnit,
            id: bId,
            label: `${primaryUnit.label}B`,
            xFt: Math.min(MAP_WIDTH_FT - halfW, primaryUnit.xFt + halfW),
            widthFt: halfW,
            rate: halfRate,
          },
        );
      } else {
        next.push(it);
      }
    });
    commitItems(next);
    setSelectedIds([aId, bId]);
  };

  const duplicateSelected = () => {
    const clones = selectedItems.map((it, idx) => ({
      ...it,
      id: `dup-${Date.now()}-${idx}`,
      label: `${it.label}+`,
      xFt: snap(it.xFt + 5, MAP_WIDTH_FT - it.widthFt),
      yFt: snap(it.yFt + 5, MAP_HEIGHT_FT - it.depthFt),
    }));
    if (clones.length === 0) return;
    commitItems([...items, ...clones]);
    setSelectedIds(clones.map((c) => c.id));
  };

  const handleSaveToCrm = () => {
    if (mapUnits.length === 0) return;
    const generated: FacilityUnit[] = mapUnits.map((u) => ({
      id: `u-map-${u.id}`,
      facilityId,
      building: u.building,
      floor: 1,
      unitNumber: u.label,
      sizeCode: `${u.widthFt}x${u.depthFt}`,
      sqft: u.widthFt * u.depthFt,
      unitType: u.unitType,
      status: 'Vacant',
      tenantName: '—',
      tenantEmail: '—',
      tenantPhone: '—',
      gatePinStatus: 'Inactive',
      monthlyRent: u.rate,
      streetRate: u.rate,
      autopayEnabled: false,
      paidThrough: '—',
      protectionPlan: 'None',
    }));
    onImportUnits(generated, `2D Grid Map (${mapUnits.length} units)`);
    setSavedBanner(
      `Saved ${generated.length} units (${metrics.totalSqft.toLocaleString()} sq ft · $${metrics.totalRent.toLocaleString()}/mo) to ${facilityName} Rent Roll!`,
    );
  };

  const handleExportCsv = () => {
    const header = 'UnitNumber,Building,X_ft,Y_ft,Width_ft,Depth_ft,Door,UnitType,Rate';
    const lines = mapUnits.map(
      (u) =>
        `${u.label},${u.building},${u.xFt},${u.yFt},${u.widthFt},${u.depthFt},${u.door},"${u.unitType}",${u.rate}`,
    );
    const blob = new Blob([[header, ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `markit-grid-map-layout.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUnderlayUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setUnderlayUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const uniqueBuildings = useMemo(
    () => Array.from(new Set(mapUnits.map((u) => u.building))).sort(),
    [mapUnits],
  );
  const gridStepPx = SNAP_FT * zoomPxPerFt;

  return (
    <div className="space-y-4 text-primary">
      {/* Top Mode Bar + KPIs */}
      <div className="bg-surface-subtle border border-border rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex bg-surface border border-border rounded-xl p-1 gap-1 text-xs">
            {(
              [
                { id: 'builder', label: '🛠️ Builder Mode' },
                { id: 'live', label: '🟢 Live Status Map' },
                { id: 'public', label: '🌐 Public Rental Preview' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setViewMode(m.id);
                  setPublicReserveUnit(null);
                }}
                className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  viewMode === m.id
                    ? 'bg-action-primary text-on-action-primary shadow-xs'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-secondary">
            {viewMode === 'builder'
              ? 'Drag units/landmarks on the 5-ft grid · Arrows nudge · R rotates · Del removes · Ctrl+Z undoes.'
              : viewMode === 'live'
                ? 'Live CRM overlay matched by unit # — click any unit to inspect tenant, balance & gate access.'
                : 'Preview what prospective renters see on your website — click any vacant door to reserve.'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0 text-xs">
          <div className="bg-surface border border-border rounded-xl px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-secondary">Bldgs</div>
            <div className="text-sm font-extrabold text-primary">{metrics.buildingCount}</div>
          </div>
          <div className="bg-surface border border-border rounded-xl px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-secondary">Units</div>
            <div className="text-sm font-extrabold text-primary">{mapUnits.length}</div>
          </div>
          <div className="bg-surface border border-border rounded-xl px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-secondary">Sq Ft</div>
            <div className="text-sm font-extrabold text-primary">{metrics.totalSqft.toLocaleString()}</div>
          </div>
          <div className="bg-surface border border-border rounded-xl px-3 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-secondary">Est. Roll</div>
            <div className="text-sm font-extrabold text-success">${metrics.totalRent.toLocaleString()}/mo</div>
          </div>
        </div>
      </div>

      {savedBanner && (
        <div className="bg-success-background border border-border text-success rounded-xl px-4 py-2.5 text-xs font-bold">
          ✓ {savedBanner}
        </div>
      )}

      {viewMode === 'public' && publicReserveUnit && (
        <div className="bg-surface border-2 border-brand-primary rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase text-brand-primary">
              Public Website Reservation Preview
            </div>
            <div className="text-sm font-extrabold text-primary">
              Unit {publicReserveUnit.label} · {publicReserveUnit.widthFt}×{publicReserveUnit.depthFt} {publicReserveUnit.unitType} — ${publicReserveUnit.rate}/mo
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSavedBanner(`Simulated online reservation for Unit ${publicReserveUnit.label}!`);
                setPublicReserveUnit(null);
              }}
              className="px-4 py-2 rounded-xl bg-action-primary text-on-action-primary font-bold cursor-pointer"
            >
              Reserve Online →
            </button>
            <button
              type="button"
              onClick={() => setPublicReserveUnit(null)}
              className="px-3 py-2 rounded-xl bg-surface-subtle border border-border font-bold text-secondary cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Builder Toolbar */}
      {viewMode === 'builder' && (
        <div className="bg-surface border border-border rounded-2xl p-3.5 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-end gap-2">
            <label className="space-y-1 w-14">
              <span className="font-bold text-secondary text-[10px]">Count</span>
              <input
                type="number"
                min={1}
                max={20}
                value={stampCount}
                onChange={(e) => setStampCount(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-2 py-1.5 rounded-lg border border-border bg-surface-subtle font-bold text-primary"
              />
            </label>
            <label className="space-y-1 w-14">
              <span className="font-bold text-secondary text-[10px]">W (ft)</span>
              <input
                type="number"
                min={5}
                max={40}
                step={5}
                value={stampWidth}
                onChange={(e) => {
                  const w = Math.max(5, Number(e.target.value) || 10);
                  setStampWidth(w);
                  setStampRate(defaultRate(w, stampDepth, stampType));
                }}
                className="w-full px-2 py-1.5 rounded-lg border border-border bg-surface-subtle font-bold text-primary"
              />
            </label>
            <label className="space-y-1 w-14">
              <span className="font-bold text-secondary text-[10px]">D (ft)</span>
              <input
                type="number"
                min={5}
                max={40}
                step={5}
                value={stampDepth}
                onChange={(e) => {
                  const d = Math.max(5, Number(e.target.value) || 10);
                  setStampDepth(d);
                  setStampRate(defaultRate(stampWidth, d, stampType));
                }}
                className="w-full px-2 py-1.5 rounded-lg border border-border bg-surface-subtle font-bold text-primary"
              />
            </label>
            <label className="space-y-1 w-14">
              <span className="font-bold text-secondary text-[10px]">Bldg</span>
              <input
                type="text"
                value={stampBuilding}
                onChange={(e) => setStampBuilding(e.target.value.toUpperCase().slice(0, 3))}
                className="w-full px-2 py-1.5 rounded-lg border border-border bg-surface-subtle font-bold text-primary text-center"
              />
            </label>
            <select
              value={stampLayout}
              onChange={(e) => setStampLayout(e.target.value as 'single' | 'back-to-back')}
              className="px-2 py-1.5 rounded-lg border border-border bg-surface-subtle font-bold text-primary"
            >
              <option value="back-to-back">Back-to-Back (2×)</option>
              <option value="single">Single Row</option>
            </select>
            <select
              value={stampType}
              onChange={(e) => {
                setStampType(e.target.value);
                setStampRate(defaultRate(stampWidth, stampDepth, e.target.value));
              }}
              className="px-2 py-1.5 rounded-lg border border-border bg-surface-subtle font-bold text-primary"
            >
              <option value="Drive-Up">Drive-Up</option>
              <option value="Climate Controlled">Climate</option>
              <option value="Non-Climate">Non-Climate</option>
            </select>
            <button
              type="button"
              onClick={handleStampBlock}
              className="px-3.5 py-1.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-extrabold transition cursor-pointer whitespace-nowrap"
            >
              + Stamp {stampLayout === 'back-to-back' ? stampCount * 2 : stampCount}
            </button>

            <div className="flex items-center gap-1 ml-auto">
              <button
                type="button"
                onClick={handleUndo}
                disabled={past.length === 0}
                className="px-2.5 py-1.5 rounded-lg bg-surface-subtle border border-border font-bold disabled:opacity-40 cursor-pointer"
                title="Undo (Ctrl+Z)"
              >
                ↶ Undo
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={future.length === 0}
                className="px-2.5 py-1.5 rounded-lg bg-surface-subtle border border-border font-bold disabled:opacity-40 cursor-pointer"
                title="Redo (Ctrl+Shift+Z)"
              >
                ↷ Redo
              </button>
            </div>
          </div>

          {/* Landmarks + Underlay Trace + Building Select */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border text-[11px]">
            <div className="flex flex-wrap items-center gap-1">
              <span className="font-bold text-secondary mr-1">Landmarks:</span>
              {LANDMARK_PRESETS.map((p) => (
                <button
                  key={p.kind}
                  type="button"
                  onClick={() => handleAddLandmark(p)}
                  className="px-2 py-0.5 rounded-lg bg-surface-subtle hover:bg-surface-brand border border-border font-semibold cursor-pointer"
                >
                  {p.emoji} {p.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUnderlayUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => {
                  setTraceRoofMode((prev) => !prev);
                  setTracedRoof(null);
                }}
                className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${
                  traceRoofMode
                    ? 'bg-action-primary text-on-action-primary border-action-primary'
                    : 'bg-surface-subtle hover:bg-surface-brand border-border text-primary'
                }`}
                title="Drag a rectangle over any building roof on the satellite image to auto-fill it with units"
              >
                {traceRoofMode ? '✏️ Tracing Roof… (ON)' : '✏️ Trace Roof'}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1 rounded-lg bg-surface-subtle hover:bg-surface-brand border border-border font-bold cursor-pointer"
              >
                🛰️ Trace Image
              </button>
              {underlayUrl && (
                <>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    value={underlayOpacity}
                    onChange={(e) => setUnderlayOpacity(Number(e.target.value))}
                    className="w-16 accent-emerald-600"
                    aria-label="Underlay opacity"
                  />
                  <span className="text-secondary text-[10px]">{underlayRotation}°</span>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    value={underlayRotation}
                    onChange={(e) => setUnderlayRotation(Number(e.target.value))}
                    className="w-14 accent-emerald-600"
                    aria-label="Underlay rotation"
                    title="Rotate satellite image to square up angled buildings"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setUnderlayUrl(null);
                      setUnderlayRotation(0);
                    }}
                    className="text-danger font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </>
              )}
              <span className="text-secondary">Zoom</span>
              <input
                type="range"
                min={5}
                max={11}
                value={zoomPxPerFt}
                onChange={(e) => setZoomPxPerFt(Number(e.target.value))}
                className="w-16 accent-emerald-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-bold text-secondary">Select Bldg:</span>
            {uniqueBuildings.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() =>
                  setSelectedIds(mapUnits.filter((u) => u.building === b).map((u) => u.id))
                }
                className="px-2 py-0.5 rounded-full bg-surface-subtle hover:bg-surface-brand border border-border font-bold cursor-pointer"
              >
                Bldg {b}
              </button>
            ))}
            <span className="text-secondary">· Drag empty grid = marquee select · Shift+click = range</span>
          </div>
        </div>
      )}

      {/* Main Grid Map + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 bg-surface border border-border rounded-2xl p-3 overflow-auto shadow-sm">
          {/* Status / Validation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-secondary mb-2 px-1">
            <span>
              {MAP_WIDTH_FT}×{MAP_HEIGHT_FT} ft grid · Snap {SNAP_FT} ft
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {overlapIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds(Array.from(overlapIds))}
                  className="px-2 py-0.5 rounded-full bg-warning-background text-warning border border-warning font-bold cursor-pointer"
                >
                  ⚠ {overlapIds.size} Overlapping
                </button>
              )}
              {blockedUnitIds.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSelectedIds(blockedUnitIds)}
                  className="px-2 py-0.5 rounded-full bg-danger-background text-danger border border-danger font-bold cursor-pointer"
                >
                  ⚠ {blockedUnitIds.length} Blocked Door{blockedUnitIds.length === 1 ? '' : 's'}
                </button>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-success-background text-success border border-border font-bold">
                  ✓ All Doors Clear
                </span>
              )}
              {viewMode === 'builder' && aisleWarnings.size > 0 && (
                <button
                  type="button"
                  onClick={alignAllAisles}
                  className="px-2 py-0.5 rounded-full bg-warning-background text-warning border border-warning font-bold cursor-pointer"
                  title="Snap every misaligned drive aisle flush against facing unit doors"
                >
                  ↔ Align Aisle{aisleWarnings.size === 1 ? '' : 's'} ({aisleWarnings.size})
                </button>
              )}
            </div>
          </div>

          {/* Live Status Map Color Legend & Quick Filter Pills (SiteLink-style) */}
          {viewMode === 'live' && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5 px-1 text-[11px]">
              {(
                [
                  { id: 'ALL', label: 'All Units', dot: 'bg-primary' },
                  { id: 'Vacant', label: 'Vacant', dot: 'bg-brand-primary' },
                  { id: 'Occupied', label: 'Occupied', dot: 'bg-success' },
                  { id: 'Past Due', label: 'Past Due', dot: 'bg-danger' },
                  { id: 'Overlocked', label: 'Overlocked', dot: 'bg-warning' },
                ] as const
              ).map((pill) => {
                const count =
                  pill.id === 'ALL'
                    ? mapUnits.length
                    : mapUnits.filter((u) => {
                        const c = crmByNumber.get(u.label.trim().toUpperCase());
                        if (pill.id === 'Vacant') return !c || c.status === 'Vacant';
                        if (pill.id === 'Occupied') return c?.status === 'Occupied';
                        if (pill.id === 'Past Due') return c?.status === 'Past Due';
                        return Boolean(
                          c &&
                            (c.gatePinStatus.toLowerCase().includes('overlock') ||
                              c.gatePinStatus.toLowerCase().includes('suspended')),
                        );
                      }).length;
                const active = liveStatusFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setLiveStatusFilter(pill.id)}
                    className={`px-2.5 py-0.5 rounded-full border font-bold flex items-center gap-1.5 cursor-pointer transition ${
                      active
                        ? 'bg-action-primary text-on-action-primary border-action-primary'
                        : 'bg-surface-subtle text-secondary hover:text-primary border-border'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${active ? 'bg-white' : pill.dot}`}
                    />
                    {pill.label} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {/* Traced Roof Auto-Fill Bar (Tier 2 Smart Satellite Overlay) */}
          {traceRoofMode && !tracedRoof && viewMode === 'builder' && (
            <div className="mb-2 px-3 py-2 rounded-xl bg-surface-brand border border-brand-primary text-[11px] font-semibold text-primary flex items-center justify-between gap-2">
              <span>
                ✏️ Drag a rectangle over any building roof on the map/satellite underlay to auto-fill it with units.
              </span>
              <button
                type="button"
                onClick={() => setTraceRoofMode(false)}
                className="px-2 py-0.5 rounded bg-surface border border-border text-secondary hover:text-primary font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          )}

          {tracedRoof && viewMode === 'builder' && (() => {
            const previewUnits = generateUnitsForRoof(tracedRoof, {
              building: roofBuilding || 'F',
              unitWidth: roofUnitW,
              unitDepth: roofUnitD,
              layout: roofLayout,
              doorSide: roofDoorSide,
              unitType: 'Drive-Up',
              rate: defaultRate(roofUnitW, roofUnitD, 'Drive-Up'),
            });
            return (
              <div className="mb-2 p-2.5 rounded-xl bg-surface-brand border border-brand-primary text-[11px] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-primary">
                    🏗️ Auto-Fill Traced Roof · {tracedRoof.widthFt}×{tracedRoof.depthFt} ft →{' '}
                    <span className="text-brand-primary">
                      {previewUnits.length} unit{previewUnits.length === 1 ? '' : 's'} ({previewUnits[0]?.label}..{previewUnits[previewUnits.length - 1]?.label})
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setTracedRoof(null)}
                    className="text-secondary hover:text-primary font-bold cursor-pointer"
                  >
                    Cancel ✕
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1">
                    <span className="text-secondary font-bold">Bldg</span>
                    <input
                      type="text"
                      value={roofBuilding}
                      onChange={(e) => setRoofBuilding(e.target.value.toUpperCase().slice(0, 3))}
                      className="w-10 px-1.5 py-0.5 rounded border border-border bg-surface font-bold text-primary"
                    />
                  </label>
                  <label className="flex items-center gap-1">
                    <span className="text-secondary font-bold">Size</span>
                    <select
                      value={`${roofUnitW}x${roofUnitD}`}
                      onChange={(e) => {
                        const [w, d] = e.target.value.split('x').map(Number);
                        setRoofUnitW(w);
                        setRoofUnitD(d);
                      }}
                      className="px-1.5 py-0.5 rounded border border-border bg-surface font-bold text-primary"
                    >
                      <option value="5x5">5×5</option>
                      <option value="5x10">5×10</option>
                      <option value="10x10">10×10</option>
                      <option value="10x15">10×15</option>
                      <option value="10x20">10×20</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-1">
                    <span className="text-secondary font-bold">Rows</span>
                    <select
                      value={roofLayout}
                      onChange={(e) =>
                        setRoofLayout(e.target.value as 'back-to-back' | 'single')
                      }
                      className="px-1.5 py-0.5 rounded border border-border bg-surface font-bold text-primary"
                    >
                      <option value="back-to-back">Back-to-Back</option>
                      <option value="single">Single Row</option>
                    </select>
                  </label>
                  {roofLayout === 'single' && (
                    <label className="flex items-center gap-1">
                      <span className="text-secondary font-bold">Doors</span>
                      <select
                        value={roofDoorSide}
                        onChange={(e) => setRoofDoorSide(e.target.value as DoorSide)}
                        className="px-1.5 py-0.5 rounded border border-border bg-surface font-bold text-primary"
                      >
                        <option value="south">South</option>
                        <option value="north">North</option>
                        <option value="east">East</option>
                        <option value="west">West</option>
                      </select>
                    </label>
                  )}
                  <label className="flex items-center gap-1 text-secondary font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={roofAutoAlignAisle}
                      onChange={(e) => setRoofAutoAlignAisle(e.target.checked)}
                    />
                    Align drive aisles
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      let nextItems = [...items, ...previewUnits];
                      if (roofAutoAlignAisle) {
                        nextItems = nextItems.map((it) => {
                          if (it.itemKind === 'landmark' && it.landmarkKind === 'aisle') {
                            return alignAisleToDoors(it, nextItems) || it;
                          }
                          return it;
                        });
                      }
                      commitItems(nextItems);
                      setSelectedIds(previewUnits.map((u) => u.id));
                      setTracedRoof(null);
                      setTraceRoofMode(false);
                      setSavedBanner(
                        `Filled traced roof with ${previewUnits.length} unit(s) (${previewUnits[0]?.label}..${previewUnits[previewUnits.length - 1]?.label})!`,
                      );
                    }}
                    className="ml-auto px-3 py-1 rounded-lg bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold cursor-pointer"
                  >
                    ✓ Fill Roof
                  </button>
                </div>
              </div>
            );
          })()}

          <div
            ref={canvasRef}
            onPointerDown={(e) => {
              if (viewMode !== 'builder') return;
              const rect = canvasRef.current?.getBoundingClientRect();
              if (!rect) return;
              const startX = e.clientX - rect.left;
              const startY = e.clientY - rect.top;
              setSelectedIds([]);
              setMarquee({ startX, startY, curX: startX, curY: startY });
            }}
            className="relative bg-page border-2 border-border rounded-xl overflow-hidden select-none touch-none cursor-crosshair"
            style={{
              width: `${MAP_WIDTH_FT * zoomPxPerFt}px`,
              height: `${MAP_HEIGHT_FT * zoomPxPerFt}px`,
              backgroundImage:
                'linear-gradient(to right, var(--border-color) 1px, transparent 1px), linear-gradient(to bottom, var(--border-color) 1px, transparent 1px)',
              backgroundSize: `${gridStepPx}px ${gridStepPx}px`,
            }}
          >
            {/* Optional Satellite / PDF Trace Underlay */}
            {underlayUrl && (
              <img
                src={underlayUrl}
                alt="Site trace underlay"
                style={{
                  opacity: underlayOpacity / 100,
                  transform: `rotate(${underlayRotation}deg)`,
                  transformOrigin: 'center center',
                }}
                className="pointer-events-none absolute inset-0 w-full h-full object-cover z-0"
              />
            )}

            {/* Traced Roof Pending Highlight */}
            {tracedRoof && viewMode === 'builder' && (
              <div
                style={{
                  left: `${tracedRoof.xFt * zoomPxPerFt}px`,
                  top: `${tracedRoof.yFt * zoomPxPerFt}px`,
                  width: `${tracedRoof.widthFt * zoomPxPerFt}px`,
                  height: `${tracedRoof.depthFt * zoomPxPerFt}px`,
                }}
                className="pointer-events-none absolute border-2 border-dashed border-brand-primary bg-surface-brand/40 rounded-lg z-40 flex items-center justify-center"
              >
                <span className="px-2 py-0.5 rounded bg-action-primary text-on-action-primary text-[10px] font-bold">
                  {tracedRoof.widthFt}×{tracedRoof.depthFt} ft Roof
                </span>
              </div>
            )}

            {/* Landmarks */}
            {items
              .filter((it): it is MapLandmark => it.itemKind === 'landmark')
              .map((lm) => {
                const isSelected = selectedIds.includes(lm.id);
                const isOverlap = overlapIds.has(lm.id);
                const isAisle = lm.landmarkKind === 'aisle';
                const aisleWarn = isAisle ? aisleWarnings.get(lm.id) : undefined;
                return (
                  <div
                    key={lm.id}
                    role="button"
                    tabIndex={0}
                    title={aisleWarn || lm.label}
                    onPointerDown={(e) => startDragItem(e, lm)}
                    style={{
                      left: `${lm.xFt * zoomPxPerFt}px`,
                      top: `${lm.yFt * zoomPxPerFt}px`,
                      width: `${lm.widthFt * zoomPxPerFt}px`,
                      height: `${lm.depthFt * zoomPxPerFt}px`,
                    }}
                    className={`absolute rounded-lg border-2 flex items-center justify-center text-center px-1 transition-shadow ${
                      isAisle
                        ? aisleWarn
                          ? 'border-dashed border-warning bg-warning-background/60 text-warning z-[1]'
                          : 'border-dashed border-border bg-surface-subtle/70 text-secondary z-[1]'
                        : 'border-border bg-surface-secondary text-primary z-[5]'
                    } ${viewMode === 'builder' ? 'cursor-grab active:cursor-grabbing' : ''} ${
                      isOverlap ? 'border-warning' : ''
                    } ${isSelected ? 'ring-2 ring-brand-primary ring-offset-1 ring-offset-page z-30' : ''}`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider truncate">
                      {getLandmarkEmoji(lm.landmarkKind)} {lm.label}
                    </span>
                  </div>
                );
              })}

            {/* Units */}
            {mapUnits.map((u) => {
              const isSelected = selectedIds.includes(u.id);
              const isDriveUp = u.unitType === 'Drive-Up';
              const blockedReason =
                viewMode === 'builder' ? blockedDoorReasons.get(u.id) : undefined;
              const isOverlap = viewMode === 'builder' && overlapIds.has(u.id);
              const crm = crmByNumber.get(u.label.trim().toUpperCase());

              let colorClass = isDriveUp
                ? 'border-border bg-warning-background hover:border-brand-primary'
                : 'border-border bg-surface-brand hover:border-brand-primary';
              let doorColor = 'bg-action-primary';

              if (viewMode === 'live') {
                const isOverlocked = Boolean(
                  crm &&
                    (crm.gatePinStatus.toLowerCase().includes('overlock') ||
                      crm.gatePinStatus.toLowerCase().includes('suspended')),
                );
                if (crm?.status === 'Past Due') {
                  colorClass = 'border-danger bg-danger-background';
                  doorColor = 'bg-danger';
                } else if (crm?.status === 'Occupied') {
                  colorClass = 'border-success bg-success-background';
                  doorColor = 'bg-success';
                } else {
                  colorClass = 'border-brand-primary bg-surface-brand';
                  doorColor = 'bg-brand-primary';
                }
                const matchesFilter =
                  liveStatusFilter === 'ALL' ||
                  (liveStatusFilter === 'Vacant' && (!crm || crm.status === 'Vacant')) ||
                  (liveStatusFilter === 'Occupied' && crm?.status === 'Occupied') ||
                  (liveStatusFilter === 'Past Due' && crm?.status === 'Past Due') ||
                  (liveStatusFilter === 'Overlocked' && isOverlocked);
                if (!matchesFilter) {
                  colorClass += ' opacity-25';
                }
              } else if (viewMode === 'public') {
                const isVacant = !crm || crm.status === 'Vacant';
                if (!isVacant) {
                  colorClass = 'border-border bg-surface-subtle opacity-45';
                  doorColor = 'bg-border';
                } else {
                  colorClass = 'border-success bg-success-background hover:border-brand-primary';
                  doorColor = 'bg-success';
                }
              } else if (blockedReason) {
                colorClass = 'border-danger bg-danger-background';
                doorColor = 'bg-danger';
              } else if (isOverlap) {
                colorClass = 'border-warning bg-warning-background';
              }

              return (
                <div
                  key={u.id}
                  role="button"
                  tabIndex={0}
                  title={
                    viewMode === 'live'
                      ? `${u.label} · ${crm ? `${crm.status} (${crm.tenantName})` : 'Not yet synced'}`
                      : blockedReason
                        ? `⚠ ${blockedReason}`
                        : `Unit ${u.label} (${u.widthFt}×${u.depthFt})`
                  }
                  onPointerDown={(e) => startDragItem(e, u)}
                  style={{
                    left: `${u.xFt * zoomPxPerFt}px`,
                    top: `${u.yFt * zoomPxPerFt}px`,
                    width: `${u.widthFt * zoomPxPerFt}px`,
                    height: `${u.depthFt * zoomPxPerFt}px`,
                  }}
                  className={`absolute rounded-md border-2 p-1 flex flex-col items-center justify-center text-center transition-shadow ${
                    viewMode === 'builder' ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                  } ${colorClass} ${
                    isSelected
                      ? 'ring-2 ring-brand-primary ring-offset-1 ring-offset-page z-30 shadow-lg'
                      : blockedReason
                        ? 'z-20'
                        : 'z-10'
                  }`}
                >
                  <span className={`absolute rounded-full ${doorColor} ${doorBarClass(u.door)}`} />
                  {blockedReason && (
                    <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-danger text-[9px] font-extrabold text-on-action-primary flex items-center justify-center leading-none">
                      !
                    </span>
                  )}
                  <span className="text-[10px] font-extrabold text-primary leading-tight truncate max-w-full">
                    {u.label}
                  </span>
                  <span className="text-[9px] font-mono text-secondary leading-none">
                    {viewMode === 'public' ? `$${u.rate}` : `${u.widthFt}×${u.depthFt}`}
                  </span>
                </div>
              );
            })}

            {/* Live Drag-to-Select Marquee Box */}
            {marquee && (
              <div
                style={{
                  left: `${Math.min(marquee.startX, marquee.curX)}px`,
                  top: `${Math.min(marquee.startY, marquee.curY)}px`,
                  width: `${Math.abs(marquee.curX - marquee.startX)}px`,
                  height: `${Math.abs(marquee.curY - marquee.startY)}px`,
                }}
                className="pointer-events-none absolute z-30 border-2 border-brand-primary bg-surface-brand/40 rounded-sm"
              />
            )}
          </div>
        </div>

        {/* Right Inspector Panel */}
        <div className="xl:col-span-4 space-y-3 text-xs">
          <div className="bg-surface border border-border rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-primary">
                {selectedIds.length > 1
                  ? `${selectedIds.length} Selected`
                  : primarySelected
                    ? primarySelected.label
                    : 'Inspector'}
              </span>
              {selectedUnits.length > 0 && viewMode === 'builder' && (
                <div className="flex items-center gap-1 text-[10px]">
                  <button
                    type="button"
                    onClick={() =>
                      primaryUnit &&
                      setSelectedIds(
                        mapUnits.filter((u) => u.yFt === primaryUnit.yFt).map((u) => u.id),
                      )
                    }
                    className="px-2 py-0.5 rounded bg-surface-subtle hover:bg-surface-brand border border-border font-bold cursor-pointer"
                  >
                    Row
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      primaryUnit &&
                      setSelectedIds(
                        mapUnits.filter((u) => u.xFt === primaryUnit.xFt).map((u) => u.id),
                      )
                    }
                    className="px-2 py-0.5 rounded bg-surface-subtle hover:bg-surface-brand border border-border font-bold cursor-pointer"
                  >
                    Col
                  </button>
                </div>
              )}
            </div>

            {selectedIds.length === 0 ? (
              <p className="text-secondary leading-relaxed">
                Click any unit or landmark to inspect/drag, drag empty grid for a marquee box, or switch to <strong>Live Status Map</strong> to check real occupancy.
              </p>
            ) : (
              <div className="space-y-2.5">
                {primaryUnit && blockedDoorReasons.get(primaryUnit.id) && viewMode === 'builder' && (
                  <div className="bg-danger-background border border-danger text-danger rounded-xl px-3 py-2 text-[11px] font-bold">
                    ⚠ {blockedDoorReasons.get(primaryUnit.id)} — flip door or add 5-ft aisle.
                  </div>
                )}

                {selectedUnits.length > 0 && viewMode === 'builder' && (
                  <>
                    {/* Mass Door Facing */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-secondary">Door Facing</span>
                        <button
                          type="button"
                          onClick={flipDoorsSelected}
                          className="text-[11px] font-bold text-brand-primary hover:underline cursor-pointer"
                        >
                          ⇄ Flip Opposite
                        </button>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {(
                          [
                            { id: 'north', label: '▲ N' },
                            { id: 'south', label: '▼ S' },
                            { id: 'west', label: '◄ W' },
                            { id: 'east', label: '► E' },
                          ] as const
                        ).map((dir) => {
                          const allMatch = selectedUnits.every((u) => u.door === dir.id);
                          return (
                            <button
                              key={dir.id}
                              type="button"
                              onClick={() => updateSelectedUnits({ door: dir.id })}
                              className={`py-1 rounded-lg border font-bold cursor-pointer ${
                                allMatch
                                  ? 'bg-action-primary border-action-primary text-on-action-primary'
                                  : 'bg-surface-subtle border-border text-primary hover:border-brand-primary'
                              }`}
                            >
                              {dir.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Mass Unit Type */}
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { val: 'Drive-Up', label: 'Drive-Up' },
                          { val: 'Climate Controlled', label: 'Climate' },
                          { val: 'Non-Climate', label: 'Non-Clim' },
                        ] as const
                      ).map((t) => {
                        const allMatch = selectedUnits.every((u) => u.unitType === t.val);
                        return (
                          <button
                            key={t.val}
                            type="button"
                            onClick={() => updateSelectedUnits({ unitType: t.val })}
                            className={`py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                              allMatch
                                ? 'bg-surface-brand border-brand-primary text-brand-primary'
                                : 'bg-surface-subtle border-border text-secondary hover:text-primary'
                            }`}
                          >
                            {t.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Rich Auto-Number Scale */}
                    <div className="bg-surface-brand/40 border border-brand-primary/50 rounded-xl p-2.5 space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-brand-primary">
                        Auto-Number Scale (Step / Skip)
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        <input
                          type="text"
                          value={rangePrefix}
                          onChange={(e) => setRangePrefix(e.target.value.slice(0, 6))}
                          placeholder="D-"
                          aria-label="Number prefix"
                          className="px-1.5 py-1 rounded border border-border bg-surface font-bold text-primary"
                        />
                        <input
                          type="number"
                          value={rangeStart}
                          onChange={(e) => setRangeStart(Number(e.target.value) || 0)}
                          aria-label="Start number"
                          className="px-1.5 py-1 rounded border border-border bg-surface font-bold text-primary"
                        />
                        <input
                          type="number"
                          value={rangeEnd}
                          onChange={(e) => setRangeEnd(Number(e.target.value) || 0)}
                          aria-label="End number"
                          className="px-1.5 py-1 rounded border border-border bg-surface font-bold text-primary"
                        />
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={rangeStep}
                          onChange={(e) => setRangeStep(Math.max(1, Number(e.target.value) || 1))}
                          title="Step (2 = odd/even)"
                          aria-label="Number step"
                          className="px-1.5 py-1 rounded border border-border bg-surface font-bold text-primary"
                        />
                        <input
                          type="text"
                          value={rangeSkip}
                          onChange={(e) => setRangeSkip(e.target.value)}
                          placeholder="13"
                          title="Skip numbers (comma separated)"
                          aria-label="Skip numbers"
                          className="px-1.5 py-1 rounded border border-border bg-surface font-bold text-primary"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={applyRangeNumbering}
                        className="w-full py-1.5 rounded-lg bg-action-primary text-on-action-primary font-bold text-[11px] cursor-pointer"
                      >
                        Apply {rangePrefix}{rangeStart} → {rangePrefix}{rangeEnd} (step {rangeStep})
                      </button>
                    </div>
                  </>
                )}

                {/* Landmark or Single-Unit Fields */}
                {selectedIds.length === 1 && primarySelected && viewMode === 'builder' && (
                  <div className="grid grid-cols-3 gap-1.5">
                    <label className="space-y-0.5 col-span-3">
                      <span className="text-[10px] font-bold text-secondary">Label</span>
                      <input
                        type="text"
                        value={primarySelected.label}
                        onChange={(e) => updateSelectedItems({ label: e.target.value })}
                        className="w-full px-2 py-1 rounded-lg border border-border bg-surface-subtle font-bold text-primary"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] font-bold text-secondary">W (ft)</span>
                      <input
                        type="number"
                        min={5}
                        max={100}
                        step={5}
                        value={primarySelected.widthFt}
                        onChange={(e) =>
                          updateSelectedItems({ widthFt: Math.max(5, Number(e.target.value) || 5) })
                        }
                        className="w-full px-2 py-1 rounded-lg border border-border bg-surface-subtle font-bold text-primary"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] font-bold text-secondary">D (ft)</span>
                      <input
                        type="number"
                        min={5}
                        max={60}
                        step={5}
                        value={primarySelected.depthFt}
                        onChange={(e) =>
                          updateSelectedItems({ depthFt: Math.max(5, Number(e.target.value) || 5) })
                        }
                        className="w-full px-2 py-1 rounded-lg border border-border bg-surface-subtle font-bold text-primary"
                      />
                    </label>
                    {primarySelected.itemKind === 'landmark' &&
                      primarySelected.landmarkKind === 'aisle' && (
                        <button
                          type="button"
                          onClick={() => alignSingleAisle(primarySelected)}
                          className="col-span-3 py-1.5 rounded-lg bg-action-primary text-on-action-primary font-bold text-[11px] cursor-pointer"
                        >
                          ↔ Align Aisle Flush to Doors
                        </button>
                      )}
                    {primaryUnit && (
                      <label className="space-y-0.5">
                        <span className="text-[10px] font-bold text-secondary">$/mo</span>
                        <input
                          type="number"
                          min={0}
                          value={primaryUnit.rate}
                          onChange={(e) =>
                            updateSelectedUnits({ rate: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-full px-2 py-1 rounded-lg border border-border bg-surface-subtle font-bold text-success"
                        />
                      </label>
                    )}
                  </div>
                )}

                {/* Bulk Size/Rate/Bldg when 2+ units */}
                {selectedUnits.length > 1 && viewMode === 'builder' && (
                  <div className="grid grid-cols-3 gap-1.5 bg-surface-subtle border border-border rounded-xl p-2">
                    <div className="col-span-3 flex gap-1">
                      <input
                        type="number"
                        min={5}
                        step={5}
                        value={bulkWidth}
                        onChange={(e) => setBulkWidth(Math.max(5, Number(e.target.value) || 5))}
                        className="w-14 px-1.5 py-1 rounded border border-border bg-surface font-bold"
                      />
                      <span className="self-center text-secondary">×</span>
                      <input
                        type="number"
                        min={5}
                        step={5}
                        value={bulkDepth}
                        onChange={(e) => setBulkDepth(Math.max(5, Number(e.target.value) || 5))}
                        className="w-14 px-1.5 py-1 rounded border border-border bg-surface font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => updateSelectedUnits({ widthFt: bulkWidth, depthFt: bulkDepth })}
                        className="flex-1 rounded border border-border bg-surface font-bold hover:border-brand-primary cursor-pointer"
                      >
                        Size
                      </button>
                    </div>
                    <input
                      type="number"
                      min={0}
                      value={bulkRate}
                      onChange={(e) => setBulkRate(Math.max(0, Number(e.target.value) || 0))}
                      className="px-1.5 py-1 rounded border border-border bg-surface font-bold text-success"
                    />
                    <button
                      type="button"
                      onClick={() => updateSelectedUnits({ rate: bulkRate })}
                      className="col-span-2 rounded border border-border bg-surface font-bold hover:border-brand-primary cursor-pointer"
                    >
                      Apply $/mo
                    </button>
                    <input
                      type="text"
                      value={bulkBldg}
                      onChange={(e) => setBulkBldg(e.target.value.toUpperCase().slice(0, 3))}
                      className="px-1.5 py-1 rounded border border-border bg-surface font-bold text-center"
                    />
                    <button
                      type="button"
                      onClick={() => updateSelectedUnits({ building: bulkBldg || 'D' })}
                      className="col-span-2 rounded border border-border bg-surface font-bold hover:border-brand-primary cursor-pointer"
                    >
                      Move to Bldg
                    </button>
                  </div>
                )}

                {/* Alignment & Mirror Row Helpers */}
                {viewMode === 'builder' && (
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    {selectedItems.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={alignTop}
                          className="py-1 rounded-lg bg-surface-subtle border border-border font-bold hover:border-brand-primary cursor-pointer"
                        >
                          Align Top
                        </button>
                        <button
                          type="button"
                          onClick={alignLeft}
                          className="py-1 rounded-lg bg-surface-subtle border border-border font-bold hover:border-brand-primary cursor-pointer"
                        >
                          Align Left
                        </button>
                        <button
                          type="button"
                          onClick={snapFlush}
                          className="py-1 rounded-lg bg-surface-subtle border border-border font-bold hover:border-brand-primary cursor-pointer"
                        >
                          Snap Flush
                        </button>
                      </>
                    )}
                    {selectedUnits.length > 0 && (
                      <button
                        type="button"
                        onClick={mirrorRowOpposite}
                        className="py-1 rounded-lg bg-surface-subtle border border-border font-bold hover:border-brand-primary cursor-pointer"
                      >
                        Mirror Row
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={rotateSelected}
                      className="py-1 rounded-lg bg-surface-subtle border border-border font-bold hover:border-brand-primary cursor-pointer"
                    >
                      ↻ Rotate (R)
                    </button>
                    <button
                      type="button"
                      onClick={duplicateSelected}
                      className="py-1 rounded-lg bg-surface-subtle border border-border font-bold hover:border-brand-primary cursor-pointer"
                    >
                      ⧉ Duplicate
                    </button>
                    {selectedIds.length === 1 && primaryUnit && (
                      <button
                        type="button"
                        onClick={splitSelectedUnit}
                        className="py-1 rounded-lg bg-surface-subtle border border-border font-bold hover:border-brand-primary cursor-pointer"
                      >
                        Split in 2
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={removeSelected}
                      className="py-1 rounded-lg bg-danger-background text-danger border border-border font-bold cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                )}

                {/* Nudge */}
                {viewMode === 'builder' && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-bold text-secondary">Nudge (5 ft):</span>
                    <div className="flex gap-1">
                      {[
                        { l: '←', x: -5, y: 0 },
                        { l: '↑', x: 0, y: -5 },
                        { l: '↓', x: 0, y: 5 },
                        { l: '→', x: 5, y: 0 },
                      ].map((b) => (
                        <button
                          key={b.l}
                          type="button"
                          onClick={() => nudgeSelected(b.x, b.y)}
                          className="w-7 h-7 rounded-lg bg-surface-subtle border border-border font-bold hover:border-brand-primary cursor-pointer"
                        >
                          {b.l}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Live Status Card */}
                {viewMode === 'live' && primaryUnit && (
                  <div className="bg-surface-subtle border border-border rounded-xl p-3 space-y-1">
                    {(() => {
                      const crm = crmByNumber.get(primaryUnit.label.trim().toUpperCase());
                      if (!crm) {
                        return (
                          <div className="text-secondary">
                            Not synced to Rent Roll yet — click <strong>Add All Units to CRM</strong> below.
                          </div>
                        );
                      }
                      return (
                        <>
                          <div className="font-extrabold text-primary">
                            {crm.status} · {crm.tenantName}
                          </div>
                          <div className="text-secondary">
                            ${crm.monthlyRent}/mo · Paid thru {crm.paidThrough}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-surface border border-border rounded-2xl p-4 space-y-2">
            <button
              type="button"
              onClick={handleSaveToCrm}
              disabled={mapUnits.length === 0}
              className="w-full py-2.5 rounded-xl bg-action-primary hover:bg-action-primary-hover disabled:opacity-40 text-on-action-primary font-bold transition cursor-pointer"
            >
              Add All {mapUnits.length} Units to {facilityName.split(' ')[0]} CRM
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="py-2 rounded-xl bg-surface-subtle hover:bg-surface border border-border font-bold text-primary cursor-pointer"
              >
                ↓ Export CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  commitItems(createStarterMap());
                  setSelectedIds([]);
                }}
                className="py-2 rounded-xl bg-surface-subtle hover:bg-surface border border-border font-bold text-secondary hover:text-primary cursor-pointer"
              >
                Reset Map
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
