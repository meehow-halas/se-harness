---
title: "Status implemented blokuje doit po poprawkach z planit"
type: fix
date: 2026-12-11
source: rozmowa o przepływie statusów po implementacji i poprawkach zgłaszanych przez użytkownika
tags: [status, planit, doit, workflow]
---

## Context
Zaparkowane: wybór rozwiązania wymaga decyzji o przepływie statusów.

## Problem / goal
Po `implemented` użytkownik sprawdza kod lub apkę i zgłasza błędy. Planit aktualizuje spec, ale doit odmawia (`skills/doit/SKILL.md:78-81`: `BLOCKED: already implemented`). Poprawek nie da się zlecić.

## Proposed solution
- A (preferowana): planit, po potwierdzeniu użytkownika, przy zmianie spec taska w `implemented` ustawia status na `todo` i dopisuje wpis do logu. Doit rusza normalnie.
- B: nowy status typu `changes requested`, mapowany w `agents.statuses`; doit go przyjmuje. Więcej zmian (config, mapowanie trackera, migracja).
- C: doit przyjmuje `implemented` jako start rundy poprawek, gdy planit oznaczy zmianę. Osłabia guard „nie implementuj ponownie”.

## Open questions
- Planit zeruje status sam, czy tylko po zgodzie użytkownika?
- Czy `in review` i `done` też wracają do `todo`?
- Czy log implementacji zostaje (zakładam tak)?
- Tracker (status ON): czy przejście do `todo` jest dozwolone w workflow?

## Risks
- Reset do `todo` gubi sygnał „już zaimplementowane” dla zależności (`depends`) i raportów.

## Related files
- `skills/doit/SKILL.md:78`: guard blokujący status `implemented`
- `docs/prd.md:461`: workflow `todo → in progress → implemented → in review → done`
- `agents/implementer.md:87`: mapowanie statusów
- `skills/planit/SKILL.md:64`: planit nie zmienia statusu (Designer)

## History
- 2026-12-11: created
- 2026-12-21: moved to plan change-round (runda zmian z logu zamiast resetu do `todo`)
