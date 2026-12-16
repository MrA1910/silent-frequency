// Vibration bus: any system can emit {pos, strength, source}; entities subscribe. Screen ripples are separate.
export class VibrationBus {
  constructor() { this.subs = new Set(); }
  subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  emit(e) { for (const fn of this.subs) fn(e); }
  clear() { this.subs.clear(); }
}
