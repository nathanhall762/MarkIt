import React, { useEffect, useMemo, useState } from 'react';
import type { Item } from '../../types/item';

type InteriorUnitSize = '5x5' | '5x10' | '10x10' | '10x15' | '10x20';

const GRID_DIMS: Record<InteriorUnitSize, { cols: number; rows: number; label: string }> = {
  '5x5': { cols: 5, rows: 5, label: '5×5 (25 sq ft)' },
  '5x10': { cols: 5, rows: 10, label: '5×10 (50 sq ft)' },
  '10x10': { cols: 8, rows: 8, label: '10×10 (100 sq ft)' },
  '10x15': { cols: 8, rows: 10, label: '10×15 (150 sq ft)' },
  '10x20': { cols: 8, rows: 12, label: '10×20 (200 sq ft)' },
};

interface PaletteTemplate {
  kind: string;
  emoji: string;
  label: string;
  w: number;
  h: number;
}

const PALETTE: PaletteTemplate[] = [
  { kind: 'tote', emoji: '📦', label: 'QR Tote', w: 2, h: 1 },
  { kind: 'shelf', emoji: '🗄️', label: 'Shelf Rack', w: 3, h: 1 },
  { kind: 'couch', emoji: '🛋️', label: 'Couch', w: 3, h: 2 },
  { kind: 'bike', emoji: '🚲', label: 'Bike', w: 1, h: 2 },
  { kind: 'ladder', emoji: '🪜', label: 'Ladder', w: 1, h: 3 },
  { kind: 'cooler', emoji: '🧊', label: 'Cooler', w: 2, h: 1 },
];

interface PlacedObject {
  id: string;
  kind: string;
  emoji: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  qrTag?: string;
}

const STORAGE_KEY = 'markit-unit-interior-layout-v1';

const DEFAULT_OBJECTS: PlacedObject[] = [
  { id: 'obj-1', kind: 'shelf', emoji: '🗄️', label: 'Tools Rack', x: 0, y: 0, w: 3, h: 1, qrTag: 'TOTE A-12' },
  { id: 'obj-2', kind: 'tote', emoji: '📦', label: 'Camping Bin', x: 5, y: 0, w: 2, h: 1, qrTag: 'TOTE B-04' },
  { id: 'obj-3', kind: 'cooler', emoji: '🧊', label: 'YETI Cooler', x: 5, y: 2, w: 2, h: 1, qrTag: 'DEMO7721' },
];

interface UnitInteriorPlannerProps {
  unitLabel: string;
  vaultItems: Item[];
  onClose: () => void;
}

