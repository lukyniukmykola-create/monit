"""Збирає index.html: підставляє apps-script/Code.gs замість <!--GS--> і n8n/letter-html-builder.js замість /*LETTER_BUILDER*/ у src/panel-src.html.
Запуск з кореня репозиторію: python3 src/build.py"""
import os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(root, 'src', 'panel-src.html'), encoding='utf-8').read()
gs = open(os.path.join(root, 'apps-script', 'Code.gs'), encoding='utf-8').read()
letter = open(os.path.join(root, 'n8n', 'letter-html-builder.js'), encoding='utf-8').read()
assert '</script' not in letter and '<!--' not in letter, 'letter-html-builder.js не має містити </script або <!--'
assert src.count('/*LETTER_BUILDER*/') == 1, 'У panel-src.html має бути рівно один /*LETTER_BUILDER*/'
src = src.replace('/*LETTER_BUILDER*/', letter)
assert '</script' not in gs and '<!--' not in gs, 'Code.gs не має містити </script або <!--'
assert src.count('<!--GS-->') == 1, 'У panel-src.html має бути рівно один <!--GS-->'
open(os.path.join(root, 'index.html'), 'w', encoding='utf-8').write(src.replace('<!--GS-->', gs))
print('index.html зібрано,', len(src.replace('<!--GS-->', gs)), 'байт')
