import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import './SatelliteMap.css';
import type {
  BuildingTrace,
  Facility,
  FacilityUnit,
  LatLngPoint,
  SiteCalibration,
} from '../../types/facility';
import { parseSizeFt } from '../../lib/facilityEngine';

const FT_TO_M = 0.3048;
const AISLE_FT = 26;
const SITE_CAL_KEY = 'markit_site_calibration_v3';

type SatBaseMode = 'satellite' | 'hybrid' | 'blueprint';

interface SatelliteSiteMapProps {
  facility: Facility;
  units: FacilityUnit[];
  selectedUnitId: string | undefined;
  sizeFilter: string;
  onSelectUnit: (unitId: string) => void;
  onNotify: (msg: string) => void;
  onSaveCalibrationToCloud?: (cal: SiteCalibration) => Promise<void> | void;
}

function defaultCal(facility: Facility): SiteCalibration {
  return (
    facility.siteCalibration || {
      lat: facility.lat || 36.1409,
      lng: facility.lng || -95.9385,
      rotation: 0,
      scale: 1,
      opacity: 0.78,
      traces: {},
    }
  );
}

function siteToLatLng(
  xFt: number,
  yFt: number,
  cal: SiteCalibration,
): [number, number] {
  const s = cal.scale * FT_TO_M;
  const x = xFt * s;
  const y = yFt * s;
  const r = (cal.rotation * Math.PI) / 180;
  const xr = x * Math.cos(r) - y * Math.sin(r);
  const yr = x * Math.sin(r) + y * Math.cos(r);
  return [
    cal.lat + yr / 111320,
    cal.lng + xr / (111320 * Math.cos((cal.lat * Math.PI) / 180)),
  ];
}

function rectToLatLngs(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  cal: SiteCalibration,
): [number, number][] {
  return [
    siteToLatLng(x0, y0, cal),
    siteToLatLng(x1, y0, cal),
    siteToLatLng(x1, y1, cal),
    siteToLatLng(x0, y1, cal),
  ];
}

function latLngToLocalMeters(
  p: LatLngPoint,
  origin: LatLngPoint,
): { x: number; y: number } {
  const y = (p.lat - origin.lat) * 111320;
  const x =
    (p.lng - origin.lng) *
    111320 *
    Math.cos((origin.lat * Math.PI) / 180);
  return { x, y };
}

function localMetersToLatLng(
  x: number,
  y: number,
  origin: LatLngPoint,
): [number, number] {
  return [
    origin.lat + y / 111320,
    origin.lng + x / (111320 * Math.cos((origin.lat * Math.PI) / 180)),
  ];
}

