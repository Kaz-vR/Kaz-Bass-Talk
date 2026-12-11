# Writes the reference take every bass recording is played with (docs/recording/bass-take.mid).
# 120 bpm, 480 ppq; times below in seconds (1 s = 960 ticks). Ends at 40 s.
import struct, sys
EV = []  # (sec, note, vel, on)
def note(t, n, dur, v=100): EV.append((t, n, v, 1)); EV.append((t + dur, n, 0, 0))
note(0, 28, 2); note(4, 36, 2); note(8, 43, 2)            # three held notes, 2 s each + release
note(12, 33, 8)                                            # one 8 s note: movement
note(23, 36, 1, 127); note(25, 36, 1, 100); note(27, 36, 1, 60)   # touch
for i, n in enumerate([36, 36, 48, 36, 43, 36, 39, 34]): note(29 + i * .25, n, .15)  # staccato phrase
EV.append((34, 36, 100, 1)); EV.append((34.5, 43, 100, 1)); EV.append((35, 36, 0, 0)); EV.append((36.5, 43, 0, 0))  # legato (glide)
EV.sort(key=lambda e: (e[0], e[3]))
def vlq(x):
    b = [x & 0x7f]; x >>= 7
    while x: b.append(0x80 | (x & 0x7f)); x >>= 7
    return bytes(reversed(b))
trk = b'\x00\xff\x51\x03' + (500000).to_bytes(3, 'big') + b'\x00\xff\x58\x04\x04\x02\x18\x08'
trk += b'\x00\xb0\x01\x00'  # mod wheel at 0
last = 0
for t, n, v, on in EV:
    tk = round(t * 960); trk += vlq(tk - last) + bytes([0x90 if on else 0x80, n, v if on else 64]); last = tk
trk += vlq(round(40 * 960) - last) + b'\xff\x2f\x00'
open(sys.argv[1], 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(trk)) + trk)
