import { useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';

// Share only the dirty flag with the teacher shell. Assignment data stays in the form.
export function useAssignmentChanges(unsaved: boolean) {
  const setChanges = useOutletContext<((dirty: boolean) => void) | null>();
  useEffect(() => {
    if (!unsaved) return;
    setChanges?.(true);
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      setChanges?.(false);
      window.removeEventListener('beforeunload', warn);
    };
  }, [setChanges, unsaved]);

  // Creation navigates directly on success, before the form unmounts.
  return function markSaved() {
    setChanges?.(false);
  };
}