export const SatelliteSiteMap: React.FC<SatelliteSiteMapProps> = ({
  facility,
  units,
  selectedUnitId,
  sizeFilter,
  onSelectUnit,
  onNotify,
  onSaveCalibrationToCloud,
}) => {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayRef = useRef<L.LayerGroup | null>(null);
  const imageryRef = useRef<L.TileLayer | null>(null);
  const labelsRef = useRef<L.TileLayer | null>(null);
  const lastFacIdRef = useRef<string | null>(null);

  const [baseMode, setBaseMode] = useState<SatBaseMode>('satellite');
  const [showLabels, setShowLabels] = useState(true);
  const [placeMode, setPlaceMode] = useState(false);
  const [addressQuery, setAddressQuery] = useState(facility.address || '');
  const [traceBuilding, setTraceBuilding] = useState<string | null>(null);
  const [traceDraft, setTraceDraft] = useState<LatLngPoint[]>([]);

  const [calMap, setCalMap] = useState<Record<string, SiteCalibration>>(() => {
    try {
      const raw = localStorage.getItem(SITE_CAL_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const cal: SiteCalibration = calMap[facility.id] || defaultCal(facility);

  const updateCal = (updater: (prev: SiteCalibration) => SiteCalibration) => {
    setCalMap((prev) => {
      const current = prev[facility.id] || defaultCal(facility);
      return { ...prev, [facility.id]: updater(current) };
    });
  };

  // Sync address input when switching facilities
  useEffect(() => {
    setAddressQuery(facility.address || '');
    setTraceBuilding(null);
    setTraceDraft([]);
    setPlaceMode(false);
  }, [facility.id]);

  // Initialize Leaflet once
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      zoomControl: false,
      maxZoom: 21,
      minZoom: 3,
      attributionControl: true,
    });
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const imagery = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxNativeZoom: 19,
        maxZoom: 21,
        attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
      },
    );
    const labels = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
      {
        maxNativeZoom: 19,
        maxZoom: 21,
        opacity: 0.9,
      },
    );

    const overlay = L.layerGroup().addTo(map);
    imagery.addTo(map);

    mapRef.current = map;
    overlayRef.current = overlay;
    imageryRef.current = imagery;
    labelsRef.current = labels;

    return () => {
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
  }, []);

  // Map click handler for Origin Placement & Trace Mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (placeMode) {
        updateCal((prev) => ({
          ...prev,
          lat: e.latlng.lat,
          lng: e.latlng.lng,
        }));
        setPlaceMode(false);
        onNotify(
          '📍 Site origin placed — adjust rotation/scale or use Trace Building.',
        );
        return;
      }
      if (traceBuilding) {
        setTraceDraft((prev) => [
          ...prev,
          { lat: e.latlng.lat, lng: e.latlng.lng },
        ]);
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [placeMode, traceBuilding, facility.id]);

  // Base layer switching
  useEffect(() => {
    const map = mapRef.current;
    const imagery = imageryRef.current;
    const labels = labelsRef.current;
    if (!map || !imagery || !labels) return;

    if (baseMode === 'blueprint') {
      if (map.hasLayer(imagery)) map.removeLayer(imagery);
      if (map.hasLayer(labels)) map.removeLayer(labels);
    } else {
      if (!map.hasLayer(imagery)) imagery.addTo(map);
      if (baseMode === 'hybrid') {
        if (!map.hasLayer(labels)) labels.addTo(map);
      } else if (map.hasLayer(labels)) {
        map.removeLayer(labels);
      }
    }
  }, [baseMode]);

  // Render units, aisles, traced buildings, and pins
  useEffect(() => {
    const map = mapRef.current;
    const overlay = overlayRef.current;
    if (!map || !overlay) return;

    overlay.clearLayers();
    const blueprint = baseMode === 'blueprint';
    const op = cal.opacity;
    const traces = cal.traces || {};

    const bldgIds = [...new Set(units.map((u) => u.building || 'A'))].sort();
    const rows = bldgIds.map((id) => {
      const bUnits = units.filter((u) => (u.building || 'A') === id);
      const widthFt = bUnits.reduce((s, u) => s + parseSizeFt(u.sizeCode).w, 0);
      const depthFt = Math.max(
        ...bUnits.map((u) => parseSizeFt(u.sizeCode).d),
        10,
      );
      return { id, units: bUnits, widthFt, depthFt };
    });

    const totalHeight = rows.reduce((s, r) => s + r.depthFt + AISLE_FT, 0);
    const halfH = Math.max(totalHeight / 2, 20);
    const halfW = Math.max(...rows.map((r) => r.widthFt / 2), 20);

    // Property fence boundary
    const pad = 40;
    L.polygon(
      rectToLatLngs(-halfW - pad, -halfH - pad, halfW + pad, halfH + pad + 30, cal),
      {
        color: blueprint ? '#38bdf8' : '#fbbf24',
        weight: 2,
        dashArray: '8 6',
        fill: false,
        opacity: 0.85,
        interactive: false,
      },
    ).addTo(overlay);

    let yTop = totalHeight / 2;

    rows.forEach((row) => {
      const trace = traces[row.id];
      if (trace && trace.vertices.length >= 3) {
        // Render Traced Polygon Building & auto-pack units along its primary edge
        const verts = trace.vertices;
        L.polygon(
          verts.map((v) => [v.lat, v.lng] as [number, number]),
          {
            color: '#38bdf8',
            weight: 2.5,
            fillColor: '#0f172a',
            fillOpacity: blueprint ? 0.65 : 0.25 * op,
            interactive: false,
          },
        ).addTo(overlay);

        const origin = verts[0];
        const p1 = latLngToLocalMeters(verts[1], origin);
        const edgeLenM = Math.hypot(p1.x, p1.y) || 1;
        const ux = p1.x / edgeLenM;
        const uy = p1.y / edgeLenM;
        // Normal pointing inward toward polygon centroid
        const centroid = verts.reduce(
          (acc, v) => {
            const m = latLngToLocalMeters(v, origin);
            return { x: acc.x + m.x / verts.length, y: acc.y + m.y / verts.length };
          },
          { x: 0, y: 0 },
        );
        let nx = -uy;
        let ny = ux;
        if (centroid.x * nx + centroid.y * ny < 0) {
          nx = -nx;
          ny = -ny;
        }

        const totalUnitsW = row.units.reduce(
          (s, u) => s + parseSizeFt(u.sizeCode).w * FT_TO_M,
          0,
        );
        const fitScale = edgeLenM / Math.max(totalUnitsW, 1);

        let cursorM = 0;
        row.units.forEach((u) => {
          const { w, d } = parseSizeFt(u.sizeCode);
          const uw = w * FT_TO_M * fitScale;
          const ud = d * FT_TO_M * cal.scale;
          const gap = 0.15;

          const c0 = localMetersToLatLng(cursorM + gap, 0, origin);
          const c1 = localMetersToLatLng(cursorM + uw - gap, 0, origin);
          const c2 = localMetersToLatLng(
            cursorM + uw - gap + nx * ud,
            ny * ud,
            origin,
          );
          const c3 = localMetersToLatLng(
            cursorM + gap + nx * ud,
            ny * ud,
            origin,
          );

          // Rotate local axis properly along (ux, uy)
          const pt = (along: number, depth: number): [number, number] =>
            localMetersToLatLng(
              along * ux + depth * nx,
              along * uy + depth * ny,
              origin,
            );
          const polyPts = [
            pt(cursorM + gap, 0),
            pt(cursorM + uw - gap, 0),
            pt(cursorM + uw - gap, ud),
            pt(cursorM + gap, ud),
          ];
          void c0;
          void c1;
          void c2;
          void c3;

          const color =
            u.status === 'Occupied'
              ? '#10b981'
              : u.status === 'Past Due'
                ? '#f43f5e'
                : '#3b82f6';
          const isSel = u.id === selectedUnitId;
          const matches = sizeFilter === 'All' || u.sizeCode === sizeFilter;

          const poly = L.polygon(polyPts, {
            color: isSel ? '#fde047' : '#ffffff',
            weight: isSel ? 3 : 1,
            opacity: matches ? 0.95 : 0.25,
            fillColor: color,
            fillOpacity: matches ? (isSel ? Math.min(1, op + 0.15) : op * 0.72) : 0.08,
          }).addTo(overlay);

          poly.bindTooltip(
            `<div style="font-weight:800">Unit ${u.unitNumber} • ${u.sizeCode}</div>
             <div style="color:#94a3b8">${u.unitType}</div>
             <div style="margin-top:3px">${u.status} • $${u.monthlyRent}/mo</div>`,
            { className: 'markit-unit-hover', sticky: true, direction: 'top', offset: [0, -6] },
          );
          if (showLabels && matches) {
            const centerPt = pt(cursorM + uw / 2, ud / 2);
            L.marker(centerPt, {
              interactive: false,
              icon: L.divIcon({
                className: '',
                html: `<div class="leaflet-tooltip markit-unit-label" style="position:static;transform:translate(-50%,-50%);display:inline-block">${u.unitNumber}</div>`,
                iconSize: [0, 0],
              }),
            }).addTo(overlay);
          }
          poly.on('click', () => onSelectUnit(u.id));
          cursorM += uw;
        });

        L.marker([centroid.y / 111320 + origin.lat, centroid.x / (111320 * Math.cos((origin.lat * Math.PI) / 180)) + origin.lng], {
          interactive: false,
          icon: L.divIcon({
            className: '',
            html: `<div class="markit-sat-bldg-label" style="transform:translate(-50%,-50%)">BLDG ${row.id} (TRACED)</div>`,
            iconSize: [0, 0],
          }),
        }).addTo(overlay);

        yTop -= row.depthFt + AISLE_FT;
        return;
      }

      // Standard proportional row layout
      const aisle = {
        x0: -row.widthFt / 2 - 12,
        x1: row.widthFt / 2 + 12,
        y0: yTop - AISLE_FT,
        y1: yTop,
      };
      yTop -= AISLE_FT;

      L.polygon(rectToLatLngs(aisle.x0, aisle.y0, aisle.x1, aisle.y1, cal), {
        stroke: false,
        fillColor: blueprint ? '#1e293b' : '#0f172a',
        fillOpacity: blueprint ? 0.9 : 0.25 * op,
        interactive: false,
      }).addTo(overlay);

      const midY = (aisle.y0 + aisle.y1) / 2;
      L.polyline(
        [
          siteToLatLng(aisle.x0 + 6, midY, cal),
          siteToLatLng(aisle.x1 - 6, midY, cal),
        ],
        {
          color: '#fde68a',
          weight: 1.5,
          dashArray: '10 10',
          opacity: 0.8,
          interactive: false,
        },
      ).addTo(overlay);

      const roof = {
        x0: -row.widthFt / 2 - 1.5,
        x1: row.widthFt / 2 + 1.5,
        y0: yTop - row.depthFt - 1.5,
        y1: yTop + 0.5,
      };
      L.polygon(rectToLatLngs(roof.x0, roof.y0, roof.x1, roof.y1, cal), {
        color: blueprint ? '#7dd3fc' : '#f8fafc',
        weight: 2,
        fillColor: '#0f172a',
        fillOpacity: blueprint ? 0.6 : 0.2 * op,
        interactive: false,
      }).addTo(overlay);

      L.marker(siteToLatLng(roof.x0 - 4, (roof.y0 + roof.y1) / 2, cal), {
        interactive: false,
        icon: L.divIcon({
          className: '',
          html: `<div class="markit-sat-bldg-label" style="transform:translate(-100%,-50%)">BLDG ${row.id}</div>`,
          iconSize: [0, 0],
        }),
      }).addTo(overlay);

      let x = -row.widthFt / 2;
      row.units.forEach((u) => {
        const { w, d } = parseSizeFt(u.sizeCode);
        const x0 = x;
        const x1 = x + w;
        const y0 = yTop - d;
        const y1 = yTop;
        x += w;

        const color =
          u.status === 'Occupied'
            ? '#10b981'
            : u.status === 'Past Due'
              ? '#f43f5e'
              : '#3b82f6';
        const isSel = u.id === selectedUnitId;
        const matches = sizeFilter === 'All' || u.sizeCode === sizeFilter;

        const poly = L.polygon(rectToLatLngs(x0 + 0.25, y0, x1 - 0.25, y1, cal), {
          color: isSel ? '#fde047' : blueprint ? color : '#ffffff',
          weight: isSel ? 3 : 1,
          opacity: matches ? 0.95 : 0.25,
          fillColor: color,
          fillOpacity: matches ? (isSel ? Math.min(1, op + 0.15) : op * 0.7) : 0.08,
        }).addTo(overlay);

        L.polyline(
          [siteToLatLng(x0 + 1.5, y1, cal), siteToLatLng(x1 - 1.5, y1, cal)],
          {
            color: '#ffffff',
            weight: 3,
            opacity: matches ? 0.9 : 0.2,
            interactive: false,
          },
        ).addTo(overlay);

        poly.bindTooltip(
          `<div style="font-weight:800">Unit ${u.unitNumber} • ${u.sizeCode}</div>
           <div style="color:#94a3b8">${u.unitType}</div>
           <div style="margin-top:3px">${u.status} • $${u.monthlyRent}/mo</div>`,
          { className: 'markit-unit-hover', sticky: true, direction: 'top', offset: [0, -6] },
        );

        if (showLabels && matches) {
          L.marker(siteToLatLng((x0 + x1) / 2, (y0 + y1) / 2, cal), {
            interactive: false,
            icon: L.divIcon({
              className: '',
              html: `<div class="leaflet-tooltip markit-unit-label" style="position:static;transform:translate(-50%,-50%);display:inline-block">${u.unitNumber}</div>`,
              iconSize: [0, 0],
            }),
          }).addTo(overlay);
        }
        poly.on('click', () => onSelectUnit(u.id));
      });

      yTop -= row.depthFt;
    });

    // Draft trace vertices while actively tracing a building
    if (traceDraft.length > 0) {
      L.polyline(
        traceDraft.map((p) => [p.lat, p.lng] as [number, number]),
        { color: '#fbbf24', weight: 3, dashArray: '6 4' },
      ).addTo(overlay);
      traceDraft.forEach((p, idx) => {
        L.circleMarker([p.lat, p.lng], {
          radius: 5,
          color: '#0f172a',
          fillColor: idx === 0 ? '#10b981' : '#fbbf24',
          fillOpacity: 1,
          weight: 2,
        }).addTo(overlay);
      });
    }

    // Site amenities (spaced beyond row edges so pills don't overlap at default zoom)
    const topY = halfH + 22;
    const addAmenity = (ax: number, ay: number, label: string, bg: string) =>
      L.marker(siteToLatLng(ax, ay, cal), {
        interactive: false,
        icon: L.divIcon({
          className: '',
          html: `<div class="markit-sat-pill" style="background:${bg};transform:translate(-50%,-50%)">${label}</div>`,
          iconSize: [0, 0],
        }),
      }).addTo(overlay);

    addAmenity(0, topY + 12, '⬆ Keypad Gate #1', '#d97706');
    addAmenity(-halfW - 14, topY - 4, '🏢 Office & Lockers', '#2563eb');
    addAmenity(halfW + 14, topY - 4, '🚚 Loading Bay', '#475569');

    if (lastFacIdRef.current !== facility.id) {
      lastFacIdRef.current = facility.id;
      const layers = overlay.getLayers().filter((l): l is L.Polygon => 'getBounds' in l);
      if (layers.length > 0) {
        map.fitBounds(L.featureGroup(layers).getBounds(), {
          padding: [40, 40],
          maxZoom: 20,
        });
      }
    }
  }, [facility.id, units, selectedUnitId, sizeFilter, cal, baseMode, showLabels, traceDraft]);

  const occCount = units.filter((u) => u.status !== 'Vacant').length;
  const occPct = Math.round((occCount / Math.max(1, units.length)) * 100);
  const pastDueCount = units.filter((u) => u.status === 'Past Due').length;
  const buildingIds = [...new Set(units.map((u) => u.building || 'A'))].sort();

  const recenterMap = () => {
    const map = mapRef.current;
    const overlay = overlayRef.current;
    if (!map || !overlay) return;
    const layers = overlay.getLayers().filter((l): l is L.Polygon => 'getBounds' in l);
    if (layers.length > 0) {
      map.fitBounds(L.featureGroup(layers).getBounds(), {
        padding: [40, 40],
        maxZoom: 20,
      });
    }
  };

  const geocodeAddress = async () => {
    const q = addressQuery.trim();
    if (!q) {
      onNotify('Enter a facility street address first.');
      return;
    }
    try {
      const res = await fetch(
        'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' +
          encodeURIComponent(q),
        { headers: { Accept: 'application/json' } },
      );
      const data = await res.json();
      if (!data.length) {
        onNotify('Address not found — try adding city & state, or Click to Set Origin.');
        return;
      }
      updateCal((prev) => ({
        ...prev,
        lat: Number(data[0].lat),
        lng: Number(data[0].lon),
      }));
      lastFacIdRef.current = null;
      onNotify(`🔎 Found ${data[0].display_name.split(',').slice(0, 3).join(',')}`);
    } catch {
      onNotify('Address lookup unavailable offline — use Click to Set Origin.');
    }
  };

  const finishBuildingTrace = () => {
    if (!traceBuilding || traceDraft.length < 3) {
      onNotify('Click at least 3 corners of the building on the imagery first.');
      return;
    }
    const trace: BuildingTrace = {
      buildingId: traceBuilding,
      label: `Building ${traceBuilding}`,
      vertices: traceDraft,
    };
    updateCal((prev) => ({
      ...prev,
      traces: { ...(prev.traces || {}), [traceBuilding]: trace },
    }));
    onNotify(`✏️ Traced Building ${traceBuilding} and packed units into its footprint!`);
    setTraceBuilding(null);
    setTraceDraft([]);
  };

  const clearBuildingTrace = (bldgId: string) => {
    updateCal((prev) => {
      const nextTraces = { ...(prev.traces || {}) };
      delete nextTraces[bldgId];
      return { ...prev, traces: nextTraces };
    });
    onNotify(`Cleared trace for Building ${bldgId}`);
  };

  const saveCalibration = async () => {
    try {
      localStorage.setItem(SITE_CAL_KEY, JSON.stringify(calMap));
    } catch {
      // Ignore storage quota issues
    }
    if (onSaveCalibrationToCloud) {
      await onSaveCalibrationToCloud(cal);
    }
    onNotify('💾 Site calibration & building traces saved.');
  };

  return (
    <div className="space-y-3">
      <div className="relative rounded-2xl overflow-hidden border border-border shadow-sm">
        <div
          ref={canvasRef}
          className={`sat-map-canvas ${baseMode === 'blueprint' ? 'blueprint-mode' : ''}`}
          style={{
            height: 540,
            width: '100%',
            cursor: placeMode || traceBuilding ? 'crosshair' : undefined,
          }}
        />

        {/* Floating Occupancy HUD */}
        <div className="absolute top-3 left-3 z-[500] pointer-events-none">
          <div className="bg-slate-950/80 backdrop-blur-md text-white rounded-xl px-3.5 py-2.5 border border-white/10 shadow-lg min-w-[190px]">
            <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
              Live Site Overlay
            </div>
            <div className="text-sm font-bold mt-0.5">{facility.city}</div>
            <div className="flex items-center gap-3 mt-1.5 text-xs">
              <div>
                <span className="font-bold text-emerald-400">{occPct}%</span>{' '}
                <span className="text-slate-400">occupied</span>
              </div>
              <div>
                <span className="font-bold text-rose-400">{pastDueCount}</span>{' '}
                <span className="text-slate-400">past due</span>
              </div>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-emerald-300"
                style={{ width: `${occPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Floating Base Mode Switcher */}
        <div className="absolute top-3 right-3 z-[500]">
          <div className="bg-slate-950/80 backdrop-blur-md rounded-xl p-1 border border-white/10 shadow-lg flex gap-1">
            {(
              [
                { id: 'satellite', label: '🛰️ Satellite' },
                { id: 'hybrid', label: '🗺️ Hybrid' },
                { id: 'blueprint', label: '📐 Blueprint' },
              ] as const
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBaseMode(b.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  baseMode === b.id
                    ? 'bg-white text-slate-900'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Mode Banner */}
        {(placeMode || traceBuilding) && (
          <div className="absolute inset-x-0 top-16 z-[500] flex justify-center pointer-events-none">
            <div className="bg-amber-500 text-slate-950 text-xs font-bold px-4 py-2 rounded-full shadow-lg">
              {placeMode
                ? '📍 Click the center of your facility on the satellite image'
                : `✏️ Tracing Building ${traceBuilding}: click corners (${traceDraft.length} pts), then click Finish`}
            </div>
          </div>
        )}

        {/* Floating Legend */}
        <div className="absolute bottom-3 left-3 z-[500] pointer-events-none">
          <div className="bg-slate-950/80 backdrop-blur-md text-white rounded-xl px-3 py-2 border border-white/10 shadow-lg flex flex-wrap items-center gap-3 text-[11px] font-semibold">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              Occupied
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-blue-500" />
              Available
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
              Past Due
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm border-2 border-yellow-300" />
              Selected
            </span>
          </div>
        </div>
      </div>

      {/* Site Calibration & Trace Studio */}
      <div className="bg-surface-subtle border border-border rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-brand-primary">
              Site Calibration &amp; Trace Studio
            </div>
            <p className="text-xs text-secondary">
              Search the address, drop the origin, align rotation/scale, or trace real building outlines directly on the imagery.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-primary cursor-pointer">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={(e) => setShowLabels(e.target.checked)}
            />
            Unit labels
          </label>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={addressQuery}
            onChange={(e) => setAddressQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') geocodeAddress();
            }}
            placeholder="Search facility address (e.g. 3131 E 15th St, Tulsa, OK)"
            className="flex-1 px-3 py-2 rounded-xl bg-surface border border-border text-xs text-primary"
          />
          <button
            type="button"
            onClick={geocodeAddress}
            className="px-3.5 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-semibold transition cursor-pointer"
          >
            🔎 Find Property
          </button>
          <button
            type="button"
            onClick={() => {
              setTraceBuilding(null);
              setTraceDraft([]);
              setPlaceMode((v) => !v);
            }}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
              placeMode
                ? 'bg-warning-background text-warning border-warning'
                : 'bg-surface border-border text-primary'
            }`}
          >
            📍 Click to Set Origin
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <div className="flex justify-between text-xs font-semibold text-primary">
              <span>Rotation</span>
              <span className="font-mono text-secondary">{cal.rotation}°</span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              step={0.5}
              value={cal.rotation}
              onChange={(e) =>
                updateCal((p) => ({ ...p, rotation: Number(e.target.value) }))
              }
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-semibold text-primary">
              <span>Scale</span>
              <span className="font-mono text-secondary">
                {Math.round(cal.scale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={200}
              step={1}
              value={Math.round(cal.scale * 100)}
              onChange={(e) =>
                updateCal((p) => ({ ...p, scale: Number(e.target.value) / 100 }))
              }
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-semibold text-primary">
              <span>Overlay Opacity</span>
              <span className="font-mono text-secondary">
                {Math.round(cal.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={1}
              value={Math.round(cal.opacity * 100)}
              onChange={(e) =>
                updateCal((p) => ({
                  ...p,
                  opacity: Number(e.target.value) / 100,
                }))
              }
              className="w-full"
            />
          </div>
        </div>

        {/* Trace Mode Controls */}
        <div className="p-3 rounded-xl bg-surface border border-border flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-primary mr-1">
              ✏️ Trace Building:
            </span>
            {buildingIds.map((bId) => {
              const hasTrace = Boolean(cal.traces?.[bId]);
              const isActive = traceBuilding === bId;
              return (
                <div key={bId} className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPlaceMode(false);
                      setTraceDraft([]);
                      setTraceBuilding(isActive ? null : bId);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      isActive
                        ? 'bg-action-primary text-on-action-primary border-action-primary'
                        : hasTrace
                          ? 'bg-success-background text-success border-border'
                          : 'bg-surface-subtle text-primary border-border'
                    }`}
                  >
                    Bldg {bId} {hasTrace ? '✓' : ''}
                  </button>
                  {hasTrace && (
                    <button
                      type="button"
                      onClick={() => clearBuildingTrace(bId)}
                      title={`Clear Building ${bId} trace`}
                      className="px-1.5 py-1 rounded-lg text-[11px] text-danger hover:bg-danger-background cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {traceBuilding && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTraceDraft([])}
                className="px-2.5 py-1 rounded-lg bg-surface-subtle border border-border text-xs font-semibold cursor-pointer"
              >
                Clear Points
              </button>
              <button
                type="button"
                onClick={finishBuildingTrace}
                className="px-3 py-1 rounded-lg bg-success text-white text-xs font-semibold cursor-pointer"
              >
                ✓ Finish &amp; Auto-Fill ({traceDraft.length} pts)
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-primary mr-1">
              Nudge
            </span>
            {[
              { label: '↑', dx: 0, dy: 1 },
              { label: '↓', dx: 0, dy: -1 },
              { label: '←', dx: -1, dy: 0 },
              { label: '→', dx: 1, dy: 0 },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() =>
                  updateCal((p) => ({
                    ...p,
                    lat: p.lat + btn.dy / 111320,
                    lng:
                      p.lng +
                      btn.dx /
                        (111320 * Math.cos((p.lat * Math.PI) / 180)),
                  }))
                }
                className="w-8 h-8 rounded-lg bg-surface border border-border text-xs font-bold text-primary cursor-pointer"
              >
                {btn.label}
              </button>
            ))}
            <span className="text-xs text-secondary ml-1">1 m per tap</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={recenterMap}
              className="px-3 py-1.5 rounded-lg bg-surface border border-border text-xs font-semibold text-primary cursor-pointer"
            >
              ⤢ Recenter
            </button>
            <button
              type="button"
              onClick={() => {
                setCalMap((prev) => {
                  const next = { ...prev };
                  delete next[facility.id];
                  return next;
                });
                lastFacIdRef.current = null;
                onNotify('Reset site calibration to facility default.');
              }}
              className="px-3 py-1.5 rounded-lg bg-surface border border-border text-xs font-semibold text-danger cursor-pointer"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={saveCalibration}
              className="px-3.5 py-1.5 rounded-lg bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-semibold cursor-pointer"
            >
              💾 Save Calibration
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
