'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { PlusIcon, ChevronRightIcon, XCircleIcon, RotateCcwIcon, ArchiveIcon, ChevronUpIcon, ChevronDownIcon, DownloadIcon } from 'lucide-react'
import { advanceJobStage, markJobDead, reviveJob, archiveQualifiedLead, exportJobsCsv } from '@/lib/actions'
import { downloadCsv } from '@/lib/downloadCsv'
import { STAGE_ACTIONS } from '@/types'
import type { Job, Profile, EnquirySource, BoardKey } from '@/types'
import JobDetailPanel from '@/components/jobs/JobDetailPanel'
import NewJobModal from '@/components/jobs/NewJobModal'
import StageConfirmDialog, { type StageMove } from './StageConfirmDialog'

interface BoardListViewProps {
  board: BoardKey
  initialJobs: Job[]
  profiles: Profile[]
  enquirySources: EnquirySource[]
  closeRates?: Record<string, number>
  openJobId?: string
}

const STAGE_COLORS: Record<BoardKey, string> = {
  enquiries: '#3B82F6',
  qualified_leads: '#8B5CF6',
  order_processing: '#F59E0B',
  project_management: '#10B981',
  dead_leads: '#EF4444',
  finished: '#6B7280',
}

const STAGE_LABELS: Record<BoardKey, string> = {
  enquiries: 'Enquiries',
  qualified_leads: 'Qualified Leads',
  order_processing: 'Order Processing',
  project_management: 'Project Management',
  dead_leads: 'Dead Leads',
  finished: 'Finished',
}

