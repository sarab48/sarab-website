/*
  Proof numbers shown on the page. `events` and `towns` are deliberately rounded DOWN and
  shown with a "+"; `y2027` is shown exactly.

  Source: the live office database, read-only (three SELECTs, nothing written), counted on
  2026-12-06:
    - events held   48 — every booking with status مكتمل; all 48 dates are in the past, on 48
                         different days, first 2026-05-20, latest 2026-12-02. No مؤكد booking
                         has a past date, so nothing is assumed to have happened.
    - towns         21 — distinct event towns among those 48 (one held event has no town
                         recorded and is not counted).
    - 2027 dates    23 — bookings with status مؤكد and a 2027 date, on 23 different days.
                         9 more have a deposit paid (دفع العربون) and are NOT counted: the
                         owner's rule is that a deposit is not yet "confirmed".

  The 2026-12-04 figures came from a backup of 2026-10-20 and assumed nine confirmed dates
  had been held; one of them (the only event in its town) was cancelled, hence the recount.

  Update when the season moves on; keep them honest. If a 2027 booking is cancelled the
  exact number must come down with it.
*/
export const FACTS = {
  events: 45,
  towns: 20,
  y2027: 23,
}
