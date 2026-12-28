import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Lang } from './data'

const strings = {
  siteName: { te: 'పాటల పుస్తకాలు', en: 'Paatala Pustakalu' },
  tagline: {
    te: '80ల నుండి నేటి వరకు తెలుగు సినిమా పాటలు',
    en: 'Telugu film songs, from the 80s to today',
  },
  searchLabel: { te: 'పాట వెతకండి', en: 'Find a song' },
  searchPlaceholder: {
    te: 'పాట, సినిమా, గాయకుల పేరు…',
    en: 'Song, film or singer…',
  },
  searchButton: { te: 'వెతుకు', en: 'Search' },
  switchTo: { te: 'English', en: 'తెలుగు' },
  film: { te: 'చిత్రం', en: 'Film' },
  music: { te: 'సంగీతం', en: 'Music' },
  lyricist: { te: 'రచన', en: 'Lyrics' },
  singers: { te: 'గానం', en: 'Singers' },
  contents: { te: 'విషయ సూచిక', en: 'Contents' },
  page: { te: 'పుట', en: 'Page' },
  price: { te: 'వెల రూ.', en: 'Rs.' },
  allSongs: { te: 'సంపూర్ణ పాటలతో', en: 'With all the songs' },
  songsCount: { te: 'పాటలు', en: 'songs' },
  backToStall: { te: 'పుస్తకాల కొట్టుకు', en: 'Back to the stall' },
  backToBooklet: { te: 'పుస్తకానికి', en: 'Back to the booklet' },
  prevSong: { te: 'ముందు పాట', en: 'Previous song' },
  nextSong: { te: 'తరువాతి పాట', en: 'Next song' },
  lyricsMissing: {
    te: 'ఈ పాట సాహిత్యం ఇంకా చేర్చలేదు.',
    en: 'The lyrics for this song have not been added yet.',
  },
  loading: { te: 'పేజీ తిప్పుతున్నాం…', en: 'Turning the page…' },
  resultsFor: { te: 'వెతికిన పదం', en: 'Results for' },
  noResults: {
    te: 'ఈ పదంతో పాటలు దొరకలేదు. సినిమా పేరుతో గానీ గాయకుల పేరుతో గానీ వెతకండి.',
    en: 'No songs match that. Try a film name or a singer.',
  },
  sang: { te: 'పాడిన పాటలు', en: 'Songs sung' },
  wrote: { te: 'రాసిన పాటలు', en: 'Songs written' },
  composed: { te: 'సంగీతం అందించిన పాటలు', en: 'Songs composed' },
  notFound: {
    te: 'ఈ పుట దొరకలేదు. పుస్తకాల కొట్టుకు వెళ్లి మళ్లీ వెతకండి.',
    en: 'That page is not here. Go back to the stall and look again.',
  },
  creditsFrom: { te: 'వివరాల ఆధారం:', en: 'Credits from' },
  wikipedia: { te: 'వికీపీడియా', en: 'Wikipedia' },
  wikisource: { te: 'తెలుగు వికీసోర్స్', en: 'Telugu Wikisource' },
  submitLyrics: { te: 'ఈ పాట సాహిత్యం పంపండి', en: 'Send the lyrics of this song' },
  submitCorrection: { te: 'సాహిత్యంలో సవరణ పంపండి', en: 'Send a correction to these lyrics' },
  submitIntro: {
    te: 'మీరు పంపిన సాహిత్యాన్ని సమీక్షించిన తర్వాత సైట్‌లో చేరుస్తాం. GitHub ఖాతా అవసరం లేదు.',
    en: 'Lyrics you send are reviewed before they go on the site. No GitHub account needed.',
  },
  submitBothHint: {
    te: 'తెలుగు లిపిలో, ఇంగ్లీష్ అక్షరాల్లో, లేదా రెండింటిలోనూ పంపవచ్చు. రెండూ కలిపి ఒకే సమర్పణగా వెళ్తాయి.',
    en: 'Send them in Telugu script, in English letters, or both. Both go together as one submission.',
  },
  lyricsTeLabel: { te: 'తెలుగు లిపిలో సాహిత్యం', en: 'Lyrics in Telugu script' },
  lyricsEnLabel: { te: 'ఇంగ్లీష్ అక్షరాల్లో సాహిత్యం', en: 'Lyrics in English letters' },
  submitNoLyrics: {
    te: 'కనీసం ఒక పెట్టెలో సాహిత్యం రాయండి.',
    en: 'Write the lyrics in at least one of the boxes.',
  },
  lyricsFormatHint: {
    te: 'భాగం పేరు [పల్లవి] లాగా చదరపు బ్రాకెట్లలో రాయండి. చరణాల మధ్య ఒక ఖాళీ వరుస వదలండి.',
    en: 'Write a section name in square brackets, like [Pallavi]. Leave a blank line between stanzas.',
  },
  yourName: { te: 'మీ పేరు (ఐచ్ఛికం)', en: 'Your name (optional)' },
  wordsFrom: {
    te: 'సాహిత్యం ఎక్కడి నుండి? లింక్ లేదా పుస్తకం పేరు (ఐచ్ఛికం)',
    en: 'Where the words come from: a link or a book (optional)',
  },
  submitConfirm: {
    te: 'ఈ సాహిత్యం పబ్లిక్ డొమైన్‌లో ఉంది (అన్నమయ్య, త్యాగరాజు, రామదాసు లాంటివి), లేదా నేను రాసింది, లేదా పంచుకోవడానికి అనుమతి ఉంది.',
    en: 'These lyrics are in the public domain (like Annamayya, Tyagaraja, Ramadasu), written by me, or shared with permission.',
  },
  submitSend: { te: 'సాహిత్యం పంపండి', en: 'Send lyrics' },
  submitSending: { te: 'పంపుతున్నాం…', en: 'Sending…' },
  submitCancel: { te: 'రద్దు', en: 'Cancel' },
  submitOnGithub: { te: 'GitHub లో పంపండి', en: 'Send on GitHub instead' },
  submitThanks: { te: 'పంపినందుకు ధన్యవాదాలు!', en: 'Thank you for sending the lyrics!' },
  submitReview: {
    te: 'సమీక్షించిన తర్వాత ఈ పాట పేజీలో కనిపిస్తుంది.',
    en: 'They will show on this page once they are reviewed.',
  },
  submitTrack: { te: 'GitHub లో స్థితి చూడండి', en: 'Follow it on GitHub' },
  submitOffline: {
    te: 'ప్రస్తుతం ఇక్కడ నుండి పంపడం కుదరడం లేదు. GitHub ద్వారా పంపండి.',
    en: 'Sending from the site is not working right now. You can send them on GitHub.',
  },
  submitFailed: {
    te: 'పంపడం కుదరలేదు. కాసేపటి తర్వాత మళ్లీ ప్రయత్నించండి.',
    en: 'The lyrics were not sent. Try again in a little while.',
  },
  publishedBy: { te: 'ప్రచురణ', en: 'Published by' },
  firstPrint: { te: 'మొదటి ముద్రణ', en: 'First printing' },
  availableAt: {
    te: 'రైల్వే, బస్ స్టాండ్ పుస్తకాల షాపుల్లో దొరుకును',
    en: 'On sale at railway and bus stand book stalls',
  },
  backCover: { te: 'వెనుక అట్ట', en: 'Back cover' },
  alsoAvailable: { te: 'ఇవి కూడా దొరుకును!', en: 'Also on sale!' },
  adWholesaleTitle: { te: 'హోల్‌సేల్ ధరలకు', en: 'At wholesale prices' },
  adWholesale: {
    te: 'అన్ని కొత్త సినిమాల పాటల పుస్తకాలు మా వద్ద దొరుకును.',
    en: 'Song books of every new film, available from us.',
  },
  adAgentsTitle: { te: 'ఏజెంట్లు కావలెను', en: 'Agents wanted' },
  adAgents: {
    te: 'ప్రతి ఊరిలో ఏజెంట్లు కావలెను. మంచి కమీషన్ ఇవ్వబడును.',
    en: 'Agents wanted in every town. Good commission paid.',
  },
  madeUpPublisher: {
    te: 'ప్రచురణకర్తల పేర్లు, ప్రకటనలు పాత పుస్తకాల జ్ఞాపకంగా కల్పించినవి.',
    en: 'Publisher names and ads are made up, in memory of the old booklets.',
  },
  side: { te: 'సైడ్', en: 'Side' },
  counter: { te: 'కౌంటర్', en: 'Counter' },
  onThisCassette: { te: 'ఈ క్యాసెట్‌లోని పాటలు', en: 'Songs on this cassette' },
  priceFree: { te: 'ఉచితం', en: 'Free' },
  footerDecades: { te: 'దశకాల వారీగా', en: 'By decade' },
  footerSend: { te: 'సాహిత్యం పంపండి', en: 'Send lyrics' },
  footerSendText: {
    te: 'ప్రతి పాట పేజీలో "ఈ పాట సాహిత్యం పంపండి" బటన్ ఉంది. సమీక్షించిన తర్వాత సైట్‌లో చేరుస్తాం.',
    en: 'Every song page has a "Send the lyrics of this song" button. Lyrics go on the site after review.',
  },
  footerIssue: { te: 'GitHub ఫారంలో పంపండి', en: 'Send on GitHub' },
  footerGithub: { te: 'సోర్స్ కోడ్', en: 'Source code' },
  navStall: { te: 'పుస్తకాల కొట్టు', en: 'The stall' },
  language: { te: 'భాష', en: 'Language' },
  booklets: { te: 'పుస్తకాలు', en: 'booklets' },
  youAreHere: { te: 'మీరు ఉన్న చోటు', en: 'You are here' },
  artist: { te: 'కళాకారులు', en: 'Artist' },
  decade: { te: 'దశకం', en: 'Decade' },
  collection: { te: 'సేకరణ', en: 'Collection' },
  jumpToYear: { te: 'సంవత్సరానికి వెళ్లండి', en: 'Jump to a year' },
  narrowSearch: { te: 'ఇంకో పదం కలిపి వెతకండి.', en: 'Add another word to narrow it down.' },
  lyricsListNote: {
    te: 'ఈ పాటల పూర్తి సాహిత్యం సైట్‌లో ఉంది. మిగతా పాటలకు మీరూ పంపవచ్చు.',
    en: 'These songs have their full lyrics on the site. You can send lyrics for the rest.',
  },
  soldOut: { te: 'అమ్ముడుపోయింది', en: 'Sold out' },
  notFoundTitle: { te: 'ఈ పుస్తకం ఇక్కడ లేదు', en: "This booklet isn't here" },
  footerHelp: { te: 'సహాయం చేయండి', en: 'Help out' },
  reportBug: { te: 'సైట్‌లో సమస్య తెలపండి', en: 'Report a problem with the site' },
  reportDetails: { te: 'పాట వివరాల్లో తప్పు తెలపండి', en: 'Report wrong song details' },
  detailsWrong: { te: 'వివరాల్లో తప్పు ఉందా? తెలపండి', en: 'Something wrong in these details? Tell us' },
  lyricsYes: { te: 'సాహిత్యం ఉంది', en: 'Lyrics' },
  lyricsNo: { te: 'సాహిత్యం లేదు', en: 'No lyrics yet' },
  withLyrics: { te: 'సాహిత్యంతో', en: 'With lyrics' },
  songsWithLyrics: { te: 'సాహిత్యం ఉన్న పాటలు', en: 'Songs with lyrics' },
  lyricsFrom: { te: 'సాహిత్యం ఆధారం:', en: 'Text from' },
  listenYoutube: { te: 'యూట్యూబ్‌లో వినండి', en: 'Listen on YouTube' },
  radioName: { te: 'పాటల రేడియో', en: 'Paatala Radio' },
  radioOn: { te: 'రేడియో పెట్టండి', en: 'Turn the radio on' },
  radioOff: { te: 'రేడియో ఆపండి', en: 'Turn the radio off' },
  radioSmaller: { te: 'చిన్నదిగా', en: 'Make it smaller' },
  radioBigger: { te: 'పెద్దదిగా', en: 'Make it bigger' },
  radioLive: { te: 'ప్రసారంలో', en: 'On air' },
  radioTuning: { te: 'స్టేషన్ పట్టుకుంటోంది…', en: 'Tuning in…' },
  radioTap: { te: 'వినడానికి నొక్కండి', en: 'Tap to listen' },
  radioRejoin: { te: 'ప్రసారానికి తిరిగి', en: 'Back to the broadcast' },
  radioEmpty: { te: 'ఇంకా ఏ పాటలూ రేడియోకి చేర్చలేదు.', en: 'No songs are on the radio yet.' },
  radioError: { te: 'స్టేషన్ అందడం లేదు.', en: "Can't reach the station." },
  radioSongs: { te: 'పాటలు ప్రసారంలో', en: 'songs on air' },
  radioNext: { te: 'తరువాత', en: 'Up next' },
  radioRequest: { te: 'మీరు కోరిన పాట', en: 'Your request' },
  radioPlaySong: { te: 'ఈ పాట రేడియోలో వినండి', en: 'Play this song on the radio' },
  radioVolume: { te: 'శబ్దం', en: 'Volume' },
  radioMute: { te: 'శబ్దం ఆపు', en: 'Mute' },
  radioUnmute: { te: 'శబ్దం వినిపించు', en: 'Unmute' },
  findLyrics: { te: 'సాహిత్యం వెతకండి', en: 'Find the lyrics' },
  lyricsElsewhere: {
    te: 'పై లింక్‌తో సాహిత్యాన్ని ఇతర సైట్లలో చూడవచ్చు.',
    en: 'You can read them on other sites with the link above.',
  },
  matches: { te: 'పాటలు దొరికాయి', en: 'songs match' },
  showingFirst: { te: 'మొదటివి చూపిస్తున్నాం:', en: 'Showing the first' },
  moreBooklets: { te: 'ఇంకా పుస్తకాలు', en: 'More booklets' },
  films: { te: 'సినిమాలు', en: 'films' },
  imprint: {
    te: 'ముద్రణ: పాటల పుస్తకాలు, బస్ స్టాండ్ ఎదురుగా',
    en: 'Printed by Paatala Pustakalu, opposite the bus stand',
  },
  creditsNote: {
    te: 'పాటల వివరాలు ఆంగ్ల వికీపీడియా నుండి (CC BY-SA). పాటల హక్కులు వాటి రచయితలు, సంగీత సంస్థలవి.',
    en: 'Song credits from English Wikipedia (CC BY-SA). Lyrics belong to their writers and music labels.',
  },
} satisfies Record<string, Record<Lang, string>>

export type StringKey = keyof typeof strings

// eslint-disable-next-line react-refresh/only-export-components
export const decadeLabel = (decade: number, lang: Lang) =>
  lang === 'te' ? `${decade}లు` : `${decade}s`

interface LangContextValue {
  lang: Lang
  toggle: () => void
  t: (key: StringKey) => string
}

const LangContext = createContext<LangContextValue | null>(null)

const STORAGE_KEY = 'pp-lang'

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() =>
    localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'te',
  )

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang)
    document.documentElement.lang = lang
    document.title = strings.siteName[lang]
  }, [lang])

  const value: LangContextValue = {
    lang,
    toggle: () => setLang((l) => (l === 'te' ? 'en' : 'te')),
    t: (key) => strings[key][lang],
  }
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLang() {
  const ctx = useContext(LangContext)
  if (!ctx) throw new Error('useLang must be used inside LangProvider')
  return ctx
}
