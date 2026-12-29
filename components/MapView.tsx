'use client'

import { useEffect } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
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
        transform:rotate(-45deg) scale(${selected ? 1.05 : 1});
        border:4px solid white;
        box-shadow:0 14px 24px rgba(15, 23, 42, 0.22);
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

function FlyTo({ pharmacies, medId }: { pharmacies: MapPharmacyItem[]; medId: number | null }) {
  const map = useMap()

  useEffect(() => {
    const withCoords = pharmacies.filter((p): p is MapPharmacyItem & { lat: number; lng: number } => p.lat !== null && p.lng !== null)
    if (!medId || withCoords.length === 0) return
    const bounds = L.latLngBounds(withCoords.map(p => [p.lat, p.lng]))
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 })
  }, [medId, pharmacies, map])

  return null
}

export default function MapView({ pharmacies, selectedMedId, selectedPharmId, onSelectPharm, center }: Props) {
  const mappable = pharmacies.filter(
    (p): p is MapPharmacyItem & { lat: number; lng: number } => p.lat !== null && p.lng !== null
  )

  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={12}
      style={{ width: '100%', height: '100%' }}
      zoomControl
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        maxZoom={19}
      />
      <FlyTo pharmacies={mappable} medId={selectedMedId} />
      {selectedMedId &&
        mappable.map(p => {
          const selected = selectedPharmId === p.id
          const badge = STATUS_LABELS[p.displayStatus]

          return (
            <Marker
              key={p.id}
              position={[p.lat, p.lng]}
              icon={createPin(p.displayStatus, selected)}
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
                    <span>{p.lastUpdated ? `Updated ${formatLastUpdated(p.lastUpdated)}` : 'No recent report'}</span>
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
  )
}
