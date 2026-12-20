# Hong Kong–Shenzhen crossing assistant

Product requirements document · Draft 2.9 · 20 December 2026 · Hong Kong time (UTC+8)

**What changed in Draft 2.9.** Draft 2.9 brings in the trains and the sampler, written as Draft 2.6 in another checkout while Drafts 2.7 and 2.8 were being made: decisions D29 and D30, question 5 of section 01, the “My train” part of section 04, the trains and sampler paragraphs of sections 06 and 07, requirements R18 and R19, tests T19 and T20, and sources S20 and S21. It also brings two fixes: a failed fetch no longer leaves earlier bus times on screen (R15), and the bus list no longer moves the page when its times arrive on a 320 px or 360 px phone.

**What changed in Draft 2.8 and 2.7.** Draft 2.8 keeps the page still while its data arrives and changes, because on a phone it moved by itself: decision D32, the paragraph “Nothing moves by itself” in section 04, requirement R20 and test T23. The script now sets a status word that would wrap just small enough for one line. No reading or control changed. Draft 2.7 reads Citybus and New Lantao Bus routes in My bus, after the owner reported that some bus info was missing, B13 for one, and answered “yes to all” to the rest: decision D31, a second example in section 04, the wording of section 01, requirements R13 to R15, the bus bullets of sections 06 and 07, tests T15, T21, T22 and T24, and sources S22 and S23.

**What changed in Draft 2.5.** Draft 2.5 moves the “Change crossings” selectors from the last panel of the page to under the two cards, and brings a chosen crossing back on screen on a phone: decision D28, step 2 of section 04, the acceptance of R02 and test T18. It also puts a warning in the strip back under its own crossing from tablet width up, where it was drawn over the next crossing and ran past the edge of the page. No reading changed.

**What changed in Draft 2.4 and earlier.** Draft 2.4 restyles the page: decision D27 and the first paragraph of section 04. No control, state or reading changed. Draft 2.3 adds all crossings at a glance and the other direction on each card, from data the page already receives: decision D25, the wording of section 04, requirements R16 and R17 and tests T16 and T17, and D26 for the tests on GitHub. Draft 2.2 moves the host from Cloudflare Workers to Vercel: decision D24, the host bullets in section 07, source S19 and the wording of D12, D13, D20, D22 and D23. Draft 2.1 is commit `1720577`. It added the build decisions D19–D23, one bus test (T15) and three corrected bus-feed facts in section 06 and S17. Draft 2.0 is commit `cca3f56`. It made these changes on 16 December 2026. The owner decided D1–D11 in section 10. The first release is a one-page board for the owner’s own crossing. It drops the queue comparison, the collector, the database, the visitor group, the History view and the forecast experiments. Section 02 shows why: the six passenger crossings reported a Busy code on only 7 of 183 days. D15–D18 followed from the owner’s questions. No decision is open. Draft 1.0’s collector, history import and API designs are kept in section 11 for later. Drafts 1.0 and 1.1 are kept in `docs/`.

**Reading guide** · Purpose 01 · Evidence 02 · Crossings 03 · The board 04–05 · Rules 06 · Build 07 · Tests 08 · Sources 09 · Decisions 10 · Deferred designs 11

## 01  What this is now

A one-page board for a Hong Kong resident who crosses between Hong Kong and Shenzhen. For two chosen crossings it answers five questions:

1. Is it open now, and when does it close?
2. What did Hong Kong Immigration report, and when was that reading fetched?
3. Does the reading disagree with the published hours?
4. When do the next buses on my route reach each stop?
5. When is the next train to each rail crossing, and when is the last one?

It does not rank crossings, estimate minutes or keep any record of the traveller.

**My bus.** Under the two crossing cards, a section lists the next three arrival times of one bus route at each of its stops, in the board’s direction. B10 is the default because it is the owner’s route. It covers KMB, Long Win, Citybus and New Lantao Bus routes. [D18, D31, S17, S22, S23]

**My train.** A second section lists, for each rail crossing on the board, the next three East Rail Line trains and the published last train. “To Shenzhen” shows the trains that leave the chosen station for that crossing. “To Hong Kong” shows the trains that leave the crossing’s own station. Kowloon Tong is the default station until the owner names another. [D29, S20, S21]

**First user.** The owner, on their own trips. The default view is Lo Wu and Lok Ma Chau Spur Line, departing Hong Kong. A public launch is decided after real use. [D1]

**People.** One person is product owner and developer. The owner maintains the service list and approves the English and Traditional Chinese copy. [D2]

**Budget and time.** Free tiers only until the review. No deadline. [D3–D4]

**Why it exists next to Easy Boundary.** Easy Boundary is a Security Bureau web page. It lists eight control points in one grid, with Hong Kong Resident and Visitor lights, operating hours and a one-click Departure and Arrival switch. It needs JavaScript. Its page data and launch release show no age for the reading, no closing warning and no check against the published hours. Those three are this board’s reason to exist. [D5, S7–S8]

**Why it does not compare queues.** Draft 1.0 was built around “which crossing is lighter”. The archive shows Lo Wu and Lok Ma Chau Spur Line with different bands once in six months (section 02), so the comparison and its rules are dropped. [D6]

## 02  What the public data can tell us

The two official datasets answer different questions. The queue feed describes current conditions in broad categories. The traffic file counts passenger trips by day. A busy day can still contain quiet periods. [S1–S5]

### A two-week check · 1–14 December 2026

Across the six pilot crossings, the Immigration Department recorded **9,688,760 trips**. Of these, 4,851,757 were departures from Hong Kong and 4,837,003 were arrivals. All 168 daily direction rows reconciled to their three passenger groups. [S4]

<!-- daily-figure -->

| Date in December | Departing HK | Arriving in HK | Both directions |
|---|---:|---:|---:|
| 1 Dec | 304,963 | 307,006 | 611,969 |
| 2 Dec | 300,792 | 304,903 | 605,695 |
| 3 Dec | 317,020 | 309,067 | 626,087 |
| 4 Dec | 378,568 | 324,842 | 703,410 |
| 5 Dec · highest total | 501,390 | 405,713 | 907,103 |
| 6 Dec | 362,671 | 478,442 | 841,113 |
| 7 Dec | 304,612 | 331,626 | 636,238 |
| 8 Dec | 293,336 | 299,944 | 593,280 |
| 9 Dec · lowest total | 273,982 | 278,551 | 552,533 |
| 10 Dec | 307,425 | 303,219 | 610,644 |
| 11 Dec | 350,646 | 298,716 | 649,362 |
| 12 Dec | 486,335 | 397,639 | 883,974 |
| 13 Dec | 344,741 | 452,774 | 797,515 |
| 14 Dec · final day | 325,276 | 344,561 | 669,837 |

<!-- end-figure -->

**What changed over the weekend?** On Saturday 5 December, departures reached 501,390. On Sunday 6 December, arrivals reached 478,442. The direction of the heavier flow switched. For someone leaving Hong Kong on Sunday evening, the daily total still cannot identify the shorter queue.

### Why the archive cannot answer “How busy was it at 18:30?”

The catalogue advertises a 15-minute update cycle. Over 14 days that gives 1,344 possible polling slots per feed. The archive listed **70 versions per feed**, five per day, at the same five clock times in both indexes. Archive version times can differ from observation times. The listings alone do not establish what happened between versions or why they were sparse. [S1, S9–S10]

> **Decision.** Leave gaps visible. Recording our own checks on a fixed schedule is deferred with the collector (D7). Never divide the daily count into quarter-hours or treat the absence of an archived version as a Normal queue.

### What the archived versions show · 1 June–15 December 2026

Draft 1.0 listed the versions but did not open them. Draft 1.1 read 924 resident and 914 visitor versions. [S10, S14]

| Measure | Result |
|---|---|
| Versions listed per feed | 989 over 198 days. 185 days have exactly five, at 00:15, 06:45, 07:15, 22:15 and 22:45. These are the opening and closing times in section 03. |
| Consecutive versions with different content | 922 of 923 (resident) and 913 of 913 (visitor). The archive behaves as if it stores a version when the content changes. The API specification does not say so. |
| Days with a Busy code at any of the six crossings | 7 of 183: 21 June (Shenzhen Bay arrivals, 16:30–23:00), 25 September (Lo Wu departures, 18:30–19:30), 12 October (Huanggang both ways, 06:00–06:15, probably a placeholder before the 06:30 opening), 14 October (Shenzhen Bay departures for visitors, 19:45–21:00), 17 October (Shenzhen Bay departures for residents, 10:00–10:30), 18 October (Huanggang departures, 13:30–15:00), 1 November (Huanggang departures for visitors, 00:45–01:45). |
| Very busy or Maintenance at the six crossings | Never. |
| Lo Wu and Lok Ma Chau Spur Line with different bands | Once, on 25 September. |
| Resident and visitor feeds | Identical, except that four of the Busy periods above appear in one feed only. |
| Schedule changes visible in the same versions | Man Kam To closed from 17:00 to 20:30 on 18 June. Lok Ma Chau Spur Line, Heung Yuen Wai and Man Kam To stayed open until about 23:00 on 7 October. Shenzhen Bay closed after 02:00 instead of midnight on 31 October and 1 November. |
| December 1–15 | Five versions a day on every date in both feeds. No Busy code, including Saturday 5 December with 907,103 trips. |

> **Consequence.** Draft 1.0’s signal rule defers the comparison when fewer than 5% of commute-window slots show different bands. The archive is far below that: Lo Wu and Lok Ma Chau Spur Line differed once in six months. Hours and disruption checks come first.

