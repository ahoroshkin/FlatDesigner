// Editor type IDs are stable; kitchen sink and bathroom basin are distinct.
const mapping={bath:'bath',shower:'shower',dryer:'dryer',sauna:'sauna',wc:'toilet',basin:'sink',sofa:'sofa',fridge:'refrigerator',kmod:'base-cabinet',sink:'kitchen-sink',hob:'cooktop',dish:'dishwasher',bed2:'bed',bed1:'bed',wardrobe:'wardrobe',hall:'wardrobe',shoes:'shoe-cabinet',hook:'coat-hook',mirror:'hallway-mirror',mirrfull:'hallway-mirror',banq:'bench',desk:'desk',table:'table',dtable:'table',chair:'chair',tv:'tv',nstand:'nightstand',wash:'washing-machine',washcol:'laundry-column',kcorn:'corner-cabinet',kmodw:'upper-cabinet',hood:'hood',kpenov:'kitchen-oven-tall',kpen:'tall-cabinet'};
export const furnitureType=i=>i.semanticType??mapping[i.t??i.type]??null;

// Older saved projects can use types absent from the current stock catalogue.
// This second mapping is for recognising existing furnishings only; it must
// not turn an enclosing cabinet or complex assembly into a purchasable SKU.
const existingAliases={toilet:'toilet',wardVanity:'wardrobe',nightstand:'nightstand',bench:'bench',kblind266:'corner-cabinet',kpenfr:'tall-cabinet',washpen:'laundry-cabinet',tvst:'tv-stand',tvstand:'tv-stand',ctable:'coffee-table',console:'console'};
export const existingFurnitureType=i=>furnitureType(i)??existingAliases[i.t??i.type]??null;
export const hasExistingFurniture=project=>(project?.rooms??[]).some(r=>(r.items??[]).some(i=>existingFurnitureType(i)));
