import CoursesPage from "./courses/page"
import CoursesSeoLayout from "./courses/layout"

export { generateMetadata } from "./courses/layout"

export default function Home() {
  return (
    <CoursesSeoLayout>
      <CoursesPage />
    </CoursesSeoLayout>
  )
}
