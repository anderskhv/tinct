# Explain → follow-up, iPad upright (video)

`tinct-explain-followup.mp4` is 16.9 s, 30 fps, 1400×1600 (7:8, the tile shape X uses), H.264, about 4 MB.

It plays the whole interaction on the upright iPad page (reference F033, *Moby-Dick* ch. 1):

1. The page. The camera eases in toward the passage.
2. The reader drags over "my substitute for pistol and ball". The selection toolbar appears (as in F063), and Explain is tapped.
3. The Explain card opens with waiting dots (as in F108), then the answer streams in with a caret.
4. The reader types "Why Cato, of all people?" in the card's follow-up field (as in F102) and sends it.
5. The question moves into the card (as in F103), the dots show again, and the follow-up answer streams in. The last frame holds for about 3 s.

The answer text was written for this video. Its facts are checked: Cato the Younger, Utica 46 BC, refused Caesar's pardon; Addison's *Cato* (1713) was popular in colonial America.

To rebuild:

```
node states.cjs <dir>                                    # renders each state as a JPEG, plus timeline.json
python3 compose.py <dir> tinct-explain-followup.mp4      # crossfades, push-in, ffmpeg encode
```

Edit the text in `states.cjs` (A1, Q, A2) and the timing in its `hold(...)` calls. Edit the zoom (`Z`) and the push-in window (`t0`, `t1`) in `compose.py`.
