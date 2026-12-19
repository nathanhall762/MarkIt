import React, { useState } from 'react';
import type { Facility, FacilityUnit } from '../../types/facility';
import { parseSizeFt } from '../../lib/facilityEngine';

interface FacilityBlueprint3DProps {
  facility: Facility;
  units: FacilityUnit[];
  selectedUnitId: string | undefined;
  sizeFilter: string;
  onSelectUnit: (unitId: string) => void;
}

const COS30 = Math.cos(Math.PI / 6);
const SIN30 = 0.5;
const SCALE = 4.2;

function iso(x: number, y: number, z: number, ox = 460, oy = 125): [number, number] {
  return [
    ox + (x - y) * COS30 * SCALE,
    oy + (x + y) * SIN30 * SCALE - z * SCALE,
  ];
}

function pts(coords: [number, number][]): string {
  return coords.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
}

interface PlacedBox {
  unit: FacilityUnit;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

function unitColors(status: FacilityUnit['status']) {
  if (status === 'Occupied') {
    return {
      roof: '#16a34a',
      front: '#15803d',
      side: '#14532d',
      door: '#dcfce7',
      doorLine: '#86efac',
    };
  }
  if (status === 'Past Due') {
    return {
      roof: '#dc2626',
      front: '#b91c1c',
      side: '#7f1d1d',
      door: '#fee2e2',
      doorLine: '#fca5a5',
    };
  }
  return {
    roof: '#2563eb',
    front: '#1d4ed8',
    side: '#1e3a8a',
    door: '#dbeafe',
    doorLine: '#93c5fd',
  };
}

function getHeightClass2D(sqft: number): string {
  if (sqft >= 250) return 'min-h-32';
  if (sqft >= 180) return 'min-h-28';
  if (sqft >= 130) return 'min-h-24';
  return 'min-h-20';
}

export const FacilityBlueprint3D: React.FC<FacilityBlueprint3DProps> = ({
  facility,
  units,
  selectedUnitId,
  sizeFilter,
  onSelectUnit,
}) => {
  const [mode, setMode] = useState<'3d' | '2d'>('3d');
  const [focusBuilding, setFocusBuilding] = useState<'ALL' | 'A' | 'B' | 'C' | 'D'>('ALL');
  const [showRoofs, setShowRoofs] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1);

  const bldgA = units.filter((u) => u.building === 'A');
  const bldgB = units.filter((u) => u.building === 'B');
  const bldgC = units.filter((u) => u.building === 'C');
  const bldgD = units.filter((u) => u.building === 'D');
  const hasMultiStoryB = bldgB.some((u) => (u.floor || 1) > 1);
  const isDriveUpB = bldgB.length > 0 && bldgB.every((u) => u.unitType.toLowerCase().includes('drive-up'));

  // Dynamic non-overlapping site layout: compute each wing's real width & max depth
  const wingMetrics = (wingUnits: FacilityUnit[]) => {
    const floors = [...new Set(wingUnits.map((u) => u.floor || 1))];
    let maxW = 0;
    let maxD = 10;
    floors.forEach((fl) => {
      let fw = 0;
      wingUnits
        .filter((u) => (u.floor || 1) === fl)
        .forEach((u) => {
          const { w, d } = parseSizeFt(u.sizeCode);
          fw += w;
          if (d > maxD) maxD = d;
        });
      if (fw > maxW) maxW = fw;
    });
    return { maxW, maxD };
  };

  const mA = wingMetrics(bldgA);
  const mB = wingMetrics(bldgB);
  const mC = wingMetrics(bldgC);
  const mD = wingMetrics(bldgD);

  // Guaranteed non-overlapping Y coordinates (generous 16ft aisles so 3D heights never cover path labels)
  const yEntryStart = 3;
  const yEntryEnd = 17;
  const yA = 22;
  const yAEnd = yA + (bldgA.length ? mA.maxD : 0);
  const yAisleStart = yAEnd + 4;
  const yAisleEnd = yAisleStart + 18;
  // A 3-story (28.5ft) building projects upward in isometric view; give 28ft clearance when multi-story so it never covers the road
  const yB = yAisleEnd + (hasMultiStoryB ? 28 : 8);
  const yBEnd = yB + (bldgB.length ? mB.maxD : 0);
  const yHallStart = yBEnd + 5;
  const yHallEnd = yHallStart + 14;
  const yCD = yHallEnd + 6;
  const yCDEnd = yCD + Math.max(bldgC.length ? mC.maxD : 0, bldgD.length ? mD.maxD : 0, 10);

