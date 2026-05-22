/* =========================================================================
   ClientOS — static MVP demo
   Vanilla HTML/CSS/JS. No build. Mock data + localStorage.
   ========================================================================= */

/* ===== Constants ===== */
const STORAGE_KEY = 'clientos_state_v1';
const TASK_STATUSES = ['todo', 'in_progress', 'blocked', 'in_review', 'done'];
const STATUS_LABEL = {
  todo: 'To Do',
  in_progress: 'In Progress',
  blocked: 'Blocked',
  in_review: 'In Review',
  done: 'Done',
  active: 'Active',
  on_hold: 'On Hold',
  archived: 'Archived',
  planned: 'Planned',
  completed: 'Completed',
  cancelled: 'Cancelled',
};
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const PROJECT_STATUSES = ['planned', 'active', 'on_hold', 'completed', 'cancelled'];
const CLIENT_STATUSES = ['active', 'on_hold', 'archived'];

/* ===== State ===== */
let STATE = loadState() ?? clone(window.SEED);
let MODAL = null;    // { title, body, footer } object
let DROPDOWN = null; // 'notifications' | null
let SIDEBAR_OPEN = false; // mobile drawer state

function clone(o) { return JSON.parse(JSON.stringify(o)); }
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE));
}
function apply(mutator) {
  mutator(STATE);
  saveState();
  render();
}
function resetState() {
  if (!confirm('Сбросить демо-данные к исходным?')) return;
  localStorage.removeItem(STORAGE_KEY);
  STATE = clone(window.SEED);
  MODAL = null; DROPDOWN = null;
  location.hash = '#/';
  render();
}

/* ===== Helpers ===== */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));
const uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

const me           = () => STATE.users.find((u) => u.id === STATE.currentUserId);
const userById     = (id) => STATE.users.find((u) => u.id === id);
const clientById   = (id) => STATE.clients.find((c) => c.id === id);
const projectById  = (id) => STATE.projects.find((p) => p.id === id);
const taskById     = (id) => STATE.tasks.find((t) => t.id === id);
const channelById  = (id) => STATE.channels.find((c) => c.id === id);
const meetingById  = (id) => STATE.meetings.find((m) => m.id === id);

const projectsOf   = (clientId) => STATE.projects.filter((p) => p.clientId === clientId);
const tasksOf      = (projectId) => STATE.tasks.filter((t) => t.projectId === projectId);
const contactsOf   = (clientId) => STATE.contacts.filter((c) => c.clientId === clientId);
const meetingsOfClient  = (clientId)  => STATE.meetings.filter((m) => m.clientId  === clientId);
const meetingsOfProject = (projectId) => STATE.meetings.filter((m) => m.projectId === projectId);
const filesOfScope = (scopeType, scopeId) => STATE.files.filter((f) => f.scopeType === scopeType && f.scopeId === scopeId);
const filesOfClient = (clientId) => {
  const projects = projectsOf(clientId).map((p) => p.id);
  const tasks = STATE.tasks.filter((t) => projects.includes(t.projectId)).map((t) => t.id);
  return STATE.files.filter((f) =>
    (f.scopeType === 'client'  && f.scopeId === clientId) ||
    (f.scopeType === 'project' && projects.includes(f.scopeId)) ||
    (f.scopeType === 'task'    && tasks.includes(f.scopeId)));
};
const filesOfProject = (projectId) => {
  const tasks = tasksOf(projectId).map((t) => t.id);
  return STATE.files.filter((f) =>
    (f.scopeType === 'project' && f.scopeId === projectId) ||
    (f.scopeType === 'task'    && tasks.includes(f.scopeId)));
};
const commentsOf = (parentType, parentId) =>
  STATE.comments.filter((c) => c.parentType === parentType && c.parentId === parentId);
const activityOfClient = (clientId) => {
  const projects = projectsOf(clientId).map((p) => p.id);
  return STATE.activity.filter((a) =>
    (a.scopeType === 'client'  && a.scopeId === clientId) ||
    (a.scopeType === 'project' && projects.includes(a.scopeId)));
};
const activityOfProject = (projectId) =>
  STATE.activity.filter((a) => a.scopeType === 'project' && a.scopeId === projectId);

const unreadNotifications = () =>
  STATE.notifications.filter((n) => n.userId === STATE.currentUserId && n.readAt === null);

