import React, { useEffect, useRef, useState } from 'react';
import { Scene } from './core/Scene';
import { Loop } from './systems/Loop';
import { SceneBuilder } from './core/SceneBuilder';
import { Editor } from './systems/Editor';
import { RobotComponent } from './components/RobotComponent';
import { LidarComponent } from './components/LidarComponent';
import { RaspberryPiCameraComponent } from './components/RaspberryPiCameraComponent';
import { N20MotorComponent } from './components/N20MotorComponent';
import { RigidBodyComponent } from './components/RigidBodyComponent';
import { GameObject } from './core/GameObject';
import { HistoryManager } from './core/History';
import * as THREE from 'three';

function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const sceneBuilderRef = useRef<SceneBuilder | null>(null);
  const sceneRef = useRef<Scene | null>(null);
  const historyRef = useRef<HistoryManager>(new HistoryManager());

  const [robot, setRobot] = useState<GameObject | null>(null);
  const [selectedObject, setSelectedObject] = useState<any | null>(null);
  const [hierarchy, setHierarchy] = useState<GameObject[]>([]);
  
  // UI State
  const [activeTab, setActiveTab] = useState<'scene' | 'game' | 'builder'>('scene');
  const [showHierarchy, setShowHierarchy] = useState(true);
  const [showInspector, setShowInspector] = useState(true);
  const [snappingEnabled, setSnappingEnabled] = useState(true);

  // Robot Controls
  const [vl, setVl] = useState(0);
  const [vr, setVr] = useState(0);
  
  // Editor State
  const [transformMode, setTransformMode] = useState<'translate' | 'rotate'>('translate');
  const [refreshTrigger, setRefreshTrigger] = useState(0); 

  useEffect(() => {
    const checkSize = () => {
        if (window.innerWidth < 768) {
            setShowHierarchy(false);
            setShowInspector(false);
        } else {
            setShowHierarchy(true);
            setShowInspector(true);
        }
    };
    checkSize();
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;

    const scene = new Scene(containerRef.current);
    sceneRef.current = scene;

    const builder = new SceneBuilder(scene);
    sceneBuilderRef.current = builder;
    
    const loop = new Loop(scene);
    const editor = new Editor(scene);
    editorRef.current = editor;

    const { robot: createdRobot } = builder.buildDefaultScene();
    setRobot(createdRobot);
    setHierarchy([...scene.gameObjects]);

    const cameraComp = createdRobot.getComponent(RaspberryPiCameraComponent);
    if (cameraComp) {
        scene.robotCamera = cameraComp.camera;
    }

    editor.onObjectSelected = (obj) => {
        setSelectedObject(obj);
        if (window.innerWidth < 768 && obj) {
            setShowInspector(true);
            setShowHierarchy(false); 
        }
    };
    editor.onObjectChanged = () => setRefreshTrigger(n => n + 1);

    editor.onTransformFinished = (obj, oldPos, oldRot, newPos, newRot) => {
        historyRef.current.push({
            execute: () => {
                obj.position.copy(newPos);
                obj.rotation.copy(newRot);
                obj.updateMatrixWorld(true);
                setRefreshTrigger(n => n + 1);
            },
            undo: () => {
                obj.position.copy(oldPos);
                obj.rotation.copy(oldRot);
                obj.updateMatrixWorld(true);
                setRefreshTrigger(n => n + 1);
            }
        });
    };

    loop.start();

    return () => {
      loop.stop();
      editor.dispose();
      scene.dispose();
    };
  }, []);

  useEffect(() => {
    if (!sceneRef.current || !editorRef.current) return;
    
    sceneRef.current.viewMode = activeTab;

    if (activeTab === 'game') {
        editorRef.current.deselect();
        sceneRef.current.setIsolateMode(null);
        editorRef.current.setScope('global');
    } 
    else if (activeTab === 'builder' && robot) {
        sceneRef.current.setIsolateMode(robot.group);
        editorRef.current.setScope('local', robot.group);
        if (sceneRef.current.controls) {
            const pos = robot.group.position;
            sceneRef.current.controls.target.set(pos.x, pos.y, pos.z);
        }
    } 
    else {
        sceneRef.current.setIsolateMode(null);
        editorRef.current.setScope('global');
    }
  }, [activeTab, robot]);

  useEffect(() => {
    if (editorRef.current) {
        editorRef.current.setSnapping(snappingEnabled);
    }
  }, [snappingEnabled]);

  useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
          if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

          const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
          const cmdKey = isMac ? e.metaKey : e.ctrlKey;

          if (cmdKey && e.key.toLowerCase() === 'z') {
              e.preventDefault();
              if (e.shiftKey) {
                  historyRef.current.redo();
              } else {
                  historyRef.current.undo();
              }
              if (sceneRef.current) setHierarchy([...sceneRef.current.gameObjects]);
              setRefreshTrigger(n => n+1);
              return;
          }

          if (selectedObject && activeTab !== 'game') {
              if (e.key.toLowerCase() === 'w') setTransformMode('translate');
              if (e.key.toLowerCase() === 'e') setTransformMode('rotate');
              if ((e.key === 'Delete' || e.key === 'Backspace')) {
                  if (activeTab === 'builder') handleDeletePart();
              }
          }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedObject, activeTab]);

  useEffect(() => {
    if (robot) {
      const robotComp = robot.getComponent(RobotComponent);
      if (robotComp) robotComp.setSpeeds(vl, vr);
    }
  }, [vl, vr, robot]);

  useEffect(() => {
    if (editorRef.current) editorRef.current.setMode(transformMode);
  }, [transformMode]);

  const handlePointerDown = (e: React.MouseEvent<HTMLDivElement>) => {
      if (activeTab === 'game') return;
      if (editorRef.current) editorRef.current.onPointerDown(e);
  };

  const handleAddObstacle = () => {
      if (sceneBuilderRef.current && sceneRef.current) {
          const x = (Math.random() * 10) - 5;
          const z = (Math.random() * 10) - 5;
          const newObj = sceneBuilderRef.current.addObstacleAt(x, z);
          if (editorRef.current && activeTab === 'scene') editorRef.current.select(newObj);
          setHierarchy([...sceneRef.current.gameObjects]);
          historyRef.current.push({
              execute: () => {
                  if (!sceneRef.current) return;
                  sceneRef.current.add(newObj);
                  setHierarchy([...sceneRef.current.gameObjects]);
              },
              undo: () => {
                  if (!sceneRef.current) return;
                  sceneRef.current.remove(newObj);
                  setHierarchy([...sceneRef.current.gameObjects]);
                  if (editorRef.current) editorRef.current.deselect();
              }
          });
      }
  };

  const addPartToRobot = (type: 'cube' | 'sphere' | 'camera' | 'wheel' | 'n20') => {
      if (!robot || !editorRef.current) return;

      const robotBox = new THREE.Box3().setFromObject(robot.group);
      const spawnHeight = robotBox.max.y;

      if (type === 'camera' || type === 'n20') {
          const component = type === 'camera' ? new RaspberryPiCameraComponent() : new N20MotorComponent();
          robot.addComponent(component);
          
          const partMesh = (component as any).mesh;
          partMesh.position.y = spawnHeight;
          partMesh.castShadow = true;
          
          editorRef.current.selectMesh(partMesh);
          
          if (type === 'camera' && sceneRef.current) {
              sceneRef.current.robotCamera = (component as RaspberryPiCameraComponent).camera;
          }

          historyRef.current.push({
              execute: () => {
                  robot.addComponent(component);
                  if (type === 'camera' && sceneRef.current) {
                      sceneRef.current.robotCamera = (component as RaspberryPiCameraComponent).camera;
                  }
              },
              undo: () => {
                  robot.removeComponent(component);
                  editorRef.current?.deselect();
              }
          });
          return;
      }

      let mesh: THREE.Object3D;
      const material = new THREE.MeshStandardMaterial({ color: 0xcccccc });

      if (type === 'cube') {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), material);
          mesh.name = "Box_Part";
      } else if (type === 'sphere') {
          mesh = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 16), material);
          mesh.name = "Sphere_Part";
      } else {
           const geo = new THREE.CylinderGeometry(0.08, 0.08, 0.05, 16);
           geo.rotateZ(Math.PI / 2);
           const mat = new THREE.MeshStandardMaterial({ color: 0x222222 });
           mesh = new THREE.Mesh(geo, mat);
           mesh.name = "Wheel_Part";
      }

      mesh.position.y = spawnHeight;
      mesh.castShadow = true;
      robot.group.add(mesh);
      editorRef.current.selectMesh(mesh);

      historyRef.current.push({
          execute: () => { robot.group.add(mesh); },
          undo: () => { 
              robot.group.remove(mesh);
              editorRef.current?.deselect();
          }
      });
  };

  const handleDeletePart = () => {
      if (activeTab === 'builder' && selectedObject && selectedObject instanceof THREE.Object3D && robot) {
          if (selectedObject.parent === robot.group) {
              const objToDelete = selectedObject;
              const parent = robot.group;
              
              // Smart Deletion for Components
              if (objToDelete.name === 'RPi_Camera_Module' || objToDelete.name === 'N20_Motor_Wheel_Module') {
                   const comp = robot.components.find(c => (c as any).mesh === objToDelete);
                   if (comp) {
                       robot.removeComponent(comp); 
                       historyRef.current.push({
                           execute: () => {
                               robot.removeComponent(comp);
                               editorRef.current?.deselect();
                           },
                           undo: () => { robot.addComponent(comp); }
                       });
                       editorRef.current?.deselect();
                       return;
                   }
              }

              parent.remove(objToDelete);
              editorRef.current?.deselect();
              historyRef.current.push({
                  execute: () => {
                      parent.remove(objToDelete);
                      editorRef.current?.deselect();
                  },
                  undo: () => { parent.add(objToDelete); }
              });
          }
      }
  };

  const handleSelectObject = (obj: GameObject) => {
    if (activeTab === 'game') return;
    if (activeTab === 'builder' && obj !== robot) return;
    if (editorRef.current) editorRef.current.select(obj);
  };

  const getIcon = (name: string) => {
      if (name.includes('Robot')) return 'smart_toy';
      if (name === 'Arena') return 'grid_on';
      if (name === 'Obstacle') return 'check_box_outline_blank'; 
      return 'category';
  };

  const getSelectedName = () => {
      if (!selectedObject) return '';
      if (selectedObject instanceof GameObject) return selectedObject.name;
      if (selectedObject instanceof THREE.Object3D) return selectedObject.name || 'Unnamed Part';
      return 'Unknown';
  };

  const getSelectedTransform = () => {
      if (!selectedObject) return { pos: new THREE.Vector3(), rot: new THREE.Euler() };
      if (selectedObject instanceof GameObject) return { pos: selectedObject.transform.position, rot: selectedObject.transform.rotation };
      return { pos: selectedObject.position, rot: selectedObject.rotation };
  };

  return (
    <div className="flex h-screen w-full flex-col bg-gray-950 font-sans text-gray-100 overflow-hidden">
      <header className="flex h-14 items-center justify-between border-b border-gray-750 bg-gray-850 px-4 shrink-0 z-20">
        <div className="flex items-center gap-3">
            <button 
                onClick={() => setShowHierarchy(!showHierarchy)}
                className={`flex items-center justify-center p-1.5 rounded hover:bg-gray-700 transition-colors ${showHierarchy ? 'text-blue-400' : 'text-gray-400'}`}
                title="Toggle Hierarchy"
            >
                <span className="material-icons">menu</span>
            </button>
            <div className="hidden sm:flex h-8 w-8 items-center justify-center rounded bg-blue-600 font-bold shadow-lg">RS</div>
            <h1 className="hidden sm:block text-lg font-bold tracking-tight">RoboSim 3.0</h1>
        </div>

        <div className="flex bg-gray-900 rounded-lg p-1 border border-gray-750">
             <button onClick={() => setActiveTab('scene')} className={`px-3 py-1 text-xs font-bold rounded flex gap-2 items-center ${activeTab === 'scene' ? 'bg-gray-700 text-white' : 'text-gray-400 hover:text-white'}`}>
                <span className="material-icons text-[14px]">grid_4x4</span> SCENE
             </button>
             <button onClick={() => setActiveTab('builder')} className={`px-3 py-1 text-xs font-bold rounded flex gap-2 items-center ${activeTab === 'builder' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}>
                <span className="material-icons text-[14px]">build</span> BUILD
             </button>
             <button onClick={() => setActiveTab('game')} className={`px-3 py-1 text-xs font-bold rounded flex gap-2 items-center ${activeTab === 'game' ? 'bg-green-600 text-white' : 'text-gray-400 hover:text-white'}`}>
                <span className="material-icons text-[14px]">videogame_asset</span> PLAY
             </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
             {selectedObject && activeTab !== 'game' && (
                <div className="flex bg-gray-900 rounded-lg p-1 border border-gray-750">
                    <button onClick={() => setTransformMode('translate')} className={`px-3 py-1 text-xs font-medium rounded ${transformMode === 'translate' ? 'bg-blue-600 text-white' : 'text-gray-400'}`}>
                        <span className="material-icons text-[16px]">open_with</span>
                    </button>
                    <button onClick={() => setTransformMode('rotate')} className={`px-3 py-1 text-xs font-medium rounded ${transformMode === 'rotate' ? 'bg-blue-600 text-white' : 'text-gray-400'}`}>
                        <span className="material-icons text-[16px]">refresh</span>
                    </button>
                </div>
             )}
             {activeTab === 'scene' && (
                <button onClick={handleAddObstacle} className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-xs font-bold rounded">
                    <span className="material-icons text-[16px] mr-1 align-middle">add</span> CUBE
                </button>
             )}
             <button onClick={() => setShowInspector(!showInspector)} className={`p-1.5 rounded border border-transparent ${showInspector ? 'text-blue-400 bg-gray-900 border-gray-700' : 'text-gray-400'}`}>
                <span className="material-icons">tune</span>
            </button>
        </div>
      </header>

      <div className="relative flex flex-1 overflow-hidden">
        {showHierarchy && activeTab !== 'builder' && (
            <aside className="absolute md:relative z-10 h-full w-64 flex-none border-r border-gray-750 bg-gray-900/95 md:bg-gray-900 flex flex-col shadow-xl md:shadow-none">
                <div className="flex items-center justify-between p-3 border-b border-gray-800">
                    <span className="text-xs font-bold text-gray-400 flex items-center gap-2">HIERARCHY</span>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                    {hierarchy.map(obj => (
                        <div key={obj.id} onClick={() => handleSelectObject(obj)} className={`flex items-center gap-3 px-3 py-2 rounded-md text-xs font-medium cursor-pointer ${selectedObject?.id === obj.id ? 'bg-blue-600 text-white' : 'text-gray-400 hover:bg-gray-800'}`}>
                            <span className="material-icons text-[16px]">{getIcon(obj.name)}</span>
                            <span className="truncate">{obj.name}</span>
                        </div>
                    ))}
                </div>
            </aside>
        )}

        {activeTab === 'builder' && (
             <aside className="relative z-10 h-full w-48 flex-none border-r border-gray-750 bg-gray-900 flex flex-col shadow-xl">
                 <div className="p-3 border-b border-gray-800">
                    <span className="text-xs font-bold text-blue-400 flex items-center gap-2">PARTS</span>
                 </div>
                 <div className="p-2 space-y-2">
                     <button onClick={() => addPartToRobot('cube')} className="w-full text-left px-3 py-2 rounded bg-gray-800 hover:bg-gray-700 text-xs text-gray-300 flex items-center gap-2">
                         <span className="material-icons text-[16px]">check_box_outline_blank</span> Box
                     </button>
                     <button onClick={() => addPartToRobot('sphere')} className="w-full text-left px-3 py-2 rounded bg-gray-800 hover:bg-gray-700 text-xs text-gray-300 flex items-center gap-2">
                         <span className="material-icons text-[16px]">circle</span> Sphere
                     </button>
                     <button onClick={() => addPartToRobot('n20')} className="w-full text-left px-3 py-2 rounded bg-gray-800 hover:bg-gray-700 text-xs text-gray-300 flex items-center gap-2">
                         <span className="material-icons text-[16px]">settings</span> N20 Motor
                     </button>
                     <button onClick={() => addPartToRobot('camera')} className="w-full text-left px-3 py-2 rounded bg-gray-800 hover:bg-gray-700 text-xs text-gray-300 flex items-center gap-2">
                         <span className="material-icons text-[16px]">videocam</span> RPi Camera
                     </button>
                 </div>

                 <div className="p-3 mt-4 border-t border-gray-800 space-y-3">
                    <span className="text-[10px] font-bold text-gray-500 uppercase">Snapping</span>
                    <button 
                        onClick={() => setSnappingEnabled(!snappingEnabled)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded text-xs transition-colors ${snappingEnabled ? 'bg-blue-600/20 text-blue-400 border border-blue-600/30' : 'bg-gray-800 text-gray-500'}`}
                    >
                        <span>Grid Snapping</span>
                        <span className="material-icons text-[16px]">{snappingEnabled ? 'check_box' : 'check_box_outline_blank'}</span>
                    </button>
                    <div className="text-[10px] text-gray-500 px-1 italic">
                        Pos: 0.05m | Rot: 15°
                    </div>
                 </div>
                 
                 <div className="mt-auto p-4 border-t border-gray-800 text-gray-500 text-[10px]">
                     N20 Motor part added! Use the gizmo to align the wheels.
                 </div>
             </aside>
        )}

        <div className="flex-1 flex flex-col bg-black min-w-0 relative">
            <div ref={containerRef} className="relative flex-1 bg-gray-900 cursor-crosshair overflow-hidden" onPointerDown={handlePointerDown}>
                {activeTab !== 'game' && (
                    <div className="absolute top-4 left-4 pointer-events-none rounded-md bg-gray-850/80 px-3 py-2 text-xs font-mono text-blue-300 backdrop-blur border border-gray-750 hidden md:block z-10">
                        Left Click: Select | Right Drag: Orbit | W: Move | E: Rotate
                    </div>
                )}
                {activeTab === 'game' && (
                    <div className="absolute top-4 right-4 pointer-events-none z-10">
                        <div className="flex items-center gap-2 text-red-500 bg-black/50 px-3 py-1 rounded border border-red-500/30 backdrop-blur">
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                            </span>
                            <span className="text-xs font-bold tracking-wider">LIVE FEED</span>
                        </div>
                    </div>
                )}
                {activeTab === 'builder' && selectedObject && (
                    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10">
                        <button onClick={handleDeletePart} className="bg-red-600/80 hover:bg-red-600 text-white px-4 py-2 rounded-full shadow-lg text-xs font-bold flex items-center gap-2 backdrop-blur">
                            <span className="material-icons text-[16px]">delete</span> DELETE PART
                        </button>
                    </div>
                )}
                {robot && activeTab === 'scene' && <RobotTelemetry robot={robot} />}
            </div>
        </div>

        {showInspector && (
            <aside className="absolute right-0 md:relative z-10 h-full w-80 flex-none border-l border-gray-750 bg-gray-850 p-4 overflow-y-auto shadow-xl">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xs font-bold text-gray-400">INSPECTOR</h2>
                </div>
                {selectedObject ? (
                    <InspectorPanel 
                        selectedObject={selectedObject}
                        objectName={getSelectedName()}
                        transform={getSelectedTransform()}
                        isRobot={selectedObject instanceof GameObject && selectedObject.name.includes('Robot')}
                        key={selectedObject.id || selectedObject.uuid + refreshTrigger}
                        vl={vl} setVl={setVl}
                        vr={vr} setVr={setVr}
                    />
                ) : (
                    <div className="p-8 text-center border border-dashed border-gray-700 rounded-lg text-gray-500 text-xs">
                        Select an object.
                    </div>
                )}
                <div className="mt-6 border-t border-gray-750 pt-4">
                    {robot && <LidarInspector robot={robot} />}
                </div>
            </aside>
        )}
      </div>
    </div>
  );
}

