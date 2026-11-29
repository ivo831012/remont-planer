// Етапи на ремонта: какво след какво, колко дни, кой майстор и кои материали трябва да са дошли дотогава.
import { html, useState } from '../vendor/preact-htm.js';
<<<<<<< HEAD
import { STAGE_TPL, scheduleStages, stageOf, eff, itemEta, fDate, todayStr, uid } from './model.js?v=2611290020';
import { I, NumIn, TextIn } from './ui.js?v=2611290020';
=======
import { STAGE_TPL, scheduleStages, stageOf, eff, itemEta, fDate, todayStr, uid } from './model.js?v=2611290020';
import { I, NumIn, TextIn } from './ui.js?v=2611290020';
>>>>>>> svetlina-3d

const ST = { todo: ['○', 'Предстои'], doing: ['◐', 'Тече'], done: ['✓', 'Готово'] };
const NEXT = { todo: 'doing', doing: 'done', done: 'todo' };

export function Stages({ doc, mut, canEdit, select, setRoomId }) {
  const [open, setOpen] = useState(null);
  const list = doc.stages || [];
  const sched = scheduleStages(doc);
  const dis = !canEdit;
  const P = (id, p) => mut((d) => Object.assign(d.stages.find((s) => s.id === id), p));
  const cycle = (s) => { const n = NEXT[s.status || 'todo']; P(s.id, { status: n, ...(n === 'doing' ? { startedAt: s.startedAt || todayStr() } : {}), ...(n === 'done' ? { doneAt: todayStr() } : {}), ...(n === 'todo' ? { startedAt: '', doneAt: '' } : {}) }); };
  const addTpl = () => mut((d) => { d.stages = STAGE_TPL.map((t) => ({ id: uid(), ...t, status: 'todo', crewId: '', note: '' })); d.stagesStart = d.stagesStart || todayStr(); });
  const add = () => { const id = uid(); mut((d) => { d.stages = d.stages || []; d.stages.push({ id, name: 'Нов етап', days: 3, status: 'todo', crewId: '', note: '' }); d.stagesStart = d.stagesStart || todayStr(); }); setOpen(id); };
  const move = (id, k) => mut((d) => { const i = d.stages.findIndex((s) => s.id === id), j = i + k; if (j < 0 || j >= d.stages.length) return; const [x] = d.stages.splice(i, 1); d.stages.splice(j, 0, x); });
  const del = (id) => mut((d) => { d.stages = d.stages.filter((s) => s.id !== id); d.items.forEach((i) => { if (i.stage === id) delete i.stage; }); });
  if (!list.length) return html`<div class="box">
    <div class="box-h">Етапи на ремонта</div>
    <span class="mu" style="font-size:12.5px">Подреди ремонта на етапи: къртене, инсталации, мазилка, плочки, боя, подове и т.н. Ще видиш кога свършва всеки етап и кой материал ще закъснее за него.</span>
    ${canEdit ? html`<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm pri" onClick=${addTpl}>${I.plus()} Типичните етапи</button><button class="btn sm" onClick=${add}>${I.plus()} Празен етап</button></div>` : null}
  </div>`;
  const done = list.filter((s) => s.status === 'done').length;
  const t0 = sched[0].start.getTime(), t1 = Math.max(t0 + 864e5, ...sched.map((x) => x.end.getTime()));
  const X = (t) => ((t - t0) / (t1 - t0)) * 100;
  const now = Date.now();
  const crew = doc.contractors || [];
  return html`<div class="box stages">
    <div class="box-h">Етапи на ремонта <span class="mu" style="font-weight:600;font-size:13px">${done} от ${list.length} готови</span></div>
    <div class="stg-pb"><i style=${`width:${(done / list.length) * 100}%`}></i></div>
    <div class="grid2"><label class="fld"><span>Начало на ремонта</span><input class="in" type="date" disabled=${dis} value=${doc.stagesStart || todayStr()} onChange=${(e) => mut((d) => { d.stagesStart = e.target.value; })}/></label>
      <div class="fld"><span>Край</span><b style="padding-top:8px">${fDate(sched[sched.length - 1].end)}</b></div></div>
    <div class="stg-list">${sched.map(({ s, start, end }, k) => {
      const mats = doc.items.filter((it) => stageOf(doc, it) === s && it.status !== 'delivered');
      const late = mats.filter((it) => { const e = itemEta(it); return e && e > start; });
      const c = crew.find((x) => x.id === s.crewId), on = open === s.id, st = s.status || 'todo';
      const overdue = st !== 'done' && end.getTime() < now - 864e5;
      return html`<div class=${'stg' + (on ? ' on' : '') + ' ' + st}>
        <div class="stg-h">
          <button class=${'stg-ck ' + st} disabled=${dis} title=${ST[st][1] + '. Натисни за следващото състояние.'} onClick=${() => cycle(s)}>${ST[st][0]}</button>
          <button class="stg-n" onClick=${() => setOpen(on ? null : s.id)}>
            <span>${k + 1}. ${s.name}<small class="mu">${fDate(start)} – ${fDate(end)} · ${s.days} ${s.days == 1 ? 'ден' : 'дни'}${c ? ' · ' + c.name : ''}</small></span>
            ${late.length ? html`<span class="tag wa" title=${late.map((it) => eff(it).name).join(', ')}>${late.length} закъснява</span>` : overdue ? html`<span class="tag bad">просрочен</span>` : mats.length ? html`<span class="tag mu">${mats.length} мат.</span>` : null}
          </button>
        </div>
        <div class="stg-bar"><i style=${`left:${X(start.getTime())}%;width:${Math.max(1.5, X(end.getTime()) - X(start.getTime()))}%`}></i></div>
        ${on ? html`<div class="stg-b">
          <div class="grid2">
            <label class="fld"><span>Име</span><${TextIn} value=${s.name} disabled=${dis} onChange=${(v) => P(s.id, { name: v })}/></label>
            <label class="fld"><span>Продължителност</span><${NumIn} value=${s.days} disabled=${dis} min=${0} suf="дни" onChange=${(v) => P(s.id, { days: v })}/></label>
            <label class="fld"><span>Не по-рано от</span><input class="in" type="date" disabled=${dis} value=${s.from || ''} onChange=${(e) => P(s.id, { from: e.target.value })}/></label>
            <label class="fld"><span>Майстор</span><select class="in" disabled=${dis} value=${s.crewId || ''} onChange=${(e) => P(s.id, { crewId: e.target.value })}><option value="">—</option>${crew.map((x) => html`<option value=${x.id}>${x.name}${x.trade ? ' · ' + x.trade : ''}</option>`)}</select></label>
          </div>
          <label class="fld"><span>Бележка</span><${TextIn} value=${s.note || ''} disabled=${dis} placeholder="напр. да се провери нивото преди плочките" onChange=${(v) => P(s.id, { note: v })}/></label>
          <div class="fld"><span>Материали и неща за този етап</span>
            ${mats.length ? html`<div class="stg-m">${mats.map((it) => { const e = itemEta(it), bad = e && e > start;
              return html`<button class="link" style=${'text-align:left;' + (bad ? 'color:var(--wa)' : '')} onClick=${() => { if (it.roomId) setRoomId(it.roomId); select(it.id); }}>${eff(it).name} · ${it.status === 'ordered' ? 'пристига' : 'ако се поръча днес:'} ${fDate(e)}${bad ? ' ⚠' : ''}</button>`; })}</div>`
              : html`<span class="mu" style="font-size:12.5px">Няма. Материалите се свързват сами по името (боя, плочки, ламинат…) или от позицията, поле „Етап“.</span>`}
          </div>
          ${canEdit ? html`<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" disabled=${k === 0} onClick=${() => move(s.id, -1)}>↑ По-рано</button><button class="btn sm" disabled=${k === list.length - 1} onClick=${() => move(s.id, 1)}>↓ По-късно</button><span class="grow"></span><button class="btn sm danger" onClick=${() => del(s.id)}>${I.trash()} Махни</button></div>` : null}
        </div>` : null}
      </div>`; })}</div>
    ${canEdit ? html`<button class="btn sm" style="justify-self:start" onClick=${add}>${I.plus()} Етап</button>` : null}
    <span class="mu" style="font-size:12px">Етапите вървят един след друг. Натисни кръгчето: предстои → тече → готово. Жълтото показва материал, който ще дойде след началото на етапа.</span>
  </div>`;
}

// поле „Етап“ в детайлите на позиция
export function StageSelect({ doc, it, onChange, disabled }) {
  const list = doc.stages || []; if (!list.length) return null;
  const auto = (() => { const x = { ...it }; delete x.stage; return stageOf(doc, x); })();
  return html`<label class="fld"><span>Трябва за етап</span><select class="in" disabled=${disabled} value=${it.stage == null ? 'auto' : it.stage} onChange=${(e) => onChange(e.target.value === 'auto' ? undefined : e.target.value)}>
    <option value="auto">Автоматично${auto ? ` (${auto.name})` : ' (няма)'}</option><option value="">Никой етап</option>${list.map((s) => html`<option value=${s.id}>${s.name}</option>`)}</select></label>`;
}
