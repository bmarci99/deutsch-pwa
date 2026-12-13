import { suspectPortrait } from './portraits.js';
// Mordfälle: original interactive murder mysteries for the Verhör tab. Question every person (each is its own AI chat),
// collect clues in the Notizbuch, show evidence, then accuse the culprit in front of Inspektor Megure.
// Stories, people and places are invented (Frankfurt settings); no plots or dialogue from the series.
//
// case: {id, title, place, level, start?:[clue ids known from the briefing], teaser:[de,en], briefing:[de,en], clues:{id:[de,en, fact for the AI]},
//        people:[{id, name, role, persona, knows:[clue ids], hides, culprit?, opener:[de,en]}],
//        solution:{culprit, motive, method, proof:[clue ids]}}

export const CASES = [
  {
    id: 'weihnachtsmarkt', title: 'Gift am Glühweinstand', place: 'Weihnachtsmarkt am Römerberg', level: 'B1',
    teaser: ['Ein Glühweinverkäufer bricht mitten im Trubel tot zusammen. Gift in seiner Lieblingstasse?', 'A mulled-wine seller collapses dead in the middle of the crowd. Poison in his favourite mug?'],
    briefing: ['Klaus Reinhardt (58), Besitzer des Glühweinstands „Zum Rentier“, ist gestern um 20:15 Uhr hinter seiner Theke zusammengebrochen und gestorben. Er wurde vergiftet. Vier Personen waren in der Nähe. Finden Sie heraus, wer es war!', 'Klaus Reinhardt (58), owner of the mulled-wine stand "Zum Rentier", collapsed behind his counter at 8:15 pm yesterday and died. He was poisoned. Four people were nearby. Find out who did it!'],
    clues: {
      tasse: ['Das Gift war nur in Klaus’ persönlicher Rentier-Tasse.', 'The poison was only in Klaus\'s personal reindeer mug.', 'The poison (a heart medication overdose) was found ONLY in Klaus\'s personal reindeer mug, which always stood on the shelf behind the counter. Customers\' mugs were clean.'],
      zucker: ['Monika Hart kam um 19:40 Uhr an den Stand, um Zucker zu leihen.', 'Monika Hart came to the stand at 7:40 pm to borrow sugar.', 'At about 7:40 pm Monika Hart (from the crêpe stand next door) came behind the counter to borrow sugar and stood right next to the mug shelf for a minute.'],
      schulden: ['Monika schuldete Klaus 20.000 Euro – er wollte das Geld sofort zurück.', 'Monika owed Klaus 20,000 euros — he wanted the money back at once.', 'Monika owed Klaus 20,000 euros. Last week Klaus told her she had to pay everything back by Christmas or he would take her crêpe stand (it was security for the loan).'],
      handschuhe: ['Eine Frau mit grünen Handschuhen griff um 19:40 Uhr nach dem Tassenregal.', 'A woman with green gloves reached for the mug shelf at 7:40 pm.', 'The street musician saw a woman with green knitted gloves reach towards the mug shelf behind the counter at about 7:40 pm. He did not see her face.'],
      gruen: ['Monika trägt grüne Strickhandschuhe.', 'Monika wears green knitted gloves.', 'Monika always wears green knitted gloves at work.'],
      alibi: ['Monika behauptet, sie hat ihren Stand den ganzen Abend nicht verlassen.', 'Monika claims she didn\'t leave her stand all evening.', 'Monika claims she never left her own stand the whole evening (a lie).'],
    },
    people: [
      { id: 'sabine', name: 'Sabine Reinhardt', role: 'Ehefrau', knows: ['schulden', 'tasse'],
        persona: 'The victim\'s wife, 55, tired and bitter rather than sad; the marriage was unhappy and she gets a life insurance payout — she knows this makes her look suspicious and is defensive about it. She was at home until 19:30 and arrived at the stand at 20:00.',
        hides: 'She has a lover (Herr Brandt, a baker) and was with him until 19:30; she only admits it when pressed hard about her whereabouts.',
        opener: ['Sie sind also die Detektivin? Ich weiß, was alle denken: die Ehefrau war’s. Aber ich habe meinen Mann nicht umgebracht.', 'So you\'re the detective? I know what everyone thinks: the wife did it. But I didn\'t kill my husband.'] },
      { id: 'timo', name: 'Timo Kessler', role: 'Aushilfe am Stand', knows: ['zucker', 'tasse'],
        persona: 'Student, 23, worked at the stand; Klaus fired him yesterday afternoon for being late, and they shouted at each other — he is angry and nervous because he knows that makes him a suspect. Talks fast, uses casual German.',
        hides: 'He took 50 euros from the till on his last day ("my wages"); admits it only if accused of hiding something.',
        opener: ['Ja, ich hab mit Klaus gestritten. Er hat mich rausgeworfen. Aber deshalb bringt man doch niemanden um, oder?', 'Yes, I argued with Klaus. He fired me. But you don\'t kill someone for that, do you?'] },
      { id: 'monika', name: 'Monika Hart', role: 'Crêpes-Stand nebenan', culprit: true, knows: ['alibi', 'gruen'],
        persona: 'Owner of the crêpe stand next door, 47, warm and chatty on the surface, offers everyone a crêpe; gets sharp and tense when money or the evening is mentioned.',
        hides: 'She is the murderer. She lies that she never left her stand. She denies the debt at first ("we were friends, he helped me a bit"). If confronted with the green gloves, she claims many women wear green gloves.',
        opener: ['Ach, wie schrecklich! Der arme Klaus … Wollen Sie einen Crêpe? Fragen Sie ruhig, ich helfe gern.', 'Oh, how terrible! Poor Klaus … Would you like a crêpe? Go ahead and ask, I\'m happy to help.'] },
      { id: 'petrov', name: 'Herr Petrov', role: 'Straßenmusiker', knows: ['handschuhe', 'gruen'],
        persona: 'Bulgarian street musician, 64, plays the accordion opposite the stand every evening; observant, poetic, slightly slow German with funny comparisons; likes Klaus because he gave him free Glühwein.',
        hides: 'Nothing important — but he only mentions the green gloves when asked what he saw behind the counter, and he only connects them to Monika if asked who wears green gloves.',
        opener: ['Guten Abend. Jeden Abend spiele ich hier, und jeden Abend hat Klaus mir einen Glühwein gebracht. Gestern nicht mehr …', 'Good evening. Every evening I play here, and every evening Klaus brought me a mulled wine. Not yesterday …'] },
    ],
    solution: { culprit: 'monika', motive: 'She owed Klaus 20,000 euros and he was going to take her stand.', method: 'When she "borrowed sugar" at 7:40 pm she put an overdose of heart medication into his personal reindeer mug.', proof: ['zucker', 'handschuhe', 'schulden'] },
  },

  {
    id: 'hotel', title: 'Zimmer 512', place: 'Hotel Mainblick', level: 'B1',
    teaser: ['Ein Bestsellerautor liegt tot in seinem verschlossenen Hotelzimmer. Niemand kann hinein – oder doch?', 'A bestselling author lies dead in his locked hotel room. Nobody can get in — or can they?'],
    briefing: ['Der Autor Felix Moran (49) wurde heute Morgen tot in Zimmer 512 des Hotels Mainblick gefunden. Er wurde mit einer schweren Bronzefigur erschlagen. Tatzeit: gegen 23 Uhr. Die Tür war verschlossen. Befragen Sie die vier Personen, die gestern Abend im Hotel waren.', 'The author Felix Moran (49) was found dead this morning in room 512 of the Hotel Mainblick. He was struck with a heavy bronze figure. Time of death: around 11 pm. The door was locked. Question the four people who were at the hotel last night.'],
    clues: {
      karte: ['Das Türschloss zeigt: Um 22:55 Uhr wurde Zimmer 512 mit einer zweiten Karte geöffnet.', 'The door lock shows: at 10:55 pm room 512 was opened with a second key card.', 'The electronic lock log shows room 512 was opened at 22:55 with a SECOND key card, not Felix\'s own.'],
      ersatz: ['Um 22:50 Uhr gab der Nachtportier „Herrn Moran“ eine Ersatzkarte.', 'At 10:50 pm the night porter gave "Herr Moran" a replacement card.', 'At 22:50 the night porter issued a replacement key card for room 512 to a man who said "Moran, ich habe mich ausgesperrt". The porter assumed it was Felix. The man\'s left hand was bandaged.'],
      verband: ['Paul Moran hat einen Verband an der linken Hand.', 'Paul Moran has a bandage on his left hand.', 'Paul Moran has a fresh bandage on his left hand ("a kitchen accident").'],
      quittung: ['Pauls Barquittung aus Sachsenhausen endet schon um 22:15 Uhr.', 'Paul\'s bar receipt from Sachsenhausen ends at 10:15 pm already.', 'Paul\'s alibi is a bar in Sachsenhausen "until midnight", but his own receipt is timed 22:15. The bar is 10 minutes from the hotel.'],
      haus: ['Felix wollte das Elternhaus verkaufen – Paul war strikt dagegen.', 'Felix wanted to sell the parents\' house — Paul was strictly against it.', 'Felix wanted to sell the parents\' house in Bad Homburg, which Paul lives in for free. They had a loud quarrel about it at dinner two days ago.'],
      streit: ['Lena Vogt hatte am Abend Streit mit Felix wegen eines Vertrags.', 'Lena Vogt argued with Felix about a contract in the evening.', 'Felix\'s editor Lena argued with him at 21:00 in the hotel bar about a late manuscript (a red herring — she left the hotel at 21:30, the taxi app shows it).'],
    },
    people: [
      { id: 'paul', name: 'Paul Moran', role: 'Bruder des Opfers', culprit: true, knows: ['verband', 'quittung'],
        persona: 'The victim\'s younger brother, 44, a failed musician; acts shocked and grieving, speaks a bit theatrically, and quickly points at the editor Lena ("Die beiden haben sich gestritten!").',
        hides: 'He is the murderer. He claims he was in a bar in Sachsenhausen until midnight and proudly shows the receipt (not noticing the time on it). Says the bandage is from cutting vegetables. Denies being at the hotel.',
        opener: ['Mein Bruder … ich kann es nicht glauben. Ich war die ganze Nacht in Sachsenhausen. Fragen Sie lieber mal seine Lektorin!', 'My brother … I can\'t believe it. I was in Sachsenhausen all night. You\'d better ask his editor!'] },
      { id: 'lena', name: 'Lena Vogt', role: 'Lektorin', knows: ['streit', 'haus'],
        persona: 'Felix\'s editor at a Frankfurt publisher, 38, precise, cool, ironic, a little arrogant; admits the quarrel openly because she has nothing to hide about the time of death.',
        hides: 'She was secretly going to move to another publisher and take Felix with her; only admits it if asked why the contract mattered so much.',
        opener: ['Ja, ich habe mit Felix gestritten. Das macht man mit Autoren, die nie pünktlich liefern. Aber um halb zehn war ich weg.', 'Yes, I argued with Felix. That\'s what you do with authors who never deliver on time. But I was gone by half past nine.'] },
      { id: 'ahmet', name: 'Ahmet Yıldız', role: 'Nachtportier', knows: ['ersatz', 'karte'],
        persona: 'Night porter, 29, friendly, conscientious, worried he will lose his job for giving out a key card without checking the ID. Speaks politely, a little nervously.',
        hides: 'That he did not check the ID — he only admits the card handover when asked whether anyone came to the desk or about the key cards, and mentions the bandaged hand only if asked how the man looked.',
        opener: ['Guten Morgen. Ich hatte Nachtdienst. Es war eine ruhige Nacht … dachte ich jedenfalls.', 'Good morning. I was on the night shift. It was a quiet night … or so I thought.'] },
      { id: 'clara', name: 'Clara Weiß', role: 'Ex-Freundin', knows: ['haus', 'streit'],
        persona: 'Felix\'s ex-girlfriend, 46, photographer, emotional and honest; she came to the hotel lobby at 23:30 to give back a book, the receptionist told her Felix wasn\'t answering, so she left. She still cared about him.',
        hides: 'She read a message on Felix\'s phone last week from Paul: "Wenn du das Haus verkaufst, wirst du es bereuen." She only mentions it when asked about Felix\'s family or enemies.',
        opener: ['Ich war um halb zwölf in der Lobby, ja. Ich wollte ihm nur ein Buch zurückgeben. Er hat nicht aufgemacht …', 'I was in the lobby at half past eleven, yes. I only wanted to give him a book back. He didn\'t open the door …'] },
    ],
    solution: { culprit: 'paul', motive: 'Felix wanted to sell their parents\' house where Paul lives.', method: 'Paul left the bar at 22:15, got a replacement key card at 22:50 by saying "Moran", entered at 22:55 and struck Felix.', proof: ['ersatz', 'verband', 'quittung'] },
  },

  {
    id: 'museum', title: 'Das falsche Blau', place: 'Museum am Mainufer', level: 'B2',
    teaser: ['Ein Kurator stirbt nachts in der Restaurierungswerkstatt. Er war einer Fälschung auf der Spur.', 'A curator dies at night in the restoration workshop. He was on the trail of a forgery.'],
    briefing: ['Dr. Ernst Haller (61), Kurator des Museums am Mainufer, wurde gestern gegen 21:30 Uhr in der Restaurierungswerkstatt erschlagen. Es gibt keine Einbruchsspuren – der Täter kannte sich im Museum aus. Vier Personen hatten an diesem Abend Zugang.', 'Dr. Ernst Haller (61), curator of the Museum am Mainufer, was struck dead in the restoration workshop yesterday at around 9:30 pm. There are no signs of a break-in — the culprit knew the museum. Four people had access that evening.'],
    clues: {
      notiz: ['Hallers Notiz: „Das Blau stimmt nicht – dieses Pigment gibt es erst seit 1950!“', 'Haller\'s note: "The blue is wrong — this pigment only exists since 1950!"', 'Haller\'s notebook (now with the director): "Das Blau im Van-der-Meulen stimmt nicht – Pigment erst seit 1950! Wer hat das Bild zuletzt restauriert?" — the painting was last restored by Markus Lind.'],
      schlaf: ['Der Nachtwächter hat von 21 bis 22 Uhr geschlafen – niemand hat kontrolliert.', 'The night watchman slept from 9 to 10 pm — nobody checked.', 'The night watchman Bernd did not do his 21:15 round; he was asleep in the guard room from about 21:00 to 22:00.'],
      parkhaus: ['Markus Linds Auto stand bis 21:45 Uhr in der Museumsgarage.', 'Markus Lind\'s car stayed in the museum garage until 9:45 pm.', 'The garage barrier log (kept by the night watchman) shows Markus Lind\'s car left at 21:45 — although Markus says he went home at 20:00.'],
      verkauf: ['Markus hat Viktor Graf letzten Monat privat ein altes Gemälde verkauft.', 'Markus privately sold Viktor Graf an old painting last month.', 'Last month the art dealer Viktor Graf bought an "old Dutch painting from a private collection" from Markus Lind for 180,000 euros in cash — it was the original; Markus had replaced it with his own forgery.'],
      farbe: ['An Markus’ Ärmel klebt frisches Ultramarinblau.', 'There is fresh ultramarine blue on Markus\'s sleeve.', 'There is a fresh stain of ultramarine paint on Markus\'s cuff — the same blue that was on the workbench where Haller died.'],
      budget: ['Die Direktorin wollte Haller wegen Budgetstreit entlassen.', 'The director wanted to fire Haller over a budget dispute.', 'Director Stein wanted Haller fired because he blocked her expensive exhibition plans (red herring; she was at a dinner with the mayor 20:00–23:00).'],
    },
    people: [
      { id: 'stein', name: 'Dr. Ursula Stein', role: 'Museumsdirektorin', knows: ['notiz', 'budget'],
        persona: 'Director, 56, ambitious, elegant, speaks in long, formal, slightly bureaucratic B2 sentences; worried about the museum\'s reputation more than about Haller.',
        hides: 'That she wanted to fire Haller — only admits it when asked about conflicts; and she has Haller\'s notebook but mentions the forgery note only when asked what Haller was working on.',
        opener: ['Eine Tragödie für unser Haus. Ich hoffe, wir können die Sache diskret behandeln. Was möchten Sie wissen?', 'A tragedy for our museum. I hope we can handle this discreetly. What would you like to know?'] },
      { id: 'markus', name: 'Markus Lind', role: 'Restaurator', culprit: true, knows: ['farbe'],
        persona: 'Restorer, 42, calm, charming, very knowledgeable about art and happy to lecture about pigments; becomes cold and precise under pressure.',
        hides: 'He is the murderer and the forger. Claims he left at 20:00. Explains the paint on his sleeve as "from this morning". Denies selling anything to Viktor ("I\'m a restorer, not a dealer").',
        opener: ['Ernst war ein Kollege, den ich sehr geschätzt habe. Ich bin um acht nach Hause gegangen – leider. Vielleicht hätte ich ihm helfen können.', 'Ernst was a colleague I valued very much. I went home at eight — unfortunately. Maybe I could have helped him.'] },
      { id: 'bernd', name: 'Bernd Kowalski', role: 'Nachtwächter', knows: ['schlaf', 'parkhaus'],
        persona: 'Night watchman, 60, gruff Frankfurt type, a bit of dialect ("gell", "babbel net"), proud of 30 years of service; ashamed and defensive.',
        hides: 'That he fell asleep — insists he did all his rounds until pressed or caught in a contradiction. Mentions the garage log only if asked about cars, the garage or who was still in the building.',
        opener: ['Dreißig Jahre mach ich den Job, gell. Und so was ist noch nie passiert.', 'Thirty years I\'ve been doing this job, you know. And nothing like this has ever happened.'] },
      { id: 'viktor', name: 'Viktor Graf', role: 'Kunsthändler', knows: ['verkauf'],
        persona: 'Art dealer from Vienna, 50, smooth, vain, uses Austrian expressions ("Servus", "eh"), very nervous because buying a painting with an unclear history could ruin him.',
        hides: 'The cash purchase from Markus — only admits it if the learner mentions the forgery or Markus, or threatens with the police.',
        opener: ['Servus. Ich war gestern nur kurz im Museum, ein Geschäftstermin mit der Direktorin. Mit diesem … Unglück habe ich nichts zu tun.', 'Hello. I was only at the museum briefly yesterday, a business meeting with the director. I have nothing to do with this … misfortune.'] },
    ],
    solution: { culprit: 'markus', motive: 'Haller discovered that Markus had replaced the original painting with a forgery and sold the original.', method: 'Markus stayed in the museum, used the watchman\'s sleep, struck Haller in the workshop and drove off at 21:45.', proof: ['notiz', 'parkhaus', 'verkauf'] },
  },

  {
    id: 'schiff', title: 'Feuerwerk über dem Main', place: 'Partyschiff „Mainperle“', level: 'B1', start: ['schlafmittel'],
    teaser: ['Während das Feuerwerk alle Blicke nach oben zieht, verschwindet ein Start-up-Gründer im Fluss.', 'While the fireworks draw everyone\'s eyes upwards, a start-up founder disappears into the river.'],
    briefing: ['Jonas Wolf (34), Gründer der App „Fahrly“, ist gestern bei einer Firmenfeier auf dem Schiff „Mainperle“ über Bord gegangen und ertrunken. Um 21:50 Uhr begann das Feuerwerk – danach war er weg. Ein Unfall? Die Obduktion sagt etwas anderes.', 'Jonas Wolf (34), founder of the app "Fahrly", went overboard and drowned at a company party on the boat "Mainperle" yesterday. At 9:50 pm the fireworks began — afterwards he was gone. An accident? The autopsy says otherwise.'],
    clues: {
      schlafmittel: ['In Jonas’ Blut war ein starkes Schlafmittel.', 'There was a strong sleeping pill in Jonas\'s blood.', 'The autopsy found a strong sleeping drug in Jonas\'s blood — he was drowsy when he fell.'],
      flasche: ['Jonas trank nur aus einer Sektflasche, die Herr Dietrich mitgebracht hatte.', 'Jonas only drank from a bottle of sparkling wine that Herr Dietrich had brought.', 'Jonas drank only from a special bottle of champagne that the investor Dietrich brought "as a gift for the boss"; Dietrich poured it for him himself. Nobody else drank from it.'],
      polizei: ['Jonas am Telefon: „Am Montag gehe ich zur Polizei – wegen dem Geld.“', 'Jonas on the phone: "On Monday I\'m going to the police — about the money."', 'At about 21:00 Selin heard Jonas say on the phone: "Am Montag gehe ich zur Polizei. Das mit dem Geld lasse ich mir nicht gefallen."'],
      geld: ['Auf dem Firmenkonto fehlen zwei Millionen Euro.', 'Two million euros are missing from the company account.', 'Two million euros are missing from the company account; only Jonas and the investor Dietrich had access to it.'],
      heck: ['Während des Feuerwerks kam Dietrich allein vom dunklen Heck zurück – mit nassem Ärmel.', 'During the fireworks Dietrich came back alone from the dark stern — with a wet sleeve.', 'During the fireworks (about 21:55) the waiter saw Dietrich come back alone from the dark stern of the boat, his right sleeve wet up to the elbow.'],
      bug: ['Dietrich sagt, er hat das Feuerwerk vorne am Bug angeschaut.', 'Dietrich says he watched the fireworks at the bow.', 'Dietrich claims he was at the front (Bug) the whole time watching the fireworks (a lie).'],
    },
    people: [
      { id: 'mia', name: 'Mia Berg', role: 'Mitgründerin', knows: ['geld'],
        persona: 'Co-founder, 33, tech nerd, direct and sarcastic, uses some English start-up words; she and Jonas had argued for weeks because he wanted to push her out — she openly admits she was angry with him.',
        hides: 'She discovered the missing two million herself last week and thought Jonas had taken it; mentions it only if asked about money or the company.',
        opener: ['Ja, wir hatten Streit. Jonas wollte mich aus der Firma drängen. Aber ich bring doch niemanden um – ich schreibe Code.', 'Yes, we argued. Jonas wanted to push me out of the company. But I don\'t kill people — I write code.'] },
      { id: 'selin', name: 'Selin Aydın', role: 'Freundin des Opfers', knows: ['polizei'],
        persona: 'Jonas\'s girlfriend, 29, lawyer, shocked and angry, very sure it wasn\'t an accident; jealous of Mia (red herring) and says so.',
        hides: 'She had sent Jonas angry jealous messages that evening; admits it if asked about their relationship. Mentions the phone call only if asked what Jonas did or said that evening.',
        opener: ['Das war kein Unfall. Jonas konnte gut schwimmen! Irgendjemand auf diesem Schiff lügt.', 'That was no accident. Jonas could swim well! Someone on this boat is lying.'] },
      { id: 'luca', name: 'Luca Romano', role: 'Kellner', knows: ['flasche', 'heck'],
        persona: 'Waiter, 25, student from Sicily working in Frankfurt, cheerful, notices everything about drinks and guests, a bit of Italian mixed in ("Mamma mia").',
        hides: 'He was smoking secretly at the side of the boat during the fireworks (not allowed) — that is why he saw Dietrich. He only tells it when asked where he was during the fireworks or what he saw.',
        opener: ['Buonasera … also, guten Abend. Ich habe die ganze Zeit Getränke serviert. Was möchten Sie wissen?', 'Buonasera … I mean, good evening. I was serving drinks the whole time. What would you like to know?'] },
      { id: 'dietrich', name: 'Rolf Dietrich', role: 'Investor', culprit: true, knows: ['bug'],
        persona: 'Investor, 58, polished, generous, speaks like a businessman ("Lassen Sie uns das sachlich betrachten"), patronising towards young people.',
        hides: 'He is the murderer: he embezzled two million and Jonas found out. Claims he watched the fireworks at the bow. Says the champagne was "just a gift". Denies any money problems.',
        opener: ['Ein tragischer Unfall. Jonas hatte zu viel getrunken, fürchte ich. Lassen Sie uns das sachlich betrachten.', 'A tragic accident. Jonas had drunk too much, I\'m afraid. Let\'s look at this objectively.'] },
    ],
    solution: { culprit: 'dietrich', motive: 'Jonas found out that Dietrich had embezzled two million euros and wanted to go to the police on Monday.', method: 'Dietrich put a sleeping drug in the champagne he gave Jonas and pushed him over the railing at the dark stern during the fireworks.', proof: ['flasche', 'heck', 'geld'] },
  },

  {
    id: 'villa', title: 'Die Melodie der Lüge', place: 'Villa Albrecht im Taunus', level: 'B2',
    teaser: ['Alle hörten den Neffen Klavier spielen, als der Hausherr starb. Ein perfektes Alibi?', 'Everyone heard the nephew playing the piano when the master of the house died. A perfect alibi?'],
    briefing: ['Heinrich von Albrecht (79) wurde an seinem Geburtstag tot in seiner Bibliothek gefunden – erschlagen mit einem Briefbeschwerer. Laut Gerichtsmedizin starb er zwischen 20:40 und 21:00 Uhr. Die Familie war im Haus. Vier Personen stehen unter Verdacht.', 'Heinrich von Albrecht (79) was found dead in his library on his birthday — struck with a paperweight. According to forensics he died between 8:40 and 9:00 pm. The family was in the house. Four people are under suspicion.'],
    clues: {
      klavier: ['Von 20:30 bis 21:00 Uhr hörten alle Robert im Musikzimmer Klavier spielen.', 'From 8:30 to 9 pm everyone heard Robert playing the piano in the music room.', 'From 20:30 to 21:00 everyone in the salon heard Chopin from the music room, where Robert said he was practising — it seems to be a perfect alibi.'],
      wiederholung: ['Das Stück brach mitten im Takt ab und begann exakt gleich von vorn – wie eine Aufnahme.', 'The piece stopped mid-bar and started again exactly the same — like a recording.', 'The housekeeper noticed the Chopin piece stopped in the middle of a bar and restarted absolutely identically, "like a record", which Robert never does when he practises.'],
      lautsprecher: ['Hinter dem Klavier lag am nächsten Morgen ein kleiner Bluetooth-Lautsprecher.', 'The next morning there was a small Bluetooth speaker behind the piano.', 'The next morning the housekeeper found a small Bluetooth speaker hidden behind the piano. She kept it in the kitchen drawer.'],
      terrasse: ['Der Gärtner sah um 20:45 Uhr jemanden mit Handylicht auf der Terrasse vor der Bibliothek – Robert.', 'At 8:45 pm the gardener saw someone with a phone light on the terrace outside the library — Robert.', 'At 20:45 the gardener, smoking behind the hedge, saw Robert walk along the terrace to the library\'s French window, using his phone as a torch.'],
      testament: ['Heinrich hatte letzte Woche sein Testament geändert – Robert sollte nichts erben.', 'Heinrich had changed his will last week — Robert was to inherit nothing.', 'Last week Heinrich changed his will and disinherited Robert because of his gambling debts (about 300,000 euros). Robert found out two days ago.'],
      streit: ['Helene hatte mit ihrem Vater heftig über Geld gestritten.', 'Helene had a fierce argument with her father about money.', 'Helene, the daughter, argued with her father loudly at lunch because he refused to fund her gallery (red herring; she was in the salon the whole evening, everyone saw her).'],
    },
    people: [
      { id: 'helene', name: 'Helene von Albrecht', role: 'Tochter', knows: ['klavier', 'streit', 'testament'],
        persona: 'The daughter, 50, gallery owner, proud, sharp-tongued, grieving in her own cold way; she defends Robert at first ("Er hat doch Klavier gespielt, wir haben es alle gehört!").',
        hides: 'The argument with her father about money; admits it when asked. Knows about the changed will (her father told her) and mentions it if asked about inheritance or who benefits.',
        opener: ['Mein Vater war ein schwieriger Mann. Aber so ein Ende hat niemand verdient. Wir waren alle im Salon – außer Robert, der hat Klavier gespielt.', 'My father was a difficult man. But nobody deserves an end like that. We were all in the salon — except Robert, he was playing the piano.'] },
      { id: 'robert', name: 'Robert Albrecht', role: 'Neffe', culprit: true, knows: ['klavier'],
        persona: 'The nephew, 35, charming, witty, a talented pianist and a gambler; always relaxed, makes jokes even now; uses elegant B2 German.',
        hides: 'He is the murderer. His alibi is a recording played over a hidden speaker while he went over the terrace to the library. He denies knowing about the will, denies having debts and says he never left the music room.',
        opener: ['Ich habe für Onkel Heinrich Chopin gespielt – sein Lieblingsstück. Und während ich spielte … es ist unfassbar.', 'I was playing Chopin for Uncle Heinrich — his favourite piece. And while I was playing … it\'s unbelievable.'] },
      { id: 'kraemer', name: 'Frau Krämer', role: 'Haushälterin', knows: ['wiederholung', 'lautsprecher'],
        persona: 'Housekeeper for 25 years, 63, loyal, observant, very correct, slightly old-fashioned German; she loved Heinrich and is deeply upset.',
        hides: 'She thinks it is not her place to accuse the family; she mentions the repeated music only if asked about the piano or the music, and the speaker only if asked whether she found anything unusual.',
        opener: ['Fünfundzwanzig Jahre habe ich für Herrn von Albrecht gearbeitet. Fragen Sie, was Sie wollen – ich möchte, dass das aufgeklärt wird.', 'For twenty-five years I worked for Herr von Albrecht. Ask whatever you want — I want this solved.'] },
      { id: 'malik', name: 'Herr Malik', role: 'Gärtner', knows: ['terrasse'],
        persona: 'Gardener, 45, quiet, from Afghanistan, has lived in Germany for 20 years; was told yesterday he would be fired at the end of the year, so he fears he is the obvious suspect.',
        hides: 'He was secretly smoking behind the hedge (Heinrich hated smoking) — that\'s why he hesitates to say where he was. Tells what he saw on the terrace only when he trusts the detective or is asked directly where he was at 20:45.',
        opener: ['Ich weiß, ich soll Ende des Jahres gehen. Aber ich habe Herrn von Albrecht nichts getan. Ich war … draußen.', 'I know I\'m supposed to leave at the end of the year. But I didn\'t do anything to Herr von Albrecht. I was … outside.'] },
    ],
    solution: { culprit: 'robert', motive: 'Heinrich had disinherited him because of his gambling debts.', method: 'Robert played a recording over a hidden Bluetooth speaker as an alibi, went over the terrace into the library at 20:45 and struck his uncle.', proof: ['lautsprecher', 'terrasse', 'testament'] },
  },

  {
    id: 'stadion', title: 'Halbzeit', place: 'Stadion des FC Main 04', level: 'B2', start: ['flasche'],
    teaser: ['In der Halbzeitpause liegt der Sportdirektor tot in seinem Büro. Vergiftet – im eigenen Stadion.', 'At half-time the sporting director lies dead in his office. Poisoned — in his own stadium.'],
    briefing: ['Uwe Krämer (52), Sportdirektor des FC Main 04, wurde in der Halbzeitpause tot in seinem Büro unter der Tribüne gefunden. Er wurde mit einem Herzmedikament vergiftet. Anpfiff war um 15:00 Uhr. Vier Personen hatten Zugang zu seinem Büro.', 'Uwe Krämer (52), sporting director of FC Main 04, was found dead at half-time in his office under the stand. He was poisoned with a heart medication. Kick-off was at 3 pm. Four people had access to his office.'],
    clues: {
      flasche: ['Das Gift war in Krämers Sportgetränk.', 'The poison was in Krämer\'s sports drink.', 'The heart medication (a digitalis overdose) was in the bottle of isotonic drink on Krämer\'s desk, which he always drank during the first half.'],
      schrank: ['Der Medizinschrank wurde um 15:20 Uhr geöffnet – nur das medizinische Team hat einen Schlüssel.', 'The medicine cabinet was opened at 3:20 pm — only the medical team has a key.', 'The electronic medicine cabinet in the treatment room logged an opening at 15:20; only the medical staff (team doctor, who was in the stand, and physio Nina Scholz) have a key chip.'],
      doping: ['Vor zwei Jahren brach ein junger Spieler zusammen – Krämer hat Doping vertuscht.', 'Two years ago a young player collapsed — Krämer covered up doping.', 'Two years ago the young player Leon Scholz collapsed on the pitch with heart problems and had to end his career. Tom Becker has evidence that Krämer covered up a doping programme that caused it.'],
      bruder: ['Leon Scholz ist Nina Scholz’ jüngerer Bruder.', 'Leon Scholz is Nina Scholz\'s younger brother.', 'Leon Scholz, the player whose career ended, is the younger brother of the physio Nina Scholz.'],
      buero: ['Kevin sah um 15:25 Uhr Nina in Krämers Büro gehen – „mit Wasser für den Chef“.', 'Kevin saw Nina go into Krämer\'s office at 3:25 pm — "with water for the boss".', 'At 15:25, when Kevin came back from the treatment room with an ice pack, he saw Nina enter Krämer\'s office with a bottle, saying "Wasser für den Chef".'],
      bank: ['Die TV-Bilder zeigen: Nina war von 15:20 bis 15:35 Uhr nicht auf der Bank.', 'The TV footage shows: Nina was not on the bench from 3:20 to 3:35 pm.', 'Tom has TV footage showing the substitutes\' bench: Nina is missing from 15:20 to 15:35, although she claims she sat there the whole first half.'],
    },
    people: [
      { id: 'rossi', name: 'Dario Rossi', role: 'Trainer', knows: ['schrank'],
        persona: 'Head coach, 48, Italian, emotional, loud, very passionate about football; Krämer was going to fire him on Monday and they shouted at each other before the match (everyone heard it). Mixes in Italian words.',
        hides: 'He wanted to resign anyway and has an offer from another club — admits it only if asked about his future or the argument. Knows about the medicine cabinet rules if asked about medication or keys.',
        opener: ['Ja, wir haben gestritten! Vor dem Spiel, laut, alle haben es gehört. Aber ich stand neunzig Minuten an der Seitenlinie – fragen Sie die Kameras!', 'Yes, we argued! Before the match, loudly, everyone heard it. But I stood at the touchline for ninety minutes — ask the cameras!'] },
      { id: 'kevin', name: 'Kevin Adler', role: 'Stürmer', knows: ['buero'],
        persona: 'Star striker, 24, a bit arrogant, speaks youth slang ("krass", "Digga", "safe"); Krämer blocked his transfer to a big club, so he publicly said "Der Typ zerstört meine Karriere".',
        hides: 'He went to the treatment room with a minor injury at 15:20 (he was substituted early) — explains it only when asked where he was during the first half; then mentions seeing Nina only if asked whether he saw anyone.',
        opener: ['Ey, ich weiß, was in der Zeitung stand. Ja, Krämer hat meinen Wechsel blockiert. Aber ich bin doch kein Mörder, Digga.', 'Hey, I know what was in the paper. Yes, Krämer blocked my transfer. But I\'m not a murderer, man.'] },
      { id: 'nina', name: 'Nina Scholz', role: 'Physiotherapeutin', culprit: true, knows: ['schrank'],
        persona: 'Physiotherapist, 36, calm, caring, professional; well liked by the players; speaks softly and precisely; becomes very emotional when her brother is mentioned.',
        hides: 'She is the murderer: revenge for her brother Leon. Claims she sat on the bench the whole first half. Does not mention her brother unless asked about her family or the old doping case; then says "Das ist lange vorbei".',
        opener: ['Ich kann das alles nicht fassen. Ich saß die ganze erste Halbzeit auf der Bank, bei den Ersatzspielern. Wie kann ich helfen?', 'I can\'t grasp any of this. I sat on the bench the whole first half, with the substitutes. How can I help?'] },
      { id: 'tom', name: 'Tom Becker', role: 'Sportjournalist', knows: ['doping', 'bruder', 'bank'],
        persona: 'Investigative sports journalist, 41, cynical, ironic, a bit pushy; was about to publish a story about Krämer; wants an exclusive in return for information.',
        hides: 'His doping story; he shares it if the detective promises him the exclusive or asks about Krämer\'s enemies. Has the TV footage of the bench and shows it if asked about Nina\'s alibi or the bench.',
        opener: ['Tom Becker, Frankfurter Sportblatt. Krämer hatte mehr Feinde als Tore in dieser Saison. Wenn Sie mir eine Exklusivstory versprechen, erzähle ich Ihnen einiges.', 'Tom Becker, Frankfurter Sportblatt. Krämer had more enemies than goals this season. If you promise me an exclusive, I\'ll tell you a few things.'] },
    ],
    solution: { culprit: 'nina', motive: 'Revenge: Krämer covered up the doping that ended her brother Leon\'s career.', method: 'She took the heart medication from the medicine cabinet at 15:20 and put it into Krämer\'s sports drink at 15:25.', proof: ['schrank', 'buero', 'bank'] },
  },
];

