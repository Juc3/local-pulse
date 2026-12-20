"""Compose NCAA school sport facts with NCES IPEDS campus city/state.
Run: python scripts/build-college-team-directory.py sponsorship.xlsx HD2024.zip
The inputs are published by NCAA Research and NCES, respectively.
"""
import csv
import io
import json
import re
import sys
import unicodedata
import zipfile
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlsplit

from openpyxl import load_workbook


def key(name):
    value = unicodedata.normalize('NFKD', name.casefold())
    value = ''.join(c for c in value if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]', '', value.replace('&', 'and'))


def web_url(raw):
    try:
        url = urlsplit(raw if '://' in raw else 'https://' + raw)
        if url.scheme in ('http', 'https') and url.hostname and '.' in url.hostname and not url.username and not url.password and not url.port:
            return url._replace(scheme='https', query='', fragment='').geturl()
    except ValueError:
        pass
    return ''


sports = [
    ('football', 'Football', ['Football_FBS','Football_FCS','Football Non_DI']),
    ('basketball', 'Men’s basketball', ["Men's Basketball"]),
    ('basketball', 'Women’s basketball', ["Women's Basketball"]),
    ('soccer', 'Men’s soccer', ["Men's Soccer"]),
    ('soccer', 'Women’s soccer', ["Women's Soccer"]),
    ('baseball', 'Baseball', ['Baseball']),
    ('softball', 'Softball', ['Softball', "Women's Softball"]),
    ('hockey', 'Men’s ice hockey', ["Men's Ice Hockey"]),
    ('hockey', 'Women’s ice hockey', ["Women's Ice Hockey"]),
    ('volleyball', 'Men’s volleyball', ["Men's Volleyball"]),
    ('volleyball', 'Women’s volleyball', ["Women's Volleyball"]),
    ('tennis', 'Men’s tennis', ["Men's Tennis"]),
    ('tennis', 'Women’s tennis', ["Women's Tennis"]),
    ('golf', 'Men’s golf', ["Men's Golf"]),
    ('golf', 'Women’s golf', ["Women's Golf"]),
]
with zipfile.ZipFile(sys.argv[2]) as bundle:
    sheet = next(x for x in bundle.namelist() if re.fullmatch(r'HD\d{4}\.csv',x,re.I))
    with bundle.open(sheet) as raw:
        reader = csv.DictReader(io.TextIOWrapper(raw, encoding='utf-8-sig'))
        directory = list(reader)
by_name = defaultdict(dict)
for row in directory:
    if row['ACT'] != 'A' or not row['CITY'].strip() or not re.fullmatch(r'[A-Z]{2}',row['STABBR']):
        continue
    for alias in [row['INSTNM'], *row['IALIAS'].split('|')]:
        if alias.strip():
            by_name[key(alias)][row['UNITID']] = row
book = load_workbook(io.BytesIO(Path(sys.argv[1]).read_bytes()), read_only=True, data_only=True)
records = iter(book['2. Championship Sports'].values)
fields = [str(x or '').strip() for x in next(records)]
output, missed = [], []
for record in records:
    row = dict(zip(fields, record))
    school = str(row.get('NAME_OFFICIAL', '') or '').strip()
    if not school:
        continue
    matched = by_name.get(key(school), {})
    if len(matched) != 1:
        missed.append(school);continue
    institution = next(iter(matched.values()))
    school_sports = [i for i, (_slug, _label, aliases) in enumerate(sports)
                     if any(str(row.get(field,'')).strip().upper() == 'X' for field in aliases)]
    if not school_sports:
        continue
    output.append([institution['UNITID'], school, institution['CITY'], institution['STABBR'],
                   row['PRIMARY_DIVISION'], web_url(institution['WEBADDR']), school_sports,
                   int(str(row.get('Football_FBS','')).strip().upper()=='X')])
Path('worker/college-sport-directory.json').write_text(json.dumps({
    'sourceAcademicYear':'2025–26',
    'sports':[[slug,label] for slug,label,_ in sports],
    'schools':output
},ensure_ascii=False,separators=(',',':'))+'\n')
print(f'{len(output)} schools across {len(set(row[3] for row in output))} jurisdictions; {len(missed)} unresolved names')
print('Unresolved sample:', ', '.join(missed[:30]))
