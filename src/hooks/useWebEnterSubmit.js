import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';

/**
 * Submits the active auth form on web when the user presses Enter while focus
 * is outside an interactive control (for example, on `document.body` after
 * closing a popover picker). Scoped to screen focus so background screens in
 * the navigation stack do not intercept Enter.
 */
export function useWebEnterSubmit(onSubmit) {
  const onSubmitRef = useRef(onSubmit);

  useEffect(() => {
    onSubmitRef.current = onSubmit;
  }, [onSubmit]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web' || typeof window === 'undefined') {
        return undefined;
      }

      const handleKeyDown = (event) => {
        if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) {
          return;
        }
        if (event.isComposing || event.defaultPrevented) {
          return;
        }

        const target = event.target;
        if (
          target instanceof Element &&
          target.closest(
            'input, textarea, select, button, a, [role="button"], [role="link"], [role="checkbox"], [tabindex], .react-datepicker'
          )
        ) {
          return;
        }

        if (typeof document !== 'undefined' && document.querySelector('.react-datepicker')) {
          return;
        }

        event.preventDefault();
        onSubmitRef.current?.();
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }, [])
  );
}
