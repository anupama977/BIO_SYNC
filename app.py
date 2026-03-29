from __future__ import annotations

import json
import sqlite3
from datetime import datetime
from pathlib import Path

from flask import Flask, jsonify, render_template, request


BASE_DIR = Path(__file__).resolve().parent
DATABASE_PATH = BASE_DIR / "biosync.db"

app = Flask(__name__)


def get_db_connection() -> sqlite3.Connection:
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_db() -> None:
    connection = get_db_connection()
    connection.executescript(
        """
        CREATE TABLE IF NOT EXISTS calibrations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            baseline_bpm REAL NOT NULL,
            baseline_hrv REAL NOT NULL,
            recovery_score REAL NOT NULL,
            scan_seconds INTEGER NOT NULL,
            pulse_count INTEGER NOT NULL,
            rr_intervals TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS study_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            state TEXT NOT NULL,
            bpm REAL NOT NULL,
            hrv REAL NOT NULL,
            cognitive_load REAL NOT NULL,
            timer_minutes INTEGER NOT NULL,
            notes TEXT,
            created_at TEXT NOT NULL
        );
        """
    )
    connection.commit()
    connection.close()


def fetch_latest_calibration() -> dict | None:
    connection = get_db_connection()
    row = connection.execute(
        """
        SELECT id, baseline_bpm, baseline_hrv, recovery_score, scan_seconds,
               pulse_count, rr_intervals, created_at
        FROM calibrations
        ORDER BY id DESC
        LIMIT 1
        """
    ).fetchone()
    connection.close()

    if row is None:
        return None

    return {
        "id": row["id"],
        "baseline_bpm": row["baseline_bpm"],
        "baseline_hrv": row["baseline_hrv"],
        "recovery_score": row["recovery_score"],
        "scan_seconds": row["scan_seconds"],
        "pulse_count": row["pulse_count"],
        "rr_intervals": json.loads(row["rr_intervals"]),
        "created_at": row["created_at"],
    }


def fetch_recent_sessions(limit: int = 10) -> list[dict]:
    connection = get_db_connection()
    rows = connection.execute(
        """
        SELECT id, state, bpm, hrv, cognitive_load, timer_minutes, notes, created_at
        FROM study_sessions
        ORDER BY id DESC
        LIMIT ?
        """,
        (limit,),
    ).fetchall()
    connection.close()

    return [dict(row) for row in rows]


@app.route("/")
def index():
    calibration = fetch_latest_calibration()
    sessions = fetch_recent_sessions(limit=3)
    return render_template("index.html", calibration=calibration, sessions=sessions)


@app.route("/calibrate")
def calibrate():
    calibration = fetch_latest_calibration()
    return render_template("calibrate.html", calibration=calibration)


@app.route("/login")
def login():
    return render_template("login.html")


@app.route("/dashboard")
def dashboard():
    calibration = fetch_latest_calibration()
    sessions = fetch_recent_sessions(limit=8)
    return render_template("dashboard.html", calibration=calibration, sessions=sessions)


@app.route("/home")
def home():
    calibration = fetch_latest_calibration()
    return render_template("home.html", calibration=calibration)


@app.route("/breathing")
def breathing():
    return render_template("breathing.html")


@app.route("/planner")
def planner():
    return render_template("planner.html")


@app.route("/history")
def history():
    sessions = fetch_recent_sessions(limit=30)
    return render_template("history.html", sessions=sessions)


@app.post("/api/calibration")
def save_calibration():
    payload = request.get_json(force=True)

    baseline_bpm = float(payload.get("baseline_bpm", 0))
    baseline_hrv = float(payload.get("baseline_hrv", 0))
    recovery_score = float(payload.get("recovery_score", 0))
    scan_seconds = int(payload.get("scan_seconds", 30))
    pulse_count = int(payload.get("pulse_count", 0))
    rr_intervals = payload.get("rr_intervals", [])

    if baseline_bpm <= 0 or pulse_count < 3:
        return jsonify({"ok": False, "error": "Calibration data is incomplete."}), 400

    connection = get_db_connection()
    connection.execute(
        """
        INSERT INTO calibrations (
            baseline_bpm, baseline_hrv, recovery_score, scan_seconds,
            pulse_count, rr_intervals, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            baseline_bpm,
            baseline_hrv,
            recovery_score,
            scan_seconds,
            pulse_count,
            json.dumps(rr_intervals),
            datetime.utcnow().isoformat(),
        ),
    )
    connection.commit()
    connection.close()

    return jsonify({"ok": True, "message": "Calibration saved successfully."})


@app.post("/api/session")
def save_session():
    payload = request.get_json(force=True)

    state = payload.get("state", "focus")
    bpm = float(payload.get("bpm", 0))
    hrv = float(payload.get("hrv", 0))
    cognitive_load = float(payload.get("cognitive_load", 0))
    timer_minutes = int(payload.get("timer_minutes", 25))
    notes = payload.get("notes")

    connection = get_db_connection()
    connection.execute(
        """
        INSERT INTO study_sessions (
            state, bpm, hrv, cognitive_load, timer_minutes, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            state,
            bpm,
            hrv,
            cognitive_load,
            timer_minutes,
            notes,
            datetime.utcnow().isoformat(),
        ),
    )
    connection.commit()
    connection.close()

    return jsonify({"ok": True, "message": "Study session stored."})


@app.get("/api/dashboard")
def dashboard_data():
    calibration = fetch_latest_calibration()
    sessions = fetch_recent_sessions(limit=10)
    return jsonify({"calibration": calibration, "sessions": sessions})


if __name__ == "__main__":
    init_db()
    app.run(debug=True)
