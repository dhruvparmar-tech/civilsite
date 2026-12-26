import * as THREE from 'three';

export function createBeacon(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(160, 160, false);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 3, 7);
    camera.lookAt(0, 0.9, 0);
    const line = new THREE.LineBasicMaterial({ color: 0xf2b422 });
    const pin = new THREE.Group();
    const head = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(0.65, 1)), line);
    head.position.y = 1.85;
    const tip = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.ConeGeometry(0.45, 1.2, 8)), line);
    tip.rotation.x = Math.PI;
    tip.position.y = 0.6;
    pin.add(head, tip);
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 48 }, (_, i) => new THREE.Vector3(Math.cos((i / 48) * Math.PI * 2), 0, Math.sin((i / 48) * Math.PI * 2))),
    ), line);
    scene.add(pin, ring);
  return (s) => {
      pin.rotation.y = s * 0.6;
      ring.scale.setScalar(1 + ((s * 0.5) % 1) * 0.7);
      renderer.render(scene, camera);
    };
  }
