import type { ApiClient } from './types';
import { mockClient } from './mockClient';
import { httpClient } from './httpClient';

export const useMockApi =
  import.meta.env.MODE === 'test' ||
  String(import.meta.env.VITE_USE_MOCK_API).toLowerCase() === 'true';

export const api: ApiClient = useMockApi ? mockClient : httpClient;
export type { ApiClient } from './types';
