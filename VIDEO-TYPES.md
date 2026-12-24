# Video types and what each short should show

Plan only, nothing here is built yet. Written 24 December 2026.

## The main idea

One video is rarely one type all the way through. A podcast goes from a close-up to a wide shot to a
slide. So the code should decide **for each camera shot**, from what is on screen, and pick one of four
frames:

| Frame | What the viewer sees |
|---|---|
| Follow | One person fills the tall screen |
| Two boxes | One picture above, one below |
| Whole picture | The full wide picture, blurred above and below |
| Action | A crop on the hands, the product or the game |

Two rules apply to every type:

1. The edge of a crop never cuts through a face. A face is fully in or fully out. If that is not possible,
   use Two boxes or Whole picture.
2. When the code is not sure, it shows the Whole picture.

## Part 1: Podcasts

| # | What is on screen | What we show | Today |
|---|---|---|---|
| 1 | One person | Follow | Works |
| 2 | Two people, the camera switches between close-ups | Follow whoever is on screen | Works mostly |
| 3 | Two people in one wide shot | Two boxes: speaker above, listener below | Follows the bigger face, speaking or not |
| 4 | Two people on a video call, side by side | Two boxes, each cut from its own half, without the black bars | Shows one person only, and keeps the call's black bars above and below |
| 5 | Three or more people in one shot | Follow the speaker only if we are sure and the face is clear. Else Whole picture | Same as 3 |
| 6 | Video call grid with three or more | Same as 5 | Same as 3 |
| 7 | Stats, slide, screen share, product, no clear person | Whole picture | Works when it fills the screen |

One gap in row 7: a person standing next to a board is still followed, and the board is cut off (seen in
the shorts from a test video). Idea to test: if the part we would cut away is full of text or lines, show
the Whole picture.

### Two boxes: the details

- The speaker is in the top box.
- Swap only after the other person has talked for about 2 seconds, so "yeah" or "right" does not flip
  the boxes.
- Both talking or laughing: leave the boxes as they are.
- Captions sit on the line between the two boxes.
- Two boxes are built (rows 3 and 4). Three or more people are not changed yet.

### How we find who is speaking

The transcript says when words are spoken, not who spoke them.

1. **Jaw movement (built).** While words are being spoken, the face whose chin moves up and down the most,
   compared with its own nose, is the speaker. Comparing with the nose takes out head nods. Free, our own
   code. Looking at the mouth itself did not work: a beard's texture looked like movement.
   On the test clips it named the right person in 41 of 47 checked moments. Tried on one video call so far,
   not yet on a real two-person podcast.
2. **A trained model (only if 1 is not good enough).** [LR-ASD](https://github.com/Junhua-Liao/LR-ASD).
   The code is MIT licensed; the licence of the trained weights is not stated separately. It has no ready
   file for our model runner (ONNX), so it would need converting.

## Part 2: Popular YouTube video types

There is no official ranking for 2026, so this list is a judgement from the sources at the bottom. Music
is the most watched type, but it is left out: there is no talking to pick moments from, and there is
copyright trouble.

| # | Type | Kinds inside it | What we show | Extra work needed |
|---|---|---|---|---|
| 1 | Podcasts and interviews | 1, 2, 3 or more people (Part 1) | Follow, Two boxes, Whole picture | Finding the speaker |
| 2 | Talking to camera (opinion, business, teaching) | Plain; with slides; with a board or props | Follow; Whole picture for slides | Board beside the person |
| 3 | Tutorials and how-to | Screen only; screen with webcam; hands-on | Whole picture; Two boxes (screen, face); Action | Find the webcam corner |
| 4 | Gaming | Game with facecam; game only; team with several facecams | Two boxes (face, game); Action | Find the facecam; pick moments by loudness |
| 5 | Reaction | Video and face side by side; face in a corner; two reactors | Two boxes (video, face) | Find the two areas |
| 6 | Tech and product reviews | Talking; product close-up; two products compared | Follow; Whole picture; Action | Find the product |
| 7 | Vlogs | Selfie while walking; with friends; scenery with voice | Follow; Whole picture for scenery | Steadier follow for shaky video |
| 8 | Food and cooking | Hands from above; hosts at a counter; taste test | Action; Two boxes for two hosts | Find the hands or food |
| 9 | Challenges and entertainment | One host with many people; outdoor games | Follow the host if clear, else Whole picture | Pick moments by loudness |
| 10 | Talks and lectures | Speaker on stage; slides; both together | Follow; Whole picture; Two boxes (slide, speaker) | Find the slide area |
| 11 | Comedy | Stand-up; sketches | Follow; Whole picture for sketches | Keep the laugh at the end of the clip |
| 12 | Sports and fitness | Workout demo; match talk; match footage | Action; Follow; Whole picture | Match footage has copyright risk |
| 13 | News and explainers | Presenter; voice over pictures; interview pieces | Follow; Whole picture | Little beyond types 2 and 7 |
| 14 | Beauty and fashion | Get ready with me; outfit try-on | Follow; Whole picture for the outfit | Full body detection |

## Order to build

1. Podcasts with two people: Two boxes, finding the speaker, and the face-cutting rule.
2. Reaction, tutorials and gaming, which reuse Two boxes.
3. The Action frame (food, reviews, fitness).
4. Picking moments by loudness (gaming, challenges).

## Sources

- [Spotify for Creators: podcast formats](https://creators.spotify.com/resources/podcast-formats)
- [Obsbot: multi-camera podcast setups](https://www.obsbot.com/blog/podcast/multi-camera-podcast-setup)
- [Canon: multi-camera podcasts](https://en.canon-cna.com/pro/stories/mastering-visual-podcast-multi-camera-setups/)
- [OpusClip: layouts and reframing](https://help.opus.pro/docs/article/layout-and-reframing)
- [Statista: most watched online video types](https://www.statista.com/statistics/1254810/top-video-content-type-by-global-reach/)
- [Klap: types of video](https://klap.app/blog/types-of-video)
