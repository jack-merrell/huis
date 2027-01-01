// The camera direction points into the apartment. Keep a small dead band
// either side of grazing incidence so a facade doesn't flicker during orbit.
const gallery=1,balcony=2,left=4,right=8
export function nearFacades({x,z},previous=0){
 const near=(side,dot)=>dot>((previous&side) ? .07 : .15)?side:0
 return near(gallery,-z)|near(balcony,z)|near(left,x)|near(right,-x)
}

// Split fittings before batching so jambs, glass and moving leaves stay together.
export function attachment(id,source){
 if(/^(Bedroom|Kitchen) [|] heating/.test(source)||source==='Window recess | three plywood shelves')return gallery
 if(/^(Living room [|] heating|Balcony bedroom [|] radiators)/.test(source))return balcony
 if(/^(Bedroom window|Kitchen window|D01 |K10  )/.test(id)||
    /^Gallery \| (?!deck|kerb|soffit|cross beam)/.test(id))return gallery
 if(source==='Lounge | Morrison clock'||/^(Study window|Living window|Balcony bedroom window|D07 |Loggia )/.test(id))return balcony
 if(/^(Frame |Picture |HOVET )/.test(id))return right
 return 0
}

// The exported shell has breaks at the inner faces of the perimeter walls.
// Use all three vertices, including the top and reveals, to keep both skins
// together. The recessed balcony and curved cheek belong to the rear run.
export function shellSide(p,i){
 const a=p.getX(i),b=p.getX(i+1),c=p.getX(i+2)
 const d=-p.getZ(i),e=-p.getZ(i+1),f=-p.getZ(i+2)
 if(Math.max(d,e,f)<=.0001)return gallery
 if(Math.min(d,e,f)>=9.3599)return balcony
 if(Math.max(a,b,c)<=.0001)return left
 if(Math.min(a,b,c)>=10.1899)return right
 if(Math.min(d,e,f)>7.84)return balcony
 return 0
}
