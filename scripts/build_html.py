"""Join src/1_head.html, src/2_core.js, src/3_views.js and src/4_fan.js into index.html (the site is one static file)."""
import os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
parts = ['1_head.html', '2_core.js', '3_views.js', '4_fan.js']
out = ''.join(open(os.path.join(root, 'src', p), encoding='utf8').read() for p in parts)
open(os.path.join(root, 'index.html'), 'w', encoding='utf8', newline='\n').write(out)
print('index.html', len(out.encode('utf8')), 'bytes')
