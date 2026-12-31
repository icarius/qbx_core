import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { CreateCharacterForm } from './components/CreateCharacterForm'
import { useNuiEvent, isEnvBrowser } from './nui'
import * as api from './api'
import type { CharacterCard, OpenMulticharData } from './types'

const money = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const formatMoney = (value: number) => `${money.format(value ?? 0)} $`
const pad = (n: number) => String(n).padStart(2, '0')

const hasGang = (c: CharacterCard) =>
  !!c.gangGradeName && c.gangGradeName.toLowerCase() !== 'none' && c.gangLabel.toLowerCase() !== 'no gang'
const jobLine = (c: CharacterCard) => (c.jobGradeName ? `${c.jobLabel} · ${c.jobGradeName}` : c.jobLabel)

function App() {
  const [data, setData] = useState<OpenMulticharData | null>(null)
  const [selected, setSelected] = useState(0)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const isOpen = data !== null

  useNuiEvent<OpenMulticharData>('openMultichar', (payload) => {
    // One entry per slot, whatever the game sent (an empty Lua table arrives as {}, not []).
    const sent = (payload.characters ?? []) as (CharacterCard | false)[]
    const characters = Array.from({ length: payload.config.amount }, (_, i) => sent[i] || null)
    setData({ ...payload, characters })
    // client/character.lua already previews the first character (or a random ped when there is none)
    setSelected(0)
    setBusy(false)
    setConfirmDelete(false)
  })

  useNuiEvent('closeMultichar', () => {
    setData(null)
    setConfirmDelete(false)
  })

  useEffect(() => {
    if (isEnvBrowser()) import('./mock').then((m) => m.mockBoot())
  }, [])

  // focus the first slot when the panel opens, so the arrows work straight away
  useEffect(() => {
    if (isOpen) listRef.current?.querySelector<HTMLButtonElement>('.slot')?.focus()
  }, [isOpen])

  if (!data) return null

  const { characters, locale, config } = data
  const character = characters[selected]
  const used = characters.filter(Boolean).length

  function select(index: number) {
    if (busy || index === selected) return
    setSelected(index)
    setConfirmDelete(false)
    api.previewCharacter(characters[index]?.citizenid ?? undefined)
  }

  async function play() {
    if (!character || busy) return
    setBusy(true)
    await api.playCharacter(character.citizenid)
    // the screen fades out and closeMultichar unmounts the panel
  }

  async function remove() {
    if (!character || busy) return
    setBusy(true)
    try {
      // on success client/character.lua opens the selection again with a fresh list
      const { success } = await api.deleteCharacter(character.citizenid)
      if (success && data) {
        const next = [...characters]
        next[selected] = null
        setData({ ...data, characters: next })
      }
    } finally {
      setBusy(false)
      setConfirmDelete(false)
    }
  }

  // Up and down walk the slots like the pause menu entries, Enter plays the chosen character
  const onListKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = (selected + (event.key === 'ArrowDown' ? 1 : -1) + characters.length) % characters.length
      select(next)
      listRef.current?.querySelectorAll<HTMLButtonElement>('.slot')[next]?.focus()
    } else if (event.key === 'Enter' && character) {
      event.preventDefault()
      play()
    }
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && confirmDelete) {
      event.preventDefault()
      setConfirmDelete(false)
    }
  }

  return (
    <div className="multichar" onKeyDown={onKeyDown}>
      <section className="stage" aria-label="Aperçu du personnage">
        {character && (
          <div className="caption">
            <div className="kicker">Personnage {selected + 1}</div>
            <h1>
              {character.firstname} {character.lastname}
            </h1>
            <p>{jobLine(character)}</p>
          </div>
        )}
      </section>

      <aside aria-label={locale.multicharTitle}>
        <div className="brand">
          <div className="kicker">Ville de Los Santos</div>
          <h2>Personnages</h2>
          <div className="count">
            {used} sur {config.amount}
          </div>
        </div>

        <div ref={listRef} onKeyDown={onListKeyDown}>
          {characters.map((c, i) => (
            <button
              key={c?.citizenid ?? `empty-${i}`}
              className={`slot${c ? '' : ' empty'}`}
              aria-current={i === selected}
              onClick={() => select(i)}
              disabled={busy && i !== selected}
            >
              <span className="idx">{pad(i + 1)}</span>
              {c ? (
                <span>
                  {c.firstname} {c.lastname}
                  <small>
                    {c.jobLabel} · {formatMoney(c.bank)} en banque
                  </small>
                </span>
              ) : (
                <>
                  <span>Emplacement libre</span>
                  <span className="plus" aria-hidden="true">
                    +
                  </span>
                </>
              )}
            </button>
          ))}
        </div>

        {character ? (
          <div className="card">
            <dl>
              <dt>Liquide</dt>
              <dd>{formatMoney(character.cash)}</dd>
              <dt>Banque</dt>
              <dd>{formatMoney(character.bank)}</dd>
            </dl>
            <hr />
            <dl>
              <dt>Métier</dt>
              <dd>{jobLine(character)}</dd>
              <dt>Gang</dt>
              <dd className={hasGang(character) ? '' : 'none'}>
                {hasGang(character) ? `${character.gangLabel} · ${character.gangGradeName}` : 'Aucun'}
              </dd>
              <dt>Né le</dt>
              <dd>{character.birthdate}</dd>
              <dt>{locale.nationality}</dt>
              <dd>{character.nationality}</dd>
              <dt>Téléphone</dt>
              <dd>{character.phoneNumber}</dd>
              <dt>Citoyen</dt>
              <dd>{character.citizenid}</dd>
            </dl>
            <div className="actions">
              <button className="btn primary" onClick={play} disabled={busy}>
                {locale.play}
              </button>
              {config.enableDeleteButton && (
                <button className="btn danger" onClick={() => setConfirmDelete(true)} disabled={busy}>
                  Supprimer
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="card">
            <CreateCharacterForm key={selected} cid={selected + 1} config={config} locale={locale} />
          </div>
        )}

        <div className="foot">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> choisir
          </span>
          <span>
            <kbd>Entrée</kbd> jouer
          </span>
        </div>
      </aside>

      {confirmDelete && character && (
        <div className="confirm" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <div className="card">
            <h3 id="confirm-title">
              Supprimer {character.firstname} {character.lastname} ?
            </h3>
            <p>Ce personnage et tout ce qu'il possède sont supprimés. Ce n'est pas réversible.</p>
            <div className="actions">
              <button className="btn" onClick={() => setConfirmDelete(false)} disabled={busy} autoFocus>
                Annuler
              </button>
              <button className="btn danger wide" onClick={remove} disabled={busy}>
                Supprimer définitivement
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
