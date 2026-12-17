import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { addDays, isDue, type Day, type Repeat } from './recurrence'

export interface Chore extends Repeat {
  id: string
  household_id: string
  title: string
  emoji: string
  points: number
  assignee_id: string | null
  type_id: string | null
}

export interface Completion {
  id: string
  chore_id: string
  member_id: string
  done_on: Day
  points: number
}

export interface Reward {
  id: string
  title: string
  emoji: string
  cost: number
}

export interface Redemption {
  id: string
  member_id: string
  title: string
  cost: number
  created_at: string
}

export interface Points {
  member_id: string
  earned: number
  spent: number
}

/** Para las rachas y las tareas de "una vez" basta con mirar unas semanas atrás. */
export const HISTORY_DAYS = 60

export const useChores = (householdId: string | undefined) =>
  useQuery({
    queryKey: ['chores', householdId],
    enabled: !!householdId,
    queryFn: async (): Promise<Chore[]> => {
      const { data, error } = await supabase
        .from('chores')
        .select('id, household_id, title, emoji, points, assignee_id, type_id, repeat_kind, weekdays, every_n_days, start_date')
        .eq('household_id', householdId!)
        .eq('archived', false)
        .order('created_at')
      if (error) throw error
      return data as Chore[]
    },
  })

export const useCompletions = (householdId: string | undefined, today: Day) =>
  useQuery({
    queryKey: ['chore-completions', householdId, today],
    enabled: !!householdId,
    queryFn: async (): Promise<Completion[]> => {
      const { data, error } = await supabase
        .from('chore_completions')
        .select('id, chore_id, member_id, done_on, points')
        .eq('household_id', householdId!)
        .gte('done_on', addDays(today, -HISTORY_DAYS))
        .lte('done_on', addDays(today, 7))
      if (error) throw error
      return data as Completion[]
    },
  })

export const usePoints = (householdId: string | undefined) =>
  useQuery({
    queryKey: ['family-points', householdId],
    enabled: !!householdId,
    queryFn: async (): Promise<Points[]> => {
      const { data, error } = await supabase
        .from('family_points')
        .select('member_id, earned, spent')
        .eq('household_id', householdId!)
      if (error) throw error
      return data as Points[]
    },
  })

export const useRewards = (householdId: string | undefined) =>
  useQuery({
    queryKey: ['rewards', householdId],
    enabled: !!householdId,
    queryFn: async () => {
      const [rewards, redemptions] = await Promise.all([
        supabase.from('rewards').select('id, title, emoji, cost').eq('household_id', householdId!).eq('archived', false).order('cost'),
        supabase
          .from('reward_redemptions')
          .select('id, member_id, title, cost, created_at')
          .eq('household_id', householdId!)
          .order('created_at', { ascending: false })
          .limit(10),
      ])
      if (rewards.error) throw rewards.error
      if (redemptions.error) throw redemptions.error
      return { rewards: rewards.data as Reward[], redemptions: redemptions.data as Redemption[] }
    },
  })

/** ¿Toca la tarea ese día? Para las de "una vez" mira si ya se hizo antes. */
export function choreIsDue(chore: Chore, day: Day, completions: Completion[]) {
  const doneBefore = chore.repeat_kind === 'once' && completions.some((c) => c.chore_id === chore.id && c.done_on < day)
  return isDue(chore, day, doneBefore)
}

/** Marcar o desmarcar una tarea como hecha por una persona, con respuesta inmediata. */
export function useToggleCompletion(householdId: string | undefined, today: Day) {
  const qc = useQueryClient()
  const key = ['chore-completions', householdId, today]
  return useMutation({
    mutationFn: async ({ chore, member_id, day, done }: { chore: Chore; member_id: string; day: Day; done: boolean }) => {
      const { error } = done
        ? await supabase.from('chore_completions').insert({ chore_id: chore.id, member_id, done_on: day })
        : await supabase.from('chore_completions').delete().match({ chore_id: chore.id, member_id, done_on: day })
      if (error && error.code !== '23505') throw error
    },
    onMutate: async ({ chore, member_id, day, done }) => {
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<Completion[]>(key)
      qc.setQueryData<Completion[]>(key, (list = []) =>
        done
          ? [...list, { id: `tmp-${chore.id}-${day}`, chore_id: chore.id, member_id, done_on: day, points: chore.points }]
          : list.filter((c) => !(c.chore_id === chore.id && c.member_id === member_id && c.done_on === day)),
      )
      return { previous }
    },
    onError: (_e, _v, ctx) => ctx?.previous && qc.setQueryData(key, ctx.previous),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['chore-completions', householdId] })
      qc.invalidateQueries({ queryKey: ['family-points', householdId] })
    },
  })
}

export type ChoreDraft = Pick<Chore, 'title' | 'emoji' | 'points' | 'assignee_id' | 'type_id' | 'repeat_kind' | 'weekdays' | 'every_n_days' | 'start_date'>

export function useSaveChore(householdId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, draft }: { id?: string; draft: ChoreDraft }) => {
      const row = {
        ...draft,
        title: draft.title.trim(),
        weekdays: draft.repeat_kind === 'weekly' ? draft.weekdays : [],
        every_n_days: draft.repeat_kind === 'every_n' ? draft.every_n_days : null,
      }
      const { error } = id
        ? await supabase.from('chores').update(row).eq('id', id)
        : await supabase.from('chores').insert({ ...row, household_id: householdId })
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['chores', householdId] }),
  })
}

export function useArchiveChore(householdId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('chores').update({ archived: true }).eq('id', id)
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['chores', householdId] }),
  })
}

export function useSaveReward(householdId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, title, emoji, cost }: { id?: string; title: string; emoji: string; cost: number }) => {
      const row = { title: title.trim(), emoji, cost }
      const { error } = id
        ? await supabase.from('rewards').update(row).eq('id', id)
        : await supabase.from('rewards').insert({ ...row, household_id: householdId })
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['rewards', householdId] }),
  })
}

export function useArchiveReward(householdId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('rewards').update({ archived: true }).eq('id', id)
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['rewards', householdId] }),
  })
}

export function useRedeem(householdId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ reward_id, member_id }: { reward_id: string; member_id: string }) => {
      const { error } = await supabase.rpc('redeem_reward', { p_reward: reward_id, p_member: member_id })
      if (error) throw error
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['rewards', householdId] })
      qc.invalidateQueries({ queryKey: ['family-points', householdId] })
    },
  })
}

export function useUndoRedemption(householdId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('reward_redemptions').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['rewards', householdId] })
      qc.invalidateQueries({ queryKey: ['family-points', householdId] })
    },
  })
}
