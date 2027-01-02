# Field check

A short list to confirm in person. Nothing here has been checked on site. Start with Matellini ↔ Balta, the segment of the [corridor audit](corridor-audit.md).

Write down the date, time, direction and what the sign says. Do not record personal trips, faces or your location history. Photos stay outside Git.

## 1. Entrances

The app shows these points as "por confirmar". For each one, check that it is open to the public, that it leads to the turnstiles and whether it has steps.

| Station          | Point in the app      | Position               | Evidence      | Result |
| ---------------- | --------------------- | ---------------------- | ------------- | ------ |
| Matellini        | 1, 25 m from the pin  | -12.179244, -77.009659 | Inferred      |        |
| Matellini        | 2, 33 m from the pin  | -12.178866, -77.010014 | Inferred      |        |
| Rosario de Villa | 1, 86 m from the pin  | -12.173521, -77.014695 | Inferred      |        |
| Terán            | 1, 45 m from the pin  | -12.168278, -77.018806 | Inferred      |        |
| Escuela Militar  | 1, 80 m from the pin  | -12.159904, -77.018981 | Tagged in OSM |        |
| Estadio Unión    | 1, 44 m from the pin  | -12.153422, -77.019633 | Inferred      |        |
| Bulevar          | 1, 50 m from the pin  | -12.148359, -77.020139 | Inferred      |        |
| Balta            | 1, 86 m from the pin  | -12.141461, -77.017793 | Inferred      |        |
| Balta            | 2, 155 m from the pin | -12.139288, -77.017810 | Inferred      |        |

- [ ] Look for public entrances that the app does not show.
- [ ] Walk one suggested path at each end and note gates, closed crossings or stairs.

## 2. Platforms and directions

- [ ] At Matellini, which platform serves Regular C and which serves Expreso 1 northbound?
- [ ] At Balta, do both directions share the platform? Which side is southbound?
- [ ] Do Regular C and Lechucero make the same stops in both directions? Their return order is deduced from one shared diagram.

| Service   | Stops to confirm, northbound. Southbound is the reverse                            |
| --------- | ---------------------------------------------------------------------------------- |
| Regular C | Matellini, Rosario de Villa, Terán, Escuela Militar, Estadio Unión, Bulevar, Balta |
| Expreso 1 | Matellini, Terán, Estadio Unión, Balta                                             |
| Lechucero | Matellini, Bulevar, Balta                                                          |

## 3. Hours

Compare the signs in the station with the hours in the app, consulted on 2026-12-27.

| Service   | Direction | Hours in the app                                | Sign in the station |
| --------- | --------- | ----------------------------------------------- | ------------------- |
| Regular C | Both      | Mon to Sat 05:00–23:00, Sun 05:00–22:00         |                     |
| Expreso 1 | North     | Mon to Fri 05:00–21:00, Sat and Sun 06:00–21:00 |                     |
| Expreso 1 | South     | Mon to Fri 05:30–21:00, Sat and Sun 06:30–21:00 |                     |
| Lechucero | Both      | Friday and Saturday nights, 23:30–04:00         |                     |

- [ ] Does the sign give a start or end date, or special hours for holidays?
- [ ] Do the hours mean the first and last bus at the terminal or at this station?

## 4. Ride time and frequency

The app estimates both from assumptions, explained in the [travel estimates](walking.md#one-transfer-and-travel-estimates). A manual look at another trip planner on 2027-01-02 raised two doubts. Its figures are not evidence, so none are recorded here.

- [ ] How much longer does Regular C take than Expreso 1 from Matellini to Balta? The app gives both 11 minutes on the bus, although Regular C makes three more stops. Note when each bus leaves and arrives.
- [ ] How often does Lechucero leave Matellini? The app assumes a wait of 5–15 minutes for every service, which may be too short at night. A sign or an answer from ATU is enough, so nobody has to wait there at that hour.

## 5. After this segment

- [ ] Expreso 9 from UNI to Benavides. Its card prints the hours of the opposite direction, so the app shows none.
- [ ] Canaval y Moreyra northbound. Confirm the boarding point in relation to Andrés Reyes.
- [ ] Central. Confirm the walk between platforms for a change.

To report a result, open an issue with the date and the evidence. A maintainer then updates the [data](../data/metropolitano/README.md) in a pull request.
