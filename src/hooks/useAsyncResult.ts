import React from 'react';
import { AsyncResult } from '../types';

/**
 * Run an operation on mount and whenever it changes.
 *
 * @param operation memoized with React.useCallback
 * @param trigger runs the operation again when it changes, for a value the operation itself
 *   does not use
 * @returns `value` and `error` of the latest finished run, and a function to run it again.
 *   Both are undefined until the first run has finished.
 */
export function useAsyncResult<T>(operation: () => AsyncResult<T>, trigger?: unknown) {
  const [state, setState] = React.useState<{
    operation: typeof operation;
    trigger: unknown;
    value?: T;
    error?: string;
  }>();
  const [run, setRun] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    operation().then(result => {
      if (!cancelled)
        setState({
          operation,
          trigger,
          ...(result.ok ? { value: result.value } : { error: result.error }),
        });
    });
    return () => {
      cancelled = true;
    };
  }, [operation, trigger, run]);

  const reload = React.useCallback(() => setRun(previous => previous + 1), []);
  // A target change must hide old data during render, before the next effect runs.
  const current =
    state?.operation === operation && Object.is(state.trigger, trigger) ? state : undefined;
  return { value: current?.value, error: current?.error, reload };
}