/** On-device picture key for a suspect (cast.setAvatar / customURL). */
export const picKey = (caseId, personId) => `mord:${caseId}:${personId}`;
export const caseById = (id) => CASES.find((c) => c.id === id) || null;

// ---------------------------------------------------------------- notebook (localStorage, per case)
const KEY = (id) => `dd.mord.v1.${id}`;
/** {clues: [found ids, in order], solved}. Facts from the briefing (case.start) are in the notebook from the beginning. */
export function notebook(caseId) {
  const base = { clues: [...(caseById(caseId)?.start || [])], solved: false };
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY(caseId)) || '{}') }; } catch { return base; }
}
export function resetCase(caseId) {
  try {
    localStorage.removeItem(KEY(caseId));
    for (const k of Object.keys(localStorage)) if (k.startsWith(`dd.chat.v1.mord-${caseId}-`)) localStorage.removeItem(k);
  } catch { /* ignore */ }
}
export function saveNotebook(caseId, nb) { try { localStorage.setItem(KEY(caseId), JSON.stringify(nb)); } catch { /* ignore */ } }

// ---------------------------------------------------------------- scenarios for the chat
const MEGURE = { name: 'Inspektor Megure', cast: 'megure' };

function factsList(c, ids) { return ids.map((id) => `- [${id}] ${c.clues[id][2]}`).join('\n'); }

