export const DEFAULT_SERIES = 9;
export const DEFAULT_REST_SECONDS = 180;
export const IDLE_LIMIT_MS = 60 * 60 * 1000;

type Timer =
  | { status: 'ready' | 'elapsed' }
  | { status: 'running'; deadline: number; duration: number }
  | { status: 'paused'; remaining: number; duration: number };

type Workout = {
  startedAt: number;
  lastActivity: number;
  goal: number;
  gaps: number[];
  completed: number;
  restEndedAt: number | null;
  timer: Timer;
  askToFinish: boolean;
};

export type Summary = {
  total: number;
  gaps: number[];
  completed: number;
  expired: boolean;
};

export type Session = {
  workout: Workout | null;
  summary: Summary | null;
  now: number;
};

export const initialSession: Session = { workout: null, summary: null, now: 0 };

type Action =
  | { type: 'begin'; now: number; goal: number }
  | { type: 'toggle'; now: number; restSeconds: number }
  | { type: 'tick' | 'reset' | 'continue' | 'finish' | 'activity'; now: number }
  | { type: 'dismiss' };

function finish(workout: Workout, endedAt: number, expired: boolean): Session {
  const gaps = workout.restEndedAt === null
    ? workout.gaps
    : [...workout.gaps, endedAt - workout.restEndedAt];
  return {
    now: endedAt,
    workout: null,
    summary: { total: endedAt - workout.startedAt, gaps, completed: workout.completed, expired },
  };
}

export function sessionReducer(state: Session, action: Action): Session {
  if (action.type === 'dismiss') return { ...state, summary: null };
  const { now } = action;
  if (action.type === 'begin' && !state.workout) {
    return {
      now, summary: null,
      workout: {
        startedAt: now, lastActivity: now, goal: action.goal, gaps: [],
        completed: 0, restEndedAt: null, timer: { status: 'ready' }, askToFinish: false,
      },
    };
  }

  let workout = state.workout;
  if (!workout) return state;

  const expiresAt = workout.lastActivity + IDLE_LIMIT_MS;
  const timer = workout.timer;
  if (now >= expiresAt) return finish(workout, expiresAt, true);

  const restJustEnded = timer.status === 'running' && timer.deadline <= now;
  if (restJustEnded) {
    const completed = workout.completed + 1;
    workout = {
      ...workout,
      completed,
      restEndedAt: now,
      timer: { status: 'elapsed' },
      askToFinish: completed === workout.goal - 1,
    };
  }
  if (action.type === 'tick') return { ...state, now, workout };

  workout = { ...workout, lastActivity: now };
  switch (action.type) {
    case 'finish':
      return finish(workout, now, false);
    case 'continue':
      workout.askToFinish = false;
      break;
    case 'reset':
      workout.timer = { status: 'ready' };
      break;
    case 'toggle': {
      if (restJustEnded || workout.askToFinish) break;
      const current = workout.timer;
      if (current.status === 'running') {
        workout.timer = { status: 'paused', duration: current.duration, remaining: current.deadline - now };
      } else if (current.status === 'paused') {
        workout.timer = { status: 'running', duration: current.duration, deadline: now + current.remaining };
      } else {
        if (workout.restEndedAt !== null) {
          workout.gaps = [...workout.gaps, now - workout.restEndedAt];
          workout.restEndedAt = null;
        }
        const duration = action.restSeconds * 1000;
        workout.timer = { status: 'running', duration, deadline: now + duration };
      }
      break;
    }
  }
  return { ...state, now, workout };
}

export function getClock(session: Session, restSeconds: number) {
  const timer = session.workout?.timer;
  if (timer?.status === 'running' || timer?.status === 'paused') {
    const remaining = timer.status === 'running' ? Math.max(0, timer.deadline - session.now) : timer.remaining;
    return { seconds: Math.ceil(remaining / 1000), fraction: remaining / timer.duration };
  }
  if (timer?.status === 'elapsed') return { seconds: 0, fraction: 0 };
  return { seconds: restSeconds, fraction: 1 };
}

export function formatTime(seconds: number) {
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  const minutes = Math.floor(seconds / 60);
  const clock = twoDigits(minutes % 60) + ':' + twoDigits(seconds % 60);
  return minutes >= 60 ? twoDigits(Math.floor(minutes / 60)) + ':' + clock : clock;
}
