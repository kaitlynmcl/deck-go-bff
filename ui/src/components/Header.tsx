interface Props {
  healthy: boolean | null
  onRefresh: () => void
  refreshing: boolean
}

export function Header({ healthy, onRefresh, refreshing }: Props) {
  return (
    <header className="flex h-14 items-center justify-between border-b border-slate-700/60 bg-space-900 px-6">
      <div className="flex items-center gap-3">
        {/* Icon */}
        <svg
          className="h-6 w-6 text-blue-400"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-30 12 12)" />
          <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(30 12 12)" />
          <circle cx="12" cy="12" r="2" />
        </svg>
        <span className="font-semibold tracking-tight text-white">
          Satellite Pass Tracker
        </span>
        <span className="hidden text-xs text-slate-500 sm:block">
          // deck-go-bff
        </span>
      </div>

      <div className="flex items-center gap-4">
        {/* API health dot */}
        <div className="flex items-center gap-1.5 text-xs">
          <span
            className={`h-2 w-2 rounded-full ${
              healthy === null
                ? 'bg-slate-500'
                : healthy
                ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
                : 'bg-red-500'
            }`}
          />
          <span className="font-mono text-slate-400">
            {healthy === null ? 'connecting…' : healthy ? 'API healthy' : 'API offline'}
          </span>
        </div>

        <button
          onClick={onRefresh}
          disabled={refreshing}
          className="flex items-center gap-1.5 rounded border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-700 disabled:opacity-50"
        >
          <svg
            className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
            <path d="M21 3v5h-5" />
            <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
            <path d="M8 16H3v5" />
          </svg>
          Refresh
        </button>
      </div>
    </header>
  )
}
