/** Original pixel paintings. Same palette and pixel scale in cave and bag. */
export type ForageArt='torch_simple'|'torch_tallow'|'torch_ember'|'flint_steel'|'harvest_root'|'dry_moss'|'resin_root'|'cave_root'|'wooden_stick'|'pine_resin'|'animal_fat'|'tallow'|'rat_carcass'|'snake_carcass'|'wolf_carcass'|'toad_carcass'|'raw_meat'|'cooked_meat'|'cave_bone'|'cave_stone'|'harvest_stones'|'fire_bed'|'hearth_bed'|'fire_bed_lit'|'hearth_bed_lit'|'focus_fire'|'focus_fire_alt'|'animal_hide'|'sling'|'sling_hand'|'camp_bedroll'|'camp_bundle'|'harvest_mushrooms'|'cave_mushroom'|'cooked_mushrooms'|'firewood'|'tinder';
type XY=readonly [number,number];
export function foragePixels(kind:ForageArt):Uint8Array{
 const n=32,out=new Uint8Array(n*n*4);
 const dot=(x:number,y:number,c:number)=>{x=Math.round(x);y=Math.round(y);if(x<1||y<1||x>=31||y>=31)return;const i=(y*n+x)*4;out.set([c>>16&255,c>>8&255,c&255,255],i);};
 const rect=(x:number,y:number,w:number,h:number,c:number)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++)dot(x+i,y+j,c);};
 const ellipse=(x:number,y:number,rx:number,ry:number,c:number)=>{for(let j=-Math.ceil(ry);j<=ry;j++)for(let i=-Math.ceil(rx);i<=rx;i++)if(i*i/(rx*rx)+j*j/(ry*ry)<=1)dot(x+i,y+j,c);};
 const line=(a:XY,b:XY,c:number,w=1)=>{const d=Math.max(1,Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]));for(let i=0;i<=d;i++)rect(a[0]+(b[0]-a[0])*i/d-(w>>1),a[1]+(b[1]-a[1])*i/d-(w>>1),w,w,c);};
 const path=(p:XY[],c:number,w=1)=>{for(let i=1;i<p.length;i++)line(p[i-1],p[i],c,w);};
 const poly=(p:XY[],c:number)=>{for(let y=1;y<31;y++)for(let x=1;x<31;x++){let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}if(inside)dot(x,y,c);}};
 const rnd=(i:number)=>{let a=Math.imul(i+17,0x45d9f3b);a=Math.imul(a^(a>>>13),0x45d9f3b);return((a^(a>>>16))>>>0)/4294967296;};
 const root=(p:XY[],width:number)=>{
  path(p,0x33231b,width+2);path(p,0x69452a,width);
  path(p.map(([x,y])=>[x-1,y]),0xa37b49,Math.max(1,width-2));
  for(let i=1;i<p.length;i++){const [x,y]=p[i];dot(x-1,y-1,0xc7995f);dot(x+1,y+1,0x4c301f);}
 };
 const resin=(x:number,y:number,r:number)=>{
  poly([[x,y-r-1],[x-r,y],[x-r+1,y+r],[x+1,y+r+1],[x+r,y+1],[x+r-1,y-1]],0x4e2d18);
  ellipse(x,y,r-1,Math.max(1,r-1),0xa65c21);ellipse(x-1,y-1,Math.max(1,r-2),Math.max(1,r-2),0xe29d3d);
  rect(x-1,y-2,2,2,0xf6d278);dot(x+1,y+1,0xce7f2c);
 };
 if(kind==='flint_steel'){
  // C-shaped forged striker and a rough, fractured flint.
  path([[19,6],[24,4],[28,7],[28,17],[24,23],[17,24],[13,21]],0x262727,5);
  path([[19,6],[24,4],[28,7],[28,17],[24,23],[17,24],[13,21]],0x797c75,3);
  path([[20,5],[24,4],[27,7],[27,16],[23,21]],0xc3bca7,1);
  poly([[3,17],[7,10],[14,9],[18,15],[15,26],[8,28],[3,24]],0x262c30);
  poly([[5,17],[9,11],[13,11],[15,16],[12,21],[5,23]],0x64747b);
  poly([[9,11],[15,10],[17,16],[14,19],[12,15]],0x9b9e92);
  path([[5,23],[12,21],[15,17]],0x48565e,2);
  dot(18,16,0xebbf68);dot(19,14,0xffd286);dot(15,8,0xc17a36);
 }else if(kind==='torch_simple'||kind==='torch_tallow'||kind==='torch_ember'){
  const ember=kind==='torch_ember',tallow=kind==='torch_tallow';
  root([[7,28],[10,23],[13,18],[17,11]],5);
  poly([[10,19],[13,8],[21,8],[24,13],[20,20],[15,21]],ember?0x39271f:0x51391f);
  poly([[12,17],[15,9],[20,10],[21,14],[18,19],[15,20]],ember?0x683b22:tallow?0xbba07a:0x866d43);
  for(let i=0;i<3;i++){line([13-i,12+i*3],[21-i,15+i*2],ember?0xd07935:tallow?0x755a3c:0xc2a06b,2);}
  poly([[13,12],[12,8],[15,5],[16,8],[18,2],[20,7],[23,5],[25,10],[22,14],[17,16]],ember?0xe45121:0xc65e22);
  poly([[15,12],[15,8],[18,5],[19,9],[21,6],[23,10],[20,14],[17,14]],tallow?0xf9cd73:0xffa442);
  poly([[17,12],[18,8],[19,11],[21,10],[20,13]],0xffe6a1);
  if(ember){dot(25,4,0xff9933);dot(14,3,0xe66b24);dot(19,1,0xffce70);}
 }else if(kind==='harvest_root'||kind==='resin_root'){
  const paths:XY[][]=[[[6,2],[9,9],[7,15],[11,22],[7,29]],[[14,2],[13,10],[18,16],[17,22],[22,29]],[[23,3],[21,11],[24,18],[26,27]]];
  for(const [i,p] of paths.entries()){root(p,4);for(let j=1;j<4;j++){const [x,y]=p[j];const d=(i+j)%2?1:-1;path([[x,y],[x+d*4,y+2],[x+d*6,y+5]],0x82613d,2);dot(x+d*5,y+4,0xb08b52);}}
  if(kind==='resin_root'){resin(10,11,4);resin(18,19,4);resin(24,14,3);resin(14,7,3);}
 }else if(kind==='cave_root'){
  root([[4,26],[8,20],[14,17],[16,10],[24,5],[28,4]],5);
  root([[13,17],[7,11],[6,5]],2);root([[16,11],[23,14],[28,12]],2);
  root([[8,21],[14,24],[19,27]],2);
  ellipse(27,4,2,2,0xd1ae73);dot(27,4,0x6a472c);
 }else if(kind==='wooden_stick'){
  root([[5,27],[11,22],[16,16],[21,10],[27,5]],4);
  path([[10,22],[15,16],[21,10],[26,6]],0xc5a06a,1);ellipse(27,5,2,2,0xc8a16a);dot(27,5,0x8e663b);ellipse(5,27,2,2,0x85603c);
 }else if(kind==='dry_moss'){
  for(let i=0;i<105;i++){
   const x=3+rnd(i*5)*26,y=5+rnd(i*5+1)*23;
   if((x-16)**2/157+(y-17)**2/119>1.12)continue;
   const r=1+rnd(i*5+2)*2.1;ellipse(x,y,r,r*.75,0x544721);
   ellipse(x-.7,y-.8,r*.8,r*.58,[0x777044,0x9c8952,0xb5a06a,0xd2bc85][Math.floor(rnd(i*5+3)*4)]);
   if(i%3===0)line([x,y],[x-2,y-2],0xc6b177);
  }
 }else if(kind==='pine_resin'){
  for(const [x,y,r] of [[11,19,7],[20,12,8],[23,23,5]])resin(x,y,r);
 }else if(kind==='animal_fat'){
  const p:XY[]=[[3,19],[5,11],[11,6],[19,5],[26,10],[29,17],[25,24],[18,27],[9,26],[4,23]];
  poly(p,0x5c4232);poly([[5,19],[7,12],[13,7],[19,7],[25,12],[27,18],[23,23],[16,25],[8,23]],0xc4a47f);
  poly([[6,16],[8,11],[14,8],[20,9],[25,13],[25,17],[18,18],[13,22],[8,20]],0xe4c6a0);
  path([[10,9],[14,10],[17,13],[23,14]],0xf8dfb6,2);path([[9,23],[15,21],[19,18],[24,20]],0x9b785e,2);
  for(let i=0;i<14;i++){const x=8+rnd(i*3)*16,y=10+rnd(i*3+1)*12;dot(x,y,i%3?0xd4b68f:0xa98b70);}
 }else if(kind==='animal_hide'){
  // Ragged tanned pelt, turned back at one corner; muted umber and ash.
  const contour:XY[]=[[3,7],[8,4],[12,7],[20,5],[25,3],[29,8],[25,13],[27,21],[29,26],[23,28],[18,25],[10,27],[5,30],[3,24],[6,19],[3,14]];
  poly(contour,0x443028);poly([[5,8],[9,6],[12,9],[20,7],[25,5],[27,9],[23,14],[25,20],[27,25],[23,26],[18,23],[10,25],[6,28],[5,24],[8,19],[5,14]],0x94714e);
  poly([[7,10],[13,11],[21,8],[24,10],[21,17],[24,22],[17,22],[12,24],[8,21],[9,17]],0xb28c60);
  for(let i=0;i<75;i++){const x=7+rnd(i*2)*18,y=9+rnd(i*2+1)*15;dot(x,y,[0x805939,0x9d754e,0xc39c70,0xb08a5d][i%4]);}
  path([[6,9],[9,7],[13,9],[20,7],[25,5]],0xd0ad7f);path([[5,24],[8,26],[12,24],[17,24]],0x5c4230);
 }else if(kind==='sling'||kind==='sling_hand'){
  const hand=kind==='sling_hand';
  // Period staff sling: a wooden shaft, braided leather cords and pouch.
  root([[9,29],[12,22],[15,14],[18,4]],4);
  path([[17,5],[20,8],[25,11],[28,15]],0x493023,2);
  path([[17,4],[20,7],[25,10],[28,14]],0xc5a274);
  path([[18,5],[19,12],[23,15]],0x806041,2);
  poly([[22,13],[25,12],[29,14],[30,18],[26,20],[22,17]],0x4a2d21);
  poly([[23,14],[26,13],[29,15],[29,17],[26,18],[23,16]],0x916343);
  path([[23,14],[26,13],[29,15]],0xc49b67);
  ellipse(26,15,2,2,0x89857a);dot(25,14,0xb8b3a5);
  for(let i=0;i<3;i++){line([15+i,8-i],[19+i,9-i],0x725336);}
  if(hand){
   poly([[3,31],[3,27],[6,23],[8,20],[11,19],[14,20],[16,23],[16,27],[17,30],[16,31]],0x2d251e);
   poly([[4,30],[5,26],[8,23],[11,21],[14,22],[15,26],[13,29],[14,31]],0x856b49);
   path([[6,26],[10,24],[14,24]],0xb39361,2);path([[7,28],[11,26],[14,26]],0x5e4931,2);
   line([4,30],[13,30],0x47372c,2);
  }
 }else if(kind==='camp_bedroll'){
  // Flat, worn bedroll: seams, patches, banding. Rendered only at own camp.
  poly([[2,6],[27,4],[30,8],[29,25],[25,28],[3,29],[1,25]],0x4b3928);
  poly([[3,7],[26,5],[28,9],[27,25],[24,26],[4,28],[2,24]],0x997d54);
  poly([[4,9],[25,7],[26,23],[23,25],[5,26],[4,23]],0xb4a07a);
  rect(4,8,7,17,0x84704e);rect(6,9,4,15,0xc6b58c);
  for(let y=10;y<25;y+=3)line([13,y],[25,y-1],0x9a8868);
  for(let i=0;i<36;i++){const x=12+rnd(i*2)*14,y=9+rnd(i*2+1)*15;dot(x,y,i%3?0xab9673:0x806e53);}
  path([[11,8],[11,24]],0x634831,2);path([[12,8],[12,24]],0x94734e);
  path([[24,7],[24,24]],0x654b32,2);path([[25,7],[25,24]],0x94734e);
  rect(16,12,5,4,0x8e7c5c);line([16,12],[20,12],0xc0ad86);
 }else if(kind==='camp_bundle'){
  poly([[4,13],[9,6],[22,5],[28,10],[29,24],[25,28],[7,28],[3,23]],0x4c382a);
  poly([[5,14],[10,8],[21,7],[26,11],[27,24],[23,26],[8,26],[5,22]],0x947351);
  path([[10,9],[10,25]],0x573f2e,3);path([[22,8],[23,25]],0x573f2e,3);
  path([[11,8],[11,25]],0xb59465);path([[22,8],[23,25]],0xb59465);rect(14,14,5,5,0xc09f75);
  for(let i=0;i<32;i++){const x=8+rnd(i*2)*16,y=10+rnd(i*2+1)*14;dot(x,y,i%3?0x896749:0xa7885d);}
 }else if(kind==='fire_bed'||kind==='hearth_bed'||kind==='fire_bed_lit'||kind==='hearth_bed_lit'){
  const hearth=kind.startsWith('hearth'),lit=kind.endsWith('_lit');
  ellipse(16,16,hearth?14:11,hearth?13:10,0x44332a);
  ellipse(16,16,10,9,0x302721);ellipse(16,16,8,7,0x514139);
  if(hearth)for(let i=0;i<10;i++){
   const a=i/10*Math.PI*2,x=16+Math.cos(a)*11.5,y=16+Math.sin(a)*11;
   poly([[x-4,y],[x-3,y-3],[x+1,y-4],[x+4,y-1],[x+3,y+3],[x-1,y+4]],0x4a443b);
   poly([[x-3,y-1],[x-2,y-3],[x+1,y-3],[x+3,y-1],[x+1,y+1],[x-2,y+2]],0x968878);
   line([x-2,y-2],[x+1,y-3],0xb8a797);dot(x+2,y,0x6a6153);
  }
  for(const [a,b] of [[[7,10],[24,22]],[[7,22],[24,9]],[[12,7],[20,25]]] as [XY,XY][]){
   line(a,b,0x382a23,5);line(a,b,0x69513a,3);line([a[0],a[1]-1],[b[0],b[1]-1],0x92704b,1);
   ellipse(a[0],a[1],2,2,0x897053);dot(a[0],a[1],0x4b3829);
  }
  for(let i=0;i<42;i++){
   const x=9+rnd(i*2)*14,y=9+rnd(i*2+1)*14;
   dot(x,y,lit?[0x843825,0xc35323,0xee8d38,0xeaab63][i%4]:[0x4e3e32,0x645044,0x897465,0x392c26][i%4]);
  }
 }else if(kind==='focus_fire'||kind==='focus_fire_alt'){
  const k=kind==='focus_fire_alt'?1:0;
  poly([[5,28],[4,23],[7,15],[8,9+k*3],[11,14],[14,2+k*4],[16,8],[18,4+k*5],[20,11],[24,8+k*3],[23,16],[27,21],[26,28]],0xb44428);
  poly([[7,28],[6,22],[11,16],[12,7+k*4],[15,17],[17,10],[19,5+k*5],[21,16],[24,14],[25,23],[24,28]],0xe16a2a);
  poly([[9,28],[9,23],[14,18],[14,13+k*2],[17,20],[19,13],[20,18],[23,23],[22,28]],0xf8a846);
  poly([[11,28],[11,24],[15,21],[16,17+k*2],[18,23],[21,20],[21,28]],0xffdc83);
  poly([[14,28],[14,25],[16,22],[18,25],[19,28]],0xffedb5);
  for(const [x,y,c] of [[6,13+k*2,0xdd7337],[11,4+k*4,0xf4af53],[24,3+k*4,0xcf642f],[26,14-k*3,0xe68c47],[8,24,0xf4a84e],[21,10,0xf2a94b]])dot(x,y,c);
 }else if(kind==='harvest_mushrooms'||kind==='cave_mushroom'||kind==='cooked_mushrooms'){
  // Distinct cream-stemmed, ochre-brown fantasy fungus. Cluster anchored at base,
  // inventory version harvested whole, cooked caps on a small wooden dish.
  const cooked=kind==='cooked_mushrooms';
  if(cooked){ellipse(16,23,14,7,0x423023);ellipse(16,21,13,6,0x8c633e);ellipse(16,21,10,4,0xb38a5b);}
  const specimens=kind==='harvest_mushrooms'?[[8,19,6,10],[17,11,8,18],[25,18,5,11]]:kind==='cave_mushroom'?[[12,9,9,19],[24,18,6,10]]:[[8,17,5,5],[16,14,6,6],[24,18,5,4]];
  for(const [x,y,r,h] of specimens){
   poly([[x-2,y],[x+2,y],[x+3,y+h],[x-3,y+h]],0x62523b);
   poly([[x-1,y+1],[x+1,y+1],[x+2,y+h-1],[x-2,y+h-1]],cooked?0xaa8a62:0xd9c8a4);
   line([x-1,y+2],[x-2,y+h-2],cooked?0xd5a672:0xebdfbd);
   const p:XY[]=[[x-r,y],[x-r+1,y-3],[x-r+3,y-5],[x-2,y-6],[x+2,y-6],[x+r-2,y-4],[x+r,y-1],[x+r-1,y+2],[x+2,y+3],[x-r+2,y+2]];
   poly(p,0x543529);poly([[x-r+1,y],[x-r+3,y-4],[x-1,y-5],[x+2,y-5],[x+r-2,y-3],[x+r-1,y+1],[x+1,y+2],[x-r+2,y+1]],cooked?0x9e6235:0xb38a57);
   path([[x-r+3,y-3],[x-1,y-4],[x+2,y-4],[x+r-2,y-2]],cooked?0xcf9557:0xd7b77a);
   for(let j=0;j<r;j+=2)dot(x-r+2+j,y-1+(j%3===0?1:0),cooked?0x70462d:0x9c7044);
   path([[x-r+2,y+1],[x,y+2],[x+r-2,y+1]],cooked?0x74452e:0xe1c79c);
   if(cooked)line([x-2,y-2],[x+3,y],0x68422c);
  }
  if(kind==='harvest_mushrooms'){for(let i=0;i<18;i++)dot(3+rnd(i*2)*25,28+rnd(i*2+1)*1.5,i%2?0x756449:0x51483a);}
 }else if(kind==='raw_meat'||kind==='cooked_meat'){
  const cooked=kind==='cooked_meat';
  poly([[3,17],[8,8],[18,4],[25,7],[29,14],[25,25],[17,28],[7,26]],0x36231e);
  poly([[5,17],[10,9],[18,6],[24,9],[26,15],[23,23],[16,26],[8,24]],cooked?0x834724:0x984436);
  poly([[7,15],[12,10],[19,8],[23,11],[24,16],[18,22],[10,22]],cooked?0xb66e37:0xb95e54);
  path([[7,17],[9,11],[16,8],[21,8]],cooked?0xe0a362:0xe5ae91,2);
  path([[10,24],[17,20],[23,20]],cooked?0x553321:0x74332d,2);
  for(let i=0;i<35;i++){const x=9+rnd(i*2)*14,y=10+rnd(i*2+1)*11;dot(x,y,cooked?(i%3?0x94552e:0xd08b4c):(i%3?0xa75043:0xd0826a));}
  if(cooked){line([9,14],[18,11],0x694024,2);line([12,20],[22,16],0x694024,2);}
  else{path([[10,13],[15,15],[18,14]],0xe4b69c);path([[13,22],[16,18],[21,16]],0xd7927a);}
 }else if(kind==='cave_bone'){
  path([[7,24],[14,17],[24,8]],0x62543d,7);path([[7,24],[14,17],[24,8]],0xc3b28b,5);
  ellipse(5,23,4,4,0x897957);ellipse(9,27,4,3,0xb7a383);
  ellipse(22,5,4,4,0xd5c4a0);ellipse(27,8,4,4,0xb6a685);
  path([[7,23],[14,16],[23,7]],0xe9d9b2,2);
 }else if(kind==='firewood'){
  // Three split logs, two below and one on top, each with its end grain to the front.
  for(const [x,y] of [[8,21],[20,22],[14,11]] as const){
   poly([[x-6,y-2],[x+1,y-9],[x+10,y-6],[x+10,y+1],[x+3,y+7],[x-6,y+3]],0x33231b);
   poly([[x-4,y-3],[x+1,y-8],[x+9,y-5],[x+3,y]],0x69452a);
   poly([[x+3,y],[x+9,y-5],[x+9,y+1],[x+3,y+6]],0x4c301f);
   poly([[x-5,y-2],[x+3,y],[x+3,y+6],[x-5,y+3]],0xc7995f);
   path([[x-3,y],[x+1,y+1],[x+1,y+4],[x-3,y+2],[x-3,y]],0x9a6f42);
   dot(x-1,y+2,0x69452a);path([[x-1,y-4],[x+5,y-6]],0xa37b49);
  }
 }else if(kind==='tinder'){
  // A slice of dried bracket fungus, its underside rubbed to loose fibres.
  poly([[3,18],[6,10],[13,6],[22,6],[28,11],[29,18],[25,19],[7,20]],0x2f221a);
  poly([[5,17],[8,11],[14,8],[21,8],[26,12],[27,17]],0x6b4a30);
  path([[7,14],[12,10],[20,9],[25,13]],0x9c7248,2);path([[8,17],[13,14],[21,13],[26,16]],0x4c3322,2);
  poly([[6,19],[27,18],[24,23],[18,26],[11,25]],0x8d6238);
  poly([[8,20],[25,19],[22,22],[17,24],[12,23]],0xc99a5c);
  for(let i=0;i<22;i++){const x=9+rnd(i*3)*14,y=20+rnd(i*3+1)*4;line([x,y],[x+(rnd(i*3+2)<.5?-3:3),y+1],i%3?0xdcb677:0xa87a48);}
  dot(24,6,0xffd286);dot(26,4,0xebbf68);dot(22,3,0xc17a36);
 }else if(kind==='cave_stone'||kind==='harvest_stones'){
  for(const [x,y,r] of (kind==='cave_stone'?[[16,17,12]]:[[8,19,6],[21,20,8],[14,10,7],[27,14,4]])){
   poly([[x-r,y],[x-r*.6,y-r*.7],[x+r*.3,y-r],[x+r,y-r*.2],[x+r*.65,y+r*.65],[x-r*.35,y+r*.72]],0x3c3934);
   poly([[x-r*.82,y],[x-r*.5,y-r*.65],[x+r*.25,y-r*.85],[x+r*.82,y-r*.18],[x+r*.22,y+r*.27],[x-r*.42,y+r*.38]],0x858074);
   poly([[x-r*.5,y-r*.65],[x+r*.25,y-r*.85],[x+r*.53,y-r*.4],[x-r*.05,y-r*.1]],0xb1a99a);
   path([[x-r*.72,y],[x-r*.12,y-r*.15],[x+r*.3,y+r*.1]],0x625e54);
  }
 }else if(kind==='toad_carcass'){
  for(const [x,y] of [[6,9],[6,25],[25,9],[25,25]]){path([[16,17],[x,y],[x+(x<16?-3:3),y]],0x40442e,5);path([[16,17],[x,y]],0x777e56,3);}
  ellipse(15,18,11,8,0x353c2c);ellipse(14,15,9,6,0x777d50);ellipse(24,16,6,5,0x90906a);
  for(let i=0;i<35;i++){const x=7+rnd(i*2)*17,y=11+rnd(i*2+1)*10;dot(x,y,i%3?0x51583c:0xa6a378);}
  line([24,14],[26,14],0x252b21,2);path([[23,19],[27,18],[29,17]],0x444633);
 }else if(kind==='snake_carcass'){
  const p:XY[]=[[3,25],[8,21],[14,24],[23,23],[27,18],[23,12],[13,10],[9,14],[14,17],[20,15]];
  path(p,0x293025,6);path(p,0x596049,4);path(p.map(([x,y])=>[x,y-1]),0x929371,2);
  for(let i=1;i<p.length-1;i++){const [x,y]=p[i];line([x-1,y-2],[x+1,y+1],0x454c37);}
  ellipse(20,15,4,3,0x697052);line([21,14],[22,14],0x24241d);dot(18,13,0xa7a17b);
 }else if(kind==='rat_carcass'||kind==='wolf_carcass'){
  const dog=kind==='wolf_carcass';
  path([[7,20],[3,23],[2,28],[7,29]],dog?0x554732:0x9b7a68,dog?3:2);
  for(const [x,y] of [[11,10],[10,23],[21,10],[21,24]]){
   path([[x,16],[x,y],[x+(x<16?-3:3),y+(y<16?-2:2)]],0x473b30,4);
   path([[x,16],[x,y],[x+(x<16?-3:3),y+(y<16?-2:2)]],dog?0x85745b:0x8c7c69,2);
  }
  ellipse(15,17,10,7,0x463c32);ellipse(13,15,8,5,dog?0x7d6e53:0x867969);
  for(let i=0;i<34;i++){const x=8+rnd(i*2)*15,y=12+rnd(i*2+1)*9;dot(x,y,i%3?0x66594b:0xa09176);}
  ellipse(24,16,5,5,0x6e5f4b);poly([[25,13],[29,14],[30,18],[25,20],[22,16]],dog?0x9a8b72:0xa69682);
  ellipse(22,12,2,2,0x927c63);ellipse(22,20,2,2,0x816b59);line([25,15],[26,15],0x29231b);dot(29,17,0x2d251e);
 }else if(kind==='tallow'){
  poly([[4,16],[10,9],[22,8],[28,13],[28,23],[23,27],[8,27],[4,23]],0x715b3b);
  poly([[6,17],[11,12],[22,11],[26,15],[26,22],[22,25],[8,25],[6,22]],0xbda577);
  poly([[5,15],[10,9],[21,8],[27,13],[23,18],[10,19]],0xead8a7);
  path([[9,12],[13,10],[21,10],[24,12]],0xffe6b1,2);
  path([[10,19],[22,18],[26,15]],0x9d845a,2);line([9,21],[9,24],0xd4bd8c);
 }
 return out;
}
