const startButton = document.getElementById('start-button');
const stopButton = document.getElementById('stop-button');
const notifyButton = document.getElementById('notify-button');
const phaseLabel = document.getElementById('phase-label');
const countdown = document.getElementById('countdown');
const cycleText = document.getElementById('cycle-text');

let practiceTimer = null;
let reminderTimer = null;
let running = false;
let phases = [];
let phaseIndex = 0;
let remaining = 0;
let completedCycles = 0;
let targetCycles = 0;

function readNumber(id, fallback, min, max) {
  const value = Number(document.getElementById(id).value);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function readSettings() {
  return {
    inhale: readNumber('inhale', 4, 1, 20),
    hold: readNumber('hold', 4, 0, 20),
    exhale: readNumber('exhale', 6, 1, 20),
    cycles: readNumber('cycles', 5, 1, 50),
    reminder: readNumber('reminder', 30, 0, 180),
  };
}

function buildPhases(settings) {
  const list = [{ name: '吸气', seconds: settings.inhale }];
  if (settings.hold > 0) {
    list.push({ name: '屏息', seconds: settings.hold });
  }
  list.push({ name: '呼气', seconds: settings.exhale });
  return list;
}

function renderPhase() {
  const phase = phases[phaseIndex] || { name: '准备开始', seconds: 0 };
  phaseLabel.textContent = running ? phase.name : '准备开始';
  countdown.textContent = String(remaining);
  cycleText.textContent = `第 ${Math.min(completedCycles + 1, targetCycles || 1)} / ${targetCycles || 1} 组`;
}

function updateButtons() {
  startButton.disabled = running;
  stopButton.disabled = !running;
}

function sendReminder() {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return;
  }
  new Notification('呼吸练习提醒', {
    body: '该休息一下，做一组呼吸练习。',
  });
}

function clearTimers() {
  if (practiceTimer) {
    clearInterval(practiceTimer);
    practiceTimer = null;
  }
  if (reminderTimer) {
    clearInterval(reminderTimer);
    reminderTimer = null;
  }
}

function finishPractice() {
  clearTimers();
  running = false;
  phaseLabel.textContent = '练习完成';
  countdown.textContent = '0';
  cycleText.textContent = `共 ${targetCycles} 组`;
  updateButtons();
}

function tick() {
  remaining -= 1;

  if (remaining > 0) {
    renderPhase();
    return;
  }

  phaseIndex += 1;

  if (phaseIndex >= phases.length) {
    completedCycles += 1;
    phaseIndex = 0;

    if (completedCycles >= targetCycles) {
      finishPractice();
      return;
    }
  }

  remaining = phases[phaseIndex].seconds;
  renderPhase();
}

function startPractice() {
  const settings = readSettings();

  clearTimers();
  phases = buildPhases(settings);
  phaseIndex = 0;
  completedCycles = 0;
  targetCycles = settings.cycles;
  remaining = phases[0].seconds;
  running = true;

  practiceTimer = setInterval(tick, 1000);

  if (settings.reminder > 0) {
    reminderTimer = setInterval(sendReminder, settings.reminder * 60 * 1000);
  }

  renderPhase();
  updateButtons();
}

function stopPractice() {
  clearTimers();
  running = false;
  phaseLabel.textContent = '准备开始';
  countdown.textContent = '0';
  cycleText.textContent = `共 ${targetCycles || readSettings().cycles} 组`;
  updateButtons();
}

async function requestNotificationPermission() {
  if (typeof Notification === 'undefined') {
    notifyButton.textContent = '当前环境不支持通知';
    return;
  }

  const permission = await Notification.requestPermission();
  notifyButton.textContent =
    permission === 'granted' ? '通知已开启' : '通知未开启';
}

startButton.addEventListener('click', startPractice);
stopButton.addEventListener('click', stopPractice);
notifyButton.addEventListener('click', requestNotificationPermission);

if (typeof Notification !== 'undefined') {
  notifyButton.textContent =
    Notification.permission === 'granted' ? '通知已开启' : '开启提醒通知';
} else {
  notifyButton.textContent = '当前环境不支持通知';
}

renderPhase();
updateButtons();
