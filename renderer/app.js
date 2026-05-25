// 草莓钟 - 计时器核心逻辑

// 配置
const MODES = {
  work: { name: '工作', defaultMinutes: 25, color: '#FF4757' },
  shortBreak: { name: '短休', defaultMinutes: 5, color: '#2ED573' },
  longBreak: { name: '长休', defaultMinutes: 15, color: '#FFA502' },
};

const CIRCUMFERENCE = 2 * Math.PI * 90; // ~565.48

// 状态
let currentMode = 'work';
let customMinutes = {};
let timerInterval = null;
let remainingSeconds = MODES.work.defaultMinutes * 60;
let totalSeconds = remainingSeconds;
let todayTomatoes = 0;
let todayDate = '';

// DOM 元素
const elWindowFrame = document.querySelector('.window-frame');
const elTimeDisplay = document.getElementById('time-display');
const elModeLabel = document.getElementById('mode-label');
const elProgressCircle = document.getElementById('progress-circle');
const elBtnStart = document.getElementById('btn-start');
const elBtnReset = document.getElementById('btn-reset');
const elBtnMinus = document.getElementById('btn-minus');
const elBtnPlus = document.getElementById('btn-plus');
const elTomatoCount = document.getElementById('tomato-count');
const elModeTabs = document.querySelectorAll('.mode-tab');
const elStrawberryIcon = document.querySelector('.strawberry-icon');

// 初始化
function init() {
  loadSettings();
  loadTodayTomatoes();
  updateDisplay();
  updateProgress(1);
  bindEvents();
}

function loadSettings() {
  try {
    const saved = localStorage.getItem('strawberry-timer-settings');
    if (saved) {
      const parsed = JSON.parse(saved);
      customMinutes = parsed.customMinutes || {};
      currentMode = parsed.currentMode || 'work';
    }
  } catch (_) { /* ignore */ }
}

function saveSettings() {
  localStorage.setItem('strawberry-timer-settings', JSON.stringify({
    customMinutes,
    currentMode,
  }));
}

function loadTodayTomatoes() {
  todayDate = new Date().toDateString();
  try {
    const saved = localStorage.getItem('strawberry-timer-today');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.date === todayDate) {
        todayTomatoes = parsed.count || 0;
      }
    }
  } catch (_) { /* ignore */ }
  updateTomatoDisplay();
}

function saveTodayTomatoes() {
  localStorage.setItem('strawberry-timer-today', JSON.stringify({
    date: todayDate,
    count: todayTomatoes,
  }));
}

function updateTomatoDisplay() {
  elTomatoCount.textContent = todayTomatoes;
}

function getCurrentMinutes() {
  return customMinutes[currentMode] || MODES[currentMode].defaultMinutes;
}

function updateDisplay() {
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  elTimeDisplay.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  elModeLabel.textContent = MODES[currentMode].name;
}

function updateProgress(fraction) {
  const offset = CIRCUMFERENCE * (1 - fraction);
  elProgressCircle.style.strokeDasharray = CIRCUMFERENCE;
  elProgressCircle.style.strokeDashoffset = offset;

  // 切换颜色
  elProgressCircle.style.stroke = MODES[currentMode].color;

  // 更新进度条渐变颜色
  const gradient = document.getElementById('berryGradient');
  if (gradient) {
    const color = MODES[currentMode].color;
    gradient.children[0].setAttribute('stop-color', color);
    gradient.children[1].setAttribute('stop-color', color);
  }

  // 更新按钮颜色
  elBtnStart.style.background = `linear-gradient(135deg, ${MODES[currentMode].color}, ${MODES[currentMode].color}CC)`;
}

