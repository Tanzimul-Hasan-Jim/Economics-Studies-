export function BookListingInfo({ title, price, language }: { title: string; price: number; language: "en" | "bn" }) {
  const formattedPrice = new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-BD").format(price)
  return (
    <div data-testid="book-listing-info" className="mx-auto mt-2 flex w-full max-w-[290px] min-w-0 items-start justify-between gap-2 px-0.5">
      <h3 className="min-w-0 flex-1 break-words font-serif text-sm font-bold leading-snug text-[#0B1929] [overflow-wrap:anywhere] dark:text-[#F8F7F4] sm:text-base">
        {title}
      </h3>
      <p className="shrink-0 whitespace-nowrap text-sm font-black text-[#A77B18] dark:text-[#D4AF57]">
        ৳{formattedPrice}
      </p>
    </div>
  )
}
