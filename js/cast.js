// Detektiv theme cast: characters, their German lines, Steckbriefe, and avatars.
// Default avatars are original emblem SVGs (symbols, never faces — no copyrighted likeness ships in web/).
// The owner can pick his own picture per character ("Bild wählen"); it is cropped/resized on the device and stored
// ONLY in this browser's IndexedDB — never part of the site.
//
//   import { cast } from './cast.js';
//   if (cast.active()) container.append(cast.bubble('wrong'));   // speech bubble with avatar + line
//   settingsEl.append(cast.settingsPanel());                     // grouped per-character "Bild wählen" + Steckbrief

import { tts, CHARACTER_VOICES } from './tts.js';

// Categories order the settings panel and group the roster.
const CATEGORIES = [
  { id: 'main', label: 'Hauptfiguren' },
  { id: 'boys', label: 'Detective Boys' },
  { id: 'familie', label: 'Familie & Freunde' },
  { id: 'polizei', label: 'Polizei' },
  { id: 'rivalen', label: 'Rivalen' },
  { id: 'org', label: 'Organisation' },
  { id: 'taeter', label: 'Täter' },
];

const CHARACTERS = [
  { id: 'conan', name: 'Conan', cat: 'main', role: 'Meisterdetektiv', color: '#1f3a8a', job: 'leitet deine Fälle',
    bio: { de: 'Eigentlich Shinichi Kudo: ein Schülerdetektiv im Körper eines Kindes, der heimlich jeden Fall löst.', en: 'Really Shinichi Kudo: a student detective in a child’s body who secretly solves every case.' },
    catch: { de: 'Es gibt nur eine Wahrheit!', en: 'There is only one truth!' } },
  { id: 'shinichi', name: 'Shinichi', cat: 'main', role: 'Schülerdetektiv', color: '#2740a8', job: 'Conans wahre Identität',
    bio: { de: 'Der berühmte Schülerdetektiv – bis ihn ein Gift in ein Kind verwandelte.', en: 'The famous student detective – until a poison turned him into a child.' },
    catch: { de: 'Logik schlägt jede Vermutung.', en: 'Logic beats any guess.' } },
  { id: 'ran', name: 'Ran', cat: 'main', role: 'Karate-Meisterin', color: '#c2185b', job: 'motiviert dich',
    bio: { de: 'Shinichis Kindheitsfreundin und Karate-Meisterin. Bei ihr und ihrem Vater wohnt Conan.', en: 'Shinichi’s childhood friend and a karate champion. Conan lives with her and her father.' },
    catch: { de: 'Ich gebe niemals auf!', en: 'I never give up!' } },
  { id: 'kogoro', name: 'Kogoro', cat: 'main', role: 'Privatdetektiv', color: '#6d4c41', job: 'kommentiert Patzer',
    bio: { de: 'Rans Vater, ein Privatdetektiv, der meistens danebenliegt – bis er plötzlich „einschläft“ und den Fall löst.', en: 'Ran’s father, a private detective who is usually wrong – until he suddenly “falls asleep” and solves the case.' },
    catch: { de: 'Der Fall ist so gut wie gelöst!', en: 'The case is as good as solved!' } },
  { id: 'agasa', name: 'Professor Agasa', cat: 'main', role: 'Erfinder', color: '#5b7f3a', job: 'erklärt die Regeln',
    bio: { de: 'Shinichis Nachbar und Erfinder. Er kennt Conans Geheimnis und baut seine Hilfsmittel.', en: 'Shinichi’s neighbour and an inventor. He knows Conan’s secret and builds his gadgets.' },
    catch: { de: 'Dafür habe ich genau die richtige Erfindung!', en: 'I have just the right invention for that!' } },
  { id: 'ai', name: 'Ai', cat: 'main', role: 'Wissenschaftlerin', color: '#b8743f', job: 'Wiederholung & Fehleranalyse',
    bio: { de: 'Eine kühle Wissenschaftlerin. Sie hat das Gift entwickelt, das Shinichi schrumpfen ließ.', en: 'A cool scientist. She developed the poison that shrank Shinichi.' },
    catch: { de: 'Daten lügen nicht.', en: 'Data doesn’t lie.' } },

  { id: 'genta', name: 'Genta', cat: 'boys', role: 'Junior-Detektiv', color: '#d9892f', job: 'der mutige Anführer',
    bio: { de: 'Der kräftige Anführer der Detective Boys – und immer hungrig.', en: 'The burly leader of the Detective Boys – and always hungry.' },
    catch: { de: 'Die Detective Boys sind zur Stelle!', en: 'The Detective Boys are here!' } },
  { id: 'mitsuhiko', name: 'Mitsuhiko', cat: 'boys', role: 'Junior-Detektiv', color: '#2f8f9d', job: 'der kluge Kopf',
    bio: { de: 'Der schlaue Junge der Gruppe, der Fakten liebt und gern alles erklärt.', en: 'The clever boy of the group, who loves facts and likes to explain everything.' },
    catch: { de: 'Das kann ich dir genau erklären.', en: 'I can explain that exactly.' } },
  { id: 'ayumi', name: 'Ayumi', cat: 'boys', role: 'Junior-Detektivin', color: '#e24aa0', job: 'das große Herz',
    bio: { de: 'Das fröhliche Mädchen der Gruppe – immer optimistisch und mutig.', en: 'The cheerful girl of the group – always optimistic and brave.' },
    catch: { de: 'Conan, du schaffst das bestimmt!', en: 'Conan, you can surely do it!' } },
  { id: 'boys', name: 'Detective Boys', cat: 'boys', role: 'Junior-Detektive', color: '#e08a00', job: 'begleiten die Drills',
    bio: { de: 'Genta, Mitsuhiko und Ayumi – zusammen mit Conan unschlagbar.', en: 'Genta, Mitsuhiko and Ayumi – unbeatable together with Conan.' },
    catch: { de: 'Einer für alle, alle für einen!', en: 'One for all, all for one!' } },

  { id: 'sonoko', name: 'Sonoko', cat: 'familie', role: 'Rans beste Freundin', color: '#c77d14', job: 'feiert deine Erfolge',
    bio: { de: 'Rans beste Freundin aus reichem Haus. Sie schwärmt für gut aussehende Männer und nimmt Conan gern auf den Arm.', en: 'Ran’s best friend from a wealthy family. She swoons over handsome men and likes to tease Conan.' },
    catch: { de: 'Das ist ja total romantisch!', en: 'That’s totally romantic!' } },
  { id: 'yusaku', name: 'Yusaku Kudo', cat: 'familie', role: 'Krimiautor', color: '#3d4f6e', job: 'Shinichis Vater',
    bio: { de: 'Shinichis Vater, ein weltberühmter Krimiautor, der mit seiner Frau in Los Angeles lebt. Er löst Fälle oft schneller als die Polizei.', en: 'Shinichi’s father, a world-famous mystery writer who lives in Los Angeles with his wife. He often solves cases faster than the police.' },
    catch: { de: 'Jedes Rätsel hat eine Lösung.', en: 'Every puzzle has a solution.' } },
  { id: 'yukiko', name: 'Yukiko Kudo', cat: 'familie', role: 'Schauspielerin', color: '#b0306a', job: 'Shinichis Mutter',
    bio: { de: 'Shinichis Mutter, eine ehemalige Schauspielerin und Meisterin der Verkleidung.', en: 'Shinichi’s mother, a former actress and master of disguise.' },
    catch: { de: 'Mit ein bisschen Schminke werde ich jemand ganz anderes!', en: 'With a little make-up I become someone else entirely!' } },
  { id: 'eri', name: 'Eri Kisaki', cat: 'familie', role: 'Rechtsanwältin', color: '#6a3fa0', job: 'Rans Mutter',
    bio: { de: 'Rans Mutter, eine brillante Anwältin, die fast nie einen Prozess verliert. Sie lebt getrennt von Kogoro.', en: 'Ran’s mother, a brilliant lawyer who almost never loses a case. She lives apart from Kogoro.' },
    catch: { de: 'Vor Gericht zählen nur Beweise.', en: 'In court, only evidence counts.' } },

  { id: 'megure', name: 'Inspektor Megure', cat: 'polizei', role: 'Inspektor', color: '#4a5d7e', job: 'fasst den Fall zusammen',
    bio: { de: 'Der erfahrene Inspektor der Tokioter Polizei, der die Mordermittlungen leitet.', en: 'The experienced inspector of the Tokyo police who leads the murder investigations.' },
    catch: { de: 'Also gut, fassen wir zusammen.', en: 'Alright, let’s sum it up.' } },
  { id: 'takagi', name: 'Takagi', cat: 'polizei', role: 'Inspektor', color: '#3f7d5a', job: 'notiert jeden Hinweis',
    bio: { de: 'Der eifrige junge Polizist, der jeden Hinweis in sein Notizbuch schreibt.', en: 'The eager young officer who writes every clue in his notebook.' },
    catch: { de: 'Ich notiere alles, Herr Inspektor!', en: 'I’ll note everything, Inspector!' } },
  { id: 'yokomizo', name: 'Inspektor Yokomizo', cat: 'polizei', role: 'Inspektor', color: '#5a6b3c', job: 'ermittelt in Shizuoka',
    bio: { de: 'Ein Inspektor der Polizei von Shizuoka. Er bewundert den „schlafenden Kogoro“ und ist auf Conan oft eifersüchtig.', en: 'An inspector of the Shizuoka police. He admires “Sleeping Kogoro” and is often jealous of Conan.' },
    catch: { de: 'Das ist ein Fall für die Polizei von Shizuoka!', en: 'This is a case for the Shizuoka police!' } },

  { id: 'heiji', name: 'Heiji Hattori', cat: 'rivalen', role: 'Schülerdetektiv', color: '#2f6b4f', job: 'der Detektiv des Westens',
    bio: { de: 'Der Schülerdetektiv aus Osaka, Sohn des dortigen Polizeichefs. Erst Shinichis Rivale, dann sein bester Freund – und er kennt Conans Geheimnis.', en: 'The student detective from Osaka, son of the local police chief. First Shinichi’s rival, then his best friend – and he knows Conan’s secret.' },
    catch: { de: 'Der Detektiv des Westens ist da!', en: 'The detective of the West is here!' } },
  { id: 'kid', name: 'Kaito Kid', cat: 'rivalen', role: 'Meisterdieb', color: '#3b5ea8', job: 'stiehlt die Show',
    bio: { de: 'Ein eleganter Meisterdieb in Weiß mit Zylinder und Monokel. Er kündigt jeden Diebstahl mit einem Rätsel an.', en: 'An elegant master thief in white with a top hat and monocle. He announces every theft with a riddle.' },
    catch: { de: 'Der Vorhang hebt sich – die Show beginnt!', en: 'The curtain rises – the show begins!' } },

  { id: 'gin', name: 'Gin', cat: 'org', role: 'Agent der Organisation', color: '#2a2d33', job: 'die Spur der Männer in Schwarz',
    bio: { de: 'Ein eiskalter Agent der Organisation – der Mann, der Shinichi das Gift gab.', en: 'An ice-cold agent of the organisation – the man who gave Shinichi the poison.' },
    catch: { de: 'Keine Zeugen.', en: 'No witnesses.' } },
  { id: 'vodka', name: 'Wodka', cat: 'org', role: 'Agent der Organisation', color: '#45342b', job: 'Gins rechte Hand',
    bio: { de: 'Gins massiger Partner mit Sonnenbrille, der seine Befehle ausführt.', en: 'Gin’s hulking partner in sunglasses, who carries out his orders.' },
    catch: { de: 'Alles klar, Boss.', en: 'Got it, boss.' } },

  { id: 'taeter', name: 'Der Täter', cat: 'taeter', role: 'Unbekannter Schatten', color: '#1c2233', job: 'versteckt sich in deinen Fehlern',
    bio: { de: 'Der schwarze Schatten, der in jedem Fall lauert. Niemand kennt sein Gesicht – bis Conan ihn am Ende entlarvt.', en: 'The black shadow lurking in every case. Nobody knows his face – until Conan unmasks him at the end.' },
    catch: { de: 'Mich findet ihr nie!', en: 'You’ll never find me!' } },
];