**Limits of this evidence.** The archive appears to keep a version only when the content changes, and most of its timestamps sit at quarter hours, so a Busy period shorter than one polling interval leaves no version. June to December covers a summer peak, National Day and Chung Yeung. It does not cover Christmas, New Year or Lunar New Year.

## 03  Crossings and passenger hours

Use Hong Kong passenger clearance hours on the board. Verify changes against Immigration Department notices before release. Transport connections may finish earlier. These are the published regular hours, re-checked on 16 December 2026 on a page last revised on 14 December 2026. [S2–S3, S5–S6, S13]

| Code | Traveller-facing name | Passenger hours | Treatment on the board |
|---|---|---|---|
| LWS | Lo Wu · 羅湖 | 06:30–00:00 | Rail option. Midnight ends the service day. |
| LSC | Lok Ma Chau Spur Line · 落馬洲支線 | 06:30–22:30 | Rail option. Include a search alias for Futian. |
| HGP | Huanggang · 皇崗口岸 | 24 hours | Show the current crossing and link to transport details. |
| SBC | Shenzhen Bay · 深圳灣 | 06:30–00:00 | Use passenger hours even when goods vehicles can cross all day. |
| HYW | Heung Yuen Wai · 香園圍 | 07:00–22:00 | Include Liantang as a search alias. |
| MKT | Man Kam To · 文錦渡 | 07:00–22:00 | Link to access information in details. |

### Three other codes need explicit handling

- **STK · Sha Tau Kok.** Passenger clearance is suspended until further notice. Show the reason in the crossing list. Never give it a band, even if a numerical queue code arrives.
- **LMC · former Lok Ma Chau.** Retain for historical records. The new Huanggang port opened at 06:30 on 12 October 2026, when the former passenger service was suspended. Keep LSC separate.
- **HZM · Hong Kong–Zhuhai–Macao Bridge.** The destination falls outside this corridor. Also exclude West Kowloon rail and ferry journeys from this release.

### Contract discrepancy

The nine-code dictionary includes LMC. Both retrieved JSON samples contained eight keys, omitting LMC. Parse each crossing independently. An omitted legacy key must never blank the active board. Flag a missing active key on that crossing only and log unexpected keys for review. [S2–S3]

**Service record** · The service record is one data file in the repository. It stores code, names, search aliases, effective dates, regular passenger hours, temporary overrides, official evidence URL, reviewer and review date. Every override has an end date or a review date. The owner rechecks it before holiday periods, because the archive shows hours changing without notice (section 02). [D2, D7]

## 04  The board

The page is a form stamped at the border, in a neobrutalist style. Every surface is a white plate with a heavy black edge and a hard shadow, on a sky-blue ground under a deep blue header. One status sits on each card as a sticker: a black word and a shape on a flat green, amber or red plate, and a striped grey plate for a reading that is missing. Times are in tabular figures. Pink marks the traveller's own choices and actions, and green, amber and red belong to status and warnings only. [D21, D27]

### Example screen · simulated readings

**香港 → 深圳   /   Departing Hong Kong**  
Hong Kong resident · 香港居民

| | Lo Wu · 羅湖 | Lok Ma Chau Spur Line · 落馬洲支線 |
|---|---|---|
| HK immigration | Normal · 正常 | Normal · 正常 |
| Last checked | 18:16:04 HKT | 18:16:04 HKT |
| Hours today | 06:30–00:00 | 06:30–22:30 · Closes soon 即將關閉 |
| To Hong Kong | Normal · 正常 | Normal · 正常 |

> The provider does not publish when it assessed the queue. 實際評估時間未有提供。  
> Normal usually means under 15 minutes for Hong Kong residents.

**Other crossings · To Shenzhen**

| Huanggang · 皇崗口岸 | Shenzhen Bay · 深圳灣 | Heung Yuen Wai · 香園圍 | Man Kam To · 文錦渡 |
|---|---|---|---|
| Normal · 正常 | Normal · 正常 | Normal · 正常 | Normal · 正常 |

**Actions** · To Hong Kong · Update · Change crossings · Official information

### How the traveller uses the board

1. **Start with the trip.** “To Shenzhen” reads departures from Hong Kong. “To Hong Kong” reads arrivals. Repeat the destination in words next to the arrow for screen readers.
2. **Keep two crossings, and see the rest at a glance.** The default pair is Lo Wu and Lok Ma Chau Spur Line. Any two of the six can replace them, from the selectors under the two cards, and the card just chosen is on screen from its status. A crossing that closes stays in place as “Closed · opens 06:30”. It is never swapped silently. Each card carries one small line with the same crossing’s status for the other direction, and a strip under the cards and their selectors lists the other four crossings with their status for the board’s direction.
3. **Read the band with its limits.** The category comes first, with the check time and the note that the provider gives no assessment time. The general guidance sits in details.
4. **Read the hours against the clock.** Each card says whether the crossing is open, when it closes and when it next opens. “Closes soon” appears inside 30 minutes of closing.
5. **See a disagreement.** When the feed reports non-service hours inside the published hours, or a band outside them, the card says that the feed disagrees with the published hours and links to the official notice.
6. **Check for yourself.** Each card links to the Immigration Department’s control-point page and to the Easy Boundary page for the current direction. The footer carries the open-data credit.
7. **Come back or share.** The link carries the two crossings and the direction. Pins, direction, language, the bus route and the train station are saved in the browser on this device. Nothing is stored on a server.
8. **Read the bus times.** The My bus section follows the board’s direction. “To Shenzhen” shows the stops towards the port. “To Hong Kong” shows the stops away from it.
9. **Read the train times.** The My train section follows the board’s direction too. “To Shenzhen” shows the trains that leave the chosen station for each rail crossing. “To Hong Kong” shows the trains that leave each crossing’s own station.

**All crossings at a glance.** Under the two cards, a strip lists the four crossings that are not on the board, in the order of the “Change crossings” selectors. Its heading names the direction in words, “Other crossings · To Shenzhen”, because the direction switch is at the top of the page. Each line shows the crossing’s name and its status for the board’s direction, taken from the same reading and the same hours as the cards. A closed crossing says “Closed · opens 07:00” and never shows a band. Maintenance, non-service hours and a missing entry show what the cards show. A reading that conflicts with the published hours carries the card’s warning and official link, and when the provider’s file is old the strip carries the card’s warning too. Each card also carries one small line with the same crossing’s status for the other direction, labelled “To Hong Kong” or “To Shenzhen” so that it is not read as the board’s direction. Both follow a change of direction or of crossings without a reload, and after a failed reading neither keeps a band from an earlier one. Both use the data the page already receives, so no request is added. [D25]

### Small screens and weak connections

Stack the two cards at 360 px. Use text and icons alongside colour, 44 px minimum touch targets and readable 200% text zoom. Announce changes politely without moving focus. If the feed cannot be fetched, show a banner, keep the hours and links, and never show a band from an earlier request.

**Nothing moves by itself.** The crossing cards and the strip keep their height and their place while the data arrives and whenever a reading changes, so a phone never scrolls or jumps under a traveller who is not touching it. A card’s status is as tall as a one-line status in every state, including before the first reading. A status word too wide for its line, “Very busy” in English on a phone, is set just small enough to sit on one line, whatever face the device has, and it is measured again when the card changes width. A text-only zoom leaves the word its room, but the card is narrower at 200% text, so there the word is set smaller and never below half its size. On a card narrower than 20rem the status of the other direction sits under its label; from 20rem Normal, Busy, Very busy and Unavailable sit beside it. In the strip the status sits under the crossing’s name at every width. The bus heading keeps room for two lines and the list’s space is held while the times load and after the feed fails, each to the height of B10 towards 皇崗口岸. Once the route’s stops are known, every stop stands in its row with three dashed tickets, so the list keeps its height when the times arrive, at 320 px too. Another route or direction may still change the height of the bus section when the route’s name or its stops arrive. A stop with no bus left is as tall as a stop with a time. The states that add or change a line still change the height: the long words, which may take two lines, a warning, and the banner when the feed cannot be reached. [D32]

### My bus

**Example · B10 towards 皇崗口岸, as the feed returned it at 10:52 HKT on 16 December 2026**

| Stop | Next three buses |
|---|---|
| 葵翠邨總站 Kwai Tsui Estate Bus Terminus | 10:58 scheduled · 11:04 scheduled · 11:10 scheduled |
| 青衣站 Tsing Yi Station | 11:00 · 11:05 scheduled · 11:08 |
| 大欖隧道轉車站 Tai Lam Tunnel BBI | 10:52 · 10:58 · 11:00 |
| 皇崗口岸 Huanggang Port | 10:54 · 10:57 |

Data time 10:51:18. “Scheduled” means the time comes from the timetable, not from a live bus. A time already past is left out, and it drops off the moment it passes. On the board a scheduled time carries a small underlined s, with that explanation under the list.

**Example · B13 towards 皇崗口岸, as the Citybus feed returned it at 11:45 HKT on 17 December 2026**

The list holds all 42 stops. The first two and the last are shown.

| Stop | Next three buses |
|---|---|
| 小西灣 (藍灣半島) Siu Sai Wan (Island Resort) | 12:00 · 12:20 |
| 富景花園, 小西灣道 Fullview Garden, Siu Sai Wan Road | 11:47 · 12:02 · 12:22 |
| 皇崗口岸 Huanggang Port | 12:01 |

Data time 11:45:15. Citybus sends no remark for a timetable time, so none of its times carries an s.

**Example · B12 towards 皇崗口岸, as the New Lantao Bus feed returned it at 13:55 HKT on 17 December 2026**

The list holds all 21 stops. The first and the last are shown.

| Stop | Next three buses |
|---|---|
| 烏溪沙站 Wu Kai Sha Station | 14:00 scheduled · 14:15 scheduled · 14:30 scheduled |
| 皇崗口岸 Huanggang Port | 14:09 · 14:25 · 14:40 |

