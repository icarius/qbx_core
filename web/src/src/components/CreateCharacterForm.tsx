import { useState } from 'react'
import type { MulticharConfig, MulticharLocale } from '../types'
import * as api from '../api'

export function CreateCharacterForm({ cid, config, locale }: { cid: number; config: MulticharConfig; locale: MulticharLocale }) {
  const [firstname, setFirstname] = useState('')
  const [lastname, setLastname] = useState('')
  const [nationality, setNationality] = useState(config.limitNationalities ? (config.nationalities[0] ?? '') : '')
  const [gender, setGender] = useState(0)
  const [birthdate, setBirthdate] = useState(config.dateMax ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canSubmit = firstname.trim() && lastname.trim() && nationality.trim() && birthdate

  async function handleSubmit() {
    setBusy(true)
    setError(null)
    try {
      // client/character.lua checks the names, then closes the panel once the server created the character;
      // the housing choice and the appearance editor follow
      const { success, error: err } = await api.createCharacter(cid, {
        firstname: firstname.trim(),
        lastname: lastname.trim(),
        nationality: nationality.trim(),
        gender,
        birthdate,
      })
      if (!success) setError(err ?? locale.noMatchCharacterRegistration)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (canSubmit && !busy) handleSubmit()
      }}
    >
      <div className="two">
        <div>
          <label htmlFor="cc-first">{locale.firstName}</label>
          <input id="cc-first" value={firstname} onChange={(e) => setFirstname(e.target.value)} maxLength={50} />
        </div>
        <div>
          <label htmlFor="cc-last">{locale.lastName}</label>
          <input id="cc-last" value={lastname} onChange={(e) => setLastname(e.target.value)} maxLength={50} />
        </div>
      </div>

      <div className="two">
        <div>
          <label htmlFor="cc-birth">{locale.birthDate}</label>
          {/* the native date input needs ISO (YYYY-MM-DD) for min, max and value */}
          <input id="cc-birth" type="date" value={birthdate} min={config.dateMin} max={config.dateMax} onChange={(e) => setBirthdate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="cc-nat">{locale.nationality}</label>
          {config.limitNationalities ? (
            <select id="cc-nat" value={nationality} onChange={(e) => setNationality(e.target.value)}>
              {config.nationalities.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          ) : (
            <input id="cc-nat" value={nationality} onChange={(e) => setNationality(e.target.value)} maxLength={50} />
          )}
        </div>
      </div>

      <div>
        <span className="field-label" id="cc-gender">
          {locale.gender}
        </span>
        <div className="seg" role="radiogroup" aria-labelledby="cc-gender">
          {[locale.charMale, locale.charFemale].map((label, value) => (
            <button type="button" key={value} role="radio" aria-checked={gender === value} onClick={() => setGender(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="actions">
        <button type="submit" className="btn primary" disabled={!canSubmit || busy}>
          {busy ? '…' : 'Créer et choisir un logement'}
        </button>
      </div>
    </form>
  )
}
