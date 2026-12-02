import { memo, useEffect, useMemo, useRef } from 'react'
import { fitTier } from './format.ts'

const ROLES = ['Sales Manager', 'Data Analyst', 'Warehouse Associate', 'Product Designer', 'Store Manager', 'Software Engineer', 'Support Agent', 'Logistics Planner', 'Head Chef', 'Electrician', 'Bookkeeper', 'Translator', 'Nurse', 'Truck Driver', 'Barista', 'Quality Inspector', 'Event Coordinator', 'Content Editor', 'Office Manager', 'Recruiter', 'Welder', 'Gardener', 'Receptionist', 'Lab Assistant']
const LEVELS = ['', '', '', 'Junior ', 'Senior ', 'Lead ']
const PLACES = ['Porto', 'Krakow', 'Ghent', 'Bremen', 'Turin', 'Leeds', 'Brno', 'Aarhus', 'Seville', 'Utrecht', 'Remote']
const MODES = ['Onsite', 'Hybrid', 'Full-time', 'Part-time', 'Contract', 'Night shifts']
const LINES = ['A small team that plans its own week.', 'Training provided and paid leave.', 'Weekends on rotation, flexible hours.', 'Two years of experience and a driving licence.', 'Start next month, with a bonus each quarter.', 'No experience needed, English required.']
const COLS = 16, ROWS = 8, COPIES = 3

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)]

function card() {
  const score = Math.floor(15 + Math.random() * 84)
  return {
    place: `${pick(PLACES)} · ${pick(MODES)}`,
    title: pick(LEVELS) + pick(ROLES),
    text: `${pick(LINES)} ${pick(LINES)}`,
    score,
    tier: fitTier(score),
  }
}

export const SignInBackdrop = memo(function SignInBackdrop() {
  const cards = useMemo(() => Array.from({ length: COLS * ROWS }, card), [])
  const track = useRef<HTMLDivElement>(null)
  const board = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fit = () => { if (board.current) board.current.style.zoom = String(Math.max(1, innerWidth / 1920, innerHeight / 1080)) }
    fit()
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timer = 0
    const light = () => {
      const good = track.current?.querySelectorAll('.sb-job.good:not(.lit)') ?? []
      for (let i = 2 + Math.floor(Math.random() * 3); i > 0 && good.length > 0; i--) {
        good[Math.floor(Math.random() * good.length)].classList.add('lit')
      }
      timer = window.setTimeout(light, 350 + Math.random() * 700)
    }
    timer = window.setTimeout(light, 1200)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <>
      <div className="sb-board" ref={board} aria-hidden="true">
        <div className="sb-plane">
          <div className="sb-track" ref={track} onAnimationEnd={(e) => { if (e.target instanceof HTMLElement && e.target.classList.contains('sb-job')) e.target.classList.remove('lit') }}>
            {Array.from({ length: COPIES }, () => cards).flat().map((c, i) => (
              <div key={i} className={c.score >= 70 ? 'sb-job good' : 'sb-job'}>
                <span className="sb-pick">✓ Selected</span>
                <span className="sb-place">{c.place}</span>
                <span className="sb-title">{c.title}</span>
                <span className="sb-text">{c.text}</span>
                <span className={`sb-score sb-tier${c.tier}`}>{c.score}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="sb-veil" aria-hidden="true" />
    </>
  )
})
