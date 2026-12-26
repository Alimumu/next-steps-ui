import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

const app = new App({ name: 'NextStepsUI', version: '0.1.0' }, {});

const state = {
  mode: 'card',       // 'card' | 'pool'
  view: 'card',       // active tab view
  context: '',
  steps: [],
  parked: [],
  rowStatus: {},      // stepIndex -> 'advanced' | 'parked' | 'editing'
  canMessage: true,
  busy: {},
  toast: '',
};

let toastTimer = null;
function showToast(msg) {
  state.toast = msg;
  render();
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    state.toast = '';
    render();
  }, 2400);
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendUserText(text) {
  await app.sendMessage({
    role: 'user',
    content: [{ type: 'text', text }],
  });
}

async function handleAdvance(idx) {
  const s = state.steps[idx];
  if (!s || state.busy[idx]) return;
  state.busy[idx] = true;
  render();
  try {
    const tag = s.heavy ? ' [重/费Token]' : '';
    await sendUserText(`推进 ${s.id} ${s.title}${tag}：${s.detail}`);
    state.rowStatus[idx] = 'advanced';
    showToast(`已推进 ${s.id}`);
  } catch (err) {
    showToast(`推进失败：${err?.message || err}`);
  } finally {
    state.busy[idx] = false;
    render();
  }
}

async function handlePark(idx) {
  const s = state.steps[idx];
  if (!s || state.busy[idx]) return;
  state.busy[idx] = true;
  render();
  try {
    const res = await app.callServerTool({
      name: 'park_step',
      arguments: {
        id: s.id || '',
        title: s.title || '',
        detail: s.detail || '',
        context: state.context || '',
        heavy: Boolean(s.heavy),
      },
    });
    if (res?.structuredContent?.parked) {
      state.parked = res.structuredContent.parked;
    }
    state.rowStatus[idx] = 'parked';
    showToast(`已挂起 ${s.id}（已同步挂起池）`);
  } catch (err) {
    showToast(`挂起失败：${err?.message || err}`);
  } finally {
    state.busy[idx] = false;
    render();
  }
}

function handleStartEdit(idx) {
  state.rowStatus[idx] = state.rowStatus[idx] === 'editing' ? '' : 'editing';
  render();
  if (state.rowStatus[idx] === 'editing') {
    const input = document.getElementById(`edit-input-${idx}`);
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }
}

async function handleSubmitEdit(idx) {
  const s = state.steps[idx];
  const input = document.getElementById(`edit-input-${idx}`);
  const val = input ? input.value.trim() : '';
  if (!val || state.busy[idx]) return;
  state.busy[idx] = true;
  render();
  try {
    await sendUserText(`修改并推进 ${s.id} ${s.title}：${val}`);
    state.rowStatus[idx] = 'advanced';
    showToast(`已按修改推进 ${s.id}`);
  } catch (err) {
    showToast(`发送失败：${err?.message || err}`);
  } finally {
    state.busy[idx] = false;
    render();
  }
}

async function handleUnpark(uid, wake = false) {
  const item = state.parked.find((x) => x.uid === uid);
  if (!item) return;
  try {
    const res = await app.callServerTool({
      name: 'unpark_step',
      arguments: { uid },
    });
    if (res?.structuredContent?.parked) {
      state.parked = res.structuredContent.parked;
    } else {
      state.parked = state.parked.filter((x) => x.uid !== uid);
    }
    if (wake && state.canMessage) {
      const ctx = item.context ? `（原主题：${item.context}）` : '';
      await sendUserText(`唤醒挂起项「${item.title}」${ctx}：${item.detail}`);
      showToast(`已唤醒：${item.title}`);
    } else {
      showToast(`已移出挂起池`);
    }
  } catch (err) {
    showToast(`操作失败：${err?.message || err}`);
  }
  render();
}

function renderCardView() {
  if (!state.steps.length) {
    return `<div class="empty">暂无下一步建议</div>`;
  }
  return state.steps
    .map((s, idx) => {
      const st = state.rowStatus[idx] || '';
      const busy = Boolean(state.busy[idx]);
      const isDone = st === 'advanced' || st === 'parked';
      const heavyBadge = s.heavy
        ? `<span class="badge badge-warn">重/费Token</span>`
        : '';
      let actionsHtml = '';
      if (st === 'advanced') {
        actionsHtml = `<span class="status-pill status-ok">✓ 已推进</span>`;
      } else if (st === 'parked') {
        actionsHtml = `<span class="status-pill status-muted">⏸ 已挂起</span>`;
      } else {
        const msgAttrs = state.canMessage ? '' : 'disabled title="当前视图不支持直接发消息"';
        actionsHtml = `
          <button class="btn btn-primary" data-act="advance" data-idx="${idx}" ${busy ? 'disabled' : ''} ${msgAttrs}>▶ 推进</button>
          <button class="btn" data-act="park" data-idx="${idx}" ${busy ? 'disabled' : ''}>⏸ 挂起</button>
          <button class="btn" data-act="edit" data-idx="${idx}" ${busy ? 'disabled' : ''} ${msgAttrs}>✎ 修改</button>
        `;
      }
      const editRow =
        st === 'editing'
          ? `
        <div class="edit-row">
          <input id="edit-input-${idx}" class="edit-input" type="text" value="${esc(s.detail)}" placeholder="输入修改后的指令..." data-edit-idx="${idx}" />
          <button class="btn btn-primary" data-act="submit-edit" data-idx="${idx}" ${busy ? 'disabled' : ''}>发送</button>
          <button class="btn" data-act="cancel-edit" data-idx="${idx}">取消</button>
        </div>`
          : '';

      return `
      <div class="step-item ${isDone ? 'is-done' : ''}">
        <div class="step-main">
          <div class="step-info">
            <div class="step-head">
              <span class="handle">${esc(s.id || `N${idx + 1}`)}</span>
              <span class="step-title">${esc(s.title)}</span>
              ${heavyBadge}
            </div>
            <div class="step-detail">${esc(s.detail)}</div>
          </div>
          <div class="step-actions">${actionsHtml}</div>
        </div>
        ${editRow}
      </div>`;
    })
    .join('');
}

