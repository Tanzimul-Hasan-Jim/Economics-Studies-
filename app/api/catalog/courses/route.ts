import { NextResponse } from "next/server"

import { getPublicCourses } from "@/lib/course-store"
import { getCourseEnrollmentCounts } from "@/lib/learning"
import { orderCoursesByFeaturedPosition } from "@/lib/course-order"
import { getCatalogPage, parseCatalogPage } from "@/lib/catalog-pagination"
import { matchesTopStudentClass, sortStudentLevels, topStudentClasses } from "@/lib/course-audience"
import { omitKeys } from "@/lib/utils"

export const dynamic = "force-dynamic"

const courseSorts = new Set(["recommended", "popular", "rating", "price-low"])

export async function GET(request: Request) {
  const url = new URL(request.url)
  const { offset, limit } = parseCatalogPage(url.searchParams)
  const query = url.searchParams.get("q")?.trim().slice(0, 160).toLocaleLowerCase() ?? ""
  const category = url.searchParams.get("category") ?? "All"
  const studentLevel = url.searchParams.get("studentLevel") ?? "All"
  const level = url.searchParams.get("level") ?? "All"
  const selectedClassValue = url.searchParams.get("class") ?? ""
  const selectedClass = topStudentClasses.find((item) => item === selectedClassValue) ?? null
  const requestedSort = url.searchParams.get("sort") ?? "recommended"
  const sort = courseSorts.has(requestedSort) ? requestedSort : "recommended"

  const allCourses = await getPublicCourses()
  const classCounts = Object.fromEntries(topStudentClasses.map((name) => [
    name,
    allCourses.filter((course) => matchesTopStudentClass(course.studentLevel, name)).length,
  ]))
  const categories = [...new Map(allCourses.map((course) => [course.category, {
    value: course.category,
    localized: course.localized?.category,
  }])).values()]
  const studentLevels = sortStudentLevels(allCourses.map((course) => course.studentLevel))

  const filtered = allCourses.filter((course) => {
    if (selectedClass && !matchesTopStudentClass(course.studentLevel, selectedClass)) return false
    if (studentLevel !== "All" && course.studentLevel !== studentLevel) return false
    if (category !== "All" && course.category !== category) return false
    if (level !== "All" && course.level !== level) return false
    if (!query) return true
    return [
      course.title, course.description, course.shortDescription, course.category, course.studentLevel, course.level,
      course.localized?.title?.en, course.localized?.title?.bn,
      course.localized?.description?.en, course.localized?.description?.bn,
      course.localized?.category?.en, course.localized?.category?.bn,
    ].some((value) => value?.toLocaleLowerCase().includes(query))
  })

  const allMatchingCounts = sort === "popular" && filtered.length
    ? await getCourseEnrollmentCounts(filtered.map((course) => course.id))
    : new Map<string, number>()
  const sorted = orderCoursesByFeaturedPosition(filtered, (a, b) => {
    if (sort === "popular") return (allMatchingCounts.get(b.id) ?? 0) - (allMatchingCounts.get(a.id) ?? 0)
    if (sort === "rating") return b.rating - a.rating
    if (sort === "price-low") return a.finalPrice - b.finalPrice
    return 0
  })
  const page = getCatalogPage(sorted, offset, limit)
  const pageCounts = sort === "popular"
    ? allMatchingCounts
    : page.items.length ? await getCourseEnrollmentCounts(page.items.map((course) => course.id)) : new Map<string, number>()

  return NextResponse.json({
    ...page,
    items: page.items.map((course) => ({
      ...omitKeys(course, ["content", "whatsappGroupUrl", "ownerId"]),
      students: pageCounts.get(course.id) ?? 0,
    })),
    totalCourses: allCourses.length,
    classCounts,
    categories,
    studentLevels,
  })
}
