/**
 * Special Education Store Course Interactive Web Application Engine
 * Developed for Special Needs Students
 */

// Application State
let appData = [];
let currentState = {
  activeWeekId: 1,
  currentSlideIndex: 0,
  currentQuizIndex: 0,
  ttsEnabled: true,
  textSizeLevel: 1.0, // 0.85, 1.0, 1.2, 1.4
  highContrast: false,
  // User learning progress saved in localStorage
  progress: {
    completedWeeks: [], // list of week IDs
    quizPassedWeeks: {}, // weekId: true/false
    checkedTasks: {} // weekId: [indices of checked tasks]
  }
};

// Speech Synthesis reference
let currentSpeechUtterance = null;

// Initialize Application
document.addEventListener("DOMContentLoaded", () => {
  loadProgress();
  initAccessibility();
  setupEventListeners();
  loadCourseData();
  initConfetti();
});

// Load progress from LocalStorage
function loadProgress() {
  const savedProgress = localStorage.getItem("special_edu_store_progress");
  if (savedProgress) {
    try {
      currentState.progress = JSON.parse(savedProgress);
      // Ensure structures exist
      if (!currentState.progress.completedWeeks) currentState.progress.completedWeeks = [];
      if (!currentState.progress.quizPassedWeeks) currentState.progress.quizPassedWeeks = {};
      if (!currentState.progress.checkedTasks) currentState.progress.checkedTasks = {};
    } catch (e) {
      console.error("Error parsing progress", e);
    }
  }

  // Load high contrast settings
  const hc = localStorage.getItem("special_edu_hc");
  if (hc === "true") {
    currentState.highContrast = true;
    document.body.classList.add("high-contrast");
    updateContrastButtonUI();
  }

  // Load TTS setting
  const tts = localStorage.getItem("special_edu_tts");
  if (tts === "false") {
    currentState.ttsEnabled = false;
    const btnTts = document.getElementById("btn-tts");
    if (btnTts) btnTts.setAttribute("aria-pressed", "false");
  }

  // Load text size setting
  const size = localStorage.getItem("special_edu_size");
  if (size) {
    currentState.textSizeLevel = parseFloat(size);
    updateTextSizeUI();
  }
}

// Save progress to LocalStorage
function saveProgress() {
  localStorage.setItem("special_edu_store_progress", JSON.stringify(currentState.progress));
  updateOverallProgressUI();
}

// -------------------------------------------------------------
// Audio and Speech Synthesis Engine
// -------------------------------------------------------------

// Web Audio API Sound Synthesizer (No external assets required)
const AudioSynth = {
  ctx: null,
  
  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  },

  playCorrect() {
    try {
      this.init();
      const now = this.ctx.currentTime;
      
      // Play a happy major chord C4 -> E4 -> G4 -> C5
      const notes = [261.63, 329.63, 392.00, 523.25];
      notes.forEach((freq, index) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + index * 0.08);
        
        gain.gain.setValueAtTime(0.15, now + index * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.08 + 0.4);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start(now + index * 0.08);
        osc.stop(now + index * 0.08 + 0.45);
      });
    } catch (e) {
      console.warn("Audio synthesis failed", e);
    }
  },

  playIncorrect() {
    try {
      this.init();
      const now = this.ctx.currentTime;
      
      // Play a flat buzzer-like sound (150Hz down-sweep)
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.linearRampToValueAtTime(100, now + 0.35);
      
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.4);
    } catch (e) {
      console.warn("Audio synthesis failed", e);
    }
  },

  playPassed() {
    try {
      this.init();
      const now = this.ctx.currentTime;
      // Success fanfare
      const notes = [523.25, 523.25, 523.25, 659.25, 783.99, 1046.50];
      const durations = [0.1, 0.1, 0.1, 0.2, 0.2, 0.5];
      let delay = 0;
      
      notes.forEach((freq, index) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + delay);
        
        gain.gain.setValueAtTime(0.2, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + durations[index] * 1.5);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start(now + delay);
        osc.stop(now + delay + durations[index] * 1.6);
        
        delay += durations[index] * 1.1;
      });
    } catch (e) {
      console.warn("Audio synthesis failed", e);
    }
  }
};

