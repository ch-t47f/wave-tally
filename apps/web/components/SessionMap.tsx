'use client';

import 'leaflet/dist/leaflet.css';
import type { SessionAnalysis } from '@wave-tally/core';
import type { LatLngBoundsExpression, LatLngTuple } from 'leaflet';
import { useEffect, useMemo } from 'react';
import { CircleMarker, LayersControl, MapContainer, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { useVizColors } from '@/lib/colors';
import { fmtDistance, fmtDuration, type Units } from '@/lib/format';

interface Props {
  analysis: SessionAnalysis;
  units: Units;
  selected: number | null;
  onSelect: (index: number | null) => void;
}

function FitBounds({ bounds }: { bounds: LatLngBoundsExpression }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: 19 });
  }, [map, bounds]);
  return null;
}

export default function SessionMap({ analysis, units, selected, onSelect }: Props) {
  const MAP = useVizColors();
  const { samples, waves } = analysis;
  const track = useMemo<LatLngTuple[]>(() => samples.map((p) => [p.lat, p.lon]), [samples]);
  const waveLines = useMemo(
    () => waves.map((w) => ({ wave: w, line: track.slice(w.startIdx, w.endIdx + 1) })),
    [waves, track],
  );
  const sel = selected ? waveLines[selected - 1] : undefined;
  const bounds = useMemo<LatLngBoundsExpression>(() => {
    const pts = sel ? sel.line : track;
    const lats = pts.map((p) => p[0]);
    const lons = pts.map((p) => p[1]);
    return [
      [Math.min(...lats), Math.min(...lons)],
      [Math.max(...lats), Math.max(...lons)],
    ];
  }, [sel, track]);

  return (
    <MapContainer center={track[0] ?? [0, 0]} zoom={16} className="h-[26rem] w-full rounded-xl border border-border" scrollWheelZoom>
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
            maxNativeZoom={19}
            maxZoom={20}
          />
        </LayersControl.BaseLayer>
      </LayersControl>
      <FitBounds bounds={bounds} />
      {/* Light track and white-cased waves so lines stay readable on dark satellite imagery. */}
      <Polyline positions={track} pathOptions={{ color: '#ffffff', weight: 1.5, opacity: 0.7 }} />
      {waveLines.map(({ wave, line }) => (
        <Polyline
          key={`c${wave.index}`}
          positions={line}
          interactive={false}
          pathOptions={{ color: '#ffffff', weight: wave.index === selected ? 10 : 7, opacity: 0.9 }}
        />
      ))}
      {waveLines.map(({ wave, line }) => {
        const isSel = wave.index === selected;
        return (
          <Polyline
            key={wave.index}
            positions={line}
            pathOptions={{ color: isSel ? MAP.selected : MAP.wave, weight: isSel ? 7 : 4, opacity: 1 }}
            eventHandlers={{ click: () => onSelect(isSel ? null : wave.index) }}
          >
            <Tooltip sticky>
              Wave {wave.index} · {fmtDistance(wave.distanceM, units)} · {fmtDuration(wave.durationS)}
            </Tooltip>
          </Polyline>
        );
      })}
      {waveLines.map(({ wave, line }) =>
        line[0] ? (
          <CircleMarker
            key={`s${wave.index}`}
            center={line[0]}
            radius={4}
            pathOptions={{ color: '#ffffff', weight: 2, fillColor: wave.index === selected ? MAP.selected : MAP.wave, fillOpacity: 1 }}
            eventHandlers={{ click: () => onSelect(wave.index) }}
          />
        ) : null,
      )}
    </MapContainer>
  );
}
