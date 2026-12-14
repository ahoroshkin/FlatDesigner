from pathlib import Path

root = Path(__file__).resolve().parent.parent
source = (root / "obmerka-v249.html").read_text()

def replace(old, new):
    global source
    assert source.count(old) == 1, (old[:120], source.count(old))
    source = source.replace(old, new, 1)

replace('const APP_VER="v249", APP_DATE="14.12.2026"',
        'const APP_VER="v250", APP_DATE="14.12.2026"')
replace('<span class="filemark" id="fileMark"></span><span class="filemark" id="syncMark" style="cursor:pointer"></span>',
        '''<details id="storageControl250">
      <summary aria-label="Статус сохранения"><span class="storage-dot250" aria-hidden="true"></span><span class="storage-label250">Сохранение</span></summary>
      <div class="storage-pop250"><div class="filemark" id="fileMark"></div><button type="button" class="filemark" id="syncMark">GitHub</button></div>
    </details>''')
replace('<div class="rooms" id="rooms"></div>',
        '<div class="compact-controls250"><div class="rooms" id="rooms"></div></div>')
replace('<button class="btn" data-nav-open242 aria-label="Выбрать раздел">☰ Разделы</button>',
        '<button class="btn" data-nav-open242 aria-label="Разделы проекта" aria-expanded="false">☰ <span>Разделы</span></button>')
replace('bar.innerHTML=`<div class="ws-title239"><small>${esc(room()?.name||\'Квартира\')}</small><b>${esc(title239())}</b></div><button class="btn ws-toggle240"',
        'bar.innerHTML=`<div class="ws-title239" title="${esc(title239())}"><b>${esc(title239())}</b></div><button class="btn ws-toggle240 compact-wide250"')
replace('</div><button class="btn" data-ws-sheet239="check">Проверить</button><button class="btn" data-ws-sheet239="out">Чертежи</button>`;',
        '''</div><button class="btn compact-wide250" data-ws-sheet239="check">Проверить</button><button class="btn compact-wide250" data-ws-sheet239="out">Чертежи</button><details class="compact-more250"><summary class="btn" aria-label="Другие команды">Ещё</summary><div><button class="btn" data-ws-action239="togglePanel">${isCatalog?'Добавить':'Действия'}</button><button class="btn" data-ws-sheet239="check">Проверить</button><button class="btn" data-ws-sheet239="out">Чертежи</button></div></details>`;''')
anchor = 'document.addEventListener("keydown", e=>{ if(V3.open&&e.key==="Escape") close3D(); });'
replace(anchor, (root / "tools/workspace250.js").read_text() + "\n" + anchor)
head, tail = source.rsplit('</body>', 1)
source=head + '<style id="workspace250">\n' + (root / "tools/workspace250.css").read_text() + '</style>\n</body>' + tail
(root / "index.html").write_text(source)
(root / "obmerka-v250.html").write_text(source)
