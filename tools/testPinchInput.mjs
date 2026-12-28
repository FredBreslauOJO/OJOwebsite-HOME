import assert from 'node:assert/strict';
globalThis.window = { matchMedia: () => ({ matches: false }) };
globalThis.document = { createElement: () => ({ setAttribute() {} }) };
const {createPinchReader, nearestLight, stylePinchCursor} = await import('../core/pinchInput.js');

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
  const lights = [0,.08,.04].map((x,id)=>({id,pos:{x:x/aspect,y:0,z:id===2?2:0}}));
  const pick = (x,prev)=>nearestLight(lights,{x:x/aspect,y:0},aspect,.08,prev);
  assert.equal(pick(.041),1);
  assert.equal(pick(.041,0),0);
  assert.equal(pick(.06,0),1);
  assert.equal(pick(.17,1),null);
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
