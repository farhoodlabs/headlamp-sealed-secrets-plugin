/**
 * Renders components inside the real Headlamp SDK, with only the network replaced.
 *
 * The fake server behaves like Headlamp's: requests below /clusters/<cluster>/ are answered
 * by the "cluster", everything else gets index.html with status 200. Code that forgets to
 * go through ApiProxy therefore fails in tests in the same way as it does in Headlamp.
 */
import { createMuiTheme } from '@kinvolk/headlamp-plugin/lib/lib/themes';
import store from '@kinvolk/headlamp-plugin/lib/redux/stores/store';
import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { SnackbarProvider } from 'notistack';
import React from 'react';
import { Provider } from 'react-redux';
import { BrowserRouter, Route } from 'react-router-dom';
import { vi } from 'vitest';

export const CLUSTER = 'test-cluster';

const theme = createMuiTheme({ name: 'test', base: 'light' });

export interface FakeRequest {
  target: string;
  method: string;
  path: string;
  search: URLSearchParams;
  accept: string | null;
  body: unknown;
}
type Handler = unknown | ((request: FakeRequest) => unknown);

const INDEX_HTML = '<!doctype html><html><body>Headlamp</body></html>';

function toResponse(result: unknown): Response {
  if (result instanceof Response) return result;
  if (typeof result === 'string') return new Response(result);
  return new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json' } });
}

export function status(code: number, message: string): Response {
  return new Response(JSON.stringify({ kind: 'Status', code, message }), {
    status: code,
    statusText: message,
  });
}

/**
 * @param handlers answers by `METHOD /path` or `/path` (GET) without the cluster prefix.
 *   Anything else is a 404 from the API server.
 * @returns the requests that reached the cluster
 */
export function fakeCluster(handlers: Record<string, Handler>): FakeRequest[] {
  const requests: FakeRequest[] = [];
  // Watching is not simulated.
  vi.stubGlobal(
    'WebSocket',
    class extends EventTarget {
      close() {}
      send() {}
    }
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = new URL(input instanceof Request ? input.url : String(input), location.origin);
      if (url.pathname.endsWith('/translation.json')) return toResponse({});
      const target = url.pathname.split('/')[2];
      if (![CLUSTER, 'a', 'b'].includes(target)) return new Response(INDEX_HTML);
      const prefix = `/clusters/${target}/`;
      if (!url.pathname.startsWith(prefix)) return new Response(INDEX_HTML);

      const request: FakeRequest = {
        target,
        method: init.method ?? 'GET',
        path: url.pathname.slice(prefix.length - 1),
        search: url.searchParams,
        accept: new Headers(init.headers).get('Accept'),
        body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
      };
      requests.push(request);
      const key = request.method === 'GET' ? request.path : `${request.method} ${request.path}`;
      if (!(key in handlers)) return status(404, 'Not Found');
      const handler = handlers[key];
      return toResponse(typeof handler === 'function' ? await handler(request) : handler);
    })
  );
  return requests;
}

/** @param path route within the cluster, for example /sealedsecrets */
export function renderInHeadlamp(
  ui: React.ReactElement,
  {
    path = '/',
    route = path,
    clusters = CLUSTER,
  }: { path?: string; route?: string; clusters?: string } = {}
) {
  window.history.replaceState({}, '', `/c/${clusters}${path}`);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <SnackbarProvider>
            <BrowserRouter>
              <Route path={`/c/:cluster${route}`}>{ui}</Route>
            </BrowserRouter>
          </SnackbarProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </Provider>
  );
}