// Simple German (A2–B1) with English, so the lines are practice too.
const LINES = {
  sessionStart: [
    ['conan', 'Ein neuer Fall! Konzentrier dich auf die Details.', 'A new case! Focus on the details.'],
    ['conan', 'Jede Endung ist ein Hinweis. Los geht’s!', 'Every ending is a clue. Let’s go!'],
    ['ran', 'Du schaffst das! Ich glaube an dich.', 'You can do it! I believe in you.'],
    ['megure', 'So, die Ermittlungen beginnen. Zeig, was du kannst.', 'Right, the investigation begins. Show what you can do.'],
  ],
  correct: [
    ['heiji', 'Nicht schlecht! Fast so gut wie der Detektiv des Westens.', 'Not bad! Almost as good as the detective of the West.'],
    ['sonoko', 'Wow, richtig! Das muss ich sofort Ran erzählen!', 'Wow, correct! I have to tell Ran right away!'],
    ['conan', 'Fall gelöst!', 'Case solved!'],
    ['conan', 'Genau! Der Kasus hat dich nicht getäuscht.', 'Exactly! The case didn’t fool you.'],
    ['ai', 'Nicht schlecht. Für einen Anfänger.', 'Not bad. For a beginner.'],
    ['ran', 'Super! Weiter so!', 'Great! Keep it up!'],
    ['genta', 'Wir haben den Täter! Äh … die Endung!', 'We caught the culprit! Uh … the ending!'],
    ['takagi', 'Notiert! Diese Antwort war goldrichtig.', 'Noted! That answer was spot on.'],
  ],
  almost: [
    ['eri', 'Fast überzeugend. Aber vor Gericht zählt jedes Detail.', 'Almost convincing. But in court every detail counts.'],
    ['ai', 'Fast. Aber „fast“ reicht in der Wissenschaft nicht.', 'Almost. But “almost” isn’t enough in science.'],
    ['conan', 'Beinahe! Schau dir die Kleinigkeiten an.', 'Nearly! Look at the small details.'],
    ['mitsuhiko', 'Ganz nah dran! Nur eine Kleinigkeit stimmt noch nicht.', 'Very close! Just one small detail isn’t right yet.'],
  ],
  wrong: [
    ['kid', 'Abrakadabra – und die richtige Antwort ist verschwunden!', 'Abracadabra – and the right answer has vanished!'],
    ['yokomizo', 'Hm, dieser Fall ist kniffliger, als er aussieht.', 'Hm, this case is trickier than it looks.'],
    ['ai', 'Schon wieder? Faszinierend.', 'Again? Fascinating.'],
    ['ai', 'Interessant. Diesen Fehler sehen wir morgen wieder.', 'Interesting. We’ll see this mistake again tomorrow.'],
    ['kogoro', 'Hm! Ganz klar … das war ein schwieriger Fall!', 'Hm! Clearly … that was a tricky case!'],
    ['kogoro', 'Keine Sorge, das passiert sogar dem großen Detektiv Mouri!', 'Don’t worry, that even happens to the great detective Mouri!'],
    ['conan', 'Nicht aufgeben! Lies die Erklärung — da ist der Hinweis.', 'Don’t give up! Read the explanation — the clue is there.'],
    ['ran', 'Kopf hoch! Beim nächsten Mal klappt es.', 'Chin up! Next time it’ll work.'],
    ['megure', 'Noch kein Beweis. Wir ermitteln weiter.', 'No proof yet. We keep investigating.'],
    ['gin', 'Ein Fehler. Die Organisation vergisst nichts.', 'A mistake. The organisation forgets nothing.'],
    ['taeter', 'Hehehe … diesen Fehler hast du mir zu verdanken!', 'Heh heh … you have me to thank for that mistake!'],
    ['taeter', 'Die Spur ist kalt. Mich erwischst du so nicht!', 'The trail is cold. You won’t catch me like that!'],
  ],
  perfect: [
    ['kid', 'Perfekt! Da zieht sogar ein Meisterdieb den Hut.', 'Perfect! Even a master thief tips his hat to that.'],
    ['conan', 'Es gibt nur eine Wahrheit! Alles richtig!', 'There is only one truth! All correct!'],
    ['ai', 'Hm. Perfekt. Ich bin … beeindruckt.', 'Hm. Perfect. I’m … impressed.'],
    ['genta', 'Alles richtig! Das muss gefeiert werden — mit Essen!', 'All correct! That calls for a celebration — with food!'],
  ],
  sessionEnd: [
    ['yukiko', 'Bravo! Eine Vorstellung wie auf der großen Bühne!', 'Bravo! A performance worthy of the big stage!'],
    ['conan', 'Gute Arbeit, Detektiv. Morgen wartet der nächste Fall.', 'Good work, detective. Tomorrow the next case awaits.'],
    ['ran', 'Toll gemacht! Mach eine kleine Pause.', 'Well done! Take a little break.'],
    ['agasa', 'Ausgezeichnet! Das muss ich in meinem Labor feiern!', 'Excellent! I must celebrate that in my lab!'],
    ['takagi', 'Akte geschlossen. Saubere Arbeit heute.', 'File closed. Clean work today.'],
  ],
  review: [
    ['ai', 'Deine Fehler von gestern. Ich habe sie alle gesammelt.', 'Your mistakes from yesterday. I collected them all.'],
    ['ai', 'Wiederholung ist die Mutter des Gedächtnisses. Fang an.', 'Repetition is the mother of memory. Start.'],
    ['mitsuhiko', 'Schauen wir uns die alten Hinweise noch einmal an.', 'Let’s look at the old clues once more.'],
  ],
  lesson: [
    ['yusaku', 'Ein guter Satz ist wie ein guter Krimi: Alles hat seinen Platz.', 'A good sentence is like a good mystery: everything has its place.'],
    ['agasa', 'Meine neueste Erfindung: eine Regel, die immer funktioniert!', 'My newest invention: a rule that always works!'],
    ['agasa', 'Lies zuerst die Akte, dann lösen wir den Fall.', 'Read the file first, then we’ll solve the case.'],
    ['mitsuhiko', 'Diese Regel ist eigentlich ganz logisch, pass auf.', 'This rule is actually quite logical, watch.'],
  ],
  drill: [
    ['genta', 'Detective Boys, Einsatz! Wie viele schaffst du am Stück?', 'Detective Boys, go! How many can you get in a row?'],
    ['ayumi', 'Schneller als Genta beim Essen!', 'Faster than Genta eating!'],
    ['boys', 'Detective Boys, los! Wir lösen jede Aufgabe!', 'Detective Boys, go! We’ll solve every task!'],
  ],
  streak: [
    ['ran', 'Wieder da! Deine Serie lebt!', 'Back again! Your streak is alive!'],
    ['ai', 'Jeden Tag geübt. Das ist … tatsächlich beeindruckend.', 'Practised every day. That’s … actually impressive.'],
  ],
  comeback: [
    ['ai', 'Du warst weg. Die Grammatik nicht.', 'You were gone. The grammar wasn’t.'],
    ['conan', 'Willkommen zurück! Der Fall ist noch offen.', 'Welcome back! The case is still open.'],
  ],
};

