const KEY = 'silent_frequency_settings_v1';

export const settings = {
  lang: 'en',
  reduceFlashing: true,   // ON by default for safety
  reduceGore: false,
  brightness: 1.4,
  ripple: 1.0,
  sens: 1.0,
  sensY: 0.7,             // vertical look, as a share of the horizontal speed
  invertY: false,
  subSize: 'M',
  holdE: false,           // accessibility: hold E instead of dragging the mouse
  dragMode: 'toggle',     // 'toggle': click to grab, click to let go (touchpads). 'hold': keep the button down
  howto: true,            // the "How to play" cards; off = only the small tips
  graphics: 'low',        // 'high' adds bloom, ambient occlusion and more particles
};

export function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s) Object.assign(settings, s);
    settings.brightness = Math.min(2.2, Math.max(1.3, settings.brightness));   // slider range
  } catch (e) { /* storage may be unavailable */ }
}

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
}

export const SUB_SIZES = { S: '17px', M: '22px', L: '28px', XL: '36px' };
