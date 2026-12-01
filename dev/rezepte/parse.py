import re, json, glob, sys
USER = {'Italienisch','Asiatisch','Schnell','Orientalisch','Mexikanisch'}
out=[]
for f in sorted(glob.glob('dev/rezepte/*.txt')):
    cur=None
    for line in open(f, encoding='utf-8'):
        line=line.rstrip('\n')
        if line.startswith('## '):
            parts=[p.strip() for p in line[3:].split('|')]
            cur={'title':parts[0],'servings':parts[1],'min':int(parts[2]),'tags':[t for t in parts[3].split(',') if t in USER],'ingredients':[],'steps':[]}
            out.append(cur)
        elif line.startswith('- ') and cur:
            s=line[2:].strip()
            m=re.match(r'^((?:\d+[.,]?\d*)\s*(?:g|kg|ml|l|EL|TL|Zehen|Zehe|Stück|Bund|Dosen|Dose|Zweige|Zweig|Scheiben|Stange|Stangen|Blätter|Prise|Packung)?)\s+(.*)$', s)
            if m: cur['ingredients'].append({'name':m.group(2),'amount':m.group(1)})
            else: cur['ingredients'].append({'name':s,'amount':''})
        elif re.match(r'^\d+\. ', line) and cur:
            cur['steps'].append(re.sub(r'^\d+\. ','',line))
json.dump(out, open('dev/rezepte/rezepte.json','w'), ensure_ascii=False, indent=0)
print(len(out), sum(1 for r in out if 'Schnell' in r['tags']))
