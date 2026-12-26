"""Net price by family income at South Carolina colleges, 2022-23.

Needs pandas. Put these two free files from the U.S. Department of Education next
to this script (unzipped or not), then run: python3 college_prices.py
  https://nces.ed.gov/ipeds/datacenter/data/SFA2223.zip   prices and student counts
  https://nces.ed.gov/ipeds/datacenter/data/HD2022.zip    school names and types
"""
from itertools import combinations
from pathlib import Path
import sys
import pandas as pd
HERE = Path(__file__).resolve().parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE

def load(name):
    d = pd.read_csv(SRC / f'{name}.zip', encoding='latin1', low_memory=False)
    d.columns = d.columns.str.replace('ï»¿', '').str.strip().str.upper()
    return d

aid, schools = load('SFA2223'), load('HD2022')
# Rule: South Carolina, public or nonprofit, mainly bachelor's degrees or higher, 1,000+ students
keep = schools[(schools.STABBR == 'SC') & schools.CONTROL.isin([1, 2]) & (schools.INSTCAT == 2) & (schools.INSTSIZE >= 2)]
d = keep.merge(aid, on='UNITID')
BRACKETS = {1: '0-30k', 2: '30-48k', 3: '48-75k', 4: '75-110k', 5: '110k+'}
out = pd.DataFrame({'college': d.INSTNM, 'type': d.CONTROL.map({1: 'public', 2: 'private'})})
for b, name in BRACKETS.items():
    # Public colleges report in-state students in one column, private colleges use another
    out[f'price {name}'] = d[f'NPIS4{b}2'].fillna(d[f'NPT4{b}2'])
    out[f'students {name}'] = d[f'GIS4N{b}2'].fillna(d[f'GRN4N{b}2'])
out = out.dropna(subset=['price 0-30k', 'price 110k+'])
out = out[out.college != 'Limestone University']  # closed in 2025
out = out.sort_values('price 0-30k').reset_index(drop=True)
out.to_csv(HERE / 'sc_net_price_2022_23.csv', index=False)

def flips(t):
    pairs = list(combinations(t.index, 2))
    lo, hi = t['price 0-30k'], t['price 110k+']
    n = sum((lo[a] - lo[b]) * (hi[a] - hi[b]) < 0 for a, b in pairs)
    return f'{n} of {len(pairs)} pairs flip ({n / len(pairs):.0%}), {len(t)} colleges'

print(out[['college', 'type'] + [c for c in out if c.startswith('price')]].to_string())
print('All colleges:', flips(out))
print('At least 30 students in both groups:', flips(out[(out['students 0-30k'] >= 30) & (out['students 110k+'] >= 30)]))
