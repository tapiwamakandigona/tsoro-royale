/**
 * Tsoro Royale — UI layer. Canvas board, tap-to-sow, animation driven by
 * engine MoveSteps. No frameworks, no deps.
 */
import { newGame, legalMoves, applyMove, serialize, deserialize, ownRows, } from "./engine.js";
import { chooseMove } from "./ai.js";
import { generateDaily, utcDateStr, isSolution, shareText, dailyRecord, recordAttempt, } from "./puzzle.js";
// ---------------------------------------------------------------------------
// DOM
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const screens = { menu: $("menu"), game: $("game"), about: $("about") };
const canvas = $("board");
const ctx = canvas.getContext("2d");
const statusEl = $("status");
const seedsYouEl = $("seedsYou");
const seedsOppEl = $("seedsOpp");
const pillYou = $("pillYou");
const pillOpp = $("pillOpp");
const oppNameEl = $("oppName");
const dirOverlay = $("dirOverlay");
const resultOverlay = $("resultOverlay");
const puzzleOverlay = $("puzzleOverlay");
const linkOverlay = $("linkOverlay");
function show(name) {
    for (const [k, el] of Object.entries(screens))
        el.classList.toggle("active", k === name);
    if (name === "game")
        requestAnimationFrame(resize);
}
let S = null;
function boot(mode, st, perspective, puzzle) {
    S = {
        state: st,
        displayed: st.board.map((r) => r.slice()),
        mode,
        human: perspective,
        difficulty: "medium",
        busy: false,
        pendingMove: null,
        perspective,
        puzzle,
        locked: false,
    };
    resultOverlay.classList.remove("show");
    dirOverlay.classList.remove("show");
    puzzleOverlay.classList.remove("show");
    linkOverlay.classList.remove("show");
    oppNameEl.textContent =
        mode === "ai" ? "AI" : mode === "puzzle" ? "Puzzle" : mode === "pvp" ? "Rival" : "Rival";
    show("game");
    requestAnimationFrame(resize);
    updateHud();
    setStatus(turnText());
    draw();
}
function startGame(mode) {
    boot(mode, newGame({ cols: 7, seedsPerHole: 2 }), 0, null);
}
let puzzleAttempts = 0;
function startDaily() {
    const pz = generateDaily(utcDateStr());
    const rec = dailyRecord(pz.dateStr);
    puzzleAttempts = rec.attemptsToday;
    boot("puzzle", pz.state, pz.state.turn, pz);
}
function startPvpNew() {
    boot("pvp", newGame({ cols: 7, seedsPerHole: 2 }), 0, null);
}
function startPvpFromLink(st) {
    boot("pvp", st, st.turn, null);
}
function turnText() {
    if (!S)
        return "";
    const s = S.state;
    if (s.winner !== null)
        return "";
    if (S.mode === "ai") {
        return s.turn === S.human ? "Your move — tap one of your holes." : "AI is thinking…";
    }
    if (S.mode === "puzzle") {
        return `Find the raid — <b>${S.puzzle?.bestCapture ?? "?"}</b> seeds are on the table.`;
    }
    if (S.mode === "pvp") {
        if (S.locked)
            return "Move made — send the link to your rival.";
        return s.turn === S.human ? "Your move — tap one of your holes." : "Rival's move.";
    }
    return s.turn === 0 ? "Bottom player's move." : "Top player's move.";
}
function setStatus(html) { statusEl.innerHTML = html; }
function updateHud() {
    if (!S)
        return;
    const s = S.state;
    const seedsOf = (p) => {
        const [o, i] = ownRows(p);
        let t = 0;
        for (let c = 0; c < s.cols; c++)
            t += S.displayed[o][c] + S.displayed[i][c];
        return t;
    };
    const me = S.perspective, opp = (1 - me);
    seedsYouEl.textContent = String(seedsOf(me));
    seedsOppEl.textContent = String(seedsOf(opp));
    pillYou.classList.toggle("active", s.winner === null && s.turn === me);
    pillOpp.classList.toggle("active", s.winner === null && s.turn === opp);
}
// ---------------------------------------------------------------------------
// Board geometry
// ---------------------------------------------------------------------------
/** Display rows top→bottom from the current perspective (own rows at bottom). */
function dispRows() {
    return (S?.perspective ?? 0) === 0 ? [3, 2, 1, 0] : [0, 1, 2, 3];
}
/** Mirror columns for player B so their ring runs visually like player A's. */
function dispCol(c) {
    const cols = S?.state.cols ?? 7;
    return (S?.perspective ?? 0) === 0 ? c : cols - 1 - c;
}
let geo = null;
function resize() {
    const wrap = canvas.parentElement;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const availW = wrap.clientWidth - 8;
    const availH = wrap.clientHeight - 8;
    // board aspect: 7 cols x 4 rows plus margins; favor width on portrait
    const cols = S?.state.cols ?? 7;
    const aspect = (cols + 0.9) / (4 + 1.15);
    let w = availW, h = w / aspect;
    if (h > availH) {
        h = availH;
        w = h * aspect;
    }
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const margin = w * 0.045;
    const bw = w - margin * 2, bh = h - margin * 2;
    const cellW = bw / cols;
    const rowGapExtra = bh * 0.045; // extra gap between the two players' halves
    const cellH = (bh - rowGapExtra) / 4;
    const pitR = Math.min(cellW, cellH) * 0.36;
    geo = {
        x: margin, y: margin, w: bw, h: bh, pitR, cellW, cellH,
        pitCenter(row, col) {
            const dispIdx = dispRows().indexOf(row);
            const gap = dispIdx >= 2 ? rowGapExtra : 0;
            return [
                margin + dispCol(col) * cellW + cellW / 2,
                margin + dispIdx * cellH + cellH / 2 + gap,
            ];
        },
    };
    draw();
}
window.addEventListener("resize", resize);
// deterministic stone scatter
function stoneOffsets(row, col, n, r) {
    const out = [];
    let a = (row * 31 + col * 17 + 7) >>> 0;
    const rnd = () => {
        a = (a * 1664525 + 1013904223) >>> 0;
        return a / 4294967296;
    };
    for (let i = 0; i < n; i++) {
        const ang = rnd() * Math.PI * 2;
        const rad = Math.sqrt(rnd()) * r * 0.52;
        out.push([Math.cos(ang) * rad, Math.sin(ang) * rad, r * (0.16 + rnd() * 0.07)]);
    }
    return out;
}
let highlight = [];
let flashPits = new Map(); // "r,c" -> until timestamp
let lastLanding = null;
function draw() {
    if (!geo)
        return;
    const g = geo;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);
    // board slab
    const grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, "#9c6a34");
    grd.addColorStop(0.5, "#7d5127");
    grd.addColorStop(1, "#5f3c1c");
    roundRect(ctx, 2, 2, w - 4, h - 4, Math.min(w, h) * 0.06);
    ctx.fillStyle = grd;
    ctx.fill();
    // slab edge
    ctx.strokeStyle = "#00000055";
    ctx.lineWidth = 2;
    ctx.stroke();
    // wood grain
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = "#000";
    for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        const yy = (h / 10) * (i + 0.5) + Math.sin(i * 2.4) * 3;
        ctx.moveTo(6, yy);
        ctx.bezierCurveTo(w * 0.3, yy + 5, w * 0.6, yy - 5, w - 6, yy + 2);
        ctx.stroke();
    }
    ctx.restore();
    // center divider (between the two players' halves)
    const midY = (g.pitCenter(2, 0)[1] + g.pitCenter(1, 0)[1]) / 2;
    ctx.strokeStyle = "#00000040";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(g.x * 1.4, midY);
    ctx.lineTo(w - g.x * 1.4, midY);
    ctx.stroke();
    const now = performance.now();
    const cols = S?.state.cols ?? 7;
    for (const row of dispRows()) {
        for (let c = 0; c < cols; c++) {
            const [px, py] = g.pitCenter(row, c);
            const isHl = highlight.some(([r2, c2]) => r2 === row && c2 === c);
            const flashUntil = flashPits.get(`${row},${c}`) ?? 0;
            const flashing = flashUntil > now;
            // pit
            const pitGrd = ctx.createRadialGradient(px, py - g.pitR * 0.35, g.pitR * 0.2, px, py, g.pitR * 1.15);
            pitGrd.addColorStop(0, "#3a2410");
            pitGrd.addColorStop(1, "#553516");
            ctx.beginPath();
            ctx.ellipse(px, py, g.pitR, g.pitR * 0.82, 0, 0, Math.PI * 2);
            ctx.fillStyle = pitGrd;
            ctx.fill();
            ctx.strokeStyle = flashing ? "#e05252" : isHl ? "#ffab4d" : "#00000066";
            ctx.lineWidth = flashing || isHl ? 2.5 : 1.5;
            ctx.stroke();
            if (isHl) {
                ctx.save();
                ctx.globalAlpha = 0.5 + 0.5 * Math.sin(now / 220);
                ctx.beginPath();
                ctx.ellipse(px, py, g.pitR * 1.14, g.pitR * 0.94, 0, 0, Math.PI * 2);
                ctx.strokeStyle = "#ffab4d";
                ctx.lineWidth = 1.6;
                ctx.stroke();
                ctx.restore();
            }
            // stones
            const n = S ? S.displayed[row][c] : 0;
            const drawN = Math.min(n, 14);
            const stones = stoneOffsets(row, c, drawN, g.pitR);
            for (let i = 0; i < drawN; i++) {
                const [ox, oy, sr] = stones[i];
                const sx = px + ox, sy = py + oy * 0.8;
                const sg = ctx.createRadialGradient(sx - sr * 0.35, sy - sr * 0.4, sr * 0.15, sx, sy, sr);
                const isMine = (S?.perspective ?? 0) === 0 ? row <= 1 : row >= 2;
                sg.addColorStop(0, isMine ? "#ffd9a3" : "#e8e2d6");
                sg.addColorStop(1, isMine ? "#c07a2e" : "#8f887b");
                ctx.beginPath();
                ctx.arc(sx, sy, sr, 0, Math.PI * 2);
                ctx.fillStyle = sg;
                ctx.fill();
                ctx.strokeStyle = "#00000038";
                ctx.lineWidth = 0.8;
                ctx.stroke();
            }
            // count label
            if (n > 0) {
                ctx.font = `700 ${Math.max(11, g.pitR * 0.52)}px ${getComputedStyle(document.body).fontFamily}`;
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                const ly = py + g.pitR * 1.18;
                ctx.fillStyle = "#00000088";
                ctx.beginPath();
                ctx.ellipse(px, ly, g.pitR * 0.42, g.pitR * 0.33, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = "#f5e9d7";
                ctx.fillText(String(n), px, ly + 0.5);
            }
            // landing marker
            if (lastLanding && lastLanding[0] === row && lastLanding[1] === c) {
                ctx.save();
                ctx.globalAlpha = 0.9;
                ctx.beginPath();
                ctx.ellipse(px, py, g.pitR * 0.28, g.pitR * 0.22, 0, 0, Math.PI * 2);
                ctx.fillStyle = "#ffab4d";
                ctx.fill();
                ctx.restore();
            }
        }
    }
    if (highlight.length || flashPits.size || lastLanding)
        requestAnimationFrame(draw);
}
function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
}
// ---------------------------------------------------------------------------
// Interaction
// ---------------------------------------------------------------------------
function refreshHighlights() {
    if (!S || S.busy || S.state.winner !== null) {
        highlight = [];
        draw();
        return;
    }
    const s = S.state;
    const humanTurn = S.mode === "pass" ? true :
        S.mode === "pvp" ? (!S.locked && s.turn === S.human) :
            s.turn === S.human;
    if (!humanTurn) {
        highlight = [];
        draw();
        return;
    }
    const seen = new Set();
    highlight = [];
    for (const m of legalMoves(s)) {
        const key = `${m.row},${m.col}`;
        if (!seen.has(key)) {
            seen.add(key);
            highlight.push([m.row, m.col]);
        }
    }
    draw();
}
canvas.addEventListener("pointerdown", (ev) => {
    if (!S || !geo || S.busy || S.state.winner !== null)
        return;
    const s = S.state;
    const humanTurn = S.mode === "pass" ? true :
        S.mode === "pvp" ? (!S.locked && s.turn === S.human) :
            s.turn === S.human;
    if (!humanTurn)
        return;
    const rect = canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left, y = ev.clientY - rect.top;
    for (const row of dispRows()) {
        for (let c = 0; c < s.cols; c++) {
            const [px, py] = geo.pitCenter(row, c);
            const dx = x - px, dy = y - py;
            if ((dx * dx) / (geo.pitR * 1.35) ** 2 + (dy * dy) / (geo.pitR * 1.15) ** 2 <= 1) {
                onPitTap(row, c);
                return;
            }
        }
    }
});
function onPitTap(row, col) {
    if (!S)
        return;
    const s = S.state;
    const legal = legalMoves(s).filter((m) => m.row === row && m.col === col);
    if (legal.length === 0)
        return;
    if (s.directions[s.turn] === null) {
        S.pendingMove = { row, col };
        dirOverlay.classList.add("show");
        return;
    }
    void playMove({ row, col });
}
$("dirCW").addEventListener("click", () => pickDirection(-1));
$("dirACW").addEventListener("click", () => pickDirection(1));
function pickDirection(d) {
    if (!S || !S.pendingMove) {
        dirOverlay.classList.remove("show");
        return;
    }
    const m = { ...S.pendingMove, direction: d };
    S.pendingMove = null;
    dirOverlay.classList.remove("show");
    void playMove(m);
}
// ---------------------------------------------------------------------------
// Move choreography
// ---------------------------------------------------------------------------
const STEP_MS = 105;
async function playMove(move) {
    if (!S)
        return;
    const mover = S.state.turn;
    const res = applyMove(S.state, move);
    S.busy = true;
    highlight = [];
    setStatus(turnText());
    // animate steps against displayed board
    for (const st of res.steps) {
        await animateStep(st);
    }
    // snap displayed to truth
    S.state = res.state;
    S.displayed = res.state.board.map((r) => r.slice());
    lastLanding = null;
    S.busy = false;
    updateHud();
    draw();
    if (res.captured > 0) {
        setStatus(`Raid! <b>${res.captured}</b> seeds captured.`);
        await sleep(650);
    }
    if (S.mode === "puzzle" && S.puzzle && mover === S.human) {
        const solved = isSolution(S.puzzle, move);
        recordAttempt(S.puzzle.dateStr, solved);
        puzzleAttempts++;
        if (solved) {
            showPuzzleResult(true);
        }
        else {
            setStatus(`<b>${res.captured}</b> seeds — the best raid takes <b>${S.puzzle.bestCapture}</b>. Again!`);
            await sleep(1400);
            // reset the board to the puzzle position for another try
            S.state = S.puzzle.state;
            S.displayed = S.state.board.map((r) => r.slice());
            updateHud();
            draw();
            setStatus(turnText());
            refreshHighlights();
        }
        return;
    }
    if (S.state.winner !== null) {
        onGameEnd();
        return;
    }
    if (S.mode === "pvp" && mover === S.human) {
        S.locked = true;
        showLinkOverlay();
        setStatus(turnText());
        return;
    }
    setStatus(turnText());
    refreshHighlights();
    if (S.mode === "ai" && S.state.turn !== S.human) {
        await sleep(420);
        const aiMove = chooseMove(S.state, S.difficulty, S.state.moveCount + 99);
        await playMove(aiMove);
    }
}
function animateStep(st) {
    return new Promise((resolve) => {
        if (!S) {
            resolve();
            return;
        }
        const d = S.displayed;
        switch (st.kind) {
            case "lift":
                d[st.row][st.col] = 0;
                draw();
                setTimeout(resolve, STEP_MS * 1.4);
                return;
            case "drop":
                d[st.row][st.col]++;
                lastLanding = [st.row, st.col];
                draw();
                setTimeout(resolve, STEP_MS);
                return;
            case "capture":
                flashPits.set(`${st.row},${st.col}`, performance.now() + 500);
                d[st.row][st.col] = 0;
                draw();
                setTimeout(resolve, STEP_MS * 3);
                return;
            case "end":
                draw();
                setTimeout(resolve, STEP_MS);
                return;
        }
    });
}
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
function onGameEnd() {
    if (!S)
        return;
    const winner = S.state.winner;
    const youWon = S.mode === "pass" ? null : winner === S.perspective;
    $("resEmoji").textContent = youWon === null ? "🏆" : youWon ? "🏆" : "🪦";
    $("resTitle").textContent =
        youWon === null ? (winner === 0 ? "Bottom player wins" : "Top player wins")
            : youWon ? "Victory" : "Defeat";
    $("resBody").textContent =
        youWon === null ? "Every seed captured. A clean rout."
            : youWon ? "You starved your rival's rows. The elders would approve."
                : "Your rows ran dry. Study the raid that broke you and go again.";
    resultOverlay.classList.add("show");
    setStatus("");
    updateHud();
}
// ---------------------------------------------------------------------------
// Daily puzzle result
// ---------------------------------------------------------------------------
const SITE_URL = "https://tapiwamakandigona.github.io/tsoro-royale/";
function showPuzzleResult(solved) {
    if (!S?.puzzle)
        return;
    const rec = dailyRecord(S.puzzle.dateStr);
    $("pzTitle").textContent = solved
        ? (puzzleAttempts === 1 ? "First-try raid!" : "Raid found!")
        : "Puzzle";
    $("pzBody").innerHTML =
        `You found the <b>${S.puzzle.bestCapture}-seed</b> raid in <b>${puzzleAttempts}</b> ` +
            `${puzzleAttempts === 1 ? "try" : "tries"}.<br/>Days solved: <b>${rec.solvedDays}</b> 🪨` +
            `<br/><span class="muted">Streaks here freeze — they never reset.</span>`;
    puzzleOverlay.classList.add("show");
    setStatus("");
}
$("btnPzShare").addEventListener("click", async () => {
    if (!S?.puzzle)
        return;
    const txt = shareText(S.puzzle, puzzleAttempts, true, SITE_URL);
    try {
        if (navigator.share) {
            await navigator.share({ text: txt });
            return;
        }
    }
    catch { /* fall through to clipboard */ }
    try {
        await navigator.clipboard.writeText(txt);
        $("btnPzShare").textContent = "Copied!";
        setTimeout(() => { $("btnPzShare").textContent = "Share"; }, 1600);
    }
    catch { /* ignore */ }
});
$("btnPzMenu").addEventListener("click", () => { puzzleOverlay.classList.remove("show"); show("menu"); refreshDailyChip(); });
function refreshDailyChip() {
    const rec = dailyRecord(utcDateStr());
    const chip = $("dailyChip");
    chip.textContent = rec.solvedToday
        ? `✓ solved · ${rec.solvedDays} days`
        : rec.solvedDays > 0 ? `${rec.solvedDays} days solved` : "";
}
// ---------------------------------------------------------------------------
// PvP link overlay
// ---------------------------------------------------------------------------
function pvpLink() {
    if (!S)
        return SITE_URL;
    return `${SITE_URL}#g=${encodeURIComponent(serialize(S.state))}`;
}
function showLinkOverlay() {
    $("linkBody").textContent = S && S.state.winner !== null
        ? "Final position — send it so your rival sees the defeat."
        : "Your move is in. Send this link — your rival taps it and plays their reply.";
    linkOverlay.classList.add("show");
}
$("btnCopyLink").addEventListener("click", async () => {
    const url = pvpLink();
    try {
        if (navigator.share) {
            await navigator.share({ title: "Tsoro Royale — your move", url });
            return;
        }
    }
    catch { /* fall through */ }
    try {
        await navigator.clipboard.writeText(url);
        $("btnCopyLink").textContent = "Copied!";
        setTimeout(() => { $("btnCopyLink").textContent = "Copy link"; }, 1600);
    }
    catch { /* ignore */ }
});
$("btnLinkMenu").addEventListener("click", () => { linkOverlay.classList.remove("show"); show("menu"); });
function tryLoadFromHash() {
    const m = location.hash.match(/#g=([^&]+)/);
    if (!m)
        return false;
    try {
        const st = deserialize(decodeURIComponent(m[1]));
        history.replaceState(null, "", location.pathname + location.search);
        if (st.winner !== null) {
            startPvpFromLink(st);
            onGameEnd();
        }
        else {
            startPvpFromLink(st);
        }
        return true;
    }
    catch {
        return false;
    }
}
// ---------------------------------------------------------------------------
// Buttons / navigation
// ---------------------------------------------------------------------------
$("btnPlayAI").addEventListener("click", () => startGame("ai"));
$("btnDaily").addEventListener("click", () => startDaily());
$("btnPvp").addEventListener("click", () => startPvpNew());
$("btnPassPlay").addEventListener("click", () => startGame("pass"));
$("btnAbout").addEventListener("click", () => show("about"));
$("btnBack").addEventListener("click", () => show("menu"));
$("btnHome").addEventListener("click", () => show("menu"));
$("btnRestart").addEventListener("click", () => { if (S)
    startGame(S.mode); });
$("btnMenu2").addEventListener("click", () => show("menu"));
$("btnAgain").addEventListener("click", () => { if (S)
    startGame(S.mode); });
// periodic highlight refresh (pulse)
setInterval(() => { if (S && !S.busy)
    refreshHighlights(); }, 900);
// PWA install hint + service worker
if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch(() => { });
    });
}
let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const hint = $("installHint");
    hint.innerHTML = `<a href="#" id="installLink">Install the app</a> — Android &amp; Windows`;
    document.getElementById("installLink")?.addEventListener("click", (ev) => {
        ev.preventDefault();
        deferredPrompt?.prompt?.();
    });
});
// initial
if (!tryLoadFromHash())
    show("menu");
refreshDailyChip();
window.addEventListener("hashchange", () => { tryLoadFromHash(); });