// Speech Synthesis (Read Aloud)
function speakText(text) {
  if (!currentState.ttsEnabled) return;

  // Cancel any ongoing speech
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }

  // Strip emojis for better reading
  const cleanText = text.replace(/[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDDFF]/g, "");

  currentSpeechUtterance = new SpeechSynthesisUtterance(cleanText);
  currentSpeechUtterance.lang = "zh-TW"; // Taiwan Chinese for natural accent
  currentSpeechUtterance.rate = 0.85; // Slightly slower for special education comprehension
  currentSpeechUtterance.pitch = 1.05; // Slightly warmer/cheerier pitch

  window.speechSynthesis.speak(currentSpeechUtterance);
}

// -------------------------------------------------------------
// Accessibility Panel Handlers
// -------------------------------------------------------------
function initAccessibility() {
  const btnTts = document.getElementById("btn-tts");
  const btnTextDec = document.getElementById("btn-text-dec");
  const btnTextInc = document.getElementById("btn-text-inc");
  const btnContrast = document.getElementById("btn-contrast");

  // Toggle TTS
  btnTts.addEventListener("click", () => {
    currentState.ttsEnabled = !currentState.ttsEnabled;
    btnTts.setAttribute("aria-pressed", currentState.ttsEnabled ? "true" : "false");
    localStorage.setItem("special_edu_tts", currentState.ttsEnabled);
    if (!currentState.ttsEnabled && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    } else {
      speakText("語音開啟了");
    }
  });

  // Text Size Adjustment
  btnTextDec.addEventListener("click", () => {
    if (currentState.textSizeLevel > 0.85) {
      if (currentState.textSizeLevel === 1.4) currentState.textSizeLevel = 1.2;
      else if (currentState.textSizeLevel === 1.2) currentState.textSizeLevel = 1.0;
      else if (currentState.textSizeLevel === 1.0) currentState.textSizeLevel = 0.85;
      updateTextSizeUI();
    }
  });

  btnTextInc.addEventListener("click", () => {
    if (currentState.textSizeLevel < 1.4) {
      if (currentState.textSizeLevel === 0.85) currentState.textSizeLevel = 1.0;
      else if (currentState.textSizeLevel === 1.0) currentState.textSizeLevel = 1.2;
      else if (currentState.textSizeLevel === 1.2) currentState.textSizeLevel = 1.4;
      updateTextSizeUI();
    }
  });

  // High Contrast toggle
  btnContrast.addEventListener("click", () => {
    currentState.highContrast = !currentState.highContrast;
    document.body.classList.toggle("high-contrast", currentState.highContrast);
    localStorage.setItem("special_edu_hc", currentState.highContrast);
    updateContrastButtonUI();
    speakText(currentState.highContrast ? "開啟高對比模式" : "關閉高對比模式");
  });
}

function updateContrastButtonUI() {
  const btn = document.getElementById("btn-contrast");
  if (currentState.highContrast) {
    btn.innerHTML = `<span class="icon" aria-hidden="true">☀️</span> 一般模式`;
  } else {
    btn.innerHTML = `<span class="icon" aria-hidden="true">🌓</span> 高對比模式`;
  }
}

function updateTextSizeUI() {
  document.documentElement.style.setProperty("--text-scale-factor", currentState.textSizeLevel);
  
  let label = "一般字體";
  if (currentState.textSizeLevel === 0.85) label = "小字體";
  if (currentState.textSizeLevel === 1.2) label = "大字體";
  if (currentState.textSizeLevel === 1.4) label = "超大字體";
  
  document.getElementById("text-size-indicator").textContent = label;
  localStorage.setItem("special_edu_size", currentState.textSizeLevel);
}

