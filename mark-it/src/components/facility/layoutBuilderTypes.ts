export type DoorSide = 'north' | 'south' | 'east' | 'west';

export type LandmarkKind = 'gate' | 'office' | 'locker' | 'aisle' | 'stairs';

export interface MapUnit {
  id: string;
  itemKind: 'unit';
  label: string;
  building: string;
  xFt: number;
  yFt: number;
  widthFt: number;
  depthFt: number;
  door: DoorSide;
  unitType: string;
  rate: number;
}

export interface MapLandmark {
  id: string;
  itemKind: 'landmark';
  landmarkKind: LandmarkKind;
  label: string;
  xFt: number;
  yFt: number;
  widthFt: number;
  depthFt: number;
}

export type MapItem = MapUnit | MapLandmark;

export const MAP_WIDTH_FT = 140;
export const MAP_HEIGHT_FT = 90;
export const SNAP_FT = 5;
export const STORAGE_KEY = 'markit-facility-map-layout-v3';

export const LANDMARK_PRESETS: Array<{
  kind: LandmarkKind;
  emoji: string;
  label: string;
  widthFt: number;
  depthFt: number;
}> = [
  { kind: 'gate', emoji: '🚧', label: 'Main Gate', widthFt: 20, depthFt: 5 },
  { kind: 'office', emoji: '🏢', label: 'Office', widthFt: 20, depthFt: 15 },
  { kind: 'locker', emoji: '📦', label: 'Smart Lockers', widthFt: 15, depthFt: 5 },
  { kind: 'aisle', emoji: '↔', label: 'Drive Aisle', widthFt: 50, depthFt: 15 },
];

export function defaultRate(w: number, d: number, unitType: string): number {
  const sqft = w * d;
  const perSqft = unitType === 'Climate Controlled' ? 1.45 : 1.15;
  return Math.max(45, Math.round((sqft * perSqft) / 5) * 5);
}

export function snap(val: number, max: number): number {
  const snapped = Math.round(val / SNAP_FT) * SNAP_FT;
  return Math.max(0, Math.min(max, snapped));
}

export function boxesOverlap(
  a: { xFt: number; yFt: number; widthFt: number; depthFt: number },
  b: { xFt: number; yFt: number; widthFt: number; depthFt: number },
): boolean {
  return (
    a.xFt < b.xFt + b.widthFt &&
    a.xFt + a.widthFt > b.xFt &&
    a.yFt < b.yFt + b.depthFt &&
    a.yFt + a.depthFt > b.yFt
  );
}

export function findOpenSpace(
  existing: MapItem[],
  blockW: number,
  blockD: number,
): { xFt: number; yFt: number } {
  const maxX = Math.max(0, MAP_WIDTH_FT - blockW);
  const maxY = Math.max(0, MAP_HEIGHT_FT - blockD);
  const pad = 5;

  for (let y = 5; y <= maxY; y += SNAP_FT) {
    for (let x = 5; x <= maxX; x += SNAP_FT) {
      const candidate = {
        xFt: x - pad,
        yFt: y - pad,
        widthFt: blockW + pad * 2,
        depthFt: blockD + pad * 2,
      };
      if (!existing.some((item) => boxesOverlap(candidate, item))) {
        return { xFt: x, yFt: y };
      }
    }
  }

  for (let y = 0; y <= maxY; y += SNAP_FT) {
    for (let x = 0; x <= maxX; x += SNAP_FT) {
      const candidate = { xFt: x, yFt: y, widthFt: blockW, depthFt: blockD };
      if (!existing.some((item) => boxesOverlap(candidate, item))) {
        return { xFt: x, yFt: y };
      }
    }
  }

  return { xFt: snap(10, maxX), yFt: snap(10, maxY) };
}

export function computeOverlaps(items: MapItem[]): Set<string> {
  const ids = new Set<string>();
  const solid = items.filter(
    (it) => !(it.itemKind === 'landmark' && it.landmarkKind === 'aisle'),
  );
  for (let i = 0; i < solid.length; i += 1) {
    for (let j = i + 1; j < solid.length; j += 1) {
      if (boxesOverlap(solid[i], solid[j])) {
        ids.add(solid[i].id);
        ids.add(solid[j].id);
      }
    }
  }
  return ids;
}

