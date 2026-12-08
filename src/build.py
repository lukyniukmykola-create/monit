s=open('src.html',encoding='utf-8').read()
gs=open('panel.gs',encoding='utf-8').read()
assert '</script' not in gs and '<!--' not in gs
open('Warrio panel.html','w',encoding='utf-8').write(s.replace('<!--GS-->',gs))