// -------------------------------------------------------------
// Course Content Navigation & Loader
// -------------------------------------------------------------
function loadCourseData() {
  fetch("courses.json")
    .then(res => res.json())
    .then(data => {
      appData = data;
      renderSidebar();
      renderActiveWeek();
      updateOverallProgressUI();
    })
    .catch(err => {
      console.error("Failed to load courses.json", err);
      document.getElementById("active-week-title").textContent = "載入失敗！";
      document.getElementById("slide-text").textContent = "無法載入課程檔案，請確定 courses.json 存在於正確目錄。";
    });
}

function renderSidebar() {
  const weekList = document.getElementById("week-list");
  weekList.innerHTML = "";

  appData.forEach(week => {
    const isCompleted = currentState.progress.completedWeeks.includes(week.id);
    const quizPassed = currentState.progress.quizPassedWeeks[week.id] === true;
    
    // Status Icon
    let statusIcon = "⚪"; // Not started
    let statusTitle = "未開始";
    if (isCompleted && quizPassed) {
      statusIcon = "⭐";
      statusTitle = "已完滿通過";
    } else if (isCompleted) {
      statusIcon = "✅";
      statusTitle = "已讀完";
    } else if (quizPassed) {
      statusIcon = "📝";
      statusTitle = "測驗通過但未讀完";
    }

    const li = document.createElement("li");
    const activeClass = week.id === currentState.activeWeekId ? "active" : "";
    
    li.innerHTML = `
      <button class="week-item ${activeClass}" onclick="switchWeek(${week.id})" aria-label="第 ${week.id} 週: ${week.title}, 狀態: ${statusTitle}">
        <div class="week-title-area">
          <span class="week-badge">第 ${week.id} 週</span>
          <span class="week-title-text">${week.title.split("：")[0]}</span>
        </div>
        <span class="status-indicator" title="${statusTitle}">${statusIcon}</span>
      </button>
    `;
    weekList.appendChild(li);
  });
}

// Globally accessible switch function
window.switchWeek = function(weekId) {
  currentState.activeWeekId = weekId;
  currentState.currentSlideIndex = 0;
  currentState.currentQuizIndex = 0;
  
  // Re-render sidebar to update active class
  renderSidebar();
  renderActiveWeek();
  
  // Auto switch to Learn panel when changing weeks
  switchTab("learn");
};

function renderActiveWeek() {
  const week = appData.find(w => w.id === currentState.activeWeekId);
  if (!week) return;

  // Header indicators
  document.getElementById("active-week-badge").textContent = `第 ${week.id} 週`;
  document.getElementById("active-week-title").textContent = week.title;

  // 1. Learn slide setup
  renderSlide();

  // 2. Quiz setup
  renderQuizQuestion();

  // 3. Practice checklist setup
  renderPracticeChecklist();
}

// Tab switcher logic
function setupEventListeners() {
  const tabs = [
    { id: "tab-learn", panelId: "panel-learn" },
    { id: "tab-quiz", panelId: "panel-quiz" },
    { id: "tab-practice", panelId: "panel-practice" }
  ];

  tabs.forEach(tab => {
    document.getElementById(tab.id).addEventListener("click", () => {
      switchTab(tab.id.replace("tab-", ""));
    });
  });

  // Slide navigation
  document.getElementById("btn-prev-slide").addEventListener("click", prevSlide);
  document.getElementById("btn-next-slide").addEventListener("click", nextSlide);
  
  // Audio speaker buttons
  document.getElementById("btn-speak-slide").addEventListener("click", () => {
    const slide = getActiveSlide();
    if (slide) speakText(`${slide.title}。${slide.text}`);
  });

  document.getElementById("btn-speak-quiz").addEventListener("click", () => {
    const q = getActiveQuizQuestion();
    if (q) speakText(`${q.question}。選項 A：${q.optionA}。選項 B：${q.optionB}`);
  });

  // Quiz Options Click
  document.getElementById("btn-opt-a").addEventListener("click", () => checkAnswer("A"));
  document.getElementById("btn-opt-b").addEventListener("click", () => checkAnswer("B"));
  document.getElementById("btn-next-question").addEventListener("click", loadNextQuestion);
}