  const bldgDGap = 10;
  const xCStart = 10;
  const xDStart = xCStart + (bldgC.length ? mC.maxW + bldgDGap : 0);
  const maxWingRight = Math.max(
    10 + mA.maxW,
    10 + mB.maxW + 18, // room for Freight Elevator
    xDStart + mD.maxW,
    78,
  );
  const slabW = maxWingRight + 10;
  const slabH = yCDEnd + 10;

  const boxes: PlacedBox[] = [];
  const placeWing = (
    wingUnits: FacilityUnit[],
    startX: number,
    startY: number,
    gapX: number,
    unitHeight: number,
  ) => {
    const floors = [...new Set(wingUnits.map((u) => u.floor || 1))].sort();
    floors.forEach((fl) => {
      let cx = startX;
      const z = (fl - 1) * unitHeight;
      wingUnits
        .filter((u) => (u.floor || 1) === fl)
        .forEach((u) => {
          const { w, d } = parseSizeFt(u.sizeCode);
          boxes.push({
            unit: u,
            x: cx,
            y: startY,
            z,
            w: w - gapX,
            d,
            h: unitHeight,
          });
          cx += w;
        });
    });
  };

  placeWing(bldgA, 10, yA, 0.6, 11);
  placeWing(bldgB, 10, yB, 0.5, 9.5);
  placeWing(bldgC, xCStart, yCD, 0.4, 8.5);
  placeWing(bldgD, xDStart, yCD, 0.4, 8);

  const sortedBoxes = [...boxes].sort(
    (a, b) => a.x + a.y - (b.x + b.y) || a.z - b.z,
  );

  const renderIsoBox = (b: PlacedBox) => {
    const { unit, x, y, z, w, d, h } = b;
    const isSelected = unit.id === selectedUnitId;
    const matches = sizeFilter === 'All' || unit.sizeCode === sizeFilter;
    const c = unitColors(unit.status);

    const p000 = iso(x, y, z);
    const p100 = iso(x + w, y, z);
    const p110 = iso(x + w, y + d, z);
    const p010 = iso(x, y + d, z);

    const p001 = iso(x, y, z + h);
    const p101 = iso(x + w, y, z + h);
    const p111 = iso(x + w, y + d, z + h);
    const p011 = iso(x, y + d, z + h);

    const doorPad = Math.max(0.8, w * 0.14);
    const dx0 = x + doorPad;
    const dx1 = x + w - doorPad;
    const dh = h * 0.78;
    const doorPoly = [
      iso(dx0, y + d + 0.05, z + 0.3),
      iso(dx1, y + d + 0.05, z + 0.3),
      iso(dx1, y + d + 0.05, z + dh),
      iso(dx0, y + d + 0.05, z + dh),
    ];

    const slatHeights = [0.22, 0.4, 0.58].map((f) => z + dh * f + 0.3);
    const roofCenter = iso(x + w / 2, y + d / 2, showRoofs ? z + h : z + 0.4);

    return (
      <g
        key={unit.id}
        onClick={() => onSelectUnit(unit.id)}
        style={{
          cursor: 'pointer',
          opacity: matches ? 1 : 0.22,
          transition: 'opacity 150ms ease',
        }}
      >
        {!showRoofs && (
          <polygon
            points={pts([p000, p100, p110, p010])}
            fill={c.roof}
            fillOpacity={0.35}
            stroke={isSelected ? '#fde047' : '#cbd5e1'}
            strokeWidth={isSelected ? 2 : 0.8}
          />
        )}

        <polygon
          points={pts([p100, p110, p111, p101])}
          fill={c.side}
          stroke={isSelected ? '#fde047' : '#0f172a'}
          strokeWidth={isSelected ? 2 : 0.8}
          strokeLinejoin="round"
        />

        <polygon
          points={pts([p010, p110, p111, p011])}
          fill={c.front}
          stroke={isSelected ? '#fde047' : '#0f172a'}
          strokeWidth={isSelected ? 2 : 0.8}
          strokeLinejoin="round"
        />

        <polygon
          points={pts(doorPoly)}
          fill={c.door}
          stroke="#0f172a"
          strokeWidth={0.7}
        />
        {slatHeights.map((sz, idx) => {
          const sL = iso(dx0 + 0.2, y + d + 0.06, sz);
          const sR = iso(dx1 - 0.2, y + d + 0.06, sz);
          return (
            <line
              key={idx}
              x1={sL[0]}
              y1={sL[1]}
              x2={sR[0]}
              y2={sR[1]}
              stroke={c.doorLine}
              strokeWidth={0.9}
            />
          );
        })}

        {showRoofs && (
          <polygon
            points={pts([p001, p101, p111, p011])}
            fill={c.roof}
            stroke={isSelected ? '#fde047' : '#0f172a'}
            strokeWidth={isSelected ? 2.4 : 0.9}
            strokeLinejoin="round"
          />
        )}

        <text
          x={roofCenter[0]}
          y={roofCenter[1] + 2}
          textAnchor="middle"
          fill="#ffffff"
          fontSize={w <= 5.5 ? '7' : '8.5'}
          fontWeight="800"
          fontFamily="system-ui, sans-serif"
          style={{ pointerEvents: 'none', textShadow: '0 1px 2px rgba(0,0,0,0.85)' }}
        >
          {unit.unitNumber}
        </text>
      </g>
    );
  };