export function computeBlockedDoors(items: MapItem[]): Map<string, string> {
  const reasons = new Map<string, string>();
  const CLEARANCE_FT = 5;
  const units = items.filter((it): it is MapUnit => it.itemKind === 'unit');
  const obstacles = items.filter(
    (it) => !(it.itemKind === 'landmark' && it.landmarkKind === 'aisle'),
  );

  units.forEach((u) => {
    let ax1 = u.xFt;
    let ay1 = u.yFt;
    let ax2 = u.xFt + u.widthFt;
    let ay2 = u.yFt + u.depthFt;

    if (u.door === 'north') {
      ay1 = u.yFt - CLEARANCE_FT;
      ay2 = u.yFt;
      if (ay1 < 0) {
        reasons.set(u.id, 'Door faces outside top site edge');
        return;
      }
    } else if (u.door === 'south') {
      ay1 = u.yFt + u.depthFt;
      ay2 = ay1 + CLEARANCE_FT;
      if (ay2 > MAP_HEIGHT_FT) {
        reasons.set(u.id, 'Door faces outside bottom site edge');
        return;
      }
    } else if (u.door === 'west') {
      ax1 = u.xFt - CLEARANCE_FT;
      ax2 = u.xFt;
      if (ax1 < 0) {
        reasons.set(u.id, 'Door faces outside left site edge');
        return;
      }
    } else {
      ax1 = u.xFt + u.widthFt;
      ax2 = ax1 + CLEARANCE_FT;
      if (ax2 > MAP_WIDTH_FT) {
        reasons.set(u.id, 'Door faces outside right site edge');
        return;
      }
    }

    const blocker = obstacles.find(
      (other) =>
        other.id !== u.id &&
        other.xFt < ax2 &&
        other.xFt + other.widthFt > ax1 &&
        other.yFt < ay2 &&
        other.yFt + other.depthFt > ay1,
    );
    if (blocker) {
      reasons.set(
        u.id,
        `Blocked by ${blocker.label} (${u.door} side)`,
      );
    }
  });

  return reasons;
}

