/**
 * Platform layer. The UI never talks to the browser or the TV directly for
 * device features; it asks `platform`, which is either:
 *
 *   WebPlatform     a normal browser (this website). Opens web destinations only.
 *   NativePlatform  a future Android TV / Fire OS wrapper that injects
 *                   `window.CalzOSNative` (see js/platform/native.js and README).
 *
 * capabilities tells the UI what is actually possible so it can label
 * everything honestly instead of showing buttons that do nothing.
 */
import { WebPlatform } from './web.js';
import { NativePlatform, hasNativeBridge } from './native.js';

export const platform = hasNativeBridge() ? NativePlatform : WebPlatform;
