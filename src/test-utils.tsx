/**
 * Test utilities for React Testing Library 16+ (React 19)
 * Re-exports commonly used testing utilities with proper types
 */

import { render as rtlRender, cleanup as rtlCleanup } from '@testing-library/react';
import * as rtlDom from '@testing-library/dom';
import userEvent from '@testing-library/user-event';

// Re-export render and cleanup from @testing-library/react
export { rtlRender as render, rtlCleanup as cleanup };

// Re-export utilities from @testing-library/dom
export const screen = rtlDom.screen;
export const fireEvent = rtlDom.fireEvent;
export const waitFor = rtlDom.waitFor;
export const within = rtlDom.within;

// Re-export userEvent
export { userEvent };

// Re-export everything else from @testing-library/react
export * from '@testing-library/react';
