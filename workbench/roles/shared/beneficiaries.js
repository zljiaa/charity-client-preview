/* Client and workbenches share prototype applications on the same origin. */
(() => {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const foundations = () => {
    const rows = window.WorkbenchData?.organizations?.filter(o => o.role === 'foundation' && o.status === '已入驻');
    return rows?.length ? rows.map(o => ({id:o.id,name:o.name})) : [{id:'F001',name:'春禾公益基金会'},{id:'F002',name:'远山助学基金会'}];
  };
  let database;
  function db() {
    if (!database) database = new Promise((resolve,reject) => {
      const request = indexedDB.open('shanji-beneficiaries-v1',1);
      request.onupgradeneeded = () => request.result.createObjectStore('applications',{keyPath:'id'});
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('无法打开资料存储，请检查浏览器存储设置。'));
      request.onblocked = () => reject(new Error('请关闭旧的原型窗口后重试。'));
    }).catch(error => { database = null; throw error; });
    return database;
  }
  async function all() {
    const connection = await db();
    return new Promise((resolve,reject) => {
      const request = connection.transaction('applications').objectStore('applications').getAll();
      request.onsuccess = () => resolve(request.result.sort((a,b) => b.createdAt.localeCompare(a.createdAt)));
      request.onerror = () => reject(new Error('读取受助申请失败，请重试。'));
    });
  }
  const validTypes = ['image/jpeg','image/png','application/pdf'];
  async function submit(input) {
    const row = {...input,name:input.name.trim(),contact:input.contact.trim(),qualification:input.qualification.trim(),needs:input.needs.trim()};
    row.foundation = ''; // New client applications enter the shared intake pool.
    if (!row.name || row.name.length > 30 || !row.qualification || row.qualification.length > 2000 || !row.needs || row.needs.length > 2000) throw new Error('请完整填写姓名、受助资料及需求。');
    if (!/^[+0-9][0-9 ()+-]{5,29}$/.test(row.contact)) throw new Error('请填写有效的联系电话。');
    if (row.consent !== true) throw new Error('请确认资料提交授权。');
    if (!Array.isArray(row.materials) || row.materials.length > 5 || row.materials.some(f => !(f instanceof Blob) || !validTypes.includes(f.type) || f.size === 0 || f.size > 5*1024*1024)) throw new Error('附件须为 JPG、PNG 或 PDF，最多 5 份，每份不超过 5 MB，且不能为空。');
    row.id = 'B-' + crypto.randomUUID();
    row.owner = 'SJ100028';
    row.status = '待审核';
    row.createdAt = new Date().toISOString();
    delete row.review;
    const connection = await db();
    await new Promise((resolve,reject) => {
      const transaction = connection.transaction('applications','readwrite');
      transaction.objectStore('applications').add(row);
      transaction.oncomplete = resolve;
      transaction.onerror = transaction.onabort = () => reject(new Error('保存失败，请检查可用存储空间后重试。'));
    });
    channel?.postMessage('changed');
    window.dispatchEvent(new Event('beneficiaries:changed'));
    return row;
  }
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('shanji-beneficiaries') : null;
  if (channel) channel.onmessage = () => window.dispatchEvent(new Event('beneficiaries:changed'));
  const date = value => new Date(value).toLocaleString('zh-CN',{hour12:false});
  const foundationName = id => foundations().find(f => f.id === id)?.name || id || '待对接基金会';
  function files(row) {
    return row.materials.length ? row.materials.map((f,i) => '<button type="button" class="beneficiary-file" data-beneficiary-file="'+esc(row.id)+'" data-file-index="'+i+'">'+esc(f.name)+' · '+Math.ceil(f.size/1024)+' KB ↗</button>').join('') : '<span class="muted">未上传附件</span>';
  }
  function detail(row) {
    return '<dl class="beneficiary-details"><dt>姓名</dt><dd>'+esc(row.name)+'</dd><dt>联系方式</dt><dd>'+esc(row.contact)+'</dd><dt>接收基金会</dt><dd>'+esc(foundationName(row.foundation))+'</dd><dt>审核状态</dt><dd>'+esc(row.status)+'</dd><dt>提交时间</dt><dd>'+esc(date(row.createdAt))+'</dd><dt>受助资料</dt><dd class="beneficiary-multiline">'+esc(row.qualification)+'</dd><dt>证明附件</dt><dd>'+files(row)+'</dd><dt>受助需求</dt><dd class="beneficiary-multiline">'+esc(row.needs)+'</dd>'+(row.review?'<dt>审核方</dt><dd>'+esc(row.review.foundation?foundationName(row.review.foundation):'平台')+'</dd><dt>审核人</dt><dd>'+esc(row.review.reviewer)+' · '+esc(row.review.role)+'</dd><dt>审核时间</dt><dd>'+esc(date(row.review.at))+'</dd>'+(row.review.note?'<dt>审核意见</dt><dd class="beneficiary-multiline">'+esc(row.review.note)+'</dd>':''):'')+'</dl>';
  }
  const scopes = new WeakMap();
  let scopeCounter = 0;
  const contexts = new Map();
  function updatePreview(root) {
    const scope = scopes.get(root);
    const row = scope.rows.find(r => r.id === scope.previewId);
    root.querySelector('[data-beneficiary-detail]').innerHTML = row ? '<section class="beneficiary-preview"><h2>受助者资料 <button type="button" data-beneficiary-close class="beneficiary-file">收起</button></h2>'+detail(row)+'</section>' : '';
  }
  async function reviewApplication(root, id, status, note) {
    const scope = scopes.get(root);
    if (!root.isConnected || !scope?.canReview || !scope.reviewer || !scope.role) throw new Error('当前账号无审核权限。');
    if (!['已通过','未通过'].includes(status)) throw new Error('请选择审核结果。');
    note = String(note || '').trim();
    if (note.length > 500 || (status === '未通过' && !note)) throw new Error('审核未通过时请填写原因，审核意见最多 500 字。');
    const connection = await db();
    const result = await new Promise((resolve,reject) => {
      const transaction = connection.transaction('applications','readwrite');
      const store = transaction.objectStore('applications');
      let updated, validationError;
      const request = store.get(id);
      request.onsuccess = () => {
        const row = request.result;
        if (!row || (scope.foundation && row.foundation && row.foundation !== scope.foundation)) validationError = new Error('申请不在当前审核范围。');
        else if (row.status !== '待审核') validationError = new Error('该申请已完成审核，请刷新查看结果。');
        if (validationError) {transaction.abort();return;}
        updated = {...row,status,review:{reviewer:scope.reviewer,role:scope.role,foundation:scope.foundation,at:new Date().toISOString(),note}};
        store.put(updated);
      };
      transaction.oncomplete = () => resolve(updated);
      transaction.onerror = transaction.onabort = () => reject(validationError || new Error('审核保存失败，请重试。'));
    });
    channel?.postMessage('changed');
    window.dispatchEvent(new Event('beneficiaries:changed'));
    return result;
  }
  function openReview(root, id) {
    const scope = scopes.get(root);
    const row = scope.rows.find(r => r.id === id);
    if (!scope.canReview || !row || row.status !== '待审核' || scope.busy) return;
    root.querySelector('.beneficiary-review-dialog')?.remove();
    const dialog = document.createElement('dialog');
    dialog.className='beneficiary-review-dialog';
    dialog.setAttribute('aria-label','审核受助申请');
    dialog.innerHTML='<form data-beneficiary-review-form data-application="'+esc(id)+'"><h2>审核受助申请</h2><div data-review-information>'+detail(row)+'</div><fieldset class="beneficiary-review-options"><legend>审核结果</legend><label><input type="radio" name="decision" value="已通过" required>通过</label><label><input type="radio" name="decision" value="未通过" required>未通过</label></fieldset><label class="beneficiary-review-note">审核意见 <span data-review-note-label>选填，最多 500 字</span><textarea name="note" rows="3" maxlength="500" placeholder="填写审核意见，未通过时请说明原因"></textarea></label><p data-review-feedback role="status"></p><div class="beneficiary-review-actions"><button type="button" data-review-cancel>取消</button><button type="submit" class="beneficiary-review-submit">提交审核</button></div></form>';
    root.append(dialog);
    const form = dialog.querySelector('form');
    const submitButton = form.querySelector('[type=submit]');
    const cancelButton = form.querySelector('[data-review-cancel]');
    form.addEventListener('change',() => {
      const rejected = form.elements.decision.value === '未通过';
      form.elements.note.required = rejected;
      form.querySelector('[data-review-note-label]').textContent=rejected?'必填，最多 500 字':'选填，最多 500 字';
    });
    cancelButton.addEventListener('click',() => {if (!scope.busy) dialog.close();});
    dialog.addEventListener('cancel',event => {if (scope.busy) event.preventDefault();});
    dialog.addEventListener('close',() => dialog.remove(),{once:true});
    form.addEventListener('submit',async event => {
      event.preventDefault();
      if (scope.busy) return;
      scope.busy=true;submitButton.disabled=true;cancelButton.disabled=true;
      const feedback = form.querySelector('[data-review-feedback]');
      feedback.textContent='正在保存审核…';
      try {
        await reviewApplication(root,id,form.elements.decision.value,form.elements.note.value);
        await refresh(root);
        dialog.close();
      } catch (error) {
        feedback.textContent=error.message;
        submitButton.disabled=false;
      } finally {scope.busy=false;cancelButton.disabled=false;}
    });
    dialog.showModal();
  }
  function workbench(foundation, options = {}) {
    const token = String(++scopeCounter);
    contexts.set(token, {foundation:foundation || '',canReview:options.canReview === true,reviewer:options.reviewer || '',role:options.reviewerRole || ''});
    if (contexts.size > 30) contexts.delete(contexts.keys().next().value);
    return '<section class="beneficiary-workbench" data-beneficiary-context="'+token+'"><div class="page-head"><div><h1>受助者管理</h1><p class="muted">'+(foundation?'查看待对接及本基金会的受助资料与需求':'查看受助资料与需求')+'</p></div></div><div class="card beneficiary-card"><div class="beneficiary-filters"><label>搜索<input type="search" data-beneficiary-search placeholder="姓名或联系方式"></label>'+(!foundation?'<label>接收基金会<select data-beneficiary-foundation><option value="">全部申请</option><option value="unassigned">待对接基金会</option>'+foundations().map(f=>'<option value="'+esc(f.id)+'">'+esc(f.name)+'</option>').join('')+'</select></label>':'')+'<label>审核状态<select data-beneficiary-status><option value="">全部状态</option><option>待审核</option><option>已通过</option><option>未通过</option></select></label><span data-beneficiary-count></span></div><div data-beneficiary-list role="status">正在读取申请…</div><div data-beneficiary-detail></div></div></section>';
  }
  async function refresh(root) {
    const scope = scopes.get(root);
    if (!scope) return;
    const revision = scope.revision = (scope.revision || 0) + 1;
    try {
      const rows = (await all()).filter(r => !scope.foundation || !r.foundation || r.foundation === scope.foundation);
      if (!root.isConnected || revision !== scope.revision) return;
      scope.rows = rows;
      const query = root.querySelector('[data-beneficiary-search]').value.trim().toLowerCase();
      const foundation = root.querySelector('[data-beneficiary-foundation]')?.value;
      const status = root.querySelector('[data-beneficiary-status]').value;
      const filtered = rows.filter(r => (!status || r.status === status) && (!foundation || (foundation === 'unassigned' ? !r.foundation : r.foundation === foundation)) && (r.name+' '+r.contact).toLowerCase().includes(query));
      root.querySelector('[data-beneficiary-count]').textContent = filtered.length+' 条申请';
      root.querySelector('[data-beneficiary-list]').innerHTML = filtered.length ? '<div class="beneficiary-table"><table><thead><tr><th>姓名</th><th>联系方式</th>'+(!scope.foundation?'<th>接收基金会</th>':'')+'<th>需求</th><th>状态</th><th>提交时间</th><th>操作</th></tr></thead><tbody>'+filtered.map(r => '<tr><td>'+esc(r.name)+'</td><td>'+esc(r.contact)+'</td>'+(!scope.foundation?'<td>'+esc(foundationName(r.foundation))+'</td>':'')+'<td class="beneficiary-excerpt">'+esc(r.needs)+'</td><td>'+esc(r.status)+'</td><td>'+esc(date(r.createdAt))+'</td><td><button type="button" class="beneficiary-file" data-beneficiary-open="'+esc(r.id)+'">查看资料</button>'+(scope.canReview && r.status === '待审核'?'<button type="button" class="beneficiary-file" data-beneficiary-review="'+esc(r.id)+'">审核申请</button>':'')+'</td></tr>').join('')+'</tbody></table></div>' : '<div class="empty">'+(query || foundation || status?'未找到匹配的申请':'暂无受助申请')+'</div>';
      updatePreview(root);
      const dialog = root.querySelector('.beneficiary-review-dialog');
      if (dialog?.open) {
        const current = rows.find(r => r.id === dialog.querySelector('form').dataset.application);
        if (!current || current.status !== '待审核') {
          dialog.querySelector('[data-review-feedback]').textContent='该申请已完成审核或已不在当前范围，请关闭后查看结果。';
          dialog.querySelector('[type=submit]').disabled=true;
          if (current) dialog.querySelector('[data-review-information]').innerHTML=detail(current);
        }
      }
    } catch (error) {
      root.querySelector('[data-beneficiary-list]').textContent = error.message;
    }
  }
  function mount() {
    document.querySelectorAll('[data-beneficiary-context]').forEach(root => {
      if (scopes.has(root)) return;
      const token = root.dataset.beneficiaryContext;
      if (!contexts.has(token)) return;
      scopes.set(root,{...contexts.get(token),rows:[],previewId:'',busy:false});
      root.addEventListener('input',event => {
        if (event.target.matches('[data-beneficiary-search],[data-beneficiary-foundation],[data-beneficiary-status]')) { scopes.get(root).previewId='';root.querySelector('[data-beneficiary-detail]').innerHTML='';refresh(root); }
      });
      root.addEventListener('click',event => {
        const button = event.target.closest('[data-beneficiary-open]');
        if (button) {
          const row = scopes.get(root).rows.find(r => r.id === button.dataset.beneficiaryOpen);
          if (row) { scopes.get(root).previewId=row.id;updatePreview(root); }
        }
        if (event.target.closest('[data-beneficiary-close]')) {scopes.get(root).previewId='';root.querySelector('[data-beneficiary-detail]').innerHTML='';}
        const reviewButton=event.target.closest('[data-beneficiary-review]');
        if (reviewButton) openReview(root, reviewButton.dataset.beneficiaryReview);
      });
      refresh(root);
    });
  }
  document.addEventListener('click',async event => {
    const button = event.target.closest('[data-beneficiary-file]');
    if (!button) return;
    const scope = scopes.get(button.closest('[data-beneficiary-context]'));
    try {
      const rows = scope ? scope.rows : (await all()).filter(r => r.owner === 'SJ100028');
      const row = rows.find(r => r.id === button.dataset.beneficiaryFile);
      const file = row?.materials[Number(button.dataset.fileIndex)];
      if (!file || !validTypes.includes(file.type)) return;
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href=url;link.target='_blank';link.rel='noopener';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    } catch { button.textContent = '附件读取失败，请重试'; }
  });
  new MutationObserver(mount).observe(document.documentElement,{childList:true,subtree:true});
  window.addEventListener('beneficiaries:changed',()=>document.querySelectorAll('[data-beneficiary-context]').forEach(refresh));
  window.addEventListener('focus',()=>document.querySelectorAll('[data-beneficiary-context]').forEach(refresh));
  window.Beneficiaries = {all,submit,foundations,esc,detail,workbench};
  mount();
})();
