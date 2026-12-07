'use client'

import { useRef, useState } from 'react'
import { useMutation } from 'convex/react'
import { Check, Copy, Crown, Settings, UserX, X } from 'lucide-react'
import { api } from '../convex/_generated/api'

type Participant = { id: string; name: string }
type TableSettingsProps = {
  code: string
  hostId: string
  playerId: string
  players: Participant[]
  spectators?: Participant[]
  canKickPlayers: boolean
  variant: 'table' | 'panel'
}

export function TableSettings({ code, hostId, playerId, players, spectators = [], canKickPlayers, variant }: TableSettingsProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [copied, setCopied] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const kickPlayer = useMutation(api.rooms.kickPlayer)
  const isHost = hostId === playerId

  async function copyInvite() {
    setError('')
    try {
      await navigator.clipboard.writeText(`${window.location.origin}?room=${code}`)
      setCopied(true)
    } catch {
      setError('Impossible de copier le lien. Vous pouvez partager le code de la salle.')
    }
  }

  async function kick(targetId: string) {
    setError('')
    setBusy(true)
    try {
      await kickPlayer({ code, playerId, targetId })
      setPendingId(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible d’exclure ce participant.')
    } finally {
      setBusy(false)
    }
  }

  function participantRow(participant: Participant, spectator: boolean) {
    const canKick = isHost && participant.id !== playerId && (spectator || canKickPlayers)
    return <li className="table-settings-player" key={participant.id}>
      <span className="table-settings-player-name">{participant.name}{participant.id === playerId && <small>Vous</small>}{participant.id === hostId && <small><Crown size={12}/> Hôte</small>}</span>
      {canKick && (pendingId === participant.id
        ? <span className="table-settings-confirm"><span>Exclure ?</span><button type="button" disabled={busy} onClick={() => void kick(participant.id)}>Confirmer</button><button type="button" disabled={busy} onClick={() => setPendingId(null)}>Annuler</button></span>
        : <button type="button" className="table-settings-kick" disabled={busy} onClick={() => setPendingId(participant.id)} aria-label={`Exclure ${participant.name}`}><UserX size={15}/> Exclure</button>)}
    </li>
  }

  return <>
    <button type="button" className={variant === 'table' ? 'table-fullscreen-button table-settings-button' : 'table-settings-panel-button'} onClick={() => { setCopied(false); setError(''); setPendingId(null); dialogRef.current?.showModal() }} aria-label="Gérer la salle" title="Gérer la salle"><Settings size={18}/>{variant === 'panel' && <span>Gérer la salle</span>}</button>
    <dialog ref={dialogRef} className="table-settings-dialog" aria-labelledby="table-settings-title">
      <div className="table-settings-heading">
        <div><span className="table-settings-kicker">LA BANDE</span><h2 id="table-settings-title">Gérer la salle</h2></div>
        <button type="button" className="table-settings-close" onClick={() => dialogRef.current?.close()} aria-label="Fermer les paramètres"><X size={18}/></button>
      </div>
      <div className="table-settings-invite"><div><span>CODE DE LA SALLE</span><strong>{code}</strong></div><button type="button" onClick={() => void copyInvite()}>{copied ? <Check size={15}/> : <Copy size={15}/>} {copied ? 'Lien copié' : 'Copier le lien'}</button></div>
      <div className="table-settings-list-heading"><strong>Joueurs</strong><span>{players.length} / 6</span></div>
      <ul className="table-settings-list">{players.map((player) => participantRow(player, false))}</ul>
      {spectators.length > 0 && <><div className="table-settings-list-heading"><strong>Spectateurs</strong><span>{spectators.length}</span></div><ul className="table-settings-list">{spectators.map((spectator) => participantRow(spectator, true))}</ul></>}
      {isHost && !canKickPlayers && <p className="table-settings-hint">Les joueurs peuvent être exclus entre deux casses.</p>}
      {!isHost && <p className="table-settings-hint">Seul l’hôte peut exclure un participant.</p>}
      {error && <p className="table-settings-error" role="alert">{error}</p>}
    </dialog>
  </>
}
