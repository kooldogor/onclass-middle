import { Segmented } from '../../../components/common/ui.jsx'
import { FONTS } from '../../../lessons/richText.js'
import ActivityEditor from './ActivityEditor.jsx'
import { groupsOfVersion, versionLabel } from '../../../lessons/lessonIndex.js'
import { formatTime, parseTime, parseYoutube } from '../../../lib/youtube.js'
import { cleanSvg, isSvgSrc, srcToSvg, svgToSrc } from '../../../lib/svg.js'

const RESULT_KINDS = [
  { value: 'auto', label: '활동 결과 (자동)' },
  { value: 'prompt', label: '활동 질문' },
  { value: 'progress', label: '작성 현황 (n / 전체)' },
  { value: 'tally', label: '의사결정 집계' },
  { value: 'shareBoard', label: '팀 대표 응답 보드' },
]
const FONT_SIZES = [16, 20, 24, 28, 32, 40, 48, 56, 64, 72, 96, 120]

export const field = 'min-h-[36px] w-full rounded-md border border-slate-300 bg-white px-2 text-sm'
export const label = 'mb-1 block text-xs font-semibold text-slate-500'

export function Row({ title, children }) {
  return (
    <label className="block">
      <span className={label}>{title}</span>
      {children}
    </label>
  )
}

function ColorInput({ value, onChange, allowNone }) {
  const none = !value || value === 'transparent'
  return (
    <div className="flex items-center gap-2">
      <input type="color" value={none ? '#ffffff' : value} onChange={(e) => onChange(e.target.value)} className="h-9 w-12 cursor-pointer rounded border border-slate-300" />
      <input className={field} value={none ? '' : value} placeholder={allowNone ? '없음' : ''} onChange={(e) => onChange(e.target.value || (allowNone ? 'transparent' : '#000000'))} />
      {allowNone && !none && (
        <button type="button" className="shrink-0 text-xs text-slate-500 underline" onClick={() => onChange('transparent')}>
          없음
        </button>
      )}
    </div>
  )
}

const Btn = ({ on, children, ...p }) => (
  <button type="button" className={`min-h-[36px] flex-1 rounded-md border text-sm ${on ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`} {...p}>
    {children}
  </button>
)

// group: { versions(이 장 묶음의 [기본, ...버전]), add, open(id), remove(id) } — 모둠별 화면
export default function Inspector({ tab, setTab, slide, lessonIndex, selectedEls, updateElements, updateSlide, actions, group, onChangeLayout }) {
  return (
    <div className="flex h-full flex-col">
      <Segmented
        className="m-2"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'element', label: '요소' },
          { value: 'slide', label: '슬라이드' },
          { value: 'activity', label: '활동' },
          { value: 'notes', label: '노트' },
        ]}
      />
      <div className="min-h-0 flex-1 space-y-4 overflow-auto px-3 pb-6">
        {tab === 'element' && <ElementPanel els={selectedEls} update={updateElements} actions={actions} />}
        {tab === 'slide' && (
          <>
            {onChangeLayout && (
              <button className="min-h-[44px] w-full rounded-lg border border-brand/40 bg-brand-soft text-sm font-semibold text-brand-dark hover:bg-brand/10" onClick={onChangeLayout}>
                🔁 슬라이드 형식 바꾸기
              </button>
            )}
            {group && <GroupVersionsPanel slide={slide} group={group} />}
            <SlidePanel slide={slide} update={updateSlide} actions={actions} />
          </>
        )}
        {tab === 'activity' && <ActivityEditor slide={slide} lessonIndex={lessonIndex} updateSlide={updateSlide} />}
        {tab === 'notes' && (
          <Row title="발표자 노트 (발표자 화면에만 보임)">
            <textarea className={`${field} min-h-[300px] py-2`} value={slide.notes || ''} onChange={(e) => updateSlide({ notes: e.target.value })} />
          </Row>
        )}
      </div>
    </div>
  )
}

