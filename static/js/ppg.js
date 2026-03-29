const video = document.getElementById("camera-feed");
const canvas = document.getElementById("signal-canvas");
const ctx = canvas.getContext("2d");
const startButton = document.getElementById("start-scan");
const stopButton = document.getElementById("stop-scan");
const statusTag = document.getElementById("scan-status");
const progressBar = document.getElementById("scan-progress");
const scanHint = document.getElementById("scan-hint");

const bpmValue = document.getElementById("bpm-value");
const hrvValue = document.getElementById("hrv-value");
const recoveryValue = document.getElementById("recovery-value");
const pulseCountValue = document.getElementById("pulse-count");
const coachMessage = document.getElementById("coach-message");
const stressMeme = document.getElementById("stress-meme");

let mediaStream = null;
let animationFrameId = null;
let scanTimeoutId = null;
let scanStartedAt = null;

const signalPoints = [];
const rawSamples = [];
const peakTimes = [];
const rrIntervals = [];

let lowPassValue = 0;
let baselineValue = 0;
let signalQuality = 0;

const memeSources = {
    high: "/static/img/meme1.jpeg",
    medium: "/static/img/meme2.jpeg",
    low: "/static/img/meme3.jpeg"
};

const lang = (window.BioSyncLang && window.BioSyncLang.getLang()) || "en";
const isHindi = lang === "hi";

const sampleCanvas = document.createElement("canvas");
sampleCanvas.width = 36;
sampleCanvas.height = 36;
const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });

function setStatus(text, cssClass) {
    statusTag.textContent = text;
    statusTag.className = `state-tag ${cssClass}`;
}

function resetMetrics() {
    signalPoints.length = 0;
    rawSamples.length = 0;
    peakTimes.length = 0;
    rrIntervals.length = 0;
    lowPassValue = 0;
    baselineValue = 0;
    signalQuality = 0;
    bpmValue.textContent = "--";
    hrvValue.textContent = "--";
    recoveryValue.textContent = "--";
    pulseCountValue.textContent = "0";
    progressBar.style.width = "0%";
    if (stressMeme) {
        stressMeme.src = memeSources.medium;
    }
    scanHint.textContent = isHindi ? "कैमरा एक्सेस दें और लेंस को एक उंगली से ढकें।" : "Grant camera access and cover the lens with one finger.";
}

async function setupCamera() {
    mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 640 },
            height: { ideal: 480 }
        },
        audio: false
    });

    video.srcObject = mediaStream;
    await video.play();
}

function stopCamera() {
    if (mediaStream) {
        mediaStream.getTracks().forEach((track) => track.stop());
        mediaStream = null;
    }
}

function getFrameStats() {
    sampleCtx.drawImage(video, 0, 0, sampleCanvas.width, sampleCanvas.height);
    const pixels = sampleCtx.getImageData(0, 0, sampleCanvas.width, sampleCanvas.height).data;

    let totalRed = 0;
    let totalGreen = 0;
    let totalBlue = 0;

    for (let i = 0; i < pixels.length; i += 4) {
        totalRed += pixels[i];
        totalGreen += pixels[i + 1];
        totalBlue += pixels[i + 2];
    }

    const pixelCount = pixels.length / 4;
    const red = totalRed / pixelCount;
    const green = totalGreen / pixelCount;
    const blue = totalBlue / pixelCount;
    const brightness = (red + green + blue) / 3;
    const redDominance = red / Math.max(1, green + blue);
    const fingerDetected = brightness > 25 && red > green * 1.03 && red > blue * 1.08;

    return {
        signal: redDominance * red,
        fingerDetected
    };
}

