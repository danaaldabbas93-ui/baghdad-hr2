import { useCallback, useEffect, useState } from 'react';
import { getPreviewState, subscribePreviewState, type PreviewDataState } from '../api/previewState';

interface ApiDataState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
  previewState: PreviewDataState;
}

export function useApiData<T>(load: () => Promise<T>): ApiDataState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [previewState, setPreviewState] = useState(getPreviewState);

  useEffect(() => subscribePreviewState(() => setPreviewState(getPreviewState())), []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    load()
      .then((nextData) => {
        if (active) setData(nextData);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unexpected error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt, load, previewState]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);
  return { data, loading, error, retry, previewState };
}
