import test from 'node:test';
import assert from 'node:assert/strict';
import {CHURCH_AWAY,CHURCH_NEAR,GLOOM,distanceToPlot,showsFull} from './churchView';
import {siteById} from './precinctData';
import {CELL_SIZE as C} from './gothicVaultGeo';

const s=siteById('kostel')!;
const plot=[[s.x,s.y,s.w,s.h],...(s.more??[])].map(([x,y,w,h])=>({x:(x-s.x)*C,z:(y-s.y)*C,w:w*C,d:h*C}));

test('the full church comes near and goes farther off, without flicker between',()=>{
 assert.equal(distanceToPlot(plot,1,1),0);
 assert.equal(distanceToPlot(plot,-10,1),10);
 const between=(CHURCH_NEAR+CHURCH_AWAY)/2;
 assert.equal(showsFull(between,false),false);
 assert.equal(showsFull(between,true),true);
});

test('the shadow behind each door stays on the plot of the church',()=>{
 for(const g of GLOOM)for(const [x,z] of [[g.x0,g.z0],[g.x1,g.z0],[g.x0,g.z1],[g.x1,g.z1]])assert.equal(distanceToPlot(plot,x,z),0,`${x}, ${z}`);
});
