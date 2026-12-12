import type { KanaScript, KanaSound, ScriptType } from './kanaTypes'
import { KANA_CHAR_MAP, ROW_ORDER } from './kanaData'
import { STROKE_COUNTS } from './kanaStrokes'

// Where the stroke-order images are served from. Until the S3 bucket exists this
// is the web app's own public/kana folder (public/kana/hiragana/ka/ki/ki final.png).
// When the bucket is ready, set VITE_KANA_IMAGE_BASE in web/.env, e.g.
//   VITE_KANA_IMAGE_BASE=https://<bucket>.s3.<region>.amazonaws.com/kana
// and keep the same folder layout inside it. No code changes needed.
const BASE = ((import.meta.env.VITE_KANA_IMAGE_BASE as string | undefined) ?? '/kana').replace(/\/+$/, '')

// A few folders are named after the sound rather than the kana id: katakana ヂ and
// ヅ live in da/ji and da/zu, because they sound like ジ and ズ.
const FOLDER_ALIASES: Record<KanaScript, Record<string, string>> = {
  hiragana: {},
  katakana: { 'da/di': 'ji', 'da/du': 'zu' },
}

// Folder and file names contain spaces ("ki final.png"), so each file name is encoded.
const imageUrl = (script: KanaScript, row: string, folder: string, file: string) =>
  `${BASE}/${script}/${row}/${folder}/${encodeURIComponent(file)}.png`

// A row only shows up for a script once STROKE_COUNTS lists its kana, so adding a
// row means: add its images, re-run scripts/kana-strokes.mjs, add it to ROW_ORDER.
function buildAvailableRows(script: KanaScript): Record<string, KanaSound[]> {
  const rows: Record<string, KanaSound[]> = {}

  for (const [rowId, kanaIds] of Object.entries(ROW_ORDER)) {
    const sounds = kanaIds.flatMap((kanaId): KanaSound[] => {
      const meta = KANA_CHAR_MAP[kanaId]
      const folder = FOLDER_ALIASES[script][`${rowId}/${kanaId}`] ?? kanaId
      const strokeCount = STROKE_COUNTS[script][`${rowId}/${folder}`]
      if (!meta || strokeCount === undefined) return []

      return [
        {
          id: kanaId,
          romaji: meta.romaji,
          hiragana: meta.hiragana,
          katakana: meta.katakana,
          script,
          finalImage: imageUrl(script, rowId, folder, `${folder} final`),
          strokeImages: Array.from({ length: strokeCount }, (_, i) =>
            imageUrl(script, rowId, folder, `${folder}${i + 1}`),
          ),
        },
      ]
    })
    if (sounds.length > 0) rows[rowId] = sounds
  }

  return rows
}

export const AVAILABLE_ROWS: Record<KanaScript, Record<string, KanaSound[]>> = {
  hiragana: buildAvailableRows('hiragana'),
  katakana: buildAvailableRows('katakana'),
}

export function activeScripts(scriptType: ScriptType): KanaScript[] {
  return scriptType === 'all' ? ['hiragana', 'katakana'] : [scriptType]
}

// "All" mode counts a row as available if either script has images for it.
export function isRowAvailable(scriptType: ScriptType, id: string) {
  return activeScripts(scriptType).some((script) => AVAILABLE_ROWS[script][id])
}