function ElementPanel({ els, update, actions }) {
  if (!els.length) return <p className="pt-4 text-sm text-slate-500">캔버스에서 요소를 고르세요. 위 도구 막대에서 글상자·도형·그림을 넣을 수 있어요.</p>
  const e = els[0]
  const one = els.length === 1
  const setStyle = (patch) => update(Object.fromEntries(els.map((x) => [x.id, { style: { ...x.style, ...patch } }])))
  const set = (patch) => update({ [e.id]: patch })
  const s = e.style || {}

  return (
    <>
      <div className="flex flex-wrap gap-1">
        <Btn onClick={actions.duplicate}>복제</Btn>
        <Btn onClick={actions.remove}>삭제</Btn>
        <Btn onClick={() => actions.order('front')}>맨 앞</Btn>
        <Btn onClick={() => actions.order('back')}>맨 뒤</Btn>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {[
          ['left', '⇤ 왼쪽'],
          ['center', '↔ 가운데'],
          ['right', '⇥ 오른쪽'],
          ['top', '⤒ 위'],
          ['middle', '↕ 가운데'],
          ['bottom', '⤓ 아래'],
        ].map(([k, l]) => (
          <Btn key={k} onClick={() => actions.align(k)}>
            {l}
          </Btn>
        ))}
      </div>
      {!one && (
        <div className="flex flex-wrap gap-1">
          <Btn onClick={actions.group}>묶기</Btn>
          <Btn onClick={actions.ungroup}>묶음 풀기</Btn>
          {els.length >= 3 && <Btn onClick={() => actions.distribute('h')}>가로 간격 같게</Btn>}
          {els.length >= 3 && <Btn onClick={() => actions.distribute('v')}>세로 간격 같게</Btn>}
        </div>
      )}
      {one && e.groupId && (
        <p className="text-xs text-slate-500">
          묶음에 속한 요소입니다 (Alt+클릭으로 하나만 선택).{' '}
          <button type="button" className="underline" onClick={actions.ungroup}>
            묶음 풀기
          </button>
        </p>
      )}
      {one && (
        <div className="grid grid-cols-4 gap-2">
          {['x', 'y', 'w', 'h'].map((k) => (
            <Row key={k} title={{ x: 'X', y: 'Y', w: '너비', h: '높이' }[k]}>
              <input type="number" className={field} value={e[k]} onChange={(ev) => set({ [k]: Number(ev.target.value) || 0 })} />
            </Row>
          ))}
          <Row title="회전">
            <input type="number" className={field} value={e.rot || 0} onChange={(ev) => set({ rot: Number(ev.target.value) || 0 })} />
          </Row>
          <Row title="투명도">
            <input type="number" min={0} max={100} className={field} value={Math.round((s.opacity ?? 1) * 100)} onChange={(ev) => setStyle({ opacity: Math.min(1, Math.max(0, Number(ev.target.value) / 100)) })} />
          </Row>
          <Row title="잠금">
            <Btn on={e.locked} onClick={() => set({ locked: !e.locked })}>
              {e.locked ? '🔒' : '🔓'}
            </Btn>
          </Row>
        </div>
      )}

      {e.type === 'text' && (
        <>
          {one &&
            (e.content.html ? (
              <div className="rounded-md bg-cyan-50 p-2 text-xs text-cyan-900">
                글자 꾸미기가 들어간 글입니다. 캔버스에서 <b>더블클릭</b>해 고치세요.
                <button type="button" className="ml-1 underline" onClick={() => set({ content: { text: e.content.text || '', html: null } })}>
                  꾸밈 모두 지우기
                </button>
              </div>
            ) : (
              <Row title="내용 ({classLabel} 반 이름, {code} 참여 코드, {slideNo}/{total} 쪽 번호)">
                <textarea className={`${field} min-h-[90px] py-2`} value={e.content.text || ''} onChange={(ev) => set({ content: { ...e.content, text: ev.target.value } })} />
              </Row>
            ))}
          <Row title="글꼴 (글상자 전체)">
            <select className={field} value={s.fontFamily || FONTS[0].value} onChange={(ev) => setStyle({ fontFamily: ev.target.value })}>
              {FONTS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </Row>
          <Row title="글자 크기">
            <div className="flex gap-2">
              <select className={field} value={s.fontSize || 32} onChange={(ev) => setStyle({ fontSize: Number(ev.target.value) })}>
                {[...new Set([...FONT_SIZES, s.fontSize || 32])].sort((a, b) => a - b).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <input type="number" className={`${field} w-20`} value={s.fontSize || 32} onChange={(ev) => setStyle({ fontSize: Number(ev.target.value) || 32 })} />
            </div>
          </Row>
          <div className="flex gap-1">
            <Btn on={(s.fontWeight || 400) >= 700} onClick={() => setStyle({ fontWeight: (s.fontWeight || 400) >= 700 ? 400 : 800 })}>
              <b>굵게</b>
            </Btn>
            <Btn on={s.italic} onClick={() => setStyle({ italic: !s.italic })}>
              <i>기울임</i>
            </Btn>
            <Btn on={s.underline} onClick={() => setStyle({ underline: !s.underline })}>
              <u>밑줄</u>
            </Btn>
          </div>
          <div className="flex gap-1">
            {['left', 'center', 'right'].map((a) => (
              <Btn key={a} on={(s.align || 'left') === a} onClick={() => setStyle({ align: a })}>
                {{ left: '왼쪽', center: '가운데', right: '오른쪽' }[a]}
              </Btn>
            ))}
          </div>
          <div className="flex gap-1">
            {['top', 'middle', 'bottom'].map((a) => (
              <Btn key={a} on={(s.valign || 'top') === a} onClick={() => setStyle({ valign: a })}>
                {{ top: '위', middle: '가운데', bottom: '아래' }[a]}
              </Btn>
            ))}
          </div>
          <Row title="글자 색">
            <ColorInput value={s.color || '#0f172a'} onChange={(v) => setStyle({ color: v })} />
          </Row>
          <Row title="배경 색">
            <ColorInput value={s.bg} onChange={(v) => setStyle({ bg: v })} allowNone />
          </Row>
          <div className="grid grid-cols-2 gap-2">
            <Row title="모서리 둥글기">
              <input type="number" className={field} value={s.radius || 0} onChange={(ev) => setStyle({ radius: Number(ev.target.value) || 0 })} />
            </Row>
            <Row title="줄 간격">
              <input type="number" step="0.1" className={field} value={s.lineHeight || 1.35} onChange={(ev) => setStyle({ lineHeight: Number(ev.target.value) || 1.35 })} />
            </Row>
          </div>
        </>
      )}

      {e.type === 'shape' && (
        <>
          <Row title="모양">
            <select className={field} value={s.shape || 'rect'} onChange={(ev) => setStyle({ shape: ev.target.value })}>
              <option value="rect">사각형</option>
              <option value="ellipse">원</option>
              <option value="triangle">삼각형</option>
              <option value="diamond">마름모</option>
              <option value="star">별</option>
              <option value="bubble">말풍선</option>
              <option value="line">선</option>
              <option value="arrow">화살표</option>
            </select>
          </Row>
          {!['line', 'arrow'].includes(s.shape) && (
            <Row title="채우기">
              <ColorInput value={s.fill} onChange={(v) => setStyle({ fill: v })} allowNone />
            </Row>
          )}
          <Row title="선 색">
            <ColorInput value={s.stroke} onChange={(v) => setStyle({ stroke: v })} allowNone />
          </Row>
          <div className="grid grid-cols-2 gap-2">
            <Row title="선 두께">
              <input type="number" className={field} value={s.strokeWidth || 0} onChange={(ev) => setStyle({ strokeWidth: Number(ev.target.value) || 0 })} />
            </Row>
            {s.shape === 'rect' && (
              <Row title="모서리 둥글기">
                <input type="number" className={field} value={s.radius || 0} onChange={(ev) => setStyle({ radius: Number(ev.target.value) || 0 })} />
              </Row>
            )}
          </div>
        </>
      )}

      {e.type === 'image' && one && (
        <>
          <Row title="채우기 방식">
            <select className={field} value={s.fit || 'contain'} onChange={(ev) => setStyle({ fit: ev.target.value })}>
              <option value="contain">전체 보이기</option>
              <option value="cover">꽉 채우기 (잘림)</option>
              <option value="fill">늘이기</option>
            </select>
          </Row>
          <Row title="모서리 둥글기">
            <input type="number" className={field} value={s.radius || 0} onChange={(ev) => setStyle({ radius: Number(ev.target.value) || 0 })} />
          </Row>
          <div className="flex gap-1">
            <Btn onClick={() => actions.crop(e.id)}>✂️ 자르기</Btn>
            <Btn on={s.shadow} onClick={() => setStyle({ shadow: !s.shadow })}>
              그림자
            </Btn>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Row title="테두리 두께">
              <input type="number" min={0} className={field} value={s.borderWidth || 0} onChange={(ev) => setStyle({ borderWidth: Number(ev.target.value) || 0 })} />
            </Row>
            <Row title="테두리 색">
              <input type="color" className="h-9 w-full cursor-pointer rounded border border-slate-300" value={s.borderColor || '#ffffff'} onChange={(ev) => setStyle({ borderColor: ev.target.value })} />
            </Row>
          </div>
          {isSvgSrc(e.content.src) ? (
            // AI가 그린 그림(SVG): 코드를 직접 고치거나, AI에게 고쳐 달라고 한 코드를 붙여넣기
            <Row title="그림 코드 (SVG · 고친 뒤 칸 밖을 누르면 반영)">
              <textarea
                key={e.id + e.content.src.length}
                className={`${field} min-h-[140px] py-2 font-mono text-[11px]`}
                defaultValue={srcToSvg(e.content.src)}
                onBlur={(ev) => {
                  const { svg, error } = cleanSvg(ev.target.value)
                  if (error) return alert(error)
                  if (svg !== srcToSvg(e.content.src)) set({ content: { ...e.content, src: svgToSrc(svg), svg: true } })
                }}
              />
            </Row>
          ) : (
            <Row title="그림 주소 (직접 입력)">
              <input className={field} value={e.content.src || ''} onChange={(ev) => set({ content: { ...e.content, src: ev.target.value, gif: /\.gif(\?|$)/i.test(ev.target.value) } })} />
            </Row>
          )}
          <button type="button" className="min-h-[36px] w-full rounded-md border border-slate-300 text-sm" onClick={() => actions.replaceImage(e.id)}>
            그림 바꾸기
          </button>
        </>
      )}

      {e.type === 'video' && one && (
        <>
          <Row title="유튜브 주소 (바꾸면 Enter)">
            <input
              key={e.id + e.content.youtubeId}
              className={field}
              placeholder="https://youtu.be/…"
              defaultValue={e.content.youtubeId ? `https://youtu.be/${e.content.youtubeId}` : ''}
              onKeyDown={(ev) => ev.key === 'Enter' && ev.currentTarget.blur()}
              onBlur={(ev) => {
                if (!ev.target.value.trim()) return
                const v = parseYoutube(ev.target.value)
                if (!v) return alert('유튜브 영상 주소를 알아보지 못했어요.')
                if (v.id !== e.content.youtubeId) set({ content: { ...e.content, youtubeId: v.id, start: v.start || 0 } })
              }}
            />
          </Row>
          <div className="grid grid-cols-2 gap-2">
            <Row title="시작 (분:초)">
              <input key={'s' + e.id + e.content.start} className={field} placeholder="처음부터" defaultValue={formatTime(e.content.start)} onBlur={(ev) => set({ content: { ...e.content, start: parseTime(ev.target.value) } })} />
            </Row>
            <Row title="끝 (분:초)">
              <input key={'e' + e.id + e.content.end} className={field} placeholder="끝까지" defaultValue={formatTime(e.content.end)} onBlur={(ev) => set({ content: { ...e.content, end: parseTime(ev.target.value) } })} />
            </Row>
          </div>
          <p className="text-xs leading-relaxed text-slate-500">영상은 칠판 화면에서만 재생돼요. 학생 태블릿에는 '칠판에서 함께 봐요' 안내만 보여요. 발표자 창의 ▶/⏸ 버튼으로 칠판 영상을 조작할 수 있어요.</p>
        </>
      )}

      {e.type === 'result' && one && (
        <Row title="결과 위젯 종류">
          <select className={field} value={e.content.kind} onChange={(ev) => set({ content: { ...e.content, kind: ev.target.value } })}>
            {RESULT_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500">칠판·발표자 화면에서 이 슬라이드 활동의 실시간 결과를 보여 줍니다. 학생 태블릿에는 표시되지 않아요.</p>
        </Row>
      )}
      {e.type === 'widget' && <p className="text-xs text-slate-500">기본 수업에서 가져온 콘텐츠 블록입니다. 위치와 크기를 바꿀 수 있어요.</p>}
      {e.type === 'qr' && <p className="text-xs text-slate-500">수업을 열면 참여 QR과 코드, 참여 인원이 표시됩니다.</p>}
      {e.type === 'ink' && <p className="text-xs text-slate-500">수업 중 판서 모드에서 쓴 필기입니다. 위치와 크기를 바꾸거나 지울 수 있어요.</p>}
    </>
  )
}

// 모둠별 화면: 같은 장을 모둠마다 다른 화면·활동으로 (모둠 g → (g-1) % 버전 수 번째)
function GroupVersionsPanel({ slide, group }) {
  const { versions, add, open, remove } = group
  const k = versions.length
  return (
    <div className="rounded-lg bg-violet-50 p-3 ring-1 ring-violet-200">
      <div className="mb-1 text-sm font-bold text-violet-900">👥 팀별 화면</div>
      {k < 2 ? (
        <p className="mb-2 text-xs text-violet-800">버전을 추가하면 같은 장에서 팀마다 다른 화면·활동이 나와요. 스크린에는 모든 버전이 한눈에 보여요.</p>
      ) : (
        <>
          <p className="mb-2 text-xs text-violet-800">팀 수가 버전보다 많으면 A안부터 다시 돌아가요. 팀 없는 수업은 모두 A안을 봐요.</p>
          <div className="mb-2 space-y-1">
            {versions.map((v, i) => (
              <div key={v.id} className={`flex items-center gap-1 rounded-md px-1 ${v.id === slide.id ? 'bg-white ring-1 ring-violet-300' : ''}`}>
                <button type="button" className="flex min-h-[36px] min-w-0 flex-1 items-center gap-2 text-left text-sm" onClick={() => open(v.id)}>
                  <span className="rounded bg-violet-600 px-1.5 text-xs font-bold text-white">{versionLabel(i)}</span>
                  <span className="truncate text-xs text-slate-600">{groupsOfVersion(i, k).join('·')}팀</span>
                </button>
                {i > 0 && (
                  <button type="button" className="h-8 w-8 shrink-0 rounded text-sm hover:bg-white" title="이 버전 지우기" onClick={() => remove(v.id)}>
                    🗑
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      <button type="button" className="min-h-[36px] w-full rounded-md bg-violet-600 text-sm font-semibold text-white hover:bg-violet-700" onClick={add} disabled={k >= 8}>
        ＋ {versionLabel(k)} 추가 (지금 화면 복제)
      </button>
    </div>
  )
}

function SlidePanel({ slide, update, actions }) {
  const bgi = slide.backgroundImage
  return (
    <>
      <Row title="슬라이드 제목 (목록·학생 화면 머리글에 쓰임)">
        <input className={field} value={slide.title || ''} onChange={(e) => update({ title: e.target.value })} />
      </Row>
      {!slide.groupOf && (
        <label className="flex min-h-[40px] items-start gap-2 rounded-md bg-violet-50 p-2 text-sm text-violet-900">
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={Boolean(slide.groupBoard)} onChange={(e) => update({ groupBoard: e.target.checked || null })} />
          <span>
            <b>👥 팀 보드</b> — 수업 중 팀마다 이 장을 틀로, 팀원이 글·포스트잇·사진·링크를 함께 올려요. 스크린에는 팀별로 모여 보이고, 발표자 화면에서 한 팀을 골라 크게 띄울 수 있어요.
          </span>
        </label>
      )}
      <Row title={actions.firstSlide ? '배경 색 (자료 전체)' : '배경 색 (이 슬라이드만)'}>
        <ColorInput value={slide.background || '#f1f3f6'} onChange={(v) => actions.background(v)} />
      </Row>
      {actions.firstSlide && <p className="-mt-1 text-xs leading-relaxed text-slate-500">첫 슬라이드 배경색은 다른 슬라이드에도 함께 적용돼요. 둘째 장부터 따로 바꾼 색은 그대로 남아요.</p>}
      <Row title="배경 그림">
        <label className="flex min-h-[36px] cursor-pointer items-center justify-center rounded-md border border-dashed border-slate-300 text-sm text-slate-600 hover:bg-slate-50">
          {bgi?.src ? '배경 그림 바꾸기' : '+ 배경 그림 올리기'}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) actions.backgroundFile(f)
            }}
          />
        </label>
      </Row>
      {bgi?.src && (
        <>
          <Row title={`배경 위에 배경색 덮기 (글이 잘 보이게) ${Math.round((bgi.dim || 0) * 100)}%`}>
            <input type="range" min={0} max={90} className="w-full" value={Math.round((bgi.dim || 0) * 100)} onChange={(e) => update({ backgroundImage: { ...bgi, dim: Number(e.target.value) / 100 } })} />
          </Row>
          <button type="button" className="text-sm text-red-600 underline" onClick={() => update({ backgroundImage: null })}>
            배경 그림 빼기
          </button>
        </>
      )}
      {!slide.groupOf && (
        <Row title="주차/차시 (교수자 홈의 '시작 위치'에 쓰임, 비워 두면 없음)">
          <input type="number" min={1} className={field} value={slide.period ?? ''} onChange={(e) => update({ period: e.target.value ? Number(e.target.value) : null })} />
        </Row>
      )}
      <Row title="슬라이드 종류">
        <select className={field} value={slide.kind || 'content'} onChange={(e) => update({ kind: e.target.value })}>
          <option value="cover">표지 (학생 메모 없음, 참여 대기)</option>
          <option value="content">설명</option>
          <option value="activity">개인 활동</option>
          <option value="share">팀 토론·발표</option>
        </select>
      </Row>
    </>
  )
}