Data time 13:55:57. New Lantao Bus tells whether a bus has left its first stop. The three at Wu Kai Sha had not, so they are timetable times.

While the times are on their way, the list already shows every stop with dashed tickets in place of the buses, so a stop name that wraps on a narrow phone does not move the page when the times arrive.

### My train

**Example · the East Rail Line towards each port, as the feed returned it at 10:30 HKT on 17 December 2026, from Hung Hom**

| Crossing | Next trains from Hung Hom | Last train |
|---|---|---|
| Lo Wu · 羅湖 | 10:33 · 10:35 · 10:37 | 23:07 |
| Lok Ma Chau Spur Line · 落馬洲支線 | 10:31 · 10:37 | 21:35 |

Train data time 10:30:01. A train bound anywhere else is left out, and so is the fourth train.

The section follows the board’s direction, as the bus section does. “To Hong Kong” reads the station of each crossing, Lo Wu and Lok Ma Chau, and shows every train that leaves it, wherever that train ends. The last train then is the last one towards Hong Kong: 00:30 from Lo Wu and 22:55 from Lok Ma Chau. The station is asked for only on the way to Shenzhen, so its selector is shown only then.

The station is chosen in the section’s heading and saved in the browser, like the bus route. A traveller can start from any East Rail station but the two at the border. The section shows a row only for a crossing that a railway reaches, so it disappears when neither crossing on the board has one, and it then asks for nothing.

**Why the last train is on the board.** Lok Ma Chau Spur Line closes at 22:30, but the last train there leaves Hung Hom at 21:35 and Kowloon Tong at 21:41. Until now the card could say the crossing was open when no train would reach it that night. The last-train times are MTR’s published timetable, not a live reading. [D29, S21]

## 05  First-release requirements

Every row is a release condition.

| ID | Requirement | Acceptance condition |
|---|---|---|
| R01 | Direction | “To Shenzhen” reads `depQueue`. “To Hong Kong” reads `arrQueue`. A slower response for the old direction never overwrites the new one. |
| R02 | Two crossings | Any two distinct crossings out of the six can be pinned. The default is Lo Wu and Lok Ma Chau Spur Line. A closed crossing stays pinned and is labelled closed. The selectors sit under the two cards, and after a choice the chosen card is on screen from its status. [D28] |
| R03 | Band and check time | Each card shows the band from section 06, the fetch time in Hong Kong time and the note that the provider gives no assessment time. |
| R04 | Hours | Each card shows open or closed now, the closing time and the next opening time. “Closes soon” appears from 30 minutes before closing. A 24-hour service never shows a midnight closure. |
| R05 | Disagreement | A reading that conflicts with the hours shows a warning and an official link above the reported code. A suspended crossing shows the reason and never a band. |
| R06 | Official links | Each card links to the Immigration Department control-point page and to the Easy Boundary page for the current direction. The page carries the open-data credit. |
| R07 | Settings | Pins, direction and language are saved in the browser. “Clear settings” erases them. The board works with its defaults when storage is refused. |
| R08 | Languages | English and Traditional Chinese, switchable without losing the pins. Labels follow the Immigration Department dictionary. |
| R09 | Failure | When the feed cannot be fetched or fails validation, the affected card shows Unavailable with hours and links. No earlier band is reused. |
| R10 | Refresh | The board recalculates when a time boundary passes, when the tab resumes and after each new reading. |
| R11 | Provider rebuild time | Details show when the provider’s file was last rebuilt. If that was 30 minutes or more before the fetch, the card shows a warning. |
| R12 | Update | An Update control beside the check time fetches from the provider at once, bypassing the 60-second cache, and shows the new time. It never causes more than one provider request every 10 seconds. Automatic refresh continues. [D15] |
| R13 | My bus | Under the two cards, the section lists the chosen route’s stops in order for the board’s direction, each with its next three arrival times. B10 is the default route. Any KMB, Long Win, Citybus or New Lantao Bus route number can replace it, and the choice is saved in the browser. A route none of the feeds lists says so and shows no times. [D18, D31] |
| R14 | Bus display rules | A time whose remark is “Scheduled Bus” carries a “scheduled” tag. A time already past is left out. The section shows the feed’s own data time. It never estimates a time and never says how full a bus or a stop is. Citybus sends no remark for a timetable time, so a time of a Citybus route carries no tag. A New Lantao Bus time whose bus has not left the first stop is a timetable time too and carries the tag. |
| R15 | Bus failure | When the feed cannot be fetched or its data time is more than 5 minutes old, the section says bus times are unavailable and shows nothing else. For a Citybus or New Lantao Bus route the feed counts as fetched only when every stop of the direction has answered, after one more try for a lost answer. A way with no stops at all counts as unavailable. The crossing cards are not affected. |
| R16 | Other crossings at a glance | Under the two cards, a strip lists the four crossings that are not on the board, in the order of the “Change crossings” selectors, each with its status for the board’s direction under a heading that names the direction. A closed crossing says “Closed · opens 07:00” and never shows a band. A missing entry shows Unavailable. A reading that conflicts with the published hours shows the card’s warning and official link under its own crossing, at every width, and an old provider file shows the card’s warning. No earlier status is reused after a failure. [D25] |
| R17 | Other direction | Each card carries one small line with the same crossing’s status for the other direction, under a label that names that direction. It follows the same rules as the strip. [D25] |
| R18 | My train | A section under the bus section lists each rail crossing on the board with its next three trains and its published last train. “To Shenzhen” shows the trains that leave the chosen East Rail station and are bound for the crossing. “To Hong Kong” shows every train that leaves the crossing’s own station. The station is chosen in the section, which asks for it only on the way to Shenzhen, and it is saved in the browser. The last train is the time in MTR’s published timetable (section 06). [D29] |
| R19 | Train display rules | A time already past is left out. The section shows the feed’s own data time. While MTR reports special train arrangements on the line, the section says so and links to MTR’s notice. It never estimates a time. When the feed cannot be fetched, cannot be read, or its data time is more than 2 minutes old, the section says train times are unavailable and shows no time. On the way back this holds for each crossing on its own, so one station’s failure does not hide the other’s trains. The crossing cards and the bus section are not affected. The 2 minutes stays provisional until a week of use confirms the feed’s cadence. [D29] |
| R20 | Page keeps still | The crossing cards and the strip keep their height and their place when the first reading or the bus times arrive, when a status changes between Normal, Busy, Very busy and Unavailable, and when a stop has no bus left or the bus feed fails. The bus heading and the bus list keep theirs through the same changes for B10 towards 皇崗口岸, on a 360 px phone and on a wide screen. At 200% text a status word on a phone is set smaller to stay on one line, and never below half its size. [D32] |

## 06  How a reading becomes a label

Use the resident JSON. Read `depQueue` for Hong Kong → Shenzhen and `arrQueue` for Shenzhen → Hong Kong. [S1–S3]

| Code | Label | Guidance for Hong Kong residents |
|---|---|---|
| 0 | Normal · 正常 | Usually under 15 min |
| 1 | Busy · 繁忙 | Usually under 30 min |
| 2 | Very busy · 非常繁忙 | Usually 30 min or more |
| 4 | System under maintenance · 系統維護中 | No estimate |
| 99 | Non service hours · 非服務時間 | No estimate |
| Other or absent | Unavailable · 暫無資料 | No estimate |

The dictionary’s own wording is “System Under Maintenance” and “Non Service Hours”. Do not invent a lower bound for Busy. Display the category first, with the general guidance in details. A code of 0 is a Normal assessment. It never means zero minutes or zero people. [S2]

**Check time and source time.** The JSON body has no observation timestamp. Record the time the server fetched a valid reading as `checked_at` and show it as “Last checked”. Return `source_at` as null, and show “The provider does not publish when it assessed the queue. 實際評估時間未有提供”. A successful fetch cannot prove when a queue was assessed. [S3]

**Provider rebuild time (D14).** The response carries `Last-Modified` and `Cache-Control: s-maxage=300`, with no `ETag`. Two observed values, 00:40:30 and 07:55:31 HKT, each fell on a quarter hour and each was later than the last change to any code. `Last-Modified` shows when the file was rebuilt, not when a crossing was assessed. Show it in details as “Provider file last rebuilt HH:MM”. If it is 30 minutes old or older at fetch time, add “The provider’s file has not been rebuilt since HH:MM”. The 30-minute figure stays provisional until a week of use confirms the rebuild cadence.

**Age.** A reading is rendered at request time and cached for at most 60 seconds (section 07). The board asks again every 45 seconds, a little inside the cache’s 60 seconds, so a reading is not left on screen for two whole periods. It also refreshes on tab resume. An Update control fetches from the provider at once, bypassing the cache, but never more than once every 10 seconds. The browser cannot make an older reading current.

**Hours.** Use Asia/Hong_Kong time and a half-open interval. At 22:30, LSC is closed. At midnight, LWS is closed. For a 24-hour service, do not create an artificial midnight closure. “Closes soon” covers the last 30 minutes of service. This buffer is conservative. The traveller still needs to check connections.

**Parsing.** Parse each crossing independently. An omitted legacy key never blanks the board. A missing active key makes that card Unavailable. Log unexpected keys for review without showing them. Reject an HTML body, invalid JSON or duplicate keys as a failed fetch. Accept integers only. An unknown code cannot produce a band.

**No comparison.** The two cards sit side by side and the traveller reads them. The board makes no statement about which queue is lighter. [D6]

**Bus times.** The My bus section reads the KMB and Long Win feed directly from the browser. For a route that feed does not list it reads the Citybus feed, and then the New Lantao Bus feed (section 07). [S17, S22, S23]