  const render2DCard = (u: FacilityUnit) => {
    const isSelected = u.id === selectedUnitId;
    const matches = sizeFilter === 'All' || u.sizeCode === sizeFilter;
    const statusStyle =
      u.status === 'Occupied'
        ? 'bg-success-background border-success text-primary'
        : u.status === 'Past Due'
          ? 'bg-danger-background border-danger text-primary'
          : 'bg-surface-brand border-brand-primary text-primary';
    const doorColor =
      u.status === 'Occupied'
        ? 'bg-success'
        : u.status === 'Past Due'
          ? 'bg-danger'
          : 'bg-action-primary';

    return (
      <button
        key={u.id}
        type="button"
        onClick={() => onSelectUnit(u.id)}
        className={`w-full ${getHeightClass2D(u.sqft)} ${statusStyle} border-2 rounded-xl p-2 flex flex-col justify-between text-left transition-all relative overflow-hidden cursor-pointer ${
          isSelected ? 'ring-2 ring-action-primary' : ''
        } ${matches ? 'opacity-100' : 'opacity-25'}`}
      >
        <div className={`w-3/5 h-1.5 mx-auto rounded-b ${doorColor} -mt-2`} />
        <div className="flex items-center justify-between w-full mt-0.5 gap-1">
          <span className="text-xs font-bold whitespace-nowrap">{u.unitNumber}</span>
          <span className={`w-2 h-2 rounded-full shrink-0 ${doorColor}`} />
        </div>
        <div className="w-full">
          <div className="text-[11px] font-semibold leading-tight">
            {u.sizeCode}
          </div>
          <div className="text-[11px] text-secondary truncate">
            ${u.monthlyRent}/mo
          </div>
        </div>
      </button>
    );
  };

  // Dynamic non-overlapping site concrete pad & distinct pedestrian/drive paths
  const siteSlab = [iso(0, 0, 0), iso(slabW, 0, 0), iso(slabW, slabH, 0), iso(0, slabH, 0)];
  const entryRoad = [iso(2, yEntryStart, 0.1), iso(slabW - 2, yEntryStart, 0.1), iso(slabW - 2, yEntryEnd, 0.1), iso(2, yEntryEnd, 0.1)];
  const northAisle = [iso(2, yAisleStart, 0.1), iso(slabW - 2, yAisleStart, 0.1), iso(slabW - 2, yAisleEnd, 0.1), iso(2, yAisleEnd, 0.1)];
  const southHall = [iso(4, yHallStart, 0.15), iso(slabW - 4, yHallStart, 0.15), iso(slabW - 4, yHallEnd, 0.15), iso(4, yHallEnd, 0.15)];

