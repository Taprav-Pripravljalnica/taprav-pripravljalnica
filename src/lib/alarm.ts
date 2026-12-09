"use client";

/** Kratek zvočni signal + vibracija (timer, konec čakanja). */
export function alarm() {
  navigator.vibrate?.([400, 200, 400, 200, 400]);
  try {
    const ctx = new AudioContext();
    [0, 0.35, 0.7].forEach((zamik) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      o.connect(g);
      g.connect(ctx.destination);
      g.gain.setValueAtTime(0.4, ctx.currentTime + zamik);
      o.start(ctx.currentTime + zamik);
      o.stop(ctx.currentTime + zamik + 0.25);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch {
    /* brez zvoka */
  }
}
