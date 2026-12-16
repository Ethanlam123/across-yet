# Hong Kong–Shenzhen crossing assistant

Product requirements document · Draft 1.1 · 16 December 2026 · Hong Kong time (UTC+8)

**Status of this draft.** Sources were re-verified and the archived feed versions were read on 16 December 2026. Sections 01, 02, 06, 08, 09 and 14 carry the corrections. The archive shows the six passenger crossings reporting the same band almost all of the time, so the comparison in sections 04–07 fails the signal rule in section 13. Section 15 lists the proposed changes. Until the owner decides them, sections 01 and 04–13 keep their Draft 1.0 wording.

## 01  Which crossing should I use now?

A commuter at Sheung Shui has a choice between Lo Wu and Lok Ma Chau Spur Line. Both trains are available. Is either immigration queue visibly lighter, and will that crossing still be open when they arrive?

> **Build a mobile comparison first.** Show the latest Hong Kong immigration assessment for the chosen direction and traveller group. If both queues look the same, say so. Help the traveller check operating hours and the onward journey before changing plans.

### The promise to travellers

| Traveller | Decision | What the first release should show |
|---|---|---|
| Regular commuter | Stay with my usual crossing or look at an alternative? | Two pinned crossings, latest check times and any meaningful difference. |
| Occasional visitor | Which queue applies to me on the way into Hong Kong? | An explicit visitor selection, direction in plain language and the relevant waiting guidance. |
| Late traveller | Can I still use this crossing? | Passenger hours, a closing warning and a link to the official service notice. |

### Why build this alongside Easy Boundary?

Hong Kong’s Easy Boundary already publishes clearance conditions, road information and links to Shenzhen’s iPort. The product hypothesis is narrower. A saved pair, visible uncertainty and one-tap reversal can reduce the effort of a repeated trip. Test that benefit against Easy Boundary before expanding. [S7–S8]

**Correction, 16 December 2026.** Easy Boundary is a web page, and the two S8 status pages are that page. It already lists eight control points in one grid, with separate Hong Kong Resident and Visitor lights and a one-click Departure and Arrival switch. One-tap reversal is not an advantage. See D5 and D6 in section 15.

### Scope and ownership

The proposed pilot is a mobile website in Traditional Chinese and English. It covers six passenger crossings. A product owner maintains the service list and approves copy. One full-stack developer owns collection, the API and the interface.

Exact people-per-minute counts, guaranteed wait times, vehicle queues, border eligibility advice and door-to-door routing are outside the first release.

**Reading guide** · Evidence and coverage 02–03 · Traveller experience 04–05 · Decision rules 06–07 · Data and engineering 08–10 · Experiments 11 · Tests and rollout 12–13 · Sources 14 · Decisions 15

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

> **Decision.** Record our own successful checks and failures on a fixed schedule. Leave gaps visible. Never divide the daily count into quarter-hours or treat the absence of an archived version as a Normal queue.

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

> **Consequence.** The Signal rule in section 13 defers the comparison when fewer than 5% of commute-window slots show different bands. The archive is far below that: Lo Wu and Lok Ma Chau Spur Line differed once in six months. Hours and disruption checks come first.

**Limits of this evidence.** The archive keeps a version only when the content changes, and most of its timestamps sit at quarter hours, so a Busy period shorter than one polling interval leaves no version. June to December covers a summer peak, National Day and Chung Yeung. It does not cover Christmas, New Year or Lunar New Year.

## 03  Six crossings for the pilot

Use Hong Kong passenger clearance hours in the comparison. Verify changes against Immigration Department notices before release. Transport connections may finish earlier. These are the published regular hours reviewed on 15 December 2026. [S2–S3, S5–S6, S13]

| Code | Traveller-facing name | Passenger hours | Product treatment |
|---|---|---|---|
| LWS | Lo Wu · 羅湖 | 06:30–00:00 | Rail option. Midnight ends the service day. |
| LSC | Lok Ma Chau Spur Line · 落馬洲支線 | 06:30–22:30 | Rail option. Include a search alias for Futian Port. |
| HGP | Huanggang · 皇崗 | 24 hours | Show the current crossing and link to transport details. |
| SBC | Shenzhen Bay · 深圳灣 | 06:30–00:00 | Use passenger hours even when goods vehicles can cross all day. |
| HYW | Heung Yuen Wai · 香園圍 | 07:00–22:00 | Include Liantang as a search alias. |
| MKT | Man Kam To · 文錦渡 | 07:00–22:00 | Link to access information before suggesting a detour. |

