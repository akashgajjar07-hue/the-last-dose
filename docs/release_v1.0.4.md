# The Last Dose v1.0.4 (maintenance)

Released on top of v1.0.3 (`92f8989`). No reruns, no model or data changes: every number on the site comes from the same saved results. The audit list was worked from the review's summary of defects; the full audit document was not available.

## Fixed
| Item | Change |
|---|---|
| Section links | A direct link such as `/#journey` landed far below the section, because the browser jumped before the charts above it were drawn. The page now jumps again once it is drawn (unless the reader has started scrolling). On phones the header is taller, so section tops now clear it. |
| Footer | "Not professionally validated. Not obtained." repeated itself; the footer drops the second phrase. The Evidence Room still shows "Professional validation: Not obtained." |
| Second distributor in a factory shutdown | The site said it "does not help when a factory stops", yet the shutdown results show it cutting unmet demand by a further 1,017 demand-day equivalents. The wording now says it cannot replace a stopped factory's supply, and that its cut in the shutdown (1,017) is about the same as in normal operations (1,031), which points to the ordinary distributor outages that also happen in that run. The outage test itself was run in normal operations only, and the site says so. |
| Medicine journey | Station icons rendered as solid black shapes (their line style was stripped); the "PRODUCING" label overflowed its box; on phones the batch covered the station names. |
| Hero | At tablet widths (about 721 to 1280 px) the text sat directly on the illustration. A soft background fade behind the text keeps it readable; the image is unchanged. |
| Replay buttons | The trace and shelf replays now say "Replay" at the end, and the shelf replay restarts instead of doing nothing. Play buttons no longer combine a changing label with a pressed state, which screen readers announced confusingly. |
| Contrast and labels | Plan-matrix cells use whichever text colour reaches 4.5:1, or a light label where neither does. Case library buttons, two interactive charts and the disclosure banner have correct roles. axe-core reports no violations at 1440 and 390 px with all drawers open. |
| Wide tables | Tables that scroll sideways are now keyboard-focusable, labelled regions with a visible focus ring. |
| Citation and README | `CITATION.cff` version 1.0.4 with release date and links; README reproduction steps separate checking the published results from rerunning the simulation, and warn that a rerun overwrites the site's data. |
| 320 px | No horizontal overflow found at 320, 390, 768, 1024 or 1440 px, including with every drawer open. |

## Checks run
Data-contract test and build; 75 Python tests; `verify_claims.py` 37/37; `check_published_claims.mjs` 33/33; 440 browser checks (Chromium, six widths, normal and reduced motion); direct-link landing for seven anchors at five widths; axe-core; replay and laboratory behaviour; screenshots of the hero at 1024 px and the journey at 320 and 1440 px. The site also loads in WebKitGTK (the engine family Safari uses, not Safari itself) at 1024 and 390 px with no horizontal overflow, and 90 navigation, image, tooltip and link checks pass.

## Not tested
Safari, Firefox, real phones and a real screen reader. All browser checks used headless Chromium; phone widths are emulated.
