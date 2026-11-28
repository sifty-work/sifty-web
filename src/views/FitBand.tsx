import { Band } from '../api/client.ts'
import { FitFacts, FitScore } from './BandTiles.tsx'

export function FitBand({ band, published, publishedAt }: { band: Band, published: string, publishedAt?: string }) {
  const never = band.tiles.filter((tile) => tile.bucket === 'never')
  const requirements = band.requirementsText && band.requirementsText !== band.text ? band.requirementsText : ''
  const reasons = [band.score === null ? band.text : '', requirements].filter(Boolean)

  return (
    <section aria-label="Fit">
      {never.length > 0 && (
        <div className="band-never" role="alert">
          <strong>Never</strong>
          <ul>
            {never.map((tile) => (
              <li key={tile.name}>{tile.name}: {tile.line}</li>
            ))}
          </ul>
        </div>
      )}
      {band.score !== null && <FitScore score={band.score} />}
      {reasons.map((text) => <p key={text} className="ov-reason">{text}</p>)}
      <FitFacts tiles={band.tiles} published={published} publishedAt={publishedAt} />
    </section>
  )
}
