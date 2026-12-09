"""Збирає index.html: підставляє apps-script/Code.gs замість <!--GS--> у src/panel-src.html.
Запуск з кореня репозиторію: python3 src/build.py"""
import os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(root, 'src', 'panel-src.html'), encoding='utf-8').read()
gs = open(os.path.join(root, 'apps-script', 'Code.gs'), encoding='utf-8').read()
assert '</script' not in gs and '<!--' not in gs, 'Code.gs не має містити </script або <!--'
assert src.count('<!--GS-->') == 1, 'У panel-src.html має бути рівно один <!--GS-->'
open(os.path.join(root, 'index.html'), 'w', encoding='utf-8').write(src.replace('<!--GS-->', gs))
print('index.html зібрано,', len(src.replace('<!--GS-->', gs)), 'байт')
