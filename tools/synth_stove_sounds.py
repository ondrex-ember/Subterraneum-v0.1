#!/usr/bin/env python3
"""The two sounds of the stove and the woodpile (golden, docs/TOPENI.md), synthesized, not recorded.

  python3 tools/synth_stove_sounds.py

writes flint-strike.wav and axe-chop.wav (32 kHz mono, 16 bit) beside the other samples. The same seed gives the same file.
"""
import os
import wave

import numpy as np

RATE = 32000
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'assets', 'subterraneum', 'audio')
rng = np.random.default_rng(1465)


def t(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def noise(seconds, low, high):
    """White noise with only the band low..high Hz left in it."""
    n = int(seconds * RATE)
    spectrum = np.fft.rfft(rng.standard_normal(n))
    freq = np.fft.rfftfreq(n, 1 / RATE)
    spectrum[(freq < low) | (freq > high)] = 0
    out = np.fft.irfft(spectrum, n)
    return out / (np.abs(out).max() or 1)


def burst(seconds, low, high, attack, decay):
    x = t(seconds)
    return noise(seconds, low, high) * np.minimum(1, x / attack) * np.exp(-x / decay)


def tone(seconds, hz, decay, slide=0.0):
    x = t(seconds)
    return np.sin(2 * np.pi * (hz * x - slide * x * x)) * np.exp(-x / decay)


def put(track, at, sound, gain):
    start = int(at * RATE)
    end = min(len(track), start + len(sound))
    track[start:end] += sound[:end - start] * gain


def save(name, track, peak):
    fade = int(.02 * RATE)
    track[-fade:] *= np.linspace(1, 0, fade)
    track = track / np.abs(track).max() * peak
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes((track * 32767).astype('<i2').tobytes())


def flint_strike():
    """Steel scraping down the flint three times, then the tinder taking the spark."""
    track = np.zeros(int(1.5 * RATE))
    for at, gain in ((.02, .75), (.27, .85), (.55, 1.0)):
        put(track, at, burst(.09, 2600, 9000, .004, .022), gain)
        put(track, at + .006, tone(.12, 4300, .028), gain * .22)
        put(track, at + .004, tone(.10, 6100, .020), gain * .13)
        for spark in range(5):
            put(track, at + .03 + spark * .012 + rng.random() * .01, burst(.012, 5000, 12000, .001, .003), gain * .35)
    # the catch: a low breath that swells, with a few small crackles
    x = t(.85)
    put(track, .62, noise(.85, 150, 1400) * np.sin(np.pi * np.minimum(1, x / .85)) ** 2, .38)
    for _ in range(16):
        put(track, .72 + rng.random() * .65, burst(.02, 1200, 6000, .001, .004), .10 + rng.random() * .22)
    return track


def axe_chop():
    """Two blows of an axe into a dry trunk, the second splitting it."""
    track = np.zeros(int(1.45 * RATE))
    for at, gain in ((.03, .8), (.55, 1.0)):
        put(track, at, burst(.05, 900, 5200, .001, .010), gain * .9)
        put(track, at, burst(.20, 180, 1300, .002, .045), gain * .8)
        put(track, at, tone(.30, 128, .070, 70), gain * .85)
        put(track, at + .002, tone(.14, 410, .030), gain * .25)
    # the split: short dry cracks and two halves settling
    for i in range(11):
        put(track, .62 + i * .017 + rng.random() * .012, burst(.025, 700, 4200, .001, .006), .42 * (1 - i / 14))
    put(track, .92, burst(.18, 120, 900, .002, .040), .34)
    put(track, 1.08, burst(.18, 150, 1100, .002, .034), .24)
    return track


if __name__ == '__main__':
    save('flint-strike', flint_strike(), .62)
    save('axe-chop', axe_chop(), .80)
