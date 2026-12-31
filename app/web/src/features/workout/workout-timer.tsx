'use client';

import { useEffect, useReducer, useRef, useState, type CSSProperties } from 'react';
import { AlertAudio } from './audio';
import { Dialog } from './dialog';
import { TimerSettings, type Settings } from './settings';
import { DEFAULT_REST_SECONDS, DEFAULT_SERIES, formatTime, getClock, initialSession, sessionReducer } from './session';

const defaultSettings: Settings = { restSeconds: DEFAULT_REST_SECONDS, repeats: 1, tone: 'soft', custom: null };

export function WorkoutTimer() {
  const [session, dispatch] = useReducer(sessionReducer, initialSession);
  const [settings, setSettings] = useState(defaultSettings);
  const [dialog, setDialog] = useState<'start' | 'settings' | null>(null);
  const [goal, setGoal] = useState(String(DEFAULT_SERIES));
  const [audioError, setAudioError] = useState(false);
  const [audio] = useState(() => new AlertAudio());
  const lastAlert = useRef<number | null>(null);
  const { workout, summary } = session;
  const active = workout !== null;
  const restEndedAt = workout?.restEndedAt;
  const status = workout?.timer.status;
  const { seconds, fraction } = getClock(session, settings.restSeconds);

  useEffect(() => {
    if (!active) return;
    const tick = () => dispatch({ type: 'tick', now: Date.now() });
    const interval = window.setInterval(tick, 200);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, [active]);

  useEffect(() => {
    if (restEndedAt == null || restEndedAt === lastAlert.current) return;
    lastAlert.current = restEndedAt;
    void audio.play(settings.tone, settings.custom, settings.repeats).catch(() => setAudioError(true));
  }, [audio, restEndedAt, settings]);

  const toggleTimer = () => {
    if (!workout) {
      setGoal(String(DEFAULT_SERIES));
      setDialog('start');
      return;
    }
    if (status !== 'running') {
      setAudioError(false);
      void audio.unlock().catch(() => setAudioError(true));
    }
    dispatch({ type: 'toggle', now: Date.now(), restSeconds: settings.restSeconds });
  };

  const closeSettings = () => setDialog(null);

  const finish = () => {
    setDialog(null);
    dispatch({ type: 'finish', now: Date.now() });
  };

  const actionLabel = !active ? 'Iniciar entrenamiento'
    : status === 'running' ? 'Pausar'
    : status === 'paused' ? 'Reanudar'
    : 'Iniciar descanso';

  const timerStatus = status === 'running' ? 'Descanso en curso'
    : status === 'paused' ? 'Descanso en pausa'
    : status === 'elapsed' ? 'Descanso terminado'
    : 'Tiempo de descanso';

  return (
    <div className="site-shell">
      <header className="site-header">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true"><i /><i /><i /></span>
          Entre Series
        </div>
        <button className="secondary settings-button" type="button" onClick={() => {
          dispatch({ type: 'activity', now: Date.now() });
          setDialog('settings');
        }}>
          <span aria-hidden="true">⚙</span> Ajustes
        </button>
      </header>

      <main>
        <div className="intro">
          <h1>Descanso entre series</h1>
        </div>
        <section className="timer-card" aria-label="Temporizador de descanso">
          <div className="card-top">
            <span className="session-status"><i className={active ? 'active' : ''} />{active ? 'Entrenamiento activo' : 'Entrenamiento sin iniciar'}</span>
            {workout && <span className="session-time" aria-label="Tiempo de entrenamiento">
              {formatTime(Math.floor((session.now - workout.startedAt) / 1000))}
            </span>}
          </div>
          <div className="dial" style={{ '--progress': fraction } as CSSProperties}>
            <div className="dial-face">
              <span className="timer-label" role="status">{timerStatus}</span>
              <div className="timer-digits" role="timer" aria-label={timerStatus}>{formatTime(seconds)}</div>
            </div>
          </div>
          <div className="timer-actions">
            <button className="primary main-action" type="button" onClick={toggleTimer}>
              <span className={status === 'running' ? 'pause-icon' : 'play-icon'} aria-hidden="true" />
              {actionLabel}
            </button>
            {active && <button className="secondary reset-button" type="button" disabled={status === 'ready'} onClick={() => {
              audio.stop();
              dispatch({ type: 'reset', now: Date.now() });
            }}><span aria-hidden="true">↺</span> Reiniciar</button>}
          </div>
          {audioError && <p className="field-error audio-error" role="status">No se pudo activar el aviso sonoro.</p>}
        </section>

        <div className="session-bar">
          {workout ? (
            <>
              <div>
                <span className="session-progress">{workout.completed} / {workout.goal - 1}</span>
                <span> descansos completados</span>
              </div>
              <button className="text-button" type="button" onClick={finish}>Finalizar entrenamiento</button>
            </>
          ) : <span>Configura el tiempo y el sonido en Ajustes.</span>}
        </div>
      </main>

      {dialog === 'start' && !active && !summary && (
        <Dialog title="Iniciar entrenamiento" close={() => setDialog(null)}>
          <form className="settings-form" onSubmit={(event) => {
            event.preventDefault();
            setAudioError(false);
            void audio.unlock().catch(() => setAudioError(true));
            dispatch({ type: 'begin', now: Date.now(), goal: Number(goal) });
            setDialog(null);
          }}>
            <label htmlFor="series-count">¿Cuántas series harás hoy?
              <input id="series-count" type="number" min="1" max="999" required value={goal} onChange={(event) => setGoal(event.target.value)} />
            </label>
            <p className="field-note">{Number(goal) > 1 ? 'Te preguntaremos si terminaste al completar el último descanso previsto.' : 'Puedes finalizar el entrenamiento cuando termines la serie.'}</p>
            <div className="dialog-actions">
              <button className="secondary" type="button" onClick={() => setDialog(null)}>Cancelar</button>
              <button className="primary small" type="submit">Empezar</button>
            </div>
          </form>
        </Dialog>
      )}

      {dialog === 'settings' && !workout?.askToFinish && !summary && (
        <TimerSettings settings={settings} audio={audio} close={closeSettings} save={(next) => {
          setSettings(next);
          dispatch({ type: 'activity', now: Date.now() });
          closeSettings();
        }} />
      )}

      {workout?.askToFinish && (
        <Dialog title="¿Terminaste el entrenamiento?" close={() => {
          setDialog(null);
          dispatch({ type: 'continue', now: Date.now() });
        }}>
          <p>Completaste los {workout.completed} descansos previstos. Si aún te falta una serie, puedes seguir entrenando.</p>
          <div className="dialog-actions">
            <button className="secondary" type="button" onClick={() => {
              setDialog(null);
              dispatch({ type: 'continue', now: Date.now() });
            }}>Seguir entrenando</button>
            <button className="primary small" type="button" onClick={finish}>Sí, finalizar</button>
          </div>
        </Dialog>
      )}

      {summary && (
        <Dialog title="Resumen del entrenamiento" close={() => {
          setDialog(null);
          dispatch({ type: 'dismiss' });
        }}>
          {summary.expired && <p>El entrenamiento terminó tras una hora de inactividad.</p>}
          <div className="summary-total">
            <span>Tiempo total</span>
            <strong>{formatTime(Math.floor(summary.total / 1000))}</strong>
          </div>
          <div className="summary-history">
            <h3>Historial entre descansos</h3>
            <p>Desde el aviso hasta el siguiente inicio o el fin del entrenamiento.</p>
            {summary.gaps.length === 0 ? <p>No hubo descansos completados.</p> : (
              <ol>
                {summary.gaps.map((gap, index) => (
                  <li key={index}><span>Después del descanso {index + 1}</span><strong>{formatTime(Math.floor(gap / 1000))}</strong></li>
                ))}
              </ol>
            )}
          </div>
          <div className="dialog-actions">
            <button className="primary small" type="button" onClick={() => {
              setDialog(null);
              dispatch({ type: 'dismiss' });
            }}>Listo</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