export const UnitInteriorPlanner: React.FC<UnitInteriorPlannerProps> = ({
  unitLabel,
  vaultItems,
  onClose,
}) => {
  const [unitSize, setUnitSize] = useState<InteriorUnitSize>('10x10');
  const [objects, setObjects] = useState<PlacedObject[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          unitSize?: InteriorUnitSize;
          objects?: PlacedObject[];
        };
        if (Array.isArray(parsed.objects)) return parsed.objects;
      }
    } catch {
      // fall through
    }
    return DEFAULT_OBJECTS;
  });
  const [selectedId, setSelectedId] = useState<string | null>('obj-1');

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ unitSize, objects }),
      );
    } catch {
      // ignore storage errors
    }
  }, [unitSize, objects]);

  const dims = GRID_DIMS[unitSize];
  const selectedObj = objects.find((o) => o.id === selectedId) ?? null;

  const clampObj = (o: PlacedObject, d = dims): PlacedObject => {
    const w = Math.min(o.w, d.cols);
    const h = Math.min(o.h, d.rows);
    return {
      ...o,
      w,
      h,
      x: Math.max(0, Math.min(d.cols - w, o.x)),
      y: Math.max(0, Math.min(d.rows - h, o.y)),
    };
  };

  const handleSizeChange = (nextSize: InteriorUnitSize) => {
    setUnitSize(nextSize);
    const d = GRID_DIMS[nextSize];
    setObjects((prev) => prev.map((o) => clampObj(o, d)));
  };

  const addObject = (tpl: PaletteTemplate) => {
    const id = `obj-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const next = clampObj({
      id,
      kind: tpl.kind,
      emoji: tpl.emoji,
      label: tpl.label,
      x: 0,
      y: Math.min(dims.rows - tpl.h, Math.floor(dims.rows / 2)),
      w: tpl.w,
      h: tpl.h,
    });
    setObjects((prev) => [...prev, next]);
    setSelectedId(id);
  };

  const nudgeSelected = (dx: number, dy: number) => {
    if (!selectedId) return;
    setObjects((prev) =>
      prev.map((o) =>
        o.id === selectedId ? clampObj({ ...o, x: o.x + dx, y: o.y + dy }) : o,
      ),
    );
  };

  const rotateSelected = () => {
    if (!selectedId) return;
    setObjects((prev) =>
      prev.map((o) =>
        o.id === selectedId ? clampObj({ ...o, w: o.h, h: o.w }) : o,
      ),
    );
  };

  const moveSelectedToCell = (cx: number, cy: number) => {
    if (!selectedId) return;
    setObjects((prev) =>
      prev.map((o) => (o.id === selectedId ? clampObj({ ...o, x: cx, y: cy }) : o)),
    );
  };

  const updateSelected = (patch: Partial<PlacedObject>) => {
    if (!selectedId) return;
    setObjects((prev) =>
      prev.map((o) => (o.id === selectedId ? { ...o, ...patch } : o)),
    );
  };

  const removeSelected = () => {
    if (!selectedId) return;
    setObjects((prev) => prev.filter((o) => o.id !== selectedId));
    setSelectedId(null);
  };

  const spaceUsedPct = useMemo(() => {
    const totalCells = dims.cols * dims.rows;
    const usedCells = objects.reduce((sum, o) => sum + o.w * o.h, 0);
    return Math.min(100, Math.round((usedCells / totalCells) * 100));
  }, [objects, dims]);

  const doorBlocked = useMemo(() => {
    const doorRow = dims.rows - 1;
    const doorStart = Math.floor(dims.cols / 2) - 1;
    const doorEnd = doorStart + 2;
    return objects.some(
      (o) =>
        o.y + o.h > doorRow &&
        o.x < doorEnd &&
        o.x + o.w > doorStart,
    );
  }, [objects, dims]);

  return (
    <div className="w-full max-w-sm bg-surface border border-border rounded-2xl p-3.5 shadow-sm space-y-3 text-xs text-primary">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-brand-primary">
            Inside-a-Unit Planner
          </div>
          <h3 className="text-sm font-extrabold text-primary">
            {unitLabel} Floorplan
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-1 rounded-lg bg-surface-subtle border border-border font-bold text-secondary hover:text-primary cursor-pointer"
        >
          ‹ Back
        </button>
      </div>

      {/* Size & Utilization */}
      <div className="flex items-center justify-between gap-2">
        <select
          value={unitSize}
          onChange={(e) => handleSizeChange(e.target.value as InteriorUnitSize)}
          className="px-2.5 py-1.5 rounded-lg border border-border bg-surface-subtle font-bold text-primary"
        >
          {(Object.keys(GRID_DIMS) as InteriorUnitSize[]).map((sz) => (
            <option key={sz} value={sz}>
              {GRID_DIMS[sz].label}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <span className="px-2 py-1 rounded-lg bg-surface-subtle border border-border font-bold">
            {spaceUsedPct}% used
          </span>
          <span
            className={`px-2 py-1 rounded-lg border border-border font-bold ${
              doorBlocked
                ? 'bg-warning-background text-warning'
                : 'bg-success-background text-success'
            }`}
          >
            {doorBlocked ? 'Door tight' : 'Door clear'}
          </span>
        </div>
      </div>

      {/* Quick Item Palette */}
      <div className="flex flex-wrap gap-1">
        {PALETTE.map((tpl) => (
          <button
            key={tpl.kind}
            type="button"
            onClick={() => addObject(tpl)}
            className="px-2 py-1 rounded-lg bg-surface-subtle hover:bg-surface-brand border border-border hover:border-brand-primary font-semibold transition cursor-pointer"
          >
            {tpl.emoji} {tpl.label}
          </button>
        ))}
      </div>

      {/* Scaled 2D Floor Grid */}
      <div className="space-y-1">
        <div
          className="relative bg-page border-2 border-border rounded-xl overflow-hidden select-none"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${dims.cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${dims.rows}, 32px)`,
          }}
        >
          {/* Clickable background cells */}
          {Array.from({ length: dims.rows * dims.cols }).map((_, idx) => {
            const cx = idx % dims.cols;
            const cy = Math.floor(idx / dims.cols);
            return (
              <button
                key={`cell-${cx}-${cy}`}
                type="button"
                aria-label={`Move selected item to column ${cx + 1}, row ${cy + 1}`}
                onClick={() => moveSelectedToCell(cx, cy)}
                className="border border-border/40 hover:bg-surface-brand/40 transition cursor-pointer"
              />
            );
          })}

          {/* Placed Objects */}
          {objects.map((o) => {
            const isSelected = selectedId === o.id;
            return (
              <button
                key={o.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedId(o.id);
                }}
                style={{
                  position: 'absolute',
                  left: `${(o.x / dims.cols) * 100}%`,
                  top: `${(o.y / dims.rows) * 100}%`,
                  width: `${(o.w / dims.cols) * 100}%`,
                  height: `${(o.h / dims.rows) * 100}%`,
                }}
                className={`p-0.5 transition cursor-pointer`}
              >
                <div
                  className={`w-full h-full rounded-lg border-2 flex flex-col items-center justify-center px-1 overflow-hidden ${
                    isSelected
                      ? 'bg-surface-selected border-brand-primary shadow-sm'
                      : 'bg-surface border-border hover:border-brand-primary'
                  }`}
                >
                  <span className="text-[11px] font-bold leading-none truncate max-w-full">
                    {o.emoji} {o.label}
                  </span>
                  {o.qrTag && (
                    <span className="text-[9px] font-mono text-brand-primary leading-tight truncate max-w-full">
                      {o.qrTag}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mx-auto w-2/5 text-center py-0.5 rounded-b-lg bg-surface-subtle border border-t-0 border-border text-[10px] font-bold uppercase tracking-wider text-secondary">
          ▲ Roll-Up Door ▲
        </div>
      </div>

      {/* Selected Item Controls */}
      {selectedObj ? (
        <div className="bg-surface-subtle border border-border rounded-xl p-2.5 space-y-2">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={selectedObj.label}
              onChange={(e) => updateSelected({ label: e.target.value })}
              className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-border bg-surface text-xs font-bold text-primary"
            />
            <select
              value={selectedObj.qrTag ?? ''}
              onChange={(e) => updateSelected({ qrTag: e.target.value || undefined })}
              className="px-2 py-1 rounded-lg border border-border bg-surface text-[11px] font-mono text-primary max-w-[115px]"
            >
              <option value="">No QR</option>
              <option value="TOTE A-12">TOTE A-12</option>
              <option value="TOTE B-04">TOTE B-04</option>
              {vaultItems.map((it) => (
                <option key={it.itemDetails.QRCode} value={it.itemDetails.QRCode}>
                  #{it.itemDetails.QRCode.slice(-6)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              {[
                { label: '←', dx: -1, dy: 0 },
                { label: '↑', dx: 0, dy: -1 },
                { label: '↓', dx: 0, dy: 1 },
                { label: '→', dx: 1, dy: 0 },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={() => nudgeSelected(b.dx, b.dy)}
                  className="w-7 h-7 rounded-lg bg-surface border border-border font-bold hover:border-brand-primary cursor-pointer"
                >
                  {b.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={rotateSelected}
                className="px-2 py-1 rounded-lg bg-surface border border-border font-bold hover:border-brand-primary cursor-pointer"
              >
                ↻ Rotate
              </button>
              <button
                type="button"
                onClick={removeSelected}
                className="px-2 py-1 rounded-lg bg-danger-background text-danger border border-border font-bold cursor-pointer"
              >
                Del
              </button>
            </div>
          </div>
          <p className="text-[10px] text-secondary">
            Tip: Tap any empty cell in the grid to move the selected item there. Auto-saved locally.
          </p>
        </div>
      ) : (
        <div className="text-[11px] text-secondary text-center py-1">
          Tap any item on the grid to rename, link a QR tag, rotate, or move it.
        </div>
      )}
    </div>
  );
};
