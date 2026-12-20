import datetime, json, pathlib, re, urllib.request
from html.parser import HTMLParser
from zoneinfo import ZoneInfo
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.parts=[]; self.skip=0
    def handle_starttag(self,tag,attrs):
        if tag in ('script','style'): self.skip+=1
    def handle_endtag(self,tag):
        if tag in ('script','style') and self.skip: self.skip-=1
    def handle_data(self,data):
        if not self.skip and data.strip(): self.parts.append(data.strip())
today=datetime.datetime.now(ZoneInfo('Asia/Seoul')).date()
url='https://www.duranno.com/qt/view/bible.asp?qtDate='
req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'})
with urllib.request.urlopen(req,timeout=40) as response:
    raw=response.read()
    enc=response.headers.get_content_charset()
for encoding in dict.fromkeys([enc,'utf-8','cp949']):
    if not encoding: continue
    try: html=raw.decode(encoding); break
    except UnicodeError: pass
else: raise RuntimeError('Cannot decode source')
p=Page(); p.feed(html)
books='창세기 출애굽기 레위기 민수기 신명기 여호수아 사사기 룻기 사무엘상 사무엘하 열왕기상 열왕기하 역대상 역대하 에스라 느헤미야 에스더 욥기 시편 잠언 전도서 아가 이사야 예레미야 예레미야애가 에스겔 다니엘 호세아 요엘 아모스 오바댜 요나 미가 나훔 하박국 스바냐 학개 스가랴 말라기 마태복음 마가복음 누가복음 요한복음 사도행전 로마서 고린도전서 고린도후서 갈라디아서 에베소서 빌립보서 골로새서 데살로니가전서 데살로니가후서 디모데전서 디모데후서 디도서 빌레몬서 히브리서 야고보서 베드로전서 베드로후서 요한1서 요한2서 요한3서 유다서 요한계시록'.split()
pattern=re.compile(r'^(?:'+ '|'.join(books)+r')\s*\d+\s*:\s*\d+(?:\s*[~～–-]\s*(?:\d+\s*:\s*)?\d+)?$')
parts=p.parts
dates=[i for i,x in enumerate(parts) if today.strftime('%Y.%m.%d') in x]
found=None
for i in dates:
    for j in range(i+1,min(i+15,len(parts))):
        if pattern.fullmatch(parts[j]):
            found={'date':today.isoformat(),'passage':parts[j],'topic':parts[j+1] if j+1<len(parts) and len(parts[j+1])<150 else '', 'source':url}; break
    if found: break
if not found: raise RuntimeError('Official date or passage not verified; no archive written')
path=pathlib.Path('daily')/(today.isoformat()+'.json')
path.parent.mkdir(exist_ok=True)
path.write_text(json.dumps(found,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Archived',today)