// ---- emblem avatars (original art: symbols, not faces). Each is drawn on a per-character gradient badge.
const EMBLEMS = {
  conan: '<path d="M30 54 l16 -9 v18 z M70 54 l-16 -9 v18 z" fill="#e53935"/><circle cx="50" cy="54" r="5.5" fill="#b71c1c"/><circle cx="35" cy="36" r="10" fill="rgba(255,255,255,.14)" stroke="#fff" stroke-width="3.5"/><circle cx="65" cy="36" r="10" fill="rgba(255,255,255,.14)" stroke="#fff" stroke-width="3.5"/><path d="M45 36 h10" stroke="#fff" stroke-width="3.5"/>',
  shinichi: '<circle cx="43" cy="39" r="15" fill="rgba(255,255,255,.12)" stroke="#fff" stroke-width="4.5"/><path d="M54 50 l15 15" stroke="#fff" stroke-width="6.5" stroke-linecap="round"/><path d="M33 72 l12 -6 v12 z M57 72 l-12 -6 v12 z" fill="#ffd54f"/><circle cx="45" cy="72" r="3.5" fill="#ffb300"/>',
  ran: '<path d="M50 24 l7 15 l17 2 l-12 11 l3 17 l-15 -8 l-15 8 l3 -17 l-12 -11 l17 -2 z" fill="#fff"/><path d="M26 76 h48" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
  kogoro: '<path d="M28 50 c0 -14 10 -22 22 -22 s22 8 22 22 z" fill="#fff"/><rect x="22" y="50" width="56" height="7" rx="3.5" fill="#fff"/><path d="M38 68 c4 4 8 4 12 0 c4 4 8 4 12 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
  agasa: '<path d="M50 22 a16 16 0 0 1 10 28 v8 h-20 v-8 a16 16 0 0 1 10 -28 z" fill="#ffe082"/><rect x="41" y="60" width="18" height="6" rx="2" fill="#fff"/><path d="M28 74 c8 -6 14 -6 22 0 c8 -6 14 -6 22 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
  ai: '<rect x="26" y="30" width="30" height="13" rx="6.5" transform="rotate(-30 41 36)" fill="#fff"/><path d="M41 36 l13 -7.5 a6.5 6.5 0 0 1 6.5 11.3 l-13 7.5 z" fill="#e53935"/><path d="M60 50 h14 M67 50 v16 l-8 14 h16 l-8 -14" fill="none" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/><circle cx="67" cy="76" r="3" fill="#7fe0c8"/>',
  genta: '<circle cx="45" cy="42" r="15" fill="rgba(255,255,255,.12)" stroke="#fff" stroke-width="5"/><path d="M56 53 l15 15" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M38 47 l7 -13 l7 13 z" fill="#fff"/>',
  mitsuhiko: '<circle cx="45" cy="42" r="15" fill="rgba(255,255,255,.12)" stroke="#fff" stroke-width="5"/><path d="M56 53 l15 15" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M39 50 l12 -14 l4.5 4.5 l-12 14 z" fill="#fff"/><path d="M39 50 l4.5 4.5" stroke="#ffd54f" stroke-width="2.5"/>',
  ayumi: '<circle cx="45" cy="42" r="15" fill="rgba(255,255,255,.12)" stroke="#fff" stroke-width="5"/><path d="M56 53 l15 15" stroke="#fff" stroke-width="7" stroke-linecap="round"/><g fill="#fff"><circle cx="45" cy="36" r="3.2"/><circle cx="45" cy="48" r="3.2"/><circle cx="39" cy="42" r="3.2"/><circle cx="51" cy="42" r="3.2"/></g><circle cx="45" cy="42" r="2.4" fill="#ffd54f"/>',
  boys: '<circle cx="44" cy="44" r="16" fill="none" stroke="#fff" stroke-width="5"/><path d="M56 56 l16 16" stroke="#fff" stroke-width="7" stroke-linecap="round"/><g fill="#fff"><circle cx="38" cy="44" r="3"/><circle cx="48" cy="38" r="3"/><circle cx="50" cy="50" r="3"/></g>',
  megure: '<path d="M26 52 c0 -13 10 -20 24 -20 s24 7 24 20 z" fill="#fff"/><rect x="22" y="52" width="56" height="7" rx="3.5" fill="#fff"/><path d="M33 30 l27 11" stroke="#ffd54f" stroke-width="5" stroke-linecap="round"/><rect x="44" y="40" width="12" height="7" rx="1.5" fill="rgba(0,0,0,.18)"/>',
  takagi: '<path d="M50 24 l20 7 v15 c0 14 -10 23 -20 28 c-10 -5 -20 -14 -20 -28 v-15 z" fill="rgba(255,255,255,.14)" stroke="#fff" stroke-width="3.5"/><path d="M50 38 l4 8.5 l9.5 1 l-7 6.5 l1.7 9.4 l-8.2 -4.4 l-8.2 4.4 l1.7 -9.4 l-7 -6.5 l9.5 -1 z" fill="#fff"/>',
  sonoko: '<path d="M32 40 l8 -12 h20 l8 12 l-18 28 z" fill="rgba(255,255,255,.16)" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/><path d="M32 40 h36 M42 40 l8 28 l8 -28 M40 28 l2 12 M60 28 l-2 12" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><circle cx="70" cy="26" r="3" fill="#ffe082"/>',
  yusaku: '<path d="M24 34 c9 -4 18 -4 26 2 c8 -6 17 -6 26 -2 v36 c-9 -4 -18 -4 -26 2 c-8 -6 -17 -6 -26 -2 z" fill="rgba(255,255,255,.14)" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/><path d="M50 36 v34" stroke="#fff" stroke-width="2.5"/><path d="M60 64 l14 -26 l5 3 l-14 26 l-6 3 z" fill="#ffd54f"/>',
  yukiko: '<path d="M22 44 c8 -8 20 -8 28 0 c8 -8 20 -8 28 0 c-2 14 -12 20 -20 16 c-4 -2 -6 -6 -8 -6 s-4 4 -8 6 c-8 4 -18 -2 -20 -16 z" fill="#fff"/><ellipse cx="37" cy="48" rx="6" ry="4" fill="#b0306a"/><ellipse cx="63" cy="48" rx="6" ry="4" fill="#b0306a"/><path d="M50 62 v16" stroke="#ffe082" stroke-width="3" stroke-linecap="round"/>',
  eri: '<path d="M50 24 v48 M36 76 h28 M26 34 h48" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M26 34 l-8 18 h16 z M74 34 l-8 18 h16 z" fill="rgba(255,255,255,.2)" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="24" r="4" fill="#ffd54f"/>',
  yokomizo: '<rect x="24" y="30" width="52" height="40" rx="6" fill="rgba(255,255,255,.14)" stroke="#fff" stroke-width="3.5"/><circle cx="39" cy="48" r="7" fill="#fff"/><path d="M30 64 c2 -6 16 -6 18 0" fill="#fff"/><path d="M54 42 h14 M54 50 h14 M54 58 h9" stroke="#fff" stroke-width="3" stroke-linecap="round"/><rect x="24" y="30" width="52" height="7" rx="3" fill="#ffd54f"/>',
  heiji: '<path d="M26 50 c0 -14 10 -22 24 -22 s24 8 24 22 z" fill="#fff"/><path d="M74 50 h-58 a4 4 0 0 1 0 -8 h10" fill="#fff"/><path d="M28 78 l44 -16" stroke="#ffe082" stroke-width="5" stroke-linecap="round"/><path d="M34 70 l4 10" stroke="#ffe082" stroke-width="4" stroke-linecap="round"/>',
  kid: '<rect x="34" y="20" width="32" height="28" rx="2" fill="#fff"/><rect x="34" y="40" width="32" height="5" fill="#e53935"/><rect x="22" y="48" width="56" height="7" rx="3.5" fill="#fff"/><circle cx="60" cy="68" r="8" fill="rgba(255,255,255,.18)" stroke="#fff" stroke-width="3"/><path d="M68 70 c4 4 4 9 1 12" fill="none" stroke="#fff" stroke-width="2"/><path d="M38 68 h10" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
  gin: '<path d="M28 52 c0 -13 10 -21 22 -21 s22 8 22 21 z" fill="#d7d7db"/><rect x="22" y="52" width="56" height="7" rx="3.5" fill="#d7d7db"/><path d="M30 66 l40 0" stroke="#9a9aa2" stroke-width="2"/><circle cx="61" cy="63" r="3.5" fill="#e53935"/>',
  taeter: '<circle cx="50" cy="40" r="15" fill="#0b0e16"/><path d="M24 82 c2 -18 12 -26 26 -26 s24 8 26 26 z" fill="#0b0e16"/><circle cx="44" cy="39" r="3" fill="#fff"/><circle cx="56" cy="39" r="3" fill="#fff"/><text x="74" y="34" font-family="Georgia,serif" font-size="22" font-weight="700" fill="#e53935" text-anchor="middle">?</text>',
  vodka: '<path d="M25 50 c0 -12 11 -20 25 -20 s25 8 25 20 z" fill="#d7d7db"/><rect x="19" y="50" width="62" height="8" rx="4" fill="#d7d7db"/><rect x="33" y="63" width="34" height="9" rx="4.5" fill="#15161a"/><path d="M50 63 v9" stroke="#d7d7db" stroke-width="2"/>',
};

