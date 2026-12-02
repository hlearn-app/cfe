import { useEffect, useState } from 'react';

/** Hash routing (#/exam/FSFC), works on GitHub Pages and keeps the phone's back button useful. */
export function useRoute(): string[] {
  const read = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [parts, setParts] = useState(read);
  useEffect(() => {
    const on = () => {
      setParts(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parts;
}

export const go = (path: string) => {
  window.location.hash = '#/' + path.replace(/^\//, '');
};

/** Replace the current entry (no extra back-button step) */
export const replace = (path: string) => {
  window.location.replace('#/' + path.replace(/^\//, ''));
};