/** Chat scenario for one person in a case (found = clue ids already in the notebook). */
export function personScenario(c, personId, found = []) {
  const p = c.people.find((x) => x.id === personId);
  if (!p) return null;
  const foundTxt = found.length ? factsList(c, found) : '(none yet)';
  const guilt = p.culprit
    ? `YOU ARE THE MURDERER. ${c.solution.motive} ${c.solution.method} Never confess easily. Lie consistently as described. Only when the detective confronts you with at least two of these pieces of evidence — ${c.solution.proof.join(', ')} — (check the list of evidence the detective has found below) do you break down and confess, in character.`
    : 'You are innocent. You do not know who the murderer is, but you can have suspicions.';
  return {
    id: `mord-${c.id}-${p.id}`, group: 'mord', caseId: c.id, personId: p.id, level: c.level,
    title: `${p.name} · ${c.title}`, sub: p.role,
    partner: { name: p.name, role: p.role, pic: picKey(c.id, p.id), img: suspectPortrait(c.id, p.id) },
    ai: `This is an interactive murder-mystery role-play. Case: "${c.title}" at ${c.place}. Public facts: ${c.briefing[1]}
You are ${p.name}, ${p.role}. ${p.persona}
${guilt}
What you are hiding: ${p.hides}
YOUR KNOWLEDGE (clues you can reveal — each only when the detective asks a fitting question or presses you; never dump everything at once; one clue per reply at most):
${factsList(c, p.knows)}
Evidence the detective has ALREADY found (you may be confronted with it; react realistically — nervous, defensive, surprised):
${foundTxt}
Use "Sie" with the detective. Stay in character, answer like a real person in an interrogation (short, emotional, sometimes evasive). Never reveal the solution, never mention clue ids in "reply".`,
    user: 'a detective (Conan\'s partner) investigating the murder',
    goal: `Question ${p.name}. Find clues for your Notizbuch — and watch out for lies.`,
    missions: [], clueIds: p.knows,
    openers: [p.opener],
    focus: ['a1-questions', 'b1-indirect-questions', 'b1-praeteritum'],
  };
}

