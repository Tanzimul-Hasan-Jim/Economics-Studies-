"use client"

import Link from "next/link"
import { useRef, type PointerEvent } from "react"
import { ArrowDown, ArrowRight, Atom, BookOpen, ChartNoAxesCombined, Globe2, Sparkles } from "lucide-react"

type HeroCourse = {
  id: string
  title: string
  category: string
  level: string
  duration: string
}

type HomeHeroProps = {
  courseCount: number
  lessonCount: number
  courses: HeroCourse[]
}

const particles = Array.from({ length: 28 }, (_, index) => ({
  left: `${(index * 37 + 11) % 97}%`,
  top: `${(index * 61 + 7) % 94}%`,
  width: `${index % 7 === 0 ? 4 : index % 3 === 0 ? 3 : 2}px`,
  height: `${index % 7 === 0 ? 4 : index % 3 === 0 ? 3 : 2}px`,
  animationDelay: `${(index % 9) * -0.8}s`,
  animationDuration: `${8 + (index % 8) * 1.4}s`,
}))

const nodeIcons = [ChartNoAxesCombined, Globe2, Atom]
const nodePositions = ["universe-node--north", "universe-node--east", "universe-node--south"]

export function HomeHero({ courseCount, lessonCount, courses }: HomeHeroProps) {
  const sceneRef = useRef<HTMLDivElement>(null)

  function moveScene(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    const scene = sceneRef.current
    if (!scene) return

    scene.style.setProperty("--glow-x", `${(x + 0.5) * 100}%`)
    scene.style.setProperty("--glow-y", `${(y + 0.5) * 100}%`)
    scene.querySelectorAll<HTMLElement>("[data-depth]").forEach((layer) => {
      const depth = Number(layer.dataset.depth)
      layer.style.setProperty("--depth-x", `${x * depth * 24}px`)
      layer.style.setProperty("--depth-y", `${y * depth * 24}px`)
    })
  }

  function resetScene() {
    const scene = sceneRef.current
    if (!scene) return
    scene.style.setProperty("--glow-x", "50%")
    scene.style.setProperty("--glow-y", "50%")
    scene.querySelectorAll<HTMLElement>("[data-depth]").forEach((layer) => {
      layer.style.setProperty("--depth-x", "0px")
      layer.style.setProperty("--depth-y", "0px")
    })
  }

  function moveMagnetic(event: PointerEvent<HTMLAnchorElement>) {
    if (event.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left - bounds.width / 2) * 0.08
    const y = (event.clientY - bounds.top - bounds.height / 2) * 0.12
    event.currentTarget.style.setProperty("--mag-x", `${x}px`)
    event.currentTarget.style.setProperty("--mag-y", `${y}px`)
  }

  function resetMagnetic(event: PointerEvent<HTMLAnchorElement>) {
    event.currentTarget.style.setProperty("--mag-x", "0px")
    event.currentTarget.style.setProperty("--mag-y", "0px")
  }

  return (
    <section className="home-hero relative isolate overflow-hidden rounded-[2rem] text-white sm:rounded-[2.5rem]">
      <div aria-hidden="true" className="home-hero__backdrop" />
      <div aria-hidden="true" className="home-hero__grain" />
      <div className="home-hero__layout">
        <div className="home-hero__copy">
          <div className="home-hero__eyebrow">
            <span className="home-hero__live-dot" />
            A learning studio for curious minds
          </div>
          <h1 className="home-hero__title">
            See the world
            <br />
            <span>in a new</span> <em>way.</em>
          </h1>
          <p className="home-hero__description">
            Follow the ideas shaping economies, policy, and everyday life. Build the skills to understand what moves the world—and what you can do next.
          </p>
          <div className="home-hero__actions">
            <Link data-ripple href="/courses" className="hero-action hero-action--primary magnetic-link" onPointerMove={moveMagnetic} onPointerLeave={resetMagnetic}>
              <span className="magnetic-link__content">Explore learning paths <ArrowRight aria-hidden="true" size={17} /></span>
            </Link>
            <Link data-ripple href="/dashboard" className="hero-action hero-action--secondary magnetic-link" onPointerMove={moveMagnetic} onPointerLeave={resetMagnetic}>
              <span className="magnetic-link__content">Your learning space</span>
            </Link>
          </div>
          <div className="home-hero__proof">
            <div className="home-hero__stat">
              <span>{courseCount.toString().padStart(2, "0")}</span>
              <small>learning paths</small>
            </div>
            <span className="home-hero__stat-divider" />
            <div className="home-hero__stat">
              <span>{lessonCount.toString().padStart(2, "0")}</span>
              <small>lessons to explore</small>
            </div>
            <div className="home-hero__note">
              <BookOpen aria-hidden="true" size={14} />
              Made for real-world learning
            </div>
          </div>
        </div>

        <div
          ref={sceneRef}
          className="universe-scene"
          onPointerMove={moveScene}
          onPointerLeave={resetScene}
          role="group"
          aria-label="Interactive map of available learning paths"
        >
          <div aria-hidden="true" className="universe-scene__glow" />
          <div aria-hidden="true" className="universe-scene__stars">
            {particles.map((particle, index) => (
              <span key={index} style={particle} />
            ))}
          </div>
          <svg aria-hidden="true" className="universe-scene__connections" viewBox="0 0 600 560" fill="none">
            <defs>
              <linearGradient id="orbitLine" x1="120" y1="140" x2="500" y2="430" gradientUnits="userSpaceOnUse">
                <stop stopColor="#67E8F9" stopOpacity=".08" />
                <stop offset=".52" stopColor="#A5F3FC" stopOpacity=".82" />
                <stop offset="1" stopColor="#A78BFA" stopOpacity=".12" />
              </linearGradient>
            </defs>
            <path className="universe-path universe-path--outer" d="M92 310C102 155 206 74 315 91c118 18 204 98 196 220-7 111-99 176-211 173C182 480 83 428 92 310Z" />
            <path className="universe-path universe-path--inner" d="M152 314c6-93 73-143 151-139 82 4 145 61 143 144-2 74-65 116-143 115-80-1-156-41-151-120Z" />
            <path className="universe-path universe-path--link" d="M291 276 181 157M332 297l143-38M310 344l38 113" />
            <circle className="universe-scene__signal" r="3" fill="#CFFAFE">
              <animateMotion dur="5s" repeatCount="indefinite" path="M92 310C102 155 206 74 315 91c118 18 204 98 196 220-7 111-99 176-211 173C182 480 83 428 92 310Z" />
            </circle>
          </svg>

          <div aria-hidden="true" className="universe-ring universe-ring--one" data-depth=".45" />
          <div aria-hidden="true" className="universe-ring universe-ring--two" data-depth=".7" />
          <div aria-hidden="true" className="universe-ring universe-ring--three" data-depth=".9" />
          <div className="knowledge-core" data-depth="1">
            <div className="knowledge-core__inner">
              <span className="knowledge-core__mark"><Sparkles aria-hidden="true" size={23} /></span>
              <span className="knowledge-core__name">IDEAS</span>
              <span className="knowledge-core__caption">connect here</span>
            </div>
          </div>

          {courses.slice(0, 3).map((course, index) => {
            const Icon = nodeIcons[index]
            return (
              <Link
                data-ripple
                key={course.id}
                href={`/courses/${course.id}`}
                className={`universe-node ${nodePositions[index]}`}
                data-depth={0.45 + index * 0.2}
                aria-label={`Explore ${course.title}`}
              >
                <span className="universe-node__icon"><Icon aria-hidden="true" size={16} /></span>
                <span className="universe-node__copy">
                  <small>{course.category}</small>
                  <strong>{course.title}</strong>
                </span>
                <ArrowRight aria-hidden="true" className="universe-node__arrow" size={14} />
              </Link>
            )
          })}

          <div aria-hidden="true" className="universe-coordinate">
            <span>LEARNING / 01</span>
            <span>19°N&nbsp; 90°E</span>
          </div>
          <Link href="/courses" className="universe-explore">
            <span>Explore the universe</span><ArrowDown aria-hidden="true" size={14} />
          </Link>
        </div>
      </div>
      <div aria-hidden="true" className="home-hero__edge">
        <span>ECONOMICS STUDIES</span><span>LEARN · QUESTION · GROW</span>
      </div>
    </section>
  )
}
