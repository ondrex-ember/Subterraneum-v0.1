import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildAtmosphere,type WeatherKind} from './titleAtmosphere';
import {computeSky} from './sky';
import {createFallingWeather,fogDensity,outdoorDressing,outdoorLight,seasonColor,skyDirection} from './outdoorSky';

const sky=(day:string,hour:number,weather:WeatherKind='clear')=>
 computeSky(buildAtmosphere({presetId:'live',source:'live',hour,weather,temperatureC:5}),new Date(day+'T11:00:00Z'));
const lum=(c:THREE.Color)=>c.r*.3+c.g*.6+c.b*.1;
const lamps=(s:ReturnType<typeof sky>)=>{
 const hemi=new THREE.HemisphereLight(),sun=new THREE.DirectionalLight();outdoorLight(s,0,hemi,sun);
 return {hemi,sun};
};

test('north is away, east is to the right',()=>{
 assert.ok(skyDirection(0,0).z<-.99);assert.ok(skyDirection(90,0).x>.99);assert.ok(skyDirection(180,45).y>.7);
});

test('sun by day from its own side, a faint moon by night',()=>{
 const noon=lamps(sky('2027-06-21',12)),evening=lamps(sky('2027-06-21',18)),night=lamps(sky('2027-06-21',0));
 assert.ok(noon.sun.position.z>0,'the noon sun stands in the south');
 assert.ok(evening.sun.position.x<0,'the evening sun stands in the west');
 assert.ok(noon.hemi.intensity>1.2&&noon.sun.intensity>1);
 assert.ok(night.hemi.intensity<noon.hemi.intensity*.35,'the night is dark');
 assert.ok(night.sun.intensity<.55);
 assert.ok(lamps(sky('2027-06-21',12,'rain')).sun.intensity<noon.sun.intensity*.2,'no sun through rain clouds');
});

test('fog is thick, a clear day is not',()=>{
 assert.ok(fogDensity(sky('2027-10-15',9,'fog'))>fogDensity(sky('2027-10-15',9))*2.5);
});

test('things without light of their own follow the day, and are put back after',()=>{
 const root=new THREE.Group(),geo=new THREE.PlaneGeometry();
 const make=(self?:string,color=0x808080)=>{const m=new THREE.MeshBasicMaterial({color});if(self)m.userData.selfLit=self;root.add(new THREE.Mesh(geo,m));return m;};
 const plain=make(),window=make('window'),moon=make('moon'),flame=make(undefined,0xffaa44);
 const tree=new THREE.MeshLambertMaterial({color:0xffffff});tree.userData.season='tree';root.add(new THREE.Mesh(geo,tree));
 const dress=outdoorDressing(root,new Set([flame]));
 dress.apply(sky('2027-10-25',12),0);
 const noonPlain=lum(plain.color),noonWindow=lum(window.color);
 assert.equal(moon.visible,false);
 assert.ok(tree.color.r>tree.color.b*2,'gold leaves in late October');
 dress.apply(sky('2027-10-25',23),0);
 assert.ok(lum(plain.color)<noonPlain*.3,'nothing glows at night');
 assert.ok(lum(window.color)>noonWindow*1.5,'a lit window stands out after dark');
 assert.equal(flame.color.getHex(),0xffaa44);
 dress.restore();
 assert.equal(plain.color.getHex(),0x808080);assert.equal(tree.color.getHex(),0xffffff);assert.equal(moon.visible,true);
 // the same material dressed a second time starts again from its own colour
 const again=outdoorDressing(root,new Set());again.apply(sky('2027-10-25',23),0);again.restore();
 assert.equal(plain.color.getHex(),0x808080);
});

test('leaves turn with the year',()=>{
 const summer=seasonColor(sky('2027-07-01',12),'tree'),autumn=seasonColor(sky('2027-10-25',12),'tree'),winter=seasonColor(sky('2027-01-15',12),'tree');
 assert.ok(summer.g>summer.r);assert.ok(autumn.r>autumn.g);assert.ok(winter.r>=winter.g);
});

test('rain and snow fall only when the sky sends them',()=>{
 const falling=createFallingWeather(),[rain,snow]=falling.root.children;
 falling.update(sky('2027-06-01',12),1,0,0);assert.ok(!rain.visible&&!snow.visible);
 falling.update(sky('2027-06-01',12,'rain'),1,0,0);assert.ok(rain.visible&&!snow.visible);
 falling.update(sky('2027-01-10',12,'snow'),1,4,5);assert.ok(snow.visible&&!rain.visible);
 assert.deepEqual([falling.root.position.x,falling.root.position.z],[4,5]);
 falling.dispose();
});
