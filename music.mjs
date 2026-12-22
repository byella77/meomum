// Original instrumental music. Playback is only unlocked by a user gesture.
export const TRACKS = Object.freeze([
  { id: 'stillness', title: '말씀 앞에', file: 'stillness.mp3' },
  { id: 'grace', title: '은혜의 자리', file: 'grace.mp3' },
  { id: 'rest', title: '평안의 쉼', file: 'rest.mp3' },
]);
export function trackForDay(day) {
  const n = Date.parse(String(day) + 'T00:00:00Z') / 86400000;
  return TRACKS[Number.isFinite(n) ? ((Math.floor(n) % TRACKS.length) + TRACKS.length) % TRACKS.length : 0];
}

export function createMusicController({
  contextFactory, fetchAudio, storage, onChange = () => {},
}) {
  const read = (key, fallback) => {
    try { return storage?.getItem(key) ?? fallback; } catch { return fallback; }
  };
  const write = (key, value) => { try { storage?.setItem(key, String(value)); } catch {} };
  const clamp = n => Number.isFinite(Number(n)) ? Math.max(0, Math.min(100, Number(n))) : 20;
  let enabled = read('meomum-music-enabled', 'true') !== 'false';
  let volume = clamp(read('meomum-music-volume', '20'));
  let status = 'idle', error = '', track = null;
  let context = null, source = null, gain = null, generation = 0;
  let decoded = null, decodedId = null;
  const state = () => ({ enabled, volume, status, track, error });
  const announce = () => onChange(state());
  function fadeOut() {
    if (!source || !gain || !context) return;
    const oldSource = source, oldGain = gain, now = context.currentTime;
    source = gain = null;
    // Retire the previous loop safely, even if another play is requested during the fade.
    try {
      oldGain.gain.cancelScheduledValues(now);
      oldGain.gain.setTargetAtTime(0, now, .09);
      oldSource.stop(now + .45);
    } catch {}
    oldSource.onended = () => { try { oldSource.disconnect(); oldGain.disconnect(); } catch {} };
  }
  function finish() {
    ++generation;
    fadeOut();
    status = 'idle'; error = ''; track = null; announce();
  }
  async function begin(day) {
    if (!enabled) return false;
    // Do not restart the song when moving between meditation steps or pages.
    if (status === 'playing' || status === 'loading') return true;
    const token = ++generation;
    track = trackForDay(day);
    status = 'loading'; error = ''; announce();
    try {
      if (!context || context.state === 'closed') {
        context = contextFactory();
        decoded = null; decodedId = null;
      }
      // Crucial for iOS: resume inside the click, before any asynchronous network work.
      await context.resume();
      if (token !== generation) return false;
      const id = track.id;
      let buffer = decodedId === id ? decoded : null;
      if (!buffer) {
        const bytes = await fetchAudio(track.file);
        if (token !== generation) return false;
        buffer = await context.decodeAudioData(bytes);
        if (token !== generation) return false;
        decoded = buffer; decodedId = id;
      }
      if (token !== generation) return false;
      const nextSource = context.createBufferSource();
      const nextGain = context.createGain();
      nextSource.buffer = buffer;
      nextSource.loop = true;
      nextSource.connect(nextGain);
      nextGain.connect(context.destination);
      const t = context.currentTime;
      nextGain.gain.setValueAtTime(0, t);
      nextGain.gain.setTargetAtTime(volume / 100, t, .18);
      source = nextSource; gain = nextGain; nextSource.start();
      status = 'playing'; announce();
      return true;
    } catch {
      if (token !== generation) return false;
      fadeOut();
      status = 'error'; error = '음악을 재생하지 못했어요. 음표 버튼을 한 번 더 눌러 주세요.';
      announce();
      return false;
    }
  }
  function toggle(day) {
    if (status === 'playing' || status === 'loading') {
      enabled = false; write('meomum-music-enabled', enabled); finish();
      return Promise.resolve(false);
    }
    enabled = true; write('meomum-music-enabled', enabled);
    return begin(day);
  }
  function setVolume(value) {
    volume = clamp(value);
    write('meomum-music-volume', volume);
    if (gain && context) {
      const now = context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(volume / 100, now, .08);
    }
    announce();
  }
  function setEnabled(value) {
    enabled = Boolean(value);
    write('meomum-music-enabled', enabled);
    if (!enabled) finish(); else announce();
  }
  return { begin, finish, toggle, setVolume, setEnabled, state };
}

function initMusic() {
  const $ = id => document.getElementById(id);
  const toggle = $('musicToggle'), volume = $('musicVolume'), status = $('musicStatus');
  if (!toggle || !volume || !status) return;
  let storage;
  try { storage = window.localStorage; } catch {}
  const music = createMusicController({
    contextFactory: () => {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error('AudioContext unavailable');
      return new Audio();
    },
    fetchAudio: async file => {
      const response = await fetch(new URL('./assets/music/' + file, import.meta.url));
      if (!response.ok) throw new Error('Audio unavailable');
      return response.arrayBuffer();
    },
    storage,
    onChange: render,
  });
  function render(s) {
    const on = s.status === 'playing' || s.status === 'loading';
    toggle.setAttribute('aria-pressed', String(on));
    toggle.setAttribute('aria-label', on ? '피아노 찬양 끄기' : '피아노 찬양 재생');
    toggle.title = on ? '피아노 찬양 끄기' : '피아노 찬양 재생';
    toggle.dataset.state = s.status;
    volume.value = s.volume;
    $('musicVolumeValue').textContent = s.volume + '%';
    $('musicPreference').checked = s.enabled;
    status.textContent = s.error || (s.status === 'loading' ? '피아노 찬양을 준비하고 있어요.' : s.status === 'playing' ? '재생 중 · ' + s.track.title : '묵상을 시작하면 피아노 찬양이 함께해요.');
  }
  window.meomumMusic = music;
  toggle.addEventListener('click', () => music.toggle($('date')?.value));
  volume.addEventListener('input', () => music.setVolume(volume.value));
  $('musicPreference').addEventListener('change', () => {
    // Use the same control state, and don't play music merely by enabling the preference.
    const enabled = $('musicPreference').checked;
    music.setEnabled(enabled);
  });
  render(music.state());
  toggle.disabled = false;
}
if (typeof document !== 'undefined') initMusic();
