// Use assembly names across material batches, so a single switch hides all
// the surfaces, seams and hardware belonging to an object.
const names={
 'Balcony bedroom | PAX':'PAX wardrobe',
 'Balcony bedroom | IKEA PS 2026':'IKEA PS bedside table',
 'Balcony bedroom | PS pine shelving':'PS pine shelves',
 'Lounge | Gallery wall':'Gallery wall',
 '09  Furniture | your designs':'TESAMMANS rug',
 'Balcony bedroom | TIDTABELL':'TIDTABELL rug',
 'Lounge | Lobi ottoman':'Lobi ottoman',
 'Lounge | BAGGBODA':'BAGGBODA coffee table',
 'Lounge | PS 2026 and Signe':'PS corner cabinet',
 'Lounge | HOVET and VARMBLIXT':'HOVET mirror',
 'Lounge | Bruce balcony bench':'Bruce balcony bench',
 'Lounge | SONGMICS kitchen bin':'Kitchen bin',
 'Lounge | PS balcony table':'PS balcony table',
 'Bumbba | Brown Sugar':'Bumbba sofa',
 'Crib | Small bedroom':'Baby crib',
 'Lounge | Folded FRÖSVI':'FRÖSVI folding chairs',
 'Lounge | STOCKHOLM':'STOCKHOLM rug',
 'Dining | opposite sofa':'Dining table and seating',
 'Dining | HAY Perforated Medium':'HAY perforated cabinet',
 'Doon 65 | pair at bar':'Doon bar stools',
 'Window recess | three plywood shelves':'Kitchen shelves',
 'Hall | Bosch WGG244FSNL':'Bosch washing machine',
 'Breakfast bar | living room side':'Breakfast bar',
 'Kitchen | Aluminium angle':'Breakfast bar',
 'Audio | Technics SL-1210MK7':'Technics turntable',
 'Audio | Left monitor and stand':'Left speaker',
 'Audio | Right monitor and stand':'Right speaker',
 'Audio | LP sleeves':'Records',
 'Shower | fittings':'Shower fittings',
 'Services | Boiler':'Boiler',
 'Services | WC':'WC fittings',
 'Balcony bedroom | radiators (estimated)':'Master bedroom radiators',
 'Living room | heating estimates':'Living room radiators',
 'Bedroom | heating estimate':'Small bedroom radiator',
 'Kitchen | heating estimate':'Kitchen radiator'
}
export function fixtureItem(id){
 const name=id.split(' |')[0]
 if(name==='GULLSUDARE')return id.endsWith(' small')?'Small bedroom globe':'Master bedroom globe'
 if(name.endsWith('downlight'))return name
 return ({
  'Compass 260':'Sofa pendant',Corner:'Hue light bar','PS lamp':'PS uplighter',
  DEJSA:'DEJSA table lamp',VARMBLIXT:'VARMBLIXT wall lamp',Cogumelo:'Cogumelo lamp',
  'Portable PS':'PS speaker lamp',FADO:'FADO shelf lamp'
 })[name]||'Dining pendant'
}
export function layerItem(layer,source,id){
 if(layer==='lighting')return fixtureItem(id)
 if(layer!=='equipment'&&layer!=='furniture')return
 if(id.startsWith('Dvu |'))return 'Dvu cushions'
 if(id.startsWith('Lobi |'))return 'Lobi sofa'
 if(id.startsWith('Wine |'))return 'Wine rack'
 if(id.startsWith('OMAR |'))return 'OMAR book rack'
 if(id.startsWith('HAY |'))return 'HAY pouf'
 if(id.startsWith('Forti |'))return 'Forti bed'
 if(source==='Dining | balcony corner')return id.startsWith('High chair')?'High chair':'Plant and stool'
 if(source==='Washroom | fittings')return layer==='furniture'?'Laundry sorter':'Vanity'
 if(source==='Kitchen | Keuken'||source==='Upper units and extractor'){
  return ({K01:'Dishwasher',K05:'Gas hob',K08:'Upper cabinets',K09:'Extractor hood',K12:'Kitchen backsplash'})[id.slice(0,3)]||'Kitchen units'
 }
 return names[source]||source.replace(' | ',' · ')
}

// Keep supported objects with their hosts without changing their own switches.
const supports={
 'Dvu cushions':'Lobi sofa',
 'Wine rack':'Breakfast bar',
 'FADO shelf lamp':'Kitchen shelves',
 'PS speaker lamp':'Left speaker',
 'DEJSA table lamp':'IKEA PS bedside table',
 'Cogumelo lamp':'HAY perforated cabinet'
}
export function itemHidden(hidden,item){
 return hidden.has(item)||hidden.has(supports[item])
}
