"use client";

let ctx: AudioContext | null = null;

/** Telefon dovoli zvok šele po dotiku zaslona: ob vsakem dotiku ga pripravimo za poznejši alarm. */
function pripraviZvok() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== "running") void ctx.resume();
  } catch {
    /* brez zvoka */
  }
}
if (typeof window !== "undefined") window.addEventListener("pointerdown", pripraviZvok, true);

/** Kratek tresljaj ob potrjenem pritisku: v hrupu in z rokavicami se čuti, da je pritisk prijel. iPhone vibracije ne podpira. */
export function odziv() {
  navigator.vibrate?.(30);
}

/** Zvočni signal + vibracija (timer, konec čakanja). */
export function alarm() {
  navigator.vibrate?.([400, 200, 400, 200, 400]);
  pripraviZvok();
  if (!ctx) return;
  for (const zamik of [0, 0.35, 0.7, 1.4, 1.75, 2.1]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square"; // glasnejši in bolj slišen v kuhinji kot sinus
    o.frequency.value = 880;
    o.connect(g);
    g.connect(ctx.destination);
    g.gain.value = 0.6;
    o.start(ctx.currentTime + zamik);
    o.stop(ctx.currentTime + zamik + 0.25);
  }
}
