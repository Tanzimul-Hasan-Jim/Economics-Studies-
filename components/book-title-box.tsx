export function BookTitleBox({ title, className = "" }: { title: string; className?: string }) {
  return (
    <div className={`flex min-h-12 items-center rounded-lg border border-slate-200/70 border-l-[3px] border-l-[#D4AF57] bg-[#f8f7f4] px-2.5 py-1.5 dark:border-slate-700 dark:border-l-[#D4AF57] dark:bg-[#172538] ${className}`}>
      <h3 className="w-full break-words font-serif text-[0.94rem] font-bold leading-snug text-[#0B1929] [overflow-wrap:anywhere] dark:text-[#F8F7F4] sm:text-base">{title}</h3>
    </div>
  )
}
