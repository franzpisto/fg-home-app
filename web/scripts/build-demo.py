# Demo in un solo file HTML, con dati di esempio: prima `npm run build`, poi `python3 scripts/build-demo.py [uscita.html]`
import json,glob,base64,sys,os
W=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','')
css=open(glob.glob(W+'dist/assets/*.css')[0]).read(); js=open(glob.glob(W+'dist/assets/*.js')[0]).read()
ic='data:image/png;base64,'+base64.b64encode(open(W+'public/icons/fg-icon-192.png','rb').read()).decode()
import re
m=re.search(r'@media ?\(prefers-color-scheme: ?dark\)\{:root\{(.*?)\}\}',css); l=re.search(r':root\{(.*?)\}',css)
css+=':root[data-theme=dark]{color-scheme:dark;'+m[1]+'}:root[data-theme=light]{'+l[1].replace('color-scheme:light dark','color-scheme:light')+'}'
js=js.replace('/icons/fg-icon-192.png',ic).replace('</script','<\\/script')
mock={f'/mock/{k}.json':json.load(open(W+f'public/mock/{k}.json')) for k in('states','history','agenda','todo')}
open(sys.argv[1] if len(sys.argv)>1 else 'demo.html','w').write('<!DOCTYPE html>\n<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>F&amp;G Home – demo</title><meta name="claude:search" content="Demo navigabile di una app per la casa, con dati di esempio: stanze con temperature e prese, piante, meteo con grafici, treni, agenda, stato del sistema. Dalle impostazioni si provano scenari come server non raggiungibile o pioggia. Smart home dashboard prototype."><meta name="color-scheme" content="light dark"><style>'+css+'</style></head><body><div id="app"></div><script>globalThis.__FG_MOCK__='+json.dumps(mock,ensure_ascii=False).replace('</','<\\/')+'</script><script type="module">'+js+'</script></body></html>')
