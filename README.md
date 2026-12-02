# edgepoint

Sports probability engine. First league: V-League (volleyball).

- `edgepoint/volley/rally.py`: exact rally-level engine. Rally win probabilities
  → set scores, match set-score distribution, total points, handicaps; and the
  inverse (market moneyline → implied rally edge).
- `edgepoint/market/novig.py`: margin removal (multiplicative, power, Shin).

Run tests: `python3 -m pytest -q`
