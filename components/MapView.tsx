'use client'

import { useEffect } from 'react'
import { MapContainer, Marker, Popup, TileLayer, CircleMarker, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { formatLastUpdated, type DisplayStockStatus } from '../lib/data'

export interface MapPharmacyItem {
  id: number
  name: string
  area: string
  address: string
  phone: string
  hours: string
  lat: number | null
  lng: number | null
  verified: boolean
  displayStatus: DisplayStockStatus
  quantity: number | null
  price: number | null
  lastUpdated: string | null
  distance: number | null
}

interface Props {
  pharmacies: MapPharmacyItem[]
  selectedMedId: number | null
  selectedPharmId: number | null
  onSelectPharm: (id: number) => void
  center: { lat: number; lng: number }
  userCoords?: { lat: number; lng: number } | null
  pickLocationMode?: boolean
  onPickLocation?: (coords: { lat: number; lng: number }) => void
}

const STATUS_COLORS: Record<DisplayStockStatus, string> = {
  available: '#0E7A5F',
  low: '#D97706',
  out: '#DC2626',
  unconfirmed: '#64748B',
}

const STATUS_LABELS: Record<DisplayStockStatus, { text: string; bg: string; fg: string }> = {
  available: { text: 'In stock', bg: '#E6F5F1', fg: '#0A6B50' },
  low: { text: 'Low stock', bg: '#FFF8E6', fg: '#995C00' },
  out: { text: 'Out of stock', bg: '#FEEEEE', fg: '#B91C1C' },
  unconfirmed: { text: 'Not confirmed', bg: '#F1F5F9', fg: '#475569' },
}

function createPin(status: DisplayStockStatus, selected: boolean) {
  const color = STATUS_COLORS[status]
  const size = selected ? 42 : 32

  return L.divIcon({
    className: '',
    html: `
      <div style="
        width:${size}px;
        height:${size}px;
        background:${color};
        border-radius:50% 50% 50% 6px;
        transform:rotate(-45deg) scale(${selected ? 1.08 : 1});
        border:3px solid white;
        box-shadow:0 8px 18px rgba(15, 23, 42, 0.28);
        position:relative;
      ">
        <div style="
          width:${selected ? 12 : 9}px;
          height:${selected ? 12 : 9}px;
          border-radius:999px;
          background:rgba(255,255,255,0.95);
          position:absolute;
          inset:0;
          margin:auto;
          transform:rotate(45deg);
        "></div>
      </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
  })
}

function MapClickPicker({
  enabled,
  onPick,
}: {
  enabled: boolean
  onPick?: (coords: { lat: number; lng: number }) => void
}) {
  useMapEvents({
    click(e) {
      if (enabled && onPick) {
        onPick({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        })
      }
    },
  })
  return null
}

function FlyTo({
  pharmacies,
  medId,
  selectedPharmId,
}: {
  pharmacies: MapPharmacyItem[]
  medId: number | null
  selectedPharmId: number | null
}) {
  const map = useMap()

  useEffect(() => {
    const withCoords = pharmacies.filter(
      (p): p is MapPharmacyItem & { lat: number; lng: number } => p.lat !== null && p.lng !== null
    )
    if (!medId || withCoords.length === 0) return

    if (selectedPharmId) {
      const target = withCoords.find(p => p.id === selectedPharmId)
      if (target) {
        map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 15), { duration: 0.6 })
        return
      }
    }

    const bounds = L.latLngBounds(withCoords.map(p => [p.lat, p.lng]))
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [52, 52], maxZoom: 14 })
  }, [medId, pharmacies, selectedPharmId, map])

  return null
}

export default function MapView({
  pharmacies,
  selectedMedId,
  selectedPharmId,
  onSelectPharm,
  center,
  userCoords,
  pickLocationMode = false,
  onPickLocation,
}: Props) {
  const mappable = pharmacies.filter(
    (p): p is MapPharmacyItem & { lat: number; lng: number } => p.lat !== null && p.lng !== null
  )

  return (
    <div className="relative w-full h-full">
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={12}
        style={{ width: '100%', height: '100%', cursor: pickLocationMode ? 'crosshair' : undefined }}
        zoomControl
        scrollWheelZoom
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
        />
        <MapClickPicker enabled={pickLocationMode} onPick={onPickLocation} />
        <FlyTo pharmacies={mappable} medId={selectedMedId} selectedPharmId={selectedPharmId} />

        {userCoords && (
          <CircleMarker
            center={[userCoords.lat, userCoords.lng]}
            radius={8}
            pathOptions={{ color: '#FFFFFF', weight: 3, fillColor: '#2563EB', fillOpacity: 1 }}
          >
            <Popup>
              <div style={{ fontFamily: "'DM Sans', sans-serif", padding: '8px 12px', fontSize: '12px', fontWeight: 600 }}>
                Your current location
              </div>
            </Popup>
          </CircleMarker>
        )}

        {selectedMedId &&
          mappable.map(p => {
            const selected = selectedPharmId === p.id
            const badge = STATUS_LABELS[p.displayStatus]

            return (
              <Marker
                key={p.id}
                position={[p.lat, p.lng]}
                icon={createPin(p.displayStatus, selected)}
                zIndexOffset={selected ? 500 : 0}
                eventHandlers={{ click: () => onSelectPharm(p.id) }}
              >
                <Popup>
                  <div style={{ fontFamily: "'DM Sans', sans-serif", padding: '14px 16px', minWidth: '245px' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                      <div>
                        <h4 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 700, fontSize: '15px', color: '#0F172A', margin: '0 0 6px' }}>
                          {p.name}
                        </h4>
                        <p style={{ fontSize: '12px', color: '#64748B', margin: '0 0 4px' }}>
                          {p.area} · {p.address}
                        </p>
                        <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>{p.phone}</p>
                      </div>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 700,
                          background: badge.bg,
                          color: badge.fg,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {badge.text}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px', fontSize: '12px', color: '#475569' }}>
                      <span>{p.price !== null ? `ETB ${p.price}` : 'Price not listed'}</span>
                      <span>{p.lastUpdated ? `Updated ${formatLastUpdated(p.lastUpdated)}` : 'Not reported yet'}</span>
                    </div>
                    <div style={{ marginTop: '12px' }}>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'block',
                          textAlign: 'center',
                          padding: '9px',
                          background: 'linear-gradient(135deg, #0E7A5F, #1FAD86)',
                          color: '#fff',
                          borderRadius: '10px',
                          fontSize: '12px',
                          fontWeight: 700,
                          textDecoration: 'none',
                        }}
                      >
                        Get Directions
                      </a>
                    </div>
                  </div>
                </Popup>
              </Marker>
            )
          })}
      </MapContainer>

      {pickLocationMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[400] bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-lg pointer-events-none">
          Click anywhere on the map to set your location
        </div>
      )}

      {/* Clear map legend & count */}
      {selectedMedId && (
        <div
          aria-label="Map pin legend"
          className="absolute bottom-4 left-4 z-[400] bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl shadow-lg px-3.5 py-2.5 space-y-1.5 max-w-[210px]"
        >
          <div className="text-[11px] font-bold text-slate-800">
            Map Legend ({mappable.length} pinned)
          </div>
          <div className="grid grid-cols-1 gap-1 text-[11px] text-slate-700">
            {[
              { color: '#0E7A5F', label: 'In stock' },
              { color: '#D97706', label: 'Low stock' },
              { color: '#DC2626', label: 'Out of stock' },
              { color: '#64748B', label: 'Not confirmed' },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} aria-hidden="true" />
                <span>{item.label}</span>
              </div>
            ))}
            {userCoords && (
              <div className="flex items-center gap-2 pt-0.5 border-t border-slate-100">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 ring-2 ring-blue-200 flex-shrink-0" aria-hidden="true" />
                <span>Your location</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
