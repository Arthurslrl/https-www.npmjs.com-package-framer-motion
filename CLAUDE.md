# Projet

Bot de trading crypto en Python : stratégie de croisement de moyennes mobiles (SMA) via ccxt, avec backtest, paper trading et un mode live optionnel. Voir `README.md`.

- Code : `trading_bot/` (strategy, backtest, metrics, data, paper_trader, live_trader, config). Point d'entrée : `main.py`.
- Réglages : `trading_bot/config.py`, surchargeables par les variables `BOT_*`.
- Tests : `.venv/bin/python -m pytest tests/ -q`.

# Règles

- Ne jamais lancer `main.py live` ni lire ou afficher `BOT_API_KEY` / `BOT_API_SECRET`.
- Toute modification de `strategy.py`, `backtest.py` ou `config.py` : lancer l'agent `strategy-tester` et comparer les métriques avant/après.
- Un changement ne compte comme amélioration que si le gain tient après frais, sur plusieurs périodes, avec assez de trades.
