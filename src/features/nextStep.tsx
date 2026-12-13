import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as api from '../lib/api'
import { useAuth } from '../lib/auth'
import { CEFR_LEVELS, type CefrLevel } from '../lib/config'
import { Button } from '../lib/ui'

/** The next unfinished free task set: on one of `topics` (grammar codes) if possible, otherwise the
 *  first one of `level` (then the next level). Shown after the test and on the dashboard. */
export function NextStep({ level, topics = [], open, title }: { level: string; topics?: string[]; open: (id: string) => void; title: 'first' | 'continue' }) {
  const { t } = useTranslation()
  const { userId } = useAuth()
  const [pick, setPick] = useState<{ lesson: api.CatalogLesson; byTopic: boolean } | null>(null)
  const topicKey = topics.join(',')

  useEffect(() => {
    let alive = true
    const li = Math.max(0, CEFR_LEVELS.indexOf(level as CefrLevel))
    const levels = CEFR_LEVELS.slice(li, li + 2)
    Promise.all([
      api.lessonCatalog({ scope: 'library', cefr: levels, kind: 'lesson' }, 0, 100).then((r) => r.lessons),
      topicKey ? api.grammarTopics().catch(() => [] as api.GrammarTopic[]) : Promise.resolve([] as api.GrammarTopic[]),
      userId ? api.myProgress(userId).catch(() => []) : Promise.resolve([]),
    ])
      .then(([lessons, all, progress]) => {
        if (!alive) return
        const done = new Set(progress.filter((p) => p.status === 'completed').map((p) => p.lesson_id))
        const open = lessons.filter((l) => !done.has(l.id))
        const idOf = new Map(all.map((tp) => [tp.code, tp.id]))
        for (const code of topicKey ? topicKey.split(',') : []) {
          const id = idOf.get(code)
          const hit = id && open.find((l) => l.grammar_topic_id === id)
          if (hit) return setPick({ lesson: hit, byTopic: true })
        }
        const first = open.find((l) => l.cefr === level) ?? open[0]
        setPick(first ? { lesson: first, byTopic: false } : null)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [level, topicKey, userId])

  if (!pick) return null
  const l = pick.lesson
  const minutes = Math.max(3, Math.round(l.exercise_count / 2))
  return (
    <div className="relative rounded-3xl border-2 border-plum/30 bg-gradient-to-br from-lilac/70 via-paper to-paper p-5 shadow-[0_14px_34px_-20px_rgba(60,42,112,0.6)]">
      <p className="text-xs font-semibold uppercase tracking-wide text-plum">{title === 'first' ? t('placement.firstStep') : t('dash.continue')}</p>
      <p className="mt-1 font-display text-2xl font-semibold leading-tight">{l.title}</p>
      <p className="mt-1 text-sm text-mute">
        {pick.byTopic ? t('placement.firstStepTopic') : t('placement.firstStepLevel', { level: l.cefr ?? level })} ·{' '}
        {t('placement.firstStepMinutes', { n: minutes })} · {t('lessons.exerciseCount', { count: l.exercise_count })}
      </p>
      <Button onClick={() => open(l.id)} className="mt-4 w-full sm:w-auto">
        ▶ {t('placement.firstStepGo')}
      </Button>
    </div>
  )
}