function renderPoolView() {
  if (!state.parked.length) {
    return `<div class="empty">挂起池为空（点击建议的「⏸ 挂起」会自动沉淀到这里）</div>`;
  }
  return state.parked
    .map((item) => {
      const ctx = item.context ? `<span class="meta-tag">${esc(item.context)}</span>` : '';
      const ts = item.parked_at ? `<span class="meta-time">${esc(item.parked_at)}</span>` : '';
      const wakeBtn = state.canMessage
        ? `<button class="btn btn-primary" data-act="wake" data-uid="${esc(item.uid)}">▶ 唤醒</button>`
        : '';
      return `
      <div class="step-item">
        <div class="step-main">
          <div class="step-info">
            <div class="step-head">
              <span class="step-title">${esc(item.title)}</span>
              ${ctx}
              ${ts}
            </div>
            <div class="step-detail">${esc(item.detail)}</div>
          </div>
          <div class="step-actions">
            ${wakeBtn}
            <button class="btn" data-act="remove" data-uid="${esc(item.uid)}">✕ 移除</button>
          </div>
        </div>
      </div>`;
    })
    .join('');
}

function render() {
  const root = document.getElementById('app');
  if (!root) return;

  const isPoolOnly = state.mode === 'pool';
  const showPool = isPoolOnly || state.view === 'pool';
  const headerTitle = showPool ? '挂起池' : '下一步建议';
  const ctxPill =
    !showPool && state.context ? `<span class="meta-tag">${esc(state.context)}</span>` : '';
  const toggleBtn = isPoolOnly
    ? ''
    : `<button class="tab-btn" data-act="toggle-view">${
        showPool ? '← 返回建议' : `挂起池 (${state.parked.length})`
      }</button>`;
  const toastHtml = state.toast ? `<span class="toast">${esc(state.toast)}</span>` : '';

  root.innerHTML = `
    <div class="wrap">
      <div class="topbar">
        <div class="topbar-left">
          <span class="topbar-title">${headerTitle}</span>
          ${ctxPill}
          ${toastHtml}
        </div>
        <div class="topbar-right">${toggleBtn}</div>
      </div>
      <div class="list">
        ${showPool ? renderPoolView() : renderCardView()}
      </div>
    </div>
  `;
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const act = btn.dataset.act;
  const idx = Number(btn.dataset.idx);
  const uid = btn.dataset.uid;
  if (act === 'advance') handleAdvance(idx);
  else if (act === 'park') handlePark(idx);
  else if (act === 'edit') handleStartEdit(idx);
  else if (act === 'cancel-edit') {
    state.rowStatus[idx] = '';
    render();
  } else if (act === 'submit-edit') handleSubmitEdit(idx);
  else if (act === 'toggle-view') {
    state.view = state.view === 'pool' ? 'card' : 'pool';
    render();
  } else if (act === 'wake') handleUnpark(uid, true);
  else if (act === 'remove') handleUnpark(uid, false);
});

document.addEventListener('keydown', (e) => {
  const input = e.target.closest('input[data-edit-idx]');
  if (!input) return;
  const idx = Number(input.dataset.editIdx);
  if (e.key === 'Enter') {
    e.preventDefault();
    handleSubmitEdit(idx);
  } else if (e.key === 'Escape') {
    state.rowStatus[idx] = '';
    render();
  }
});

// Register handlers BEFORE connect()
app.ontoolinput = ({ arguments: args }) => {
  if (args && Array.isArray(args.steps)) {
    state.mode = 'card';
    state.view = 'card';
    state.context = args.context || '';
    state.steps = args.steps.slice(0, 3);
    render();
  }
};

app.ontoolresult = (result) => {
  const sc = result?.structuredContent;
  if (!sc) return;
  state.mode = sc.mode || 'card';
  state.view = state.mode;
  if (typeof sc.context === 'string') state.context = sc.context;
  if (Array.isArray(sc.steps)) state.steps = sc.steps.slice(0, 3);
  if (Array.isArray(sc.parked)) state.parked = sc.parked;
  render();
};

app.onhostcontextchanged = (ctx) => {
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function init() {
  render();
  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  const caps = app.getHostCapabilities();
  state.canMessage = Boolean(caps?.message);
  render();
}

init().catch((err) => {
  const root = document.getElementById('app');
  if (root) root.innerHTML = `<div class="empty">初始化失败：${esc(err?.message || err)}</div>`;
});