function switchTab(tabName) {
  const tabs = ["learn", "quiz", "practice"];
  tabs.forEach(name => {
    const btn = document.getElementById(`tab-${name}`);
    const panel = document.getElementById(`panel-${name}`);
    if (name === tabName) {
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      panel.style.display = "flex";
      
      // Auto-read on switching tabs
      if (name === "learn") {
        const slide = getActiveSlide();
        if (slide) speakText(`${slide.title}。${slide.text}`);
      } else if (name === "quiz") {
        const q = getActiveQuizQuestion();
        if (q) speakText(`隨堂測驗。題目：${q.question}`);
      } else if (name === "practice") {
        speakText("實作檢核表，完成步驟請打勾。");
      }
    } else {
      btn.classList.remove("active");
      btn.setAttribute("aria-selected", "false");
      panel.style.display = "none";
    }
  });
}

// -------------------------------------------------------------
// Slide Functionality (課程學習)
// -------------------------------------------------------------
function getActiveSlide() {
  const week = appData.find(w => w.id === currentState.activeWeekId);
  return week ? week.slides[currentState.currentSlideIndex] : null;
}

function renderSlide() {
  const week = appData.find(w => w.id === currentState.activeWeekId);
  if (!week || week.slides.length === 0) return;

  const slide = week.slides[currentState.currentSlideIndex];
  
  document.getElementById("slide-emoji").textContent = slide.emoji;
  document.getElementById("slide-title").textContent = slide.title;
  document.getElementById("slide-text").textContent = slide.text;

  // Counter
  document.getElementById("current-slide-num").textContent = currentState.currentSlideIndex + 1;
  document.getElementById("total-slide-num").textContent = week.slides.length;

  // Button disabled states
  document.getElementById("btn-prev-slide").disabled = currentState.currentSlideIndex === 0;
  
  // If we are at the last slide, next slide serves as a complete signal
  const isLast = currentState.currentSlideIndex === week.slides.length - 1;
  const btnNext = document.getElementById("btn-next-slide");
  if (isLast) {
    btnNext.innerHTML = `完成學習 <span aria-hidden="true">✔</span>`;
  } else {
    btnNext.innerHTML = `下一頁 <span aria-hidden="true">▶</span>`;
  }
}

function prevSlide() {
  if (currentState.currentSlideIndex > 0) {
    currentState.currentSlideIndex--;
    renderSlide();
    const slide = getActiveSlide();
    if (slide) speakText(`${slide.title}。${slide.text}`);
  }
}

function nextSlide() {
  const week = appData.find(w => w.id === currentState.activeWeekId);
  if (!week) return;

  if (currentState.currentSlideIndex < week.slides.length - 1) {
    currentState.currentSlideIndex++;
    renderSlide();
    const slide = getActiveSlide();
    if (slide) speakText(`${slide.title}。${slide.text}`);
  } else {
    // Last page clicked: Complete week slides
    if (!currentState.progress.completedWeeks.includes(week.id)) {
      currentState.progress.completedWeeks.push(week.id);
      saveProgress();
      renderSidebar();
    }
    
    // Play encouragement sound and offer to go to Quiz
    AudioSynth.playCorrect();
    speakText("太棒了！本單元讀完了，現在我們一起去隨堂挑戰吧！");
    
    // Auto shift to Quiz panel
    setTimeout(() => {
      switchTab("quiz");
    }, 1200);
  }
}

// -------------------------------------------------------------
// Quiz Functionality (隨堂挑戰)
// -------------------------------------------------------------
function getActiveQuizQuestion() {
  const week = appData.find(w => w.id === currentState.activeWeekId);
  return week ? week.quiz[currentState.currentQuizIndex] : null;
}

