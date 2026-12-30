import { QRCodeSVG } from 'qrcode.react'
import { MapPin, Printer } from 'lucide-react'
import { useMeta } from '../../context/MetaContext'
import { PageHeader, PageLoader } from '../../components/ui'

/**
 * Printable QR codes. Stick one in each building: scanning it opens the
 * "Report an issue" form with that location already selected.
 */
export default function AdminQR() {
  const { meta } = useMeta()
  if (!meta) return <PageLoader />
  const origin = window.location.origin

  return (
    <div>
      <div className="no-print">
        <PageHeader
          title="Location QR codes"
          subtitle="Print and paste these around campus. Scanning opens the complaint form with the location pre-filled."
          actions={
            <button className="btn-primary" onClick={() => window.print()}>
              <Printer size={16} /> Print all
            </button>
          }
        />
        <p className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-muted">
          Tip: for phones to open these links during the demo, run the frontend with <code>npm run dev -- --host</code> and open the app using your
          laptop's network IP address (shown in the terminal) before printing.
        </p>
      </div>
      <div className="print-area grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {meta.locations.map((l) => {
          const url = `${origin}/student/new?location=${encodeURIComponent(l.name)}`
          return (
            <div key={l.id} className="card flex flex-col items-center p-5 text-center">
              <div className="rounded-xl bg-white p-3">
                <QRCodeSVG value={url} size={150} level="M" />
              </div>
              <p className="mt-4 flex items-center gap-1.5 font-semibold">
                <MapPin size={15} className="text-blue-500" /> {l.name}
              </p>
              <p className="mt-1 text-xs text-muted">Scan to report a problem here</p>
              <p className="mt-2 text-[10px] font-semibold uppercase tracking-widest text-muted">CampusFix AI</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
