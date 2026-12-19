// 학생 활동 과제 판정·요약 — 응답은 responses/{uid}.answers[taskId]에 저장된다.
//
// type
//  short      : 서술형 { text, html?, photos?, links? }
//  choice     : 선택형 { selected: [] }
//  order      : 순서 맞추기 { order: [], touched }
//  decision   : 의사결정 { choice, reason, counter }
//  form       : 여러 칸 서술 { fields: { [key]: text }, fieldsHtml?, photos?, links? }
//  poll       : 투표 { selected: [] }
//  wordcloud  : 단어 구름 { words: [] }
//  board      : 의견 보드 { text, html?, photos?, links? }
//  scale      : 척도 { value }
//  quiz       : 퀴즈 { choice, ms }

// 답에 붙인 사진·링크 (서술형·여러 칸·의견 보드의 '사진·링크 첨부')
const hasMedia = (v) => (v?.photos?.length || 0) > 0 || (v?.links?.length || 0) > 0
const mediaNote = (v) => [v.photos?.length && `📷 사진 ${v.photos.length}`, v.links?.length && `🔗 ${v.links.map((l) => l.url).join(' ')}`].filter(Boolean).join(' · ')

// 학생 답이 '작성됨'인지 판단 (제출 현황 집계용)
export function isAnswered(task, value) {
  if (!task || value == null) return false
  switch (task.type) {
    case 'short':
      return Boolean(value.text?.trim()) || hasMedia(value)
    case 'choice':
      return (value.selected?.length || 0) > 0
    case 'order':
      return Boolean(value.touched)
    case 'decision':
      return Boolean(value.choice)
    case 'form':
      return Object.values(value.fields || {}).some((v) => v?.trim()) || hasMedia(value)
    case 'poll':
      return (value.selected?.length || 0) > 0
    case 'wordcloud':
      return (value.words || []).some((w) => w?.trim())
    case 'board':
      return Boolean(value.text?.trim()) || hasMedia(value)
    case 'scale':
      return value.value != null
    case 'quiz':
      return Boolean(value.choice)
    default:
      return false
  }
}

// 교수 화면 카드에 보여 줄 한 줄 요약
export function summarize(task, value) {
  if (!isAnswered(task, value)) return ''
  switch (task.type) {
    case 'short': {
      const extra = mediaNote(value)
      const text = (value.text || '').trim()
      return [text, extra].filter(Boolean).join(' · ')
    }
    case 'choice': {
      const labels = task.options.filter((o) => value.selected.includes(o.id)).map((o) => o.id.toUpperCase())
      return `선택: ${labels.join(', ')}`
    }
    case 'order':
      return `${value.order.map((id) => task.cards.find((c) => c.id === id)?.label).join(' → ')} ${value.order.join('|') === task.cards.map((c) => c.id).join('|') ? '⭕' : '❌'}`
    case 'decision': {
      const opt = task.options.find((o) => o.id === value.choice)
      return [opt ? `결정: ${opt.label}` : '', value.reason].filter(Boolean).join(' — ')
    }
    case 'form':
      return [task.fields.map((f) => value.fields?.[f.key]).filter(Boolean).join(' / '), mediaNote(value)].filter(Boolean).join(' · ')
    case 'poll':
      return task.options.filter((o) => value.selected.includes(o.id)).map((o) => o.label).join(', ')
    case 'wordcloud':
      return value.words.filter((w) => w?.trim()).join(', ')
    case 'board':
      return [(value.text || '').trim(), mediaNote(value)].filter(Boolean).join(' · ')
    case 'scale':
      return `${value.value}점`
    case 'quiz': {
      const o = task.options.find((x) => x.id === value.choice)
      return `${o?.label ?? ''} ${(task.answer || []).includes(value.choice) ? '⭕' : '❌'}`
    }
    default:
      return ''
  }
}
