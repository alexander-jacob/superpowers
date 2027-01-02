# Ablauf vom Entwurf bis zum Merge

Beispiel aus Sonic: alle drei Reviews stehen in `.superpowers.review.json` auf `auto`, `maxCycles` ist 8 für Entwurf und Bauplan und 12 für die Umsetzung.

| Schritt | Wer |
|---|---|
| 1. Entwurf reviewen, bis Codex zustimmt, höchstens 8 Runden | automatisch |
| 2. Entwurf freigeben | **Nutzer** |
| 3. Bauplan schreiben | Claude |
| 4. Bauplan reviewen, höchstens 8 Runden | automatisch |
| 5. Bauplan freigeben und sagen, wie gebaut wird | **Nutzer** |
| 6. Bauen, mit Tests | Claude |
| 7. Umsetzung reviewen, höchstens 12 Runden | automatisch |
| 8. Über Merge oder Pull Request entscheiden | **Nutzer** |
