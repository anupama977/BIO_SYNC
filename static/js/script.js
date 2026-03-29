const presets = {
    low: {
        minutes: 50,
        bpm: 76,
        hrv: "62 ms",
        label: "Low Stress",
        focus: "Deep Flow",
        note: "Low stress supports a longer deep-work session with minimal interruption.",
        action: "Study",
        meter: 28
    },
    moderate: {
        minutes: 35,
        bpm: 92,
        hrv: "48 ms",
        label: "Moderate Stress",
        focus: "Balanced Pace",
        note: "Moderate stress keeps the user in a steady study window with a manageable timer.",
        action: "Study",
        meter: 58
    },
    high: {
        minutes: 20,
        bpm: 108,
        hrv: "24 ms",
        label: "High Stress",
        focus: "Gentle Reset",
        note: "High stress needs a shorter cycle so the student can recover before overload builds up.",
        action: "Recovery",
        meter: 84
    }
};

const stressLevel = document.getElementById("stressLevel");
const sessionMode = document.getElementById("sessionMode");
const timerDisplay = document.getElementById("timerDisplay");
const timerState = document.getElementById("timerState");
const timerCaption = document.getElementById("timerCaption");
const stressLabel = document.getElementById("stressLabel");
const recommendedTime = document.getElementById("recommendedTime");
const focusMode = document.getElementById("focusMode");
const stressNote = document.getElementById("stressNote");
const stressScore = document.getElementById("stressScore");
const stressMeterFill = document.getElementById("stressMeterFill");
const meterNote = document.getElementById("meterNote");
const bpmValue = document.getElementById("bpmValue");
const hrvValue = document.getElementById("hrvValue");
const actionValue = document.getElementById("actionValue");
const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const resetBtn = document.getElementById("resetBtn");

let totalSeconds = presets.moderate.minutes * 60;
let remainingSeconds = totalSeconds;
let timerInterval = null;

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function syncDashboard() {
    const preset = presets[stressLevel.value];
    totalSeconds = preset.minutes * 60;
    remainingSeconds = totalSeconds;
    timerDisplay.textContent = formatTime(remainingSeconds);
    stressLabel.textContent = preset.label;
    recommendedTime.textContent = `${preset.minutes} mins`;
    focusMode.textContent = preset.focus;
    stressNote.textContent = preset.note;
    stressScore.textContent = `${preset.meter}%`;
    stressMeterFill.style.width = `${preset.meter}%`;
    meterNote.textContent = `${preset.label} is currently guiding the adaptive timer.`;
    bpmValue.textContent = String(preset.bpm);
    hrvValue.textContent = preset.hrv;
    actionValue.textContent = sessionMode.value === "recovery" ? "Recover" : preset.action;
    timerCaption.textContent = sessionMode.value === "recovery"
        ? "Recovery mode uses a softer reset cycle before the next focus block."
        : "Select the stress level to automatically set the ideal study timer.";
    timerState.textContent = "Idle";
}

function stopTimer(stateLabel) {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    timerState.textContent = stateLabel;
}

function startTimer() {
    stopTimer("Running");
    timerInterval = setInterval(() => {
        if (remainingSeconds <= 0) {
            stopTimer("Complete");
            return;
        }
        remainingSeconds -= 1;
        timerDisplay.textContent = formatTime(remainingSeconds);
    }, 1000);
}

stressLevel?.addEventListener("change", () => {
    stopTimer("Idle");
    syncDashboard();
});

sessionMode?.addEventListener("change", () => {
    stopTimer("Idle");
    syncDashboard();
});

startBtn?.addEventListener("click", startTimer);
pauseBtn?.addEventListener("click", () => stopTimer("Paused"));
resetBtn?.addEventListener("click", () => {
    stopTimer("Idle");
    syncDashboard();
});

syncDashboard();
