const compactBar250=document.querySelector(".compact-controls250");
const storageDetail250=document.getElementById("storageControl250");
function storageStatus250(){
  const local=document.querySelector("#fileMark [data-saved197=local]");
  const cloud=document.getElementById("syncMark");
  storageDetail250.dataset.state=cloud.classList.contains("bad")||local?.classList.contains("bad")?"bad":
    local?.classList.contains("wait")||cloud.classList.contains("wait")?"wait":
    local?.classList.contains("good")?"good":"idle";
  const label=storageDetail250.querySelector("summary");
  label.title=[local?.textContent,cloud.textContent].filter(Boolean).join(" · ")||"Статус сохранения";
}
const storageWatch250=new MutationObserver(storageStatus250);
for(const node of [document.getElementById("fileMark"),document.getElementById("syncMark")]){
  storageWatch250.observe(node,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["class"]});
}
storageStatus250();

function compactNavPosition250(){
  const top=Math.round(compactBar250.getBoundingClientRect().bottom+4);
  document.body.style.setProperty("--section-top250",top+"px");
  const button=document.querySelector("#taskbar239 [data-nav-open242]");
  if(button) button.setAttribute("aria-expanded",String(navOpen242));
}
new ResizeObserver(compactNavPosition250).observe(compactBar250);
const navBefore250=navigation242;
navigation242=function(){navBefore250();compactNavPosition250();};

document.addEventListener("click",e=>{
  if(!e.target.closest("#storageControl250")) storageDetail250.open=false;
  if(e.target.closest("#syncMark")) storageDetail250.open=false;
  const more=compactBar250.querySelector(".compact-more250");
  if(more?.open&&(!e.target.closest(".compact-more250")||e.target.closest(".compact-more250 button"))) more.open=false;
  if(navOpen242&&!e.target.closest("#taskNav242,[data-nav-open242]")){
    navOpen242=false;
    navigation242();
  }
});
document.addEventListener("keydown",e=>{
  if(e.key!=="Escape") return;
  if(storageDetail250.open) storageDetail250.open=false;
  const more=compactBar250.querySelector(".compact-more250");
  if(more?.open) more.open=false;
  if(navOpen242){navOpen242=false;navigation242();}
});