### Three other codes need explicit handling

- **STK · Sha Tau Kok.** Passenger clearance is suspended until further notice. Show the reason in search. Exclude it from comparisons even if a numerical queue code arrives.
- **LMC · former Lok Ma Chau.** Retain for historical records. The new Huanggang port opened at 06:30 on 12 October 2026, when the former passenger service was suspended. Keep LSC separate.
- **HZM · Hong Kong–Zhuhai–Macao Bridge.** The destination falls outside this corridor. Also exclude West Kowloon rail and ferry journeys from this pilot.

### Contract discrepancy

The nine-code dictionary includes LMC. Both retrieved JSON samples contained eight keys, omitting LMC. Parse each crossing independently. An omitted legacy key must never blank the active board. Flag a missing active key on that crossing only and log unexpected keys for review. [S2–S3]

**Service record** · Store code, names, search aliases, effective dates, regular passenger hours, temporary overrides, official evidence URL, reviewer and review time. Give every override an expiry or a mandatory review date. Recheck the registry weekly and before holiday periods.

## 04  The first thirty seconds

On first use, ask where the traveller is going and which clearance category they want to see. Keep both choices visible above the results. Returning users can restore their usual pair on this device.

### Example screen · simulated readings

**香港 → 深圳   /   Departing Hong Kong**  
Hong Kong resident · 香港居民　　Change group · 更改類別

| My crossings | HK immigration | Last checked | Passenger hours |
|---|---|---|---|
| Lo Wu · 羅湖 | Busy · 繁忙 | 18:16 HKT | Until midnight |
| Lok Ma Chau Spur Line · 落馬洲支線 | Normal · 正常 | 18:16 HKT | Until 22:30 |

> **Lok Ma Chau Spur Line has the lighter reported queue.** Check the train and your onward journey before switching.  
> 落馬洲支線的過關輪候情況較暢順。轉乘前，請先確認列車及接駁交通安排。

**Actions** · Reverse direction · Change crossings · Check official information

### How the traveller uses the board

1. **Start with the trip.** “To Shenzhen” selects departure from Hong Kong. “To Hong Kong” selects arrival. Repeat the destination alongside the arrow for screen readers.
2. **Choose a group.** Offer Hong Kong resident or visitor with a short explanation of the different time bands. Allow switching without an account or proof of identity.
3. **Pick two to compare.** Show all six in the directory. Keep the chosen pair in a stable order. Never replace a selected crossing silently when it closes.
4. **Open the details.** Show the plain-language band, last successful check, regular hours, any exception and separate links for Hong Kong and Shenzhen conditions.
5. **Return or share.** Back restores the prior pair and scroll position. A shared link opens the chosen crossings and direction. Ask the recipient for their own category and fetch again.

### Small screens and low connectivity

Use stacked cards at 360 px, text and icons alongside colour, 44 px minimum touch targets and readable 200% text zoom. Announce changes politely without moving focus. Show an offline banner immediately when disconnected. Keep hours and official links available.

## 05  What ships in the first release

A single responsive site has three views. **Compare** answers the immediate question. **Crossing details** explains the data and links to official sources. **History** shows completed days. Every requirement below is a release condition.

| ID | Traveller action | Acceptance condition |
|---|---|---|
| F01 | Choose direction and group | All four combinations work. Changing either clears the prior result until the matching response arrives. A late response cannot repaint a newer choice. |
| F02 | Find a crossing | Search English, Traditional Chinese or an approved alias. Distinguish 落馬洲支線 from the former 落馬洲 service. Show closed or suspended reasons. |
| F03 | Pin a pair | Allow up to two distinct pins. One pin shows one card plus an add action. With no pins, show the directory. Restoring pins never triggers a silent substitution. |
| F04 | Compare conditions | Show a lighter-queue statement only when both readings pass the rules in section 07. Explain a tie or an unavailable comparison in one sentence. |
| F05 | Check an exception | Show the affected crossing, directions, effective period and official notice link above the queue. An active suspension wins over a Normal code. |
| F06 | View past traffic | Show seven calendar dates ending on the latest verified date for that crossing. Show an explicit date, direction, group, units and missing dates. |
| F07 | Verify or share | Link to the official direction-specific page, passenger hours and Shenzhen information. Shared URLs contain crossing codes and direction only. |
| F08 | Control local settings | Save pins, direction and language on this device. Make saving the group optional. “Clear settings” erases saved choices. The site remains usable if storage fails. |