  // Auto-fit SVG viewBox to the dynamic site slab so units/paths never clip
  const slabCorners = [
    iso(0, 0, 32),
    iso(slabW, 0, 32),
    iso(slabW, slabH, 0),
    iso(0, slabH, 0),
  ];
  const minVx = Math.floor(Math.min(...slabCorners.map((p) => p[0])) - 105);
  const maxVx = Math.ceil(Math.max(...slabCorners.map((p) => p[0])) + 45);
  const minVy = Math.floor(Math.min(...slabCorners.map((p) => p[1])) - 24);
  const maxVy = Math.ceil(Math.max(...slabCorners.map((p) => p[1])) + 36);
  const dynamicViewBox = `${minVx} ${minVy} ${maxVx - minVx} ${maxVy - minVy}`;

  const officeFloor = [iso(6, 4, 0.2), iso(26, 4, 0.2), iso(26, 15, 0.2), iso(6, 15, 0.2)];
  const officeFront = [iso(6, 15, 0.2), iso(26, 15, 0.2), iso(26, 15, 11), iso(6, 15, 11)];
  const officeSide = [iso(26, 4, 0.2), iso(26, 15, 0.2), iso(26, 15, 11), iso(26, 4, 11)];
  const officeRoof = [iso(6, 4, 11), iso(26, 4, 11), iso(26, 15, 11), iso(6, 15, 11)];
  const officeLabelPos = iso(16, 9.5, 11);

  const gatePost = [iso(46, 5, 0), iso(51, 5, 0), iso(51, 10, 0), iso(46, 10, 0)];
  const gateTop = [iso(46, 5, 7), iso(51, 5, 7), iso(51, 10, 7), iso(46, 10, 7)];
  const gateFront = [iso(46, 10, 0), iso(51, 10, 0), iso(51, 10, 7), iso(46, 10, 7)];
  const gateLabelPos = iso(55, 8, 8);

  // Render In-Depth Interior Cross-Section for a selected Building
  const renderFocusedBuilding = (bId: 'A' | 'B' | 'C' | 'D') => {
    const bUnits = units.filter((u) => u.building === bId);
    const floors = [...new Set(bUnits.map((u) => u.floor || 1))].sort((a, b) => b - a); // Top floor first!
    const title =
      bId === 'A'
        ? 'Building A — Exterior Drive-Up Wing (1 Story)'
        : bId === 'B'
          ? 'Building B — Multi-Story Climate Building (Interior Cross-Section)'
          : bId === 'C'
            ? 'Building C — Standard Interior Wing'
            : 'Building D — Walk-In Lockers';

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-surface border border-border rounded-xl p-3">
          <div>
            <div className="text-sm font-bold text-primary">{title}</div>
            <div className="text-xs text-secondary">
              {bUnits.length} units across {floors.length} {floors.length === 1 ? 'floor' : 'stories'} • Click any unit to inspect lease details
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFocusBuilding('ALL')}
            className="px-3 py-1.5 rounded-lg bg-action-primary text-on-action-primary text-xs font-semibold cursor-pointer"
          >
            ← Back to Full Site
          </button>
        </div>

