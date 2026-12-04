'use strict';
// Prototype-only controls. Business access is evaluated by WorkbenchCollaboration.
window.WorkbenchMemberPreview = {
  mount(ctx) {
    const {D, S, C, esc, currentMember, authorizedShops, currentShop, canUse, switchMember, toast} = ctx;
    const main = document.querySelector('#main');
    if (!main) return;
    const members = D.members.filter(m => m.org === S.org && m.accountKey);
    const member = currentMember();
    const admin = members.find(m => m.role === '组织管理员');
    const shops = authorizedShops();
    const section = document.createElement('section');
    section.className = 'member-preview';
    section.setAttribute('aria-label', '原型演示工具');
    section.innerHTML = '<div class="member-preview-controls"><strong>原型演示 · 成员视角</strong>' +
      '<label>当前成员<select data-preview-member aria-label="预览成员">' + members.map(m =>
        '<option value="' + esc(m.id) + '"' + (m.id === member?.id ? ' selected' : '') + '>' +
        esc(m.name + ' · ' + (m.role === '组织管理员' ? m.role : m.permissionExample || '自定义权限')) + '</option>').join('') +
      '</select></label><button type="button" class="btn" data-preview-copy>复制视角链接</button>' +
      (member?.role !== '组织管理员' && admin ? '<button type="button" class="btn" data-preview-admin>返回管理员</button>' : '') +
      '</div><details class="member-preview-access"><summary>当前权限 · 可访问店铺 ' + shops.length +
      ' 家 · ' + esc(['orders','products','analytics','shop','logs'].filter(canUse).map(k => ({orders:'订单查询',products:'商品管理',analytics:'数据中心',shop:'店铺管理',logs:'操作记录'})[k]).join('、') || '暂无业务权限') +
      '</summary>'+(canUse('logs')?'<p>操作记录：本组织全部操作与审批记录</p>':'')+'<div class="member-preview-scopes">'  + (shops.map(shop => {
        const features = ['analytics','shop'].filter(key => C.canFeature(key, shop.id));
        const rows = D.products.filter(p => p.shop === shop.id).map(p => {
          const labels = C.accessCatalog.filter(([key]) => C.canProduct(p, key)).map(([,label]) => label);
          return labels.length ? '<li><strong>' + esc(p.name) + '</strong><span>' + esc(labels.join('、')) + '</span></li>' : '';
        }).filter(Boolean);
        return '<div><h3>' + esc(shop.name) + (shop.id === currentShop()?.id ? ' · 当前店铺' : '') + '</h3><p>店铺功能：' +
          esc(features.map(k => ({analytics:'数据中心',shop:'店铺管理'})[k]).filter(Boolean).join('、') || '暂无') +
          '</p><ul>' + (rows.join('') || '<li>暂无商品授权</li>') + '</ul></div>';
      }).join('') || '<p>暂无店铺或商品授权，请返回管理员，在成员管理中配置权限。</p>') +
      '</div></details><div class="member-preview-link" hidden><label>视角链接<input readonly aria-label="视角链接"></label></div>';
    main.prepend(section);
    section.querySelector('[data-preview-member]').addEventListener('change', e => switchMember(e.target.value));
    section.querySelector('[data-preview-admin]')?.addEventListener('click', () => switchMember(admin.id));
    section.querySelector('[data-preview-copy]').addEventListener('click', async () => {
      const url = location.href;
      try {
        await navigator.clipboard.writeText(url);
        toast('成员视角链接已复制');
      } catch {
        const field = section.querySelector('.member-preview-link');
        field.hidden = false;
        const input = field.querySelector('input');
        input.value = url; input.focus(); input.select();
        toast('请复制已选中的成员视角链接');
      }
    });
  }
};
