const STORAGE_KEY = 'breathe-practice-history-v1';

const startButton = document.getElementById('start-button');
const stopButton = document.getElementById('stop-button');
const pauseButton = document.getElementById('pause-button');
const notifyButton = document.getElementById('notify-button');
const phaseLabel = document.getElementById('phase-label');
const countdown = document.getElementById('countdown');
const cycleText = document.getElementById('cycle-text');
const historyList = document.getElementById('practice-history');
const previewText = document.getElementById('phase-preview');

let practiceTimer = null;
let reminderTimer = null;
let running = false;
let paused = false;
let phases = [];
let phaseIndex = 0;
let remaining = 0;
let completedCycles = 0;
let targetCycles = 0;
let history = loadHistory();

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

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved.filter((item) => item && typeof item.cycles === 'number') : [];
  } catch {
    return [];
  }
}

function saveHistory() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-20)));
}

function renderHistory() {
  if (history.length === 0) {
    historyList.innerHTML = '<li class="empty">暂无练习记录</li>';
    return;
  }

  historyList.innerHTML = history
    .slice(-8)
    .reverse()
    .map((item) => {
      const time = new Date(item.timestamp).toLocaleString('zh-CN', { hour12: false });
      return `<li>完成 ${item.cycles} 组 · ${time}</li>`;
    })
    .join('');
}

function renderPreview() {
  const settings = readSettings();
  phases = buildPhases(settings);
  previewText.textContent = phases.map((phase) => `${phase.name} ${phase.seconds} 秒`).join(' → ');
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
  pauseButton.disabled = !running;
  pauseButton.textContent = paused ? '继续' : '暂停';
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
  paused = false;
  history.push({ cycles: targetCycles, timestamp: Date.now() });
  saveHistory();
  renderHistory();
  phaseLabel.textContent = '练习完成';
  countdown.textContent = '0';
  cycleText.textContent = `共 ${targetCycles} 组`;
  updateButtons();
}

function tick() {
  if (paused) return;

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
  paused = false;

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
  paused = false;
  phaseLabel.textContent = '准备开始';
  countdown.textContent = '0';
  cycleText.textContent = `共 ${targetCycles || readSettings().cycles} 组`;
  updateButtons();
}

function togglePause() {
  if (!running) return;
  paused = !paused;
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
pauseButton.addEventListener('click', togglePause);
notifyButton.addEventListener('click', requestNotificationPermission);

['inhale', 'hold', 'exhale', 'cycles', 'reminder'].forEach((id) => {
  document.getElementById(id).addEventListener('input', renderPreview);
});

if (typeof Notification !== 'undefined') {
  notifyButton.textContent =
    Notification.permission === 'granted' ? '通知已开启' : '开启提醒通知';
} else {
  notifyButton.textContent = '当前环境不支持通知';
}

renderPreview();
renderHistory();
renderPhase();
updateButtons();