        <div className="space-y-3">
          {floors.map((fl) => {
            const flUnits = bUnits.filter((u) => (u.floor || 1) === fl);
            const occ = flUnits.filter((u) => u.status !== 'Vacant').length;
            return (
              <div
                key={fl}
                className="bg-surface border border-border rounded-2xl p-4 space-y-3 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-action-primary text-on-action-primary text-xs font-bold">
                      Floor {fl}
                    </span>
                    <span className="text-xs font-semibold text-primary">
                      {fl === 1 ? 'Ground Level Access' : `Upper Level ${fl} • Freight Elevator & Stairwell`}
                    </span>
                  </div>
                  <span className="text-xs text-secondary font-semibold">
                    {occ}/{flUnits.length} Occupied
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                  {flUnits.map(render2DCard)}
                </div>

                {/* Interior Corridor / Drive Aisle Strip */}
                <div className="py-1.5 px-3 rounded-lg bg-surface-subtle border border-border flex items-center justify-between text-[11px] text-secondary font-medium">
                  <span>{bId === 'A' ? '⬅ 24\' DRIVE-UP AISLE' : `⬅ FLOOR ${fl} INTERIOR CORRIDOR (68°F)`}</span>
                  <span>{bId === 'B' ? '🛗 FREIGHT ELEVATOR ACCESS' : 'KEYPAD ACCESS'}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-surface-subtle border border-border rounded-2xl p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
        <div>
          <div className="text-xs font-bold text-primary">
            {facility.name} — 3D Architectural Site Model
          </div>
          <div className="text-[11px] text-secondary">
            Click any unit to inspect, or select a building below for an in-depth multi-story interior view
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap bg-surface p-1 rounded-xl border border-border gap-1">
            {(
              [
                { id: 'ALL', label: 'Full Site' },
                ...(bldgA.length ? [{ id: 'A' as const, label: 'Bldg A' }] : []),
                ...(bldgB.length ? [{ id: 'B' as const, label: hasMultiStoryB ? 'Bldg B (3 Stories)' : 'Bldg B' }] : []),
                ...(bldgC.length ? [{ id: 'C' as const, label: 'Bldg C' }] : []),
                ...(bldgD.length ? [{ id: 'D' as const, label: 'Bldg D' }] : []),
              ] as const
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setFocusBuilding(b.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  focusBuilding === b.id
                    ? 'bg-action-primary text-on-action-primary'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          {focusBuilding === 'ALL' && (
            <>
              <div className="inline-flex bg-surface p-1 rounded-xl border border-border gap-1">
                <button
                  type="button"
                  onClick={() => setMode('3d')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    mode === '3d'
                      ? 'bg-action-primary text-on-action-primary'
                      : 'text-secondary hover:text-primary'
                  }`}
                >
                  🧊 3D Isometric
                </button>
                <button
                  type="button"
                  onClick={() => setMode('2d')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    mode === '2d'
                      ? 'bg-action-primary text-on-action-primary'
                      : 'text-secondary hover:text-primary'
                  }`}
                >
                  📐 2D Top-Down
                </button>
              </div>

              {mode === '3d' && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowRoofs((r) => !r)}
                    className="px-2.5 py-1.5 rounded-xl bg-surface border border-border text-xs font-semibold text-primary cursor-pointer"
                  >
                    {showRoofs ? '🏠 Roofs: ON' : '🔓 Cutaway'}
                  </button>
                  <div className="inline-flex items-center gap-1 bg-surface p-1 rounded-xl border border-border">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
                      className="px-2 py-0.5 rounded text-xs font-bold text-primary cursor-pointer"
                    >
                      −
                    </button>
                    <span className="text-[11px] font-mono text-secondary px-1">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
                      className="px-2 py-0.5 rounded text-xs font-bold text-primary cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {focusBuilding !== 'ALL' ? (
        renderFocusedBuilding(focusBuilding)
      ) : mode === '3d' ? (
        <div className="rounded-2xl bg-[#0f172a] border border-border overflow-auto">
          <svg
            viewBox={dynamicViewBox}
            className="w-full h-auto min-w-[680px]"
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'center top',
              transition: 'transform 150ms ease',
            }}
          >
            <polygon points={pts(siteSlab)} fill="#334155" stroke="#64748b" strokeWidth={1.5} />
            <polygon points={pts(entryRoad)} fill="#0b1220" stroke="#475569" strokeWidth={0.8} />
            <polygon points={pts(northAisle)} fill="#0b1220" stroke="#475569" strokeWidth={0.8} />
            <polygon points={pts(southHall)} fill="#1e293b" stroke="#94a3b8" strokeDasharray="4 3" strokeWidth={0.9} />

            {[
              [iso(4, (yEntryStart + yEntryEnd) / 2, 0.2), iso(slabW - 4, (yEntryStart + yEntryEnd) / 2, 0.2)],
              [iso(4, (yAisleStart + yAisleEnd) / 2, 0.2), iso(slabW - 4, (yAisleStart + yAisleEnd) / 2, 0.2)],
            ].map(([a, b], i) => (
              <line
                key={i}
                x1={a[0]}
                y1={a[1]}
                x2={b[0]}
                y2={b[1]}
                stroke="#facc15"
                strokeWidth={1.6}
                strokeDasharray="6 6"
                opacity={0.85}
              />
            ))}

            {(() => {
              const aislePt = iso(10, (yAisleStart + yAisleEnd) / 2, 0.3);
              const hallPt = iso(12, (yHallStart + yHallEnd) / 2, 0.3);
              return (
                <>
                  <text
                    x={aislePt[0]}
                    y={aislePt[1]}
                    fill="#fde047"
                    fontSize="8.5"
                    fontWeight="800"
                    letterSpacing="1.5"
                    transform={`rotate(29.5 ${aislePt[0]} ${aislePt[1]})`}
                  >
                    ➜ 24' DRIVE-UP PATH (5 MPH)
                  </text>
                  <text
                    x={hallPt[0]}
                    y={hallPt[1]}
                    fill={isDriveUpB ? '#fde047' : '#93c5fd'}
                    fontSize="8.5"
                    fontWeight="800"
                    letterSpacing="1.5"
                    transform={`rotate(29.5 ${hallPt[0]} ${hallPt[1]})`}
                  >
                    {isDriveUpB ? "➜ 24' SOUTH DRIVE-UP PATH (5 MPH)" : '➜ CLIMATE HALLWAY (68°F)'}
                  </text>
                </>
              );
            })()}

            {/* Unified depth-sorted 3D drawables (Office, Gate, Elevator + Units) so nothing ever overlaps out of order */}
            {(() => {
              const ex = 10 + mB.maxW + 6;
              const elevDepth = ex + yB;
              const officeDepth = 6 + 4;
              const gateDepth = 46 + 5;
              const drawables: { depth: number; z: number; key: string; node: React.ReactNode }[] = [
                {
                  depth: officeDepth,
                  z: 0,
                  key: 'office',
                  node: (
                    <g key="office">
                      <polygon points={pts(officeFloor)} fill="#1e293b" />
                      <polygon points={pts(officeSide)} fill="#1e40af" stroke="#0f172a" strokeWidth={0.9} />
                      <polygon points={pts(officeFront)} fill="#2563eb" stroke="#0f172a" strokeWidth={0.9} />
                      <polygon points={pts(officeRoof)} fill="#3b82f6" stroke="#0f172a" strokeWidth={0.9} />
                      <text x={officeLabelPos[0]} y={officeLabelPos[1]} textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="800">
                        OFFICE &amp; LOCKERS
                      </text>
                    </g>
                  ),
                },
                {
                  depth: gateDepth,
                  z: 0,
                  key: 'gate',
                  node: (
                    <g key="gate">
                      <polygon points={pts(gatePost)} fill="#78350f" />
                      <polygon points={pts(gateFront)} fill="#d97706" stroke="#0f172a" strokeWidth={0.8} />
                      <polygon points={pts(gateTop)} fill="#f59e0b" stroke="#0f172a" strokeWidth={0.8} />
                      <text x={gateLabelPos[0]} y={gateLabelPos[1]} fill="#fde68a" fontSize="9" fontWeight="800">
                        GATE #1
                      </text>
                    </g>
                  ),
                },
              ];

              if (hasMultiStoryB) {
                const ey = yB, ew = 8, ed = 10, eh = 28.5;
                const ef = [iso(ex, ey + ed, 0), iso(ex + ew, ey + ed, 0), iso(ex + ew, ey + ed, eh), iso(ex, ey + ed, eh)];
                const es = [iso(ex + ew, ey, 0), iso(ex + ew, ey + ed, 0), iso(ex + ew, ey + ed, eh), iso(ex + ew, ey, eh)];
                const er = [iso(ex, ey, eh), iso(ex + ew, ey, eh), iso(ex + ew, ey + ed, eh), iso(ex, ey + ed, eh)];
                const ep = iso(ex + ew / 2, ey + ed / 2, eh + 3.5);
                drawables.push({
                  depth: elevDepth,
                  z: 0,
                  key: 'elevator',
                  node: (
                    <g key="elevator" onClick={() => setFocusBuilding('B')} style={{ cursor: 'pointer' }}>
                      <polygon points={pts(es)} fill="#334155" stroke="#0f172a" strokeWidth={0.9} />
                      <polygon points={pts(ef)} fill="#475569" stroke="#0f172a" strokeWidth={0.9} />
                      <polygon points={pts(er)} fill="#64748b" stroke="#0f172a" strokeWidth={0.9} />
                      <text x={ep[0]} y={ep[1]} textAnchor="middle" fill="#fde047" fontSize="8" fontWeight="800">
                        ELEVATOR ▸
                      </text>
                    </g>
                  ),
                });
              }

              sortedBoxes.forEach((b) => {
                drawables.push({
                  depth: b.x + b.y,
                  z: b.z,
                  key: b.unit.id,
                  node: renderIsoBox(b),
                });
              });

              drawables.sort((a, b) => a.depth - b.depth || a.z - b.z);
              return drawables.map((d) => d.node);
            })()}

            {/* Clickable Wing Headers anchored cleanly on the outer west margin (never overlapping buildings) */}
            {[
              ...(bldgA.length ? [{ id: 'A' as const, label: 'BLDG A • DRIVE-UP ▸', p: iso(-2, yA + mA.maxD / 2, 4) }] : []),
              ...(bldgB.length ? [{ id: 'B' as const, label: hasMultiStoryB ? 'BLDG B • 3 STORIES ▸' : 'BLDG B • DRIVE-UP ▸', p: iso(-2, yB + mB.maxD / 2, hasMultiStoryB ? 12 : 4) }] : []),
              ...(bldgC.length ? [{ id: 'C' as const, label: 'BLDG C • 5×10 ▸', p: iso(-2, yCD + 5, 4) }] : []),
              ...(bldgD.length ? [{ id: 'D' as const, label: 'BLDG D • LOCKERS ▸', p: iso(xDStart, yCDEnd + 12, 0.5) }] : []),
            ].map((w) => (
              <text
                key={w.id}
                x={w.p[0]}
                y={w.p[1]}
                textAnchor={w.id === 'D' ? 'start' : 'end'}
                fill="#fde047"
                fontSize="8.5"
                fontWeight="800"
                letterSpacing="0.8"
                onClick={() => setFocusBuilding(w.id)}
                style={{ cursor: 'pointer' }}
              >
                {w.label}
              </text>
            ))}
          </svg>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="py-1.5 px-3 rounded-lg bg-surface border border-border flex items-center justify-between text-[11px] text-secondary font-medium">
            <span>⬅ 24' NORTH DRIVE-UP AISLE</span>
            <span>EXTERIOR ROLL-UP ACCESS</span>
            <span>5 MPH ⮕</span>
          </div>
          {bldgA.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-primary">
                  Building A — Exterior Drive-Up Wing
                </span>
                <button
                  type="button"
                  onClick={() => setFocusBuilding('A')}
                  className="text-xs font-semibold text-brand-primary hover:underline cursor-pointer"
                >
                  Inspect Wing ▸
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-7 gap-2.5 items-start">
                {bldgA.map(render2DCard)}
              </div>
            </div>
          )}
          <div className="py-1.5 px-3 rounded-lg bg-surface border border-border flex items-center justify-between text-[11px] text-secondary font-medium">
            <span>⬅ INTERIOR HVAC CLIMATE CORRIDOR</span>
            <span>68°F CONTROLLED</span>
            <span>KEYCARD ACCESS ⮕</span>
          </div>
          {bldgB.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-primary">
                  Building B — Multi-Story Climate Building (1F–3F)
                </span>
                <button
                  type="button"
                  onClick={() => setFocusBuilding('B')}
                  className="text-xs font-semibold text-brand-primary hover:underline cursor-pointer"
                >
                  Open 3-Story Cross-Section ▸
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-8 gap-2 items-start">
                {bldgB.map(render2DCard)}
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {bldgC.length > 0 && (
              <div className="md:col-span-6 space-y-2">
                <div className="text-xs font-bold text-primary">
                  Building C — Standard (5'×10')
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {bldgC.map(render2DCard)}
                </div>
              </div>
            )}
            {bldgD.length > 0 && (
              <div className="md:col-span-6 space-y-2">
                <div className="text-xs font-bold text-primary">
                  Building D — Lockers (5'×5')
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {bldgD.map(render2DCard)}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
