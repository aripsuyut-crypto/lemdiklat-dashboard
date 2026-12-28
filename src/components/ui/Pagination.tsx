interface PaginationProps {
  page: number
  pageCount: number
  onChange: (page: number) => void
}

export function Pagination({ page, pageCount, onChange }: PaginationProps) {
  if (pageCount <= 1) return null
  return (
    <div className="flex items-center justify-between pt-4 text-sm">
      <button
        type="button"
        disabled={page === 0}
        onClick={() => onChange(page - 1)}
        className="btn-outline py-1.5 px-3 text-xs disabled:pointer-events-none disabled:opacity-40"
      >
        Sebelumnya
      </button>
      <span className="text-neutral-500">
        Halaman {page + 1} dari {pageCount}
      </span>
      <button
        type="button"
        disabled={page >= pageCount - 1}
        onClick={() => onChange(page + 1)}
        className="btn-outline py-1.5 px-3 text-xs disabled:pointer-events-none disabled:opacity-40"
      >
        Berikutnya
      </button>
    </div>
  )
}