/** Mix a hex colour toward white by amt (0–1). */
function lighten(hex, amt) {
  const h = (hex || '#888').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
  const mix = (c) => Math.round(c + (255 - c) * amt).toString(16).padStart(2, '0');
  return '#' + mix((n >> 16) & 255) + mix((n >> 8) & 255) + mix(n & 255);
}

const emblemURL = (c) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`
  + `<defs><radialGradient id="g" cx="38%" cy="30%" r="80%">`
  + `<stop offset="0%" stop-color="${lighten(c.color, 0.5)}"/>`
  + `<stop offset="100%" stop-color="${c.color}"/></radialGradient></defs>`
  + `<circle cx="50" cy="50" r="50" fill="url(#g)"/>`
  + `<circle cx="50" cy="50" r="45.5" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="2.4"/>`
  + `${EMBLEMS[c.id] || ''}</svg>`);

// ---- on-device avatar storage (IndexedDB; falls back to memory)
const DB = 'dd-cast', STORE = 'avatars';
const mem = new Map();
const urls = new Map();
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    } catch { res(null); }
  });
  return dbp;
}
async function idb(mode, fn) {
  const d = await db();
  if (!d) return null;
  return new Promise((res) => {
    try {
      const tx = d.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => res(req && req.result);
      tx.onerror = tx.onabort = () => res(null);
    } catch { res(null); }
  });
}

/** Centre-crop to a square and downscale to 384px JPEG (keeps storage tiny). */
async function toSquareBlob(file, size = 384) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    // portraits: bias the crop upwards so faces stay in frame
    const sx = (img.naturalWidth - s) / 2;
    const sy = img.naturalHeight > img.naturalWidth ? Math.max(0, (img.naturalHeight - s) * 0.2) : (img.naturalHeight - s) / 2;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    c.getContext('2d').drawImage(img, sx, sy, s, s, 0, 0, size, size);
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.88));
  } finally { URL.revokeObjectURL(url); }
}

const listeners = new Set();
const emit = (id) => listeners.forEach((f) => { try { f(id); } catch { /* ignore */ } });

async function getCustom(id) {
  if (urls.has(id)) return urls.get(id);
  const blob = mem.get(id) || await idb('readonly', (s) => s.get(id));
  const u = blob ? URL.createObjectURL(blob) : null;
  urls.set(id, u);
  return u;
}

async function setAvatar(id, file) {
  const blob = await toSquareBlob(file);
  mem.set(id, blob);
  await idb('readwrite', (s) => s.put(blob, id));
  if (urls.get(id)) URL.revokeObjectURL(urls.get(id));
  urls.delete(id);
  emit(id);
}

async function clearAvatar(id) {
  mem.delete(id);
  await idb('readwrite', (s) => s.delete(id));
  if (urls.get(id)) URL.revokeObjectURL(urls.get(id));
  urls.delete(id);
  emit(id);
}

const byId = (id) => CHARACTERS.find((c) => c.id === id);

// Default faces (owner's fan art, content/conan/avatars.json — encrypted with the rest of the locked content).
// Order of precedence: own on-device picture → default face → emblem.
const defaults = {};
function setDefaults(map = {}) {
  for (const [id, url] of Object.entries(map)) if (byId(id) && typeof url === 'string' && url.startsWith('data:image/')) { defaults[id] = url; emit(id); }
}

/** Fill an <img> with the character's avatar (custom picture if set, emblem otherwise) and keep it updated. */
function avatarImg(id, size = 44) {
  const c = byId(id);
  const img = document.createElement('img');
  img.className = 'cast-avatar';
  img.width = img.height = size;
  img.alt = c ? c.name : '';
  img.src = c ? emblemURL(c) : '';
  const refresh = async () => { const u = await getCustom(id); img.src = u || defaults[id] || emblemURL(c); };
  refresh();
  const onChange = (changed) => { if (changed === id) { if (!img.isConnected) listeners.delete(onChange); else refresh(); } };
  listeners.add(onChange);
  return img;
}

let counter = 0;
/** A line for an event: {char, de, en}. Rotates deterministically so lines don't repeat back to back. */
function line(event) {
  const list = LINES[event] || LINES.correct;
  const [id, de, en] = list[(counter++ + event.length) % list.length];
  return { char: byId(id), de, en };
}

const active = () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'detektiv';

/** Speech bubble element: avatar + German line + English gloss (tap to reveal). */
function bubble(event, opts = {}) {
  injectCSS();
  const l = opts.line || line(event);
  const el = document.createElement('div');
  el.className = 'cast-bubble';
  el.append(avatarImg(l.char.id, opts.size || 44));
  const body = document.createElement('div');
  body.className = 'cast-body';
  const who = document.createElement('div');
  who.className = 'cast-who';
  who.textContent = l.char.name;
  const de = document.createElement('div');
  de.className = 'cast-de';
  de.textContent = l.de;
  const en = document.createElement('div');
  en.className = 'cast-en';
  en.textContent = l.en;
  body.append(who, de, en);
  el.append(body);
  if (tts.supported) {
    const sp = document.createElement('button');
    sp.type = 'button';
    sp.className = 'cast-speak';
    sp.setAttribute('aria-label', `${l.char.name} vorlesen`);
    sp.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
    sp.addEventListener('click', async (e) => {
      e.stopPropagation();
      sp.classList.add('speaking');
      try { await tts.speak(l.de, { character: CHARACTER_VOICES[l.char.id] ? l.char.id : false }); } finally { sp.classList.remove('speaking'); }
    });
    el.append(sp);
  }
  el.addEventListener('click', () => el.classList.toggle('show-en'));
  return el;
}

/** One picker row for a character: avatar + Steckbrief + "Bild wählen" / "Zurücksetzen". */
function characterRow(c) {
  const row = document.createElement('div');
  row.className = 'cast-row';
  const info = document.createElement('div');
  info.className = 'cast-info';
  const strong = document.createElement('strong');
  strong.textContent = c.name;
  const sub = document.createElement('span');
  sub.className = 'cast-sub';
  sub.textContent = `${c.role} · ${c.job}`;
  const bio = document.createElement('span');
  bio.className = 'cast-bio';
  bio.textContent = c.bio ? c.bio.de : '';
  const catchphrase = document.createElement('span');
  catchphrase.className = 'cast-catch';
  catchphrase.textContent = c.catch ? `„${c.catch.de}“` : '';
  info.append(strong, sub, bio, catchphrase);

  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.hidden = true;
  const pick = document.createElement('button');
  pick.type = 'button';
  pick.className = 'cast-btn';
  pick.textContent = 'Bild wählen';
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'cast-btn cast-btn-ghost';
  reset.textContent = 'Zurücksetzen';
  const syncReset = async () => { reset.hidden = !(await getCustom(c.id)); };
  pick.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const f = input.files && input.files[0];
    if (!f) return;
    pick.disabled = true;
    try { await setAvatar(c.id, f); } catch { pick.textContent = 'Fehler — anderes Bild?'; }
    pick.disabled = false;
    input.value = '';
    syncReset();
  });
  reset.addEventListener('click', async () => { await clearAvatar(c.id); syncReset(); });
  syncReset();
  const btns = document.createElement('div');
  btns.className = 'cast-btns';
  btns.append(pick, reset);
  row.append(avatarImg(c.id, 52), info, btns, input);
  return row;
}

/** Quick import: pick several photos at once and assign each to a character in one go. */
function quickImport() {
  const box = document.createElement('div');
  box.className = 'cast-import';
  const head = document.createElement('div');
  head.className = 'cast-import-head';
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.multiple = true;
  input.hidden = true;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cast-btn';
  btn.textContent = 'Mehrere Bilder importieren';
  btn.addEventListener('click', () => input.click());
  const hint = document.createElement('span');
  hint.className = 'cast-import-hint';
  hint.textContent = 'Wähle mehrere Fotos aus und ordne sie den Figuren zu — sie werden dann die Avatare.';
  head.append(btn, hint);

  const list = document.createElement('div');
  list.className = 'cast-import-list';
  const actions = document.createElement('div');
  actions.className = 'cast-import-actions';
  actions.hidden = true;
  const apply = document.createElement('button');
  apply.type = 'button';
  apply.className = 'cast-btn';
  apply.textContent = 'Alle übernehmen';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'cast-btn cast-btn-ghost';
  cancel.textContent = 'Abbrechen';
  actions.append(apply, cancel);

  let rows = [];
  const clear = () => {
    rows.forEach((r) => URL.revokeObjectURL(r.url));
    rows = [];
    list.textContent = '';
    actions.hidden = true;
    input.value = '';
  };
  input.addEventListener('change', async () => {
    clear();
    const files = [...(input.files || [])];
    if (!files.length) return;
    // Pre-assign to characters that still use the emblem, in roster order.
    const unset = [];
    for (const c of CHARACTERS) { if (!(await getCustom(c.id))) unset.push(c.id); }
    files.forEach((f, i) => {
      const url = URL.createObjectURL(f);
      const r = document.createElement('div');
      r.className = 'cast-import-row';
      const img = document.createElement('img');
      img.className = 'cast-avatar';
      img.width = img.height = 44;
      img.src = url;
      const sel = document.createElement('select');
      sel.className = 'cast-select';
      for (const c of CHARACTERS) {
        const o = document.createElement('option');
        o.value = c.id;
        o.textContent = `${c.name} — ${c.role}`;
        sel.append(o);
      }
      sel.value = unset[i] || CHARACTERS[i % CHARACTERS.length].id;
      r.append(img, sel);
      list.append(r);
      rows.push({ file: f, url, select: sel });
    });
    actions.hidden = false;
  });
  apply.addEventListener('click', async () => {
    apply.disabled = true;
    for (const r of rows) { try { await setAvatar(r.select.value, r.file); } catch { /* skip bad image */ } }
    apply.disabled = false;
    clear();
  });
  cancel.addEventListener('click', clear);
  box.append(head, input, list, actions);
  return box;
}

/** Settings section: characters grouped by category, each with a Steckbrief and "Bild wählen". */
function settingsPanel() {
  injectCSS();
  const wrap = document.createElement('div');
  wrap.className = 'cast-settings';
  const note = document.createElement('p');
  note.className = 'cast-note';
  note.textContent = 'Setze für jede Figur dein eigenes Bild aus deinen Fotos — es wird dann der Avatar, überall. Alles bleibt nur auf diesem Gerät und wird nie hochgeladen.';
  wrap.append(note);
  wrap.append(quickImport());
  for (const cat of CATEGORIES) {
    const members = CHARACTERS.filter((c) => c.cat === cat.id);
    if (!members.length) continue;
    const head = document.createElement('div');
    head.className = 'cast-cat';
    head.textContent = cat.label;
    wrap.append(head);
    for (const c of members) wrap.append(characterRow(c));
  }
  return wrap;
}

let cssDone = false;
function injectCSS() {
  if (cssDone || typeof document === 'undefined') return;
  cssDone = true;
  const s = document.createElement('style');
  s.textContent = `