function InspectorPanel({ selectedObject, objectName, transform, isRobot, vl, setVl, vr, setVr }: any) {
    const { pos, rot } = transform;
    const rb = selectedObject instanceof GameObject ? selectedObject.getComponent(RigidBodyComponent) : null;
    const [layer, setLayer] = useState(rb?.collisionLayer || 1);
    const [mask, setMask] = useState(rb?.collisionMask || 65535);

    const updatePhysics = (newLayer: number, newMask: number) => {
        if (rb) {
            rb.collisionLayer = newLayer;
            rb.collisionMask = newMask;
            setLayer(newLayer);
            setMask(newMask);
        }
    };

    return (
        <div className="rounded-lg border border-gray-750 bg-gray-900 p-4 space-y-4">
            <div className="flex items-center gap-2 mb-2 pb-2 border-b border-gray-800">
              <span className="material-icons text-blue-500">{isRobot ? 'smart_toy' : 'inventory_2'}</span>
              <span className="font-bold text-white text-sm">{objectName}</span>
            </div>

            <div className="space-y-2">
                <div className="text-[10px] font-bold text-gray-500 uppercase">Transform</div>
                <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                    <div className="bg-gray-950 p-1.5 rounded text-center border border-gray-800"><span className="text-red-400 mr-1">X</span>{pos.x.toFixed(2)}</div>
                    <div className="bg-gray-950 p-1.5 rounded text-center border border-gray-800"><span className="text-green-400 mr-1">Y</span>{pos.y.toFixed(2)}</div>
                    <div className="bg-gray-950 p-1.5 rounded text-center border border-gray-800"><span className="text-blue-400 mr-1">Z</span>{pos.z.toFixed(2)}</div>
                </div>
            </div>

            {rb && (
                <div className="pt-2 border-t border-gray-800 space-y-3">
                    <div className="text-[10px] font-bold text-gray-500 uppercase">Physics</div>
                    <div className="space-y-1">
                        <label className="text-[10px] text-gray-400 block">Layer</label>
                        <select value={layer} onChange={(e) => updatePhysics(parseInt(e.target.value), mask)} className="w-full bg-gray-950 border border-gray-800 rounded px-2 py-1 text-xs text-white">
                            <option value={1}>1: Default</option>
                            <option value={2}>2: Robot</option>
                            <option value={4}>3: Obstacle</option>
                        </select>
                    </div>
                </div>
            )}

            {isRobot && (
                <div className="pt-2 border-t border-gray-800 space-y-3">
                   <div className="text-[10px] font-bold text-gray-500 uppercase">Drive Controller</div>
                    <input type="range" min="-2" max="2" step="0.1" value={vl} onChange={(e) => setVl(parseFloat(e.target.value))} className="w-full h-2 rounded-full bg-gray-750 accent-blue-500 appearance-none cursor-pointer" />
                    <input type="range" min="-2" max="2" step="0.1" value={vr} onChange={(e) => setVr(parseFloat(e.target.value))} className="w-full h-2 rounded-full bg-gray-750 accent-green-500 appearance-none cursor-pointer" />
                    <div className="grid grid-cols-2 gap-2 pt-1">
                        <button onClick={() => { setVl(0); setVr(0); }} className="rounded bg-red-600/20 px-3 py-1.5 text-xs text-red-400 border border-red-600/30">STOP</button>
                        <button onClick={() => { setVl(1); setVr(1); }} className="rounded bg-blue-600/20 px-3 py-1.5 text-xs text-blue-400 border border-blue-600/30">FWD</button>
                    </div>
                </div>
            )}
        </div>
    );
}

