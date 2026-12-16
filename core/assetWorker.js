// Module workers have no document import map. Keep these versions in sync with index.html.
import { Texture, TextureLoader, MeshBasicMaterial } from 'https://cdn.jsdelivr.net/npm/three@0.164.1/+esm';
import { FBXLoader } from 'https://cdn.jsdelivr.net/npm/three@0.164.1/examples/jsm/loaders/FBXLoader.js/+esm';
import { EXRLoader } from 'https://cdn.jsdelivr.net/npm/three@0.164.1/examples/jsm/loaders/EXRLoader.js/+esm';

// FBXLoader reads window dimensions for the unused embedded camera. The site
// supplies its own material atlas, so no DOM image loaders are needed here.
self.window = { innerWidth: 1, innerHeight: 1, URL };
TextureLoader.prototype.load = () => new Texture();

function parseRig(bytes, buffers) {
  const rig = new FBXLoader().parse(bytes, '');
  const material = new MeshBasicMaterial();
  const lines = [];
  rig.traverse(node => {
    if (node.isLine) lines.push(node);
    if (!node.isMesh) return;
    node.material = material;
    const geometry = node.geometry;
    if (geometry.index || Object.keys(geometry.morphAttributes).length) throw Error('Unsupported rig geometry');
    for (const attr of Object.values(geometry.attributes)) {
      // Avoid expanding millions of floats into JS arrays for postMessage.
      buffers.add(attr.array.buffer);
      attr.toJSON = () => ({
        itemSize: attr.itemSize, normalized: attr.normalized,
        type: attr.array.constructor.name, array: attr.array,
      });
    }
  });
  lines.forEach(node => node.removeFromParent());
  return rig.toJSON();
}

self.onmessage = ({ data: { kind, bytes } }) => {
  try {
    if (kind === 'light') {
      const { data, width, height, type, format, colorSpace } = new EXRLoader().parse(bytes);
      self.postMessage({ kind, result: { data, width, height, type, format, colorSpace } }, [data.buffer]);
    } else {
      const buffers = new Set();
      const result = parseRig(bytes, buffers);
      self.postMessage({ kind, result }, [...buffers]);
    }
  } catch (error) {
    self.postMessage({ kind, error: error.message });
  }
};
