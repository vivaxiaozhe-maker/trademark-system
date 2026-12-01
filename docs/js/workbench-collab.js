document.addEventListener('DOMContentLoaded', () => {
  const W = CaseWorkspace;
  const D = DataService;
  const actor = D.getDemoActor();
  const firmView = Boolean(actor.firmId);
  const main = document.getElementById('main');
  const params = W.query();
  const drafts = new Map();
  const firms = DataService.getLawFirms();
  const types = ['代理意见', '申请材料', '官文', '证据材料', '回执', '其他'];
  const filters = { firm: params.get('firm') || '', q: params.get('q') || '', case: params.get('case') || '' };
  const firmFor = record => DataService.resolveCaseLawFirm(record, firms);
  let selected;
  let listExpanded = false;
  let busy = false;

  if (!W.renderShell('collab.html', [[firmView ? '我的受托案卷' : '律所协作']])) return;
  main.innerHTML = `
    <div class="wb-head wb-collab-head">
      <div><h1>${firmView ? '我的受托案卷' : '律所协作'}</h1>
        ${firmView ? `<p class="wb-subtitle">${W.e(D.getLawFirmById(actor.firmId)?.name)} · ${W.e(actor.name)}</p>` : ''}</div>
      ${firmView ? '' : `<div class="wb-actions"><a class="wb-btn" href="law-firm-management.html">${W.icon('firm')} 合作律所</a></div>`}
    </div>
    <div class="wb-panel wb-metrics wb-collab-metrics" id="collab-summary" aria-label="律所协作概况"></div>
    <div class="wb-collab-grid">
      <section class="wb-panel commission-register" aria-labelledby="firm-case-list">
        <div class="wb-panel-head"><div><h2 id="firm-case-list">${W.icon('cases', 17)} 受托案卷</h2><p class="wb-small wb-muted" id="firm-case-count" role="status"></p></div>
          ${firmView ? '' : '<label class="wb-inline-select"><span class="wb-sr">按律所筛选</span><select id="firm-select" class="wb-input" name="firm"></select></label>'}
        </div>
        <div class="wb-filter"><label class="wb-search">${W.icon('search')}
          <span class="wb-sr">搜索受托案卷</span><input id="firm-query" name="q" type="search" placeholder="搜索商标、案号或律所…" maxlength="100" autocomplete="off" spellcheck="false"></label></div>
        <div id="firm-cases"></div>
        <button type="button" class="wb-btn wb-btn-quiet wb-picker-toggle" id="toggle-commissions" aria-controls="firm-cases" aria-expanded="false" hidden></button>
      </section>
      <section class="wb-panel wb-firm-send" id="firm-send" aria-labelledby="firm-send-title" tabindex="-1"></section>
    </div>`;

  const select = main.querySelector('#firm-select');
  const search = main.querySelector('#firm-query');
  const target = main.querySelector('#firm-send');
  if (firmView || !firms.some(firm => firm.id === filters.firm)) filters.firm = '';
  if (select) {
    select.innerHTML = '<option value="">全部律所</option>' + firms.map(firm =>
      `<option value="${W.e(firm.id)}">${W.e(firm.name)}</option>`).join('');
    select.value = filters.firm;
  }
  search.value = filters.q;

  const submitted = record => D.getCaseDocuments(record).filter(doc => doc.source === 'lawfirm-return');

  function available() {
    return W.allCases().filter(record => firmView ? D.canOpenFirmCase(record) : record.enabled !== false && firmFor(record)?.status === 'active');
  }

  function metric(label, value) {
    return `<div class="wb-metric"><span class="wb-metric-label">${label}</span><strong class="wb-metric-value">${value}</strong></div>`;
  }

  function row(record) {
    const firm = firmFor(record);
    const active = selected?.id === record.id;
    const latest = D.getLatestFirmSubmissions(record)[0];
    return `<li><button type="button" class="wb-firm-case${active ? ' is-selected' : ''}" data-case="${W.e(record.id)}"
      aria-pressed="${active}" aria-controls="firm-send">
      ${W.thumb(record)}
      <span class="commission-identity wb-wrap"><strong>${W.e(record.brandName)}</strong>
        <span class="wb-workspace-meta wb-mono" translate="no">${W.e(record.id)}</span></span>
      <span class="commission-agent wb-wrap">${W.e(firm.name)}${latest ? W.materialState(latest) : ''}</span>
      <span class="wb-firm-case-date"><span class="wb-sr">官方绝限</span>${W.dateMarkup(record.officialDeadline)}${W.officialState(record)}</span>
      ${W.icon('chevron', 15)}
    </button></li>`;
  }

  function renderPanel(completed) {
    if (!selected) {
      target.innerHTML = `<div class="wb-panel-head"><h2 id="firm-send-title">材料回传</h2></div>${W.empty(filters.case ? '此案卷不在当前委托范围' : '请先选择案卷', '请从受托案卷清单中选择回传对象。')}`;
      return;
    }
    const record = selected;
    const firm = firmFor(record);
    const history = submitted(record).slice().reverse();
    const draft = drafts.get(record.id) || {};
    const latest = D.getLatestFirmSubmissions(record);
    const returned = latest.filter(item => item.status === 'returned');
    const previousId = draft.previousId === undefined ? returned[0]?.id || '' : draft.previousId;
    const href = W.caseHref(record.id, W.currentLink(), '#materials');
    target.innerHTML = `
      <div class="wb-panel-head">
        <h2 id="firm-send-title">${W.icon('file', 17)} 材料回传</h2><a class="wb-btn wb-btn-quiet wb-btn-small" href="${W.e(href)}">查看案卷材料 ${W.icon('arrow', 14)}</a></div>
      <form class="wb-panel-body wb-firm-form" id="send-material" autocomplete="off">
        <div class="wb-delivery-target">
          ${W.thumb(record)}<div class="wb-wrap"><span class="wb-small wb-muted">回传至</span>
            <div class="delivery-identity"><strong>${W.e(record.brandName)}</strong> <span class="wb-mono" translate="no">${W.e(record.id)}</span></div>
            <p class="wb-small wb-muted">${W.e(firm.name)}${firmView ? '' : ' · 内部代登记'}</p>
          </div>
        </div>
        <div class="wb-status" role="status" aria-live="polite" id="material-notice"></div>
        ${latest[0] ? `<div class="wb-delivery-state">
          ${W.materialState(latest[0])}<span class="wb-wrap">${W.e(latest[0].name)} · v${W.e(latest[0].version)}</span>
          ${latest[0].review?.note ? `<p class="wb-small wb-list-preserve">复核意见 · ${W.e(latest[0].review.note)}</p>` : ''}</div>` : ''}
        ${returned.length ? `<label class="wb-field">回传版本<select class="wb-input" name="previousId">
          <option value="">新材料 · v1</option>${returned.map(item => `<option value="${W.e(item.id)}"${previousId === item.id ? ' selected' : ''}>
            补交 v${W.e(item.version + 1)} · ${W.e(item.name)}</option>`).join('')}</select></label>` : ''}
        <label class="wb-field">材料类型<select class="wb-input" name="kind">${types.map(type => `<option>${type}</option>`).join('')}</select></label>
        <div class="wb-file-box">
          <span class="delivery-field-title">材料文件</span>
          <div class="wb-actions"><label class="wb-btn delivery-file-picker">${W.icon('file', 15)} 选择文件
            <input class="wb-file-input" aria-label="选择材料文件" aria-describedby="file-limits selected-material" name="file" type="file" accept=".pdf,.docx,.png,.jpg,.jpeg,.txt"></label>
            <button type="button" class="wb-btn wb-btn-quiet" id="select-sample">使用示例材料</button></div>
          <p class="delivery-attachment" id="selected-material" role="status"></p>
          <p class="wb-muted wb-small" id="file-limits">PDF、DOCX、PNG、JPG、TXT，单个文件最大 10 MB。保存在当前浏览器。</p>
        </div>
        <label class="wb-field">回传说明<textarea class="wb-input" name="note" rows="2" maxlength="500" placeholder="补充本次材料的用途或变更…">${W.e(draft.note || '')}</textarea></label>
        <div class="wb-form-actions"><button class="wb-btn wb-btn-primary" type="submit">${W.icon('check', 15)} 回传到案卷</button></div>
      </form>
      <div class="wb-panel-head wb-firm-history"><h3>本案回传记录</h3><span class="wb-small wb-muted">${history.length} 份</span></div>
      ${history.length ? '<ul class="wb-docs">' + history.map(item => `<li><div class="wb-wrap">
        <p class="wb-title-line"><strong>${W.e(item.name)}</strong>${W.materialState(item)}</p>
        <span class="wb-workspace-meta">v${W.e(item.version)} · ${W.e(item.typeLabel)} · ${W.e(item.submittedBy || item.firmName)} · ${W.e(item.uploadDate)}</span>
        ${item.review?.note ? `<p class="wb-small wb-list-preserve">${W.e(item.review.actor)} · ${W.e(item.review.note)}</p>` : ''}
      </div><a class="wb-btn wb-btn-quiet wb-btn-small" href="${W.e(href.split('#')[0] + '#material-' + item.id)}">在案卷查看</a></li>`).join('') + '</ul>'
        : '<p class="wb-panel-body wb-small wb-muted">暂无回传材料。</p>'}`;
    if (draft.kind) target.querySelector('select[name="kind"]').value = draft.kind;
    showAttachment();
    if (completed) {
      const notice = target.querySelector('#material-notice');
      W.notify(notice, '已回传 ' + completed.name + ' · v' + completed.version + '，等待案卷负责人复核。', 'success');
      const receipt = document.createElement('a');
      receipt.className = 'wb-data-link delivery-receipt';
      receipt.href = W.caseHref(record.id, W.currentLink(), '#material-' + completed.id);
      receipt.textContent = '在案卷核对本次回传';
      notice.append(receipt);
    }
  }

  function render({ focus = false, completed, requireRequested = false } = {}) {
    const all = available();
    const keyword = W.searchText(filters.q);
    const visible = all.filter(record => {
      const firm = firmFor(record);
      return (!filters.firm || filters.firm === firm.id) &&
        [record.id, record.brandName, firm.name].some(value => W.searchText(value).includes(keyword));
    }).sort((a, b) => W.dateSort(a, b, 'officialDeadline') || W.compareText(a.id, b.id));
    const requested = filters.case;
    selected = visible.find(record => record.id === requested);
    if (!selected && (!requested || !requireRequested)) {
      selected = (!filters.firm && !keyword && !requested && visible.find(record => record.id === 'TM-2026-0042')) || visible[0];
    }
    filters.case = selected?.id || (requireRequested ? requested : '');
    if (requested && !selected) listExpanded = true;
    W.replaceQuery(filters);
    const submissions = all.flatMap(D.getLatestFirmSubmissions);
    main.querySelector('#collab-summary').innerHTML = metric(firmView ? '本所受托案卷' : '受托案卷', all.length)
      + metric('待复核', submissions.filter(item => item.status === 'pending_review').length)
      + metric('待补交', submissions.filter(item => item.status === 'returned').length);
    main.querySelector('#firm-case-count').textContent = visible.length + ' 件';
    main.querySelector('#firm-cases').innerHTML = visible.length
      ? '<div class="commission-columns" aria-hidden="true"><span>商标／案号</span><span>代理律所</span><span>官方绝限</span></div><ul class="wb-home-list">' + visible.map(row).join('') + '</ul>'
      : W.empty('暂无匹配案卷', '可清空检索，或在建案时选择代理律所。');
    updatePicker(visible.length);
    renderPanel(completed);
    if (focus) target.focus({ preventScroll: !matchMedia('(max-width: 960px)').matches });
  }

  const caseList = main.querySelector('#firm-cases');
  const picker = main.querySelector('#toggle-commissions');
  function updatePicker(count) {
    caseList.classList.toggle('show-all', listExpanded);
    picker.hidden = count < 2;
    picker.setAttribute('aria-expanded', String(listExpanded));
    picker.textContent = listExpanded ? '收起案卷清单' : '切换受托案卷（' + count + '）';
  }

  function updateDraft(changes) {
    if (selected) drafts.set(selected.id, { ...drafts.get(selected.id), ...changes });
  }
  function showAttachment() {
    const draft = drafts.get(selected?.id);
    const output = target.querySelector('#selected-material');
    output.dataset.attached = String(Boolean(draft?.file));
    output.textContent = draft?.file ? '已选 ' + draft.file.name + (draft.sample ? '（示例）' : '') : '尚未选择文件';
  }

  search.addEventListener('input', () => {
    if (busy) { search.value = filters.q; return; }
    listExpanded = true;
    filters.q = search.value;
    render();
  });
  select?.addEventListener('change', () => {
    if (busy) { select.value = filters.firm; return; }
    listExpanded = true;
    filters.firm = select.value;
    render();
  });

  main.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || busy) return;
    if (button === picker) {
      listExpanded = !listExpanded;
      updatePicker(caseList.querySelectorAll('[data-case]').length);
      if (listExpanded) caseList.querySelector('[aria-pressed="true"]')?.focus();
    }
    if (button.dataset.case) {
      listExpanded = false;
      filters.case = button.dataset.case;
      render({ focus: true });
    }
    if (button.id === 'select-sample' && selected) {
      target.querySelector('input[name="file"]').value = '';
      const previousId = target.querySelector('[name="previousId"]')?.value;
      const sample = new File(['商标工作台模拟材料\n\n案卷：' + selected.brandName + ' ' + selected.id
        + (previousId ? '\n补交：已补充使用证据目录和材料对应说明。' : '\n内容：确认委托范围、核对材料清单并登记回传。')],
        '材料核对清单.txt', { type: 'text/plain' });
      updateDraft({ file: sample, sample: true });
      showAttachment();
    }
  });
  target.addEventListener('input', event => {
    const input = event.target;
    if (['note', 'kind', 'previousId'].includes(input.name)) updateDraft({ [input.name]: input.value });
  });
  target.addEventListener('change', event => {
    if (event.target.name !== 'file') return;
    const file = event.target.files[0];
    updateDraft({ file, sample: false });
    showAttachment();
  });

  target.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !selected) return;
    const form = event.target;
    const values = Object.fromEntries(new FormData(form));
    const notice = target.querySelector('#material-notice');
    const record = selected;
    const file = drafts.get(record.id)?.file;
    if (!file || !file.size || file.size > 10 * 1024 * 1024 || !/\.(pdf|docx|png|jpe?g|txt)$/i.test(file.name)) {
      W.notify(notice, '请选择非空的 PDF、DOCX、图片或 TXT 文件，大小不超过 10 MB。', 'error');
      form.elements.file.focus();
      return;
    }
    const id = DataService.generateId('document');
    busy = true;
    form.setAttribute('aria-busy', 'true');
    for (const control of form.elements) control.disabled = true;
    W.notify(notice, '正在保存材料…');
    let stored = false;
    let saved;
    try {
      await WorkbenchFiles.put(id, file);
      stored = true;
      const size = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(
        file.size < 1024 * 1024 ? Math.max(file.size / 1024, 0.1) : file.size / (1024 * 1024)
      ) + (file.size < 1024 * 1024 ? ' KB' : ' MB');
      saved = D.submitFirmDocument(record.id, {
        id, name: file.name, typeLabel: values.kind, size, note: values.note.trim(), fileKey: id
      }, values.previousId);
      if (!saved) throw new Error('案卷未保存');
    } catch (error) {
      if (stored) await WorkbenchFiles.remove(id).catch(() => {});
      W.notify(notice, '材料未回传。输入已保留，请确认案卷和补交版本仍可用后重试。', 'error');
      form.removeAttribute('aria-busy');
      for (const control of form.elements) control.disabled = false;
      form.querySelector('button[type="submit"]').focus();
    } finally {
      busy = false;
    }
    if (saved) {
      drafts.delete(record.id);
      render({ focus: true, completed: saved });
    }
  });
  window.addEventListener('beforeunload', event => {
    if (busy || [...drafts.values()].some(draft => draft.file || draft.note?.trim())) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
  window.addEventListener('pageshow', event => { if (event.persisted && !busy) render({ requireRequested: true }); });
  render({ requireRequested: true });
});