### What waits for evidence

The first pilot works in a browser without sign-in, GPS or push permissions. Alerts, a usual-time view and forecast experiments depend on measured data quality. A transport recommendation requires independent journey-time evidence. See section 11.

## 06  How a reading becomes a label

Use the resident or visitor JSON selected by the traveller. Read `depQueue` for Hong Kong → Shenzhen and `arrQueue` for Shenzhen → Hong Kong. The same integer can imply different waiting guidance. [S1–S3]

| Code | Label | HK resident guidance | Visitor guidance |
|---|---|---|---|
| 0 | Normal · 正常 | Usually under 15 min | Usually under 30 min |
| 1 | Busy · 繁忙 | Usually under 30 min | Usually under 45 min |
| 2 | Very busy · 非常繁忙 | Usually 30 min or more | Usually 45 min or more |
| 4 | Maintenance · 系統維護中 | No estimate | No estimate |
| 99 | Outside service hours · 非服務時間 | No estimate | No estimate |
| Other or absent | Unavailable · 暫無資料 | No estimate | No estimate |

Do not invent a lower bound for Busy. Display the category first, with the general guidance in details. A code of 0 is a Normal assessment. It never means zero minutes or zero people.

### Check time and source time

Neither retrieved JSON body included an observation timestamp. Record the time a valid reading was retrieved as `checked_at`. Reserve `source_at` for an independently verified provider timestamp and otherwise return null. Label the UI “Last checked” and “實際評估時間未有提供”. A successful check cannot prove when a queue was assessed.

**What the response headers add (16 December 2026).** The feed sends `Last-Modified` and `Cache-Control: s-maxage=300`, with no `ETag`. Two observed values, 00:40:30 and 07:55:31 HKT, each fell on a quarter hour and each was later than the last change to any code. `Last-Modified` therefore shows when the file was rebuilt, not when a crossing was assessed. Record it, and do not use it as `source_at` without further evidence. The response has no `Access-Control-Allow-Origin` header, so a browser page cannot read the feed directly. The dictionary’s own wording for the last two codes is “System Under Maintenance” and “Non Service Hours”. [S2–S3]

| Age since last valid check | Proposed display rule | Comparison |
|---|---|---|
| 0 to 20 minutes inclusive | Show band with check time if the latest attempt succeeded. | Eligible subject to section 07 |
| Over 20 to 45 minutes inclusive | Dim the prior band and label it “May be out of date”. | Disabled |
| Over 45 minutes or no valid result | Hide the band. Show hours and a link to the official source. | Disabled |

**Failure overrides age.** After a failed refresh, a lost connection or a malformed row, label the previous result as historical immediately. A current 4 or 99 replaces any prior band. Never carry a green state into a new service day after overnight closure. These age limits are proposed product rules.

## 07  When to compare two crossings

The app may describe a difference in the reported Hong Kong queues. It cannot infer a time saving from two categories. Apply these rules in order and return a reason whenever the comparison is withheld.

### Eligibility rules in order

1. **Check the service record.** Exclude out-of-scope and retired entries. A suspension or emergency closure takes precedence. A verified special schedule replaces regular hours for its stated dates and direction only.
2. **Apply passenger hours.** Use Asia/Hong_Kong time and a half-open interval. At 22:30, LSC is closed. At midnight, LWS is closed. For a 24-hour service, do not create an artificial midnight closure. A contradictory reading triggers a visible warning and review.
3. **Check the closing margin.** Within 30 minutes of closing, show “Closes soon” and remove the crossing from automated comparisons. This pilot buffer is conservative. The traveller still needs to check connections.
4. **Verify the readings.** Both crossings must have active service, a valid code in {0, 1, 2}, the same traveller group, direction and successful collection run, and an eligible age. A 99 during scheduled hours blocks comparison and asks the user to verify service.
5. **Compare the categories.** If the values differ, name the lower category. If equal, keep the saved order and leave the route choice to the traveller. If either fails a rule, explain why. Do not rank the remaining crossing by default.