/** Conan as hint-giver: knows the solution, nudges without giving it away. */
export function conanHintScenario(c, found = []) {
  const people = c.people.map((p) => `${p.name} (${p.role})`).join(', ');
  return {
    id: `mord-${c.id}-conan`, group: 'mord', caseId: c.id, personId: 'conan', level: c.level,
    title: `Conan · ${c.title}`, sub: 'Tipps vom Meisterdetektiv',
    partner: { name: 'Conan', cast: 'conan' },
    ai: `You are Conan Edogawa, the brilliant detective in a child's body, helping your partner with the case "${c.title}" (${c.place}). ${c.briefing[1]}
People: ${people}.
You KNOW the solution: culprit ${c.people.find((p) => p.id === c.solution.culprit).name}. Motive: ${c.solution.motive} Method: ${c.solution.method}
All clues in the case: \n${factsList(c, Object.keys(c.clues))}
Clues your partner has already found:\n${found.length ? factsList(c, found) : '(none yet)'}
Help like a mentor: summarise what the found clues mean, point out contradictions, and suggest WHOM to question next and WHAT to ask — without naming the culprit. Only if your partner says "Ich gebe auf" or has found at least 4 clues and asks directly, you may confirm or reveal the culprit. Be cheeky and enthusiastic ("Moment mal …", "Denk nach, Partner!"). Short replies.`,
    user: 'Conan\'s partner, stuck on the case', goal: 'Get a hint from Conan without spoiling the solution.',
    missions: [], clueIds: [],
    openers: [['Na, Partner? Hängst du fest? Erzähl mir, was du bisher herausgefunden hast!', 'So, partner? Stuck? Tell me what you\'ve found out so far!']],
    focus: ['b1-konjunktiv-ii', 'b2-subjective-modals'],
  };
}

