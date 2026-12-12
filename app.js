// CampusFlow uses no server, accounts or third-party scripts.
const $ = id => document.getElementById(id);
const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const weekOrder = [1, 2, 3, 4, 5, 6, 0];
const storageKey = 'campusflow.week.v1';
const newPlan = () => ({ classes: [], tasks: [], walk: 15, buffer: 5 });
const samplePlan = () => ({
  classes: [
    { id: 'a', title: 'Computer Networks', day: 1, start: 540, end: 600, room: 'Lab 2' },
    { id: 'b', title: 'Software Engineering', day: 1, start: 660, end: 735, room: 'Room B102' },
    { id: 'c', title: 'Data Engineering', day: 1, start: 840, end: 930, room: 'Room A201' }
  ],
  tasks: [
    { id: 'd', title: 'Collect a printout', duration: 10, done: false },
    { id: 'e', title: 'Review lecture notes', duration: 30, done: false },
    { id: 'f', title: 'Lunch with friends', duration: 40, done: false }
  ], walk: 15, buffer: 5
});

function storageWarning() {
  $('storage').textContent = 'Browser storage is unavailable. Changes may be lost if you leave this page.';
  $('storage').hidden = false;
}
function loadPlan() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return newPlan();
    const plan = JSON.parse(raw);
    if (!Array.isArray(plan.classes) || !Array.isArray(plan.tasks)) throw Error();
    return plan;
  } catch {
    storageWarning();
    return newPlan();
  }
}

let personal = loadPlan();
let example = false;
let data = personal;
let editorKind, editId, lastClock;
const clock = Planner.clock;
function currentTime() {
  if (example) return {day: 1, now: 610, caption: 'Monday · 10:10 · Example'};
  const date = new Date();
  const now = date.getHours() * 60 + date.getMinutes();
  const caption = date.toLocaleDateString('en-GB', {weekday: 'long', day: 'numeric', month: 'long'});
  return {day: date.getDay(), now, caption: caption + ' · ' + clock(now)};
}
function savePlan() {
  if (!example) {
    try { localStorage.setItem(storageKey, JSON.stringify(personal)); }
    catch { storageWarning(); }
  }
  render();
}

// All user-entered text goes through textContent, including class and task names.
function element(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}
function pencil(item, kind) {
  const button = element('button', 'icon');
  button.type = 'button';
  button.title = 'Edit ' + item.title;
  button.setAttribute('aria-label', button.title);
  button.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.8 5.2 18.8 9.2M3 21l4.8-1 13-13a2.8 2.8 0 0 0-4-4l-13 13z"/></svg>';
  button.onclick = () => openForm(kind, item);
  return button;
}
function classRow(c, gap) {
  const row = element('div', 'row classRow');
  const time = element('div', 'times', clock(c.start));
  time.append(element('small', '', clock(c.end)));
  const info = element('div', 'info');
  info.append(element('strong', '', c.title));
  if (c.room) info.append(element('small', '', c.room));
  row.append(time, info);
  if (gap && (c === gap.current || c === gap.next)) {
    row.classList.add('featured');
    row.append(element('span', 'badge', c === gap.current ? 'Now' : 'Next'));
  }
  row.append(pencil(c, 'course'));
  return row;
}
function taskRow(t, gap) {
  const row = element('div', 'row taskRow' + (t.done ? ' done' : ''));
  const check = element('input');
  check.type = 'checkbox';
  check.checked = t.done;
  check.setAttribute('aria-label', t.title);
  check.onchange = () => {
    t.done = check.checked;
    const index = data.tasks.indexOf(t);
    savePlan();
    $('tasks').querySelectorAll('input')[index]?.focus({preventScroll: true});
  };
  const info = element('div', 'info');
  info.append(element('strong', '', t.title), element('small', '', t.duration + ' min'));
  row.append(check, info);
  if (t.done) row.append(element('span', 'badge muted', 'Done'));
  else if (gap.next && !gap.current) {
    const fits = Planner.fits(t, gap);
    row.append(element('span', fits ? 'badge' : 'badge muted', fits ? 'Fits' : 'Too long'));
  }
  row.append(pencil(t, 'task'));
  return row;
}
function renderHero(gap) {
  const {current, next, leave, available, list} = gap;
  const room = c => c.room ? ' · ' + c.room : '';
  const upcoming = next ? next.title + ' at ' + clock(next.start) + room(next) : '';
  let label, title, details;
  if (current) {
    label = 'In class until ' + clock(current.end);
    title = current.title;
    details = (current.room ? current.room + ' · ' : '') + (next ? 'Next up, ' + upcoming : 'Last class today');
  } else if (next) {
    label = available ? 'Leave by ' + clock(leave) : 'Time to head to class';
    title = available ? available + ' min available' : 'Leave now';
    details = 'Next up, ' + upcoming;
  } else {
    label = 'Daily planner';
    title = list.length ? 'Classes finished' : 'No classes today';
    details = data.classes.length ? 'Check your tasks or view the rest of your week.' :
      'Add a weekly class to see when to leave and which tasks fit before it starts.';
  }
  $('eyebrow').textContent = label;
  $('headline').textContent = title;
  $('detail').textContent = details;
  $('estimate').textContent = data.walk + ' min walking · ' + data.buffer + ' min buffer';
}
function render() {
  const time = currentTime();
  lastClock = time.caption;
  const week = location.hash === '#week';
  const gap = Planner.windowFor(data, time.day, time.now);
  $('today').hidden = week;
  $('week').hidden = !week;
  $('heading').textContent = week ? 'My week' : 'Today';
  document.title = 'CampusFlow • ' + $('heading').textContent;
  $('date').textContent = time.caption;
  $('example').hidden = !example;
  $('sample').textContent = example ? 'Exit example' : 'Try example';
  $('footnote').textContent = example ? 'Example changes are temporary.' :
    $('storage').hidden ? 'Saved in this browser on this device · Local time' : 'Using temporary storage';
  $(week ? 'weekLink' : 'todayLink').setAttribute('aria-current', 'page');
  $(week ? 'todayLink' : 'weekLink').removeAttribute('aria-current');
  if (week) {
    $('week').replaceChildren();
    for (const day of weekOrder) {
      const section = element('section', 'day');
      const title = element('h2', '', days[day]);
      if (day === time.day) title.append(element('span', 'badge', 'Today'));
      section.append(title);
      const content = element('div');
      const list = Planner.dayList(data.classes, day);
      for (const c of list) content.append(classRow(c));
      if (!list.length) {
        const button = element('button', 'plain', '+ Add class');
        button.setAttribute('aria-label', 'Add class on ' + days[day]);
        button.onclick = () => openForm('course', null, day);
        content.append(button);
      }
      section.append(content);
      $('week').append(section);
    }
    return;
  }
  renderHero(gap);
  $('classes').replaceChildren(...gap.list.map(c => classRow(c, gap)));
  if (!gap.list.length) $('classes').append(element('p', 'empty',
    data.classes.length ? 'Your timetable is clear today.' : 'Choose Add class to start your weekly timetable.'));
  $('taskHint').textContent = gap.current ? 'Fit estimates resume when this class ends.' :
    gap.next ? 'Each task is checked separately against your available time.' :
    'Add tasks with a time estimate. They stay here until you delete them.';
  $('tasks').replaceChildren(...data.tasks.map(t => taskRow(t, gap)));
  if (!data.tasks.length) $('tasks').append(element('p', 'empty', 'Try a quick errand, like collecting a printout.'));
}

