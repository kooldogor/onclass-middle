import { ACTIVITY_LABEL, ACTIVITY_TYPES, newActivity } from '../../../lessons/activityCatalog.js'
import { shortId } from '../../../lessons/model.js'
import { Row, field } from './Inspector.jsx'

// 슬라이드에 붙는 학생 활동 설정
export default function ActivityEditor({ slide, lessonIndex, updateSlide }) {
  const a = slide.activity
  const set = (patch) => updateSlide({ activity: { ...a, ...patch } })
  const known = !a || ACTIVITY_TYPES.some((t) => t.type === a.type)
  const otherActivities = lessonIndex.activityIds.filter((id) => id !== a?.id)

  return (
    <>
      <Row title="활동 유형">
        <select
          className={field}
          value={a?.type || ''}
          onChange={(e) => updateSlide({ activity: e.target.value ? newActivity(e.target.value, a?.id || slide.id) : null })}
        >
          <option value="">없음 (설명 슬라이드)</option>
          {ACTIVITY_TYPES.map((t) => (
            <option key={t.type} value={t.type}>
              {t.icon} {t.label}
            </option>
          ))}
          {!known && <option value={a.type}>기본 수업 전용 활동 ({a.type})</option>}
        </select>
      </Row>

      {a && (
        <>
          <Row title="학생에게 보이는 질문">
            <textarea className={`${field} min-h-[80px] py-2`} value={a.prompt || ''} onChange={(e) => set({ prompt: e.target.value })} />
          </Row>
          {!known && <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-800">기본 수업에서 가져온 전용 활동이라 세부 설정은 편집기에서 바꿀 수 없어요. 질문 문구만 바꿀 수 있습니다.</p>}

          {['short', 'form'].includes(a.type) && (
            <Row title="응답 방식">
              <select className={field} value={a.scope === 'group' ? 'group' : 'individual'} onChange={(e) => set({ scope: e.target.value === 'group' ? 'group' : null })}>
                <option value="individual">🙋 개인별 응답 — 학생마다 각자</option>
                <option value="group">👥 팀별 응답 — 팀마다 답 하나를 팀원이 함께 작성</option>
              </select>
            </Row>
          )}
          {a.type === 'short' && (
            <>
              <Row title="입력칸 예시 문구">
                <input className={field} value={a.placeholder || ''} onChange={(e) => set({ placeholder: e.target.value })} />
              </Row>
              <Check label="학생이 사진·링크(유튜브·드라이브 영상 등)를 답에 붙일 수 있음" value={a.allowMedia} onChange={(v) => set({ allowMedia: v })} />
            </>
          )}
          {a.type === 'choice' && (
            <>
              <Check label="여러 개 고르기 허용" value={a.multiple} onChange={(v) => set({ multiple: v })} />
              <ListEditor
                title="보기 (✔ = 정답)"
                items={a.options}
                render={(o, upd) => (
                  <div className="flex items-center gap-1">
                    <input type="checkbox" checked={a.answer?.includes(o.id)} onChange={(e) => set({ answer: e.target.checked ? [...(a.answer || []), o.id] : (a.answer || []).filter((x) => x !== o.id) })} title="정답" />
                    <input className={field} value={o.label} onChange={(e) => upd({ label: e.target.value })} />
                  </div>
                )}
                onChange={(options) => set({ options, answer: (a.answer || []).filter((id) => options.some((o) => o.id === id)) })}
                make={() => ({ id: shortId('o'), label: '새 보기' })}
              />
            </>
          )}

          {a.type === 'order' && (
            <ListEditor
              title="카드 (정답 순서대로 입력 — 학생에게는 섞여서 보임)"
              items={a.cards}
              render={(c, upd) => <input className={field} value={c.label} onChange={(e) => upd({ label: e.target.value })} />}
              onChange={(cards) => set({ cards, shuffled: shuffle(cards.map((c) => c.id)) })}
              make={() => ({ id: shortId('c'), label: '새 카드', desc: '' })}
            />
          )}

          {a.type === 'decision' && (
            <>
              <Row title="결정 질문">
                <input className={field} value={a.question || ''} onChange={(e) => set({ question: e.target.value })} />
              </Row>
              <ListEditor
                title="선택지"
                items={a.options}
                render={(o, upd) => (
                  <div className="space-y-1">
                    <input className={field} value={o.label} onChange={(e) => upd({ label: e.target.value })} />
                    <input className={field} placeholder="짧은 설명 (선택)" value={o.desc || ''} onChange={(e) => upd({ desc: e.target.value })} />
                  </div>
                )}
                onChange={(options) => set({ options })}
                make={() => ({ id: shortId('o'), label: '새 선택지', desc: '' })}
              />
              <Row title="근거 칸 제목">
                <input className={field} value={a.reasonLabel || ''} onChange={(e) => set({ reasonLabel: e.target.value })} />
              </Row>
              <Row title="반대 의견 칸 제목">
                <input className={field} value={a.counterLabel || ''} onChange={(e) => set({ counterLabel: e.target.value })} />
              </Row>
              <Check label="학생이 분석 도구의 그래프를 근거로 첨부할 수 있음" value={a.allowChart} onChange={(v) => set({ allowChart: v })} />
            </>
          )}

          {a.type === 'poll' && (
            <>
              <Check label="여러 개 고르기 허용" value={a.multiple} onChange={(v) => set({ multiple: v })} />
              <ListEditor
                title="선택지"
                items={a.options}
                render={(o, upd) => <input className={field} value={o.label} onChange={(e) => upd({ label: e.target.value })} />}
                onChange={(options) => set({ options })}
                make={() => ({ id: shortId('p'), label: '새 선택지' })}
              />
            </>
          )}

          {a.type === 'wordcloud' && (
            <Row title="한 사람이 낼 수 있는 단어 수">
              <select className={field} value={a.maxWords || 3} onChange={(e) => set({ maxWords: Number(e.target.value) })}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}개
                  </option>
                ))}
              </select>
            </Row>
          )}

          {a.type === 'board' && (
            <Row title="입력칸 예시 문구">
              <input className={field} value={a.placeholder || ''} onChange={(e) => set({ placeholder: e.target.value })} />
            </Row>
          )}
          {['board', 'form'].includes(a.type) && <Check label="학생이 사진·링크(유튜브·드라이브 영상 등)를 답에 붙일 수 있음" value={a.allowMedia} onChange={(v) => set({ allowMedia: v })} />}

          {a.type === 'scale' && (
            <div className="grid grid-cols-2 gap-2">
              <Row title="최솟값">
                <input type="number" className={field} value={a.min ?? 1} onChange={(e) => set({ min: Number(e.target.value) })} />
              </Row>
              <Row title="최댓값">
                <input type="number" className={field} value={a.max ?? 5} onChange={(e) => set({ max: Math.min((a.min ?? 1) + 10, Number(e.target.value)) })} />
              </Row>
              <Row title="왼쪽 설명">
                <input className={field} value={a.minLabel || ''} onChange={(e) => set({ minLabel: e.target.value })} />
              </Row>
              <Row title="오른쪽 설명">
                <input className={field} value={a.maxLabel || ''} onChange={(e) => set({ maxLabel: e.target.value })} />
              </Row>
            </div>
          )}

          {a.type === 'quiz' && (
            <>
              <ListEditor
                title="보기 (2~4개, ◉ = 정답)"
                items={a.options}
                render={(o, upd) => (
                  <div className="flex items-center gap-1">
                    <input type="radio" name={`ans-${a.id}`} checked={a.answer?.includes(o.id)} onChange={() => set({ answer: [o.id] })} title="정답" />
                    <input className={field} value={o.label} onChange={(e) => upd({ label: e.target.value })} />
                  </div>
                )}
                onChange={(options) => set({ options: options.slice(0, 4), answer: (a.answer || []).filter((id) => options.some((o) => o.id === id)) })}
                make={() => ({ id: shortId('q'), label: '새 보기' })}
              />
              <div className="grid grid-cols-2 gap-2">
                <Row title="제한 시간">
                  <select className={field} value={a.timeLimit || 20} onChange={(e) => set({ timeLimit: Number(e.target.value) })}>
                    {[5, 10, 20, 30, 60, 90].map((n) => (
                      <option key={n} value={n}>
                        {n}초
                      </option>
                    ))}
                  </select>
                </Row>
                <Row title="배점">
                  <select className={field} value={a.points || 1000} onChange={(e) => set({ points: Number(e.target.value) })}>
                    {[0, 500, 1000, 2000].map((n) => (
                      <option key={n} value={n}>
                        {n === 0 ? '점수 없음' : `${n}점`}
                      </option>
                    ))}
                  </select>
                </Row>
              </div>
            </>
          )}

          {a.type === 'form' && (
            <ListEditor
              title="입력 칸"
              items={a.fields}
              render={(f, upd) => (
                <div className="space-y-1">
                  <input className={field} value={f.label} onChange={(e) => upd({ label: e.target.value })} />
                  <input className={field} placeholder="예시 문구 (선택)" value={f.placeholder || ''} onChange={(e) => upd({ placeholder: e.target.value })} />
                </div>
              )}
              onChange={(fields) => set({ fields })}
              make={() => ({ key: shortId('f'), label: '새 칸', placeholder: '' })}
              idKey="key"
            />
          )}
        </>
      )}

      {slide.kind === 'share' && (
        <Row title="팀 토론에서 스크린에 보여 줄 앞 활동 (팀 대표의 답)">
          <select className={field} value={slide.showActivityId || ''} onChange={(e) => updateSlide({ showActivityId: e.target.value || null })}>
            <option value="">이 슬라이드의 활동</option>
            {otherActivities.map((id) => (
              <option key={id} value={id}>
                {lessonIndex.titleOf(id)} · {ACTIVITY_LABEL[lessonIndex.getActivity(id)?.type] || lessonIndex.getActivity(id)?.type}
              </option>
            ))}
          </select>
        </Row>
      )}
      <p className="text-xs text-slate-500">칠판에 실시간 결과를 보이려면 위 도구 막대의 [결과 위젯]을 슬라이드에 넣으세요. 모든 슬라이드에는 학생 메모 칸이 자동으로 붙습니다.</p>
    </>
  )
}

