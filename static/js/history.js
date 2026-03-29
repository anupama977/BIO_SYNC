const HISTORY_STORAGE_KEY = "neuro_breathing_sessions";
let sessionHistory = [];

function loadHistory() {
    const stored = localStorage.getItem(HISTORY_STORAGE_KEY);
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
        const now = new Date();
        sessionHistory = [
            { id: 1, timestamp: new Date(now - 2 * 86400000).toLocaleString(), iso: new Date(now - 2 * 86400000).toISOString(), cyclesCompleted: 4, durationSec: 74, date: new Date(now - 2 * 86400000).toDateString() },
            { id: 2, timestamp: new Date(now - 5 * 86400000).toLocaleString(), iso: new Date(now - 5 * 86400000).toISOString(), cyclesCompleted: 3, durationSec: 58, date: new Date(now - 5 * 86400000).toDateString() },
            { id: 3, timestamp: new Date(now - 7 * 86400000).toLocaleString(), iso: new Date(now - 7 * 86400000).toISOString(), cyclesCompleted: 2, durationSec: 39, date: new Date(now - 7 * 86400000).toDateString() },
            { id: 4, timestamp: new Date(now - 1 * 86400000).toLocaleString(), iso: new Date(now - 1 * 86400000).toISOString(), cyclesCompleted: 4, durationSec: 72, date: new Date(now - 1 * 86400000).toDateString() }
        ];
        saveHistory();
    }
    renderAll();
}

function saveHistory() {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(sessionHistory));
}

function analyzeProgress() {
    if (sessionHistory.length === 0) {
        return {
            hasData: false,
            message: "No breathing sessions recorded yet. Complete your first 4-7-8 recovery session to get personalized insights."
        };
    }

    const sorted = [...sessionHistory].sort((a, b) => new Date(a.iso) - new Date(b.iso));
    const latest = sorted[sorted.length - 1];
    const previous = sorted.length >= 2 ? sorted[sorted.length - 2] : null;
    const first = sorted[0];

    const totalSessions = sessionHistory.length;
    const completedFullCycles = sessionHistory.filter((s) => s.cyclesCompleted >= 4).length;
    const completionRate = (completedFullCycles / totalSessions) * 100;
    const avgCycles = (sessionHistory.reduce((sum, s) => sum + s.cyclesCompleted, 0) / totalSessions).toFixed(1);

    let trend = "neutral";
    let trendMessage = "";
    if (previous) {
        if (latest.cyclesCompleted > previous.cyclesCompleted) {
            trend = "up";
            trendMessage = `Improving trend. Your latest session (${latest.cyclesCompleted} cycles) is better than the previous one (${previous.cyclesCompleted} cycles).`;
        } else if (latest.cyclesCompleted < previous.cyclesCompleted) {
            trend = "down";
            trendMessage = `Slight decrease from ${previous.cyclesCompleted} to ${latest.cyclesCompleted} cycles. Keep practicing.`;
        } else {
            trendMessage = `Consistent performance with ${latest.cyclesCompleted} cycles in both recent sessions.`;
        }
    } else {
        trendMessage = `Great start. You completed ${latest.cyclesCompleted} cycles in your first session.`;
    }

    let efficiencyNote = "";
    if (sorted.length >= 2 && previous) {
        const latestEfficiency = latest.durationSec / latest.cyclesCompleted;
        const prevEfficiency = previous.durationSec / previous.cyclesCompleted;
        if (latestEfficiency < prevEfficiency) {
            efficiencyNote = `Your rhythm is improving: ${latestEfficiency.toFixed(1)}s per cycle versus ${prevEfficiency.toFixed(1)}s before.`;
        } else if (latestEfficiency > prevEfficiency) {
            efficiencyNote = `A slower pace can help deeper relaxation: ${latestEfficiency.toFixed(1)}s per cycle in the latest session.`;
        }
    }

    const recommendations = [];
    if (latest.cyclesCompleted < 4) {
        recommendations.push("Aim to complete all 4 cycles next session for stronger recovery.");
    }
    if (completionRate < 50) {
        recommendations.push("Try a calmer environment with fewer distractions before starting the breathwork.");
    }
    if (trend === "down") {
        recommendations.push("Consistency matters more than perfection. Even 2 or 3 cycles still help.");
    }
    if (latest.cyclesCompleted >= 4 && completionRate >= 70) {
        recommendations.push("Strong consistency. Consider adding a second daily session.");
    }
    if (totalSessions >= 5 && Number(avgCycles) >= 3.5) {
        recommendations.push("You are building a solid habit. Try a longer exhale for advanced relaxation.");
    }
    if (recommendations.length === 0) {
        recommendations.push("You are in a good rhythm. Keep the same recovery habit this week.");
    }

    const oneWeekAgo = new Date(Date.now() - 7 * 86400000);
    const weeklySessions = sessionHistory.filter((s) => new Date(s.iso) > oneWeekAgo).length;

    return {
        hasData: true,
        totalSessions,
        completedFullCycles,
        completionRate: completionRate.toFixed(1),
        avgCycles,
        weeklySessions,
        latestCycles: latest.cyclesCompleted,
        trend,
        trendMessage,
        efficiencyNote,
        recommendations,
        firstSessionDate: first.timestamp.split(",")[0],
        latestSessionDate: latest.timestamp.split(",")[0],
        totalDuration: Math.floor(sessionHistory.reduce((sum, s) => sum + (s.durationSec || 0), 0) / 60)
    };
}

