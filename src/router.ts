import { useEffect, useState } from 'react'

export type Route =
  | { name: 'home' }
  | { name: 'film'; id: string }
  | { name: 'song'; id: string }
  | { name: 'person'; id: string }
  | { name: 'search'; q: string }
  | { name: 'decade'; decade: number }
  | { name: 'lyrics' }

function parse(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?')
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent)
  if (parts[0] === 'film' && parts[1]) return { name: 'film', id: parts[1] }
  if (parts[0] === 'song' && parts[1]) return { name: 'song', id: parts[1] }
  if (parts[0] === 'person' && parts[1]) return { name: 'person', id: parts[1] }
  if (parts[0] === 'decade' && /^\d{4}$/.test(parts[1] ?? '')) return { name: 'decade', decade: Number(parts[1]) }
  if (parts[0] === 'lyrics') return { name: 'lyrics' }
  if (parts[0] === 'search') return { name: 'search', q: new URLSearchParams(query).get('q') ?? '' }
  return { name: 'home' }
}

export const href = {
  home: () => '#/',
  film: (id: string) => `#/film/${encodeURIComponent(id)}`,
  song: (id: string) => `#/song/${encodeURIComponent(id)}`,
  person: (id: string) => `#/person/${encodeURIComponent(id)}`,
  lyrics: () => '#/lyrics',
  decade: (d: number) => `#/decade/${d}`,
  search: (q: string) => `#/search?${new URLSearchParams({ q })}`,
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(location.hash))
  useEffect(() => {
    const onChange = () => {
      setRoute(parse(location.hash))
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
