export function BookListingInfo({ title, price, language }: { title: string; price: number; language: "en" | "bn" }) {
  const formattedPrice = new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-BD").format(price)
  return (
    <div data-testid="book-listing-info" className="mx-auto mt-1.5 flex w-full max-w-[220px] min-w-0 flex-col items-start gap-0.5 px-0.5">
      <h3 className="w-full min-w-0 break-words font-serif text-sm font-bold leading-snug text-[#0B1929] [overflow-wrap:anywhere] dark:text-[#F8F7F4] sm:text-base">
        {title}
      </h3>
      <p className="whitespace-nowrap text-sm font-black leading-tight text-[#A77B18] dark:text-[#D4AF57]">
        ৳{formattedPrice}
      </p>
    </div>
  )
}