function renderQuizQuestion() {
  const week = appData.find(w => w.id === currentState.activeWeekId);
  if (!week || week.quiz.length === 0) return;

  // Reset Button States
  resetQuizButtonStyles();
  document.getElementById("quiz-feedback-box").style.display = "none";

  const quiz = week.quiz[currentState.currentQuizIndex];
  
  // Progress
  document.getElementById("quiz-question-num").textContent = `${currentState.currentQuizIndex + 1} / ${week.quiz.length}`;
  document.getElementById("quiz-question-text").textContent = quiz.question;
  document.getElementById("opt-a-text").textContent = quiz.optionA;
  document.getElementById("opt-b-text").textContent = quiz.optionB;

  // Quiz status
  const badge = document.getElementById("quiz-status-badge");
  const isPassed = currentState.progress.quizPassedWeeks[week.id] === true;
  if (isPassed) {
    badge.textContent = "通過考驗";
    badge.className = "badge-passed";
  } else {
    badge.textContent = "尚未通過";
    badge.className = "badge-pending";
  }
}

function resetQuizButtonStyles() {
  const optA = document.getElementById("btn-opt-a");
  const optB = document.getElementById("btn-opt-b");
  
  optA.className = "option-btn";
  optB.className = "option-btn";
  optA.disabled = false;
  optB.disabled = false;
}

function checkAnswer(chosenOption) {
  const week = appData.find(w => w.id === currentState.activeWeekId);
  if (!week) return;

  const quiz = week.quiz[currentState.currentQuizIndex];
  const isCorrect = chosenOption === quiz.answer;

  const optA = document.getElementById("btn-opt-a");
  const optB = document.getElementById("btn-opt-b");
  
  // Disable option buttons after choosing
  optA.disabled = true;
  optB.disabled = true;

  // Highlight choices
  const clickedBtn = chosenOption === "A" ? optA : optB;
  const otherBtn = chosenOption === "A" ? optB : optA;

  const feedbackBox = document.getElementById("quiz-feedback-box");
  const fbIcon = document.getElementById("feedback-icon");
  const fbTitle = document.getElementById("feedback-title");
  const fbExplanation = document.getElementById("feedback-explanation");
  const btnNextQ = document.getElementById("btn-next-question");

  if (isCorrect) {
    clickedBtn.classList.add("correct");
    AudioSynth.playCorrect();
    
    // Update Feedback UI
    feedbackBox.className = "feedback-card";
    fbIcon.textContent = "🎉";
    fbTitle.textContent = "答對了！";
    fbExplanation.textContent = quiz.explanation;
    
    // Confetti burst for each correct answer (visual feedback)
    fireSingleConfetti();
  } else {
    clickedBtn.classList.add("wrong");
    // Also highlight the correct answer in green for educational feedback
    otherBtn.classList.add("correct");
    AudioSynth.playIncorrect();

    // Update Feedback UI
    feedbackBox.className = "feedback-card wrong-feedback";
    fbIcon.textContent = "💡";
    fbTitle.textContent = "差一點點！";
    fbExplanation.textContent = quiz.explanation;
  }

  // Display the feedback explanation
  feedbackBox.style.display = "flex";
  
  // Set next question button text
  const isLast = currentState.currentQuizIndex === week.quiz.length - 1;
  btnNextQ.innerHTML = isLast ? `完成測驗 <span aria-hidden="true">🏁</span>` : `下一題 <span aria-hidden="true">▶</span>`;

  // Read the feedback aloud
  speakText(`${isCorrect ? "答對了" : "答錯了"}。${quiz.explanation}`);
}

function loadNextQuestion() {
  const week = appData.find(w => w.id === currentState.activeWeekId);
  if (!week) return;

  if (currentState.currentQuizIndex < week.quiz.length - 1) {
    currentState.currentQuizIndex++;
    renderQuizQuestion();
    
    const q = getActiveQuizQuestion();
    if (q) speakText(`下一題。題目：${q.question}`);
  } else {
    // Finished all questions for this week
    currentState.progress.quizPassedWeeks[week.id] = true;
    saveProgress();
    renderSidebar();
    
    // Play big success sound and launch full screen confetti
    AudioSynth.playPassed();
    triggerCelebrationConfetti();
    speakText("恭喜你！完成本單元的隨堂挑戰！你做得非常好！");

    // Close feedback
    document.getElementById("quiz-feedback-box").style.display = "none";
    
    // Show passed status
    renderQuizQuestion();

    // Suggest heading to checklist tab
    setTimeout(() => {
      switchTab("practice");
    }, 1800);
  }
}

