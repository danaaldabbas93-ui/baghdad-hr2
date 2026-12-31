export type PreviewDataState = 'data' | 'loading' | 'empty' | 'error';

const previewStates: PreviewDataState[] = ['data', 'loading', 'empty', 'error'];
const previewStateEvent = 'hotel-preview-state-change';

function isPreviewDataState(value: string | null): value is PreviewDataState {
  return value !== null && previewStates.includes(value as PreviewDataState);
}

function initialPreviewState(): PreviewDataState {
  if (!import.meta.env.DEV) return 'data';
  const fromQuery = new URLSearchParams(window.location.search).get('previewState');
  if (isPreviewDataState(fromQuery)) return fromQuery;
  const fromStorage = window.localStorage.getItem('previewState');
  return isPreviewDataState(fromStorage) ? fromStorage : 'data';
}

let currentState = initialPreviewState();

export function getPreviewState(): PreviewDataState {
  return import.meta.env.DEV ? currentState : 'data';
}

export function setPreviewState(nextState: PreviewDataState): void {
  if (!import.meta.env.DEV) return;
  currentState = nextState;
  window.localStorage.setItem('previewState', nextState);
  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.set('previewState', nextState);
  window.history.replaceState({}, '', nextUrl);
  window.dispatchEvent(new Event(previewStateEvent));
}

export function subscribePreviewState(listener: () => void): () => void {
  window.addEventListener(previewStateEvent, listener);
  return () => window.removeEventListener(previewStateEvent, listener);
}