function switchMode(mode) {
  if (timerInterval) {
    stopTimer();
  }
  currentMode = mode;
  remainingSeconds = getCurrentMinutes() * 60;
  totalSeconds = remainingSeconds;
  updateDisplay();
  updateProgress(1);

  // 更新模式标签样式
  elModeTabs.forEach(tab => {
    tab.classList.toggle('active', tab.dataset.mode === mode);
  });

  // 休息模式切换草莓图标为绿叶
  if (mode === 'shortBreak' || mode === 'longBreak') {
    elStrawberryIcon.textContent = '🍃'; // 绿叶
  } else {
    elStrawberryIcon.textContent = '🍓'; // 草莓
  }

  saveSettings();
}

function startTimer() {
  if (timerInterval) {
    stopTimer();
    return;
  }

  totalSeconds = remainingSeconds;
  elBtnStart.textContent = '暂停';
  elBtnStart.classList.add('running');
  elWindowFrame.classList.add('running');

  timerInterval = setInterval(() => {
    remainingSeconds--;
    updateDisplay();

    const fraction = remainingSeconds / totalSeconds;
    updateProgress(fraction);

    if (remainingSeconds <= 0) {
      completeTimer();
    }
  }, 1000);
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  elBtnStart.textContent = '开始';
  elBtnStart.classList.remove('running');
  elWindowFrame.classList.remove('running');
}

function resetTimer() {
  stopTimer();
  remainingSeconds = getCurrentMinutes() * 60;
  totalSeconds = remainingSeconds;
  updateDisplay();
  updateProgress(1);
}

function completeTimer() {
  stopTimer();

  if (currentMode === 'work') {
    todayTomatoes++;
    updateTomatoDisplay();
    saveTodayTomatoes();
  }

  // 播放提示音
  playNotificationSound();

  // 桌面通知
  const modeName = MODES[currentMode].name;
  const nextMode = currentMode === 'work' ? 'shortBreak' : 'work';
  const nextName = MODES[nextMode].name;

  if (window.electronAPI) {
    window.electronAPI.showNotification(
      '草莓钟',
      `${modeName}时间到！休息一下吧~`
    );
    window.electronAPI.flashWindow();
  }

  // 自动切换到下一个模式
  switchMode(nextMode);

  // 弹窗提示
  setTimeout(() => {
    alert(`${modeName}完成！已自动切换到「${nextName}」模式。`);
  }, 100);
}

function playNotificationSound() {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    // 三段愉快的提示音
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime + i * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + i * 0.15 + 0.4);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + i * 0.15);
      osc.stop(audioCtx.currentTime + i * 0.15 + 0.4);
    });
  } catch (_) { /* 静默处理 */ }
}

function adjustTime(delta) {
  let mins = getCurrentMinutes() + delta;
  if (mins < 1) mins = 1;
  if (mins > 99) mins = 99;
  customMinutes[currentMode] = mins;
  remainingSeconds = mins * 60;
  totalSeconds = remainingSeconds;
  updateDisplay();
  updateProgress(1);
  saveSettings();
}

function bindEvents() {
  elBtnStart.addEventListener('click', startTimer);
  elBtnReset.addEventListener('click', resetTimer);
  elBtnMinus.addEventListener('click', () => adjustTime(-1));
  elBtnPlus.addEventListener('click', () => adjustTime(1));

  elModeTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      switchMode(tab.dataset.mode);
    });
  });

  document.getElementById('btn-minimize').addEventListener('click', () => {
    window.electronAPI?.minimizeWindow();
  });

  document.getElementById('btn-close').addEventListener('click', () => {
    window.electronAPI?.closeWindow();
  });

  // 双击时间可手动输入
  elTimeDisplay.addEventListener('dblclick', () => {
    const mins = getCurrentMinutes();
    const input = prompt('输入分钟数 (1-99)：', mins);
    if (input !== null) {
      const val = parseInt(input, 10);
      if (!isNaN(val) && val >= 1 && val <= 99) {
        customMinutes[currentMode] = val;
        resetTimer();
        saveSettings();
      }
    }
  });

  // 键盘快捷键
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      timerInterval ? stopTimer() : startTimer();
    } else if (e.code === 'KeyR') {
      resetTimer();
    }
  });
}

// 启动
init();
