import * as THREE from 'three';
import type { AudioCommand, DrawCommand, FrameInput, ThreeCommand } from './protocol';
import { normalizeKey } from './protocol';

const FONT = '13px "Cascadia Code", "Microsoft YaHei", monospace';

function cssColor(value: number): string {
  return `#${(Math.max(0, Math.min(0xffffff, Math.trunc(value))) >>> 0).toString(16).padStart(6, '0')}`;
}

export class PreviewRenderer {
  private ctx: CanvasRenderingContext2D;
  private gl: THREE.WebGLRenderer | undefined;
  private scene: THREE.Scene | undefined;
  private camera: THREE.PerspectiveCamera | undefined;
  private light: THREE.DirectionalLight | undefined;
  private meshes = new Map<number, THREE.Mesh>();
  private geometryBox = new THREE.BoxGeometry(1, 1, 1);
  private geometrySphere = new THREE.SphereGeometry(1, 24, 16);
  private materials = new Map<number, THREE.MeshStandardMaterial>();
  private audioContext: AudioContext | undefined;
  private master: GainNode | undefined;
  private activeVoices = new Set<{ osc: OscillatorNode; gain: GainNode }>();
  private keysDown = new Set<string>();
  private keysPressed = new Set<string>();
  private mouseButtons = new Set<number>();
  private pointer = { x: 0, y: 0 };
  private width = 960;
  private height = 600;
  private dpr = 1;
  private resizeObserver: ResizeObserver;
  private disposed = false;
  private had3D = false;
  private empty = true;

  constructor(
    private host: HTMLElement,
    private canvas2d: HTMLCanvasElement,
    private canvas3d: HTMLCanvasElement,
  ) {
    const context = canvas2d.getContext('2d', { alpha: true, desynchronized: false });
    if (!context) throw new Error('当前浏览器不支持 Canvas 2D');
    this.ctx = context;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.bindInput();
    this.resize();
  }

  private resize(): void {
    if (this.disposed) return;
    this.width = Math.max(1, Math.round(this.host.clientWidth));
    this.height = Math.max(1, Math.round(this.host.clientHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const canvas of [this.canvas2d, this.canvas3d]) {
      canvas.width = Math.round(this.width * this.dpr);
      canvas.height = Math.round(this.height * this.dpr);
      canvas.style.width = `${this.width}px`;
      canvas.style.height = `${this.height}px`;
    }
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.gl && this.camera) {
      this.gl.setSize(this.width, this.height, false);
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
    }
    this.clear2D();
    this.drawIdle();
  }