- KMB and Long Win: one request, `route-eta/{route}/{service_type}`, returns both directions for one service type. Each record has a stop sequence, a destination, a timestamp to the second for each of three buses, a remark and a data time.
- A route number is resolved once, when it is chosen. The KMB feed’s route list, `route/`, gives the lowest service type of each direction. The list held 771 route numbers on 16 December 2026, and 183 of them have more than one service type. A route it does not list is asked of Citybus, `route/CTB/{route}`, which lists each route once from its origin to its destination, and then of New Lantao Bus, `route.php?action=list`, which lists each way of a route as a route of its own with a number of its own. A route none of them lists shows “not in the feeds” and no times. [S17, S22, S23]
- Stop names come from `route-stop/{route}/{outbound or inbound}/{service_type}` and `stop/{stop}` at KMB, from `route-stop/CTB/{route}/{outbound or inbound}` and `stop/{stop}` at Citybus, and from `stop.php?action=list&routeId={way}` at New Lantao Bus, which names each stop in the same file. Keep them in the browser.
- Citybus has no file for a whole route. One request, `eta/CTB/{stop}/{route}`, returns up to three times of one stop, so each refresh asks for every stop of the board’s direction: 42 for B13 towards the port. A lost answer is asked for once more, and one lost twice leaves the section unavailable. The answers are read as one, with the oldest of their data times as the data time.
- New Lantao Bus has no file for a whole route either. One request, `stop.php?action=estimatedArrivals&routeId={way}&stopId={stop}&language=en`, returns up to three arrivals of one stop, each with the moment it was estimated, written in Hong Kong time without a zone. The oldest of the way is the data time. When no bus is due the feed answers an empty list with no time at all, as it did for every stop of B2X at 13:51 on 17 December 2026. The time the answer came then stands as the data time. A cache stands before the feed for about half a minute, so that time can be that much late. An answer is failed when its list is missing, when its arrivals come without a time that can be read, or without a moment that can be read, because none of them can be shown as current. The feed cannot tell the two passings of a stop on a loop apart, so both get its times. A stop the feed lists without a name fails the lookup, as it does at the other two companies. The feed lists three route numbers with more than two ways, 11, 3M and 4. None is a border route, and the board keeps to the way whose number it chose, so the stops and the times are of one way.
- Each arrival row is numbered by the stop it was asked for, because a trip that skips stops numbers the same stop differently. On B13 the rapid trips reach 皇崗口岸 as stop 32, not 42, and 32 is another stop’s place on the list. A loop that lists one stop twice is the exception: there the feed numbers each passing apart, and a row keeps its own number.
- An answer lost on the way is asked for once more, for every file of every feed, and a stop is asked for once even where a loop lists it twice. Looking B13 up takes 82 answers from Citybus and B12 24 from New Lantao Bus, so one lost answer would otherwise leave the route unavailable until it is typed again. A feed that answers with an error, such as 429, is not asked again at once. A file that has not arrived after ten seconds counts as lost, because one request that hangs would hold the whole way on “Loading” until the next refresh. A browser without the timeout, Safari before 16, waits as long as it did before.
- A direction counts as towards the port when its stop list ends at a port name of the service record. When neither does, it counts when its destination in the route list is one. A feed may spell a port name in lower case or add to it. A route that serves no port uses its outbound direction for “To Shenzhen”.
- The stop lists come first because a feed can disagree with itself. On 17 December 2026 Citybus’s route record for B3M called the outbound run the one that leaves 深圳灣口岸, but the only stop list it published is a loop that ends back at the port.
- A route the feed lists with stops on one way only, as B3M, shows that way and says bus times are unavailable on the other. One with no stops at all, as B7X, says so both ways.
- Only an empty record means that Citybus does not run a route, and only an empty list that New Lantao Bus does not. A record that cannot be read, like a data time that is text but not a date, is a failed answer, and the section says bus times are unavailable.
- A saved route is kept only with its number in the form the board writes it, one to six capital letters or digits, because the number goes into the feed’s address.
- “Scheduled Bus” (原定班次) means a timetable time, not a live bus. Citybus sends no remark at all, on a timetable time too. New Lantao Bus tells instead whether the bus has left the first stop. One that has not is still the timetable’s, so its time is marked the same way.
- Bypass the browser cache. The KMB feed allows caching for five minutes while it updates every minute, and Citybus for 45 seconds.
- The 5-minute limit in R15 stays provisional until a week of use confirms the feeds’ cadence.
- The list holds its height before the times arrive: once the route is known, every stop stands in its row with three dashed tickets. On a phone the tickets sit closer together, because three with their timetable marks did not fit one line at 320 px.

**Trains.** The My train section reads MTR’s next-train feed directly from the browser (section 07). [S20]

- One request per station, `getSchedule.php?line=EAL&sta=<station>`, returns up to four trains in each direction with a destination code, a time to the second and a data time. The catalogue says the feed updates every ten seconds.
- “To Shenzhen” needs one request, for the chosen station, and keeps the trains bound for each crossing’s station. “To Hong Kong” needs one request for each rail crossing on the board and keeps every train towards Hong Kong.
- The feed sends station codes only, so the fifteen East Rail stations that run every day, with their names, are a list in the page. Racecourse runs on race days only and is not listed. The two border stations are listed, because the way back starts from them, but a traveller cannot choose one as the station to start from.
- The feed writes times in Hong Kong time without a zone. The zone is added before a time is read. As with the buses, a phone whose clock is wrong by more than the limit sees “unavailable”, and a phone that runs slow keeps a departed train listed a little longer.
- Status 0 carries a message instead of trains. Only an address on MTR’s own site becomes a link.
- **Last train.** A table in the page holds the last train of the day from each station to Lo Wu and to Lok Ma Chau, and the last train from each of the two towards Hong Kong. The times come from MTR’s service hours search, which gives one time for every day. MTR lets no passenger through the gates in the five minutes before the last train leaves. Re-check the table before holidays, like the crossing hours: on New Year’s Eve MTR extends the East Rail Line to Lo Wu. [S21]
- The 2-minute limit in R19 is provisional for the same reason as the bus limit.

## 07  Build and hosting

**Decided.**

- The feed sends no `Access-Control-Allow-Origin` header, so a browser cannot read it directly. One server-side route fetches the resident feed when a page or a reading is requested, with a 10-second timeout.
- One successful fetch is cached and shared for at most 60 seconds. Nothing is stored beyond that. The board has no schedule, no collector, no database and no board API in the first release. The sampler below is a separate, read-only exception. [D7, D9, D30]
- The service record (section 03) is one data file in the repository. A change ships with a deploy.
- The page sets a Content-Security-Policy with no third-party scripts, sets standard security headers and uses no cookies. It collects no analytics, no location and no personal trip history. The board’s own code logs no query strings; whether Vercel’s request logs record them was not checked. The browser may connect to the board’s own route, the KMB feed, and the host of MTR’s, Citybus’s and New Lantao Bus’s feeds, and to nothing else. [D24, D29, D31]
- The page credits the provider and DATA.GOV.HK as the terms require. [S12]

**Host and stack.** [D12, D19, D24, S19]

- Vercel on the Hobby plan. Cloudflare Workers was the host until D24 on 16 December 2026.
- The page is HTML, CSS and a small script served as static files from every Vercel region. Requests for them do not use the function quota.
- One route, `GET /api/reading`, is TypeScript with no web framework. `api/reading.ts` hands Vercel the handler in `src/worker/`. Vercel keeps import paths as written, so the files behind the route import each other with a `.js` extension although they are `.ts`. It fetches the feed and returns every crossing in both directions with `checked_at`, a null `source_at` and the provider’s `Last-Modified` as `rebuilt_at`. `?fresh=1` serves the Update control. The cache is the memory of the function instance, so it is shared only where that instance runs. The route runs in Vercel’s Hong Kong region, `hkg1`. The browser asks for it when the page loads, every 45 seconds and when the tab resumes. [D20]
- Keep the route trivial and use no framework. A page view makes at most one function request every 45 seconds, far below any plan quota.
- The response headers that `public/_headers` held are in `vercel.json`.
- Tooling [D19]: pnpm, strict TypeScript, Vitest for unit and route tests, Playwright for browser tests, ESLint, Prettier and esbuild for the one browser script. There is no runtime dependency. The Vercel CLI deploys, and `scripts/dev-server.mjs` serves the page and the route locally without a login. GitHub Actions runs the checks, the coverage threshold and the browser tests on every push and pull request. [D26]
- Address [D22]: the free `vercel.app` address first. Vercel says such domains can be blocked on mainland networks, so the owner tests it once from Shenzhen before deciding on a custom domain. [S19]

**Database.** None in the first release. If one is needed later, the plan was Cloudflare D1 (S16), and the choice is reopened with D7 or D9. A 15-minute collector would add about 770 rows a day per feed, under 1% of the free plan’s daily writes, and roughly 20 MB a year against a 500 MB limit per database. [D13, S16]

**Bus data.** The My bus section calls the KMB and Long Win feed, the Citybus feed and the New Lantao Bus feed from the browser. All three allow cross-origin requests, so no server route is involved. The page’s Content-Security-Policy names the two hosts in `connect-src`. [D18, D31, S17, S22, S23]

**Train data.** The My train section calls MTR’s next-train feed from the browser in the same way. It needs no key and no server route. [D29, S20]