// -------------------------------------------------------------
// Practice Checklist Functionality (實作檢核)
// -------------------------------------------------------------
function renderPracticeChecklist() {
  const week = appData.find(w => w.id === currentState.activeWeekId);
  if (!week) return;

  const checklistUl = document.getElementById("practice-checklist");
  checklistUl.innerHTML = "";

  const savedChecks = currentState.progress.checkedTasks[week.id] || [];

  week.practiceTasks.forEach((task, index) => {
    const isChecked = savedChecks.includes(index);
    const li = document.createElement("li");
    li.className = `checklist-item ${isChecked ? 'checked' : ''}`;
    li.id = `task-item-${index}`;
    
    // Add touch click listener
    li.addEventListener("click", (e) => {
      // Prevent double trigger if target is check-input
      if (e.target.tagName !== "INPUT") {
        const checkbox = li.querySelector("input");
        checkbox.checked = !checkbox.checked;
        toggleChecklistTask(week.id, index, checkbox.checked);
      }
    });

    li.innerHTML = `
      <div class="check-wrapper">
        <input type="checkbox" id="task-chk-${index}" class="check-input" ${isChecked ? 'checked' : ''}>
        <span class="check-custom" aria-hidden="true"></span>
      </div>
      <span class="item-text">${task}</span>
    `;

    // Make checkbox input responsive
    const chk = li.querySelector("input");
    chk.addEventListener("change", (e) => {
      toggleChecklistTask(week.id, index, e.target.checked);
    });

    checklistUl.appendChild(li);
  });

  updateChecklistProgressUI();
}

function toggleChecklistTask(weekId, taskIndex, isChecked) {
  if (!currentState.progress.checkedTasks[weekId]) {
    currentState.progress.checkedTasks[weekId] = [];
  }

  const list = currentState.progress.checkedTasks[weekId];
  const indexInList = list.indexOf(taskIndex);

  if (isChecked && indexInList === -1) {
    list.push(taskIndex);
    // Visual feedback for item checking
    document.getElementById(`task-item-${taskIndex}`).classList.add("checked");
    AudioSynth.playCorrect();
    speakText("我完成了這一項！");
  } else if (!isChecked && indexInList !== -1) {
    list.splice(indexInList, 1);
    document.getElementById(`task-item-${taskIndex}`).classList.remove("checked");
  }

  saveProgress();
  updateChecklistProgressUI();
  renderSidebar(); // Update sidebar status icons
}

function updateChecklistProgressUI() {
  const week = appData.find(w => w.id === currentState.activeWeekId);
  if (!week) return;

  const total = week.practiceTasks.length;
  const checkedCount = (currentState.progress.checkedTasks[week.id] || []).length;
  
  // Update texts
  document.getElementById("checklist-progress-text").textContent = `${checkedCount} / ${total}`;
  
  // Fill progress bar
  const pct = total > 0 ? (checkedCount / total) * 100 : 0;
  document.getElementById("checklist-progress-bar-fill").style.width = `${pct}%`;

  if (checkedCount === total && total > 0) {
    // If completed all tasks, celebrate!
    setTimeout(() => {
      AudioSynth.playPassed();
      triggerCelebrationConfetti();
      speakText("太棒了！本週的實作檢核表全部完成了！給自己鼓鼓掌！");
    }, 300);
  }
}

