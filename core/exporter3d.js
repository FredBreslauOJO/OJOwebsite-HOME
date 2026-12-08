import * as THREE from 'three';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Exporta malha fechada (Watertight) em STL Binário pronta para Bambu Studio / PrusaSlicer / Cura.
 * Converte de Y-up (Three.js) para Z-up, escala em milímetros e apoia o ponto inferior em Z = 0.
 */
export function downloadPrintableSTL(sourceMesh, filename = 'token_cristal.stl', scaleMm = 28) {
  const geoClone = sourceMesh.geometry.clone();
  geoClone.scale(scaleMm, scaleMm, scaleMm);
  geoClone.rotateX(Math.PI / 2);
  geoClone.computeBoundingBox();
  if (geoClone.boundingBox) {
    geoClone.translate(0, 0, -geoClone.boundingBox.min.z);
  }
  geoClone.computeVertexNormals();

  const tempMesh = new THREE.Mesh(geoClone);
  const exporter = new STLExporter();
  const stlBuffer = exporter.parse(tempMesh, { binary: true });
  const blob = new Blob([stlBuffer], { type: 'application/octet-stream' });
  triggerDownload(blob, filename);
  geoClone.dispose();
}

/**
 * Exporta o cristal ou cluster flutuante em .GLB com material PBR + Vertex Colors para apps 3D externos.
 */
export function downloadDigitalGLB(object3D, filename = 'token_cristal.glb') {
  const exportTarget =
    typeof object3D?.userData?.buildPbrExportClone === 'function'
      ? object3D.userData.buildPbrExportClone()
      : object3D;

  const exporter = new GLTFExporter();
  exporter.parse(
    exportTarget,
    (glbBuffer) => {
      const blob = new Blob([glbBuffer], { type: 'model/gltf-binary' });
      triggerDownload(blob, filename);
      if (exportTarget !== object3D) {
        exportTarget.geometry?.dispose?.();
        exportTarget.material?.dispose?.();
      }
    },
    (err) => console.error('Erro ao exportar GLB:', err),
    { binary: true }
  );
}