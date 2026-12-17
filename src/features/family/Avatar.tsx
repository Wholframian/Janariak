import type { FamilyMember } from './api'

const SIZES = { sm: 'size-7 text-base', md: 'size-10 text-xl', lg: 'size-14 text-3xl' }

/** Emoji de la persona sobre su color. */
export function Avatar({ member, size = 'md', className = '' }: { member: Pick<FamilyMember, 'emoji' | 'color' | 'name'>; size?: keyof typeof SIZES; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${SIZES[size]} ${className}`}
      style={{ backgroundColor: `${member.color}2e`, boxShadow: `inset 0 0 0 2px ${member.color}` }}
      title={member.name}
      aria-hidden
    >
      {member.emoji}
    </span>
  )
}
