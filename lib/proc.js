// Selbst modellierte 3D-Objekte (kein freies Modell verfügbar): bayerisches Wegkreuz und Maibaum
export function kruzifix(THREE){
  const g=new THREE.Group();
  const stone=new THREE.MeshStandardMaterial({color:0xb8b2a8,roughness:.9});
  const wood=new THREE.MeshStandardMaterial({color:0x6b4423,roughness:.75});
  const roof=new THREE.MeshStandardMaterial({color:0x3d2a1a,roughness:.6});
  const gold=new THREE.MeshStandardMaterial({color:0xe0b04a,metalness:.85,roughness:.28});
  const box=(w,h,d,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);g.add(o);return o};
  box(.52,.1,.52,stone,0,.05,0);box(.38,.12,.38,stone,0,.16,0);
  box(.09,1.32,.09,wood,0,.22+.66,0);box(.66,.09,.09,wood,0,1.16,0);
  const r1=box(.34,.025,.22,roof,-.12,1.58,0);r1.rotation.z=.6;const r2=box(.34,.025,.22,roof,.12,1.58,0);r2.rotation.z=-.6;
  box(.12,.06,.012,new THREE.MeshStandardMaterial({color:0xf4efe2}),0,1.33,.05);
  const cap=(r,l,x,y,z,rz)=>{const o=new THREE.Mesh(new THREE.CapsuleGeometry(r,l,4,10),gold);o.position.set(x,y,z);o.rotation.z=rz||0;g.add(o)};
  cap(.032,.2,0,.98,.06);cap(.02,.22,-.12,1.12,.06,1.38);cap(.02,.22,.12,1.12,.06,-1.38);cap(.022,.2,0,.78,.06);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.04,14,12),gold);head.position.set(.012,1.2,.06);g.add(head);
  return g;
}
export function maibaum(THREE){
  const g=new THREE.Group();
  const c=document.createElement("canvas");c.width=64;c.height=256;const x=c.getContext("2d");
  x.fillStyle="#ffffff";x.fillRect(0,0,64,256);x.fillStyle="#1e78c8";
  for(let i=-4;i<12;i++){x.beginPath();x.moveTo(0,i*32);x.lineTo(64,i*32+32);x.lineTo(64,i*32+48);x.lineTo(0,i*32+16);x.fill()}
  const tex=new THREE.CanvasTexture(c);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(1,5);tex.colorSpace=THREE.SRGBColorSpace;
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.03,.045,2.5,20),new THREE.MeshStandardMaterial({map:tex,roughness:.5}));pole.position.y=1.25+.08;g.add(pole);
  const green=new THREE.MeshStandardMaterial({color:0x2f7a3a,roughness:.8});
  const tuft=new THREE.Mesh(new THREE.ConeGeometry(.12,.38,10),green);tuft.position.y=2.75;g.add(tuft);
  const wreath=new THREE.Mesh(new THREE.TorusGeometry(.2,.035,8,24),green);wreath.rotation.x=Math.PI/2;wreath.position.y=2.35;g.add(wreath);
  const rib=new THREE.MeshStandardMaterial({color:0x1e78c8});
  for(let i=0;i<6;i++){const r=new THREE.Mesh(new THREE.BoxGeometry(.015,.3,.005),i%2?rib:new THREE.MeshStandardMaterial({color:0xffffff}));const a=i/6*Math.PI*2;r.position.set(Math.cos(a)*.2,2.2,Math.sin(a)*.2);g.add(r)}
  const cols=[0xd94a3a,0xe8b23c,0x3d8f4a,0x1e78c8,0x8a5a3a,0xffffff];
  [1.0,1.3,1.6,1.9].forEach((h,i)=>{const side=i%2?1:-1;
    const arm=new THREE.Mesh(new THREE.BoxGeometry(.22,.012,.012),new THREE.MeshStandardMaterial({color:0xdddddd}));arm.position.set(side*.12,h,0);g.add(arm);
    const sign=new THREE.Mesh(new THREE.BoxGeometry(.2,.12,.012),new THREE.MeshStandardMaterial({color:cols[i]}));sign.position.set(side*.24,h-.08,0);g.add(sign);
    const sign2=sign.clone();sign2.material=new THREE.MeshStandardMaterial({color:cols[(i+2)%6]});sign2.position.set(0,h-.08,side*.2);sign2.rotation.y=Math.PI/2;g.add(sign2)});
  const ground=new THREE.Mesh(new THREE.CylinderGeometry(.32,.36,.08,24),new THREE.MeshStandardMaterial({color:0x8a7a62,roughness:.95}));ground.position.y=.04;g.add(ground);
  return g;
}