### Worked examples · fictional inputs

| Situation | What the traveller should see |
|---|---|
| 18:20 · Resident heading north. LWS 1, LSC 0, same valid run. | “Lok Ma Chau Spur Line has the lighter reported queue.” Both check times remain visible. |
| 18:20 · Visitor heading south. Both 0. | “Both are Normal for visitors. Check which connection suits you.” |
| 22:05 · LSC 0, LWS 2. | “Lok Ma Chau Spur Line closes at 22:30. Check your train.” Suppress the lighter-queue message. |
| 08:00 · HGP 4, SBC 1. | “Huanggang information is under maintenance.” Keep Shenzhen Bay visible without declaring a winner. |

**Refresh behaviour** · Recalculate at each time boundary, on tab resume and after a new response. Recheck the service record even if the queue payload has not changed.

## 08  Collect observations without guessing

The collector runs independently of page views. A small scheduled Python job, PostgreSQL, a FastAPI read service and a Next.js mobile interface are sufficient for the proposed pilot. Reuse one deployment and a managed database where possible.

### Queue collection

| Step | Implementation requirement |
|---|---|
| Schedule | Request R and V independently at minutes 01, 16, 31 and 46 HKT. This one-minute offset is a pilot assumption. Measure publication lag before changing cadence. On 16 December 2026 the publisher’s file carried `Last-Modified` at 00:40:30 and 07:55:31 HKT, which suggests a rebuild on each quarter hour. |
| Retrieve | Use a 10-second timeout and at most two retries with jitter for transient errors. Honour retry instructions. Keep one writer per feed and slot. Never poll upstream on each page load. |
| Preserve | Log the scheduled slot, attempts, completion time, status, response hash and optional source headers. Store one successful snapshot per feed and slot. Identical content in distinct slots still records separate checks. |
| Validate | Reject an HTML body, invalid JSON or duplicate keys. Validate integers per direction. Quarantine only the affected cells when a crossing or field is missing. Unknown codes cannot produce a wait band. |
| Publish | Write the run and its cells atomically. Only the newest eligible slot may advance the board. Publish final failures promptly so an older green result cannot appear current. |
| Recover | Mark missed slots explicitly. Late archive imports keep their provenance and stay outside the current board and observed-slot denominator for live collection. |

### Operational checks

Two feeds × 96 scheduled checks give **192 planned fetches per day**, before retries. Six crossings × two directions × two groups × 96 slots give **2,304 potential active-crossing records** per day, including closed periods. Distinguish scheduled slots, successful responses and usable open-service readings.

**Watch for a frozen feed.** Compare opening and closing transitions with the registry and spot-check Easy Boundary. Unchanged hashes alone are inconclusive. If a manual check confirms a discrepancy, disable comparisons for the affected cells, display a warning and investigate.

> **Fallback.** If collection fails persistently, keep the directory, official links and dated traffic history online. Restore comparison after two consecutive clean collection slots and a successful manual check for any unresolved service conflict.

## 09  Give passenger totals their own view

The History tab answers “How many trips were recorded on this date?” Use a separate scale and title from the queue view. Keep the selected direction and group visible. Offer an explicit All travellers option for history alone. [S4]

### Reconciliation fixture · Monday, 14 December 2026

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

### Daily import and corrections

1. **Parse by heading.** Accept the observed trailing empty CSV column. Parse dates strictly as DD-MM-YYYY. Map the published crossing name and direction to stable keys. Retain the three original group counts.
2. **Reconcile before publishing.** Require non-negative integers and a matching row total. Sum the two visitor columns for visitor history. A missing row stays missing. A published zero stays zero. Reject conflicting duplicates.
3. **Handle late publication.** Check at 10:00 HKT and retry at 14:00 and 18:00 if the prior date is incomplete. Display the latest verified date. Suppress a six-crossing sum when a required row is missing.
4. **Apply revisions.** Replace a changed row by date, source crossing and direction. Keep its earlier value and retrieval time for audit. Recalculate derived totals and mark corrected dates.