function average(values) {
    if (values.length === 0) {
        return 0;
    }

    return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function computeRMSSD(intervals) {
    if (intervals.length < 2) {
        return 0;
    }

    let squaredDiffSum = 0;
    for (let i = 1; i < intervals.length; i += 1) {
        const diff = intervals[i] - intervals[i - 1];
        squaredDiffSum += diff * diff;
    }

    return Math.sqrt(squaredDiffSum / (intervals.length - 1));
}

function computeSignalStats(points) {
    if (points.length === 0) {
        return { min: -1, max: 1, stdDev: 0 };
    }

    const values = points.map((point) => point.value);
    const mean = average(values);
    const variance = average(values.map((value) => (value - mean) ** 2));

    return {
        min: Math.min(...values),
        max: Math.max(...values),
        stdDev: Math.sqrt(variance)
    };
}

function drawSignal() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#E32636";
    ctx.lineWidth = 2;
    ctx.beginPath();

    const { min, max } = computeSignalStats(signalPoints);
    const range = Math.max(max - min, 0.001);

    signalPoints.forEach((point, index) => {
        const x = (index / Math.max(signalPoints.length - 1, 1)) * canvas.width;
        const normalizedY = (point.value - min) / range;
        const y = canvas.height - normalizedY * (canvas.height - 18) - 9;

        if (index === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    });

    ctx.stroke();
}

function getFilteredIntervals() {
    return rrIntervals.filter((interval) => interval >= 400 && interval <= 1400);
}

function getLiveBpm(intervals) {
    const recentIntervals = intervals.slice(-5);
    if (recentIntervals.length === 0) {
        return 0;
    }

    return 60000 / average(recentIntervals);
}

function getRecoveryScore(bpm, hrv, quality) {
    const bpmBalance = Math.max(0, 1 - Math.abs(bpm - 72) / 35);
    const hrvBalance = Math.max(0, Math.min(1, (hrv - 12) / 48));
    const qualityBoost = Math.max(0, Math.min(1, quality));
    return Math.round((bpmBalance * 40) + (hrvBalance * 45) + (qualityBoost * 15));
}

function updateStressFeedback(recoveryScore, signalReady = true) {
    if (!stressMeme || !signalReady) {
        if (stressMeme) {
            stressMeme.src = memeSources.medium;
        }
        return;
    }

    if (recoveryScore >= 70) {
        stressMeme.src = memeSources.low;
        coachMessage.textContent = isHindi ? "कमाल है, बिल्कुल कम तनाव। पढ़ाई के लिए यह शानदार समय है।" : "AMAZING NO STRESS STUDY RELAXED THIS IS YOUR BEST MOMENT";
    } else if (recoveryScore >= 40) {
        stressMeme.src = memeSources.medium;
        coachMessage.textContent = isHindi ? "थोड़ा तनाव है, चाहो तो थोड़ी देर पढ़ाई कर सकते हो।" : "Stress is a bit there bro, you can study for a little while if you want!";
    } else {
        stressMeme.src = memeSources.high;
        coachMessage.textContent = isHindi ? "तनाव बहुत ज़्यादा है, पहले हमारी रिकवरी पेज देखो।" : "OMG you're so cooked bro the stress too high but don't worry check our recovery page?";
    }
}

function updateLiveMetrics() {
    const cleanIntervals = getFilteredIntervals();
    pulseCountValue.textContent = String(cleanIntervals.length + (cleanIntervals.length > 0 ? 1 : 0));

    if (cleanIntervals.length < 1) {
        bpmValue.textContent = "--";
        hrvValue.textContent = "--";
        recoveryValue.textContent = "--";
        pulseCountValue.textContent = String(peakTimes.length);
        updateStressFeedback(50, false);
        return;
    }

    const bpm = getLiveBpm(cleanIntervals);
    const hrv = cleanIntervals.length >= 2 ? computeRMSSD(cleanIntervals) : 0;
    const recoveryScore = getRecoveryScore(bpm, hrv, signalQuality);

    bpmValue.textContent = `${Math.round(bpm)}`;
    hrvValue.textContent = cleanIntervals.length >= 2 ? `${hrv.toFixed(1)} ms` : (isHindi ? "मापा जा रहा है..." : "Measuring...");
    recoveryValue.textContent = `${recoveryScore}/100`;

    if (signalQuality < 0.35) {
        coachMessage.textContent = isHindi ? "सिग्नल की गुणवत्ता कमजोर है। कैमरा लेंस को पूरी तरह ढकें और उंगली स्थिर रखें।" : "Signal quality is weak. Cover the camera lens fully and keep your finger steady.";
        updateStressFeedback(recoveryScore, false);
    } else if (cleanIntervals.length < 2) {
        coachMessage.textContent = isHindi ? "पल्स मिल गई है। स्कैन स्थिर होने तक कुछ और धड़कनों के लिए स्थिर रहें।" : "Pulse detected. Hold still for a few more beats so the scan can stabilize.";
        updateStressFeedback(recoveryScore, false);
    } else if (hrv >= 35 && bpm <= 85) {
        updateStressFeedback(recoveryScore, true);
    } else if (bpm >= 95 || hrv < 18) {
        updateStressFeedback(recoveryScore, true);
    } else {
        updateStressFeedback(recoveryScore, true);
    }
}

function maybeDetectPeak() {
    if (signalPoints.length < 9) {
        return;
    }

    const { stdDev } = computeSignalStats(signalPoints.slice(-60));
    const threshold = Math.max(stdDev * 0.42, 0.002);
    const current = signalPoints[signalPoints.length - 3];
    const previous = signalPoints[signalPoints.length - 4];
    const next = signalPoints[signalPoints.length - 2];
    const timeSinceLastPeak = peakTimes.length === 0 ? Infinity : current.time - peakTimes[peakTimes.length - 1];
    const isPeak = current.value > previous.value && current.value > next.value && current.value > threshold;

    if (!isPeak || timeSinceLastPeak < 380) {
        return;
    }

    peakTimes.push(current.time);
    if (peakTimes.length >= 2) {
        const interval = peakTimes[peakTimes.length - 1] - peakTimes[peakTimes.length - 2];
        if (interval >= 400 && interval <= 1400) {
            rrIntervals.push(interval);
            if (rrIntervals.length > 25) {
                rrIntervals.shift();
            }
        }
    }
}

function analyzeFrame() {
    const now = performance.now();
    const frameStats = getFrameStats();

    if (!frameStats.fingerDetected) {
        signalQuality = 0;
        bpmValue.textContent = "--";
        hrvValue.textContent = "--";
        recoveryValue.textContent = "--";
        updateStressFeedback(50, false);
        scanHint.textContent = isHindi ? "उंगली स्पष्ट रूप से नहीं दिख रही। कैमरा और फ्लैश को पूरी तरह ढकें।" : "Finger not detected clearly. Cover the camera and flash fully with one finger.";
        animationFrameId = window.requestAnimationFrame(analyzeFrame);
        return;
    }

    const rawSignal = frameStats.signal;
    rawSamples.push(rawSignal);
    if (rawSamples.length > 120) {
        rawSamples.shift();
    }

    lowPassValue = (lowPassValue * 0.84) + (rawSignal * 0.16);
    baselineValue = (baselineValue * 0.965) + (lowPassValue * 0.035);
    const filteredSignal = lowPassValue - baselineValue;

    signalPoints.push({ time: now, value: filteredSignal });
    if (signalPoints.length > 240) {
        signalPoints.shift();
    }

    const recentStats = computeSignalStats(signalPoints.slice(-90));
    signalQuality = Math.max(0, Math.min(1, recentStats.stdDev / 0.018));

    maybeDetectPeak();
    drawSignal();
    updateLiveMetrics();

    const elapsed = (now - scanStartedAt) / 1000;
    const progress = Math.min((elapsed / 30) * 100, 100);
    progressBar.style.width = `${progress}%`;

    if (signalQuality >= 0.2) {
        scanHint.textContent = isHindi
            ? `स्कैन जारी है... ${Math.ceil(Math.max(0, 30 - elapsed))} सेकंड बचे हैं। लेंस पर दबाव स्थिर रखें।`
            : `Scanning... ${Math.ceil(Math.max(0, 30 - elapsed))} seconds remaining. Keep steady pressure on the lens.`;
    } else {
        scanHint.textContent = isHindi ? "सिग्नल शोर वाला है। उंगली हल्के दबाव से रखें और न हिलें।" : "Signal is noisy. Press your finger gently and avoid moving during the scan.";
    }

    animationFrameId = window.requestAnimationFrame(analyzeFrame);
}

async function finishAndSave() {
    window.cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
    stopButton.disabled = true;
    startButton.disabled = false;
    setStatus("Saved", "saved");

    const cleanIntervals = getFilteredIntervals();
    if (cleanIntervals.length < 2) {
        scanHint.textContent = isHindi ? "पर्याप्त भरोसेमंद पल्स पीक नहीं मिले। उंगली अच्छे से रखें और कम हिलें।" : "Not enough reliable pulse peaks were detected. Try again with stronger finger coverage and less movement.";
        coachMessage.textContent = isHindi ? "बीपीएम और रिकवरी पर भरोसा करने से पहले और साफ़ सिग्नल चाहिए।" : "Calibration needs a cleaner signal before BPM and recovery can be trusted.";
        stopCamera();
        return;
    }

    const baselineBpm = getLiveBpm(cleanIntervals);
    const baselineHrv = computeRMSSD(cleanIntervals);
    const recoveryScore = getRecoveryScore(baselineBpm, baselineHrv, signalQuality);

    const payload = {
        baseline_bpm: Number(baselineBpm.toFixed(1)),
        baseline_hrv: Number(baselineHrv.toFixed(1)),
        recovery_score: recoveryScore,
        scan_seconds: 30,
        pulse_count: cleanIntervals.length + 1,
        rr_intervals: cleanIntervals.map((interval) => Number(interval.toFixed(1)))
    };

    const response = await fetch("/api/calibration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });

    const result = await response.json();
    scanHint.textContent = result.ok
        ? (isHindi ? "कैलिब्रेशन सेव हो गया। अब लॉगिन पेज खोला जा रहा है।" : "Calibration saved. Opening the login page now.")
        : (result.error || (isHindi ? "सेव नहीं हो सका।" : "Saving failed."));

    stopCamera();

    if (!result.ok) {
        return;
    }

    if (recoveryScore < 40) {
        window.alert(isHindi ? "सावधान: आपका तनाव अभी काफी अधिक दिख रहा है। स्टडी से पहले रिकवरी मोड इस्तेमाल करें।" : "Caution: your stress looks high right now. Recovery mode is recommended before a study session.");
    }

    window.setTimeout(() => {
        window.location.href = "/login";
    }, 900);
}

async function startScan() {
    try {
        resetMetrics();
        await setupCamera();
        setStatus(isHindi ? "स्कैन हो रहा है" : "Scanning", "scanning");
        scanHint.textContent = isHindi ? "सिग्नल मिल गया। स्थिर रहें और उंगली को लेंस पर पूरा रखें।" : "Signal captured. Hold steady and keep your fingertip fully covering the lens.";
        startButton.disabled = true;
        stopButton.disabled = false;
        scanStartedAt = performance.now();
        analyzeFrame();
        scanTimeoutId = window.setTimeout(finishAndSave, 30000);
    } catch (error) {
        setStatus(isHindi ? "प्रतीक्षा" : "Waiting", "idle");
        scanHint.textContent = isHindi ? "कैमरा अनुमति असफल रही। समर्थित मोबाइल ब्राउज़र का उपयोग करें और कैमरा अनुमति दें।" : "Camera permission failed. Use a supported mobile browser and allow camera access.";
        coachMessage.textContent = error.message;
    }
}

function stopScan() {
    if (scanTimeoutId) {
        window.clearTimeout(scanTimeoutId);
    }
    if (animationFrameId) {
        window.cancelAnimationFrame(animationFrameId);
    }

    stopCamera();
    setStatus(isHindi ? "प्रतीक्षा" : "Waiting", "idle");
    scanHint.textContent = isHindi ? "स्कैन रोका गया। तैयार होने पर फिर शुरू करें।" : "Scan stopped. Start again when you are ready.";
    coachMessage.textContent = isHindi ? "सफल कैलिब्रेशन आपकी व्यक्तिगत फोकस बेसलाइन बनती है।" : "A successful calibration becomes the student's personal focus baseline.";
    updateStressFeedback(50, false);
    startButton.disabled = false;
    stopButton.disabled = true;
}

startButton?.addEventListener("click", startScan);
stopButton?.addEventListener("click", stopScan);