// -------------------------------------------------------------
// Overall Progress Indicator
// -------------------------------------------------------------
function updateOverallProgressUI() {
  if (appData.length === 0) return;

  let score = 0;
  appData.forEach(week => {
    // Read slides gives 40% weighting
    if (currentState.progress.completedWeeks.includes(week.id)) score += 0.4;
    
    // Pass quiz gives 40% weighting
    if (currentState.progress.quizPassedWeeks[week.id] === true) score += 0.4;
    
    // Checklist done gives 20% weighting
    const tasks = week.practiceTasks.length;
    const checked = (currentState.progress.checkedTasks[week.id] || []).length;
    if (tasks > 0) {
      score += (checked / tasks) * 0.2;
    }
  });

  const percent = Math.round((score / appData.length) * 100);
  const element = document.getElementById("overall-progress");
  if (element) {
    element.textContent = `${percent}%`;
  }
}

// -------------------------------------------------------------
// Pure JavaScript Canvas Confetti Engine (No CDN dependency)
// -------------------------------------------------------------
let confetti = {
  canvas: null,
  ctx: null,
  particles: [],
  active: false,
  colors: ["#FFC107", "#2196F3", "#4CAF50", "#E91E63", "#9C27B0", "#FF5722", "#00BCD4"]
};

function initConfetti() {
  confetti.canvas = document.getElementById("confetti-canvas");
  if (!confetti.canvas) return;

  confetti.ctx = confetti.canvas.getContext("2d");
  
  // Handle resize
  window.addEventListener("resize", resizeConfettiCanvas);
  resizeConfettiCanvas();
}

function resizeConfettiCanvas() {
  if (confetti.canvas) {
    confetti.canvas.width = window.innerWidth;
    confetti.canvas.height = window.innerHeight;
  }
}

function createConfettiParticle(x, y, burst = false) {
  const angle = burst ? Math.random() * Math.PI * 2 : Math.random() * Math.PI + Math.PI; // upwards or any direction
  const speed = burst ? Math.random() * 8 + 4 : Math.random() * 5 + 2;
  
  return {
    x: x,
    y: y,
    size: Math.random() * 8 + 6,
    color: confetti.colors[Math.floor(Math.random() * confetti.colors.length)],
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    rotation: Math.random() * 360,
    rotationSpeed: Math.random() * 6 - 3,
    opacity: 1,
    gravity: 0.15
  };
}

function fireSingleConfetti() {
  // Fire a small splash of confetti from the center-bottom of screen
  const startX = window.innerWidth / 2;
  const startY = window.innerHeight + 10;
  
  for (let i = 0; i < 25; i++) {
    confetti.particles.push(createConfettiParticle(startX, startY, false));
  }

  if (!confetti.active) {
    confetti.active = true;
    requestAnimationFrame(updateConfetti);
  }
}

function triggerCelebrationConfetti() {
  // Burst from left and right corners
  for (let i = 0; i < 60; i++) {
    confetti.particles.push(createConfettiParticle(0, window.innerHeight * 0.8, true));
    confetti.particles.push(createConfettiParticle(window.innerWidth, window.innerHeight * 0.8, true));
  }

  if (!confetti.active) {
    confetti.active = true;
    requestAnimationFrame(updateConfetti);
  }
}

function updateConfetti() {
  const ctx = confetti.ctx;
  if (!ctx) return;

  ctx.clearRect(0, 0, confetti.canvas.width, confetti.canvas.height);

  for (let i = confetti.particles.length - 1; i >= 0; i--) {
    const p = confetti.particles[i];
    
    // Apply Physics
    p.vy += p.gravity;
    p.x += p.vx;
    p.y += p.vy;
    p.rotation += p.rotationSpeed;
    
    // Slow fade-out near bottom
    if (p.y > confetti.canvas.height * 0.7) {
      p.opacity -= 0.02;
    }

    // Remove dead particles
    if (p.opacity <= 0 || p.x < -20 || p.x > confetti.canvas.width + 20) {
      confetti.particles.splice(i, 1);
      continue;
    }

    // Draw particle
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation * Math.PI / 180);
    ctx.globalAlpha = p.opacity;
    ctx.fillStyle = p.color;
    // Draw rectangular confetti piece
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
    ctx.restore();
  }

  if (confetti.particles.length > 0) {
    requestAnimationFrame(updateConfetti);
  } else {
    confetti.active = false;
  }
}
