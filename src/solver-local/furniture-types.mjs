// Editor type IDs are stable; kitchen sink and bathroom basin are distinct.
const mapping={bath:'bath',wc:'toilet',basin:'sink',sofa:'sofa',fridge:'refrigerator',kmod:'base-cabinet',sink:'kitchen-sink',hob:'cooktop',dish:'dishwasher',bed2:'bed',bed1:'bed',wardrobe:'wardrobe',hall:'wardrobe',shoes:'shoe-cabinet',hook:'coat-hook',mirror:'hallway-mirror',mirrfull:'hallway-mirror',banq:'bench',desk:'desk',table:'table',dtable:'table',chair:'chair',tv:'tv',nstand:'nightstand',wash:'washing-machine',kcorn:'corner-cabinet'};
export const furnitureType=i=>i.semanticType??mapping[i.t??i.type]??null;