function RobotTelemetry({ robot }: { robot: GameObject }) {
  const [pos, setPos] = useState({ x: 0, y: 0, z: 0 });
  const [rot, setRot] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setPos({ x: robot.transform.position.x, y: robot.transform.position.y, z: robot.transform.position.z });
      setRot(robot.transform.rotation.y);
    }, 100);
    return () => clearInterval(interval);
  }, [robot]);
  return (
    <div className="absolute bottom-4 left-4 w-64 rounded-md bg-gray-900/90 border border-gray-750 p-3 font-mono text-[10px] text-gray-300 backdrop-blur-md shadow-xl">
      <div className="mb-2 border-b border-gray-700 pb-1 font-bold text-white flex items-center gap-2">TELEMETRY</div>
      <div className="grid grid-cols-2">
        <span className="text-gray-500">POS.X</span><span className="text-right text-blue-300">{pos.x.toFixed(2)}</span>
        <span className="text-gray-500">POS.Z</span><span className="text-right text-blue-300">{pos.z.toFixed(2)}</span>
      </div>
    </div>
  );
}

function LidarInspector({ robot }: { robot: GameObject }) {
  const [readings, setReadings] = useState<number[]>([]);
  const [maxRange, setMaxRange] = useState(5);
  const [fov, setFov] = useState(180);
  const [showRays, setShowRays] = useState(false);
  useEffect(() => {
    const lidar = robot.getComponent(LidarComponent);
    if (!lidar) return;
    setMaxRange(lidar.maxRange);
    setFov(lidar.fov);
    const interval = setInterval(() => { setReadings([...lidar.readings]); }, 100);
    return () => clearInterval(interval);
  }, [robot]);
  useEffect(() => {
      const lidar = robot.getComponent(LidarComponent);
      if (lidar) lidar.setDebugVisibility(showRays);
  }, [showRays, robot]);
  if (readings.length === 0) return null;
  const size = 200;
  const center = size / 2;
  const maxRadius = center - 10;
  const pxPerMeter = maxRadius / maxRange;
  return (
    <div className="rounded-lg border border-gray-750 bg-gray-900 p-4">
      <div className="flex justify-between items-start mb-4">
        <span className="font-bold text-white text-xs tracking-wider">LIDAR VIEW</span>
        <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" className="sr-only" checked={showRays} onChange={(e) => setShowRays(e.target.checked)} /><div className={`w-8 h-4 rounded-full ${showRays ? 'bg-red-500' : 'bg-gray-700'}`}></div><span className="text-[10px] text-gray-400">Rays</span></label>
      </div>
      <div className="relative w-full aspect-square rounded-md bg-black border border-gray-800 flex items-center justify-center">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full">
           <circle cx={center} cy={center} r={pxPerMeter * maxRange} fill="none" stroke="#222" />
           {readings.map((dist, i) => {
             if (dist >= maxRange * 0.99) return null;
             const angle = THREE.MathUtils.degToRad(-fov/2 + i * (fov / (readings.length - 1)));
             const rx = -Math.sin(angle) * dist;
             const rz = -Math.cos(angle) * dist;
             return <circle key={i} cx={center + rx * pxPerMeter} cy={center + rz * pxPerMeter} r="2" fill="#ef4444" />;
           })}
        </svg>
      </div>
    </div>
  );
}

export default App;