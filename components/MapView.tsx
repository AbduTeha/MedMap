'use client'

import { useEffect } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import { type Pharmacy, type InventoryItem, type StockStatus } from '../lib/data'

interface Props {
  pharmacies: Pharmacy[]
  inventory: Record<number, Record<number, InventoryItem>>
  selectedMedId: number | null
  selectedPharmId: number | null
  onSelectPharm: (id: number) => void
  center: { lat: number; lng: number }
}

const STATUS_COLORS: Record<StockStatus, string> = {
  available: '#0E7A5F',
  low: '#D97706',
  out: '#DC2626',
}

function createPin(status: StockStatus, selected: boolean) {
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

function FlyTo({ pharmacies, medId }: { pharmacies: Pharmacy[], medId: number | null }) {
  const map = useMap()

  useEffect(() => {
    if (!medId || pharmacies.length === 0) return
    const bounds = L.latLngBounds(pharmacies.map(p => [p.lat, p.lng]))
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 })
  }, [medId, pharmacies, map])

  return null
}

export default function MapView({ pharmacies, inventory, selectedMedId, selectedPharmId, onSelectPharm, center }: Props) {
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
              <div style={{ fontFamily: "'DM Sans', sans-serif", padding: '14px 16px', minWidth: '240px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                  <div>
                    <h4 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 700, fontSize: '15px', color: '#0F172A', margin: '0 0 6px' }}>{p.name}</h4>
                    <p style={{ fontSize: '12px', color: '#64748B', margin: '0 0 4px' }}>{p.area} · {p.address}</p>
                    <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>{p.phone}</p>
                  </div>
                  <span style={{
                    display: 'inline-block',
                    padding: '4px 10px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 700,
                    background: inv.status === 'available' ? '#E6F5F1' : inv.status === 'low' ? '#FFF8E6' : '#FEEEEE',
                    color: inv.status === 'available' ? '#0A6B50' : inv.status === 'low' ? '#995C00' : '#B91C1C',
                  }}>
                    {inv.status === 'available' ? 'In stock' : inv.status === 'low' ? 'Low stock' : 'Out of stock'}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '12px' }}>
                  <span style={{ fontSize: '12px', color: '#64748B' }}>ETB {inv.price}</span>
                  <span style={{ fontSize: '12px', color: '#64748B' }}>{p.verified ? 'Verified pharmacy' : 'Unverified'}</span>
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
