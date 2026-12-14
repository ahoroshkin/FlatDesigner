from pathlib import Path

root = Path(__file__).resolve().parent.parent
source = (root / "obmerka-v250.html").read_text()


def replace(old, new):
    global source
    assert source.count(old) == 1, (old[:120], source.count(old))
    source = source.replace(old, new, 1)


replace('const APP_VER="v250"', 'const APP_VER="v251"')
replace(
    '<div class="compact-controls250"><div class="rooms" id="rooms"></div></div>',
    '''<div class="compact-controls250">
    <div class="rooms" id="rooms"></div>
    <button type="button" class="btn" id="sections251" data-nav-open242 aria-controls="taskNav242" aria-expanded="false" hidden><span aria-hidden="true">☰</span> Разделы</button>
  </div>''',
)
replace(
    """const rooms=document.getElementById('rooms'),bar=document.getElementById('taskbar239');if(office&&bar&&!bar.querySelector('[data-nav-open242]'))bar.insertAdjacentHTML('afterbegin','<button class="btn" data-nav-open242 aria-label="Разделы проекта" aria-expanded="false">☰ <span>Разделы</span></button>');nav.style.top=(rooms.getBoundingClientRect().bottom+4)+'px';}""",
    '}',
)
replace(
    '''function compactNavPosition250(){
  const top=Math.round(compactBar250.getBoundingClientRect().bottom+4);
  document.body.style.setProperty("--section-top250",top+"px");
  const button=document.querySelector("#taskbar239 [data-nav-open242]");
  if(button) button.setAttribute("aria-expanded",String(navOpen242));
}
new ResizeObserver(compactNavPosition250).observe(compactBar250);
const navBefore250=navigation242;
navigation242=function(){navBefore250();compactNavPosition250();};''',
    '''const sectionsButton251=document.getElementById("sections251");
function positionSections251(){
  if(sectionsButton251.hidden) return;
  const top=Math.round(sectionsButton251.getBoundingClientRect().bottom+4);
  document.body.style.setProperty("--section-top250",top+"px");
}
const sectionsObserver251=new ResizeObserver(positionSections251);
sectionsObserver251.observe(compactBar250);
sectionsObserver251.observe(sectionsButton251);
const navBefore250=navigation242;
navigation242=function(){
  navBefore250();
  sectionsButton251.hidden=!S.project||S.uiMode==="field";
  sectionsButton251.setAttribute("aria-expanded",String(!sectionsButton251.hidden&&navOpen242));
  positionSections251();
};''',
)
replace(
    '''  if(e.target.closest("#syncMark")) storageDetail250.open=false;''',
    '''  if(e.target.closest("#syncMark")) storageDetail250.open=false;
  if(e.target.closest("[data-nav-close242]")) sectionsButton251.focus();''',
)
replace(
    '''  if(navOpen242){navOpen242=false;navigation242();}''',
    '''  if(navOpen242){
    const restoreFocus=document.activeElement?.closest("#taskNav242");
    navOpen242=false;
    navigation242();
    if(restoreFocus) sectionsButton251.focus();
  }''',
)
replace(
    '''body.task-ui242 #taskNav242 header button,
body.task-ui242 #taskbar239>[data-nav-open242]{display:inline-flex}
body.task-ui242 #taskbar239>[data-nav-open242]{align-items:center;gap:4px}''',
    '''body.task-ui242 #taskNav242 header button{display:inline-flex}
#sections251[hidden]{display:none}
#sections251:not([hidden]){
  position:absolute;top:calc(100% + 6px);left:8px;
  display:inline-flex;align-items:center;justify-content:center;gap:5px;
  width:94px;min-height:34px;padding:3px 8px;font-size:12px;
  background:var(--panel);box-shadow:var(--shadow)
}
#sections251:hover,#sections251[aria-expanded="true"]{background:var(--accent-soft)}
body.task-ui242 .stage .hud{left:110px}
body.task-ui242 #taskNav242{z-index:82}
body:has(#hlp:not([hidden])) #sections251,html.pv-on #sections251{display:none!important}
@media(min-width:1000px){
  body.task-ui242 #workspace239{
    top:var(--section-top250,120px)!important;
    max-height:calc(100dvh - var(--section-top250,120px) - 44px)
  }
}
@media(pointer:coarse){#sections251:not([hidden]){min-height:42px}}''',
)
replace('  .compact-controls250 #taskbar239 [data-nav-open242] span{display:none}\n', '')

(root / "index.html").write_text(source)
(root / "obmerka-v251.html").write_text(source)