**Sampler.** A scheduled GitHub Actions workflow asks the board’s own reading route for the queue feed every five minutes, six times a day, and keeps each run’s lines as a run artifact for 90 days. Each run covers about 220 minutes and keeps what it has even when it is cut short. It pushes nothing, because every push to the repository starts a Vercel preview, and it changes nothing the board serves. It is a read-only collector that exists for this document’s evidence: the rebuild cadence behind the 30-minute warning (D14) and the queue codes of the holiday period, which the government’s archive keeps in about five versions a day (section 02). It reopens D7 only that far. Switch it off once the holiday period has been read. [D30]

## 08  Tests and launch checks

Use a fixed Hong Kong clock and synthetic feeds. Treat a wrong direction, or a band presented as current for a closed crossing, as a release blocker.

| ID | Test input | Expected outcome |
|---|---|---|
| T01 | Resident LWS arrival 2, departure 0. Switch direction twice, with the first response arriving late. | To Hong Kong shows Very busy. To Shenzhen shows Normal. The late response never overwrites the current direction. |
| T02 | At 22:00, 22:29 and 22:30, LSC. | Closes soon at 22:00 and 22:29. Closed at 22:30, with the next opening time. |
| T03 | At 00:00, LWS and HGP. At 06:59 and 07:00, HYW. | LWS is closed and HGP remains open. HYW opens at 07:00. |
| T04 | 99 inside scheduled hours, then 0 outside them. | The conflict warning and the official link appear above the reported code. |
| T05 | Return 4, 99, a string, null or an unexpected integer during service. | Maintenance, non-service hours, or Unavailable. None produces a wait band. |
| T06 | Omit LMC, then omit an active SBC key. Add an unknown key. | The first omission changes nothing. The SBC card is Unavailable. The unknown key is logged and not shown. |
| T07 | Timeout, HTML body, invalid JSON. | The card shows Unavailable with hours and links. No earlier band is reused. |
| T08 | Refuse local storage. Open a shared link. Switch language. Zoom to 200%. | Defaults apply. The link opens the right crossings and direction. No meaning depends on colour. At 200% text a status word keeps at least half its size. |
| T09 | Two requests within 60 seconds, then one after. | The first pair shares one upstream fetch. The third fetches again. |
| T10 | `Last-Modified` 29, 30 and 45 minutes before the fetch. | No warning at 29. The rebuild warning appears at 30 and 45, and the rebuild time shows in details. |
| T11 | Press Update 5 seconds after an automatic refresh, then again 3 seconds later. | The first press returns a freshly fetched reading with a later check time. The second press causes no provider request. |
| T12 | Bus feed returns three buses at each stop, one with the “Scheduled Bus” remark, and one time already past. Data time 30 seconds old. | Each stop shows up to three times in order. The past time is left out. The scheduled time carries a tag. The section shows the data time. |
| T13 | Bus feed fails. Then it returns a data time 6 minutes old. Then it answers, and fails on the next request. | The section says bus times are unavailable and shows nothing else, in every case. Nothing of an earlier answer stays on screen. The crossing cards still show their readings. |
| T14 | Switch the board from To Shenzhen to To Hong Kong. | The section changes from the stops towards 皇崗口岸 to the stops towards Kwai Fong (Kwai Tsui Estate). |
| T15 | Choose a route no feed lists, such as B99. | The section says the route is not in the feeds and shows no times. The crossing cards still show their readings. |
| T16 | All six crossings in the feed. The four not on the board report a band, maintenance, non-service hours and a missing entry. Switch direction, move one of the four onto the board, then switch language. | The strip lists the other four crossings in the selectors’ order, each with its status for the board’s direction, under a heading that names the direction. The heading and the statuses follow the direction. The moved crossing leaves the strip and the crossing it replaced joins it, all on the same page. |
| T17 | Lo Wu with different codes for the two directions. Then at 23:15, three crossings closed by their hours while the feed still reports a band for each. | Each card shows the same crossing’s status for the other direction under a label that names that direction, and the label changes with the board’s direction. In the strip and on the card’s line, a closed crossing says “Closed · opens 07:00” and never shows a band. |
| T18 | On a phone-sized window, reach the second selector and choose another crossing, then press “Clear settings”. On a wide screen, with the cards in view, choose another crossing. | The selectors sit between the two cards and the strip. On the phone the chosen card was above the screen and is now on it from its status, and the focus is still on the selector. “Clear settings” brings the first card back the same way. On the wide screen the page does not move. |
| T19 | Train feed returns five trains towards the border at the chosen station, one of them bound elsewhere, and three towards Hong Kong at each border station, one of them ending at Hung Hom. Switch direction. Choose another station and reload. | On the way to Shenzhen, each rail crossing’s row shows its next three trains from the chosen station and its published last train, and only that station is asked for. The station selector is not shown on the way back. On the way back each row shows every train that leaves the crossing’s own station, those stations are asked for, and Lo Wu’s last train reads 00:30. The new station is still chosen after the reload. |
| T20 | Train feed fails. Then it returns a data time 2 minutes and 4 seconds old. Then, on the way back, one border station’s reply cannot be read. Then the feed reports special arrangements with an address on MTR’s site, and with an address on another site. | The section says train times are unavailable, shows no time, and a screen reader is told so. The crossing cards keep their readings. On the way back the other crossing keeps its trains and only its own row says so. The special arrangements are reported with a link to MTR’s notice. An address on another site never becomes a link. |
| T21 | Choose B13 while the KMB feed does not list it and the Citybus feed does. Switch direction, then reload. | Under To Shenzhen the heading names 皇崗口岸 and the inbound stops are listed, each with its times, and the other way’s times at a stop that both ways serve are left out. No time carries a tag. Under To Hong Kong the outbound stops are listed towards Siu Sai Wan. Only the stops of the shown way are asked for. The time of a rapid trip, which the feed numbers as another stop’s place, stays with the port. After the reload the route is not looked up again. |
| T22 | Lose the Citybus answer of one stop once, then lose it on both attempts. | The first loss is asked for again and every stop shows its times. The second leaves the section saying bus times are unavailable, with no stop, while the crossing cards still show their readings. |
| T23 | On a 360 px phone, hold the reading, the route lookup and the bus times back, then let each arrive. Change every crossing to Busy, to Very busy, to a missing entry and back to Very busy. Stretch the word wider than any device’s face draws it, then widen the screen. Remove every time of one stop, then fail the bus feed. Return to Normal, then Very busy, and narrow and widen the card again. Run all of it a second time with every size notification silenced. | The page’s height and the place of every panel are the same before and after each step, and so is the height of the list of stops when one has no bus left. The stretched word and the very busy word sit on one line: smaller on the phone, and back on the wide card at the size it first gave them. That holds without a size notification too, because the board looks at the window’s width on each paint it makes. |
| T24 | Choose B12 while the KMB and Citybus feeds do not list it and the New Lantao Bus feed does. Switch direction. | Each way’s stops are listed towards its end, and each stop shows its times. A bus that has not left the first stop carries the tag and one that has does not. Each way is asked for by the number the feed gives it. |
| Layout | On a 320 px, a 360 px and a 1280 px window, hold back the bus times, with one stop left without a bus, and the trains. | The bus list and the train panel have the same height before and after each answer, so nothing below them moves. |

The unit tests cover what the browser tests do not: a stop that stands twice on a loop, a rapid trip numbered as another stop’s place, a lost answer during the lookup, a feed that refuses with 429 and is not asked again, a data time that is not a date, a route record that cannot be read, a saved route number in another form, a KMB route whose stop lists disagree with its record, a New Lantao Bus stop the feed has no departure for, a way with no departure at all, an answer without its list, a file that hangs, arrivals without a time that can be read, a stop a loop lists twice on a New Lantao Bus route, a route of more than two ways, and a stop the feed lists without a name.

**Launch checks.** [D11]

- Every test in this section passes on every change to the mappings, the service record or the rules. T18 belongs to Draft 2.5.
- A self-use log covers the holiday period: what the board showed, what the official pages said, and every disagreement. It also notes the feed’s `Last-Modified` at each use, to confirm or change the 30-minute figure, and how close the bus times were to the buses that came. For a Citybus or New Lantao Bus route it notes every time the section said bus times were unavailable, to learn whether one answer per stop holds up on a phone.
- After the holiday period, read the sampler’s runs (D30) to settle the 30-minute figure, and the 2 minutes of R19 and the 5 minutes of R15 from a week of use.
- When the feed fails, the page still shows hours and links.

**Stop condition.** If a wrong direction, a stale reading shown as current, or a closed crossing shown as open reaches the user, switch off the band display. Keep the hours and the links. Reproduce the issue, add a regression test and verify the fix before restoring it.

## 09  Sources and verification notes

Reviewed on 15 December 2026 and re-verified on 16 December 2026. The links below point to the official sources used for the requirements. Queue samples are snapshots. The product rules in sections 03 to 08 are design decisions.

