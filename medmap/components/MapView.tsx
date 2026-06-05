'use client'
import { useEffect, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import { PHARMACIES, type Pharmacy, type InventoryItem, type StockStatus } from '../lib/data'

interface Props {
  pharmacies: Pharmacy[]
  inventory: Record<number, Record<number, InventoryItem>>
  selectedMedId: number | null
  selectedPharmId: number | null
  onSelectPharm: (id: number) => void
  center: { lat: number; lng: number }
}

const STATUS_COLORS: Record<StockStatus, string> = {
  available: '#1FAD86',
  low: '#F4A500',
  out: '#E53935',
}

function createPin(status: StockStatus, selected: boolean) {
  const color = STATUS_COLORS[status]
  const size = selected ? 36 : 28
  return L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;background:${color};border-radius:50% 50% 50% 4px;transform:rotate(-45deg);border:3px solid white;box-shadow:0 2px 10px rgba(0,0,0,0.25);transition:all 0.2s ease;"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
  })
}

function FlyTo({ pharmacies, medId }: { pharmacies: Pharmacy[], medId: number | null }) {
  const map = useMap()
  useEffect(() => {
    if (!medId || pharmacies.length === 0) return
    const bounds = L.latLngBounds(pharmacies.map(p => [p.lat, p.lng]))
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 })
  }, [medId, pharmacies, map])
  return null
}

export default function MapView({ pharmacies, inventory, selectedMedId, selectedPharmId, onSelectPharm, center }: Props) {
  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={13}
      style={{ width: '100%', height: '100%' }}
      zoomControl={true}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='© <a href="https://openstreetmap.org">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      <FlyTo pharmacies={pharmacies} medId={selectedMedId} />
      {selectedMedId && pharmacies.map(p => {
        const inv = inventory[p.id]?.[selectedMedId]
        if (!inv) return null
        const selected = selectedPharmId === p.id
        return (
          <Marker
            key={p.id}
            position={[p.lat, p.lng]}
            icon={createPin(inv.status, selected)}
            eventHandlers={{ click: () => onSelectPharm(p.id) }}
          >
            <Popup>
              <div style={{ fontFamily: "'DM Sans', sans-serif", padding: '14px 16px', minWidth: '200px' }}>
                <h4 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 700, fontSize: '14px', color: '#0D1F1A', margin: '0 0 6px' }}>{p.name}</h4>
                <p style={{ fontSize: '12px', color: '#6B8077', margin: '0 0 4px' }}>{p.area} · {p.address}</p>
                <p style={{ fontSize: '12px', color: '#6B8077', margin: '0 0 8px' }}>{p.phone}</p>
                <span style={{
                  display: 'inline-block', padding: '3px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 700,
                  background: inv.status === 'available' ? '#E6F5F1' : inv.status === 'low' ? '#FFF8E6' : '#FEEEEE',
                  color: inv.status === 'available' ? '#0A6B50' : inv.status === 'low' ? '#995C00' : '#B91C1C',
                }}>
                  {inv.status === 'available' ? 'Available' : inv.status === 'low' ? 'Low Stock' : 'Out of Stock'}
                </span>
                <span style={{ fontSize: '12px', color: '#6B8077', marginLeft: '8px' }}>ETB {inv.price}</span>
                <div style={{ marginTop: '10px' }}>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ display: 'block', textAlign: 'center', padding: '7px', background: '#0E7A5F', color: '#fff', borderRadius: '8px', fontSize: '12px', fontWeight: 700, textDecoration: 'none' }}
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
