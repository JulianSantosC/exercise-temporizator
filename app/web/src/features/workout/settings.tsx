import { useState } from 'react';
import { AlertAudio, tones, type CustomAudio, type Tone } from './audio';
import { Dialog } from './dialog';

export type Settings = {
  restSeconds: number;
  repeats: number;
  tone: Tone;
  custom: CustomAudio | null;
};

export function TimerSettings({ settings, audio, close, save }: {
  settings: Settings;
  audio: AlertAudio;
  close: () => void;
  save: (settings: Settings) => void;
}) {
  const [minutes, setMinutes] = useState(String(Math.floor(settings.restSeconds / 60)));
  const [seconds, setSeconds] = useState(String(settings.restSeconds % 60));
  const [repeats, setRepeats] = useState(String(settings.repeats));
  const [tone, setTone] = useState(settings.tone);
  const [custom, setCustom] = useState(settings.custom);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const duration = Number(minutes) * 60 + Number(seconds);

  async function loadAudio(file: File) {
    setLoading(true);
    setMessage('');
    try {
      setCustom(await audio.decode(file));
      setTone('custom');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo cargar el audio.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog title="Ajustes" close={close}>
      <form className="settings-form" onSubmit={(event) => {
        event.preventDefault();
        if (!loading && duration > 0) save({ restSeconds: duration, repeats: Number(repeats), tone, custom });
      }}>
        <fieldset>
          <legend>Duración del descanso</legend>
          <div className="field-row">
            <label>Minutos<input type="number" min="0" max="59" required value={minutes} onChange={(event) => setMinutes(event.target.value)} /></label>
            <label>Segundos<input type="number" min="0" max="59" required value={seconds} onChange={(event) => setSeconds(event.target.value)} /></label>
          </div>
          {duration === 0 && <p className="field-error">El descanso debe durar al menos un segundo.</p>}
        </fieldset>
        <div className="field-row">
          <label>Tono
            <select value={tone} onChange={(event) => setTone(event.target.value as Tone)}>
              {Object.entries(tones).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              {custom && <option value="custom">Audio personalizado</option>}
            </select>
          </label>
          <label>Repeticiones
            <select value={repeats} onChange={(event) => setRepeats(event.target.value)}>
              {[1, 2, 3, 4, 5].map((count) => <option key={count} value={count}>{count}</option>)}
            </select>
          </label>
        </div>
        <label className="file-field">Cargar audio
          <input type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a" disabled={loading} onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void loadAudio(file);
          }} />
          <span className="field-note">{custom ? custom.name + ' · ' : ''}Máximo 3 segundos y 10 MB.</span>
        </label>
        {message && <p className="field-error" role="alert">{message}</p>}
        <div className="dialog-actions">
          <button type="button" className="secondary" disabled={loading} onClick={() => {
            void audio.play(tone, custom, Number(repeats)).catch(() => setMessage('El navegador no pudo reproducir el tono.'));
          }}>Probar tono</button>
          <button type="submit" className="primary small" disabled={loading || duration === 0}>Guardar ajustes</button>
        </div>
      </form>
    </Dialog>
  );
}
