/** Original 64×64 cutouts; not tiles, loot or interactable objects.
 * Palette deliberately restrained: matte weathering, not luminous stickers.
 * Coordinates are native art pixels (not scaled-up 32 px originals). */
export const DETAIL_SPRITES=['crack','inscription','iron_eye','damp_stain','nailed_plank','cloth_remnant','slime_trace','smoke_clump','blood_trace','ectoplasm_trace','spark_chip','stone_dust','spent_torch'] as const;
export type DetailSprite=typeof DETAIL_SPRITES[number];
const S=64;
type P=readonly[number,number];
export function detailPixels(kind:DetailSprite|'bone'|'broken_jar'|'rotten_boards'|'wax'|'web'|'rubble'):Uint8Array{
 const out=new Uint8Array(S*S*4);
 const dot=(x:number,y:number,c:number)=>{x=Math.round(x);y=Math.round(y);if(x<1||y<1||x>=63||y>=63)return;const i=(y*S+x)*4;out.set([c>>16&255,c>>8&255,c&255,255],i);};
 const rect=(x:number,y:number,w:number,h:number,c:number)=>{for(let v=0;v<h;v++)for(let u=0;u<w;u++)dot(x+u,y+v,c);};
 const line=(a:P,b:P,c:number,w=1)=>{const n=Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),1);for(let i=0;i<=n;i++)rect(Math.round(a[0]+(b[0]-a[0])*i/n)-Math.floor(w/2),Math.round(a[1]+(b[1]-a[1])*i/n)-Math.floor(w/2),w,w,c);};
 const path=(p:P[],c:number,w=1)=>{for(let i=1;i<p.length;i++)line(p[i-1],p[i],c,w);};
 const ellipse=(x:number,y:number,rx:number,ry:number,c:number)=>{for(let j=-Math.ceil(ry);j<=ry;j++)for(let i=-Math.ceil(rx);i<=rx;i++)if(i*i/rx/rx+j*j/ry/ry<=1)dot(x+i,y+j,c);};
 const poly=(ps:P[],c:number)=>{for(let y=1;y<63;y++)for(let x=1;x<63;x++){let q=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){const a=ps[i],b=ps[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])q=!q;}if(q)dot(x,y,c);}};
 const hash=(i:number)=>{let n=Math.imul(i+117,0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return((n^(n>>>16))>>>0)/4294967296;};
 const rock=(x:number,y:number,w:number,h:number)=>{
  const p:P[]=[[x,y+h],[x+2,y+h*.45],[x+w*.43,y],[x+w*.8,y+2],[x+w,y+h*.65],[x+w-2,y+h]];
  poly(p,0x50514a);poly([p[1],p[2],p[3],[x+w*.66,y+h*.57],[x+w*.24,y+h*.73]],0x818076);
  path([p[1],p[2],p[3]],0xa19e8e);line([x+w*.66,y+h*.57],[x+w-2,y+h],0x383c37);
  for(let i=0;i<8;i++){const u=x+3+hash(i+37*x)*Math.max(1,w-6),v=y+h*.55+hash(i+11*y)*h*.16;dot(u,v,i%2?0x77766b:0x62645c);}
 };
 const plank=(p:P[],seed:number)=>{poly(p,0x4c3525);path([p[0],p[1],p[2]],0x957047,2);for(let j=0;j<4;j++){const t=(j+1)/5,aa:P=[p[0][0]+(p[3][0]-p[0][0])*t,p[0][1]+(p[3][1]-p[0][1])*t],bb:P=[p[1][0]+(p[2][0]-p[1][0])*t,p[1][1]+(p[2][1]-p[1][1])*t];line(aa,bb,j%2?0x6e5135:0x382b22);const a:P=[aa[0]+(bb[0]-aa[0])*.25,aa[1]+(bb[1]-aa[1])*.25];dot(a[0]+seed%2,a[1]+1,0xa18355);}};
 switch(kind){
 case 'crack':{
  const c:P[]=[[20,3],[23,11],[19,19],[27,27],[24,35],[35,43],[32,50],[41,61]];
  path(c.map(([x,y])=>[x+2,y]),0x837d6c);path(c,0x34352f,2);path([[23,11],[14,14],[9,21],[4,23]],0x45473c);path([[27,27],[37,25],[44,31],[56,28]],0x3f4339,2);path([[35,43],[43,45],[48,53]],0x4c4a41);break;
 }
 case 'inscription':{
  // Discrete carved I H S, a worn devotional maker's mark, not a puzzle clue.
  const strokes:P[][]=[[[10,18],[22,18]],[[16,18],[16,38]],[[10,38],[22,38]],[[27,18],[27,39]],[[39,18],[39,39]],[[27,28],[39,28]],[[54,19],[45,19],[43,24],[47,28],[53,30],[54,35],[50,39],[43,39]]];
  for(const s of strokes){path(s.map(([x,y])=>[x+1,y+1]),0x928879,2);path(s,0x46443c,2);}
  line([19,48],[44,47],0x4c4940);dot(21,46,0x8f8475);dot(50,41,0x6b6558);break;
 }
 case 'iron_eye':{
  poly([[24,7],[37,7],[42,13],[39,28],[25,28],[21,13]],0x302d28);
  poly([[25,9],[35,9],[39,15],[36,25],[26,25],[24,15]],0x55544d);
  ellipse(31,13,3,3,0x262724);rect(29,11,3,1,0x98958a);ellipse(31,24,3,3,0x282522);
  for(let a=0;a<Math.PI*2;a+=.025){const x=31+13*Math.cos(a),y=38+17*Math.sin(a);ellipse(x,y,3,3,0x292a27);if(Math.sin(a)<.16&&Math.cos(a)<.55)ellipse(x-1,y-1,1.4,1.4,0x8b8170);else dot(x,y,0x5d4d3e);}
  for(let i=0;i<19;i++){const a=hash(i)*Math.PI*2;dot(31+13*Math.cos(a),38+17*Math.sin(a),0x70503a);}break;
 }
 case 'damp_stain':{
  // Dithered mineral stain tapers to transparency, no rectangular backdrop.
  for(let y=3;y<62;y++)for(let x=3;x<62;x++){const u=(x-32)/28,v=(y-32)/30;const n=hash(x*75+y*113),b=hash(Math.floor(x/4)*51+Math.floor(y/5)*17);
   const streak=.15*Math.sin(x*.65+Math.floor(y/8)*.16)+b*.18,q=1-u*u-v*v+streak-.22;
   if(q>0&&n<Math.min(.83,q*1.35)){const t=hash(x*19+y*31);dot(x,y,t<.4?0x343f35:t<.78?0x484e3c:0x656452);}
  }break;
 }
 case 'nailed_plank':{
  plank([[7,33],[50,14],[55,25],[12,44]],1);
  plank([[9,18],[55,28],[51,39],[5,29]],2);
  for(const [x,y] of [[11,23],[49,32],[14,36],[50,20]]){ellipse(x,y,2,2,0x292b28);dot(x-1,y-1,0xa39b88);}break;
 }
 case 'cloth_remnant':{
  const p:P[]=[[19,4],[45,7],[41,24],[45,32],[37,54],[30,45],[24,59],[18,44],[22,33],[15,26]];
  poly(p,0x492c2a);poly([[20,7],[29,7],[28,42],[24,53],[22,39],[25,24]],0x745044);
  poly([[34,8],[42,9],[38,27],[42,34],[37,49],[33,43],[35,29]],0x604138);
  path([[22,8],[22,18],[25,29]],0x937461);path([[34,8],[33,25],[31,39]],0x352723,2);
  for(let y=12;y<45;y+=3)for(let x=23;x<38;x+=3)if(hash(x+y*63)>.72)dot(x,y,0x805a46);
  for(let j=0;j<5;j++)line([25+j*3,45-j%2*4],[24+j*3,51-j%2*4],0x705248);break;
 }
 case 'web':{
  const o:P=[3,3],ends:P[]=[[61,3],[60,26],[47,40],[26,53],[3,61]];for(const e of ends)line(o,e,0x99978a);
  for(const k of [.19,.33,.52,.70,.91])for(let i=1;i<ends.length;i++){const a=ends[i-1],b=ends[i],x:P=[o[0]+(a[0]-o[0])*k,o[1]+(a[1]-o[1])*k],y:P=[o[0]+(b[0]-o[0])*k,o[1]+(b[1]-o[1])*k];path([x,[(x[0]+y[0])*.5-1,(x[1]+y[1])*.5-1],y],i%2?0x8e8a7b:0x6d6c60);}
  for(let i=0;i<13;i++)dot(5+hash(i)*20,4+hash(i+27)*20,0x726f61);break;
 }
 case 'bone':{
  for(const [x,y,a,b] of [[6,46,52,22],[17,52,45,43],[22,28,47,51]]){line([x,y],[a,b],0x817766,6);line([x,y-1],[a,b-1],0xab9e84,4);ellipse(x,y,5,4,0xbeb198);ellipse(a,b,5,4,0x978b76);line([x+2,y-2],[a-2,b-2],0xd4c4a3);}
  ellipse(32,34,11,10,0x867c68);ellipse(30,31,9,8,0xc0ad8e);ellipse(26,33,3,3,0x4a443b);ellipse(35,33,3,3,0x4a443b);rect(29,37,3,3,0x5b5140);rect(26,41,11,2,0x8c7d68);break;
 }
 case 'broken_jar':{
  poly([[11,59],[7,49],[9,25],[17,16],[18,8],[28,8],[26,20],[35,28],[29,36],[36,39],[32,55],[26,60]],0x674832);
  poly([[12,56],[11,28],[21,17],[21,10],[25,10],[22,20],[30,28],[26,38],[28,49],[23,57]],0xa5734f);
  for(let y=22;y<55;y+=5){line([12,y],[26,y+1],y%2?0x825538:0xbc8b61);dot(14,y-1,0xc39366);}
  path([[13,27],[21,23],[27,25]],0xc49465,2);path([[26,20],[35,28],[29,36],[36,39]],0x442f25,2);
  poly([[35,55],[44,45],[57,46],[61,58]],0x90603e);path([[36,55],[44,45],[57,46]],0xc09165,2);break;
 }
 case 'rotten_boards': plank([[4,48],[47,9],[55,17],[11,58]],1);plank([[17,56],[51,33],[60,42],[25,61]],2);for(const [x,y] of [[45,14],[10,51],[51,39],[24,56]]){ellipse(x,y,2,2,0x292723);dot(x-1,y-1,0x867c64);}break;
 case 'wax': poly([[5,56],[9,51],[18,54],[29,39],[32,13],[35,41],[43,53],[51,49],[59,56],[53,61],[12,61]],0x827354);poly([[10,56],[22,54],[30,41],[33,27],[36,49],[43,55],[53,54],[56,58],[11,58]],0xb6a477);path([[32,23],[32,42],[27,53]],0xd7c28c,2);dot(39,53,0xe0c993);break;
 case 'rubble': rock(3,43,23,17);rock(22,26,34,30);rock(40,45,21,15);rock(15,48,18,12);for(let i=0;i<20;i++)dot(4+hash(i)*54,57+hash(i+23)*4,0x838071);break;
 case 'slime_trace': for(let i=0;i<15;i++){const x=8+hash(i)*48,y=16+hash(i+29)*37;ellipse(x,y,2+hash(i+12)*6,1+hash(i+11)*3,0x394b37);line([x-1,y],[x+2,y-1],0x617454);}break;
 case 'blood_trace': for(let i=0;i<14;i++){const x=14+hash(i)*36,y=21+hash(i+48)*26;ellipse(x,y,1+hash(i+12)*4,1+hash(i+11)*2,i%3?0x542a24:0x87372b);}break;
 case 'ectoplasm_trace':for(let i=0;i<16;i++){const x=10+hash(i)*43,y=19+hash(i+41)*27;ellipse(x,y,1+hash(i+12)*3,1+hash(i+11)*2,i%3?0x3d5e60:0x87a5a1);}break;
 case 'smoke_clump':{
  // Read as a coherent puff at small scale, not a cloud of bright noise.
  const lobes=[[18,34,13,12],[30,25,17,14],[42,34,14,13],[32,43,17,10]];
  for(let y=8;y<57;y++)for(let x=3;x<61;x++){
   const r=Math.min(...lobes.map(([cx,cy,rx,ry])=>(x-cx)**2/rx**2+(y-cy)**2/ry**2));
   const b=hash(Math.floor(x/5)*71+Math.floor(y/4)*37);
   if(r>1.0||r>.76&&((x+y)%3===0))continue;
   dot(x,y,r>.72?0x454d50:y<31&&b>.3?0x838b8e:b>.55?0x6a7478:0x555f65);
  }break;
 }
 case 'spark_chip':path([[7,55],[31,31],[56,8]],0xb36631,3);path([[12,51],[31,31],[47,18]],0xf4c172,2);rect(31,30,3,3,0xffe6a3);break;
 case 'stone_dust':for(let i=0;i<28;i++){const x=7+hash(i)*49,y=13+hash(i+41)*40;ellipse(x,y,1+hash(i+12)*2,1+hash(i+11)*2,i%3?0x888070:0xb4a38b);}break;
 case 'spent_torch':path([[9,54],[48,17]],0x3c2b21,7);path([[10,53],[46,17]],0x7d5536,4);path([[11,51],[41,22]],0x9e7747);ellipse(48,17,7,9,0x242522);path([[42,16],[54,21]],0x47423a,2);dot(47,12,0x947b54);break;
 }
 return out;
}