export function alignAisleToDoors(
  aisle: MapLandmark,
  items: MapItem[],
): MapLandmark | null {
  const units = items.filter((it): it is MapUnit => it.itemKind === 'unit');
  if (units.length === 0) return null;

  const isHorizontal = aisle.widthFt >= aisle.depthFt;
  const aisleCenterX = aisle.xFt + aisle.widthFt / 2;
  const aisleCenterY = aisle.yFt + aisle.depthFt / 2;

  if (isHorizontal) {
    // Prefer units whose X-span overlaps the aisle; otherwise consider all units
    const xOverlapping = units.filter(
      (u) => u.xFt < aisle.xFt + aisle.widthFt && u.xFt + u.widthFt > aisle.xFt,
    );
    const pool = xOverlapping.length > 0 ? xOverlapping : units;

    const southFacing = pool.filter(
      (u) => u.door === 'south' && u.yFt + u.depthFt <= aisleCenterY + 10,
    );
    const northFacing = pool.filter(
      (u) => u.door === 'north' && u.yFt >= aisleCenterY - 10,
    );

    const upperEdge =
      southFacing.length > 0
        ? Math.max(...southFacing.map((u) => u.yFt + u.depthFt))
        : null;
    const lowerEdge =
      northFacing.length > 0
        ? Math.min(...northFacing.map((u) => u.yFt))
        : null;

    if (upperEdge === null && lowerEdge === null) return null;

    const relevant = [
      ...(upperEdge !== null
        ? southFacing.filter((u) => u.yFt + u.depthFt === upperEdge)
        : []),
      ...(lowerEdge !== null
        ? northFacing.filter((u) => u.yFt === lowerEdge)
        : []),
    ];

    const minX = Math.min(...relevant.map((u) => u.xFt));
    const maxX = Math.max(...relevant.map((u) => u.xFt + u.widthFt));
    const nextW = Math.max(10, snap(maxX - minX, MAP_WIDTH_FT));
    const nextX = snap(minX, MAP_WIDTH_FT - nextW);

    let nextY = aisle.yFt;
    let nextD = aisle.depthFt;
    if (upperEdge !== null && lowerEdge !== null && lowerEdge > upperEdge) {
      nextY = upperEdge;
      nextD = Math.max(SNAP_FT, lowerEdge - upperEdge);
    } else if (upperEdge !== null) {
      nextY = upperEdge;
      nextD = Math.min(Math.max(15, aisle.depthFt), MAP_HEIGHT_FT - nextY);
    } else if (lowerEdge !== null) {
      nextD = Math.min(Math.max(15, aisle.depthFt), lowerEdge);
      nextY = lowerEdge - nextD;
    }

    return {
      ...aisle,
      xFt: nextX,
      yFt: snap(nextY, MAP_HEIGHT_FT - nextD),
      widthFt: nextW,
      depthFt: nextD,
    };
  }

  // Vertical drive aisle (east / west facing doors)
  const yOverlapping = units.filter(
    (u) => u.yFt < aisle.yFt + aisle.depthFt && u.yFt + u.depthFt > aisle.yFt,
  );
  const pool = yOverlapping.length > 0 ? yOverlapping : units;

  const eastFacing = pool.filter(
    (u) => u.door === 'east' && u.xFt + u.widthFt <= aisleCenterX + 10,
  );
  const westFacing = pool.filter(
    (u) => u.door === 'west' && u.xFt >= aisleCenterX - 10,
  );

  const leftEdge =
    eastFacing.length > 0
      ? Math.max(...eastFacing.map((u) => u.xFt + u.widthFt))
      : null;
  const rightEdge =
    westFacing.length > 0
      ? Math.min(...westFacing.map((u) => u.xFt))
      : null;

  if (leftEdge === null && rightEdge === null) return null;

  const relevant = [
    ...(leftEdge !== null
      ? eastFacing.filter((u) => u.xFt + u.widthFt === leftEdge)
      : []),
    ...(rightEdge !== null
      ? westFacing.filter((u) => u.xFt === rightEdge)
      : []),
  ];

  const minY = Math.min(...relevant.map((u) => u.yFt));
  const maxY = Math.max(...relevant.map((u) => u.yFt + u.depthFt));
  const nextD = Math.max(10, snap(maxY - minY, MAP_HEIGHT_FT));
  const nextY = snap(minY, MAP_HEIGHT_FT - nextD);

  let nextX = aisle.xFt;
  let nextW = aisle.widthFt;
  if (leftEdge !== null && rightEdge !== null && rightEdge > leftEdge) {
    nextX = leftEdge;
    nextW = Math.max(SNAP_FT, rightEdge - leftEdge);
  } else if (leftEdge !== null) {
    nextX = leftEdge;
    nextW = Math.min(Math.max(15, aisle.widthFt), MAP_WIDTH_FT - nextX);
  } else if (rightEdge !== null) {
    nextW = Math.min(Math.max(15, aisle.widthFt), rightEdge);
    nextX = rightEdge - nextW;
  }

  return {
    ...aisle,
    xFt: snap(nextX, MAP_WIDTH_FT - nextW),
    yFt: nextY,
    widthFt: nextW,
    depthFt: nextD,
  };
}

export function computeAisleWarnings(items: MapItem[]): Map<string, string> {
  const warnings = new Map<string, string>();
  const aisles = items.filter(
    (it): it is MapLandmark =>
      it.itemKind === 'landmark' && it.landmarkKind === 'aisle',
  );
  aisles.forEach((aisle) => {
    const target = alignAisleToDoors(aisle, items);
    if (!target) return;
    const isOff =
      aisle.xFt !== target.xFt ||
      aisle.yFt !== target.yFt ||
      aisle.widthFt !== target.widthFt ||
      aisle.depthFt !== target.depthFt;
    if (isOff) {
      warnings.set(
        aisle.id,
        `Not flush with doors (snap to ${target.widthFt}×${target.depthFt} ft at ${target.xFt},${target.yFt})`,
      );
    }
  });
  return warnings;
}

export interface TracedRoofRect {
  xFt: number;
  yFt: number;
  widthFt: number;
  depthFt: number;
}

