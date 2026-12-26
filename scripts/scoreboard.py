"""Add this month's paper-trading totals to the scoreboard. Standard library only.

Reads the bot's saved files and never writes to them. Saves totals only: no coin
names, wallets or trades. Run it once a month: python3 scripts/scoreboard.py
"""
from datetime import datetime
from pathlib import Path
import json, sys
BOT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / 'trench-bot'
OUT = Path(__file__).resolve().parents[1] / 'assets/js/scoreboard-data.js'
plan = json.loads((BOT / 'data/plan.json').read_text())
books = json.loads((BOT / 'data/lab.json').read_text())['books']
day = lambda ms: datetime.fromtimestamp(ms / 1000).strftime('%Y-%m-%d')

def lab(ids):
    rows = [books[i] for i in ids]
    curves = [r['curve'] for r in rows]
    if not all(curves): return None
    start = sum(r['bankroll'] for r in rows)
    return {'start': start, 'value': round(sum(c[-1][1] for c in curves), 2),
            'since': day(min(c[0][0] for c in curves)), 'asOf': day(min(c[-1][0] for c in curves)), 'trades': sum(len(r['closed']) for r in rows)}

def stock(column):
    if not plan['startedAt'] or not plan['curve']: return None
    return {'start': 1000, 'value': plan['curve'][-1][column], 'since': day(plan['startedAt']), 'asOf': day(plan['curve'][-1][0])}

entry = {'sp500': stock(2), 'core': stock(1), 'mine': lab(['you']),
         'bots': lab(['steady', 'loose', 'quick', 'dip', 'older']), 'random': lab(['random']), 'twin': lab(['youRandom'])}
# Dated by the prices, not by when this ran, so old numbers never look new
entry = {'date': max(v['asOf'] for v in entry.values() if v), **entry}
old = json.loads(OUT.read_text().split('var SCOREBOARD = ', 1)[1].strip().removesuffix(';')) if OUT.exists() else []
rows = [r for r in old if r['date'][:7] != entry['date'][:7]] + [entry]  # one entry a month, the latest wins
OUT.write_text('// Made by scripts/scoreboard.py. Totals only, paper money.\nvar SCOREBOARD = ' + json.dumps(rows, indent=2) + ';\n')
print(json.dumps(entry, indent=2))
