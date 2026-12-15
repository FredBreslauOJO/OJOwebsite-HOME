// Postshot SPZ v3, degree zero. Decode and sort off the render thread.
let xyz, depth, bins, radius, visibility, sortedAxis;
const counts = new Uint32Array(65536);

async function open(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error('SPZ HTTP ' + response.status);
  const compressed = await response.blob();
  const prefix = new Uint8Array(await compressed.slice(0, 2).arrayBuffer());
  const bytes = new Uint8Array(await (prefix[0] === 31 && prefix[1] === 139
    ? new Response(compressed.stream().pipeThrough(new DecompressionStream('gzip')))
    : compressed).arrayBuffer());
  const view = new DataView(bytes.buffer);
  const n = view.getUint32(8, true);
  if (view.getUint32(0, true) !== 0x5053474e || view.getUint32(4, true) !== 3 ||
      !n || n > 3000000 || bytes[12] !== 0 || bytes.length !== 16 + 20*n)
    throw Error('Expected Postshot SPZ v3, SH 0');
  const step = 2 ** -bytes[13];
  const data = new Float32Array(4096 * Math.ceil(n/1024) * 4);
  sortedAxis = null;
  radius = new Float32Array(n);
  visibility = new Uint8Array(n);
  xyz = new Float32Array(n*3);
  depth = new Float32Array(n);
  bins = new Uint16Array(n);
  const alpha = 16 + 9*n, rgb = alpha+n, scale = rgb+3*n, rot = scale+3*n;
  for (let i=0; i<n; i++) {
    const offset = i*16;
    for (let j=0; j<3; j++) {
      const k = 3*i+j;
      const p = view.getInt32(16+3*k,true) << 8 >> 8;
      xyz[k] = data[offset+j] = p*step;
      data[offset+4+j] = Math.exp(bytes[scale+k]/16-10);
      const c = Math.max(0,Math.min(1,(bytes[rgb+k]/255-.5)*1.880632+.5));
      data[offset+12+j] = c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
    }
    radius[i] = .06 * Math.sqrt(1+xyz[i*3]**2+xyz[i*3+1]**2+xyz[i*3+2]**2);
    data[offset+15] = bytes[alpha+i]/255;
    let bits = view.getUint32(rot+i*4,true);
    const largest = bits >>> 30;
    let sum = 0;
    for (let j=3; j>=0; j--) {
      if (j===largest) continue;
      const v = (bits & 511)*(bits & 512 ? -1 : 1)*Math.SQRT1_2/511;
      data[offset+8+j] = v;
      sum += v*v;
      bits >>>= 10;
    }
    data[offset+8+largest] = Math.sqrt(Math.max(0,1-sum));
  }
  postMessage({data,n},[data.buffer]);
}

// Planes are unit 4-vectors. The padding bounds camera movement between sorts.
function inside(planes,x,y,z,pad) {
  if (!planes) return false;
  return planes[0]*x+planes[1]*y+planes[2]*z+planes[3] >= -pad &&
    planes[4]*x+planes[5]*y+planes[6]*z+planes[7] >= -pad &&
    planes[8]*x+planes[9]*y+planes[10]*z+planes[11] >= -pad &&
    planes[12]*x+planes[13]*y+planes[14]*z+planes[15] >= -pad &&
    planes[16]*x+planes[17]*y+planes[18]*z+planes[19] >= -pad;
}

function sort({axis:[x,y,z],views,buffer}) {
  if (views) {
    for(let i=0,j=0;i<depth.length;i++,j+=3) {
      const a=xyz[j],b=xyz[j+1],c=xyz[j+2],pad=radius[i];
      visibility[i]=Number(inside(views[0],a,b,c,pad)) | (inside(views[1],a,b,c,pad)<<1);
    }
  }
  updateDepthOrder(x,y,z);
  const order=buffer ? new Float32Array(buffer) : new Float32Array(depth.length*3);
  let main=0,mirror=0;
  for(let k=0;k<depth.length;k++) {
    const i=depth[k], mask=visibility[i];
    order[3*k]=i;
    if(mask&1) order[3*(main++)+1]=i;
    if(mask&2) order[3*(mirror++)+2]=i;
  }
  postMessage({order,main,mirror},[order.buffer]);
}

// Translation and zoom change visibility but not depth order. Reuse the depth
// scratch space for exact indices (the SPZ decoder caps the count below 2^24).
function updateDepthOrder(x,y,z) {
  if(sortedAxis && x===sortedAxis[0] && y===sortedAxis[1] && z===sortedAxis[2]) return;
  sortedAxis=[x,y,z];
  let min=Infinity,max=-Infinity;
  for(let i=0,j=0;i<depth.length;i++,j+=3) {
    const d=depth[i]=xyz[j]*x+xyz[j+1]*y+xyz[j+2]*z;
    min=Math.min(min,d);
    max=Math.max(max,d);
  }
  const factor=65535/Math.max(1e-8,max-min);
  counts.fill(0);
  for(let i=0;i<depth.length;i++) {
    bins[i]=Math.max(0,Math.min(65535,(depth[i]-min)*factor));
    counts[bins[i]]++;
  }
  for(let i=0,sum=0;i<counts.length;i++) {
    const n=counts[i];
    counts[i]=sum;
    sum+=n;
  }
  for(let i=0;i<depth.length;i++) depth[counts[bins[i]]++]=i;
}
self.onmessage=async ({data})=>{
  try {
    if (data.url) await open(data.url);
    else sort(data);
  } catch(e) { postMessage({error:e.message}); }
};
