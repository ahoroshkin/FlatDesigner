from pathlib import Path
root=Path(__file__).resolve().parents[1]
s=(root/'obmerka-v287.html').read_text()
def replace(a,b):
 global s
 assert s.count(a)==1,(a[:120],s.count(a))
 s=s.replace(a,b)
replace('const APP_VER="v287", APP_DATE="19.12.2026";','const APP_VER="v288", APP_DATE="22.12.2026";')
# Keep original dimensions and construct the opening exactly as specified, with no geometry edits in project.
a=s.index('    case "gkbox":{',s.index('function v3Furn('))
b=s.index('    case "acout":',a)
s=s[:a]+'''    case "gkbox":{
      const mat=v3WallMat(room), G=boxGeometry288(it);
      if(!it.gkn){v3B(g,-hw,hw,0,h,-hd,hd,mat);}
      else{
        const x=-hw+G.x, y=G.nb, X=x+G.nw, Y=y+G.nh, z=hd-G.nd;
        v3B(g,-hw,hw,0,h,-hd,z,mat);
        v3B(g,-hw,x,0,h,z,hd,mat);v3B(g,X,hw,0,h,z,hd,mat);
        v3B(g,x,X,0,y,z,hd,mat);v3B(g,x,X,Y,h,z,hd,mat);
      }
      boxMesh288(g,room,it);
      break;
    }
'''+s[b:]
replace('    covUnits(p, r, fl, extra);\n    (r.tiles||[]).forEach(z=>{','''    covUnits(p, r, fl, extra);
    for(const it of r.items||[])if(it.type==='gkbox')for(const f of boxLayout288(r,it)){
      if(!f.C)continue;const C=f.C,F=C.F,o=wt[F.name]||(wt[F.name]={area:0,pcs:0});
      o.area+=C.area/1e6;o.pcs+=C.withRes;
      extra.grout=(extra.grout||0)+C.groutKg;extra.tglue=(extra.tglue||0)+C.glueKg;
    }
    (r.tiles||[]).forEach(z=>{''')
replace('{g:"Облицовка стен", rows:[','{g:"Облицовка стен и коробов ГКЛ", rows:[')
replace('k+" — стены","м²",o.area','k+" — стены и ГКЛ","м²",o.area')
# actual clipped cell parts on the wall elevation
replace('''    C.cells.forEach(c=>{
      if(c.skip) return;
      const x1=X(cl(c.t1,Z.t1,Z.t2)), x2=X(cl(c.t2,Z.t1,Z.t2));
      const y1=Y(cl(c.h2,Z.h1,Z.h2)), y2=Y(cl(c.h1,Z.h1,Z.h2));''','''    C.cells.forEach(cell=>(cell.parts||[]).forEach(c=>{
      c.whole=cell.whole;
      const x1=X(cl(c.t1,Z.t1,Z.t2)), x2=X(cl(c.t2,Z.t1,Z.t2));
      const y1=Y(cl(c.h2,Z.h1,Z.h2)), y2=Y(cl(c.h1,Z.h1,Z.h2));''')
replace('''    });
    o.push(`<rect x="${X(Z.t1)}" y="${Y(Z.h2)}"''','''    }));
    o.push(`<rect x="${X(Z.t1)}" y="${Y(Z.h2)}"''')
replace('    o.push(furnFrontSVG(it,t1,t2,b,top,X,Y,col,Hc));','''    o.push(furnFrontSVG(it,t1,t2,b,top,X,Y,col,Hc));
    if(it.type==='gkbox'&&S.show.tile!==false&&opt.noTile!==true)o.push(boxElevation288(r,it,'front',t1,t2,b,top,X,Y));''')
replace('    const tw=[...new Set((r.tiles||[]).map(z=>+z.wall||0))].sort((a,b)=>a-b);','''    parts.push(...boxReport288(r,stamp));
    const tw=[...new Set((r.tiles||[]).map(z=>+z.wall||0))].sort((a,b)=>a-b);''')
replace("cover:'ламинат паркет плитка раскладка напольное покрытие',baseboard:", "cover:'ламинат паркет плитка керамогранит мозаика раскладка напольное покрытие',wallfin:'плитка керамогранит облицовка стен коробов ниш отделка каталог',baseboard:")
replace("['wallfin','Стены · чистовая отделка']","['wallfin','Плитка и керамогранит · стены и ГКЛ']")
replace('if(tw.length && S.show.tile!==false){','if(tw.length){')
replace('if(S.show.tile!==false && opt.noTile!==true) tilesOf(r)', 'if((S.show.tile!==false||opt.print) && opt.noTile!==true) tilesOf(r)')
replace("if(it.type==='gkbox'&&S.show.tile!==false&&opt.noTile!==true)", "if(it.type==='gkbox'&&(S.show.tile!==false||opt.print)&&opt.noTile!==true)")
replace("if(/^wtile\\|/.test(x.k))return 'Облицовка стен: '+x.n.replace(/ — стены$/,'');", "if(/^wtile\\|/.test(x.k))return 'Облицовка стен и ГКЛ: '+x.n.replace(/ — стены(?: и ГКЛ)?$/,'');")
# Keep the original bottom sheet actions and layout controls, but add an explicit common catalogue link.
replace("\nconst SAVED_JSON=", (root/'tools/finish288.js').read_text()+"\nconst SAVED_JSON=")
for name in ['obmerka-v288.html','index.html']:(root/name).write_text(s)
