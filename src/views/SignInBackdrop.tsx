import { memo, useEffect, useMemo, useRef } from 'react'

const ROLES = ['Sales Manager', 'Data Analyst', 'Warehouse Associate', 'Product Designer', 'Store Manager', 'Software Engineer', 'Support Agent', 'Logistics Planner', 'Head Chef', 'Electrician', 'Bookkeeper', 'Translator', 'Nurse', 'Truck Driver', 'Barista', 'Quality Inspector', 'Event Coordinator', 'Content Editor', 'Office Manager', 'Recruiter', 'Welder', 'Gardener', 'Receptionist', 'Lab Assistant']
const LEVELS = ['', '', '', 'Junior ', 'Senior ', 'Lead ']
const PLACES = ['Porto', 'Krakow', 'Ghent', 'Bremen', 'Turin', 'Leeds', 'Brno', 'Aarhus', 'Seville', 'Utrecht', 'Remote']
const MODES = ['Onsite', 'Hybrid', 'Full-time', 'Part-time', 'Contract', 'Night shifts']
const LINES = ['A small team that plans its own week.', 'Training provided and paid leave.', 'Weekends on rotation, flexible hours.', 'Two years of experience and a driving licence.', 'Start next month, with a bonus each quarter.', 'No experience needed, English required.']
const COLS = 8, ROWS = 8

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)]

function card() {
  const score = Math.floor(15 + Math.random() * 84)
  return {
    place: `${pick(PLACES)} · ${pick(MODES)}`,
    title: pick(LEVELS) + pick(ROLES),
    text: `${pick(LINES)} ${pick(LINES)}`,
    score,
    tier: [85, 75, 55, 30, 0].findIndex((min) => score >= min),
  }
}

export const SignInBackdrop = memo(function SignInBackdrop() {
  const cards = useMemo(() => Array.from({ length: COLS * ROWS }, card), [])
  const track = useRef<HTMLDivElement>(null)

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
      <div className="sb-board" aria-hidden="true">
        <div className="sb-plane">
          <div className="sb-track" ref={track} onAnimationEnd={(e) => { if (e.target instanceof HTMLElement && e.target.classList.contains('sb-job')) e.target.classList.remove('lit') }}>
            {[...cards, ...cards].map((c, i) => (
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
