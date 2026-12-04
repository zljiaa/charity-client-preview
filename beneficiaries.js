(() => {
  'use strict';
  const B = window.Beneficiaries;
  const form = document.querySelector('[data-beneficiary-form]');
  if (!B || !form) return;
  document.querySelector('.personal-home .personal-participation')?.insertAdjacentHTML('beforeend','<a class="menu-row beneficiary-entry" href="#beneficiary-home"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5H5v16h14V5h-4M9 3h6v4H9zM8 12h8M8 16h5"/></svg><span>受助者服务</span><span class="beneficiary-entry-hint">填写资料与需求</span><b>›</b></a>');
  const reviewSelect = document.querySelector('.studio select');
  if (reviewSelect && !document.body.classList.contains('experience')) reviewSelect.insertAdjacentHTML('beforeend','<option value="beneficiaries">受助者服务</option>');
  let materials = [];
  const feedback = document.querySelector('[data-beneficiary-feedback]');
  function renderFiles() {
    form.querySelector('[data-beneficiary-files]').innerHTML=materials.map((f,i)=>'<li>'+B.esc(f.name)+' <button type="button" data-beneficiary-remove="'+i+'" aria-label="移除 '+B.esc(f.name)+'">移除</button></li>').join('');
  }
  form.elements.materials.addEventListener('change',()=> {
    const next=[...materials,...form.elements.materials.files];
    form.elements.materials.value='';
    if (next.length>5 || next.some(f=>!['image/jpeg','image/png','application/pdf'].includes(f.type)||!f.size||f.size>5*1024*1024)) {feedback.textContent='请选择 JPG、PNG 或 PDF，最多 5 份，每份不超过 5 MB，且不能为空。';return;}
    materials=next;feedback.textContent='';renderFiles();
  });
  form.addEventListener('click',event=>{
    const button=event.target.closest('[data-beneficiary-remove]');
    if(button){materials.splice(Number(button.dataset.beneficiaryRemove),1);renderFiles();}
  });
  form.addEventListener('submit',async event=> {
    event.preventDefault();
    const button=document.querySelector('.beneficiary-submit-bar [type=submit]');
    if(button.disabled)return;
    button.disabled=true;feedback.textContent='正在提交…';
    try {
      await B.submit({name:form.elements.name.value,contact:form.elements.contact.value,qualification:form.elements.qualification.value,needs:form.elements.needs.value,consent:form.elements.consent.checked,materials});
      form.reset();materials=[];renderFiles();feedback.textContent='';
      await renderMine();
      if(window.experienceApp)window.experienceApp.navigate('beneficiary-home');else location.hash='beneficiary-home';
    } catch(error) { feedback.textContent=error.message; }
    finally {button.disabled=false;}
  });
  async function renderMine() {
    const target=document.querySelector('[data-beneficiary-mine]');
    try {
      const rows=(await B.all()).filter(r=>r.owner==='SJ100028');
      document.querySelector('[data-beneficiary-total]').textContent=rows.length+' 条';
      target.innerHTML=rows.length?rows.map(r=>'<details class="beneficiary-application"><summary><span>'+B.esc(r.name)+'的受助申请</span><span class="beneficiary-status" data-status="'+B.esc(r.status)+'">'+B.esc(r.status)+'</span></summary><p class="beneficiary-application-meta">'+B.esc(new Date(r.createdAt).toLocaleDateString('zh-CN'))+' · '+B.esc(B.foundations().find(f=>f.id===r.foundation)?.name||r.foundation||'待对接基金会')+'</p>'+B.detail(r)+'</details>').join(''):'<div class="beneficiary-empty"><span class="beneficiary-empty-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5H5v16h14V5h-4M9 3h6v4H9zM8 12h8M8 16h5"/></svg></span><h4>暂无受助申请</h4><p>填写资料与需求后，可在这里查看申请</p></div>';
    } catch(error) {target.textContent=error.message;}
  }
  window.addEventListener('beneficiaries:changed',renderMine);
  window.addEventListener('focus',renderMine);
  renderMine();
})();