| Ref | Source and links | What was checked |
|---|---|---|
| S1 | [Queue catalogue](https://data.gov.hk/en-data/dataset/hk-immd-set28-land-boundary-control-points-waiting-time) | The Immigration Department lists two JSON feeds and a 15-minute update cycle. |
| S2 | [Queue dictionary](https://www.immd.gov.hk/opendata/eng/transport/immigration_clearance/data_dictionary_for_land_boundary_control_points_waiting_time.pdf) | Direction fields, codes and separate time guidance for residents and visitors. |
| S3 | [Resident JSON](https://secure1.info.gov.hk/immd/mobileapps/2bb9ae17/data/CPQueueTimeR.json) · [Visitor JSON](https://secure1.info.gov.hk/immd/mobileapps/2bb9ae17/data/CPQueueTimeV.json) | Both sampled bodies had eight crossing keys and no observation time. The response carries `Last-Modified` and a five-minute shared cache, and no CORS header (sections 06 and 07). |
| S4 | [Traffic catalogue](https://data.gov.hk/en-data/dataset/hk-immd-set5-statistics-daily-passenger-traffic) · [Field guide](https://www.immd.gov.hk/opendata/eng/transport/immigration_clearance/data_specification_for_statistics_on_daily_passenger_traffic.pdf) · [English CSV](https://www.immd.gov.hk/opendata/eng/transport/immigration_clearance/statistics_on_daily_passenger_traffic.csv) | Daily trips by date, direction, control point and group. Source of the calculations in sections 02 and A2. File facts are in A2. |
| S5 | [ImmD control points](https://www.immd.gov.hk/eng/contactus/control_points.html) | Passenger hours and Sha Tau Kok suspension. |
| S6 | [Huanggang opening notice](https://www.info.gov.hk/gia/general/202610/09/P2026100900281.htm) | Effective time and former Lok Ma Chau passenger service suspension. The notice is written in the future tense. The opening is corroborated by the S4 file, where Huanggang rows begin and Lok Ma Chau rows end on 12 October. |
| S7 | [Easy Boundary launch](https://www.info.gov.hk/gia/general/202509/22/P2025092200643p.htm) | Existing product, clearance information and access to Shenzhen’s iPort. Easy Boundary is a web page run by the Security Bureau. Its outbound link is the S8 page. |
| S8 | [Leaving HK](https://www.sb.gov.hk/eng/bwt/status.html?type=outbound) · [Entering HK](https://www.sb.gov.hk/eng/bwt/status.html?type=inbound) | Direction-specific official checks. Verify the Shenzhen-side link on mobile before rollout. Each page is the same grid of eight control points with Hong Kong Resident and Visitor lights, operating hours and a Departure and Arrival switch. It needs JavaScript. |
| S9 | [Historical archive API](https://data.gov.hk/en/help/api-spec) | The version listing returns archived file timestamps for a specified date interval. |
| S10 | [Resident index](https://app.data.gov.hk/v1/historical-archive/list-file-versions?url=https%3A%2F%2Fsecure1.info.gov.hk%2Fimmd%2Fmobileapps%2F2bb9ae17%2Fdata%2FCPQueueTimeR.json&start=20261201&end=20261214) · [Visitor index](https://app.data.gov.hk/v1/historical-archive/list-file-versions?url=https%3A%2F%2Fsecure1.info.gov.hk%2Fimmd%2Fmobileapps%2F2bb9ae17%2Fdata%2FCPQueueTimeV.json&start=20261201&end=20261214) | The 1–14 December listings each returned 70 unique timestamps. Draft 1.0 did not open the files. See S14 and section 02 for the read on 16 December 2026. |
| S11 | [Traffic snapshots](https://data.gov.hk/en-data/dataset/hk-td-tis_2-traffic-snapshot-images) | Transport Department images show traffic on major roads. |
| S12 | [DATA.GOV.HK terms](https://data.gov.hk/en/terms-and-conditions) | Credit the provider and platform. Preserve the rights acknowledgement in app views and exports. |
| S13 | [Futian](https://www.immd.gov.hk/publications/a_report_2024/en/chapter3.html) · [Liantang](https://www.devb.gov.hk/en/sdev/press/index_id_10317.html) | Official names for the Shenzhen counterparts of LSC and HYW. |
| S14 | [Archive download](https://data.gov.hk/en/help/api-spec) | `get-file` returns a stored version, or a zip for a month or a date. 989 versions per feed were listed for 1 June–15 December 2026. Timestamps are Hong Kong time. |
| S15 | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [Static assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) | Free plan: 100,000 requests a day and 10 ms of CPU time per request. Requests to static assets are free and unlimited. Server-side rendering typically uses 10–20 ms of CPU. Read on 16 December 2026 through a documentation index. Used for the Cloudflare host until D24. |
| S16 | [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) | Free plan: 10 databases of 500 MB each, 5 GB per account, 5 million rows read and 100,000 rows written a day, 7 days of Time Travel. Read on 16 December 2026 through a documentation index. Deferred with D13. |
| S17 | [KMB and Long Win arrival data](https://data.gov.hk/en-data/dataset/hk-td-tis_21-etakmb) · [B10 route notice](https://www.td.gov.hk/filemanager/en/content_13/TA_Introduction%20of%20KMB%20B10%20wef%2020261012_v1_CN.pdf) | `https://data.etabus.gov.hk/v1/transport/kmb/route-eta/B10/1` needs no key and allows browser access. It returns a timestamp to the second for three buses at each stop, with a “Scheduled Bus” remark. The catalogue says the data updates every minute. B10 is a KMB route from Kwai Tsui Estate to Huanggang Port, running 06:00–00:30 since 12 October 2026. The feed lists four stops towards the port and five away from it, two of them at Tai Lam Tunnel BBI. The feed’s route list held 771 route numbers on 16 December 2026. It includes some Long Win routes and not others: A11 is absent, and its arrival request returns an empty list. No official dataset measures how full a bus or a stop is. Checked on 16 December 2026. |
| S18 | [GreatFire: workers.dev in mainland China](https://en.greatfire.org/domain/workers.dev) | GreatFire reports every workers.dev address it could reach a verdict on, 236 of them, as blocked in mainland China, from 2,278 tests since 2019. The most recent test was on 12 December 2026. Read on 16 December 2026 from a search result’s excerpt, not from the page. Used for D22 until D24. |
| S19 | [Vercel regions](https://vercel.com/docs/regions) | 19 compute regions. Functions default to `iad1`, and a Hobby project can pick one region; `hkg1` is Hong Kong. Vercel has no points of presence in mainland China and says `.vercel.app` domains can be blocked there; a custom domain is less likely to be blocked. Read on 16 December 2026. |
| S20 | [Real-time MTR train information](https://data.gov.hk/en-data/dataset/mtr-data2-nexttrain-data) · [Next Train API specification](https://opendata.mtr.com.hk/doc/Next_Train_API_Spec_v1.7.pdf) | MTR Corporation’s next-train feed on DATA.GOV.HK: `https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=EAL&sta=<station>` needs no key and sends `Access-Control-Allow-Origin: *`, so a browser can read it. The catalogue says it updates every 10 seconds, and the answer allows caching for 10 seconds. Up to four trains per direction, each with a destination code, a time to the second and a data time. Checked on 17 December 2026. |
| S21 | [MTR service hours search](https://www.mtr.com.hk/en/customer/services/service_hours_search.php?query_type=search&station=64) | MTR’s own first and last train times for each station, one set for every day. The page notes that passengers may not pass the entry gates less than five minutes before the last train leaves. Read on 17 December 2026 for all fifteen East Rail stations; the times are in `src/client/train.ts`. |
| S22 | [Citybus arrival data](https://data.gov.hk/en-data/dataset/ctb-eta-transport-realtime-eta) · [API specifications](https://www.citybus.com.hk/datagovhk/bus_eta_api_specifications.pdf) · [Data dictionary](https://www.citybus.com.hk/datagovhk/bus_eta_data_dictionary.pdf) | `https://rt.data.gov.hk/v2/transport/citybus/` needs no key and allows browser access, from any origin. It has no file for a whole route: `eta/CTB/{stop}/{route}` returns up to three times of one stop, and an empty list when no bus is due. B13 is a Citybus route from Siu Sai Wan (Island Resort) to Huanggang Port since 12 October 2026, with 42 stops on the way to the port and 39 away from it. All 42 requests sent at once from Chromium answered in 0.2 to 2.0 seconds, with no failure in 252 requests. The route list held 408 routes, among them the border routes B3, B3A, B3M, B3X, B7, B7X, B8, B13, B14 and B15, and A11, which the KMB feed lacks. A route it does not list comes back as an empty item. Every arrival remark was empty, on timetable-exact times at a terminus too. The route record and the stop lists of B3M disagree, B7X has no stops, and B3A lists one stop twice on the way back from the port (section 06). The port’s own answer for B13 carried its arrivals under two stop numbers at 12:31: 42 for regular trips and 32 for the rapid trips that skip Kam Tin and San Tin. Read into one list by stop number alone, those times appeared at the stop whose place is 32nd. An independent review found this on the live feed on 17 December 2026; the fix numbers each row by the stop it was asked for. The catalogue says the data updates every minute. The dataset’s provider is Citybus Limited. Checked on 17 December 2026. |
| S23 | [New Lantao Bus bus service, second generation](https://data.gov.hk/en-data/dataset/nlb-bus-nlb-bus-service-v2) · [API documentation](https://www.nlb.com.hk/datagovhk/BusServiceOpenAPIDocumentation2.0.pdf) | `https://rt.data.gov.hk/v2/transport/nlb/` needs no key and allows browser access, from any origin, behind a cache that holds an answer for about half a minute. It lists each way of a route as a route of its own with a number of its own: B12 is 117 to Huanggang Port and 118 back, B2 is 37 and 38, B2P 33 and 34, and B2X 35 and 36. A way keeps its number: N35 is 92 today, as in the data dictionary of 2019. `stop.php?action=list&routeId=` gives a way’s stops in order with their names. `stop.php?action=estimatedArrivals` answers one stop with up to three arrivals, each with the moment it was estimated, written in Hong Kong time without a zone, and with `departed`, which is 1 once the bus has left the first stop. The feed’s own message says that a scheduled arrival time is calculated from the timetable. B12 has 21 stops on the way to the port and 22 away from it. At 13:51 on 17 December 2026 B2X answered every stop with an empty list and the message “This route has no departure via this stop in next 60 mins”. The documentation says the list is left out when no estimate is available, and a stop of a route that does not exist is answered with an empty object. The dataset’s provider is New Lantao Bus Company (1973) Limited. Checked on 17 December 2026. |

The train sources S20 and S21 were read on 17 December 2026.

### Reproducing the traffic figures

Read the English CSV using day-month-year dates. Select the six names in A2, both directions and 1–14 December inclusive. Verify a unique row per date, direction and crossing. Sum the Total column once per row. Check the three group columns independently.

**Data credit** · Immigration Department and Transport Department, Government of the Hong Kong Special Administrative Region, Citybus, New Lantao Bus and MTR Corporation, via DATA.GOV.HK. Rights in the original data belong to the Government, MTR Corporation and the respective providers. This independent proposal has no government endorsement.

## 10  Decision log

D1–D11 were put to the owner on 16 December 2026 and answered “yes to all”. D12–D14 were put later the same day and answered the same way. D15–D18 came from the owner’s questions and were answered the same day. D19–D22 come from the build plan the owner approved on 16 December 2026. D23 records the owner’s choice of the plain page over Next.js. D24 records the owner’s choice of Vercel on 16 December 2026, after Cloudflare’s edge could not run any Worker on the account. D25 records the owner’s decision of the same day to show all crossings at a glance and the other direction on each card. D28 records the owner’s ask of 17 December 2026 to move the crossing selectors under the cards. D29 and D30 record the owner’s “yes to all” on 17 December 2026 to the options of an exploration. D31 records the owner’s report of 17 December 2026 that some bus info was missing, what was done about it, and the owner’s “yes to all” to the rest of it. No decision is open.

| ID | Decision | Outcome | Where |
|---|---|---|---|
| D1 | Who is the first user? | The owner, on their own trips. Default view: Lo Wu and Lok Ma Chau Spur Line, departing Hong Kong. A public launch is decided after real use. | 01 |
| D2 | Who maintains the service list and approves copy? | One person in both roles. The owner approves the Traditional Chinese copy. | 01, 03 |
| D3 | What is the budget? | Free tiers only until the review after the holiday self-use log (section 08). | 01 |
| D4 | Is there a deadline? | None. The archive records the Christmas and New Year periods without this project. | 01 |
| D5 | What is the product’s bet? | The trust and hours layer: reading age, closing warnings and hours conflicts. Not the comparison. | 01, 04 |
| D6 | Keep the “lighter queue” comparison? | Dropped from the first release. The two bands stay side by side. Reopen it only if different bands exceed 5% of commute-window slots over 14 days. | 04, 06 |
| D7 | Build the collector, storage and board API? | Deferred. The page fetches the feed on request and caches it for at most 60 seconds. | 07, A1, A3 |
| D8 | Offer the visitor group? | Not in the first release. The two feeds differed only inside four Busy periods in six months. | 06 |
| D9 | Build the History view? | Deferred. | A2 |
| D10 | Keep the forecast and alert experiments? | Closed. Seven Busy days in six months cannot give 50 positive held-out examples. | - |
| D11 | What are the launch tests? | The 12-person study and the timed comparison are dropped. Thirteen of the tests cover the crossing cards and four cover the bus section, the self-use log and the stop condition remain. | 08 |
| D12 | Host and stack | Vercel on the Hobby plan: a static page and one TypeScript function, with no web framework. Cloudflare Workers until D24. | 07 |
| D13 | Database | None in the first release. If one is needed later, the database is chosen then; Cloudflare D1 was the plan under the first host. | 07 |
| D14 | Show the provider’s rebuild time and warn when the file has not been rebuilt for 30 minutes? | Yes. The 30 minutes stays provisional until a week of use confirms the rebuild cadence. | 06 |
| D15 | Add an Update button? | Yes. It fetches at once, bypassing the cache, with one provider request at most every 10 seconds. | 05, 06 |
| D16 | Make the board installable on the home screen? | Deferred by the owner on 16 December 2026. It stays a website. | - |
| D17 | Name the card 皇崗口岸? | Yes. The label is “Huanggang · 皇崗口岸”. The data key stays HGP. | 03 |
| D18 | Add a “My bus” section with KMB arrival times, B10 by default? | Yes. B10 is the owner’s route. KMB and Long Win routes only; other operators come later. Citybus and New Lantao Bus came in D31. | 04, 06, 07 |
| D19 | Build tooling | pnpm, strict TypeScript, Vitest for unit and route tests, Playwright for browser tests, ESLint, Prettier and esbuild for the one browser script. No runtime dependency. | 07 |
| D20 | Reading route and cache | `GET /api/reading` returns a `success` envelope whose `data` holds every crossing in both directions with `checked_at`, a null `source_at` and `rebuilt_at`. `?fresh=1` serves the Update control. The cache is the memory of the function instance, so it is shared only where that instance runs. Switching direction needs no new request. | 07 |
| D21 | Page look | A transit departure board: one large status word per card, times in tabular figures, and colour only for status, always with words. Restyled by D27. | 04 |
| D22 | Address | The free `vercel.app` address first: `across-yet.vercel.app`. Vercel says such domains can be blocked on mainland networks, so the owner tests it once from Shenzhen before deciding on a custom domain. | 07, S19 |
| D23 | Use Next.js? | Not in the first release: the owner chose the plain page on 16 December 2026. Revisit when the board grows to several pages. | 07 |
| D24 | Stay on Cloudflare Workers or move to Vercel? | Move to Vercel, decided by the owner on 16 December 2026. Every request to any Worker on the Cloudflare account, hello world included, answered error 1101 before the code ran, and the cause was on Cloudflare’s side. The handler’s logic, the tests and the page are unchanged. `api/reading.ts` hands Vercel the handler, `vercel.json` holds the response headers and the Hong Kong region, and Wrangler is gone. The board is live at `across-yet.vercel.app` since 16 December 2026, 19:58 CST, and the page and the route answered there. Whether Vercel’s own request logs record query strings was not checked. | 07, S19 |
| D25 | Show all crossings at a glance, and the other direction on each card? | Yes, decided by the owner on 16 December 2026. A strip under the two cards lists the other four crossings with their status for the board’s direction, under a heading that names the direction. Each card carries one small line with the same crossing’s status for the other direction, labelled in words. Both use the data the page already receives, because the reading route returns every crossing in both directions, so no request is added. A closed crossing shows when it next opens and never a band. | 04, 08 |
| D26 | Run the tests automatically on GitHub? | Yes, decided by the owner on 16 December 2026. GitHub Actions runs the type check, lint, format check, unit tests with the coverage threshold and the browser tests in Chromium, Firefox and WebKit on every push and pull request. | 07, 08 |
| D27 | Restyle the page? | Yes, decided by the owner on 16 December 2026: a neobrutalist look. White plates with a heavy black edge and a hard shadow on a sky-blue ground, a deep blue header, pink for the traveller's own choices and actions, and the status word as a black word on a flat plate. The check time is a double-ruled chop that sits across the header's edge on wide screens, each bus time is a small ticket, and a closed crossing is a card with a dashed edge. Three rules stayed: every status is a word and a shape as well as a colour, the faces are still the device's own so nothing new downloads at the border, and no control, reading or test of behaviour changed. The status word is now sized by its own card, so it is whole from a 320 px phone to the narrowest two-column tablet. | 04 |
| D28 | Where do the crossing selectors sit? | Under the two cards and above the strip, asked for by the owner on 17 December 2026: the “Change crossings” panel was the last on the page, so a crossing just chosen was far off the screen. The whole panel moved, “Clear settings” and both notes with it, and nothing else on the page changed order. After a choice, a card that starts above the screen is brought back to its status, and the focus stays on the selector. Where the cards and the selectors are on screen together the page does not move. “Clear settings” shows the first card the same way. The exact position and the move to the card are a working choice, for the owner to confirm or overrule. | 04, 05, 08 |
| D29 | Add the trains and the published last train? | Yes, decided by the owner on 17 December 2026 with “yes to all” to the options of an exploration. A My train section shows, for each rail crossing on the board, the next three East Rail trains and the published last train, in the board’s direction. The feed is MTR’s, read from the browser as the bus feed is, so no server route and no key. The last-train times are a table in the page, read from MTR’s service hours search that day and re-checked before holidays like the crossing hours. Kowloon Tong is the default station as a working choice: the owner has not named one, and it is where the Tsuen Wan Line, which serves the owner’s bus terminus, meets the East Rail Line. The trains sit in their own panel and not on the crossing cards, because another checkout was rewriting the cards’ settings at the time. | 01, 04, 05, 06, 07, 08 |
| D30 | Record the queue feed through the holidays? | Yes, decided the same way. A scheduled GitHub Actions workflow samples the board’s own reading route every five minutes and keeps the lines as run artifacts. It pushes nothing and serves nothing: it exists to settle the 30-minute rebuild figure (D14) and to catch the holiday period, which the government’s archive keeps in about five versions a day. It is free on the public repository and holds one runner for about 22 hours a day. Switch it off once the period has been read. | 07, 08 |
| D31 | Read Citybus and New Lantao Bus routes in My bus? | Yes. It began with the owner’s report of 17 December 2026 that some bus info was missing, B13 for one. B13 is a Citybus route, and the section read only KMB and Long Win (D18). A route the KMB feed does not list is now asked of Citybus and then of New Lantao Bus, which brings B3, B3A, B3M, B3X, B7, B7X, B8, B13, B14 and B15, and B2, B2P, B2X and B12, to Huanggang, Shenzhen Bay and Heung Yuen Wai. Neither of the two has a file for a whole route, so each refresh asks for every stop of the board’s direction, 42 at most, from the browser as before; no server route was added. The rest was set without asking, and the owner answered “yes to all” to it the same day: New Lantao Bus is read too. The way to the port is read from the stop lists before the route record. A lost answer is asked for once more, for every file of every feed, and a file that has not arrived after ten seconds counts as lost, but a refusal is not asked for again. A New Lantao Bus bus that has not left the first stop counts as a scheduled time. A way with no departure in the feed shows no bus due, with the time the answer came as the data time. The new words and credits are approved with the same answer (D2). | 01, 04, 06, 07, 08, S22, S23 |
| D32 | Should the page keep still while its data arrives and changes? | Yes, reported by the owner on 17 December 2026: on an iPhone in Safari the page scrolled by itself, as if an update pushed it down. The request log of that visit shows one page load and one reading, every answer a 200, so nothing had failed or changed. The page was building itself in steps, and each step changed its height: the first reading made each card taller and the strip shorter, the route’s name made the bus heading taller, the times made the list taller, and a status wider or narrower than the one before moved the strip. Each of these now keeps its height, and so does the bus section when its feed fails or a stop has no bus left. On a phone the strip now shows each status under its crossing’s name, as it already did from tablet width, which makes the page about 110 px longer there. The owner then asked for “Very busy” to be fixed as well. In English it needs two lines on a phone at its full size, so the script measures it when a status is drawn and sets it just small enough for one line, on whatever face the device has, because a size tuned to one face wrapped again on a wider one; the word is measured again when the card changes width, and without the sticker’s stamp scale, because a card resized within a quarter of a second of a status change gave its word a size a little too wide. On a card narrower than 20rem the status of the other direction now sits under its label, where a wider one used to drop onto its own line, which also moved the card before the first reading on many 360 px phones. An independent review of the change then found that at 200% text the word was set as small as 8 px, because the sticker’s padding grew with the text while the word did not. The padding and the shape are now in pixels, so a zoom leaves the word its room; the card is still narrower at 200% text, so there the word is set smaller and never below half its size. On an iPhone-sized face that is 20 px for “Very busy” on a 320 px phone, where before it was cut across up to eight lines. A cold run on Linux on 20 December 2026 then showed that WebKit can skip the notification for a change of width: a card that went from the phone’s width to a wide one was never reported, so when it came back the word kept the wide size and wrapped. The board is painted every second, and on each paint it compares the window’s width with the one it saw and fits the words again when they differ. Three limits are recorded rather than closed. The bus heading and the bus list are held to the height of B10 towards 皇崗口岸: in the other direction the route’s name takes three lines on a phone and the list has five stops, and at 320 px a stop’s name wraps, so there the bus section may still change height when its data arrives. Since Draft 2.9 the list shows every stop with dashed tickets before the times arrive, so they no longer change its height, at 320 px too; in the other direction its name and its stops still may. From 20rem only Normal, Busy, Very busy and Unavailable fit beside the label of the other direction; the long words may take a line of their own. And a warning, and the banner when the feed cannot be reached, still change the height, because they add lines. The one move the page makes on its own stays: after a crossing is chosen, its card is brought back on screen (D28). | 04, 05, 08 |

## 11  Deferred designs

These three designs come from Draft 1.0 and are not part of the first release. They are kept for the day D7 or D9 is revisited. Section numbers inside them refer to Draft 1.0. The visitor feed they describe is out of scope until D8 is revisited.

### A1 · Collector and storage (Draft 1.0, section 08)

The collector runs independently of page views. A small scheduled Python job, PostgreSQL, a FastAPI read service and a Next.js mobile interface are sufficient for the proposed pilot. Reuse one deployment and a managed database where possible.

#### Queue collection

| Step | Implementation requirement |
|---|---|
| Schedule | Request R and V independently at minutes 01, 16, 31 and 46 HKT. This one-minute offset is a pilot assumption. Measure publication lag before changing cadence. On 16 December 2026 the publisher’s file carried `Last-Modified` at 00:40:30 and 07:55:31 HKT, which suggests a rebuild on each quarter hour. |
| Retrieve | Use a 10-second timeout and at most two retries with jitter for transient errors. Honour retry instructions. Keep one writer per feed and slot. Never poll upstream on each page load. |
| Preserve | Log the scheduled slot, attempts, completion time, status, response hash and optional source headers. Store one successful snapshot per feed and slot. Identical content in distinct slots still records separate checks. |
| Validate | Reject an HTML body, invalid JSON or duplicate keys. Validate integers per direction. Quarantine only the affected cells when a crossing or field is missing. Unknown codes cannot produce a wait band. |
| Publish | Write the run and its cells atomically. Only the newest eligible slot may advance the board. Publish final failures promptly so an older green result cannot appear current. |
| Recover | Mark missed slots explicitly. Late archive imports keep their provenance and stay outside the current board and observed-slot denominator for live collection. |

#### Operational checks

Two feeds × 96 scheduled checks give **192 planned fetches per day**, before retries. Six crossings × two directions × two groups × 96 slots give **2,304 potential active-crossing records** per day, including closed periods. Distinguish scheduled slots, successful responses and usable open-service readings.

**Watch for a frozen feed.** Compare opening and closing transitions with the registry and spot-check Easy Boundary. Unchanged hashes alone are inconclusive. If a manual check confirms a discrepancy, disable comparisons for the affected cells, display a warning and investigate.

> **Fallback.** If collection fails persistently, keep the directory, official links and dated traffic history online. Restore comparison after two consecutive clean collection slots and a successful manual check for any unresolved service conflict.

### A2 · History view and daily import (Draft 1.0, section 09)

The History tab answers “How many trips were recorded on this date?” Use a separate scale and title from the queue view. Keep the selected direction and group visible. Offer an explicit All travellers option for history alone. [S4]

#### Reconciliation fixture · Monday, 14 December 2026

| Crossing | Departing HK | Arriving in HK | Both directions |
|---|---:|---:|---:|
| Lo Wu | 93,647 | 96,112 | 189,759 |
| Lok Ma Chau Spur Line | 69,455 | 74,040 | 143,495 |
| Shenzhen Bay | 64,002 | 67,176 | 131,178 |
| Huanggang | 53,412 | 54,777 | 108,189 |
| Heung Yuen Wai | 41,043 | 47,748 | 88,791 |
| Man Kam To | 3,717 | 4,708 | 8,425 |
| **Six-crossing total** | **325,276** | **344,561** | **669,837** |

These are trips in both directions. The same person can cross more than once. For example, the Lo Wu departure total comprises 75,423 Hong Kong residents, 16,993 Mainland visitors and 1,231 other visitors.

#### Daily import and corrections

1. **Parse by heading.** Accept the observed trailing empty CSV column. Parse dates strictly as DD-MM-YYYY. Map the published crossing name and direction to stable keys. Retain the three original group counts.
2. **Reconcile before publishing.** Require non-negative integers and a matching row total. Sum the two visitor columns for visitor history. A missing row stays missing. A published zero stays zero. Reject conflicting duplicates.
3. **Handle late publication.** Check at 10:00 HKT and retry at 14:00 and 18:00 if the prior date is incomplete. Display the latest verified date. Suppress a six-crossing sum when a required row is missing.
4. **Apply revisions.** Replace a changed row by date, source crossing and direction. Keep its earlier value and retrieval time for audit. Recalculate derived totals and mark corrected dates.

**File facts (16 December 2026).** The English file starts with a UTF-8 byte-order mark, uses CRLF line endings and has eight columns, the last one empty. The Traditional and Simplified Chinese files have seven columns. The file runs from 1 January 2021 and holds 64,294 rows. A new version appeared once a day from 1 to 15 December, first archived between 10:22 and 10:59 HKT, and never twice on the same day. A first check at 11:00 HKT would follow that window. Control-point names and membership change without notice: “Macau Ferry Terminal” became “Macao Ferry Terminal” on 1 January 2026. [S4]

**Transition test** · On 12 October 2026 the CSV lists both LMC and HGP. Keep both raw rows. Start the comparable six-crossing series on 13 October. Mark earlier service histories separately and never relabel LMC as LSC.

### A3 · Board API (Draft 1.0, section 10)

The server owns the service calendar, age rules and comparison decision. The client can expire a result sooner when offline or when a closing threshold passes. It cannot upgrade an ineligible reading from its cache.

#### Read interface

| Endpoint | Required behaviour |
|---|---|
| `GET /v1/crossings` | Return names, aliases, status, regular hours, current overrides, next change and verified official links. Use a versioned registry. |
| `GET /v1/board` | Require direction and group. Accept up to two distinct active-scope codes. Return cards, collection and check times, age, comparison result, reason and expiry. |
| `GET /v1/history` | Require crossing, direction, group and date range of at most 31 days. Return dated counts, missing dates, last revision and units. |

**Example** · An abbreviated response for a resident departing Hong Kong. The values are synthetic.

```json
{
  "direction": "from_hk", "group": "resident", "run": "demo-r-1815",
  "checked_at": "2026-12-15T18:16:00+08:00", "source_at": null,
  "cards": [{"id": "LWS", "code": 1}, {"id": "LSC", "code": 0}],
  "comparison": {"result": "lighter", "id": "LSC"},
  "expires_at": "2026-12-15T18:36:00+08:00"
}
```

Return `tie` or `withheld` with a reason such as `closing_soon`, `stale` or `service_conflict`. A partial board is a 200 response with explicit missing states. Reject unknown input with 422. If no safe board can be served, return 503 with a retry hint and show official links.

#### Storage and privacy

Use a unique key for each run (feed, slot), reading (run, crossing, direction) and daily row (date, source name, direction). Store UTC instants, render Hong Kong time and preserve local calendar dates. Retain raw responses for 30 days and normalized observations for 13 months during evaluation.

Cache each board by direction, group, pins and registry version for at most 60 seconds or until the next rule boundary, whichever comes first. Exclude stale responses from the service worker. Strip query strings from analytics and logs. Keep aggregate error metrics for 30 days. Do not collect precise locations, travel documents or personal trip histories.
