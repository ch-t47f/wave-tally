'use client';

import 'leaflet/dist/leaflet.css';
import type { SessionAnalysis } from '@wave-tally/core';
import type { LatLngBoundsExpression, LatLngTuple } from 'leaflet';
import { useEffect, useMemo, useState } from 'react';
import { CircleMarker, LayersControl, MapContainer, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { T } from '@/lib/colors';
import { fmtDistance, fmtDuration, type Units } from '@/lib/format';

interface Props {
  analysis: SessionAnalysis;
  units: Units;
  selected: number | null;
  onSelect: (index: number | null) => void;
}

type Base = 'Satellite' | 'Map';

function FitBounds({ bounds }: { bounds: LatLngBoundsExpression }) {
  const map = useMap();
  useEffect(() => {
    const fit = () => {
      // The container can change size after Leaflet first measures it (responsive grid,
      // lazy load), so re-measure before fitting.
      map.invalidateSize();
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 19 });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map, bounds]);
  return null;
}

function BaseLayerWatcher({ onChange }: { onChange: (b: Base) => void }) {
  useMapEvents({ baselayerchange: (e) => onChange(e.name as Base) });
  return null;
}

/**
 * RideTrack rules: session path thin and dashed, rides 3px, and one highlighted ride (selected,
 * else the best) in signal on an ink casing with a cased end dot and a mono label. On satellite
 * imagery (a dark ground) the lines are glass; on the street basemap, which stays light in both
 * themes, they are always dark ink.
 */
export default function SessionMap({ analysis, units, selected, onSelect }: Props) {
  const [base, setBase] = useState<Base>('Satellite');
  const { samples, waves, summary } = analysis;
  const track = useMemo<LatLngTuple[]>(() => samples.map((p) => [p.lat, p.lon]), [samples]);
  const waveLines = useMemo(() => waves.map((w) => ({ wave: w, line: track.slice(w.startIdx, w.endIdx + 1) })), [waves, track]);
  const highlightIdx = selected ?? summary.longestWaveByDistance ?? null;
  const hi = highlightIdx ? waveLines[highlightIdx - 1] : undefined;
  const focus = selected ? hi : undefined;

  const bounds = useMemo<LatLngBoundsExpression>(() => {
    const pts = focus ? focus.line : track;
    const lats = pts.map((p) => p[0]);
    const lons = pts.map((p) => p[1]);
    return [
      [Math.min(...lats), Math.min(...lons)],
      [Math.max(...lats), Math.max(...lons)],
    ];
  }, [focus, track]);

  const onDark = base === 'Satellite';
  const lineColour = onDark ? T.glass : T.onGlass;
  const end = hi?.line[hi.line.length - 1];

  return (
    <MapContainer center={track[0] ?? [0, 0]} zoom={16} className="h-[24rem] w-full rounded-m border-2 border-line lg:h-[30rem]" scrollWheelZoom>
      <LayersControl position="topright">
        <LayersControl.BaseLayer checked name="Satellite">
          <TileLayer
            attribution="Imagery &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            maxNativeZoom={18}
            maxZoom={20}
          />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer name="Map">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            className="basemap-street"
            maxNativeZoom={19}
            maxZoom={20}
          />
        </LayersControl.BaseLayer>
      </LayersControl>
      <BaseLayerWatcher onChange={setBase} />
      <FitBounds bounds={bounds} />

      <Polyline positions={track} interactive={false} pathOptions={{ color: lineColour, weight: 1.5, opacity: onDark ? 0.7 : 0.4, dashArray: '3 4' }} />

      {waveLines.map(({ wave, line }) =>
        wave.index === highlightIdx ? null : (
          <Polyline
            key={wave.index}
            positions={line}
            pathOptions={{ color: lineColour, weight: 3, opacity: 1, lineCap: 'round' }}
            eventHandlers={{ click: () => onSelect(wave.index) }}
          >
            <Tooltip sticky className="wt-tooltip">
              #{String(wave.index).padStart(2, '0')} · {fmtDistance(wave.distanceM, units)} · {fmtDuration(wave.durationS)}
            </Tooltip>
          </Polyline>
        ),
      )}

      {hi && end && (
        <>
          <Polyline positions={hi.line} interactive={false} pathOptions={{ color: T.casing, weight: 7, opacity: 1, lineCap: 'round' }} />
          <Polyline
            positions={hi.line}
            pathOptions={{ color: T.signal, weight: 4, opacity: 1, lineCap: 'round' }}
            eventHandlers={{ click: () => onSelect(selected === hi.wave.index ? null : hi.wave.index) }}
          />
          <CircleMarker center={end} radius={5.5} interactive={false} pathOptions={{ color: T.casing, weight: 2, fillColor: T.signal, fillOpacity: 1 }}>
            <Tooltip permanent direction="right" offset={[8, 0]} className="wt-tooltip">
              #{String(hi.wave.index).padStart(2, '0')} · {fmtDistance(hi.wave.distanceM, units)}
            </Tooltip>
          </CircleMarker>
        </>
      )}
    </MapContainer>
  );
}
