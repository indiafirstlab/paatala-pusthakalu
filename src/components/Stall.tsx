import type { ReactNode } from 'react'

/** The wooden stall the strings hang in: tin roof, plank wall, posts and a counter shelf */
export function StallFrame({ children }: { children: ReactNode }) {
  return (
    <div className="stall-frame">
      <div className="stall-frame__roof" aria-hidden="true" />
      <div className="stall-frame__wall">{children}</div>
      <div className="stall-frame__shelf" aria-hidden="true" />
    </div>
  )
}
