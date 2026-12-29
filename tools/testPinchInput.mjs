import assert from 'node:assert/strict';
globalThis.window = { matchMedia: () => ({ matches: false }) };
globalThis.document = { createElement: () => ({ setAttribute() {} }) };
const {createPinchReader, createResistanceGrip, snapJoint, createPinchGrip, pickPinchTarget, followPinch, stylePinchCursor} = await import('../core/pinchInput.js');

for (const mobile of [true, false]) {
  const video = {videoWidth:1280, videoHeight:720};
  const lm = Array.from({length:21}, () => ({x:.25,y:.4}));
  lm[0].y = .6;
  const read = createPinchReader();
  function sample(gap, time) {
    lm[4].y = .4 - gap/2;
    lm[8].y = .4 + gap/2;
    return read(lm,video,mobile,time);
  }
  const start = sample(.2,0);
  assert.equal(start.opening,true);
  assert.ok(Math.abs(start.ndcX-.5)<1e-6 && Math.abs(start.ndcY-.2)<1e-6);
  let result;
  for(let i=1;i<=8;i++) result = sample(.01,i*33);
  assert.equal(result.closing,true);
  for(let i=9;i<=16;i++) result = sample(.2,i*33);
  assert.equal(result.opening,true);
  for(const point of lm) point.x=.8;
  assert.ok(Math.abs(createPinchReader()(lm, video, mobile, 600).ndcX+.6)<1e-6);
  const aspect = mobile ? .46 : 1.78;
  const joints = {head:{x:0,y:.28,z:0},chest:{x:0,y:.1,z:0},pelvis:{x:0,y:-.07,z:0},wrist:{x:.4,y:.12,z:0}};
  const projected = {copy(p){return Object.assign(this,p)},project(){return this}};
  const ray = {setFromCamera(){}, intersectObjects(hits){return hits.map(object=>({object}))}};
  const pick = (point,hits=[]) => pickPinchTarget(point,{aspect},ray,hits,id=>id,
    Object.keys(joints),id=>joints[id],projected,mobile);
  assert.equal(pick({x:.01,y:.11},['head','chest']),'chest');
  assert.equal(pick({x:-.8,y:-.8}),null);
  const grip = createPinchGrip();
  let time=1000;
  const tick=gap=>grip.sample(sample(gap,time+=33),mobile,time);
  const captures=[];
  for(const [id,point] of Object.entries(joints)){
    for(let i=0;i<12;i++){
      const g=tick(.01);
      if(g.canGrab){
        const target=pick({x:point.x+.02,y:point.y+.02});
        assert.equal(target,id);
        captures.push(target);
        grip.consume();
      }
    }
    // The stage releases the joint on rupture before the user opens the hand.
    for(let i=0;i<12;i++) assert.equal(tick(.01).canGrab,false);
    for(let i=0;i<10;i++) tick(.2);
    assert.equal(tick(.2).pinching,false);
  }
  assert.deepEqual(captures,['head','chest','pelvis','wrist']);
  grip.reset();
  assert.equal(grip.sample({closing:true,opening:false},mobile,time).canGrab,true);
  const cursor = {x:0,lerp(target,a){this.x+=(target.x-this.x)*a}};
  for(let i=0;i<6;i++) followPinch(cursor,{x:1},1/60);
  assert.ok(cursor.x>.83 && cursor.x<.84);
  const resistance = createResistanceGrip();
  const points = Object.entries(joints).map(([id,p])=>({id,...p}));
  const [w,h] = mobile ? [390,844] : [1920,1080];
  const at = (p,t,open=false)=>resistance.sample({
    ndcX:p.x,ndcY:p.y,rawRatio:open ? 1 : .1,closing:!open,
  },mobile,t);
  const grab = (id,t) => {
    const p = joints[id];
    assert.equal(snapJoint(points,{x:p.x+62/w,y:p.y},w,h,null)?.id,id);
    assert.equal(at(p,t).canGrab,true);
    resistance.consume();
    resistance.rupture(t+300,p.x,p.y);
    assert.equal(resistance.remaining(t+300),1);
    assert.equal(resistance.remaining(t+575),.5);
    assert.equal(at(p,t+840).canGrab,false);
    assert.equal(resistance.remaining(t+850),0);
    assert.equal(at(p,t+900).canGrab,false);
  };
  at({x:.9,y:.9},0);
  grab('head',800); // close before entering the target
  grab('chest',1800);
  grab('pelvis',2800);
  grab('wrist',3800);
  assert.equal(at(joints.head,4800).canGrab,true);
  resistance.consume();
  resistance.rupture(4900,0,.28);
  at(joints.head,4910,true);
  assert.equal(at(joints.head,5020,true).pinching,false);
  assert.equal(resistance.remaining(5020),0);
  assert.equal(at(joints.chest,5060).canGrab,true);
  resistance.reset();
  assert.equal(at(joints.head,5070).canGrab,true);
  assert.equal(snapJoint(points,{x:-.95,y:-.95},w,h,null),null);
  assert.equal(snapJoint(points,{x:0,y:.185},w,h,'head').id,'head');
  assert.equal(snapJoint(points,joints.chest,w,h,'head').id,'chest');
  let color, size;
  const dot={material:{color:{setHex:c=>color=c}}},ring={scale:{setScalar:s=>size=s}};
  stylePinchCursor(dot,ring,2,false,false);
  assert.equal(size,2.1);
  assert.equal(color,0x38bdf8);
  stylePinchCursor(dot,ring,.1,true,mobile);
  assert.equal(size,.45);
  assert.equal(color,mobile?0xffc16b:0xb8ff57);
}
console.log('Pinch input OK');
