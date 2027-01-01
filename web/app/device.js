// The parts of the checks that need a real browser or phone: the store on the device, the face and voice models,
// and the camera sheet. Face and voice work only where scripts/get-models.sh has put the models in web/models/.
import * as kit from '../vendor/security-kit/index.js';
import { createSecurity } from './security.js';

const at = (path) => new URL(`../models/${path}`, import.meta.url).href;

const models = {
  async available() {
    try { return (await fetch(at('manifest.json'))).ok; } catch { return false; }
  },
  async load({ vault, authorise, screen }) {
    if (!(await this.available())) return null;
    const vision = await import(at('lib/vision_bundle.js'));
    const faceapi = await import(at('lib/face-api.esm.js'));
    const detect = await kit.mediapipeDetector({ vision, wasmPath: at('vision'), modelPath: at('face_landmarker.task') });
    const embed = await kit.faceapiEmbedder({ faceapi, modelPath: at('face-api') });
    const print = kit.voiceEmbedder(await (await fetch(at('voice-model.bin'))).arrayBuffer());
    return {
      face: kit.createFaceCheck({ vault, detect, embed, authorise, frames: screen.frames() }),
      voice: kit.createVoiceCheck({ vault, authorise, embed: print, record: screen.record(kit.microphone()), onPrompt: screen.say }),
    };
  },
};

/** A sheet over the app while the camera or microphone is on. It is outside the screen tree, so a redraw leaves it. */
function captureSheet() {
  let box = null;
  let video = null;
  let words = null;
  let stop = null;
  const close = () => {
    stop?.abort();
    box?.remove();
    box = video = words = stop = null;
  };
  const open = () => {
    if (box) return;
    stop = new AbortController();
    box = document.createElement('div');
    box.className = 'capture';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Face or voice check');
    video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.hidden = true;
    words = document.createElement('p');
    words.setAttribute('aria-live', 'assertive');
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', () => { stop.abort(); box.hidden = true; });
    box.append(video, words, cancel);
    document.body.append(box);
  };
  return {
    close,
    say(text) { open(); words.textContent = text; },
    frames: () => async function* frames({ signal } = {}) {
      open();
      video.hidden = false;
      const both = new AbortController();
      const halt = () => both.abort();
      for (const s of [signal, stop.signal]) { if (s?.aborted) halt(); s?.addEventListener('abort', halt, { once: true }); }
      yield* kit.cameraFrames(video)({ signal: both.signal });
    },
    record: (microphone) => async (options) => {
      open();
      const stopped = () => Object.assign(new Error('Cancelled'), { name: 'NotAllowedError' });
      // Cancel pressed between two recordings: do not start the next one.
      if (stop.signal.aborted) throw stopped();
      const cancelled = new Promise((_, reject) => stop.signal.addEventListener('abort', () => reject(stopped()), { once: true }));
      return Promise.race([microphone(options), cancelled]);
    },
  };
}

function store() {
  try { return globalThis.indexedDB ? kit.indexedDbStore('ihcm-security') : kit.memoryStore(); } catch { return kit.memoryStore(); }
}

export function deviceSecurity() {
  const keys = store();
  const vault = kit.createVault({ store: keys });
  vault.purge().catch(() => {});
  return createSecurity({ keys, vault, models, screen: captureSheet() });
}