function fmtDate(iso, withTime = false) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.toLocaleString('ru-RU', withTime
    ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
    : { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}
function fmtRelative(iso) {
  if (!iso) return '';
  const d = new Date(iso); const now = new Date();
  const diff = (now - d) / 1000;
  if (diff < 60)     return 'сейчас';
  if (diff < 3600)   return Math.floor(diff / 60) + ' мин назад';
  if (diff < 86400)  return Math.floor(diff / 3600) + ' ч назад';
  if (diff < 604800) return Math.floor(diff / 86400) + ' дн назад';
  return fmtDate(iso);
}
function fmtSize(b) {
  if (b < 1024)        return b + ' B';
  if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
  return (b / 1024 / 1024).toFixed(1) + ' MB';
}

function avatar(user, size = '') {
  const u = typeof user === 'string' ? userById(user) : user;
  if (!u) return '<span class="avatar ' + size + '" style="background:#cdd2dc">?</span>';
  return `<span class="avatar ${size}" style="background:${u.color}" title="${esc(u.name)}">${esc(u.initials)}</span>`;
}
function pill(value, kind = 'status') {
  if (!value) return '';
  if (kind === 'priority') return `<span class="priority-pill priority-${esc(value)}">${esc(value)}</span>`;
  const label = STATUS_LABEL[value] || value;
  return `<span class="status-pill status-${esc(value)}">${esc(label)}</span>`;
}

/* ===== Router ===== */
function parseHash() {
  const raw = (location.hash || '#/').slice(1);
  const [path, queryStr] = raw.split('?');
  const segments = path.split('/').filter(Boolean);
  const query = Object.fromEntries(new URLSearchParams(queryStr || ''));
  return { path: '/' + segments.join('/'), segments, query };
}
function navigate(hash) { SIDEBAR_OPEN = false; location.hash = hash; }
window.addEventListener('hashchange', render);
window.addEventListener('DOMContentLoaded', render);

/* ===== Main render ===== */
function render() {
  const root = document.getElementById('app');
  if (!STATE.currentUserId) {
    root.innerHTML = renderLogin();
    attachGlobalListeners();
    return;
  }
  const route = parseHash();
  root.innerHTML =
    `<div class="shell ${SIDEBAR_OPEN ? 'sidebar-open' : ''}">` +
      renderSidebar(route) +
      renderTopbar(route) +
      `<main class="main">${renderMain(route)}</main>` +
      (SIDEBAR_OPEN ? '<div class="sidebar-backdrop" data-action="close-sidebar"></div>' : '') +
    `</div>` +
    (MODAL ? renderModalEl() : '');
  attachGlobalListeners();
}

/* ===== Login ===== */
function renderLogin() {
  return `
    <div class="login-shell">
      <div class="login-card">
        <div class="login-card-brand">C</div>
        <h1>ClientOS</h1>
        <p>Войдите как один из членов команды (демо).</p>
        ${STATE.users.map((u) => `
          <button class="user-pick" data-action="login" data-user-id="${u.id}">
            ${avatar(u, 'lg')}
            <div>
              <div class="name">${esc(u.name)}</div>
              <div class="role">${esc(u.role)} · ${esc(u.email)}</div>
            </div>
          </button>
        `).join('')}
        <p style="margin-top:24px;font-size:11.5px;">Данные хранятся локально в браузере (localStorage).</p>
      </div>
    </div>`;
}

/* ===== Sidebar ===== */
function renderSidebar(route) {
  const cur = me();
  return `
    <aside class="sidebar">
      <div class="sidebar-header">
        <span class="brand-mark">C</span>
        <span class="brand">ClientOS</span>
      </div>
      <nav class="sidebar-nav">
        ${sidebarLink('#/', '🏠', 'Дашборд', route.path === '/')}
        ${sidebarLink('#/calendar', '📅', 'Календарь', route.path === '/calendar')}
        ${sidebarLink('#/chat', '💬', 'Чаты', route.path === '/chat')}
        ${sidebarLink('#/inbox', '🔔', 'Входящие', route.path === '/inbox')}
      </nav>
      <div class="sidebar-section-title row between">
        <span>Клиенты</span>
        <button class="btn ghost sm" data-action="new-client" title="Новый клиент">+</button>
      </div>
      <div class="sidebar-clients">
        ${STATE.clients.map((c) => `
          <div class="client-item ${route.segments[0] === 'clients' && route.segments[1] === c.id ? 'active' : ''}"
               data-nav="#/clients/${c.id}">
            <span class="row" style="gap:8px;min-width:0">
              <span class="dot ${esc(c.status)}"></span>
              <span class="truncate">${esc(c.name)}</span>
            </span>
            <span class="faint" style="font-size:11px">${projectsOf(c.id).length}</span>
          </div>
        `).join('')}
      </div>
      <div class="sidebar-footer">
        ${avatar(cur)}
        <div style="flex:1;min-width:0">
          <div class="truncate" style="font-weight:500">${esc(cur.name)}</div>
          <div class="faint" style="font-size:11px">${esc(cur.role)}</div>
        </div>
        <button class="icon-button" data-action="logout" title="Выйти">⎋</button>
      </div>
    </aside>`;
}
function sidebarLink(href, icon, label, active) {
  return `<a class="sidebar-link ${active ? 'active' : ''}" data-nav="${href}"><span class="ico">${icon}</span>${esc(label)}</a>`;
}

/* ===== Topbar ===== */
function renderTopbar(route) {
  const q = route.query.q || '';
  const unread = unreadNotifications().length;
  return `
    <header class="topbar">
      <button class="icon-button mobile-menu-btn" data-action="toggle-sidebar" aria-label="Меню">☰</button>
      <form class="topbar-search" data-form="search">
        <input type="search" name="q" placeholder="Глобальный поиск…" value="${esc(q)}" />
      </form>
      <div class="topbar-actions">
        <div class="relative">
          <button class="icon-button" data-action="toggle-notifications" title="Уведомления">
            🔔${unread ? `<span class="badge">${unread}</span>` : ''}
          </button>
          ${DROPDOWN === 'notifications' ? renderNotificationsDropdown() : ''}
        </div>
        <button class="icon-button" data-action="reset" title="Сбросить демо-данные">↺</button>
      </div>
    </header>`;
}

/* ===== Main dispatch ===== */
function renderMain(route) {
  if (route.path === '/')              return renderDashboard();
  if (route.path === '/calendar')      return renderCalendar(route.query);
  if (route.path === '/chat')          return renderChat(route.query);
  if (route.path === '/inbox')         return renderInbox();
  if (route.path === '/search')        return renderSearch(route.query.q || '');
  if (route.segments[0] === 'clients'  && route.segments[1]) return renderClient(route.segments[1], route.query);
  if (route.segments[0] === 'projects' && route.segments[1]) return renderProject(route.segments[1], route.query);
  return `<div class="empty">404 — страница не найдена. <a href="#/">На главную</a></div>`;
}

/* ===== Dashboard ===== */
function renderDashboard() {
  const myTasks = STATE.tasks.filter((t) => t.assigneeId === STATE.currentUserId && t.status !== 'done')
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
  const today = todayIso();
  const upcomingMeetings = STATE.meetings
    .filter((m) => m.attendeeIds.includes(STATE.currentUserId) && m.startsAt.slice(0, 10) >= today)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .slice(0, 5);
  const activeClients = STATE.clients.filter((c) => c.status === 'active');

  return `
    <div class="hero">
      <h1>Привет, ${esc(me().name.split(' ')[0])} 👋</h1>
      <p>Сегодня ${fmtDate(new Date().toISOString())}. Ниже — открытые задачи, ближайшие встречи и активные клиенты вашей команды.</p>
      <div class="hero-stats">
        <div class="hero-stat"><div class="num">${myTasks.length}</div><div class="lbl">Открытые задачи</div></div>
        <div class="hero-stat"><div class="num">${upcomingMeetings.length}</div><div class="lbl">Ближайшие встречи</div></div>
        <div class="hero-stat"><div class="num">${activeClients.length}</div><div class="lbl">Активные клиенты</div></div>
        <div class="hero-stat"><div class="num">${unreadNotifications().length}</div><div class="lbl">Непрочитанные</div></div>
      </div>
    </div>

    <div class="stack-md">
      <section>
        <h2 class="section-title">Мои задачи</h2>
        ${myTasks.length === 0
          ? '<div class="empty">Все задачи закрыты 🎉</div>'
          : myTasks.slice(0, 8).map(renderTaskRow).join('')}
      </section>

      <section>
        <h2 class="section-title">Ближайшие встречи</h2>
        ${upcomingMeetings.length === 0
          ? '<div class="empty">Встреч нет.</div>'
          : upcomingMeetings.map(renderMeetingRow).join('')}
      </section>

      <section>
        <h2 class="section-title">Активные клиенты</h2>
        <div class="grid-cards">
          ${activeClients.map((c) => `
            <div class="card" style="padding:14px;cursor:pointer" data-nav="#/clients/${c.id}">
              <div class="row between">
                <strong>${esc(c.name)}</strong>
                ${pill(c.status)}
              </div>
              <div class="muted" style="font-size:12px;margin-top:6px">${esc(c.description)}</div>
              <div class="row" style="gap:6px;margin-top:10px;font-size:11px;color:var(--text-muted)">
                <span>📁 ${projectsOf(c.id).length} проектов</span>
                <span>·</span>
                <span>📅 ${meetingsOfClient(c.id).length} встреч</span>
              </div>
            </div>
          `).join('')}
        </div>
      </section>
    </div>`;
}

function renderTaskRow(t) {
  const project = projectById(t.projectId);
  const client = project ? clientById(project.clientId) : null;
  return `
    <div class="list-row" data-action="open-task" data-task-id="${t.id}">
      <div class="grow">
        <div class="title">${esc(t.title)}</div>
        <div class="sub">${esc(client?.name ?? '—')} / ${esc(project?.name ?? '—')} · до ${fmtDate(t.dueDate)}</div>
      </div>
      ${pill(t.priority, 'priority')}
      ${pill(t.status)}
      ${avatar(t.assigneeId, 'sm')}
    </div>`;
}
function renderMeetingRow(m) {
  const client = m.clientId ? clientById(m.clientId) : null;
  const project = m.projectId ? projectById(m.projectId) : null;
  return `
    <div class="list-row" data-action="open-meeting" data-meeting-id="${m.id}">
      <div class="grow">
        <div class="title">${esc(m.title)}</div>
        <div class="sub">${fmtDate(m.startsAt, true)}–${fmtTime(m.endsAt)} · ${esc(m.location)} · ${[client?.name, project?.name].filter(Boolean).map(esc).join(' / ') || '—'}</div>
      </div>
      <div class="row" style="gap:2px">${m.attendeeIds.map((id) => avatar(id, 'sm')).join('')}</div>
    </div>`;
}

/* ===== Client detail ===== */
function renderClient(clientId, query) {
  const c = clientById(clientId);
  if (!c) return `<div class="empty">Клиент не найден.</div>`;
  const tab = query.tab || 'projects';
  const tabs = ['projects', 'chat', 'meetings', 'files', 'activity', 'contacts'];

  let body = '';
  if (tab === 'projects') body = renderClientProjects(c);
  if (tab === 'chat')     body = renderClientChat(c);
  if (tab === 'meetings') body = renderClientMeetings(c);
  if (tab === 'files')    body = renderClientFiles(c);
  if (tab === 'activity') body = renderClientActivity(c);
  if (tab === 'contacts') body = renderClientContacts(c);

  return `
    <div class="breadcrumb">
      <a data-nav="#/">Дашборд</a><span class="sep">/</span><span>Клиенты</span><span class="sep">/</span><span>${esc(c.name)}</span>
    </div>
    <div class="page-header">
      <div>
        <h1 class="page-title">${esc(c.name)} ${pill(c.status)}</h1>
        <p class="page-subtitle">${esc(c.description)} · Owner: ${esc(userById(c.ownerId)?.name ?? '—')}</p>
        <div class="row" style="gap:6px;margin-top:8px">${c.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
      </div>
      <div class="row">
        <button class="btn" data-action="new-meeting" data-client-id="${c.id}">+ Встреча</button>
        <button class="btn primary" data-action="new-project" data-client-id="${c.id}">+ Проект</button>
      </div>
    </div>

    <div class="tabs">
      ${tabs.map((t) => `<button class="tab ${tab === t ? 'active' : ''}" data-nav="#/clients/${c.id}?tab=${t}">${tabLabel(t)}</button>`).join('')}
    </div>

    ${body}`;
}
function tabLabel(t) {
  return ({ projects: 'Проекты', chat: 'Чат', meetings: 'Встречи', files: 'Файлы', activity: 'Активность', contacts: 'Контакты', tasks: 'Задачи' })[t] || t;
}

function renderClientProjects(c) {
  const projects = projectsOf(c.id);
  if (!projects.length) return `<div class="empty">У клиента пока нет проектов. <button class="btn primary sm" data-action="new-project" data-client-id="${c.id}">Создать первый</button></div>`;
  return `<div class="grid-cards">${projects.map((p) => `
    <div class="card" style="padding:14px;cursor:pointer" data-nav="#/projects/${p.id}">
      <div class="row between">
        <strong>${esc(p.name)}</strong>
        ${pill(p.status)}
      </div>
      <div class="muted" style="font-size:12px;margin-top:4px">${esc(p.description || '')}</div>
      <div class="row" style="gap:8px;margin-top:10px;font-size:11px;color:var(--text-muted)">
        ${pill(p.priority, 'priority')}
        <span>${tasksOf(p.id).length} задач</span>
        <span>·</span>
        <span>${fmtDate(p.startDate)} → ${fmtDate(p.endDate)}</span>
      </div>
    </div>
  `).join('')}</div>`;
}
function renderClientChat(c) {
  const ch = STATE.channels.find((x) => x.scopeType === 'client' && x.scopeId === c.id);
  if (!ch) return `<div class="empty">Канал клиента не создан.</div>`;
  return renderChannelPane(ch.id);
}
function renderClientMeetings(c) {
  const ms = meetingsOfClient(c.id).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (!ms.length) return `<div class="empty">Встреч нет. <button class="btn primary sm" data-action="new-meeting" data-client-id="${c.id}">Создать</button></div>`;
  return ms.map(renderMeetingRow).join('');
}
function renderClientFiles(c) {
  const fs = filesOfClient(c.id);
  if (!fs.length) return `<div class="empty">Файлов нет.</div>`;
  return fs.map(renderFileRow).join('');
}
function renderClientActivity(c) {
  const items = activityOfClient(c.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return renderActivityList(items);
}
function renderClientContacts(c) {
  const items = contactsOf(c.id);
  if (!items.length) return `<div class="empty">Контактов нет.</div>`;
  return `<div class="stack-sm">${items.map((k) => `
    <div class="list-row">
      <div class="avatar" style="background:#5b6573">${esc(k.name.split(' ').map((s) => s[0]).join('').slice(0, 2))}</div>
      <div class="grow">
        <div class="title">${esc(k.name)} <span class="faint">— ${esc(k.role || '')}</span></div>
        <div class="sub">${esc(k.email || '')} · ${esc(k.phone || '')}</div>
      </div>
    </div>
  `).join('')}</div>`;
}

/* ===== Project detail ===== */
function renderProject(projectId, query) {
  const p = projectById(projectId);
  if (!p) return `<div class="empty">Проект не найден.</div>`;
  const c = clientById(p.clientId);
  const tab = query.tab || 'tasks';
  const tabs = ['tasks', 'chat', 'meetings', 'files', 'activity'];

  let body = '';
  if (tab === 'tasks')    body = renderKanban(p);
  if (tab === 'chat')     body = renderProjectChat(p);
  if (tab === 'meetings') body = renderProjectMeetings(p);
  if (tab === 'files')    body = renderProjectFiles(p);
  if (tab === 'activity') body = renderActivityList(activityOfProject(p.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));

  return `
    <div class="breadcrumb">
      <a data-nav="#/">Дашборд</a><span class="sep">/</span>
      <a data-nav="#/clients/${c.id}">${esc(c.name)}</a><span class="sep">/</span>
      <span>${esc(p.name)}</span>
    </div>
    <div class="page-header">
      <div>
        <h1 class="page-title">${esc(p.name)} ${pill(p.status)} ${pill(p.priority, 'priority')}</h1>
        <p class="page-subtitle">${esc(p.description || '')} · ${fmtDate(p.startDate)} → ${fmtDate(p.endDate)}</p>
      </div>
      <div class="row">
        <button class="btn" data-action="new-meeting" data-project-id="${p.id}" data-client-id="${c.id}">+ Встреча</button>
        <button class="btn primary" data-action="new-task" data-project-id="${p.id}">+ Задача</button>
      </div>
    </div>

    <div class="tabs">
      ${tabs.map((t) => `<button class="tab ${tab === t ? 'active' : ''}" data-nav="#/projects/${p.id}?tab=${t}">${tabLabel(t)}</button>`).join('')}
    </div>

    ${body}`;
}
function renderKanban(p) {
  const tasks = tasksOf(p.id);
  return `<div class="kanban">${TASK_STATUSES.map((status) => {
    const colTasks = tasks.filter((t) => t.status === status).sort((a, b) => a.position - b.position);
    return `
      <div class="kanban-column" data-drop-status="${status}">
        <div class="kanban-column-header">
          <span>${STATUS_LABEL[status]}</span>
          <span class="kanban-column-count">${colTasks.length}</span>
        </div>
        ${colTasks.map((t) => `
          <div class="task-card" draggable="true" data-task-id="${t.id}" data-action="open-task">
            <div class="task-card-title">${esc(t.title)}</div>
            <div class="task-card-meta">
              <span class="left">${pill(t.priority, 'priority')}${t.dueDate ? `<span>📅 ${fmtDate(t.dueDate)}</span>` : ''}</span>
              ${avatar(t.assigneeId, 'sm')}
            </div>
          </div>
        `).join('')}
      </div>`;
  }).join('')}</div>`;
}
function renderProjectChat(p) {
  const ch = STATE.channels.find((x) => x.scopeType === 'project' && x.scopeId === p.id);
  if (!ch) return `<div class="empty">Канал проекта не создан.</div>`;
  return renderChannelPane(ch.id);
}
function renderProjectMeetings(p) {
  const ms = meetingsOfProject(p.id).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (!ms.length) return `<div class="empty">Встреч нет.</div>`;
  return ms.map(renderMeetingRow).join('');
}
function renderProjectFiles(p) {
  const fs = filesOfProject(p.id);
  if (!fs.length) return `<div class="empty">Файлов нет.</div>`;
  return fs.map(renderFileRow).join('');
}

function renderFileRow(f) {
  return `
    <div class="list-row">
      <span style="font-size:20px">📄</span>
      <div class="grow">
        <div class="title">${esc(f.name)}</div>
        <div class="sub">${fmtSize(f.sizeBytes)} · загрузил ${esc(userById(f.uploadedById)?.name ?? '—')} · ${fmtRelative(f.uploadedAt)}</div>
      </div>
      <button class="btn ghost sm">Скачать</button>
    </div>`;
}
function renderActivityList(items) {
  if (!items.length) return `<div class="empty">Активности нет.</div>`;
  return `<div class="activity-list">${items.map((a) => {
    const actor = userById(a.actorId);
    const verb = activityVerbText(a);
    return `
      <div class="activity-item">
        ${avatar(actor, 'sm')}
        <div class="grow">
          <div><strong>${esc(actor?.name ?? '—')}</strong> ${verb}</div>
          <div class="when">${fmtRelative(a.createdAt)}</div>
        </div>
      </div>`;
  }).join('')}</div>`;
}
function activityVerbText(a) {
  const p = a.payload || {};
  switch (a.verb) {
    case 'status_changed': return `перевёл задачу «${esc(p.title || '')}» из ${pill(p.from)} в ${pill(p.to)}`;
    case 'commented':      return `прокомментировал задачу «${esc(p.title || '')}»`;
    case 'scheduled':      return `назначил встречу «${esc(p.title || '')}»`;
    case 'uploaded':       return `загрузил файл <strong>${esc(p.name || '')}</strong>`;
    case 'assigned':       return `назначил задачу «${esc(p.title || '')}» на ${esc(userById(p.assigneeId)?.name ?? '—')}`;
    case 'created':        return `создал «${esc(p.name || p.title || '')}»`;
    default:               return `выполнил действие <em>${esc(a.verb)}</em>`;
  }
}

/* ===== Calendar ===== */
function isoDateLocal(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function todayIso() { return isoDateLocal(new Date()); }

function renderCalendar(query) {
  const cursor = query.m ? new Date(query.m + '-01') : new Date(todayIso().slice(0, 7) + '-01');
  const year = cursor.getFullYear(); const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
  const filterType = query.type || 'all';

  const first = new Date(year, month, 1);
  const startDow = (first.getDay() + 6) % 7; // 0 = Monday
  const startDate = new Date(year, month, 1 - startDow);
  const days = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(startDate); d.setDate(startDate.getDate() + i);
    days.push(d);
  }

  const allTasks = STATE.tasks.filter((t) => t.dueDate);
  const allMeetings = STATE.meetings;

  const eventsByDate = {};
  if (filterType === 'all' || filterType === 'task') {
    allTasks.forEach((t) => {
      (eventsByDate[t.dueDate] ||= []).push({ kind: 'task', id: t.id, title: t.title, sortKey: t.priority });
    });
  }
  if (filterType === 'all' || filterType === 'meeting') {
    allMeetings.forEach((m) => {
      const dk = m.startsAt.slice(0, 10);
      (eventsByDate[dk] ||= []).push({ kind: 'meeting', id: m.id, title: m.title, time: fmtTime(m.startsAt) });
    });
  }

  const dow = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const today = todayIso();
  const prevM = new Date(year, month - 1, 1); const nextM = new Date(year, month + 1, 1);
  const fmtM = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Календарь</h1>
        <p class="page-subtitle">Единая сетка: задачи (с дедлайном) и встречи. Фильтруйте чипами выше.</p>
      </div>
      <button class="btn primary" data-action="new-meeting">+ Встреча</button>
    </div>

    <div class="calendar-toolbar">
      <button class="btn sm" data-nav="#/calendar?m=${fmtM(prevM)}&type=${filterType}">◀</button>
      <div class="calendar-month-label">${monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}</div>
      <button class="btn sm" data-nav="#/calendar?m=${fmtM(nextM)}&type=${filterType}">▶</button>
      <button class="btn sm" data-nav="#/calendar">Сегодня</button>
      <div class="spacer"></div>
      <div class="row" style="gap:6px">
        ${['all', 'task', 'meeting'].map((f) => `
          <button class="chip ${filterType === f ? 'primary' : ''}" data-nav="#/calendar?m=${fmtM(cursor)}&type=${f}">
            ${({ all: 'Все', task: 'Только задачи', meeting: 'Только встречи' })[f]}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="calendar-grid">
      ${dow.map((d) => `<div class="calendar-dow">${d}</div>`).join('')}
      ${days.map((d) => {
        const ds = isoDateLocal(d);
        const otherMonth = d.getMonth() !== month;
        const isToday = ds === today;
        const events = eventsByDate[ds] || [];
        return `
          <div class="calendar-day ${otherMonth ? 'other-month' : ''} ${isToday ? 'today' : ''}" data-cal-date="${ds}">
            <span class="calendar-day-num">${d.getDate()}</span>
            ${events.map((ev) => ev.kind === 'meeting'
              ? `<span class="cal-event meeting" draggable="true" data-action="open-meeting" data-meeting-id="${ev.id}" data-cal-kind="meeting" data-cal-id="${ev.id}">${esc(ev.time)} ${esc(ev.title)}</span>`
              : `<span class="cal-event task" draggable="true" data-action="open-task" data-task-id="${ev.id}" data-cal-kind="task" data-cal-id="${ev.id}">${esc(ev.title)}</span>`
            ).join('')}
          </div>`;
      }).join('')}
    </div>`;
}

/* ===== Chat ===== */
function renderChat(query) {
  const channels = STATE.channels.filter((ch) =>
    ch.memberIds.includes(STATE.currentUserId) || ch.scopeType !== 'dm');
  const activeId = query.ch || channels[0]?.id;
  return `
    <div class="page-header">
      <div><h1 class="page-title">Чаты</h1><p class="page-subtitle">Каналы по проектам, по клиентам и личные сообщения.</p></div>
    </div>
    <div class="chat-layout">
      <aside class="chat-channels">
        ${renderChannelGroup('Проекты', channels.filter((c) => c.scopeType === 'project'), activeId)}
        ${renderChannelGroup('Клиенты', channels.filter((c) => c.scopeType === 'client'),  activeId)}
        ${renderChannelGroup('Личные',  channels.filter((c) => c.scopeType === 'dm'),       activeId)}
      </aside>
      <div>
        ${activeId ? renderChannelPane(activeId) : '<div class="empty">Выберите канал слева.</div>'}
      </div>
    </div>`;
}
function renderChannelGroup(title, items, activeId) {
  if (!items.length) return '';
  return `<h3>${title}</h3>` + items.map((ch) =>
    `<div class="chat-channel ${ch.id === activeId ? 'active' : ''}" data-nav="#/chat?ch=${ch.id}">
       ${ch.scopeType === 'dm' ? '👤' : '#'} <span class="truncate">${esc(ch.scopeType === 'project' || ch.scopeType === 'client' ? ch.name.replace(/^#/, '') : ch.name)}</span>
     </div>`).join('');
}
function renderChannelPane(channelId) {
  const ch = channelById(channelId);
  if (!ch) return `<div class="empty">Канал не найден.</div>`;
  const msgs = STATE.messages.filter((m) => m.channelId === channelId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  let context = ch.name;
  if (ch.scopeType === 'project') {
    const p = projectById(ch.scopeId); const c = p ? clientById(p.clientId) : null;
    context = `${ch.name} · ${c?.name ?? ''} / ${p?.name ?? ''}`;
  } else if (ch.scopeType === 'client') {
    context = `${ch.name} · ${clientById(ch.scopeId)?.name ?? ''}`;
  }
  return `
    <div class="chat-pane">
      <div class="chat-pane-header">${esc(context)}</div>
      <div class="chat-messages" id="chat-messages-${ch.id}">
        ${msgs.length === 0 ? '<div class="empty">Пока пусто. Напишите первое сообщение.</div>'
          : msgs.map((m) => {
              const mine = m.authorId === STATE.currentUserId;
              const u = userById(m.authorId);
              return `
                <div class="chat-message ${mine ? 'mine' : ''}">
                  ${avatar(u, 'sm')}
                  <div>
                    <div class="meta">${esc(u?.name || '')} · ${fmtRelative(m.createdAt)}</div>
                    <div class="body">${esc(m.body)}</div>
                  </div>
                </div>`;
            }).join('')}
      </div>
      <form class="chat-input-row" data-form="send-message" data-channel-id="${ch.id}">
        <input type="text" name="body" placeholder="Сообщение в ${esc(ch.name)}…" autocomplete="off" required />
        <button class="btn primary">Отправить</button>
      </form>
    </div>`;
}

/* ===== Inbox / notifications ===== */
function renderInbox() {
  const items = STATE.notifications
    .filter((n) => n.userId === STATE.currentUserId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return `
    <div class="page-header">
      <div><h1 class="page-title">Входящие</h1><p class="page-subtitle">Уведомления о ваших задачах, упоминаниях и встречах.</p></div>
      <button class="btn" data-action="mark-all-read">Прочитать все</button>
    </div>
    ${items.length === 0 ? '<div class="empty">Пусто.</div>' : items.map(renderNotificationItem).join('')}`;
}
function renderNotificationItem(n) {
  return `
    <div class="list-row ${n.readAt ? '' : 'unread'}" data-action="open-notification" data-notification-id="${n.id}" style="${n.readAt ? '' : 'border-color:var(--primary)'}">
      <span style="font-size:20px">${notificationIcon(n.type)}</span>
      <div class="grow">
        <div class="title">${notificationText(n)}</div>
        <div class="sub">${fmtRelative(n.createdAt)}</div>
      </div>
      ${n.readAt ? '' : '<span class="chip primary">new</span>'}
    </div>`;
}
function notificationIcon(t) {
  return ({
    task_assigned: '📋', task_due_soon: '⏰',
    comment_mention: '💬', chat_mention: '💬',
    meeting_invitation: '📅', meeting_reminder: '🔔',
    meeting_updated: '✏️', meeting_cancelled: '❌',
  })[t] || '🔔';
}
function notificationText(n) {
  const p = n.payload || {};
  switch (n.type) {
    case 'task_assigned':      return `На вас назначена задача <strong>${esc(p.title)}</strong>`;
    case 'task_due_soon':      return `Скоро дедлайн: <strong>${esc(p.title)}</strong>`;
    case 'comment_mention':    return `${esc(p.by)} упомянул вас: <em>«${esc(p.snippet || '')}»</em>`;
    case 'meeting_invitation': return `Приглашение на встречу <strong>${esc(p.title)}</strong>`;
    case 'meeting_reminder':   return `Через 15 мин: <strong>${esc(p.title)}</strong>`;
    case 'meeting_updated':    return `Изменена встреча <strong>${esc(p.title)}</strong>`;
    case 'meeting_cancelled':  return `Отменена встреча <strong>${esc(p.title)}</strong>`;
    default:                   return `Уведомление`;
  }
}

function renderNotificationsDropdown() {
  const items = STATE.notifications
    .filter((n) => n.userId === STATE.currentUserId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8);
  return `
    <div class="dropdown" id="notifications-dropdown">
      <div class="dropdown-header">
        <span>Уведомления</span>
        <a data-nav="#/inbox" style="color:var(--primary);text-decoration:none;font-weight:500">Все →</a>
      </div>
      ${items.length === 0
        ? '<div class="empty" style="padding:20px">Пусто.</div>'
        : items.map((n) => `
          <div class="dropdown-item ${n.readAt ? '' : 'unread'}" data-action="open-notification" data-notification-id="${n.id}">
            <div>${notificationIcon(n.type)} ${notificationText(n)}</div>
            <div class="meta">${fmtRelative(n.createdAt)}</div>
          </div>`).join('')}
    </div>`;
}
/* ===== Search ===== */
function renderSearch(q) {
  const query = q.trim().toLowerCase();
  if (!query) return `<div class="page-header"><h1 class="page-title">Поиск</h1></div><div class="empty">Введите запрос в строке поиска сверху.</div>`;
  const match = (s) => String(s || '').toLowerCase().includes(query);

  const clients  = STATE.clients.filter((c) => match(c.name) || match(c.description));
  const projects = STATE.projects.filter((p) => match(p.name) || match(p.description));
  const tasks    = STATE.tasks.filter((t) => match(t.title) || match(t.description));
  const messages = STATE.messages.filter((m) => match(m.body));
  const files    = STATE.files.filter((f) => match(f.name));

  const section = (title, items, render) => items.length
    ? `<section><h2 style="font-size:13px;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin:16px 0 6px">${title} (${items.length})</h2>${items.map(render).join('')}</section>`
    : '';

  return `
    <div class="page-header">
      <h1 class="page-title">Поиск: «${esc(q)}»</h1>
    </div>
    ${section('Клиенты',  clients,  (c) => `<div class="list-row" data-nav="#/clients/${c.id}"><div class="grow"><div class="title">${esc(c.name)}</div><div class="sub">${esc(c.description)}</div></div></div>`)}
    ${section('Проекты',  projects, (p) => `<div class="list-row" data-nav="#/projects/${p.id}"><div class="grow"><div class="title">${esc(p.name)}</div><div class="sub">${esc(clientById(p.clientId)?.name)} · ${esc(p.description || '')}</div></div></div>`)}
    ${section('Задачи',   tasks,    renderTaskRow)}
    ${section('Файлы',    files,    renderFileRow)}
    ${section('Сообщения', messages, (m) => { const u = userById(m.authorId); const ch = channelById(m.channelId); return `<div class="list-row" data-nav="#/chat?ch=${m.channelId}"><div class="grow"><div class="title">${esc(m.body)}</div><div class="sub">${esc(u?.name)} в ${esc(ch?.name)} · ${fmtRelative(m.createdAt)}</div></div></div>`; })}
    ${clients.length + projects.length + tasks.length + messages.length + files.length === 0 ? '<div class="empty">Ничего не найдено.</div>' : ''}`;
}

/* ===== Modal ===== */
function renderModalEl() {
  return `
    <div class="modal-backdrop" data-action="close-modal">
      <div class="modal" data-action="modal-inner">
        <div class="modal-header"><h2>${MODAL.title}</h2><button class="icon-button" data-action="close-modal">✕</button></div>
        <div class="modal-body">${MODAL.body}</div>
        ${MODAL.footer ? `<div class="modal-footer">${MODAL.footer}</div>` : ''}
      </div>
    </div>`;
}
function openModal(modal) { MODAL = modal; render(); }
function closeModal() { MODAL = null; render(); }

/* ----- Modal: task ----- */
function openTaskModal(taskId) {
  const t = taskById(taskId);
  if (!t) return;
  const project = projectById(t.projectId);
  const client = project ? clientById(project.clientId) : null;
  const cs = commentsOf('task', t.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  MODAL = {
    title: 'Задача',
    body: `
      <form data-form="edit-task" data-task-id="${t.id}">
        <div class="field">
          <label class="field-label">Заголовок</label>
          <input class="input" name="title" value="${esc(t.title)}" required />
        </div>
        <div class="field">
          <label class="field-label">Описание</label>
          <textarea class="textarea" name="description" rows="3">${esc(t.description || '')}</textarea>
        </div>
        <div class="row" style="gap:10px">
          <div class="field" style="flex:1">
            <label class="field-label">Статус</label>
            <select class="select" name="status">${TASK_STATUSES.map((s) => `<option value="${s}" ${s === t.status ? 'selected' : ''}>${STATUS_LABEL[s]}</option>`).join('')}</select>
          </div>
          <div class="field" style="flex:1">
            <label class="field-label">Приоритет</label>
            <select class="select" name="priority">${PRIORITIES.map((p) => `<option value="${p}" ${p === t.priority ? 'selected' : ''}>${p}</option>`).join('')}</select>
          </div>
        </div>
        <div class="row" style="gap:10px">
          <div class="field" style="flex:1">
            <label class="field-label">Исполнитель</label>
            <select class="select" name="assigneeId">
              <option value="">— нет —</option>
              ${STATE.users.map((u) => `<option value="${u.id}" ${u.id === t.assigneeId ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field" style="flex:1">
            <label class="field-label">Дедлайн</label>
            <input class="input" type="date" name="dueDate" value="${esc(t.dueDate || '')}" />
          </div>
        </div>
        <div class="muted" style="font-size:11px">${esc(client?.name)} / ${esc(project?.name)}</div>

        <h3 style="margin:18px 0 6px;font-size:13px">Комментарии (${cs.length})</h3>
        <div class="stack-sm" style="max-height:180px;overflow-y:auto">
          ${cs.length === 0 ? '<div class="empty" style="padding:14px">Нет комментариев.</div>' : cs.map((c) => `
            <div class="row" style="align-items:flex-start;gap:8px">
              ${avatar(c.authorId, 'sm')}
              <div class="grow">
                <div style="font-size:12px"><strong>${esc(userById(c.authorId)?.name)}</strong> <span class="faint">· ${fmtRelative(c.createdAt)}</span></div>
                <div style="font-size:13px">${esc(c.body)}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </form>

      <form data-form="add-comment" data-task-id="${t.id}" style="margin-top:10px">
        <div class="row" style="gap:6px">
          <input class="input" name="body" placeholder="Добавить комментарий…" required />
          <button class="btn primary">Отправить</button>
        </div>
      </form>
    `,
    footer: `
      <button class="btn danger" data-action="delete-task" data-task-id="${t.id}">Удалить</button>
      <div style="flex:1"></div>
      <button class="btn" data-action="close-modal">Отмена</button>
      <button class="btn primary" data-action="submit-form" data-target-form="edit-task">Сохранить</button>
    `,
  };
  render();
}

/* ----- Modal: new task ----- */
function openNewTaskModal(projectId) {
  MODAL = {
    title: 'Новая задача',
    body: `
      <form data-form="create-task" data-project-id="${projectId}">
        <div class="field"><label class="field-label">Заголовок</label><input class="input" name="title" required autofocus /></div>
        <div class="field"><label class="field-label">Описание</label><textarea class="textarea" name="description" rows="3"></textarea></div>
        <div class="row" style="gap:10px">
          <div class="field" style="flex:1"><label class="field-label">Статус</label>
            <select class="select" name="status">${TASK_STATUSES.map((s) => `<option value="${s}">${STATUS_LABEL[s]}</option>`).join('')}</select>
          </div>
          <div class="field" style="flex:1"><label class="field-label">Приоритет</label>
            <select class="select" name="priority"><option value="medium" selected>medium</option>${PRIORITIES.filter((p) => p !== 'medium').map((p) => `<option value="${p}">${p}</option>`).join('')}</select>
          </div>
        </div>
        <div class="row" style="gap:10px">
          <div class="field" style="flex:1"><label class="field-label">Исполнитель</label>
            <select class="select" name="assigneeId">
              <option value="">— нет —</option>
              ${STATE.users.map((u) => `<option value="${u.id}" ${u.id === STATE.currentUserId ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field" style="flex:1"><label class="field-label">Дедлайн</label>
            <input class="input" type="date" name="dueDate" />
          </div>
        </div>
      </form>`,
    footer: `<button class="btn" data-action="close-modal">Отмена</button><button class="btn primary" data-action="submit-form" data-target-form="create-task">Создать</button>`,
  };
  render();
}

/* ----- Modal: new client ----- */
function openNewClientModal() {
  MODAL = {
    title: 'Новый клиент',
    body: `
      <form data-form="create-client">
        <div class="field"><label class="field-label">Название</label><input class="input" name="name" required autofocus /></div>
        <div class="field"><label class="field-label">Описание</label><textarea class="textarea" name="description" rows="3"></textarea></div>
        <div class="row" style="gap:10px">
          <div class="field" style="flex:1"><label class="field-label">Статус</label>
            <select class="select" name="status">${CLIENT_STATUSES.map((s) => `<option value="${s}">${STATUS_LABEL[s]}</option>`).join('')}</select>
          </div>
          <div class="field" style="flex:1"><label class="field-label">Owner</label>
            <select class="select" name="ownerId">${STATE.users.map((u) => `<option value="${u.id}" ${u.id === STATE.currentUserId ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>
          </div>
        </div>
        <div class="field"><label class="field-label">Теги (через запятую)</label><input class="input" name="tags" placeholder="fintech, strategic" /></div>
      </form>`,
    footer: `<button class="btn" data-action="close-modal">Отмена</button><button class="btn primary" data-action="submit-form" data-target-form="create-client">Создать</button>`,
  };
  render();
}

/* ----- Modal: new project ----- */
function openNewProjectModal(clientId) {
  MODAL = {
    title: 'Новый проект',
    body: `
      <form data-form="create-project" data-client-id="${clientId}">
        <div class="field"><label class="field-label">Название</label><input class="input" name="name" required autofocus /></div>
        <div class="field"><label class="field-label">Описание</label><textarea class="textarea" name="description" rows="3"></textarea></div>
        <div class="row" style="gap:10px">
          <div class="field" style="flex:1"><label class="field-label">Статус</label>
            <select class="select" name="status">${PROJECT_STATUSES.map((s) => `<option value="${s}" ${s === 'active' ? 'selected' : ''}>${STATUS_LABEL[s]}</option>`).join('')}</select>
          </div>
          <div class="field" style="flex:1"><label class="field-label">Приоритет</label>
            <select class="select" name="priority"><option value="medium" selected>medium</option>${PRIORITIES.filter((p) => p !== 'medium').map((p) => `<option value="${p}">${p}</option>`).join('')}</select>
          </div>
        </div>
        <div class="row" style="gap:10px">
          <div class="field" style="flex:1"><label class="field-label">Старт</label><input class="input" type="date" name="startDate" /></div>
          <div class="field" style="flex:1"><label class="field-label">Финиш</label><input class="input" type="date" name="endDate" /></div>
        </div>
      </form>`,
    footer: `<button class="btn" data-action="close-modal">Отмена</button><button class="btn primary" data-action="submit-form" data-target-form="create-project">Создать</button>`,
  };
  render();
}

/* ----- Modal: new meeting ----- */
function openNewMeetingModal({ clientId, projectId } = {}) {
  const today = todayIso();
  MODAL = {
    title: 'Новая встреча',
    body: `
      <form data-form="create-meeting">
        <div class="field"><label class="field-label">Заголовок</label><input class="input" name="title" required autofocus /></div>
        <div class="field"><label class="field-label">Описание</label><textarea class="textarea" name="description" rows="2"></textarea></div>
        <div class="row" style="gap:10px">
          <div class="field" style="flex:1"><label class="field-label">Клиент</label>
            <select class="select" name="clientId">
              <option value="">— не выбран —</option>
              ${STATE.clients.map((c) => `<option value="${c.id}" ${c.id === clientId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field" style="flex:1"><label class="field-label">Проект</label>
            <select class="select" name="projectId">
              <option value="">— не выбран —</option>
              ${STATE.projects.map((p) => `<option value="${p.id}" ${p.id === projectId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="row" style="gap:10px">
          <div class="field" style="flex:1"><label class="field-label">Дата</label><input class="input" type="date" name="date" value="${today}" required /></div>
          <div class="field" style="flex:1"><label class="field-label">Начало</label><input class="input" type="time" name="start" value="10:00" required /></div>
          <div class="field" style="flex:1"><label class="field-label">Конец</label><input class="input" type="time" name="end" value="11:00" required /></div>
        </div>
        <div class="field"><label class="field-label">Локация / ссылка</label><input class="input" name="location" placeholder="Zoom / офис / адрес" /></div>
        <div class="field">
          <label class="field-label">Участники</label>
          <div class="row" style="gap:10px;flex-wrap:wrap">
            ${STATE.users.map((u) => `
              <label class="row" style="gap:6px;font-size:13px">
                <input type="checkbox" name="attendees" value="${u.id}" ${u.id === STATE.currentUserId ? 'checked' : ''} /> ${esc(u.name)}
              </label>`).join('')}
          </div>
        </div>
      </form>`,
    footer: `<button class="btn" data-action="close-modal">Отмена</button><button class="btn primary" data-action="submit-form" data-target-form="create-meeting">Создать</button>`,
  };
  render();
}

/* ----- Modal: meeting detail / edit ----- */
function openMeetingModal(meetingId) {
  const m = meetingById(meetingId);
  if (!m) return;
  const dateOnly = m.startsAt.slice(0, 10);
  const startTime = fmtTime(m.startsAt);
  const endTime = fmtTime(m.endsAt);
  MODAL = {
    title: 'Встреча',
    body: `
      <form data-form="edit-meeting" data-meeting-id="${m.id}">
        <div class="field">
          <label class="field-label">Заголовок</label>
          <input class="input" name="title" value="${esc(m.title)}" required />
        </div>
        <div class="field">
          <label class="field-label">Описание</label>
          <textarea class="textarea" name="description" rows="2">${esc(m.description || '')}</textarea>
        </div>
        <div class="row" style="gap:10px">
          <div class="field" style="flex:1">
            <label class="field-label">Клиент</label>
            <select class="select" name="clientId">
              <option value="">— не выбран —</option>
              ${STATE.clients.map((c) => `<option value="${c.id}" ${c.id === m.clientId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field" style="flex:1">
            <label class="field-label">Проект</label>
            <select class="select" name="projectId">
              <option value="">— не выбран —</option>
              ${STATE.projects.map((p) => `<option value="${p.id}" ${p.id === m.projectId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="row" style="gap:10px">
          <div class="field" style="flex:1">
            <label class="field-label">Дата</label>
            <input class="input" type="date" name="date" value="${esc(dateOnly)}" required />
          </div>
          <div class="field" style="flex:1">
            <label class="field-label">Начало</label>
            <input class="input" type="time" name="start" value="${esc(startTime)}" required />
          </div>
          <div class="field" style="flex:1">
            <label class="field-label">Конец</label>
            <input class="input" type="time" name="end" value="${esc(endTime)}" required />
          </div>
        </div>
        <div class="field">
          <label class="field-label">Локация / ссылка</label>
          <input class="input" name="location" value="${esc(m.location || '')}" />
        </div>
        <div class="field">
          <label class="field-label">Участники</label>
          <div class="row" style="gap:10px;flex-wrap:wrap">
            ${STATE.users.map((u) => `
              <label class="row" style="gap:6px;font-size:13px">
                <input type="checkbox" name="attendees" value="${u.id}" ${m.attendeeIds.includes(u.id) ? 'checked' : ''} /> ${esc(u.name)}
              </label>`).join('')}
          </div>
        </div>
      </form>`,
    footer: `
      <button class="btn danger" data-action="delete-meeting" data-meeting-id="${m.id}">Удалить</button>
      <div style="flex:1"></div>
      <button class="btn" data-action="close-modal">Отмена</button>
      <button class="btn primary" data-action="submit-form" data-target-form="edit-meeting">Сохранить</button>
    `,
  };
  render();
}

/* ===== Global listeners ===== */
let LISTENERS_BOUND = false;

function attachGlobalListeners() {
  // Per-render side effects:
  // Auto-scroll chat to bottom whenever a chat pane was rendered.
  const chatMsgs = document.querySelector('.chat-messages');
  if (chatMsgs) chatMsgs.scrollTop = chatMsgs.scrollHeight;

  // Click outside notifications dropdown
  if (DROPDOWN === 'notifications') {
    setTimeout(() => {
      document.addEventListener('click', closeDropdownOnce, { once: true });
    }, 0);
  }

  if (LISTENERS_BOUND) return;
  LISTENERS_BOUND = true;
  bindDelegatedListeners();
}

function bindDelegatedListeners() {
  // Navigation (any element with data-nav="#/path")
  document.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    const navEl = e.target.closest('[data-nav]');
    if (!navEl) return;
    // If an inner element has its own action and it's NOT the nav element, let action win
    if (actionEl && actionEl !== navEl && navEl.contains(actionEl)) return;
    e.preventDefault();
    navigate(navEl.dataset.nav);
  });

  // Actions
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;

    switch (action) {
      case 'login':
        apply((s) => { s.currentUserId = el.dataset.userId; });
        location.hash = '#/';
        break;
      case 'toggle-sidebar':
        SIDEBAR_OPEN = !SIDEBAR_OPEN;
        render();
        break;
      case 'close-sidebar':
        SIDEBAR_OPEN = false;
        render();
        break;
      case 'logout':
        apply((s) => { s.currentUserId = null; });
        location.hash = '';
        break;
      case 'reset':
        resetState();
        break;
      case 'new-client':
        openNewClientModal();
        break;
      case 'new-project':
        openNewProjectModal(el.dataset.clientId);
        break;
      case 'new-task':
        openNewTaskModal(el.dataset.projectId);
        break;
      case 'new-meeting':
        openNewMeetingModal({ clientId: el.dataset.clientId, projectId: el.dataset.projectId });
        break;
      case 'open-task':
        openTaskModal(el.dataset.taskId);
        break;
      case 'open-meeting':
        openMeetingModal(el.dataset.meetingId);
        break;
      case 'delete-task':
        if (!confirm('Удалить задачу?')) break;
        apply((s) => { s.tasks = s.tasks.filter((t) => t.id !== el.dataset.taskId); });
        closeModal();
        break;
      case 'delete-meeting':
        if (!confirm('Удалить встречу?')) break;
        apply((s) => { s.meetings = s.meetings.filter((m) => m.id !== el.dataset.meetingId); });
        closeModal();
        break;
      case 'close-modal':
        if (e.target.closest('[data-action="modal-inner"]') && e.target.dataset.action !== 'close-modal') return;
        closeModal();
        break;
      case 'submit-form': {
        const form = document.querySelector(`[data-form="${el.dataset.targetForm}"]`);
        if (form) form.requestSubmit();
        break;
      }
      case 'toggle-notifications':
        DROPDOWN = DROPDOWN === 'notifications' ? null : 'notifications';
        render();
        break;
      case 'open-notification': {
        const n = STATE.notifications.find((x) => x.id === el.dataset.notificationId);
        if (!n) break;
        apply((s) => {
          const target = s.notifications.find((x) => x.id === n.id);
          if (target && !target.readAt) target.readAt = new Date().toISOString();
        });
        DROPDOWN = null;
        const p = n.payload || {};
        if (p.taskId) openTaskModal(p.taskId);
        else if (p.meetingId) openMeetingModal(p.meetingId);
        break;
      }
      case 'mark-all-read':
        apply((s) => {
          const now = new Date().toISOString();
          s.notifications.forEach((n) => { if (n.userId === s.currentUserId && !n.readAt) n.readAt = now; });
        });
        break;
    }
  });

  // Form submits
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-form]');
    if (!f) return;
    e.preventDefault();
    handleFormSubmit(f);
  });

  // Kanban + Calendar DnD — delegated on document so it survives re-renders.
  document.addEventListener('dragstart', (e) => {
    const calEv = e.target.closest('.cal-event[draggable="true"]');
    if (calEv) {
      calEv.classList.add('dragging');
      e.dataTransfer.setData('application/clientos-cal', JSON.stringify({
        kind: calEv.dataset.calKind,
        id: calEv.dataset.calId,
      }));
      e.dataTransfer.effectAllowed = 'move';
      return;
    }
    const card = e.target.closest('.task-card[draggable="true"]');
    if (!card) return;
    card.classList.add('dragging');
    e.dataTransfer.setData('text/plain', card.dataset.taskId);
    e.dataTransfer.effectAllowed = 'move';
  });
  document.addEventListener('dragend', (e) => {
    const el = e.target.closest('.cal-event[draggable="true"], .task-card[draggable="true"]');
    if (el) el.classList.remove('dragging');
  });
  document.addEventListener('dragover', (e) => {
    const day = e.target.closest('.calendar-day[data-cal-date]');
    if (day) { e.preventDefault(); day.classList.add('drag-over'); return; }
    const col = e.target.closest('.kanban-column');
    if (col) { e.preventDefault(); col.classList.add('drag-over'); }
  });
  document.addEventListener('dragleave', (e) => {
    const day = e.target.closest('.calendar-day[data-cal-date]');
    if (day && !day.contains(e.relatedTarget)) day.classList.remove('drag-over');
    const col = e.target.closest('.kanban-column');
    if (col && !col.contains(e.relatedTarget)) col.classList.remove('drag-over');
  });
  document.addEventListener('drop', (e) => {
    const day = e.target.closest('.calendar-day[data-cal-date]');
    if (day) {
      e.preventDefault();
      day.classList.remove('drag-over');
      const newDate = day.dataset.calDate;
      const raw = e.dataTransfer.getData('application/clientos-cal');
      if (!raw) return;
      let payload; try { payload = JSON.parse(raw); } catch { return; }
      handleCalendarDrop(payload.kind, payload.id, newDate);
      return;
    }
    const col = e.target.closest('.kanban-column');
    if (!col) return;
    e.preventDefault();
    col.classList.remove('drag-over');
    const taskId = e.dataTransfer.getData('text/plain');
    const newStatus = col.dataset.dropStatus;
    const task = taskById(taskId);
    if (!task || task.status === newStatus) return;
    const oldStatus = task.status;
    apply((s) => {
      const t = s.tasks.find((x) => x.id === taskId);
      if (!t) return;
      t.status = newStatus;
      t.position = (Math.max(0, ...s.tasks.filter((x) => x.projectId === t.projectId && x.status === newStatus).map((x) => x.position)) || 0) + 1;
      s.activity.unshift({
        id: uid('a'),
        actorId: s.currentUserId,
        scopeType: 'project',
        scopeId: t.projectId,
        verb: 'status_changed',
        payload: { taskId: t.id, title: t.title, from: oldStatus, to: newStatus },
        createdAt: new Date().toISOString(),
      });
    });
  });
}

function handleCalendarDrop(kind, id, newDate) {
  if (kind === 'task') {
    const t = taskById(id);
    if (!t || t.dueDate === newDate) return;
    apply((s) => {
      const task = s.tasks.find((x) => x.id === id);
      if (task) task.dueDate = newDate;
    });
    return;
  }
  if (kind === 'meeting') {
    const m = meetingById(id);
    if (!m) return;
    const oldStart = new Date(m.startsAt);
    const oldEnd = new Date(m.endsAt);
    const durationMs = oldEnd - oldStart;
    // Build new starts on the new date keeping same local time (+05:00 timezone)
    const [y, mo, d] = newDate.split('-').map(Number);
    const newStart = new Date(oldStart);
    newStart.setFullYear(y, mo - 1, d);
    if (m.startsAt === newStart.toISOString()) return;
    const newEnd = new Date(newStart.getTime() + durationMs);
    apply((s) => {
      const meeting = s.meetings.find((x) => x.id === id);
      if (!meeting) return;
      meeting.startsAt = newStart.toISOString();
      meeting.endsAt = newEnd.toISOString();
      const scope = meeting.projectId ? { scopeType: 'project', scopeId: meeting.projectId } :
                    meeting.clientId  ? { scopeType: 'client',  scopeId: meeting.clientId  } : null;
      if (scope) {
        s.activity.unshift({
          id: uid('a'), actorId: s.currentUserId, ...scope, verb: 'updated',
          payload: { meetingId: id, title: meeting.title }, createdAt: new Date().toISOString(),
        });
      }
    });
  }
}
function closeDropdownOnce(e) {
  if (e.target.closest('#notifications-dropdown') || e.target.closest('[data-action="toggle-notifications"]')) {
    document.addEventListener('click', closeDropdownOnce, { once: true });
    return;
  }
  DROPDOWN = null;
  render();
}

/* ===== Form dispatch ===== */
function handleFormSubmit(form) {
  const name = form.dataset.form;
  const fd = new FormData(form);
  const data = Object.fromEntries(fd.entries());
  const attendees = fd.getAll('attendees');

  switch (name) {
    case 'search': {
      const q = (data.q || '').trim();
      navigate('#/search?q=' + encodeURIComponent(q));
      break;
    }
    case 'send-message': {
      if (!data.body.trim()) return;
      apply((s) => {
        s.messages.push({
          id: uid('msg'),
          channelId: form.dataset.channelId,
          authorId: s.currentUserId,
          body: data.body.trim(),
          createdAt: new Date().toISOString(),
        });
      });
      form.reset();
      break;
    }
    case 'create-client': {
      const id = uid('c');
      apply((s) => {
        s.clients.push({
          id,
          name: data.name.trim(),
          description: data.description.trim(),
          status: data.status,
          ownerId: data.ownerId,
          tags: (data.tags || '').split(',').map((x) => x.trim()).filter(Boolean),
          createdAt: new Date().toISOString(),
        });
        s.activity.unshift({
          id: uid('a'), actorId: s.currentUserId, scopeType: 'client', scopeId: id, verb: 'created',
          payload: { name: data.name }, createdAt: new Date().toISOString(),
        });
      });
      closeModal();
      navigate('#/clients/' + id);
      break;
    }
    case 'create-project': {
      const id = uid('p');
      const clientId = form.dataset.clientId;
      apply((s) => {
        s.projects.push({
          id, clientId,
          name: data.name.trim(), description: data.description.trim(),
          status: data.status, priority: data.priority,
          startDate: data.startDate || null, endDate: data.endDate || null,
          createdById: s.currentUserId,
        });
        // auto-create project chat channel
        s.channels.push({
          id: uid('ch'), scopeType: 'project', scopeId: id,
          name: '#' + data.name.toLowerCase().replace(/[^a-z0-9а-я]+/gi, '-').replace(/^-|-$/g, '').slice(0, 30),
          memberIds: [s.currentUserId],
        });
        s.activity.unshift({
          id: uid('a'), actorId: s.currentUserId, scopeType: 'client', scopeId: clientId, verb: 'created',
          payload: { projectId: id, name: data.name }, createdAt: new Date().toISOString(),
        });
      });
      closeModal();
      navigate('#/projects/' + id);
      break;
    }
    case 'create-task': {
      const id = uid('t');
      const projectId = form.dataset.projectId;
      apply((s) => {
        const samePos = s.tasks.filter((x) => x.projectId === projectId && x.status === data.status).map((x) => x.position);
        s.tasks.push({
          id, projectId,
          title: data.title.trim(), description: data.description.trim(),
          status: data.status, priority: data.priority,
          assigneeId: data.assigneeId || null,
          dueDate: data.dueDate || null,
          position: (Math.max(0, ...samePos) || 0) + 1,
        });
        s.activity.unshift({
          id: uid('a'), actorId: s.currentUserId, scopeType: 'project', scopeId: projectId, verb: 'created',
          payload: { taskId: id, title: data.title }, createdAt: new Date().toISOString(),
        });
        if (data.assigneeId && data.assigneeId !== s.currentUserId) {
          s.notifications.push({
            id: uid('n'), userId: data.assigneeId, type: 'task_assigned',
            payload: { taskId: id, title: data.title }, readAt: null, createdAt: new Date().toISOString(),
          });
        }
      });
      closeModal();
      break;
    }
    case 'edit-task': {
      const taskId = form.dataset.taskId;
      apply((s) => {
        const t = s.tasks.find((x) => x.id === taskId);
        if (!t) return;
        const oldStatus = t.status;
        const oldAssignee = t.assigneeId;
        Object.assign(t, {
          title: data.title.trim(),
          description: data.description.trim(),
          status: data.status,
          priority: data.priority,
          assigneeId: data.assigneeId || null,
          dueDate: data.dueDate || null,
        });
        if (oldStatus !== t.status) {
          s.activity.unshift({
            id: uid('a'), actorId: s.currentUserId, scopeType: 'project', scopeId: t.projectId, verb: 'status_changed',
            payload: { taskId: t.id, title: t.title, from: oldStatus, to: t.status }, createdAt: new Date().toISOString(),
          });
        }
        if (t.assigneeId && t.assigneeId !== oldAssignee && t.assigneeId !== s.currentUserId) {
          s.notifications.push({
            id: uid('n'), userId: t.assigneeId, type: 'task_assigned',
            payload: { taskId: t.id, title: t.title }, readAt: null, createdAt: new Date().toISOString(),
          });
        }
      });
      closeModal();
      break;
    }
    case 'add-comment': {
      const taskId = form.dataset.taskId;
      if (!data.body.trim()) return;
      apply((s) => {
        const id = uid('cm');
        s.comments.push({
          id, parentType: 'task', parentId: taskId, authorId: s.currentUserId,
          body: data.body.trim(), createdAt: new Date().toISOString(),
        });
        const t = s.tasks.find((x) => x.id === taskId);
        if (t) {
          s.activity.unshift({
            id: uid('a'), actorId: s.currentUserId, scopeType: 'project', scopeId: t.projectId, verb: 'commented',
            payload: { taskId, title: t.title }, createdAt: new Date().toISOString(),
          });
        }
      });
      // re-open modal to show new comment
      openTaskModal(taskId);
      break;
    }
    case 'edit-meeting': {
      const meetingId = form.dataset.meetingId;
      const startsAt = new Date(data.date + 'T' + data.start + ':00+05:00').toISOString();
      const endsAt   = new Date(data.date + 'T' + data.end   + ':00+05:00').toISOString();
      apply((s) => {
        const m = s.meetings.find((x) => x.id === meetingId);
        if (!m) return;
        const moved = m.startsAt !== startsAt || m.endsAt !== endsAt;
        const oldAttendees = m.attendeeIds.slice();
        Object.assign(m, {
          title: data.title.trim(),
          description: (data.description || '').trim(),
          clientId: data.clientId || null,
          projectId: data.projectId || null,
          startsAt, endsAt,
          location: (data.location || '').trim(),
          attendeeIds: attendees.length ? attendees : [s.currentUserId],
        });
        const scope = m.projectId ? { scopeType: 'project', scopeId: m.projectId } :
                      m.clientId  ? { scopeType: 'client',  scopeId: m.clientId  } : null;
        if (scope && moved) {
          s.activity.unshift({
            id: uid('a'), actorId: s.currentUserId, ...scope, verb: 'updated',
            payload: { meetingId, title: m.title }, createdAt: new Date().toISOString(),
          });
        }
        // notify newly added attendees
        m.attendeeIds.forEach((uid2) => {
          if (uid2 === s.currentUserId || oldAttendees.includes(uid2)) return;
          s.notifications.push({
            id: uid('n'), userId: uid2, type: 'meeting_invitation',
            payload: { meetingId, title: m.title }, readAt: null, createdAt: new Date().toISOString(),
          });
        });
        // notify all attendees when meeting moved
        if (moved) {
          m.attendeeIds.forEach((uid2) => {
            if (uid2 === s.currentUserId) return;
            s.notifications.push({
              id: uid('n'), userId: uid2, type: 'meeting_updated',
              payload: { meetingId, title: m.title }, readAt: null, createdAt: new Date().toISOString(),
            });
          });
        }
      });
      closeModal();
      break;
    }
    case 'create-meeting': {
      const id = uid('m');
      const startsAt = new Date(data.date + 'T' + data.start + ':00+05:00').toISOString();
      const endsAt   = new Date(data.date + 'T' + data.end   + ':00+05:00').toISOString();
      apply((s) => {
        s.meetings.push({
          id,
          clientId: data.clientId || null,
          projectId: data.projectId || null,
          title: data.title.trim(),
          description: (data.description || '').trim(),
          startsAt, endsAt,
          timezone: 'Asia/Almaty',
          location: (data.location || '').trim(),
          attendeeIds: attendees.length ? attendees : [s.currentUserId],
        });
        const scope = data.projectId ? { scopeType: 'project', scopeId: data.projectId } :
                      data.clientId  ? { scopeType: 'client',  scopeId: data.clientId  } : null;
        if (scope) {
          s.activity.unshift({
            id: uid('a'), actorId: s.currentUserId, ...scope, verb: 'scheduled',
            payload: { meetingId: id, title: data.title }, createdAt: new Date().toISOString(),
          });
        }
        attendees.forEach((uid2) => {
          if (uid2 === s.currentUserId) return;
          s.notifications.push({
            id: uid('n'), userId: uid2, type: 'meeting_invitation',
            payload: { meetingId: id, title: data.title }, readAt: null, createdAt: new Date().toISOString(),
          });
        });
      });
      closeModal();
      break;
    }
  }
}