**File facts (16 December 2026).** The English file starts with a UTF-8 byte-order mark, uses CRLF line endings and has eight columns, the last one empty. The Traditional and Simplified Chinese files have seven columns. The file runs from 1 January 2021 and holds 64,294 rows. A new version appeared once a day from 1 to 15 December, first archived between 10:22 and 10:59 HKT, and never twice on the same day. A first check at 11:00 HKT would follow that window. Control-point names and membership change without notice: “Macau Ferry Terminal” became “Macao Ferry Terminal” on 1 January 2026. [S4]

**Transition test** · On 12 October 2026 the CSV lists both LMC and HGP. Keep both raw rows. Start the comparable six-crossing series on 13 October. Mark earlier service histories separately and never relabel LMC as LSC.

## 10  API and reliability requirements

The server owns the service calendar, age rules and comparison decision. The client can expire a result sooner when offline or when a closing threshold passes. It cannot upgrade an ineligible reading from its cache.

### Read interface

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

### Storage and privacy

Use a unique key for each run (feed, slot), reading (run, crossing, direction) and daily row (date, source name, direction). Store UTC instants, render Hong Kong time and preserve local calendar dates. Retain raw responses for 30 days and normalized observations for 13 months during evaluation.

Cache each board by direction, group, pins and registry version for at most 60 seconds or until the next rule boundary, whichever comes first. Exclude stale responses from the service worker. Strip query strings from analytics and logs. Keep aggregate error metrics for 30 days. Do not collect precise locations, travel documents or personal trip histories.

## 11  What would justify a forecast?

Test each feature separately so a weak forecast does not block a useful comparison service. These experiments follow the first release.

### P1 · Patterns and alerts

| Feature | Release rule | If evidence is weak |
|---|---|---|
| Usual conditions | For each crossing, direction, group and half-hour, use at least eight distinct comparable days with valid observations. Separate weekdays, weekends and holidays. Show the Busy or Very busy share and sample size. | Mark insufficient data. Exclude missing and closed periods from the denominator. |
| Queue alert | Require explicit opt-in, a crossing, direction, group and time window. Trigger on a move from a lower band to the chosen threshold, confirmed in two consecutive fresh slots. | Suppress gaps, stale readings, initial baseline alerts and service conflicts. Allow one alert per crossing per hour and a one-tap unsubscribe. |
| Travel-time reports | Trial an anonymous timer with defined start and finish points, informed consent and separate labels for traveller-reported duration. | Keep it off the public board until volume and abuse checks pass. Never merge self-reports into official categories. |

### P2 · Predict the next 30 minutes

Predict whether the official band will be Busy or Very busy in two slots. Start with last-known status and a same-time historical rate. Only test a model such as LightGBM after eight weeks of collection, at least 90% eligible-slot coverage and sufficient positive examples.

Use chronological splits and rolling evaluation. Hold out the last two weeks. Require at least 50 positive held-out examples in each published cohort and a 10% relative improvement in Brier score over the stronger baseline. Review calibration and holiday errors separately. Never train with a daily total that was unavailable when the prediction would have been made.

### Further options

- **Routes.** Verify access times, last connections and Shenzhen-side coverage before ranking complete journeys. Road camera images can help users check approaches. They cannot measure passenger hall throughput. [S8, S11]
- **Watch and mobile.** Test a watch glance or mirrored alert only after users demonstrate repeat interest. Include direction, group and check age on every view. Delete expired push subscriptions.

## 12  Release tests that catch misleading advice

Use a fixed Hong Kong clock and synthetic feeds except where a public fixture is specified. Run the full suite on every change to the mappings, calendar or comparison logic. Treat a wrong direction or false lighter-queue claim as a release blocker.