.cast-avatar{border-radius:50%;object-fit:cover;flex:none;box-shadow:0 0 0 2px var(--accent-2,#e9c46a),0 1px 4px rgba(0,0,0,.18);background:#fff}
.cast-bubble{display:flex;gap:10px;align-items:flex-start;margin:10px 0;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cast-body{position:relative;background:var(--card,#fff);color:var(--text,#1b1f2a);border:1px solid var(--line,#d9dce3);border-radius:14px;border-top-left-radius:4px;padding:8px 12px;box-shadow:0 1px 3px rgba(0,0,0,.08);max-width:100%}
.cast-who{font-size:12px;font-weight:700;letter-spacing:.02em;color:var(--accent,#c62828);margin-bottom:2px}
.cast-de{font-size:15px;line-height:1.35}
.cast-speak{flex:none;align-self:center;width:44px;height:44px;margin-left:-6px;border:0;background:none;color:var(--accent,#c62828);border-radius:50%;display:grid;place-items:center;cursor:pointer}
.cast-speak.speaking{animation:castPulse 1s ease-in-out infinite}
@keyframes castPulse{50%{opacity:.45}}
.cast-en{font-size:13px;line-height:1.3;color:var(--muted,#6b7280);max-height:0;overflow:hidden;transition:max-height .2s ease}
.cast-bubble.show-en .cast-en{max-height:60px;margin-top:3px}
.cast-settings{display:flex;flex-direction:column;gap:8px}
.cast-note{font-size:13px;color:var(--muted,#6b7280);margin:0 0 4px}
.cast-cat{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--accent,#c62828);margin:12px 0 2px}
.cast-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line,#e5e7eb)}
.cast-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.cast-info .cast-sub{font-size:12px;color:var(--muted,#6b7280);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cast-info .cast-bio{font-size:12px;color:var(--muted,#6b7280);line-height:1.3}
.cast-info .cast-catch{font-size:12px;color:var(--accent,#c62828);font-style:italic;line-height:1.3}
.cast-btns{display:flex;flex-direction:column;gap:4px;align-items:stretch;flex:none}
.cast-btn{min-height:36px;padding:6px 12px;border-radius:10px;border:0;background:var(--accent,#c62828);color:#fff;font:inherit;font-size:13px;font-weight:600}
.cast-btn-ghost{background:transparent;color:var(--muted,#6b7280);border:1px solid var(--line,#d1d5db)}
.cast-import{display:flex;flex-direction:column;gap:8px;padding:10px;border:1px dashed var(--line,#cbd2dc);border-radius:12px;margin-bottom:4px}
.cast-import-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.cast-import-hint{font-size:12px;color:var(--muted,#6b7280);flex:1;min-width:140px}
.cast-import-list{display:flex;flex-direction:column;gap:6px}
.cast-import-row{display:flex;align-items:center;gap:10px}
.cast-select{flex:1;min-width:0;min-height:38px;border-radius:8px;border:1px solid var(--line,#cbd2dc);background:var(--card,#fff);color:var(--text,#1b1f2a);font:inherit;font-size:13px;padding:4px 8px}
.cast-import-actions{display:flex;gap:8px}
.cast-import-actions .cast-btn{flex:1}
@media (prefers-reduced-motion:reduce){.cast-en{transition:none}}`;
  document.head.append(s);
}

/** Any picture key (e.g. 'mord:hotel:paul'): own on-device picture URL or null, and change notifications. */
const customURL = (key) => getCustom(key);
function onAvatarChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export const cast = { characters: CHARACTERS, categories: CATEGORIES, lines: LINES, line, bubble, avatarImg, emblemURL, settingsPanel, setAvatar, clearAvatar, setDefaults, active, customURL, onAvatarChange };
