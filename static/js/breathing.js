const BREATHING_STORAGE_KEY = "neuro_breathing_sessions";

let breathingActive = false;
let breathingInterval = null;
let currentPhase = "idle";
let phaseTimeLeft = 0;
let cycleCount = 0;
let sessionStartTime = null;
const TOTAL_CYCLES = 4;
let sessionHistory = [];

const orb = document.getElementById("breathingOrb");
const phaseLabel = document.getElementById("phaseLabel");
const timerDisplay = document.getElementById("breathingTimer");
const startBtn = document.getElementById("startBreathingBtn");
const resetBtn = document.getElementById("resetBreathingBtn");
const cycleCountDisplay = document.getElementById("cycleCountDisplay");
const todaySessionsSpan = document.getElementById("todaySessions");
const completionMessageDiv = document.getElementById("completionMessage");

function loadHistory() {
    const stored = localStorage.getItem(BREATHING_STORAGE_KEY);
    if (stored) {
        try {
            sessionHistory = JSON.parse(stored);
            if (!Array.isArray(sessionHistory)) {
                sessionHistory = [];
            }
        } catch {
            sessionHistory = [];
        }
    } else {
        sessionHistory = [];
    }
    updateTodaySessions();
}

function saveSessionToHistory(cycles, durationSec) {
    const now = new Date();
    const session = {
        id: Date.now() + Math.random(),
        timestamp: now.toLocaleString(),
        iso: now.toISOString(),
        cyclesCompleted: cycles,
        durationSec,
        date: now.toDateString()
    };

    sessionHistory.unshift(session);
    if (sessionHistory.length > 100) {
        sessionHistory.pop();
    }

    localStorage.setItem(BREATHING_STORAGE_KEY, JSON.stringify(sessionHistory));
    updateTodaySessions();

    completionMessageDiv.style.display = "block";
    window.setTimeout(() => {
        completionMessageDiv.style.display = "none";
    }, 3000);
}

function updateTodaySessions() {
    const today = new Date().toDateString();
    const todayCount = sessionHistory.filter((item) => new Date(item.iso).toDateString() === today).length;
    todaySessionsSpan.innerText = todayCount;
}

function updateUI() {
    if (!breathingActive) {
        return;
    }

    let phaseText = "";
    if (currentPhase === "inhale") phaseText = "Inhale (4s)";
    else if (currentPhase === "hold") phaseText = "Hold (7s)";
    else if (currentPhase === "exhale") phaseText = "Exhale (8s)";

    phaseLabel.innerHTML = `${phaseText} · Cycle ${cycleCount + 1}/${TOTAL_CYCLES}`;
    timerDisplay.innerText = `${phaseTimeLeft.toString().padStart(2, "0")}s`;
    cycleCountDisplay.innerText = `${cycleCount}/${TOTAL_CYCLES}`;

    let scaleVal = 0.85;
    if (currentPhase === "inhale") {
        const progress = (4 - phaseTimeLeft) / 4;
        scaleVal = 0.85 + (progress * 0.2);
    } else if (currentPhase === "hold") {
        scaleVal = 1.05;
    } else if (currentPhase === "exhale") {
        const progress = (8 - phaseTimeLeft) / 8;
        scaleVal = 1.05 - (progress * 0.2);
    }

    orb.style.transform = `scale(${scaleVal})`;
    orb.style.animation = "none";
}

function nextPhase() {
    if (!breathingActive) {
        return;
    }

    if (currentPhase === "idle") {
        currentPhase = "inhale";
        phaseTimeLeft = 4;
    } else if (currentPhase === "inhale") {
        currentPhase = "hold";
        phaseTimeLeft = 7;
    } else if (currentPhase === "hold") {
        currentPhase = "exhale";
        phaseTimeLeft = 8;
    } else if (currentPhase === "exhale") {
        cycleCount += 1;

        if (cycleCount >= TOTAL_CYCLES) {
            const duration = Math.floor((Date.now() - sessionStartTime) / 1000);
            saveSessionToHistory(cycleCount, duration);
            stopBreathingTimer(true);
            phaseLabel.innerHTML = "Session Complete";
            timerDisplay.innerText = "00:00";
            window.setTimeout(() => {
                if (!breathingActive) {
                    phaseLabel.innerHTML = "Ready";
                }
            }, 2000);
            return;
        }

        currentPhase = "inhale";
        phaseTimeLeft = 4;
    }

    updateUI();
}

function startBreathingTimer() {
    if (breathingActive) {
        return;
    }

    stopBreathingTimer(true);
    breathingActive = true;
    cycleCount = 0;
    currentPhase = "inhale";
    phaseTimeLeft = 4;
    sessionStartTime = Date.now();

    updateUI();

    breathingInterval = window.setInterval(() => {
        if (!breathingActive) {
            return;
        }

        if (phaseTimeLeft <= 1) {
            nextPhase();
        } else {
            phaseTimeLeft -= 1;
            updateUI();
        }
    }, 1000);

    startBtn.innerText = "Pause";
    completionMessageDiv.style.display = "none";
}

function stopBreathingTimer(resetUI = false) {
    if (breathingInterval) {
        clearInterval(breathingInterval);
        breathingInterval = null;
    }

    breathingActive = false;

    if (resetUI) {
        currentPhase = "idle";
        cycleCount = 0;
        phaseTimeLeft = 0;
        phaseLabel.innerHTML = "Ready";
        timerDisplay.innerText = "00:00";
        cycleCountDisplay.innerText = "0/4";
        orb.style.transform = "";
        orb.style.animation = "breatheRed 19s infinite ease-in-out";
    }

    startBtn.innerText = "Start Session";
}

function resetSession() {
    stopBreathingTimer(true);
}

startBtn?.addEventListener("click", startBreathingTimer);
resetBtn?.addEventListener("click", resetSession);

loadHistory();
stopBreathingTimer(true);

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        loadHistory();
    }
});
