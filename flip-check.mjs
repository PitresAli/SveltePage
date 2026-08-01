function smoothstep(t) {
    const c = Math.min(1, Math.max(0, t));
    return c * c * (3 - 2 * c);
}

// replicate textAlphas from the page
function textAlphas(b, dbdt, p, W, H) {
    const ab = Math.abs(b);
    if (ab < H) return [0, 1];
    if (ab > H + W) return [1, 0];
    const entering = dbdt * b < 0;
    const q = entering ? (H + W - ab) / W : (ab - H) / W;
    const sw = smoothstep((1.24 * q - p) / 0.24);
    return entering ? [1 - sw, sw] : [sw, 1 - sw];
}

const W = 8, H = 30;
let bad = 0;
let sums = new Set();
// alpha invariant + boundary continuity
for (let b = -50; b <= 50; b += 0.5) {
    for (const dbdt of [1, -1]) {
        for (let L = 2; L <= 3; L++) {
            for (let i = 0; i < L; i++) {
                const p = L > 1 ? i / (L - 1) : 0.5;
                const [aT, aU] = textAlphas(b, dbdt, p, W, H);
                const sum = Math.round((aT + aU) * 1000) / 1000;
                sums.add(sum);
                if (Math.abs(aT + aU - 1) > 1e-9) { bad++; if (bad < 5) console.log('SUM BAD', b, dbdt, p, aT, aU); }
            }
        }
    }
}
console.log('unique alpha sums:', [...sums].join(','));
console.log('sum violations:', bad);

// continuity at zone boundaries: at b=H+W and b=H the alphas must match across sweep states
for (const p of [0, 0.5, 1]) {
    const inStart = textAlphas(H + W, -1, p, W, H);   // entering, q=0 -> tangent
    const outEnd = textAlphas(H + W, 1, p, W, H);     // exiting, q=1 -> tangent
    const inEnd = textAlphas(H, -1, p, W, H);         // entering, q=1 -> upright
    const outStart = textAlphas(H, 1, p, W, H);       // exiting, q=0 -> upright
    console.log(`p=${p} boundary H+W: enter=${inStart} exit=${outEnd} | boundary H: enter=${inEnd} exit=${outStart}`);
}

// upright geometry with PROPORTIONAL advances: sentence at bottom (a=180)
// must read left-to-right with upright glyphs, chars on the ring radius
const r = 45.5, s = 5, spacing = 0.87;
const adv = [24, 42, 60, 28, 27, 44, 50, 33]; // px advances at font 48px for "linkedin"
const sum = adv.reduce((x, y) => x + y, 0);
const radPerPx = spacing / (r * s);
const a = 180;
let prevX = -Infinity, ok = true;
let cum = 0;
for (let i = 0; i < adv.length; i++) {
    const center = cum + adv[i] / 2;
    const off = (center - sum / 2) * radPerPx;
    const phi = a + (off * 180) / Math.PI;
    const phiU = 2 * a - phi;
    const xU = (50 + r * Math.sin((phiU * Math.PI) / 180)) * s;
    const yU = (50 - r * Math.cos((phiU * Math.PI) / 180)) * s;
    const rotU = ((phiU + 180) % 360 + 360) % 360;
    const rad = Math.hypot(xU / s - 50, yU / s - 50);
    if (xU <= prevX || Math.abs(rad - r) > 1e-6) ok = false;
    prevX = xU;
    console.log(`i=${i} x=${xU.toFixed(1)} rot=${rotU.toFixed(1)} radius=${rad.toFixed(2)}`);
    cum += adv[i];
}
console.log('proportional upright reads L->R on-ring:', ok);
console.log('arc span deg:', ((sum * radPerPx) * 180 / Math.PI).toFixed(1));

// non-uniform advances => non-uniform angular steps (proportional spacing)
const step = [];
let c2 = 0;
for (let i = 0; i < adv.length; i++) { const cc = c2 + adv[i] / 2; c2 += adv[i]; step.push(((adv[i] / (r * s)) * 180 / Math.PI).toFixed(1)); }
console.log('per-char angular steps (deg):', step.join(','));

// sweep front direction: entering, front sweeps left-to-right => at q=0.5, p=0 should be upright, p=1 tangent
console.log('mid-sweep entering p=0 (upright? expect aU=1):', textAlphas(H + W / 2, -1, 0, W, H));
console.log('mid-sweep entering p=1 (tangent? expect aT=1):', textAlphas(H + W / 2, -1, 1, W, H));
