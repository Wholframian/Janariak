import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { FullScreenSpinner } from '@/components/FullScreenSpinner'
import { acceptInvite } from './api'

export function InvitePage() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    acceptInvite(code)
      .then(() => {
        qc.invalidateQueries()
        navigate('/', { replace: true })
      })
      .catch((e: Error) =>
        setError(e.message.includes('no válida') ? 'Esta invitación no es válida, ya se usó o ha caducado.' : e.message),
      )
  }, [code, navigate, qc])

  if (!error) return <FullScreenSpinner />
  return (
    <div className="mt-12 flex flex-col items-center gap-4 text-center">
      <p className="text-4xl">🔗</p>
      <p className="font-semibold">{error}</p>
      <p className="text-sm text-stone-600">Pide a quien te invitó que te envíe un enlace nuevo.</p>
      <Link to="/" className="font-semibold text-brand-700 underline">
        Ir a mis listas
      </Link>
    </div>
  )
}