| ID | Test input | Expected outcome |
|---|---|---|
| T01 | Resident LWS arrival 2, departure 0. Reverse direction twice. | To Hong Kong shows Very busy. To Shenzhen shows Normal. A slower previous response never overwrites the current one. |
| T02 | Same code 2 for R and V. Then code 1. | Resident guidance starts at 30 min and visitor guidance at 45 min for code 2. Code 1 adds no invented minimum. |
| T03 | Both codes 0. Repeat with 1 and 1. | Show a tie both times. Keep pinned order. No exact minute estimate or fastest-route badge. |
| T04 | At 22:00, 22:29 and 22:30, LSC returns 0. | Warn and withhold at 22:00 and 22:29. At 22:30 mark closed. A verified extension changes only its effective date. |
| T05 | At 00:00 LWS and HGP both return 0. | LWS is outside hours. HGP remains in service. The prior LWS band cannot reappear at opening without a new check. |
| T06 | Omit LMC, then omit an active SBC direction. Add an unknown key. | The first omission leaves six valid crossings. The missing SBC cell is unavailable. Log the new key without showing it. |
| T07 | Return 4, 99, a string, null or an unexpected integer during service. | Distinguish maintenance, service conflict and unavailable data. All five suppress comparison for the affected pair. |
| T08 | Age 20, 21, 45 and 46 min. Then fail a poll at age 5. | With no failure, allow, dim, dim and hide respectively. After failure show a historical reading only. |
| T09 | R succeeds, V times out. Retry the R slot and receive a prior slot late. | Preserve independent group states. Never substitute R for V. Do not duplicate records or move the board backwards. |
| T10 | Use 14 Dec fixture. Remove one row, then submit a corrected row twice. | Reproduce 669,837 trips initially. Suppress the incomplete sum. Apply the correction once. |
| T11 | Open shared link, refuse local storage, switch language and zoom to 200%. | No category leaks through the link. All choices remain accessible without colour or stored preferences. |

## 13  Pilot plan and decision criteria

The proposed schedule assumes one engineer and a product reviewer. Start with observation collection, since the main uncertainty is whether useful differences occur often enough for travellers to care.

| Stage | Work and owner | Exit condition |
|---|---|---|
| Days 1–3 | Engineer verifies both feeds and CSV, establishes monitoring and starts collection. Reviewer checks names and service notices. | All six codes mapped. A failed poll is visible. Daily fixture reconciles. |
| Week 1 | Engineer builds the bilingual comparison and history views. Reviewer verifies labels with a resident and a visitor. | Sections 04–07 work on a small phone. Test suite passes. |
| Week 2 | Run a private pilot. Sample official pages at opening, peak and closing times. Record discrepancies and time to recovery. | At least seven consecutive days of health metrics, including a weekend. No unresolved misleading status. |
| Weeks 3–4 | Product owner runs a counterbalanced test against Easy Boundary and reviews two weeks of observed signal. | Decide whether to release, simplify or pause. Record reasons and the next review date. |

### Proposed launch criteria

- **Comprehension.** Recruit 12 people, six residents and six visitors. Give each two matched tasks on each interface in randomized order. At least 11 of 12 must identify their correct direction, band and check-time limitation on both assistant tasks. Require zero closed-crossing recommendations.
- **Value.** Target a median correct decision time of 20 seconds or less and at least 20% faster than Easy Boundary for the same pair. Report paired times, failures and qualitative feedback. A small pilot informs iteration.
- **Reliability.** Target 99% successful scheduled fetches per feed over seven days and at least 95% usable readings in each active cohort’s scheduled open slots. Board API p95 should stay under 500 ms at 20 requests per second in a five-minute test.
- **Signal.** Measure the fraction of eligible pinned-pair slots with different bands during commute windows, 07:00–10:00 and 17:00–20:00. If below 5% after 14 days, prioritize hours and disruption checks. Defer prediction and alerts. The archive in section 02 already places it far below 5% for June to December.

> **Stop condition.** If a wrong direction, stale comparison or closure error reaches a user, switch off comparison immediately. Keep the directory available. Reproduce the issue, add a regression test and verify recovery before restoring the feature.

## 14  Sources and verification notes

Reviewed on 15 December 2026 and re-verified on 16 December 2026. The links below point to the official sources used for the requirements. Queue samples are snapshots. The proposed product rules, service targets and pilot dates are design decisions.

