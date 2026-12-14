import { normalizeAcademicLevel } from "./academic-level.ts"
import { matchesTopStudentClass, topStudentClasses, type TopStudentClass } from "./course-audience.ts"

type CatalogLanguage = "en" | "bn"

const classLabels: Record<TopStudentClass, Record<CatalogLanguage, string>> = {
  HSC: { en: "HSC", bn: "এইচএসসি" },
  SSC: { en: "SSC", bn: "এসএসসি" },
  Honours: { en: "Honours", bn: "অনার্স" },
  Masters: { en: "Masters", bn: "মাস্টার্স" },
}

function joinLabels(labels: string[], language: CatalogLanguage) {
  if (labels.length < 2) return labels[0] ?? ""
  const conjunction = language === "bn" ? "ও" : "and"
  return `${labels.slice(0, -1).join(", ")} ${conjunction} ${labels.at(-1)}`
}

export function getCourseCatalogMetadata(courses: readonly { studentLevel: string }[], language: CatalogLanguage) {
  const levels = topStudentClasses.filter((className) => courses.some((course) => matchesTopStudentClass(course.studentLevel, className)))
  const labels = levels.map((level) => classLabels[level][language])
  const levelText = joinLabels(labels, language)

  if (language === "bn") {
    return {
      title: levelText ? `${levelText} অর্থনীতি কোর্স | BD Economics` : "বাংলাদেশে অর্থনীতি কোর্স | BD Economics",
      description: levelText
        ? `বাংলাদেশের ${levelText} শিক্ষার্থীদের জন্য প্রকাশিত অর্থনীতি কোর্সের পাঠ, কোর্সের বিবরণ ও ভর্তি-তথ্য দেখুন।`
        : "বাংলাদেশে অর্থনীতি শেখার জন্য প্রকাশিত কোর্স, পাঠ্যক্রম ও ভর্তি-তথ্য দেখুন।",
    }
  }

  return {
    title: levelText ? `${levelText} Economics Courses | BD Economics` : "Economics Courses in Bangladesh | BD Economics",
    description: levelText
      ? `Browse published economics courses for ${levelText} learners in Bangladesh. Review course outlines, lessons and enrollment details.`
      : "Browse published economics courses in Bangladesh, with course outlines, lessons and enrollment details.",
  }
}

export function getBookCatalogMetadata(books: readonly { level: string; pdfUrl?: string }[], language: CatalogLanguage) {
  const levels = topStudentClasses.filter((className) => books.some((book) => normalizeAcademicLevel(book.level) === className.toUpperCase()))
  const labels = levels.map((level) => classLabels[level][language])
  const levelText = joinLabels(labels, language)
  const includesPdf = books.some((book) => Boolean(book.pdfUrl?.trim()))

  if (language === "bn") {
    const resource = includesPdf ? "বই ও PDF নোট" : "বই ও স্টাডি রিসোর্স"
    return {
      title: levelText ? `${levelText} অর্থনীতি ${resource} | BD Economics` : `অর্থনীতি ${resource} | BD Economics`,
      description: levelText
        ? `বাংলাদেশের ${levelText} শিক্ষার্থীদের জন্য প্রকাশিত অর্থনীতি বই${includesPdf ? " ও PDF নোট" : ""} দেখুন; প্রতিটি বইয়ের বিবরণ ও প্রাপ্যতা যাচাই করুন।`
        : `প্রকাশিত অর্থনীতি বই${includesPdf ? " ও PDF নোট" : ""} দেখুন এবং প্রতিটি বইয়ের বিবরণ ও প্রাপ্যতা যাচাই করুন।`,
    }
  }

  const resource = includesPdf ? "Books and PDF Notes" : "Books and Study Resources"
  return {
    title: levelText ? `${levelText} Economics ${resource} | BD Economics` : `Economics ${resource} | BD Economics`,
    description: levelText
      ? `Browse published economics books${includesPdf ? " and PDF notes" : " and study resources"} for ${levelText} learners in Bangladesh. Check each item’s details and availability.`
      : `Browse published economics books${includesPdf ? " and PDF notes" : " and study resources"} in Bangladesh. Check each item’s details and availability.`,
  }
}
