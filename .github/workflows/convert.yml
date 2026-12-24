"""Rebuilds exams_data.json and teaching_data.json from the PDFs in uploads/exams and uploads/teaching."""
import pdfplumber
import re
import json
import glob
import datetime
def cl(x): return re.sub(r'\s+', ' ', x or '').strip()


# Postgraduate programmes are recognised by name (this also catches PGDE, which sits inside the undergraduate PDF).
PG = re.compile(r'^(master|msc|mba|mtec|phd|pgde?)\b', re.I)


def level(prog, default='Undergraduate'): return 'Postgraduate' if PG.match(
    cl(prog)) else default


def mins(t):
    m = [(int(h) % 12 + (12 if p.lower() == 'p' else 0)) * 60 + int(n)
         for h, n, p in re.findall(r'(\d{1,2})[:.](\d{2})\s?([ap])', t, re.I)]
    return (m + [0, 0])[:2] if m else [0, 0]


def exams(path):
    out, day, times, hi = [], '', [], 0
    with pdfplumber.open(path) as pdf:
        WD = r'(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY) (\d+)(ST|ND|RD|TH)'
        found = set()
        for pg in pdf.pages:  # day labels are merged cells, so also read the table's first column
            tb = pg.find_tables()
            if tb:
                x1 = min(c[2]
                         for c in tb[0].cells if c[0] <= tb[0].bbox[0] + 1)
                found |= set(re.findall(
                    WD, cl(' '.join(w['text'] for w in pg.extract_words() if w['x0'] < x1))))
            for t in pg.extract_tables():
                for r in t:
                    found |= set(re.findall(WD, cl(r[0])))
        # the admin page names files postgraduate_... / undergraduate_...
        fn = path.replace('\\', '/').split('/')[-1].lower()
        base = 'Postgraduate' if fn.startswith('postgraduate_') else 'Undergraduate' if fn.startswith('undergraduate_') else (
            'Postgraduate' if re.search(r'postgrad', fn + ' ' + (pdf.pages[0].extract_text() or ''), re.I) else 'Undergraduate')
        my = re.search(r'\(([A-Za-z]+ \d{4})\)',
                       pdf.pages[0].extract_text() or '')
        labs = [f'{a} {b}{c} {my.group(1).upper() if my else ""}'.strip(
        ) for a, b, c in sorted(found, key=lambda f: int(f[1]))]
        for pg in pdf.pages:
            for t in pg.extract_tables():
                for r in t:
                    r = [cl(c) for c in r]
                    if r[0] == 'DAY & DATE':
                        times = [r[1 + 6 * k]
                                 for k in range((len(r) - 1) // 6)]
                        hi += 1
                        day = labs[hi - 1] if hi <= len(labs) else day
                        continue
                    if len(r) > 1 and r[1] == 'PROGRAMME':
                        day = day or r[0]
                        continue
                    # a student count can run into the next cell ("90 B. Ed sci"): split it so the next slot keeps its programme
                    for i in range(6, len(r) - 1, 6):
                        m = re.match(r'^(\d+)\s+(\S.*)$', r[i])
                        if m and not r[i + 1]:
                            r[i], r[i + 1] = m.group(1), m.group(2)
                    exp = 1 + 6 * len(times)
                    if times and exp - 3 < len(r) < exp:
                        # some continuation tables lose a blank cell on the left; pad so the slots line up again
                        r = r[:1] + [''] * (exp - len(r)) + r[1:]
                    for k, tm in enumerate(times):
                        c = r[1 + 6 * k:7 + 6 * k]
                        if len(c) == 6 and c[0] and c[2]:
                            m = re.search(
                                r'(\d+)\w*\s+([A-Za-z]+)\s+(\d{4})', day)
                            try:
                                date = datetime.datetime.strptime(
                                    ' '.join(m.groups()), '%d %B %Y').strftime('%Y-%m-%d')
                            except Exception:
                                date = ''
                            out.append(dict(level=level(c[0], base), day=day, date=date, timeSlot=tm, start=mins(tm)[0], programme=c[0], yearSemester=c[1],
                                            unitCode=c[2], unitName=c[3], venue=c[4], numberOfStudents=int(re.sub(r'^[Il](?=\d)', '1', c[5])) if re.sub(r'^[Il](?=\d)', '1', c[5]).isdigit() else None))
    return out


DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
TM = r'\d{1,2}[:.]\d{2}\s?[ap]\.?m\.?\s*[-–]\s*\d{1,2}[:.]\d{2}\s?[ap]\.?m\.?'
CODE = r'[A-Za-z]{2,5}\s?\d{3,4}[A-Za-z]?(?:\s?/\s?[A-Za-z]*\s?\d{3,4})?'
VEN = r'(?:Virtual(?:/(?:Boardroom|JSM \d+))?|(?:JSM|KLH|KHL)\s?B?\d{2,3}|LH ?\d+|LT ?\d+(?: \d+)?|Main (?:LH|HL|Hall)|AUD(?: Pocket Theatre| [AB])|Theatre Pocket|(?:Computer )?LAB ?\d?|COM LAB II|W/S|Workshop|Electrical LAB|Chiromo, UON|EMBU/\S+|B0\d)'
ROW = re.compile(
    rf'^({"|".join(DAYS)})\s+({TM})\s+({CODE})\s+(.+?)\s+((?<!\w){VEN}(?!\w))\s*(.*)$', re.I)
ROW2 = re.compile(rf'^({"|".join(DAYS)})\s+({TM})\s+({CODE})\s+(.+)$', re.I)
MAIN = re.compile(
    r'^(B\.?\s?Sc|B\.?\s?Tech|B\.?\s?Ed|BACHELOR|MASTER|MSc|MTec|PhD|PGDE)', re.I)
SUB = re.compile(
    r'^([A-Za-z &/]+?)\s*(?:\(\s*\d*\s*stud\w*\)?|\d+\s*stud\w*\)?|(Options?)\b.*)$', re.I)


def teaching(path):
    out, prog, sub, stage, grp = [], '', '', '', ''
    with pdfplumber.open(path) as pdf:
        for pg in pdf.pages:
            for l in (pg.extract_text() or '').split('\n'):
                l = cl(l)
                m = ROW.match(l)
                if m:
                    ven, lec = m.group(5), m.group(6)
                else:
                    m = ROW2.match(l)
                    ven = lec = ''
                if m:
                    d, tm, code, name = m.group(1), m.group(
                        2), m.group(3), m.group(4)
                    s, e = mins(tm)
                    out.append(dict(level=level(prog), programme=prog, group=grp, sub=sub, day=d.title(), dayNo=DAYS.index(d.title()), time=tm.replace('.m', 'm').replace('a.', 'a').replace('p.', 'p'),
                                    start=s, end=e, unitCode=code, unitName=name, venue=ven, lecturer=lec))
                    continue
                if re.match(r'^(DAY TIME|Page \d|KIRINYAGA|Teaching Timetable|SCHOOL|DEPARTMENT|SEM1)', l, re.I):
                    continue
                if l.lower().startswith('stage'):
                    stage = re.sub(r'^stage\s*:\s*', '', l, flags=re.I)
                    continue
                if re.match(r'^(Common|Core|Research)', l, re.I):
                    sub = ''
                    continue
                if re.match(r'^Year \d', l, re.I) and prog:
                    prog = cl(prog + ' ' + re.sub(r'\(.*', '', l))
                    continue
                if MAIN.match(l) and not VEN_IN(l):
                    g = (re.search(r'group\s*([A-C])\b', l, re.I) or re.search(r'\)\s*\[?([AB])\]?(?:\s+\d+)?$', l)
                         or re.search(r'\(\s*([AB])\s+\d+$', l) or re.search(r'\s([AB])$', l))
                    grp = g.group(1).upper() if g else ''
                    prog = cl(
                        re.sub(r'\(.*|\[.*|\s\d+$', '', l) + (' ' + stage if stage else ''))
                    stage = ''
                    sub = ''
                    continue
                s = SUB.match(l)
                if s:
                    sub = cl(s.group(1)) + (' Option' if s.group(2) else '')
    return out


def VEN_IN(l): return bool(re.search(rf'(?<!\w){VEN}(?!\w)', l)) and bool(
    re.search(r'\w+\s+\w+\s+(Dr|Mr|Ms|Mrs|Prof)\b', l))


UNIT = {'exams': ('programme', 'yearSemester', 'unitCode'),
        'teaching': ('programme', 'group', 'sub', 'unitCode')}
SLOT = {'exams': ('date', 'start', 'venue'),
        'teaching': ('day', 'start', 'venue', 'lecturer')}


def apply_changes(folder, data):
    """Applies the admin's changes on top of the PDF data, and drops changes that a newer PDF has made outdated."""
    def key(r, fields): return tuple(re.sub(r'[^a-z0-9]', '', str(r.get(k) or '').lower()) for k in fields)
    unit, full = UNIT[folder], UNIT[folder] + SLOT[folder]
    for path in glob.glob(f'uploads/manual_{folder}.json'):
        with open(path) as fh:
            changes = json.load(fh)
        keep = []
        for c in changes:
            old, new = (c.get('old'), c.get('new')) if 'old' in c or 'new' in c else (None, c)
            if old:  # edit or removal: outdated once the PDF still has the unit but not the old details
                listed = any(key(r, unit) == key(old, unit) for r in data)
                outdated = listed and not any(key(r, full) == key(old, full) for r in data)
            else:  # addition: outdated once the PDF has it (for classes, at the same day and time)
                same = unit if folder == 'exams' else unit + ('day', 'start')
                outdated = any(key(r, same) == key(new, same) for r in data)
            if outdated:
                print('Cleared outdated change:', (new or old).get('programme'), (new or old).get('unitCode'))
                continue
            keep.append(c)
            gone = [key(r, full) for r in (old, new) if r]
            data = [r for r in data if key(r, full) not in gone]
            if new:
                data.append(new)
        if len(keep) != len(changes):
            with open(path, 'w') as fh:
                json.dump(keep, fh, indent=1)
    return data


def run(folder, fn, outfile):
    files = sorted(glob.glob(f'uploads/{folder}/*.pdf'))
    if not files:
        return
    data = apply_changes(folder, [r for f in files for r in fn(f)])
    json.dump(data, open(outfile, 'w'), indent=1)
    print(outfile, len(data), 'records from', len(files), 'file(s)')


run('exams', exams, 'exams_data.json')
run('teaching', teaching, 'teaching_data.json')