| Ref | Source and links | What was checked |
|---|---|---|
| S1 | [Queue catalogue](https://data.gov.hk/en-data/dataset/hk-immd-set28-land-boundary-control-points-waiting-time) | The Immigration Department lists two JSON feeds and a 15-minute update cycle. |
| S2 | [Queue dictionary](https://www.immd.gov.hk/opendata/eng/transport/immigration_clearance/data_dictionary_for_land_boundary_control_points_waiting_time.pdf) | Direction fields, codes and separate time guidance for residents and visitors. |
| S3 | [Resident JSON](https://secure1.info.gov.hk/immd/mobileapps/2bb9ae17/data/CPQueueTimeR.json) · [Visitor JSON](https://secure1.info.gov.hk/immd/mobileapps/2bb9ae17/data/CPQueueTimeV.json) | Both sampled bodies had eight crossing keys and no observation time. The response carries `Last-Modified` and a five-minute shared cache, and no CORS header (section 06). |
| S4 | [Traffic catalogue](https://data.gov.hk/en-data/dataset/hk-immd-set5-statistics-daily-passenger-traffic) · [Field guide](https://www.immd.gov.hk/opendata/eng/transport/immigration_clearance/data_specification_for_statistics_on_daily_passenger_traffic.pdf) · [English CSV](https://www.immd.gov.hk/opendata/eng/transport/immigration_clearance/statistics_on_daily_passenger_traffic.csv) | Daily trips by date, direction, control point and group. Source of the calculations in sections 02 and 09. File facts are in section 09. |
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

### Reproducing the traffic figures

Read the English CSV using day-month-year dates. Select the six names in section 09, both directions and 1–14 December inclusive. Verify a unique row per date, direction and crossing. Sum the Total column once per row. Check the three group columns independently.

**Data credit** · Immigration Department and Transport Department, Government of the Hong Kong Special Administrative Region, via DATA.GOV.HK. Rights in the original data belong to the Government and the respective providers. This independent proposal has no government endorsement.

## 15  Decision log · interview of 16 December 2026

Round 1 was put to the owner on 16 December 2026. The owner authorised direct edits to this document. Every row marked **open** still needs the owner’s answer. Nothing has been removed from sections 01 and 04–13. When a row is decided, the matching sections are rewritten and the row is marked **decided** with the date.

| ID | Decision | Proposed answer | State |
|---|---|---|---|
| D1 | Who is the first user? | The owner, on their own trips. A public launch is decided after real use. | open |
| D2 | Who maintains the service list and approves copy? | One person in both roles. The owner approves the Traditional Chinese copy. | open |
| D3 | What is the budget? | Free tiers only until the week-4 review. | open |
| D4 | Is there a deadline? | None. The archive records the Christmas and New Year periods, so nothing has to be running before them. | open |
| D5 | What is the product’s bet? | The trust and hours layer: reading age, closing warning and hours conflicts. Not the comparison. | open |
| D6 | Keep the “lighter queue” comparison (F04, section 07)? | Drop it from the first release. The two bands stay visible side by side. Restore it only when the section 13 signal measure passes 5%. | open |
| D7 | Build the collector, storage and board API (sections 08 and 10)? | Not in the first release. The page fetches the feed when it is requested and caches it for at most 60 seconds. | open |
| D8 | Offer the visitor group? | Not in the first release. The two feeds differed only inside four Busy periods in six months. | open |
| D9 | Build the History view (section 09, F06)? | Defer. It answers a different question and needs its own import. | open |
| D10 | Keep the forecast and alert experiments (section 11)? | Close them. Seven Busy days in six months cannot give 50 positive held-out examples. | open |
| D11 | What are the launch tests (section 13)? | Drop the 12-person study and the timed comparison. Keep the hour-boundary tests, the rule against recommending a closed crossing, and a self-use log over the holidays. | open |
| D12 | Where does it run, and in which stack? | If D7 stands, any free host that serves one page and fetches the feed server-side. If a collector is kept, a separate free trigger is needed, because Vercel Hobby cron runs at most once a day: cron-job.org gives no punctuality guarantee, and Cloudflare Workers allows five triggers and 100,000 requests a day. For storage, Neon Free (1 GB, never paused) over Supabase Free (paused after 7 days of low activity). Provider pages read on 16 December 2026. | open |
