import { DecadePage } from './components/DecadePage'
import { FilmPage } from './components/FilmPage'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { HomePage } from './components/HomePage'
import { LyricsListPage, PersonPage, SearchPage } from './components/ListPages'
import { Radio } from './components/Radio'
import { SongPage } from './components/SongPage'
import { LangProvider } from './i18n'
import { useRoute, type Route } from './router'

function Page({ route }: { route: Route }) {
  switch (route.name) {
    case 'film':
      return <FilmPage id={route.id} />
    case 'song':
      return <SongPage id={route.id} />
    case 'person':
      return <PersonPage id={route.id} />
    case 'decade':
      return <DecadePage decade={route.decade} />
    case 'lyrics':
      return <LyricsListPage />
    case 'search':
      return <SearchPage q={route.q} />
    default:
      return <HomePage />
  }
}

export default function App() {
  const route = useRoute()
  return (
    <LangProvider>
      <Header key={route.name === 'search' ? route.q : 'header'} route={route} />
      <Page route={route} />
      <Footer />
      <Radio />
    </LangProvider>
  )
}
