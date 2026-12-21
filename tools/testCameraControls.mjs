import assert from 'node:assert/strict';

globalThis.window = { matchMedia: () => ({ matches: false }) };
globalThis.document = { createElement: () => ({ setAttribute() {} }) };
globalThis.Option = class { constructor(text, value) { Object.assign(this,{text,value}); } };
const media = new EventTarget();
Object.defineProperty(globalThis,'navigator',{value:{mediaDevices:media}, configurable:true});
let ids = ['A','B','C'], requests = 0;
media.enumerateDevices = async () => ids.map(deviceId=>({deviceId,kind:'videoinput',label:'Camera '+deviceId}));
media.getUserMedia = async ({video}) => {
  requests++;
  const id = video.deviceId?.exact || 'B';
  if (id === 'C') throw new DOMException('Busy','NotReadableError');
  const track = Object.assign(new EventTarget(),{
    readyState:'live',label:'Camera '+id,getSettings:()=>({deviceId:id}),
    stop(){ this.readyState='ended'; }
  });
  return {getVideoTracks:()=>[track],getTracks:()=>[track]};
};
const {cameraManager:cam}=await import('../core/cameraManager.js');
const {bindCameraControls}=await import('../ui/cameraControls.js');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const dom={videoEl:{play:async()=>{}}};
const button=Object.assign(new EventTarget(),{classList:{toggle(){}}});
const select=Object.assign(new EventTarget(),{
  parentElement:{after(){}},replaceChildren(...opts){this.options=opts;this.value=opts[0]?.value;},
  add(opt){this.options.push(opt);}
});
const panel={querySelector:id=>id==='#uiCameraSelect'?select:button};

// Experience and tracking already running on first F9.
cam.bindDOM(dom);
await cam.startStream();
const controls=bindCameraControls(panel);
controls.setOpen(true);
await tick();
assert.equal(select.options.length,3);
assert.equal(select.value,'B');
assert.equal(requests,1);
assert.equal(button.textContent,'Ativa ✓');
for (const id of ['A','C']) {
  select.value=id;
  select.dispatchEvent(new Event('change'));
  await tick();
  assert.equal(select.value,'A');
  assert.equal(cam.stream.getVideoTracks()[0].getSettings().deviceId,'A');
}
ids=['A','B'];
media.dispatchEvent(new Event('devicechange'));
await tick();
assert.equal(select.options.length,2);
cam.stream.getVideoTracks()[0].dispatchEvent(new Event('ended'));
assert.equal(cam.stream,null);
assert.equal(button.textContent,'Conectar');
assert.equal(select.disabled,true);

// F9 already open at capture start, then reopened after another device change.
button.dispatchEvent(new Event('click'));
await tick();
assert.equal(select.value,'B');
controls.setOpen(false);
ids.push('C');
controls.setOpen(true);
await tick();
assert.equal(select.options.length,3);
media.enumerateDevices=async()=>{throw new Error('Unavailable');};
media.dispatchEvent(new Event('devicechange'));
await tick();
assert.equal(select.value,'B');
assert.equal(cam.stream.getVideoTracks()[0].readyState,'live');
cam.stopStream();
assert.equal(button.textContent,'Conectar');
console.log('Camera controls OK');