/** The accusation in front of Inspektor Megure. */
export function accusationScenario(c, found = []) {
  const culprit = c.people.find((p) => p.id === c.solution.culprit);
  return {
    id: `mord-${c.id}-anklage`, group: 'mord', caseId: c.id, personId: 'anklage', level: c.level,
    title: `Anklage · ${c.title}`, sub: 'Vor Inspektor Megure',
    partner: MEGURE,
    ai: `You are Inspektor Megure, a gruff, experienced, fair police inspector. The detective now presents their solution to the case "${c.title}" (${c.place}). ${c.briefing[1]}
TRUE SOLUTION (secret): culprit ${culprit.name}. Motive: ${c.solution.motive} Method: ${c.solution.method} Key evidence: ${c.solution.proof.map((id) => c.clues[id][2]).join(' | ')}
Clues the detective has actually found: \n${found.length ? factsList(c, found) : '(none)'}
Your job: listen, then cross-examine like a sceptical inspector ("Und wie beweisen Sie das?", "Das reicht nicht für eine Verhaftung."). Ask for the culprit, the motive and the evidence, one after another.
Missions: 0 = the detective names the CORRECT culprit (${culprit.name}); 1 = explains the motive correctly (roughly is fine); 2 = names at least two pieces of the key evidence or the method. Never mark a mission done for a wrong answer.
If the detective accuses the wrong person, say why the evidence doesn't hold, but don't reveal the right one. When all three missions are done, order the arrest dramatically ("Festnehmen!"), congratulate the detective and set finished true.`,
    user: 'the detective presenting the solution', goal: 'Name the culprit, the motive and the evidence. Megure only arrests if your case holds.',
    missions: ['Den Täter nennen', 'Das Motiv erklären', 'Die Beweise vorlegen'], clueIds: [],
    openers: [['So. Sie glauben also, Sie haben den Fall gelöst? Dann bin ich gespannt. Wer war es – und wie wollen Sie das beweisen?', 'So. You think you\'ve solved the case? Then I\'m curious. Who did it — and how do you intend to prove it?']],
    focus: ['b1-praeteritum', 'b1-plusquamperfekt', 'b2-subjective-modals', 'b2-concessive-consecutive'],
  };
}

/** Resolve a chat id like mord-<case>-<person|conan|anklage>. */
export function mordScenario(id) {
  const m = /^mord-([a-z]+)-([a-z]+)$/.exec(id);
  if (!m) return null;
  const c = caseById(m[1]);
  if (!c) return null;
  const found = notebook(c.id).clues;
  if (m[2] === 'conan') return conanHintScenario(c, found);
  if (m[2] === 'anklage') return accusationScenario(c, found);
  return personScenario(c, m[2], found);
}
