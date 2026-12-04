import { useState } from 'react'
import type { MulticharConfig, MulticharLocale } from '../types'
import { Button } from './ui'
import * as api from '../api'
import './Multichar.css'

// Mirrors capString in client/character.lua so the preview matches what gets saved.
function capitalize(value: string) {
  return value.trim().replace(/(\w)([\w']*)/g, (_, first: string, rest: string) => first.toUpperCase() + rest.toLowerCase())
}

function formatDate(iso: string, format: string) {
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return iso
  return format.replace('YYYY', y).replace('MM', m).replace('DD', d)
}

export function CreateCharacterForm({
  cid,
  config,
  locale,
  onBack,
  onCreated,
}: {
  cid: number
  config: MulticharConfig
  locale: MulticharLocale
  onBack: () => void
  onCreated: () => void
}) {
  const [firstname, setFirstname] = useState('')
  const [lastname, setLastname] = useState('')
  const [nationality, setNationality] = useState(config.limitNationalities ? config.nationalities[0] ?? '' : '')
  const [gender, setGender] = useState(0)
  const [birthdate, setBirthdate] = useState(config.dateMax ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canSubmit = firstname.trim() && lastname.trim() && nationality.trim() && birthdate
  const previewFirst = capitalize(firstname)
  const previewLast = capitalize(lastname)
  const initials = `${previewFirst[0] ?? ''}${previewLast[0] ?? ''}`

  async function handleSubmit() {
    setBusy(true)
    setError(null)
    try {
      const { success, error: err } = await api.createCharacter(cid, {
        firstname: firstname.trim(),
        lastname: lastname.trim(),
        nationality: nationality.trim(),
        gender,
        birthdate,
      })
      if (success) onCreated()
      else setError(err ?? locale.noMatchCharacterRegistration)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="char-create"
      onSubmit={(e) => {
        e.preventDefault()
        if (canSubmit && !busy) handleSubmit()
      }}
    >
      <div className="create-head">
        <button type="button" className="icon-btn char-detail-back" onClick={onBack} disabled={busy} aria-label="Back">
          ←
        </button>
        <div>
          <span className="create-eyebrow">{locale.newCharacter.replace('%s', String(cid))}</span>
          <h3>{locale.characterRegistrationTitle}</h3>
        </div>
      </div>

      <div className="id-card" aria-live="polite">
        <div className={`id-avatar ${initials ? '' : 'is-empty'}`}>{initials || '?'}</div>
        <div className="id-main">
          <div className={`id-name ${previewFirst || previewLast ? '' : 'is-placeholder'}`}>
            {previewFirst || previewLast ? `${previewFirst} ${previewLast}`.trim() : `${locale.firstName} ${locale.lastName}`}
          </div>
          <div className="id-meta">
            <span>{capitalize(nationality) || locale.nationality}</span>
            <span>{birthdate ? formatDate(birthdate, config.dateFormat) : locale.birthDate}</span>
            <span>{gender === 0 ? locale.charMale : locale.charFemale}</span>
          </div>
        </div>
      </div>

      <div className="create-grid">
        <label className="field">
          <span>{locale.firstName}</span>
          <input className="text-input" value={firstname} onChange={(e) => setFirstname(e.target.value)} maxLength={50} autoFocus />
        </label>
        <label className="field">
          <span>{locale.lastName}</span>
          <input className="text-input" value={lastname} onChange={(e) => setLastname(e.target.value)} maxLength={50} />
        </label>
      </div>

      <div className="field">
        <span>{locale.gender}</span>
        <div className="segmented" role="radiogroup" aria-label={locale.gender}>
          {[locale.charMale, locale.charFemale].map((label, value) => (
            <button
              type="button"
              key={value}
              role="radio"
              aria-checked={gender === value}
              className={gender === value ? 'is-active' : ''}
              onClick={() => setGender(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="create-grid">
        <label className="field">
          <span>{locale.nationality}</span>
          {config.limitNationalities ? (
            <select className="text-input" value={nationality} onChange={(e) => setNationality(e.target.value)}>
              {config.nationalities.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          ) : (
            <input className="text-input" value={nationality} onChange={(e) => setNationality(e.target.value)} maxLength={50} />
          )}
        </label>
        <label className="field">
          <span>{locale.birthDate}</span>
          {/* Native date input needs ISO (YYYY-MM-DD) for min/max/value. */}
          <input
            type="date"
            className="text-input"
            value={birthdate}
            min={config.dateMin}
            max={config.dateMax}
            onChange={(e) => setBirthdate(e.target.value)}
          />
        </label>
      </div>

      {error && <p className="char-create-error">{error}</p>}

      <Button type="submit" variant="primary" className="create-submit" disabled={!canSubmit || busy}>
        {busy ? '…' : 'Créer le personnage'}
      </Button>
    </form>
  )
}
