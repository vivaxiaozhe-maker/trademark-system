document.addEventListener('DOMContentLoaded', () => {
  const W = CaseWorkspace;
  const D = DataService;
  const firmView = Boolean(D.getDemoActor().firmId);
  const params = W.query();
  const id = params.get('id');
  const main = document.getElementById('main');
  const back = firmView ? W.url('collab.html', { case: id }) : W.returnLink(params.get('from'), 'cases.html');
  const readOnly = firmView || W.pageName(back) === 'cc.html';
  const dateListReturn = W.pageName(back) === 'index.html' && new URL(back, location.href).hash === '#home-date-results';
  const archiveOrigin = W.url('case-detail.html', { id, from: back });
  const taskLink = task => W.pageName(back) === (W.isComplete(task) ? 'done.html' : 'todo.html')
    && new URL(back, location.href).searchParams.get('task') === String(task.id) ? back : W.taskHref(task, archiveOrigin);
  let record = id && DataService.getCaseById(id);
  const backName = firmView ? '我的受托案卷' : W.pageLabel(back);
  const allowed = !firmView || D.canOpenFirmCase(record);
  W.renderShell(W.navSection(back), [[backName, back], [allowed ? id || '案卷详情' : '案卷详情']]);

  if (firmView && !allowed) {
    main.innerHTML = `<section class="wb-panel">${W.empty('此案卷不在当前受托范围',
      '请从我的受托案卷打开本所项目。', '<a class="wb-btn wb-btn-primary" href="collab.html">返回受托案卷</a>')}</section>`;
    return;
  }
  if (!record) {
    main.innerHTML = `<section class="wb-panel">
      <div class="wb-empty"><h1>未找到案件</h1>
        <p>${id ? '案卷 ' + W.e(id) + ' 不在当前演示数据中。' : '此链接缺少案号，请从案件清单重新打开。'}</p>
        <a class="wb-btn wb-btn-primary" href="${W.e(back)}">返回${backName}</a>
      </div></section>`;
    document.title = '未找到案件 · 小米商标管理系统';
    return;
  }
  if (readOnly && !firmView) D.markCaseCopyRead(id);
  const dirtyForms = new Set();
  const labelStatus = { current: '阶段记录', completed: '已完成', pending: '待开始', rejected: '驳回记录' };
  const reviewTime = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short'
  });
  const showTime = value => value && Number.isFinite(Date.parse(value)) ? reviewTime.format(new Date(value)) : '';
  const yuan = amount => amount === undefined || amount === null || !Number.isFinite(Number(amount))
    ? '未登记'
    : new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY', maximumFractionDigits: 2 }).format(Number(amount));
  const field = (title, value, wide = false) => `<div class="${wide ? 'wb-field-wide' : ''}"><dt>${title}</dt><dd>${W.e(value || '未登记')}</dd></div>`;
  const section = (id, title, contents) => `<section class="wb-panel wb-detail-section" id="${id}" aria-labelledby="${id}-title">
    <div class="wb-panel-head"><h2 id="${id}-title" tabindex="-1">${title}</h2></div>${contents}</section>`;

  function timelineItem(entry) {
    return `<li class="${entry.status === 'current' ? 'is-current' : ''}">
      <div class="wb-title-line"><strong class="wb-wrap">${W.e(entry.title)}</strong>
        ${entry.sourceDocumentId ? `<a class="wb-data-link wb-small" href="#material-${W.e(entry.sourceDocumentId)}">查看关联材料</a>` : ''}</div>
      <div class="wb-muted wb-small">${W.e([showTime(entry.at) || entry.date, entry.actor, labelStatus[entry.status]].filter(Boolean).join(' · '))}</div>
      ${entry.detail ? '<p class="wb-list-preserve">' + W.e(entry.detail) + '</p>' : ''}
    </li>`;
  }

  function taskRow(task) {
    const completed = W.isComplete(task);
    return `<li><div>
      ${readOnly ? `<strong>${W.e(task.title)}</strong>` : `<a class="wb-data-link" href="${W.e(taskLink(task))}">${W.e(task.title)}</a>`}
      <div class="wb-task-row-meta">
        ${W.taskStatus(task)}
        <span>${completed ? '完成日期' : '待办截止'} ${W.e((completed ? task.completedAt : task.deadline) || '未登记')}</span>
        <span>${W.e(task.assignee || '未分配')}</span>
      </div>
      ${task.note ? '<p class="wb-small wb-muted wb-list-preserve">' + W.e(task.note) + '</p>' : ''}
    </div>
    ${readOnly ? '' : `<a class="wb-btn wb-btn-quiet wb-btn-small" href="${W.e(taskLink(task))}">${completed ? '查看记录' : '处理待办'} ${W.icon('arrow', 14)}</a>`}</li>`;
  }

  function dateBadge(info) {
    return info.bucket === 'unknown' ? '' : W.chip(info.label, info.tone);
  }

  function deadlineEditor(limit) {
    if (readOnly || !D.canReviewCase(record)) return '';
    const confirmed = limit.confirmation;
    const latest = record.deadlineConfirmations?.at(-1);
    const sources = D.getDeadlineSources(record);
    const firm = D.resolveCaseLawFirm(record);
    const label = confirmed ? '修订官方绝限' : '核对官文';
    if (!sources.length) return `<p class="wb-small wb-limit-note">先<a class="wb-data-link" href="${W.e(W.url('doc-new.html', { case: id, from: archiveOrigin + '#materials' }))}">归档来源官文</a>，再核定期限。</p>`;
    return `<details class="wb-limit-edit">
      <summary>${label} ${W.icon('chevron', 14)}</summary>
      <form id="deadline-review-form" class="wb-limit-form">
        <input type="hidden" name="previousId" value="${W.e(latest?.id)}">
        <label class="wb-field">来源官文<select class="wb-input" name="sourceId" required>
          <option value="">选择官文…</option>${sources.map(source =>
            `<option value="${W.e(source.id)}"${source.id === confirmed?.sourceId ? ' selected' : ''}>${W.e(source.name)}</option>`).join('')}
        </select></label>
        <div class="wb-fields">
          <label class="wb-field">送达或收文日<input class="wb-input" type="date" name="receivedOn" max="${D.getToday()}" value="${W.e(confirmed?.receivedOn)}" required></label>
          <label class="wb-field">核定截止日<input class="wb-input" type="date" name="date" value="${W.e(limit.date)}" required></label>
        </div>
        <label class="wb-field">${latest ? '修订原因' : '核定说明（选填）'}
          <textarea class="wb-input" name="reason" rows="2" maxlength="500"${latest ? ' required' : ''} placeholder="可记录核定依据…"></textarea></label>
        ${firm?.status === 'active' ? `<label class="wb-share-source"><input type="checkbox" name="shareSource">向${W.e(firm.name)}共享所选官文</label>` : ''}
        <div class="wb-status" role="alert" id="deadline-error"></div>
        <div class="wb-form-actions"><button type="submit" class="wb-btn wb-btn-primary">${latest ? '保存修订' : '确认核定'}</button></div>
      </form>
    </details>`;
  }

  function officialDeadline(limit) {
    const { date, confirmation } = limit;
    const info = W.deadlineInfo(date);
    const parts = date ? date.split('-').map(Number) : [];
    const visibleSource = confirmation && D.getCaseDocuments(record).some(document => document.id === confirmation.sourceId);
    const stateName = { confirmed: '已核定', pending: '待核定', missing: '尚无日期' }[limit.state];
    return `<div class="wb-official-band" data-verification="${limit.state}">
      <dl class="wb-official-date"><dt>官方绝限</dt><dd>
        ${parts.length ? `<time class="wb-official-day wb-num" datetime="${W.e(date)}">${parts[0]}年${parts[1]}月${parts[2]}日</time>${dateBadge(info)}` : '<span class="wb-official-day">未登记</span>'}
      </dd></dl>
      <dl class="folio-verification"><dt>核定状态</dt><dd><span class="folio-verdict">${stateName}</span></dd></dl>
    </div>
    ${confirmation ? `<div class="wb-limit-note folio-evidence">
      ${visibleSource ? `<a class="wb-data-link wb-wrap" href="#material-${W.e(confirmation.sourceId)}">${W.icon('file', 14)} ${W.e(confirmation.sourceName)}</a>` : ''}
      <span>送达／收文 ${W.e(confirmation.receivedOn)}</span>
      <span>${W.e(confirmation.actor)} 核定${confirmation.confirmedAt ? ' · ' + W.e(showTime(confirmation.confirmedAt)) : ''}</span>
      ${!firmView && record.deadlineConfirmations?.length > 1 ? '<a class="wb-data-link" href="#progress">核定记录</a>' : ''}
    </div>` : ''}`;
  }

  function materialRow(item) {
    const review = item.review;
    const label = item.reviewSeriesId ? W.materialState(item) : W.chip(item.sharedWithFirmId ? '已共享'
      : item.source === 'lawfirm-return' ? '律所回传' : item.status === 'pending_review' ? '待审阅'
      : item.source === 'manual' ? '已归档' : '样例目录',
      item.sharedWithFirmId ? 'info' : item.status === 'pending_review' ? 'warning' : '');
    return `<li class="wb-material-row" id="material-${W.e(item.id)}" tabindex="-1">
      <div class="wb-material-name wb-wrap">
        <div class="wb-title-line"><p class="wb-strong">${W.e(item.name)}</p>${label}</div>
        <p class="wb-small wb-muted">${W.e([item.version ? 'v' + item.version : '', item.typeLabel, item.submittedBy || item.firmName,
          showTime(item.submittedAt) || item.uploadDate, item.size].filter(Boolean).join(' · '))}</p>
        ${item.note ? '<p class="wb-small wb-list-preserve">' + W.e(item.note) + '</p>' : ''}
        ${review ? `<p class="wb-material-review-note wb-small wb-list-preserve">
          <strong>${W.e(review.actor)} · ${W.e(showTime(review.at))}</strong>${review.note ? ' · ' + W.e(review.note) : ''}</p>` : ''}
      </div>
      ${item.fileKey ? `<button class="wb-btn wb-btn-small" type="button" data-download-document="${W.e(item.id)}" aria-label="下载 ${W.e(item.name)}">${W.icon('download', 14)} 下载</button>` : ''}
    </li>`;
  }

  function materialReviewForm(item) {
    return `<form class="wb-review-form" id="review-${W.e(item.id)}" data-review-material="${W.e(item.id)}">
      <p class="wb-title-line">${W.materialState(item)}
        <a class="wb-data-link wb-wrap" href="#material-${W.e(item.id)}">${W.e(item.name)} · v${W.e(item.version)}</a></p>
      <label class="wb-field">复核意见<textarea class="wb-input" name="reviewNote" rows="2" maxlength="500" placeholder="退回时请填写待补事项…"></textarea></label>
      <div class="wb-status" role="alert"></div>
      <div class="wb-form-actions">
        <button type="submit" name="outcome" value="returned" class="wb-btn">退回补交</button>
        <button type="submit" name="outcome" value="accepted" class="wb-btn wb-btn-primary">接收材料</button>
      </div>
    </form>`;
  }

  function materialArea(documents, availableReviews) {
    return `<div class="wb-status" id="document-notice" role="status"></div>
      ${availableReviews.length ? `<div class="wb-material-review" id="material-review">
        <h3 tabindex="-1">复核律所回传</h3>${availableReviews.map(materialReviewForm).join('')}</div>` : ''}
      ${documents.length ? '<ul class="wb-docs">' + documents.map(materialRow).join('') + '</ul>'
        : W.empty('暂无可查看的材料', '收到的材料会在此案卷中留档。')}`;
  }

  function renderFirmView() {
    const firm = D.resolveCaseLawFirm(record);
    const docs = D.getCaseDocuments(record).slice().reverse();
    const state = D.getLatestFirmSubmissions(record)[0];
    main.innerHTML = `<div class="wb-head wb-company-head">
      <div><h1>${W.e(record.brandName)}</h1><p class="wb-subtitle">${W.e(record.id)} · ${W.e(firm.name)} · ${W.e(record.country)}</p></div>
      <a class="wb-btn wb-btn-primary" href="${W.e(back)}">${state?.status === 'returned' ? '前往补交' : '回到律所协作'}</a>
    </div>
    <section class="wb-panel wb-firm-limit" id="deadlines" aria-label="案卷期限">${officialDeadline(D.getOfficialDeadline(record))}</section>
    ${section('materials', '委托共享材料', materialArea(docs, []))}`;
  }

  function secondaryDeadline(label, value) {
    const info = W.deadlineInfo(value);
    return `<div class="wb-procedure-date">
      <dt>${label}</dt>
      <dd>${info.bucket === 'unknown' ? '<span class="wb-muted">未登记</span>'
        : `<time class="wb-num" datetime="${W.e(value)}">${W.e(value)}</time>${dateBadge(info)}`}</dd>
    </div>`;
  }

  function render() {
    document.title = record.brandName + ' · 案卷详情';
    if (firmView) {
      renderFirmView();
      return;
    }
    const tasks = W.relatedTasks(id);
    const pending = tasks.filter(task => !W.isComplete(task)).sort((a, b) => W.dateSort(a, b, 'deadline'));
    const completed = tasks.filter(W.isComplete).sort((a, b) => W.compareText(b.completedAt, a.completedAt));
    const nextTask = pending[0];
    const currentStage = (record.timeline || []).findLast(item => item.status === 'current')?.title;
    const limit = D.getOfficialDeadline(record);
    const documents = D.getCaseDocuments(record).slice().reverse();
    const submissions = D.getLatestFirmSubmissions(record);
    const material = submissions[0] || documents.find(item => item.id === limit.confirmation?.sourceId)
      || D.getDeadlineSources(record).sort((a, b) => W.compareText(b.uploadDate, a.uploadDate))[0] || documents[0];
    const awaitingReview = submissions.filter(item => item.status === 'pending_review');
    const availableReviews = !readOnly && D.canReviewCase(record) ? awaitingReview : [];
    const returned = submissions.find(item => item.status === 'returned');
    const accepted = submissions.find(item => item.status === 'accepted');
    const procedure = awaitingReview.length ? '律所材料待复核' : returned ? '律所补正中'
      : accepted ? '材料复核通过 · 待安排提交' : currentStage || '待登记程序阶段';
    const collabHref = W.url('collab.html', { case: id });
    let action = nextTask
      ? { title: currentStage && nextTask.title?.endsWith(currentStage) ? currentStage : nextTask.title,
          label: '办理' + (nextTask.title?.endsWith('材料准备') ? '材料准备' : nextTask.type || '待办'), href: taskLink(nextTask) }
      : { title: '当前无未办任务', label: completed.length ? '查看办理记录' : '查看关联待办',
          href: completed.length ? taskLink(completed[0]) : W.url('todo.html', { case: id, from: archiveOrigin }) };
    if (availableReviews.length) action = { title: awaitingReview[0].name + ' · v' + awaitingReview[0].version,
      label: '复核回传材料', href: '#material-review' };
    else if (returned && !nextTask) action = { title: '等待律所补交', label: '查看退回意见', href: '#material-' + returned.id };
    else if (accepted && !nextTask) action = { title: '材料已接收，待安排提交', label: '查看接收记录', href: '#material-' + accepted.id };
    const hasAgent = !readOnly && Boolean(D.resolveCaseLawFirm(record));
    const taskEvents = tasks.flatMap(task => (task.activity || []).map(event => ({
      ...event, title: (event.action === 'completed' ? '待办办结 · ' : '待办重开 · ') + event.title, detail: event.note
    })));
    const timeline = [...(record.timeline || []), ...taskEvents].reverse().sort((a, b) =>
      W.compareText(b.at || b.date, a.at || a.date));
    const messages = (record.messages || []).slice().reverse();
    const fees = [record.feeTotal, record.feePaid, record.feePending];
    const editOpen = !readOnly && W.query().get('mode') === 'edit';
    const sealHref = W.url('seal-process.html', { case: id, from: archiveOrigin });
    const launchSealHref = W.url('seal-process.html', { case: id, action: 'new', from: archiveOrigin });
    const sealCount = readOnly ? 0 : DataService.getSealRequests(id).length;

    main.innerHTML = `
      <div class="wb-status" role="status" id="detail-notice"${params.get('created') === '1' ? ' data-kind="success"' : ''}>${params.get('created') === '1' ? '案件已创建 · ' + W.e(record.id) : ''}</div>
      ${readOnly ? '' : `<section class="wb-panel wb-edit" id="case-edit" aria-labelledby="case-edit-title"${editOpen ? '' : ' hidden'}>
        <div class="wb-panel-head"><h2 id="case-edit-title">编辑案卷</h2></div>
        <form class="wb-panel-body" id="case-edit-form" autocomplete="off">
          <div class="wb-fields wb-fields-3">
            <label class="wb-field">商标名称<input class="wb-input" name="brandName" value="${W.e(record.brandName)}" required maxlength="100"></label>
            <label class="wb-field">申请号<input class="wb-input" name="applicationNumber" value="${W.e(record.applicationNumber)}" maxlength="60" spellcheck="false"></label>
            <label class="wb-field">注册号<input class="wb-input" name="registrationNumber" value="${W.e(record.registrationNumber)}" maxlength="60" spellcheck="false"></label>
            <label class="wb-field">内部期限<input class="wb-input" name="internalDeadline" type="date" value="${W.e(record.internalDeadline)}"></label>
            <label class="wb-field">办理状态<select class="wb-input" name="statusCode">
              ${Object.entries(DataService.STATUS_MAP).map(([code, data]) => `<option value="${W.e(code)}"${code === record.statusCode ? ' selected' : ''}>${W.e(data.label)}</option>`).join('')}
              ${Object.hasOwn(DataService.STATUS_MAP, record.statusCode) ? '' : `<option value="${W.e(record.statusCode)}" selected>${W.e(record.status || '未更新')}</option>`}
            </select></label>
          </div>
          <div class="wb-status" id="edit-error" role="alert"></div>
          <div class="wb-form-actions">
            <button class="wb-btn" id="cancel-edit" type="button">取消</button>
            <button class="wb-btn wb-btn-primary" type="submit">保存修改</button>
          </div>
        </form>
      </section>`}
      <div class="wb-folio">
        <div class="wb-folio-identity">
          <div class="folio-heading">
            <h1 class="wb-wrap">${W.e(record.brandName || '未命名商标')}</h1>
            <div class="folio-case-ref"><span>案号</span><span class="wb-mono" translate="no">${W.e(record.id)}</span></div>
          </div>
          <div class="folio-meta"><span>${W.e(record.businessType || '未登记业务')}</span><span>${W.e(record.country || '未登记法域')}</span>${W.caseStatus(record)}</div>
        </div>
        <section class="wb-folio-dates" id="deadlines" tabindex="-1" aria-label="案卷期限">
          ${officialDeadline(limit)}
          <div class="wb-internal-date"><dl>${secondaryDeadline('内部期限', record.internalDeadline)}</dl>
            ${deadlineEditor(limit)}
          </div>
          <div class="wb-status" id="deadline-notice" role="status"></div>
        </section>
        <aside class="wb-docket" aria-labelledby="docket-heading">
          <h2 id="docket-heading">${readOnly ? '当前办理节点' : '下一步'}</h2>
          <div class="wb-docket-body">
            <p class="wb-docket-title wb-wrap">${W.e(readOnly ? procedure : action.title)}</p>
            ${!readOnly ? `<dl class="wb-docket-facts">
              ${procedure !== action.title ? `<div class="wb-procedure-date"><dt>程序阶段</dt><dd class="wb-wrap">${W.e(procedure)}</dd></div>` : ''}
              <div class="wb-procedure-date"><dt>负责人</dt><dd>${W.e((availableReviews.length ? record.responsibleUser : nextTask?.assignee) || record.responsibleUser || '未分配')}</dd></div>
              ${nextTask && !availableReviews.length ? secondaryDeadline('待办截止', nextTask.deadline) : ''}
            </dl><a class="wb-btn wb-btn-primary wb-docket-go" href="${W.e(action.href)}">${W.e(action.label)} ${W.icon('arrow', 15)}</a>
            ${nextTask && availableReviews.length ? `<a class="wb-data-link wb-small" href="${W.e(taskLink(nextTask))}">打开关联待办</a>` : ''}` : ''}
          </div>
          <div class="wb-actions wb-docket-tools">
            ${readOnly ? W.chip('抄送阅览', 'info') : `
            <button class="wb-btn" id="edit-case" type="button" aria-controls="case-edit" aria-expanded="${editOpen}">${W.icon('file', 15)} 编辑案卷</button>
            <a class="wb-btn" href="${W.e(launchSealHref)}">${W.icon('stamp', 16)} 发起用印</a>`}
          </div>
        </aside>
        <section class="wb-folio-info" aria-labelledby="case-overview-title">
          <div class="folio-material-head"><strong>案卷材料</strong><a class="wb-data-link" href="#materials">${documents.length} 份材料 ${W.icon('chevron', 13)}</a></div>
          ${material ? `<a class="wb-folio-material-link" href="#material-${W.e(material.id)}">${W.icon('file', 19)}
            <span class="wb-wrap"><strong>${W.e(material.name)}</strong><small>${W.e([material.type === 'official' ? '官文' : material.typeLabel,
              material.version ? 'v' + material.version : '', !material.fileKey && !material.submittedAt ? '目录记录' : ''].filter(Boolean).join(' · '))}</small></span>
            ${material.reviewSeriesId ? W.materialState(material) : ''}${W.icon('chevron', 14)}</a>` : ''}
          <div class="wb-folio-info-head"><h2 id="case-overview-title">案件概况</h2>
            <span class="folio-overview-meta">${W.thumb(record)}更新于 ${W.e(record.updatedAt || '未登记')}</span></div>
          <dl class="wb-panel-body wb-key-values">
            ${field('负责人', record.responsibleUser)}
            ${field('代理律所', DataService.resolveCaseLawFirm(record)?.name || record.lawFirmName)}
            ${field('申请号', record.applicationNumber)}
            ${field('注册号', record.registrationNumber)}
            ${field('申请日', record.applicationDate)}
            ${field('尼斯分类', (record.niceClasses || []).map(value => '第 ' + value + ' 类').join('、') || record.niceClassNames)}
            ${record.applicant ? field('申请人', record.applicant, true) : ''}
            ${record.goodsServices ? field('商品与服务', record.goodsServices, true) : ''}
          </dl>
        </section>
      </div>
      <nav class="wb-section-nav" aria-label="案卷内容">
        <a href="#case-tasks">关联待办</a><a href="#progress">办理记录</a>
        <a href="#materials">案卷材料</a><a href="#case-fees">费用</a><a href="#case-notes">协作与备注</a>
      </nav>
      ${section('case-tasks', '关联待办', pending.length || completed.length
        ? '<ul class="wb-detail-tasks">' + [...pending, ...completed].map(taskRow).join('') + '</ul>'
        : readOnly ? '<p class="wb-panel-body wb-small wb-muted">暂无关联待办</p>'
          : W.empty('暂无关联待办', '可从待办事项为此案新建任务。', `<a class="wb-btn" href="${W.e(W.url('todo.html', { case: id, from: archiveOrigin }))}">前往待办</a>`))}
      ${section('progress', '办理记录', timeline.length
        ? '<ol class="wb-timeline">' + timeline.slice(0, 3).map(timelineItem).join('') + '</ol>'
          + (timeline.length > 3 ? `<details class="wb-disclose"><summary>查看其余 ${timeline.length - 3} 条记录</summary><ol class="wb-timeline" start="4">${timeline.slice(3).map(timelineItem).join('')}</ol></details>` : '')
        : W.empty('暂无办理记录', '录入办理结果后，可在关联待办查看处理历史。'))}
      ${section('materials', '案卷材料',
        (!readOnly ? `<div class="wb-panel-body wb-material-tools wb-actions">
          ${hasAgent ? `<a class="wb-btn wb-btn-small" href="${W.e(collabHref)}">${W.icon('firm', 14)} 前往律所协作</a>` : ''}
          <a class="wb-btn wb-btn-small" href="${W.e(W.url('doc-new.html', { case: id, from: archiveOrigin + '#materials' }))}">${W.icon('plus', 14)} 新建文档</a>
          <a class="wb-btn wb-btn-small" href="${W.e(sealHref)}">${W.icon('stamp', 14)} 用印记录（${sealCount}）</a></div>` : '') +
        materialArea(documents, availableReviews))}
      ${section('case-fees', '费用', '<dl class="wb-panel-body wb-key-values">' +
        field('费用合计', yuan(fees[0])) + field('已支付', yuan(fees[1])) + field('待支付', yuan(fees[2])) + '</dl>')}
      ${section('case-notes', '协作与备注', `
        ${readOnly ? '' : `<form class="wb-panel-body" id="case-note-form" autocomplete="off">
          <label class="wb-field">内部备注<textarea class="wb-input" name="note" rows="2" maxlength="500" required placeholder="记录需要同事了解的处理情况…"></textarea></label>
          <div class="wb-form-actions"><button class="wb-btn" type="submit">保存备注</button></div>
          <div class="wb-status" id="note-status" role="status"></div>
        </form>`}
        ${messages.length ? '<ol class="wb-timeline">' + messages.slice(0, 3).map(message => timelineItem({
          title: message.sender, date: message.date, detail: message.content
        })).join('') + '</ol>' : ''}
        ${messages.length > 3 ? `<details class="wb-disclose"><summary>查看其余 ${messages.length - 3} 条协作记录</summary><ol class="wb-timeline" start="4">${messages.slice(3).map(message => timelineItem({ title: message.sender, date: message.date, detail: message.content })).join('')}</ol></details>` : ''}`) }
    `;
  }

  function edit(open) {
    const state = W.query();
    if (open) state.set('mode', 'edit');
    else state.delete('mode');
    history.replaceState(null, '', W.url(location.pathname, Object.fromEntries(state), location.hash));
    document.getElementById('case-edit').hidden = !open;
    const trigger = document.getElementById('edit-case');
    trigger.setAttribute('aria-expanded', open);
    if (open) document.querySelector('#case-edit-form input').focus();
    else trigger.focus();
  }

  main.addEventListener('click', async event => {
    const download = event.target.closest('[data-download-document]');
    if (download) {
      const material = D.getCaseDocuments(D.getCaseById(id)).find(doc => doc.id === download.dataset.downloadDocument);
      if (!material?.fileKey) return;
      const notice = main.querySelector('#document-notice');
      download.disabled = true;
      try {
        await WorkbenchFiles.download(material.fileKey, material.fileName || material.name);
        W.notify(notice, '材料已开始下载。', 'success');
      } catch (error) {
        W.notify(notice, '当前浏览器找不到该文件，请在律所协作中重新回传。', 'error');
      } finally {
        download.disabled = false;
      }
      return;
    }
    if (readOnly) return;
    if (event.target.closest('#edit-case')) edit(true);
    if (event.target.closest('#cancel-edit')) {
      main.querySelector('#case-edit-form').reset();
      W.notify(main.querySelector('#edit-error'), '');
      dirtyForms.delete('case-edit-form');
      edit(false);
    }
  });

  function renderSaved(savedForm, next, focusId, message, noticeId) {
    dirtyForms.delete(savedForm.id);
    const drafts = [...main.querySelectorAll('form')].filter(form => dirtyForms.has(form.id)).map(form => ({
      id: form.id, values: [...form.elements].filter(input => input.name && input.type !== 'hidden' && input.type !== 'submit')
        .map(input => ({ name: input.name, value: input.value, checked: input.checked }))
    }));
    record = next;
    render();
    for (const draft of drafts) {
      const form = document.getElementById(draft.id);
      if (!form) {
        dirtyForms.delete(draft.id);
        continue;
      }
      const editor = form.closest('details');
      if (editor) editor.open = true;
      for (const { name, value, checked } of draft.values) {
        const input = form.elements[name];
        if (!input) continue;
        if (input.type === 'checkbox') input.checked = checked;
        else input.value = value;
      }
    }
    W.notify(document.getElementById(noticeId), message, 'success');
    document.getElementById(focusId)?.focus({ preventScroll: true });
  }

  main.addEventListener('input', event => {
    const form = event.target.form;
    if (!form?.id) return;
    if (form.id === 'case-note-form' && !event.target.value.trim()) dirtyForms.delete(form.id);
    else dirtyForms.add(form.id);
  });

  window.addEventListener('beforeunload', event => {
    if (dirtyForms.size) { event.preventDefault(); event.returnValue = ''; }
  });

  const fieldError = (form, input, message) => {
    W.notify(form.querySelector('[role="alert"]'), message, 'error');
    form.elements[input]?.focus();
  };

  main.addEventListener('submit', event => {
    event.preventDefault();
    if (readOnly) return;
    const form = event.target;
    const values = Object.fromEntries(new FormData(form));
    const latest = D.getCaseById(id);
    if (form.id === 'deadline-review-form') {
      if (values.receivedOn > values.date) {
        fieldError(form, 'date', '核定截止日应晚于或等于送达／收文日，请核对日期。');
        return;
      }
      if (latest?.internalDeadline && latest.internalDeadline > values.date) {
        fieldError(form, 'date', '内部期限晚于此日期。请先在「编辑案卷」调整内部期限。');
        return;
      }
      if (values.previousId && !values.reason.trim()) {
        fieldError(form, 'reason', '请说明修订原因。');
        return;
      }
      const saved = D.confirmOfficialDeadline(id, { ...values, shareSource: form.elements.shareSource?.checked });
      if (!saved) {
        fieldError(form, 'sourceId', '核定未保存。请核对官文和日期，并确认案卷未被其他页面更新。');
        return;
      }
      renderSaved(form, saved, 'deadlines', '已保存官方绝限及核定依据。', 'deadline-notice');
      const register = document.getElementById('deadlines');
      register.classList.add('is-saved');
      if (dateListReturn) {
        const link = document.createElement('a');
        link.className = 'wb-data-link';
        link.href = back;
        link.textContent = '返回日期清单';
        document.getElementById('deadline-notice').append(' ', link);
      }
      const bounds = register.getBoundingClientRect();
      if (bounds.top < 0 || bounds.bottom > innerHeight) register.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    if (form.dataset.reviewMaterial) {
      const action = event.submitter?.value;
      if (action === 'returned' && !values.reviewNote.trim()) {
        fieldError(form, 'reviewNote', '请写明律所需要补交的材料或修改项。');
        return;
      }
      const saved = D.reviewFirmDocument(id, form.dataset.reviewMaterial, action, values.reviewNote);
      if (!saved) {
        fieldError(form, 'reviewNote', '复核未保存。输入已保留，请确认这版材料仍待复核。');
        return;
      }
      renderSaved(form, D.getCaseById(id), 'materials-title',
        action === 'returned' ? '已退回。律所可查看意见并补交下一版。' : '已接收材料并更新办理记录。', 'document-notice');
    }
    if (form.id === 'case-edit-form') {
      const update = {
        brandName: values.brandName.trim(), applicationNumber: values.applicationNumber.trim(),
        registrationNumber: values.registrationNumber.trim(), internalDeadline: values.internalDeadline,
        statusCode: values.statusCode, status: D.STATUS_MAP[values.statusCode]?.label || latest?.status
      };
      if (!update.brandName) {
        fieldError(form, 'brandName', '请输入商标名称后再保存。');
        return;
      }
      if (latest?.officialDeadline && update.internalDeadline && update.internalDeadline > latest.officialDeadline) {
        fieldError(form, 'internalDeadline', '内部期限应早于或等于官方绝限，请核对后再保存。');
        return;
      }
      const saved = D.updateCase(id, update);
      if (!saved) {
        fieldError(form, 'brandName', '浏览器未保存修改。输入已保留，请检查存储设置后重试。');
        return;
      }
      edit(false);
      renderSaved(form, saved, 'edit-case', '案卷修改已保存。', 'detail-notice');
    }
    if (form.id === 'case-note-form') {
      const note = values.note.trim();
      if (!note) {
        W.notify(main.querySelector('#note-status'), '请输入备注后再保存。', 'error');
        form.elements.note.focus();
        return;
      }
      const messages = [...(latest?.messages || []), {
        id: D.generateId('msg'), sender: D.CURRENT_USER.name, senderType: 'internal', content: note,
        date: D.getToday(), type: 'message'
      }];
      const saved = D.updateCase(id, { messages });
      if (!saved) {
        W.notify(main.querySelector('#note-status'), '备注未保存。请检查浏览器存储设置后重试。', 'error');
        return;
      }
      renderSaved(form, saved, 'case-notes', '内部备注已保存。', 'note-status');
      main.querySelector('#case-note-form textarea').focus({ preventScroll: true });
    }
  });

  window.addEventListener('pageshow', event => {
    const latest = event.persisted && D.getCaseById(id);
    if (latest && !dirtyForms.size) {
      if (firmView && !D.canOpenFirmCase(latest)) {
        location.replace('collab.html');
        return;
      }
      record = latest;
      render();
    }
  });
  render();
  if (!readOnly && params.get('mode') === 'edit') main.querySelector('#case-edit-form input').focus();
  if (location.hash) requestAnimationFrame(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'nearest' });
  });
});