export function generateUnitsForRoof(
  rect: TracedRoofRect,
  opts: {
    building: string;
    unitWidth: number;
    unitDepth: number;
    layout: 'back-to-back' | 'single';
    doorSide: DoorSide;
    unitType: string;
    rate: number;
    startNum?: number;
  },
): MapUnit[] {
  const {
    building,
    unitWidth,
    unitDepth,
    layout,
    doorSide,
    unitType,
    rate,
    startNum = 101,
  } = opts;
  const horizontal = rect.widthFt >= rect.depthFt;
  const alongSpan = horizontal ? rect.widthFt : rect.depthFt;
  const acrossSpan = horizontal ? rect.depthFt : rect.widthFt;
  const countPerRow = Math.max(1, Math.floor(alongSpan / unitWidth));
  const useTwoRows = layout === 'back-to-back' && acrossSpan >= unitDepth * 2;
  const actualDepth = useTwoRows
    ? unitDepth
    : Math.max(SNAP_FT, Math.min(unitDepth, acrossSpan));

  const out: MapUnit[] = [];
  const ts = Date.now();
  const rows = useTwoRows ? 2 : 1;

  for (let r = 0; r < rows; r += 1) {
    for (let i = 0; i < countPerRow; i += 1) {
      const idx = r * countPerRow + i;
      const w = horizontal ? unitWidth : actualDepth;
      const d = horizontal ? actualDepth : unitWidth;
      const xFt = horizontal
        ? rect.xFt + i * unitWidth
        : rect.xFt + (useTwoRows ? r * actualDepth : 0);
      const yFt = horizontal
        ? rect.yFt + (useTwoRows ? r * actualDepth : 0)
        : rect.yFt + i * unitWidth;
      const door: DoorSide = useTwoRows
        ? horizontal
          ? r === 0
            ? 'north'
            : 'south'
          : r === 0
            ? 'west'
            : 'east'
        : doorSide;

      out.push({
        id: `roof-${building}-${ts}-${idx}`,
        itemKind: 'unit',
        label: `${building}-${startNum + idx}`,
        building,
        xFt,
        yFt,
        widthFt: w,
        depthFt: d,
        door,
        unitType,
        rate,
      });
    }
  }
  return out;
}

export function createStarterMap(): MapItem[] {
  const items: MapItem[] = [
    {
      id: 'lm-gate',
      itemKind: 'landmark',
      landmarkKind: 'gate',
      label: 'Main Gate',
      xFt: 5,
      yFt: 80,
      widthFt: 25,
      depthFt: 5,
    },
    {
      id: 'lm-office',
      itemKind: 'landmark',
      landmarkKind: 'office',
      label: 'Office',
      xFt: 105,
      yFt: 15,
      widthFt: 25,
      depthFt: 20,
    },
    {
      id: 'lm-locker',
      itemKind: 'landmark',
      landmarkKind: 'locker',
      label: 'Smart Lockers',
      xFt: 105,
      yFt: 40,
      widthFt: 20,
      depthFt: 5,
    },
    {
      id: 'lm-aisle',
      itemKind: 'landmark',
      landmarkKind: 'aisle',
      label: 'Center Drive Aisle',
      xFt: 15,
      yFt: 35,
      widthFt: 50,
      depthFt: 20,
    },
  ];

  // Building D: Back-to-back concrete drive-up row (5 north, 5 south)
  for (let i = 0; i < 5; i += 1) {
    items.push({
      id: `d-n-${i}`,
      itemKind: 'unit',
      label: `D-${101 + i}`,
      building: 'D',
      xFt: 15 + i * 10,
      yFt: 15,
      widthFt: 10,
      depthFt: 10,
      door: 'north',
      unitType: 'Drive-Up',
      rate: 115,
    });
    items.push({
      id: `d-s-${i}`,
      itemKind: 'unit',
      label: `D-${106 + i}`,
      building: 'D',
      xFt: 15 + i * 10,
      yFt: 25,
      widthFt: 10,
      depthFt: 10,
      door: 'south',
      unitType: 'Drive-Up',
      rate: 115,
    });
  }

  // Building E: Climate row across the center drive aisle
  for (let i = 0; i < 5; i += 1) {
    items.push({
      id: `e-n-${i}`,
      itemKind: 'unit',
      label: `E-${101 + i}`,
      building: 'E',
      xFt: 15 + i * 10,
      yFt: 55,
      widthFt: 10,
      depthFt: 15,
      door: 'north',
      unitType: 'Climate Controlled',
      rate: 220,
    });
  }

  return items;
}