function fmt(n: number | null | undefined, prefix = '£') {
  if (!n) return '—'
  return `${prefix}${n.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

function fmtDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function ProfileCell({ profileId, profiles }: { profileId: string | null; profiles: Profile[] }) {
  const profile = profiles.find((p) => p.id === profileId)
  if (!profile) return <span style={{ color: '#4A5250' }}>—</span>
  return (
    <span className="flex items-center gap-1.5">
      <span
        className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white flex-none"
        style={{ backgroundColor: '#B89763', fontSize: '10px' }}
      >
        {profile.full_name.charAt(0).toUpperCase()}
      </span>
      <span className="truncate max-w-[100px]">{profile.full_name}</span>
    </span>
  )
}

function ProbabilityCell({ source, closeRates }: { source: string | null; closeRates: Record<string, number> }) {
  if (!source || !(source in closeRates)) {
    return <span style={{ color: '#4A5250' }}>No data</span>
  }
  const pct = Math.round(closeRates[source] * 100)
  const color = pct >= 60 ? '#10B981' : pct >= 40 ? '#F59E0B' : '#EF4444'
  const bg = pct >= 60 ? '#05402022' : pct >= 40 ? '#F59E0B22' : '#3B151522'
  return (
    <span className="flex items-center gap-2">
      <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: bg, color }}>
        {pct}%
      </span>
      <span className="text-xs" style={{ color: '#4A5250' }}>{source}</span>
    </span>
  )
}

function ContractCell({ sent, signed }: { sent: boolean; signed: boolean }) {
  if (signed) return <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: '#05402022', color: '#10B981' }}>Signed</span>
  if (sent) return <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: '#F59E0B22', color: '#F59E0B' }}>Sent</span>
  return <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: '#1D211F', color: '#6B7280' }}>No</span>
}

function CheckCell({ checked }: { checked: boolean }) {
  return checked ? (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: '#05402022', color: '#10B981' }}>
      Yes
    </span>
  ) : (
    <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: '#1D211F', color: '#6B7280' }}>
      No
    </span>
  )
}

function ActionCell({ job, onAdvance, onDead, onRevive, onArchive }: { job: Job; onAdvance: () => void; onDead?: () => void; onRevive?: () => void; onArchive?: () => void }) {
  const action = STAGE_ACTIONS[job.stage]
  return (
    <span className="flex items-center gap-2 justify-end">
      {onDead && job.stage === 'enquiries' && (
        <button
          onClick={(e) => { e.stopPropagation(); onDead() }}
          className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-opacity hover:opacity-90"
          style={{ backgroundColor: '#3B151522', color: '#EF4444', border: '1px solid #3B1515' }}
          title="Mark as dead"
        >
          <XCircleIcon size={11} />
          Dead
        </button>
      )}
      {onArchive && job.stage === 'qualified_leads' && (
        <button
          onClick={(e) => { e.stopPropagation(); onArchive() }}
          className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-opacity hover:opacity-90"
          style={{ backgroundColor: '#1E252222', color: '#6B7280', border: '1px solid #2A3330' }}
          title="Archive lead"
        >
          <ArchiveIcon size={11} />
          Archive
        </button>
      )}
      {onRevive && job.stage === 'archived' && (
        <button
          onClick={(e) => { e.stopPropagation(); onRevive() }}
          className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-opacity hover:opacity-90"
          style={{ backgroundColor: '#1A2E2222', color: '#10B981', border: '1px solid #10B98133' }}
          title="Revive job"
        >
          <RotateCcwIcon size={11} />
          Revive
        </button>
      )}
      {action && (
        <button
          onClick={(e) => { e.stopPropagation(); onAdvance() }}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: '#B89763' }}
        >
          {action.label}
          <ChevronRightIcon size={11} />
        </button>
      )}
    </span>
  )
}

type SortDir = 'asc' | 'desc'
interface SortState { field: string; dir: SortDir }

const TH = ({ children, width, sortKey, sort, onSort }: {
  children?: React.ReactNode
  width?: string
  sortKey?: string
  sort?: SortState | null
  onSort?: (key: string) => void
}) => (
  <th
    className={`text-left px-3 py-2.5 text-xs font-semibold uppercase tracking-wider whitespace-nowrap${sortKey ? ' cursor-pointer select-none' : ''}`}
    style={{ color: sortKey && sort?.field === sortKey ? '#D1D5DB' : '#6B7280', width }}
    onClick={sortKey && onSort ? () => onSort(sortKey) : undefined}
  >
    <span className="flex items-center gap-1">
      {children}
      {sortKey && sort?.field === sortKey && (
        sort.dir === 'asc' ? <ChevronUpIcon size={10} /> : <ChevronDownIcon size={10} />
      )}
    </span>
  </th>
)

const TD = ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) => (
  <td
    className="px-3 py-3 text-sm"
    style={{ color: '#D1D5DB', borderBottom: '1px solid #252B28' }}
    onClick={onClick}
  >
    {children}
  </td>
)

export default function BoardListView({ board, initialJobs, profiles, enquirySources, closeRates = {}, openJobId }: BoardListViewProps) {
  const [selectedJob, setSelectedJob] = useState<Job | null>(
    () => (openJobId ? initialJobs.find((j) => j.id === openJobId) ?? null : null)
  )
  const [isNewJobOpen, setIsNewJobOpen] = useState(false)
  const [sources, setSources] = useState<EnquirySource[]>(enquirySources)
  const [advancing, setAdvancing] = useState<string | null>(null)
  const [pendingMove, setPendingMove] = useState<{ job: Job; move: StageMove } | null>(null)
  const [sort, setSort] = useState<SortState | null>(null)
  const [filterMinValue, setFilterMinValue] = useState('')
  const [exporting, setExporting] = useState(false)
  const router = useRouter()
  const color = STAGE_COLORS[board]
  const isArchivedBoard = board === 'dead_leads' || board === 'finished'

  const handleSort = (field: string) =>
    setSort((prev) => prev?.field === field ? { field, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { field, dir: 'asc' })

  const displayJobs = useMemo(() => {
    let jobs = [...initialJobs]
    const minVal = filterMinValue !== '' ? parseFloat(filterMinValue) : null
    if (minVal !== null && !isNaN(minVal)) {
      jobs = jobs.filter((j) => {
        const val = j.order_valuation ?? j.quote_total ?? j.rough_budget ?? 0
        return val >= minVal
      })
    }
    if (sort) {
      jobs.sort((a, b) => {
        const va = (a as unknown as Record<string, unknown>)[sort.field]
        const vb = (b as unknown as Record<string, unknown>)[sort.field]
        if (va == null) return 1
        if (vb == null) return -1
        const cmp = typeof va === 'string' && typeof vb === 'string'
          ? va.localeCompare(vb)
          : (va as number) - (vb as number)
        return sort.dir === 'asc' ? cmp : -cmp
      })
    }
    return jobs
  }, [initialJobs, sort, filterMinValue])

  // Advance / Dead / Archive all go through a confirm step first
  const handleConfirmMove = async (lostReason?: string) => {
    if (!pendingMove || advancing) return
    const { job, move } = pendingMove
    setAdvancing(job.id)
    if (move === 'advance') await advanceJobStage(job.id, job.stage)
    else if (move === 'dead') await markJobDead(job.id, lostReason)
    else await archiveQualifiedLead(job.id, lostReason)
    router.refresh()
    setAdvancing(null)
    setPendingMove(null)
  }

  const handleRevive = async (job: Job) => {
    if (advancing) return
    setAdvancing(job.id)
    await reviveJob(job.id)
    router.refresh()
    setAdvancing(null)
  }


  const handleExport = async () => {
    setExporting(true)
    const result = await exportJobsCsv({ board })
    if ('success' in result && result.count > 0) {
      const today = new Date().toISOString().slice(0, 10)
      downloadCsv(result.csv, `${board}-${today}.csv`)
    }
    setExporting(false)
  }

  return (
    <div className="flex flex-col min-h-screen">
      {/* Page header */}
      <header
        className="flex items-center justify-between px-8 py-5 flex-none"
        style={{ borderBottom: '1px solid #252B28' }}
      >
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
          <h1 className="text-xl font-bold text-white">{STAGE_LABELS[board]}</h1>
          <span
            className="text-xs font-bold px-2.5 py-1 rounded-full"
            style={{ backgroundColor: color + '22', color }}
          >
            {initialJobs.length}
          </span>
        </div>
        {board === 'enquiries' && (
          <button
            onClick={() => setIsNewJobOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: '#B89763' }}
          >
            <PlusIcon size={15} />
            New Enquiry
          </button>
        )}
      </header>

      {/* Filter bar */}
      <div className="flex items-center gap-4 px-8 py-3 flex-none" style={{ borderBottom: '1px solid #252B28', backgroundColor: '#161A18' }}>
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#4A5250' }}>Filter</span>
        <div className="flex items-center gap-2">
          <span className="text-xs" style={{ color: '#6B7280' }}>Min value</span>
          <div className="relative flex items-center">
            <span className="absolute left-2.5 text-xs pointer-events-none" style={{ color: '#6B7280' }}>£</span>
            <input
              type="number"
              placeholder="0"
              value={filterMinValue}
              onChange={(e) => setFilterMinValue(e.target.value)}
              className="text-xs rounded-md pl-6 pr-3 py-1.5 w-28 outline-none"
              style={{ backgroundColor: '#252B28', border: '1px solid #2A2F2D', color: '#D1D5DB' }}
            />
          </div>
        </div>
        {(filterMinValue || sort) && (
          <button onClick={() => { setFilterMinValue(''); setSort(null) }} className="text-xs transition-colors hover:text-white" style={{ color: '#6B7280' }}>
            Clear
          </button>
        )}
        <span className="flex items-center gap-3 ml-auto">
          {displayJobs.length !== initialJobs.length && (
            <span className="text-xs" style={{ color: '#6B7280' }}>
              Showing {displayJobs.length} of {initialJobs.length}
            </span>
          )}
          {initialJobs.length > 0 && (
            <button
              onClick={handleExport}
              disabled={exporting}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: '#1E252222', color: '#B89763', border: '1px solid #3A2F22' }}
            >
              <DownloadIcon size={12} />
              {exporting ? 'Exporting...' : 'Export CSV'}
            </button>
          )}
        </span>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-x-auto px-8 py-6">
        {initialJobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: '#252B28' }}>
              <div className="w-4 h-4 rounded-full" style={{ backgroundColor: color }} />
            </div>
            <p className="text-sm font-medium text-white">No items here</p>
            <p className="text-xs mt-1" style={{ color: '#6B7280' }}>
              {board === 'enquiries' ? 'Create a new enquiry to get started.' : 'Items will appear here when advanced to this stage.'}
            </p>
          </div>
        ) : (
          <>
          {displayJobs.length === 0 && (
            <p className="text-sm text-center py-12" style={{ color: '#6B7280' }}>No results match your filter.</p>
          )}
          {displayJobs.length > 0 && (
          <table className="w-full" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
            <thead>
              <tr style={{ backgroundColor: '#1E2422' }}>
                <TH width="120px" sortKey="job_id" sort={sort} onSort={handleSort}>Job ID</TH>
                <TH sortKey="customer_name" sort={sort} onSort={handleSort}>Customer</TH>
                {board === 'enquiries' && <TH>Phone</TH>}
                {board === 'enquiries' && <TH>Source</TH>}
                {board === 'enquiries' && <TH>Assigned</TH>}
                {board === 'qualified_leads' && <TH sortKey="quote_total" sort={sort} onSort={handleSort}>Value</TH>}
                {board === 'qualified_leads' && <TH>Designer</TH>}
                {board === 'qualified_leads' && <TH sortKey="qualified_at" sort={sort} onSort={handleSort}>Qualified</TH>}
                {board === 'qualified_leads' && <TH>Probability</TH>}
                {board === 'order_processing' && <TH sortKey="order_valuation" sort={sort} onSort={handleSort}>Valuation</TH>}
                {board === 'order_processing' && <TH>Deposit</TH>}
                {board === 'order_processing' && <TH sortKey="proposed_install_date" sort={sort} onSort={handleSort}>Install Date</TH>}
                {board === 'order_processing' && <TH sortKey="order_delivery_date" sort={sort} onSort={handleSort}>Delivery Date</TH>}
                {board === 'order_processing' && <TH>Fit Days</TH>}
                {board === 'order_processing' && <TH>Site Dims</TH>}
                {board === 'order_processing' && <TH>Contract</TH>}
                {board === 'order_processing' && <TH>Designer</TH>}
                {board === 'order_processing' && <TH>Project Manager</TH>}
                {board === 'project_management' && <TH sortKey="order_valuation" sort={sort} onSort={handleSort}>Valuation</TH>}
                {board === 'project_management' && <TH sortKey="signed_off_install_date" sort={sort} onSort={handleSort}>Install Date</TH>}
                {board === 'project_management' && <TH>Site Dims</TH>}
                {board === 'project_management' && <TH>Installer</TH>}
                {board === 'project_management' && <TH>Signed Off</TH>}
                {isArchivedBoard && <TH>Source</TH>}
                {isArchivedBoard && <TH sortKey="order_valuation" sort={sort} onSort={handleSort}>Value</TH>}
                {isArchivedBoard && <TH sortKey="created_at" sort={sort} onSort={handleSort}>Date</TH>}
                <TH width="160px"></TH>
              </tr>
            </thead>
            <tbody>
              {displayJobs.map((job) => (
                <tr
                  key={job.id}
                  className="cursor-pointer transition-colors hover:bg-white/2"
                  onClick={() => setSelectedJob(job)}
                  style={{ opacity: advancing === job.id ? 0.5 : 1 }}
                >
                  <TD>
                    <span className="text-xs font-bold" style={{ color: '#B89763' }}>{job.job_id}</span>
                  </TD>
                  <TD>
                    <div>
                      <p className="font-semibold text-white">{job.customer_name}</p>
                      {job.postcode && <p className="text-xs" style={{ color: '#6B7280' }}>{job.postcode}</p>}
                    </div>
                  </TD>

                  {board === 'enquiries' && <TD>{job.phone ?? '—'}</TD>}
                  {board === 'enquiries' && <TD>{job.enquiry_source ?? '—'}</TD>}
                  {board === 'enquiries' && <TD><ProfileCell profileId={job.assigned_to} profiles={profiles} /></TD>}

                  {board === 'qualified_leads' && <TD><span className="font-semibold text-white">{fmt(job.quote_total)}</span></TD>}
                  {board === 'qualified_leads' && <TD><ProfileCell profileId={job.designer_assigned} profiles={profiles} /></TD>}
                  {board === 'qualified_leads' && <TD>{fmtDate(job.qualified_at)}</TD>}
                  {board === 'qualified_leads' && <TD><ProbabilityCell source={job.enquiry_source} closeRates={closeRates} /></TD>}

                  {board === 'order_processing' && <TD><span className="font-semibold text-white">{fmt(job.order_valuation)}</span></TD>}
                  {board === 'order_processing' && <TD>{fmt(job.deposit_amount)}</TD>}
                  {board === 'order_processing' && <TD>{fmtDate(job.proposed_install_date)}</TD>}
                  {board === 'order_processing' && <TD>{fmtDate(job.order_delivery_date)}</TD>}
                  {board === 'order_processing' && <TD>{job.fitting_days ? <span className="text-white font-medium">{job.fitting_days}d</span> : <span style={{ color: '#4A5250' }}>—</span>}</TD>}
                  {board === 'order_processing' && <TD><CheckCell checked={job.site_dimensions_captured} /></TD>}
                  {board === 'order_processing' && <TD><ContractCell sent={job.contract_sent} signed={job.contract_signed} /></TD>}
                  {board === 'order_processing' && <TD><ProfileCell profileId={job.designer_assigned} profiles={profiles} /></TD>}
                  {board === 'order_processing' && <TD><ProfileCell profileId={job.project_manager_assigned} profiles={profiles} /></TD>}

                  {board === 'project_management' && <TD><span className="font-semibold text-white">{fmt(job.order_valuation)}</span></TD>}
                  {board === 'project_management' && <TD>{fmtDate(job.signed_off_install_date)}</TD>}
                  {board === 'project_management' && <TD><CheckCell checked={job.pm_site_dimensions_captured} /></TD>}
                  {board === 'project_management' && <TD><ProfileCell profileId={job.installer_assigned} profiles={profiles} /></TD>}
                  {board === 'project_management' && <TD><CheckCell checked={job.project_signed_off} /></TD>}

                  {isArchivedBoard && <TD>{job.enquiry_source ?? '—'}</TD>}
                  {isArchivedBoard && <TD>{fmt(job.order_valuation ?? job.quote_total)}</TD>}
                  {isArchivedBoard && <TD>{fmtDate(job.dead_at ?? job.signed_off_at ?? job.created_at)}</TD>}

                  <TD>
                    <ActionCell
                      job={job}
                      onAdvance={() => setPendingMove({ job, move: 'advance' })}
                      onDead={board === 'enquiries' ? () => setPendingMove({ job, move: 'dead' }) : undefined}
                      onArchive={board === 'qualified_leads' ? () => setPendingMove({ job, move: 'archive' }) : undefined}
                      onRevive={isArchivedBoard ? () => handleRevive(job) : undefined}
                    />
                  </TD>
                </tr>
              ))}
            </tbody>
          </table>
          )}
          </>
        )}
      </div>

      {pendingMove && (
        <StageConfirmDialog
          job={pendingMove.job}
          move={pendingMove.move}
          busy={advancing === pendingMove.job.id}
          onConfirm={handleConfirmMove}
          onCancel={() => setPendingMove(null)}
        />
      )}

      {selectedJob && (
        <JobDetailPanel
          job={selectedJob}
          profiles={profiles}
          enquirySources={sources}
          onSourceAdded={(s) => setSources((prev) => [...prev, s])}
          onClose={() => setSelectedJob(null)}
          onJobUpdated={() => { setSelectedJob(null); router.refresh() }}
          onDeleted={() => { setSelectedJob(null); router.refresh() }}
        />
      )}

      {isNewJobOpen && (
        <NewJobModal
          profiles={profiles}
          enquirySources={sources}
          onSourceAdded={(s) => setSources((prev) => [...prev, s])}
          onClose={() => setIsNewJobOpen(false)}
          onCreated={() => { setIsNewJobOpen(false); router.refresh() }}
        />
      )}
    </div>
  )
}
