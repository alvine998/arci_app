import { useEffect, useState } from 'react';
import { errorMessage } from './api';

export function useRemote<T>(load: (() => Promise<T>) | null) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(load));
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!load) {
      setData(undefined);
      setError('');
      setLoading(false);
      return;
    }
    let current = true;
    setLoading(true);
    setError('');
    load()
      .then(
        value => {
          if (current) {
            setData(value);
          }
        },
        failure => {
          if (current) {
            setError(errorMessage(failure));
          }
        },
      )
      .finally(() => {
        if (current) {
          setLoading(false);
        }
      });
    return () => {
      current = false;
    };
  }, [load, revision]);

  return {
    data,
    setData,
    error,
    loading,
    reload: () => setRevision(count => count + 1),
  };
}
