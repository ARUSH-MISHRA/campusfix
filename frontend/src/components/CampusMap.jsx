import { useEffect } from 'react'
import { Circle, CircleMarker, MapContainer, Popup, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { Link } from 'react-router-dom'
import { PRIORITY_COLORS } from '../utils/format'

const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

function Recenter({ center, zoom }) {
  const map = useMap()
  useEffect(() => {
    if (center) map.setView(center, zoom ?? map.getZoom(), { animate: true })
  }, [center?.[0], center?.[1]]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

function ClickHandler({ onClick }) {
  useMapEvents({ click: (e) => onClick?.(e.latlng) })
  return null
}

/**
 * Generic campus map.
 *  - complaints: markers coloured by priority
 *  - hotspots:   circles sized by the number of open complaints at each location
 *  - picker:     click-to-select mode used in the complaint form
 */
export default function CampusMap({
  center,
  zoom = 16,
  complaints = [],
  hotspots = [],
  locations = [],
  picked,
  onPick,
  height = 420,
  linkBase = '/admin/complaints',
}) {
  if (!center) return null
  return (
    <div style={{ height }} className="overflow-hidden rounded-2xl border border-line">
      <MapContainer center={center} zoom={zoom} scrollWheelZoom style={{ height: '100%', width: '100%' }}>
        <TileLayer url={TILE_URL} attribution={ATTRIBUTION} className="map-tiles" />
        <Recenter center={picked || center} />
        {onPick && <ClickHandler onClick={onPick} />}

        {/* Known campus locations (small grey dots) */}
        {locations.map((l) => (
          <CircleMarker
            key={l.id}
            center={[l.lat, l.lng]}
            radius={5}
            pathOptions={{ color: '#94a3b8', fillColor: '#94a3b8', fillOpacity: 0.6, weight: 1 }}
            eventHandlers={onPick ? { click: () => onPick({ lat: l.lat, lng: l.lng, name: l.name }) } : undefined}
          >
            <Tooltip direction="top">{l.name}</Tooltip>
          </CircleMarker>
        ))}

        {/* Hotspots */}
        {hotspots.map((h) => (
          <Circle
            key={h.name}
            center={[h.lat, h.lng]}
            radius={30 + h.count * 18}
            pathOptions={{ color: '#f43f5e', fillColor: '#f43f5e', fillOpacity: Math.min(0.15 + h.count * 0.08, 0.55), weight: 1 }}
          >
            <Tooltip direction="top" permanent={h.count >= 2}>
              {h.name}: {h.count} open
            </Tooltip>
          </Circle>
        ))}

        {/* Complaint markers */}
        {complaints.map((c) => (
          <CircleMarker
            key={c.id}
            center={[c.latitude, c.longitude]}
            radius={c.priority === 'Critical' ? 11 : 8}
            pathOptions={{
              color: '#fff',
              weight: 2,
              fillColor: c.status === 'Resolved' ? '#10b981' : PRIORITY_COLORS[c.priority],
              fillOpacity: 0.95,
            }}
          >
            <Popup>
              <div className="min-w-[200px] space-y-1">
                <p className="text-xs text-muted">{c.tracking_id}</p>
                <p className="font-semibold">{c.title}</p>
                <p className="text-xs">
                  {c.category} · {c.priority} · {c.status}
                </p>
                <Link to={`${linkBase}/${c.id}`} className="text-xs font-semibold text-blue-500">
                  Open details →
                </Link>
              </div>
            </Popup>
          </CircleMarker>
        ))}

        {/* Picked point in the form */}
        {picked && (
          <CircleMarker
            center={picked}
            radius={10}
            pathOptions={{ color: '#fff', weight: 3, fillColor: '#3b82f6', fillOpacity: 1 }}
          >
            <Tooltip permanent direction="top">
              Issue location
            </Tooltip>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  )
}