  private clear2D(): void {
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas2d.width, this.canvas2d.height);
    this.ctx.restore();
  }

  drawIdle(message = '按 F5 开始运行'): void {
    if (!this.empty) return;
    const ctx = this.ctx;
    const cx = this.width / 2;
    const cy = this.height / 2;
    ctx.save();
    ctx.fillStyle = '#090f12';
    ctx.fillRect(0, 0, this.width, this.height);

    // 待机网格只用于指示画布坐标与比例，不干扰实际程序画面。
    const grid = 32;
    ctx.strokeStyle = 'rgba(116, 151, 134, 0.055)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = (cx % grid); x < this.width; x += grid) {
      ctx.moveTo(Math.round(x) + 0.5, 0);
      ctx.lineTo(Math.round(x) + 0.5, this.height);
    }
    for (let y = (cy % grid); y < this.height; y += grid) {
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(this.width, Math.round(y) + 0.5);
    }
    ctx.stroke();

    ctx.strokeStyle = '#344d41';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy - 24, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#789b87';
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy - 32);
    ctx.lineTo(cx + 7, cy - 24);
    ctx.lineTo(cx - 4, cy - 16);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.font = '12px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#8ba296';
    ctx.fillText(message, cx, cy + 16);
    ctx.font = '10px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#718b7b';
    ctx.fillText('绘图、声音与三维画面将在这里呈现', cx, cy + 38);
    ctx.restore();
  }

  markRunning(): void {
    this.empty = false;
    this.clear2D();
    this.canvas3d.style.opacity = '0';
    this.resetScene();
    this.stopAudio();
  }

  frameInput(): FrameInput {
    return {
      down: [...this.keysDown],
      pressed: [...this.keysPressed],
      mouseX: this.pointer.x,
      mouseY: this.pointer.y,
      mouseDown: [0, 1, 2].map((button) => this.mouseButtons.has(button)),
      width: this.width,
      height: this.height,
    };
  }

  endFrame(): void {
    this.keysPressed.clear();
  }

  present(draw: DrawCommand[], three: ThreeCommand[], audio: AudioCommand[]): void {
    this.empty = false;
    if (draw.length) {
      this.clear2D();
      this.ctx.save();
      this.ctx.font = FONT;
      this.ctx.textBaseline = 'alphabetic';
      for (const command of draw) this.executeDraw(command);
      this.ctx.restore();
    }
    if (three.length) {
      this.ensure3D();
      for (const command of three) this.execute3D(command);
      if (this.gl && this.scene && this.camera) this.gl.render(this.scene, this.camera);
    }
    for (const command of audio) this.executeAudio(command);
  }

  private executeDraw(command: DrawCommand): void {
    const ctx = this.ctx;
    switch (command[0]) {
      case 'clear':
        ctx.fillStyle = cssColor(command[1]);
        ctx.fillRect(0, 0, this.width, this.height);
        break;
      case 'rect':
        ctx.fillStyle = cssColor(command[5]);
        ctx.fillRect(command[1], command[2], command[3], command[4]);
        break;
      case 'circle':
        ctx.fillStyle = cssColor(command[4]);
        ctx.beginPath();
        ctx.arc(command[1], command[2], Math.max(0, command[3]), 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'line':
        ctx.strokeStyle = cssColor(command[6]);
        ctx.lineWidth = Math.max(0.1, command[5]);
        ctx.beginPath();
        ctx.moveTo(command[1], command[2]);
        ctx.lineTo(command[3], command[4]);
        ctx.stroke();
        break;
      case 'text':
        ctx.fillStyle = cssColor(command[5]);
        ctx.font = `${Math.max(1, command[4])}px "Cascadia Code", "Microsoft YaHei", monospace`;
        ctx.fillText(command[1], command[2], command[3]);
        break;
    }
  }

  private ensure3D(): void {
    if (this.gl) {
      this.canvas3d.style.opacity = '1';
      return;
    }
    try {
      this.gl = new THREE.WebGLRenderer({ canvas: this.canvas3d, antialias: true, alpha: false, preserveDrawingBuffer: true });
      this.gl.setPixelRatio(this.dpr);
      this.gl.setSize(this.width, this.height, false);
      this.gl.outputColorSpace = THREE.SRGBColorSpace;
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x090d13);
      this.camera = new THREE.PerspectiveCamera(55, this.width / this.height, 0.1, 1000);
      this.camera.position.set(0, 5, 12);
      this.camera.lookAt(0, 0, 0);
      this.light = new THREE.DirectionalLight(0xffffff, 2.2);
      this.light.position.set(5, 10, 7);
      this.scene.add(this.light);
      this.scene.add(new THREE.AmbientLight(0x8090b0, 0.8));
      this.canvas3d.style.opacity = '1';
      this.had3D = true;
    } catch (error) {
      throw new Error(`无法初始化 WebGL：${(error as Error).message}`);
    }
  }

  private material(color: number): THREE.MeshStandardMaterial {
    const key = color >>> 0;
    let material = this.materials.get(key);
    if (!material) {
      material = new THREE.MeshStandardMaterial({ color: key, roughness: 0.58, metalness: 0.08 });
      this.materials.set(key, material);
    }
    return material;
  }

  private execute3D(command: ThreeCommand): void {
    if (!this.scene || !this.camera) return;
    switch (command[0]) {
      case 'init':
        this.ensure3D();
        break;
      case 'background':
        this.scene.background = new THREE.Color(command[1]);
        break;
      case 'camera':
        this.camera.position.set(command[1], command[2], command[3]);
        this.camera.lookAt(command[4], command[5], command[6]);
        break;
      case 'light':
        this.light?.position.set(command[1], command[2], command[3]);
        if (this.light) this.light.intensity = command[4] || 2.2;
        break;
      case 'box': {
        const mesh = new THREE.Mesh(this.geometryBox, this.material(command[7]));
        mesh.position.set(command[1], command[2], command[3]);
        mesh.scale.set(command[4], command[5], command[6]);
        this.scene.add(mesh);
        this.meshes.set(command[8], mesh);
        break;
      }
      case 'sphere': {
        const mesh = new THREE.Mesh(this.geometrySphere, this.material(command[5]));
        mesh.position.set(command[1], command[2], command[3]);
        mesh.scale.setScalar(Math.max(0.001, command[4]));
        this.scene.add(mesh);
        this.meshes.set(command[6], mesh);
        break;
      }
      case 'position':
        this.meshes.get(command[1])?.position.set(command[2], command[3], command[4]);
        break;
      case 'rotation':
        this.meshes.get(command[1])?.rotation.set(command[2], command[3], command[4]);
        break;
      case 'scale':
        this.meshes.get(command[1])?.scale.set(command[2], command[3], command[4]);
        break;
      case 'remove': {
        const mesh = this.meshes.get(command[1]);
        if (mesh) {
          this.scene.remove(mesh);
          this.meshes.delete(command[1]);
        }
        break;
      }
      case 'render':
        // 命令结束后统一渲染一次，避免 d3_render + 自动呈现造成重复绘制。
        break;
    }
  }

  private ensureAudio(): void {
    if (!this.audioContext) {
      const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioContext = new AudioCtor();
      this.master = this.audioContext.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.audioContext.destination);
    }
    if (this.audioContext.state === 'suspended') void this.audioContext.resume();
  }

  unlockAudio(): void {
    try { this.ensureAudio(); } catch { /* 无音频设备时不影响程序运行。 */ }
  }

  private executeAudio(command: AudioCommand): void {
    if (command[0] === 'stop') {
      this.stopAudio();
      return;
    }
    this.ensureAudio();
    if (!this.audioContext || !this.master) return;
    if (command[0] === 'volume') {
      this.master.gain.setTargetAtTime(Math.max(0, Math.min(1, command[1])), this.audioContext.currentTime, 0.01);
      return;
    }
    const [, frequency, duration, volume, wave] = command;
    const now = this.audioContext.currentTime;
    const osc = this.audioContext.createOscillator();
    const gain = this.audioContext.createGain();
    osc.type = (['sine', 'square', 'triangle', 'sawtooth'].includes(wave) ? wave : 'sine') as OscillatorType;
    osc.frequency.setValueAtTime(Math.max(20, Math.min(20_000, frequency)), now);
    const peak = Math.max(0, Math.min(1, volume));
    const end = now + Math.max(0.01, Math.min(10, duration));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain);
    gain.connect(this.master);
    const voice = { osc, gain };
    this.activeVoices.add(voice);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      this.activeVoices.delete(voice);
    };
    osc.start(now);
    osc.stop(end + 0.02);
  }

  stopAudio(): void {
    for (const { osc } of this.activeVoices) {
      try { osc.stop(); } catch { /* 已结束。 */ }
    }
    this.activeVoices.clear();
  }

  private resetScene(): void {
    if (!this.scene) return;
    for (const mesh of this.meshes.values()) this.scene.remove(mesh);
    this.meshes.clear();
    this.scene.background = new THREE.Color(0x090d13);
    this.camera?.position.set(0, 5, 12);
    this.camera?.lookAt(0, 0, 0);
    if (this.had3D) this.gl?.clear();
  }

  clear(): void {
    this.empty = true;
    this.clear2D();
    if (this.gl) {
      this.gl.setClearColor(0x000000, 0);
      this.gl.clear();
    }
    this.canvas3d.style.opacity = '0';
    this.resetScene();
    this.stopAudio();
    this.drawIdle();
  }

  private bindInput(): void {
    const updatePointer = (event: PointerEvent) => {
      const rect = this.canvas2d.getBoundingClientRect();
      this.pointer.x = event.clientX - rect.left;
      this.pointer.y = event.clientY - rect.top;
    };

    this.canvas2d.tabIndex = 0;
    this.canvas2d.style.outline = 'none';
    this.canvas2d.addEventListener('pointermove', updatePointer);
    this.canvas2d.addEventListener('pointerdown', (event) => {
      updatePointer(event);
      this.mouseButtons.add(event.button);
      this.canvas2d.setPointerCapture(event.pointerId);
      this.unlockAudio();
    });
    this.canvas2d.addEventListener('pointerup', (event) => this.mouseButtons.delete(event.button));
    this.canvas2d.addEventListener('pointerleave', () => this.mouseButtons.clear());
    this.canvas2d.addEventListener('contextmenu', (event) => event.preventDefault());

    // 键盘监听位于 window，但编辑器聚焦时不劫持按键。
    window.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement | null;
      const editing = target?.closest('.cm-editor, input, textarea, select');
      if (editing) return;
      const key = normalizeKey(event.key);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'space', 'tab'].includes(key)) {
        event.preventDefault();
      }
      if (!this.keysDown.has(key)) this.keysPressed.add(key);
      this.keysDown.add(key);
      this.unlockAudio();
    });
    window.addEventListener('keyup', (event) => this.keysDown.delete(normalizeKey(event.key)));
    window.addEventListener('blur', () => {
      this.keysDown.clear();
      this.mouseButtons.clear();
    });
  }

  dispose(): void {
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.stopAudio();
    this.geometryBox.dispose();
    this.geometrySphere.dispose();
    for (const material of this.materials.values()) material.dispose();
    this.gl?.dispose();
    void this.audioContext?.close();
  }
}
