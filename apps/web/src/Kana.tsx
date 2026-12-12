import { useState } from 'react'
import './Kana.css'
import AppHeader from '@/components/AppHeader'
import KanaChart from './kana/KanaChart'
import KanaPractice, { type Stage } from './kana/KanaPractice'
import type { KanaScript } from './kana/kanaTypes'

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="kn-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Kana() {
  const [tab, setTab] = useState<'chart' | 'practice'>('chart')
  const [script, setScript] = useState<KanaScript>('hiragana')
  const [stage, setStage] = useState<Stage>('setup')

  // Mid-quiz the tabs get out of the way, like the standalone program
  const inQuiz = stage !== 'setup'

  return (
    <div className="kn">
      <AppHeader />
      <main className={'kn-main' + (tab === 'practice' ? ' kn-main--wide' : '')}>
        {!inQuiz && (
          <div className="kn-head">
            <h1>Kana</h1>
            <Segmented
              label="Page section"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'chart', label: 'Chart' },
                { value: 'practice', label: 'Practice' },
              ]}
            />
          </div>
        )}

        {/* Both tabs stay mounted so switching back keeps your selections */}
        <div hidden={tab !== 'chart'}>
          <Segmented
            label="Script"
            value={script}
            onChange={setScript}
            options={[
              { value: 'hiragana', label: 'Hiragana' },
              { value: 'katakana', label: 'Katakana' },
            ]}
          />
          <KanaChart script={script} />
        </div>
        <div hidden={tab !== 'practice'}>
          <KanaPractice onStageChange={setStage} />
        </div>
      </main>
    </div>
  )
}

export default Kana
