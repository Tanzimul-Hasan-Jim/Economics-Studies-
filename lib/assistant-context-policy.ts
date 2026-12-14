export type AssistantContextNeeds = {
  learningPlans: boolean
  assignments: boolean
  announcements: boolean
  books: boolean
  homepage: boolean
  payments: boolean
}

export function getAssistantContextNeeds(messages: Array<{ content: string }>): AssistantContextNeeds {
  const text = messages.map((message) => message.content).join("\n").toLocaleLowerCase()
  return {
    learningPlans: /course|lesson|curriculum|syllabus|week|topic|class schedule|live class|কোর্স|পাঠ|সিলেবাস|রুটিন|ক্লাস|লাইভ|বিষয়|বিষয়/.test(text),
    assignments: /assignment|homework|deadline|submission|grade|অ্যাসাইনমেন্ট|জমা|ডেডলাইন|নম্বর|ফিডব্যাক/.test(text),
    announcements: /announcement|notice|update|news|ঘোষণা|নোটিশ|আপডেট|খবর/.test(text),
    books: /book|বই|বুক/.test(text),
    homepage: /homepage|home page|about us|about the platform|bd economics|economics studies|youtube|channel|facebook|community|instructor|teacher|educator|আমাদের সম্পর্কে|হোমপেজ|প্রতিষ্ঠান সম্পর্কে|ইকোনমিক্স স্টাডিজ|ইউটিউব|চ্যানেল|শিক্ষক|শিক্ষকমণ্ডলী|ফেসবুক|কমিউনিটি/.test(text),
    payments: /payment|\bpay\b|fees?|tuition|trxid|transaction|bkash|nagad|how much|(?:course|book|class|enrollment) prices?|price of (?:the )?(?:course|book)|what(?:'s| is) (?:the )?price|টাকা|পেমেন্ট|ফি|মূল্য|দাম|বিকাশ|নগদ/.test(text),
  }
}
