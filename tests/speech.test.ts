import { describe, expect, it } from 'vitest';
import { chooseVoice } from '../src/ui/speech';

const v = (lang: string, localService = true) => ({ lang, localService });

describe('choosing a voice', () => {
  it('uses the English the device is set to, on-device first', () => {
    const all = [v('fr-FR'), v('en-US'), v('en-GB', false), v('en-GB'), v('en-AU')];
    expect(chooseVoice(all, 'en-GB')).toEqual(v('en-GB'));
    expect(chooseVoice(all, 'en-AU')).toEqual(v('en-AU'));
    expect(chooseVoice([v('en_GB'), v('en-US')], 'en-GB')).toEqual(v('en_GB'));
  });
  it('falls back to US English, then any English, and never another language', () => {
    expect(chooseVoice([v('en-IN'), v('en-US', false), v('de-DE')], 'en-NZ')).toEqual(v('en-US', false));
    expect(chooseVoice([v('de-DE'), v('en-IN')], 'en-US')).toEqual(v('en-IN'));
    expect(chooseVoice([v('de-DE')], 'en-US')).toBeNull();
    expect(chooseVoice([], 'en-US')).toBeNull();
  });
});
