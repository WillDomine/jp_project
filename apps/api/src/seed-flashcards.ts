import { sql } from './db'

type Deck = { owner: 'admin' | 'user'; title: string; description: string; is_public: boolean; cards: [string, string][] }

const DECKS: Deck[] = [
  {
    owner: 'admin', title: 'Common Verbs', description: 'Everyday verbs for beginners.', is_public: true,
    cards: [
      ['食べる', 'たべる - to eat'], ['飲む', 'のむ - to drink'], ['見る', 'みる - to see, to watch'],
      ['行く', 'いく - to go'], ['来る', 'くる - to come'], ['書く', 'かく - to write'],
      ['読む', 'よむ - to read'], ['話す', 'はなす - to speak'], ['聞く', 'きく - to listen, to ask'],
      ['買う', 'かう - to buy'],
    ],
  },
  {
    owner: 'admin', title: 'Numbers 1-10', description: 'Counting from one to ten.', is_public: true,
    cards: [
      ['一', 'いち - one'], ['二', 'に - two'], ['三', 'さん - three'], ['四', 'よん - four'], ['五', 'ご - five'],
      ['六', 'ろく - six'], ['七', 'なな - seven'], ['八', 'はち - eight'], ['九', 'きゅう - nine'], ['十', 'じゅう - ten'],
    ],
  },
  {
    owner: 'user', title: 'Colors', description: 'Basic color words.', is_public: true,
    cards: [
      ['赤', 'あか - red'], ['青', 'あお - blue'], ['白', 'しろ - white'], ['黒', 'くろ - black'],
      ['黄色', 'きいろ - yellow'], ['緑', 'みどり - green'],
    ],
  },
  {
    owner: 'user', title: 'My Study List', description: 'Private list, only visible to me.', is_public: false,
    cards: [['猫', 'ねこ - cat'], ['犬', 'いぬ - dog'], ['水', 'みず - water']],
  },
  {
    owner: 'admin', title: 'Admin Private Notes', description: 'Private deck owned by the admin.', is_public: false,
    cards: [['先生', 'せんせい - teacher'], ['学生', 'がくせい - student']],
  },
]

export async function seedFlashcards(userIds: Record<'admin' | 'user', string>) {
  for (const d of DECKS) {
    const deckId = Bun.randomUUIDv7()
    await sql`
      insert into flash_card_decks (id, user_id, title, description, is_public)
      values (${deckId}, ${userIds[d.owner]}, ${d.title}, ${d.description}, ${d.is_public})`
    for (const [front, back] of d.cards) {
      await sql`
        insert into flash_cards (id, deck_id, front, back)
        values (${Bun.randomUUIDv7()}, ${deckId}, ${front}, ${back})`
    }
  }
  console.log(`dev seed: ${DECKS.length} flashcard decks`)
}