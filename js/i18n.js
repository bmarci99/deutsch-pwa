// Language of the Settings screen: German (default) or English — setting "Sprache der App · App language" (uiLang).
// The rest of the app stays German on purpose (immersion); only the settings are translated so they are easy to read.
//
//   import { tr } from './i18n.js';
//   tr('Einstellungen')               → 'Settings' when the setting is English
//   tr('Noch {n} Min', { n: 5 })      → placeholders {name} are filled in both languages
//
// Keys are the German strings themselves; a missing entry falls back to German. tests/i18n.test.mjs checks that every
// tr() literal in web/js has an English entry with the same placeholders.

export const EN = {
  // page + groups
  'Einstellungen': 'Settings',
  'Nur die Einstellungen — die App selbst bleibt auf Deutsch.': 'Only the settings — the rest of the app stays in German.',
  'Design': 'Design',
  'Ruhig, klar, hell & dunkel': 'Calm and clear, light & dark',
  'Blazer-Blau, Fliege, Fallakten': 'Blazer blue, bow tie, case files',
  'Detektiv-Team': 'Detective team',
  'Erscheinungsbild': 'Appearance',
  'Automatisch': 'Automatic',
  'Hell': 'Light',
  'Dunkel': 'Dark',
  'Lernen': 'Learning',
  'Tagesziel': 'Daily goal',
  'XP pro Tag': 'XP per day',
  'Neue Wörter pro Tag': 'New words per day',
  'In der Tagesübung und den Karteikarten': 'In the daily practice and the flashcards',
  'aus': 'off',
  'Niveau bis': 'Level up to',
  'Neue Wörter, Drills und Empfehlungen bis zu diesem Niveau': 'New words, drills and suggestions up to this level',
  'Umlaut-Leiste': 'Umlaut bar',
  'ä ö ü ß über der Tastatur': 'ä ö ü ß above the keyboard',
  // audio
  'Aussprache': 'Pronunciation',
  'Stimme': 'Voice',
  'Sprechtempo': 'Speaking speed',
  'Tempo ': 'Speed ',
  'langsam': 'slow',
  'schnell': 'fast',
  'Automatisch abspielen': 'Play automatically',
  'Neue Wörter und Karteikarten vorlesen': 'Read new words and flashcards aloud',
  'Stimme testen': 'Test the voice',
  'Wird geprüft …': 'Checking …',
  'Alle Aufnahmen laden': 'Download all recordings',
  'Lädt … {done} / {total} ({pct} %) · tippen zum Anhalten': 'Downloading … {done} / {total} ({pct} %) · tap to pause',
  ' · {n} fehlgeschlagen': ' · {n} failed',
  'Keine Aufnahmen vorhanden': 'No recordings available',
  'Alle {n} Aufnahmen sind offline gespeichert ✓': 'All {n} recordings are saved offline ✓',
  '{cached} / {total} offline · noch ca. {mb} MB — am besten im WLAN': '{cached} / {total} offline · about {mb} MB left — best on Wi-Fi',
  'Wird angehalten …': 'Pausing …',
  ' · {n} fehlgeschlagen — nochmal tippen': ' · {n} failed — tap again',
  'Sprachausgabe wird nicht unterstützt': 'Speech is not supported',
  'Erweitert': 'Enhanced',
  'Automatisch ({name})': 'Automatic ({name})',
  'Keine deutsche Stimme gefunden': 'No German voice found',
  'Fast alles in der App spielt **Conans Aufnahmen**. Diese Stimme liest nur, was live entsteht (Verhör-Chat, Mordfälle). Heruntergeladene Premium-Stimmen gibt iOS an Web-Apps leider nicht weiter.':
    'Almost everything in the app plays **Conan\'s recordings**. This voice only reads what is created live (Verhör chat, murder cases). Unfortunately iOS does not pass downloaded premium voices on to web apps.',
  'beste verfügbare: {name}': 'best available: {name}',
  'keine deutsche Stimme': 'no German voice',
  // data
  'Daten': 'Data',
  '**Privater Modus:** Fortschritt wird nicht gespeichert. Öffne die App normal oder vom Home-Bildschirm.':
    '**Private mode:** progress is not saved. Open the app normally or from the home screen.',
  'Fortschritt exportieren': 'Export progress',
  'Backup als JSON-Datei': 'Backup as a JSON file',
  'Fortschritt importieren': 'Import progress',
  'Aus einer Backup-Datei': 'From a backup file',
  'Alles zurücksetzen': 'Reset everything',
  'Fortschritt, Karten und Fehler löschen': 'Delete progress, cards and mistakes',
  ' · {mb} MB belegt': ' · {mb} MB used',
  'Dauerhafter Speicher aktiv': 'Persistent storage on',
  'Speicher: normal (Backup empfohlen)': 'Storage: normal (backup recommended)',
  '{cards} Karten · {answers} Antworten gespeichert': '{cards} cards · {answers} answers saved',
  'Backup gespeichert': 'Backup saved',
  'Das ist keine gültige Backup-Datei.': 'This is not a valid backup file.',
  '„{name}“ importieren. Zusammenführen behält die jeweils neueren Daten; Ersetzen überschreibt alles.':
    'Import “{name}”. Merge keeps whichever data is newer; Replace overwrites everything.',
  'Zusammenführen': 'Merge',
  'Ersetzen': 'Replace',
  'Backup importieren': 'Import backup',
  'Abbrechen': 'Cancel',
  'Importieren': 'Import',
  'Import erfolgreich': 'Import successful',
  'Import fehlgeschlagen: {msg}': 'Import failed: {msg}',
  'Alles zurücksetzen?': 'Reset everything?',
  '**{xp} XP**, {cards} Karten und dein Fehlerheft werden gelöscht. Das lässt sich nicht rückgängig machen — exportiere vorher ein Backup.':
    '**{xp} XP**, {cards} cards and your mistake log will be deleted. This cannot be undone — export a backup first.',
  'Weiter': 'Continue',
  'Wirklich löschen?': 'Really delete?',
  'Letzte Chance.': 'Last chance.',
  'Endgültig löschen': 'Delete for good',
  'Zurückgesetzt. Viel Erfolg beim Neustart!': 'Reset done. Good luck with the fresh start!',
  // about
  'Über': 'About',
  'Grammatik & Wortschatz A1 → B2 · Version {v}': 'Grammar & vocabulary A1 → B2 · version {v}',
  'Themen': 'Topics',
  'Wörter': 'Words',
  'Verben': 'Verbs',
  'Läuft komplett offline, ohne Konto, ohne Tracking. Dein Fortschritt bleibt auf diesem Gerät. Alle Inhalte, Grafiken und Motive sind eigene Arbeit.':
    'Runs completely offline, without an account or tracking. Your progress stays on this device. All content, graphics and motifs are original work.',
};

let lang = 'de';

/** 'de' | 'en' */
export const uiLang = () => lang;

export function setLang(l) {
  lang = l === 'en' ? 'en' : 'de';
  if (typeof document !== 'undefined') document.documentElement.dataset.ui = lang;
}

/** Translate a settings string (German key) and fill {placeholders}. */
export function tr(de, vars) {
  if (de == null) return '';
  const s = lang === 'en' ? (EN[de] ?? de) : de;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}