function renderInsights() {
    const container = document.getElementById("insightsContent");
    const analysis = analyzeProgress();

    if (!analysis.hasData) {
        container.innerHTML = `
            <div class="empty-state">
                <p>${analysis.message}</p>
                <a class="secondary-btn history-link-btn" href="/breathing">Start First Breathing Session</a>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="stats-grid">
            <div class="stat-box"><div class="stat-label">Total Sessions</div><div class="stat-value">${analysis.totalSessions}</div></div>
            <div class="stat-box"><div class="stat-label">Full 4-Cycle</div><div class="stat-value">${analysis.completedFullCycles}</div></div>
            <div class="stat-box"><div class="stat-label">Completion Rate</div><div class="stat-value">${analysis.completionRate}%</div></div>
            <div class="stat-box"><div class="stat-label">Avg Cycles/Session</div><div class="stat-value">${analysis.avgCycles}</div></div>
        </div>
        <div class="progress-bar"><div class="progress-fill" style="width: ${analysis.completionRate}%;"></div></div>
        <div class="trend-section">
            <p><strong>Latest Session:</strong> ${analysis.latestCycles} cycles (${analysis.latestSessionDate})</p>
            <p><strong>Trend:</strong> ${analysis.trendMessage}</p>
            ${analysis.efficiencyNote ? `<p><strong>Efficiency:</strong> ${analysis.efficiencyNote}</p>` : ""}
            <p><strong>Weekly Sessions:</strong> ${analysis.weeklySessions} this week</p>
            <p><strong>Total Practice Time:</strong> ${analysis.totalDuration} minutes</p>
        </div>
        <div class="recommendations">
            <h4>Personalized Recommendations</h4>
            <ul>
                ${analysis.recommendations.map((rec) => `<li>${rec}</li>`).join("")}
            </ul>
        </div>
        <div class="history-meta">First session: ${analysis.firstSessionDate} → Latest: ${analysis.latestSessionDate}</div>
    `;
}

function renderHistoryTable() {
    const container = document.getElementById("historyContainer");
    if (!container) return;

    if (sessionHistory.length === 0) {
        container.innerHTML = `<div class="empty-state">No breathing sessions recorded. Start a recovery session to track progress.</div>`;
        return;
    }

    const table = document.createElement("table");
    table.className = "session-table";
    table.innerHTML = `
        <thead>
            <tr>
                <th>Date & Time</th>
                <th>Cycles</th>
                <th>Duration</th>
                <th>Avg Time/Cycle</th>
                <th>Action</th>
            </tr>
        </thead>
        <tbody id="history-tbody"></tbody>
    `;

    const tbody = table.querySelector("#history-tbody");
    sessionHistory.slice(0, 30).forEach((item) => {
        const row = tbody.insertRow();
        row.insertCell(0).innerText = item.timestamp;

        const cycles = item.cyclesCompleted || 0;
        const cyclesCell = row.insertCell(1);
        cyclesCell.innerHTML = `<span class="state-tag ${cycles >= 4 ? "complete" : "partial"}">${cycles} cycle${cycles !== 1 ? "s" : ""}</span>`;

        const duration = item.durationSec || 0;
        row.insertCell(2).innerText = duration ? `${Math.floor(duration / 60)}m ${duration % 60}s` : "—";

        const avgTime = duration && cycles ? (duration / cycles).toFixed(1) : "—";
        row.insertCell(3).innerText = avgTime !== "—" ? `${avgTime}s` : "—";

        const actionCell = row.insertCell(4);
        const delBtn = document.createElement("button");
        delBtn.innerText = "Delete";
        delBtn.className = "delete-btn";
        delBtn.type = "button";
        delBtn.onclick = () => {
            if (window.confirm("Delete this session?")) {
                sessionHistory = sessionHistory.filter((h) => h.id !== item.id);
                saveHistory();
                renderAll();
            }
        };
        actionCell.appendChild(delBtn);
    });

    container.innerHTML = "";
    container.appendChild(table);
}

function exportCSV() {
    if (sessionHistory.length === 0) {
        window.alert("No sessions to export.");
        return;
    }

    const headers = ["Date", "Timestamp", "Cycles Completed", "Duration (seconds)", "Avg Time per Cycle (s)"];
    const rows = sessionHistory.map((s) => [
        new Date(s.iso).toLocaleDateString(),
        s.timestamp,
        s.cyclesCompleted,
        s.durationSec || "",
        s.durationSec && s.cyclesCompleted ? (s.durationSec / s.cyclesCompleted).toFixed(1) : ""
    ]);

    const csvContent = [headers, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.setAttribute("download", "breathing_sessions.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function clearAllHistory() {
    if (window.confirm("Delete all breathing sessions? This cannot be undone.")) {
        sessionHistory = [];
        saveHistory();
        renderAll();
    }
}

function renderAll() {
    renderInsights();
    renderHistoryTable();
}

document.getElementById("exportBtn")?.addEventListener("click", exportCSV);
document.getElementById("clearAllBtn")?.addEventListener("click", clearAllHistory);

loadHistory();

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        loadHistory();
    }
});
