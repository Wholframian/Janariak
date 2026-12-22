import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { restorePush } from './push'

export const pushHealthKey = ['push-health']

/** Comprueba los avisos al abrir la app y al volver a ella (una vez por hora, o siempre si algo falla). */
export function usePushHealth() {
  const userId = useAuth().session?.user.id
  return useQuery({
    queryKey: [...pushHealthKey, userId],
    queryFn: () => restorePush(userId!),
    enabled: !!userId,
    staleTime: (q) => (q.state.data === 'ok' ? 60 * 60_000 : 0),
    refetchOnWindowFocus: true,
  })
}