for (const d of weekOrder) $('day').add(new Option(days[d], d));
function openForm(kind, item = null, day = currentTime().day) {
  $('entry').reset();
  editorKind = kind;
  editId = item?.id;
  for (const id of ['normal','course','task','timing']) {
    const show = id === kind || (id === 'normal' && kind !== 'timing');
    $(id).disabled = !show;
    $(id).hidden = !show;
  }
  const noun = kind === 'course' ? 'class' : 'task';
  $('editorTitle').textContent = kind === 'timing' ? 'Adjust time' : (item ? 'Edit ' : 'Add ') + noun;
  $('nameLabel').textContent = kind === 'course' ? 'Class name' : 'Task name';
  $('save').textContent = kind === 'timing' ? 'Save' : 'Save ' + noun;
  $('remove').hidden = !item;
  $('title').value = item?.title || '';
  $('day').value = item?.day ?? day;
  $('start').value = item && kind === 'course' ? clock(item.start) : '';
  $('end').value = item && kind === 'course' ? clock(item.end) : '';
  $('room').value = item?.room || '';
  $('duration').value = item?.duration ?? '';
  $('walk').value = data.walk;
  $('buffer').value = data.buffer;
  $('error').textContent = '';
  $('editor').showModal();
  $(kind === 'timing' ? 'walk' : 'title').focus();
}
function listForEditing() {
  return editorKind === 'course' ? data.classes : data.tasks;
}
$('entry').onsubmit = event => {
  event.preventDefault();
  if (editorKind === 'timing') {
    data.walk = Number($('walk').value);
    data.buffer = Number($('buffer').value);
  } else {
    const title = $('title').value.trim();
    if (!title) {
      $('error').textContent = 'Enter a name.';
      return;
    }
    const list = listForEditing();
    const index = list.findIndex(item => item.id === editId);
    const id = editId || (Date.now() + '-' + Math.random());
    let item;
    if (editorKind === 'course') {
      const start = Planner.minutes($('start').value), end = Planner.minutes($('end').value);
      if (end <= start) {
        $('error').textContent = 'The end time must be after the start time on the same day.';
        return;
      }
      item = {id, title, day: Number($('day').value), start, end, room: $('room').value.trim()};
      const overlap = Planner.conflict(list, item);
      if (overlap) {
        $('error').textContent = 'This overlaps with ' + overlap.title + ' (' + clock(overlap.start) + '–' + clock(overlap.end) + ').';
        return;
      }
    } else item = { id, title, duration: Number($('duration').value), done: list[index]?.done || false };
    if (index < 0) list.push(item);
    else list[index] = item;
  }
  $('editor').close();
  savePlan();
};
$('remove').onclick = () => {
  $('confirmText').textContent = listForEditing().find(i => i.id === editId).title +
    (editorKind === 'course' ? ' will be removed from every week.' : ' will be removed from your tasks.');
  $('confirm').showModal();
};
$('delete').onclick = () => {
  const list = listForEditing();
  const index = list.findIndex(i => i.id === editId);
  if (index >= 0) list.splice(index, 1);
  $('confirm').close();
  $('editor').close();
  savePlan();
};
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('adjust').onclick = () => openForm('timing');
$('addClass').onclick = () => openForm('course');
$('addTask').onclick = () => openForm('task');
$('sample').onclick = () => {
  example = !example;
  data = example ? samplePlan() : personal;
  if (location.hash === '#week') location.hash = 'today';
  render();
};
function updateTime() {
  if (!example && currentTime().caption !== lastClock && !$('editor').open) render();
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
window.addEventListener('focus', updateTime);
window.addEventListener('pageshow', updateTime);
document.addEventListener('visibilitychange', updateTime);
setInterval(updateTime, 1000);
render();
