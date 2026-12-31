'use client'

import { useEffect, useMemo } from 'react'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { CITY_CENTER } from '../lib/data'

interface LocationPickerProps {
  lat: number | null
  lng: number | null
  onChange: (lat: number, lng: number) => void
  height?: number
}

function makePickerPin() {
  return L.divIcon({
    className: '',
    html: `
      <div style="
        width:34px;
        height:34px;
        background:#0E7A5F;
        border-radius:50% 50% 50% 6px;
        transform:rotate(-45deg);
        border:3px solid white;
        box-shadow:0 8px 18px rgba(15, 23, 42, 0.35);
      "></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
  })
}

function ClickHandler({ onChange }: { onChange: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onChange(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)))
    },
  })
  return null
}

function Recenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap()
  useEffect(() => {
    map.setView([lat, lng], Math.max(map.getZoom(), 14))
  }, [lat, lng, map])
  return null
}

export default function LocationPicker({ lat, lng, onChange, height = 240 }: LocationPickerProps) {
  const pinIcon = useMemo(() => makePickerPin(), [])
  const currentLat = lat ?? CITY_CENTER.lat
  const currentLng = lng ?? CITY_CENTER.lng

  return (
    <div className="rounded-xl overflow-hidden border border-slate-300 bg-slate-100" style={{ height }}>
      <MapContainer
        center={[currentLat, currentLng]}
        zoom={lat !== null ? 15 : 12}
        style={{ width: '100%', height: '100%' }}
        scrollWheelZoom
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
        />
        <ClickHandler onChange={onChange} />
        <Recenter lat={currentLat} lng={currentLng} />
        {lat !== null && lng !== null && (
          <Marker
            position={[lat, lng]}
            icon={pinIcon}
            draggable
            eventHandlers={{
              dragend(e) {
                const pos = e.target.getLatLng()
                onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)))
              },
            }}
          />
        )}
      </MapContainer>
    </div>
  )
}