function Check({ label: text, value, onChange }) {
  return (
    <label className="flex min-h-[32px] items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
      {text}
    </label>
  )
}

function shuffle(ids) {
  const a = [...ids]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.join() === ids.join() && a.length > 1 ? [...a.slice(1), a[0]] : a
}

// 목록 편집 (추가·삭제·위아래)
function ListEditor({ title, items = [], render, onChange, make, idKey = 'id' }) {
  const upd = (i, patch) => onChange(items.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  const move = (i, d) => {
    const j = i + d
    if (j < 0 || j >= items.length) return
    const next = [...items]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }
  return (
    <div>
      <span className="mb-1 block text-xs font-semibold text-slate-500">{title}</span>
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={it[idKey]} className="flex items-start gap-1 rounded-md bg-slate-50 p-1.5">
            <div className="min-w-0 flex-1">{render(it, (p) => upd(i, p))}</div>
            <div className="flex flex-col">
              <button type="button" className="px-1 text-xs text-slate-500" onClick={() => move(i, -1)}>
                ▲
              </button>
              <button type="button" className="px-1 text-xs text-slate-500" onClick={() => move(i, 1)}>
                ▼
              </button>
            </div>
            <button type="button" className="px-1 text-slate-400 hover:text-red-600" onClick={() => onChange(items.filter((_, k) => k !== i))}>
              ✕
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="mt-1 text-sm text-brand underline" onClick={() => onChange([...items, make()])}>
        + 추가
      </button>
    </div>
  )
}
