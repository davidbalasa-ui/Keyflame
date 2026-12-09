import { describe, expect, it } from 'vitest';
import { onInstallChange } from '../src/ui/install';

describe('install listeners', () => {
  it('drops the listener of a screen that is gone when the next screen signs up', () => {
    let goneCalls = 0;
    let liveCalls = 0;
    // A screen that has left answers false, like the Settings screen's own listener.
    onInstallChange(() => {
      goneCalls++;
      return false;
    });
    onInstallChange(() => {
      liveCalls++;
      return true;
    });
    onInstallChange(() => true);
    onInstallChange(() => true);
    // Asked once, then forgotten: it does not pile up for the whole visit.
    expect(goneCalls).toBe(1);
    // A screen still showing keeps hearing the news.
    expect(liveCalls).toBe(2);
  });
});
