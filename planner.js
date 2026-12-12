// Time is measured in local minutes after midnight. Monday = 1 and Sunday = 0.
const Planner = {
  minutes(hhmm) {
    const [hour, minute] = hhmm.split(':').map(Number);
    return hour * 60 + minute;
  },
  clock(minutes) {
    const digits = n => String(n).padStart(2, '0');
    return digits(Math.floor(minutes / 60)) + ':' + digits(minutes % 60);
  },
  dayList(classes, day) {
    return classes.filter(c => c.day === day).sort((a, b) => a.start - b.start);
  },
  // Strict inequalities allow the second class to start when the first ends.
  conflict(classes, proposed) {
    return classes.find(c => c.id !== proposed.id && c.day === proposed.day &&
      proposed.start < c.end && c.start < proposed.end);
  },
  windowFor(data, day, now) {
    const list = this.dayList(data.classes, day);
    const current = list.find(c => c.start <= now && now < c.end);
    const next = list.find(c => c.start > now);
    const leave = next ? next.start - data.walk - data.buffer : null;
    const available = next && !current ? Math.max(0, leave - now) : 0;
    return { list, current, next, leave, available };
  },
  fits(task, gap) {
    return !task.done && task.duration > 0 && task.duration <= gap.available;
  }
};
if (typeof module !== 'undefined') module.exports = Planner;
