import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Flame, MapPin } from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { useMeta } from '../../context/MetaContext'
import CampusMap from '../../components/CampusMap'
import { ErrorState, PageHeader, PageLoader, PriorityBadge, SectionTitle } from '../../components/ui'
import { PRIORITY_COLORS } from '../../utils/format'

export default function AdminMap() {
  const { meta } = useMeta()
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [showResolved, setShowResolved] = useState(false)
  const [showHotspots, setShowHotspots] = useState(true)
  const [priority, setPriority] = useState('')

  const load = useCallback(() => {
    setError('')
    api
      .get('/api/admin/map', { params: { include_resolved: showResolved } })
      .then(({ data }) => setItems(data))
      .catch((e) => setError(errorMessage(e)))
  }, [showResolved])

  useEffect(load, [load])

  const visible = useMemo(() => (items || []).filter((c) => !priority || c.priority === priority), [items, priority])

  // Group open complaints by location name to draw hotspot circles
  const hotspots = useMemo(() => {
    if (!meta || !items) return []
    const counts = {}
    items.filter((c) => c.status !== 'Resolved').forEach((c) => {
      counts[c.location_name] = (counts[c.location_name] || 0) + 1
    })
    return meta.locations.filter((l) => counts[l.name]).map((l) => ({ name: l.name, lat: l.lat, lng: l.lng, count: counts[l.name] }))
  }, [items, meta])

  if (error) return <ErrorState message={error} onRetry={load} />
  if (!items || !meta) return <PageLoader label="Loading map..." />

  return (
    <div>
      <PageHeader
        title="Campus complaint map"
        subtitle="Every open issue on the campus map, coloured by priority. Red circles show hotspots."
        actions={
          <>
            <select className="input w-44" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="">All priorities</option>
              {meta.priorities.map((p) => <option key={p}>{p}</option>)}
            </select>
            <button className={showHotspots ? 'btn-primary' : 'btn-secondary'} onClick={() => setShowHotspots((v) => !v)}>
              <Flame size={16} /> Hotspots
            </button>
            <button className={showResolved ? 'btn-primary' : 'btn-secondary'} onClick={() => setShowResolved((v) => !v)}>
              Show resolved
            </button>
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-4">
        <div className="xl:col-span-3">
          <CampusMap
            center={[meta.campus.lat, meta.campus.lng]}
            complaints={visible}
            hotspots={showHotspots ? hotspots : []}
            locations={meta.locations}
            height={600}
          />
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
            {Object.entries(PRIORITY_COLORS).map(([p, color]) => (
              <span key={p} className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full" style={{ background: color }} /> {p}
              </span>
            ))}
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-emerald-500" /> Resolved</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border border-rose-500 bg-rose-500/30" /> Hotspot</span>
          </div>
        </div>
        <div className="card max-h-[640px] overflow-y-auto p-5">
          <SectionTitle icon={MapPin} title={`${visible.length} on map`} />
          <div className="space-y-2">
            {visible.map((c) => (
              <Link key={c.id} to={`/admin/complaints/${c.id}`} className="block rounded-xl border border-line p-3 transition hover:border-blue-500/50">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-muted">{c.tracking_id}</span>
                  <PriorityBadge priority={c.priority} />
                </div>
                <p className="mt-1 truncate text-sm font-medium">{c.title}</p>
                <p className="text-xs text-muted">{c.location_name}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
