import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  ViewChild,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import * as THREE from 'three';
import { PassengerBookingDto } from '../../models/skyrecover.models';

export type AircraftView = 'cabin' | 'exterior';
export type SeatTone = 'available' | 'standard' | 'premium' | 'assist' | 'um';

interface SeatMatSet {
  base: THREE.MeshStandardMaterial;
  hover: THREE.MeshStandardMaterial;
  selected: THREE.MeshStandardMaterial;
}

interface SeatEntry {
  row: number;
  letter: string;
  key: string;
  group: THREE.Group;
  colorParts: THREE.Mesh[];
  tone: SeatTone;
  x: number;
  z: number;
  delay: number;
}

interface ExteriorState {
  plane: THREE.Group;
  lights: THREE.Mesh[];
  ringMaterial: THREE.MeshBasicMaterial;
}

interface OrbitState {
  radius: number;
  theta: number;
  phi: number;
  goalRadius: number;
  goalTheta: number;
  goalPhi: number;
  target: THREE.Vector3;
  goalTarget: THREE.Vector3;
}

const SEAT_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
const SEAT_Z: Record<string, number> = { A: -1.62, B: -1.04, C: -0.46, D: 0.46, E: 1.04, F: 1.62 };

const TONE_COLORS: Record<SeatTone, number> = {
  available: 0x3a4252,
  standard: 0x2f9be6,
  premium: 0xf5b301,
  assist: 0x8b6cf6,
  um: 0xff7a2e,
};

const TONE_LABELS: Record<SeatTone, string> = {
  available: 'Available',
  standard: 'Standard passenger',
  premium: 'Premium loyalty',
  assist: 'Assistance required',
  um: 'Unaccompanied minor',
};

@Component({
  selector: 'app-aircraft-scene',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './aircraft-scene.component.html',
  styleUrl: './aircraft-scene.component.scss',
})
export class AircraftSceneComponent implements AfterViewInit {
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  @ViewChild('canvas', { static: true })
  private readonly canvasRef!: ElementRef<HTMLCanvasElement>;

  readonly view = input.required<AircraftView>();
  readonly passengers = input<PassengerBookingDto[]>([]);
  readonly selectedSeatKey = input<string | null>(null);
  readonly maxRow = input<number>(12);
  readonly flightLabel = input<string>('');

  readonly seatSelected = output<{ row: number; letter: string }>();

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly hoverText = signal<string | null>(null);

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private raycaster!: THREE.Raycaster;
  private readonly pointer = new THREE.Vector2();

  private orbit: OrbitState = {
    radius: 9,
    theta: 0,
    phi: 1.25,
    goalRadius: 9,
    goalTheta: 0,
    goalPhi: 1.25,
    target: new THREE.Vector3(),
    goalTarget: new THREE.Vector3(),
  };

  private dragActive = false;
  private dragX = 0;
  private dragY = 0;
  private dragDistance = 0;
  private resizeObserver: ResizeObserver | null = null;
  private frameId = 0;
  private lastTime = 1;
  private startTime = 1;
  private ready = false;
  private reducedMotion = false;

  private seats = new Map<string, SeatEntry>();
  private seatHitMeshes: THREE.Mesh[] = [];
  private seatMats: Record<SeatTone, SeatMatSet> | null = null;
  private passengerByKey = new Map<string, PassengerBookingDto>();

  private selectedKey: string | null = null;
  private hoverKey: string | null = null;
  private selectionMarker: THREE.Group | null = null;
  private selectionRing: THREE.Mesh | null = null;
  private selectionCone: THREE.Mesh | null = null;
  private hoverMarker: THREE.Mesh | null = null;

  private cabinHalfSpan = 0;
  private cabinHalfLength = 0;
  private cabinAppearMax = 1;
  private cabinAppearDone = false;
  private exterior: ExteriorState | null = null;

  private disposables: Array<{ dispose(): void }> = [];

  constructor() {
    effect(() => {
      const key = this.selectedSeatKey();
      if (this.ready) {
        this.setSelection(key);
      }
    });
  }

  ngAfterViewInit(): void {
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.zone.runOutsideAngular(() => {
      try {
        this.initScene();
      } catch (err) {
        console.error('3D scene failed to initialise', err);
        this.zone.run(() => {
          this.loading.set(false);
          this.error.set('The 3D view could not start on this device.');
        });
      }
    });
  }

  private initScene(): void {
    const canvas = this.canvasRef.nativeElement;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 320);
    this.raycaster = new THREE.Raycaster();
    this.passengerByKey = new Map();
    for (const p of this.passengers()) {
      this.passengerByKey.set(this.normalizeSeat(p.seatNumber), p);
    }

    if (this.view() === 'cabin') {
      this.buildCabin();
    } else {
      this.buildExterior();
    }

    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.host.nativeElement);

    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerUp);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.destroyRef.onDestroy(() => this.cleanup());

    this.ready = true;
    if (this.selectedSeatKey()) {
      this.setSelection(this.selectedSeatKey());
    }

    this.lastTime = performance.now();
    this.startTime = this.lastTime;
    this.frameId = requestAnimationFrame(this.frame);
  }

  private cleanup(): void {
    this.ready = false;
    cancelAnimationFrame(this.frameId);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    const canvas = this.canvasRef.nativeElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('pointercancel', this.onPointerUp);
    canvas.removeEventListener('pointerleave', this.onPointerLeave);
    canvas.removeEventListener('wheel', this.onWheel);
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];
    this.renderer?.dispose();
  }

  private resize(): void {
    if (!this.renderer) return;
    const host = this.host.nativeElement;
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    this.dragActive = true;
    this.dragX = e.clientX;
    this.dragY = e.clientY;
    this.dragDistance = 0;
    try {
      this.canvasRef.nativeElement.setPointerCapture(e.pointerId);
    } catch {
      /* pointer capture unavailable */
    }
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (this.dragActive) {
      const dx = e.clientX - this.dragX;
      const dy = e.clientY - this.dragY;
      this.dragX = e.clientX;
      this.dragY = e.clientY;
      this.dragDistance += Math.abs(dx) + Math.abs(dy);
      if (this.dragDistance > 4) {
        this.setHover(null);
        this.orbit.goalTheta -= dx * 0.006;
        this.orbit.goalPhi -= dy * 0.005;
        this.clampOrbit();
      }
      return;
    }
    if (this.view() !== 'cabin') return;
    const seat = this.seatFromEvent(e);
    this.setHover(seat ? seat.key : null);
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (!this.dragActive) return;
    const wasClick = this.dragDistance < 6;
    this.dragActive = false;
    try {
      this.canvasRef.nativeElement.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (wasClick && this.view() === 'cabin') {
      const seat = this.seatFromEvent(e);
      if (seat) {
        this.zone.run(() => this.seatSelected.emit({ row: seat.row, letter: seat.letter }));
      }
    }
  };

  private readonly onPointerLeave = (): void => {
    this.setHover(null);
  };

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const factor = Math.exp(e.deltaY * 0.0011);
    this.orbit.goalRadius *= factor;
    this.clampOrbit();
  };

  private readonly frame = (now: number): void => {
    this.frameId = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const t = (now - this.startTime) / 1000;

    const o = this.orbit;
    if (this.view() === 'exterior' && !this.dragActive && !this.reducedMotion) {
      o.goalTheta += dt * 0.085;
    }
    const k = 1 - Math.exp(-dt * 9);
    o.radius += (o.goalRadius - o.radius) * k;
    o.theta += (o.goalTheta - o.theta) * k;
    o.phi += (o.goalPhi - o.phi) * k;
    o.target.lerp(o.goalTarget, k);

    const sinPhi = Math.sin(o.phi);
    this.camera.position.set(
      o.target.x + o.radius * sinPhi * Math.cos(o.theta),
      o.target.y + o.radius * Math.cos(o.phi),
      o.target.z + o.radius * sinPhi * Math.sin(o.theta)
    );
    if (this.view() === 'cabin') {
      // Keep the orbit camera inside the fuselage tube so the interior fills the frame.
      const pos = this.camera.position;
      const maxX = Math.max(2, this.cabinHalfLength - 0.35);
      pos.x = THREE.MathUtils.clamp(pos.x, -maxX, maxX);
      pos.y = Math.max(pos.y, 0.72);
      const axisY = pos.y - 0.6;
      const axisZ = pos.z;
      const radial = Math.hypot(axisY, axisZ);
      const maxRadial = 2.02;
      if (radial > maxRadial) {
        const s = maxRadial / radial;
        pos.y = 0.6 + axisY * s;
        pos.z = axisZ * s;
      }
    }
    this.camera.lookAt(o.target);

    if (this.view() === 'cabin') {
      this.animateCabin(t, dt);
    } else {
      this.animateExterior(t);
    }

    this.renderer.render(this.scene, this.camera);
    if (this.loading()) {
      this.zone.run(() => this.loading.set(false));
    }
  };

  private clampOrbit(): void {
    const o = this.orbit;
    const cabin = this.view() === 'cabin';
    o.goalRadius = THREE.MathUtils.clamp(o.goalRadius, cabin ? 3.4 : 10, cabin ? 24 : 32);
    o.goalPhi = THREE.MathUtils.clamp(o.goalPhi, cabin ? 1.08 : 0.35, cabin ? 1.58 : 1.48);
    if (cabin) {
      o.goalTheta = THREE.MathUtils.clamp(o.goalTheta, -0.7, 0.7);
    }
  }

  private seatFromEvent(e: { clientX: number; clientY: number }): SeatEntry | null {
    if (this.view() !== 'cabin' || this.seatHitMeshes.length === 0) return null;
    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.seatHitMeshes, false);
    if (hits.length === 0) return null;
    const key = hits[0].object.userData['seatKey'] as string | undefined;
    return key ? this.seats.get(key) ?? null : null;
  }

  private setHover(key: string | null): void {
    if (this.hoverKey === key) return;
    const previous = this.hoverKey ? this.seats.get(this.hoverKey) : undefined;
    this.hoverKey = key;
    if (previous) this.applyLook(previous);
    const next = key ? this.seats.get(key) : undefined;
    if (next) this.applyLook(next);
    if (this.hoverMarker) {
      this.hoverMarker.visible = !!next;
      if (next) this.hoverMarker.position.set(next.x, 0.6, next.z);
    }
    this.canvasRef.nativeElement.style.cursor = next ? 'pointer' : '';
    let label: string | null = null;
    if (next) {
      const pax = this.passengerByKey.get(next.key);
      label = pax
        ? `${next.row}${next.letter} · ${pax.fullName} — ${TONE_LABELS[next.tone]}`
        : `${next.row}${next.letter} · Available`;
    }
    this.zone.run(() => this.hoverText.set(label));
  }

  private setSelection(key: string | null): void {
    const normalized = key || null;
    if (this.selectedKey === normalized) return;
    const previous = this.selectedKey ? this.seats.get(this.selectedKey) : undefined;
    this.selectedKey = normalized;
    if (previous) this.applyLook(previous);
    const next = normalized ? this.seats.get(normalized) : undefined;
    if (next) this.applyLook(next);
    if (this.selectionMarker) {
      this.selectionMarker.visible = !!next;
      if (next) this.selectionMarker.position.set(next.x, 0, next.z);
    }
    if (this.view() === 'cabin') {
      this.orbit.goalTarget.x = next
        ? THREE.MathUtils.clamp(next.x * 0.72, -this.cabinHalfSpan, this.cabinHalfSpan)
        : 0;
    }
  }

  private applyLook(entry: SeatEntry): void {
    if (!this.seatMats) return;
    const set = this.seatMats[entry.tone];
    const mat =
      entry.key === this.selectedKey
        ? set.selected
        : entry.key === this.hoverKey
          ? set.hover
          : set.base;
    for (const mesh of entry.colorParts) {
      mesh.material = mat;
    }
  }

  private normalizeSeat(seat: string): string {
    const rowText = seat.replace(/\D/g, '');
    const letter = seat.replace(/[^A-Za-z]/g, '').toUpperCase();
    const row = parseInt(rowText, 10);
    return `${Number.isFinite(row) && row > 0 ? row : 1}${letter}`;
  }

  private toneFor(pax: PassengerBookingDto | null): SeatTone {
    if (!pax) return 'available';
    if (pax.unaccompaniedMinor) return 'um';
    if (pax.needsAssistance) return 'assist';
    if (pax.loyaltyTier === 'Platinum' || pax.loyaltyTier === 'Gold') return 'premium';
    return 'standard';
  }

  private track<T extends { dispose(): void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private buildSeatMats(): Record<SeatTone, SeatMatSet> {
    const tones: SeatTone[] = ['available', 'standard', 'premium', 'assist', 'um'];
    const result = {} as Record<SeatTone, SeatMatSet>;
    for (const tone of tones) {
      const base = this.track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(TONE_COLORS[tone]),
          roughness: 0.5,
          metalness: 0.12,
          emissive: new THREE.Color(TONE_COLORS[tone]),
          emissiveIntensity: tone === 'available' ? 0.05 : 0.42,
        })
      );
      const hover = this.track(base.clone());
      hover.emissiveIntensity = tone === 'available' ? 0.32 : 0.9;
      hover.color.lerp(new THREE.Color(0xffffff), 0.16);
      const selected = this.track(base.clone());
      selected.emissiveIntensity = tone === 'available' ? 0.5 : 1.3;
      selected.color.lerp(new THREE.Color(0xffffff), 0.34);
      result[tone] = { base, hover, selected };
    }
    return result;
  }

  private buildCabin(): void {
    const scene = this.scene;
    scene.background = new THREE.Color(0x05070c);
    scene.fog = new THREE.Fog(0x05070c, 20, 48);

    const rows = Math.max(1, Math.min(40, Math.floor(this.maxRow() || 12)));
    const spacing = 0.88;
    const row1X = ((rows - 1) * spacing) / 2;
    this.cabinHalfSpan = row1X;
    const length = (rows - 1) * spacing + 3.0;
    const tubeR = 2.3;
    const tubeCy = 0.6;
    this.cabinHalfLength = length / 2;

    // Start near the ceiling at the front of the cabin, looking down the aisle.
    const defaultTheta = 0.16;
    const defaultPhi = 1.33;
    const defaultRadius = (row1X + 1.05) / (Math.sin(defaultPhi) * Math.cos(defaultTheta));
    this.orbit = {
      radius: defaultRadius,
      theta: defaultTheta,
      phi: defaultPhi,
      goalRadius: defaultRadius,
      goalTheta: defaultTheta,
      goalPhi: defaultPhi,
      target: new THREE.Vector3(0, 0.95, 0),
      goalTarget: new THREE.Vector3(0, 0.95, 0),
    };

    // Fuselage shell — rendered from the inside.
    const shell = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(tubeR, tubeR, length, 36, 1, true)),
      this.track(
        new THREE.MeshStandardMaterial({
          color: 0x1c2232,
          roughness: 0.92,
          metalness: 0.05,
          side: THREE.BackSide,
        })
      )
    );
    shell.rotation.z = Math.PI / 2;
    shell.position.y = tubeCy;
    scene.add(shell);

    // Floor + terracotta aisle carpet.
    const floor = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(length + 0.4, 0.14, 4.4)),
      this.track(new THREE.MeshStandardMaterial({ color: 0x151923, roughness: 0.88 }))
    );
    floor.position.y = -0.07;
    scene.add(floor);
    const carpet = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(length - 1.2, 0.035, 0.94)),
      this.track(new THREE.MeshStandardMaterial({ color: 0x9a3d20, roughness: 0.96 }))
    );
    carpet.position.y = 0.018;
    scene.add(carpet);
    const carpetTrimMat = this.track(new THREE.MeshBasicMaterial({ color: 0xe9d9c4 }));
    const carpetTrimGeo = this.track(new THREE.BoxGeometry(length - 1.8, 0.012, 0.03));
    for (const z of [-0.39, 0.39]) {
      const trim = new THREE.Mesh(carpetTrimGeo, carpetTrimMat);
      trim.position.set(0, 0.04, z);
      scene.add(trim);
    }

    // Rear bulkhead with exit door.
    const rearX = -length / 2;
    const bulkhead = new THREE.Mesh(
      this.track(new THREE.CircleGeometry(tubeR - 0.02, 44)),
      this.track(
        new THREE.MeshStandardMaterial({ color: 0x1f2636, roughness: 0.85, side: THREE.DoubleSide })
      )
    );
    bulkhead.rotation.y = Math.PI / 2;
    bulkhead.position.set(rearX, tubeCy, 0);
    scene.add(bulkhead);
    const doorFrame = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.05, 2.0, 1.1)),
      this.track(
        new THREE.MeshStandardMaterial({
          color: 0xff4d1c,
          emissive: 0xff4d1c,
          emissiveIntensity: 0.4,
          roughness: 0.5,
        })
      )
    );
    doorFrame.position.set(rearX + 0.05, 0.96, 0);
    scene.add(doorFrame);
    const door = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.08, 1.86, 0.96)),
      this.track(new THREE.MeshStandardMaterial({ color: 0x2b3345, roughness: 0.75 }))
    );
    door.position.set(rearX + 0.08, 0.96, 0);
    scene.add(door);
    const exitSign = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.06, 0.16, 0.46)),
      this.track(new THREE.MeshBasicMaterial({ color: 0x38d47f }))
    );
    exitSign.position.set(rearX + 0.14, 2.2, 0);
    scene.add(exitSign);

    // Ceiling cove + light panels.
    const cove = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(length - 1.4, 0.08, 0.74)),
      this.track(new THREE.MeshStandardMaterial({ color: 0x151a25, roughness: 0.8 }))
    );
    cove.position.y = tubeCy + tubeR - 0.22;
    scene.add(cove);
    const panelMat = this.track(new THREE.MeshBasicMaterial({ color: 0xfff1d6 }));
    const panelGeo = this.track(new THREE.BoxGeometry(0.46, 0.04, 0.46));
    for (let r = 1; r <= rows; r += 2) {
      const panel = new THREE.Mesh(panelGeo, panelMat);
      panel.position.set(row1X - (r - 1) * spacing, tubeCy + tubeR - 0.27, 0);
      scene.add(panel);
    }

    // Windows + frames.
    const frameMat = this.track(new THREE.MeshStandardMaterial({ color: 0x0d1119, roughness: 0.6 }));
    const paneMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xcfeeff,
        emissive: 0x8ecbff,
        emissiveIntensity: 1.35,
        roughness: 0.2,
        metalness: 0.1,
      })
    );
    const winFrameGeo = this.track(new THREE.BoxGeometry(0.46, 0.6, 0.05));
    const winPaneGeo = this.track(new THREE.BoxGeometry(0.34, 0.46, 0.03));
    for (let r = 1; r <= rows; r++) {
      const wx = row1X - (r - 1) * spacing;
      for (const side of [1, -1]) {
        const frame = new THREE.Mesh(winFrameGeo, frameMat);
        frame.position.set(wx, 0.95, side * 2.24);
        const pane = new THREE.Mesh(winPaneGeo, paneMat);
        pane.position.set(wx, 0.95, side * 2.212);
        scene.add(frame, pane);
      }
    }

    // Overhead bins.
    const binMat = this.track(new THREE.MeshStandardMaterial({ color: 0x2a3142, roughness: 0.62, metalness: 0.2 }));
    const binUnderMat = this.track(new THREE.MeshStandardMaterial({ color: 0x202634, roughness: 0.7 }));
    const latchMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xff4d1c, emissive: 0xff4d1c, emissiveIntensity: 0.55, roughness: 0.4 })
    );
    const seamMat = this.track(new THREE.MeshStandardMaterial({ color: 0x10141d, roughness: 0.7 }));
    const binLen = length - 1.8;
    const binDoorGeo = this.track(new THREE.BoxGeometry(binLen, 0.46, 0.1));
    const binUnderGeo = this.track(new THREE.BoxGeometry(binLen, 0.08, 0.62));
    const latchGeo = this.track(new THREE.BoxGeometry(binLen - 0.1, 0.035, 0.02));
    const seamGeo = this.track(new THREE.BoxGeometry(0.03, 0.47, 0.02));
    for (const side of [1, -1]) {
      const doorBin = new THREE.Mesh(binDoorGeo, binMat);
      doorBin.position.set(0, 1.64, side * 1.52);
      const under = new THREE.Mesh(binUnderGeo, binUnderMat);
      under.position.set(0, 1.38, side * 1.78);
      const latch = new THREE.Mesh(latchGeo, latchMat);
      latch.position.set(0, 1.44, side * 1.458);
      scene.add(doorBin, under, latch);
      for (let s = 0; s <= rows; s++) {
        const seam = new THREE.Mesh(seamGeo, seamMat);
        seam.position.set(row1X + spacing * 0.5 - s * spacing, 1.64, side * 1.462);
        scene.add(seam);
      }
    }

    // Shared seat geometry.
    const cushionGeo = this.track(new THREE.BoxGeometry(0.52, 0.14, 0.46));
    const backGeo = this.track(new THREE.BoxGeometry(0.14, 0.78, 0.46));
    const headGeo = this.track(new THREE.BoxGeometry(0.15, 0.22, 0.4));
    const coverGeo = this.track(new THREE.BoxGeometry(0.158, 0.08, 0.42));
    const armGeo = this.track(new THREE.BoxGeometry(0.44, 0.055, 0.06));
    const baseGeo = this.track(new THREE.BoxGeometry(0.34, 0.36, 0.34));
    const seatFrameMat = this.track(new THREE.MeshStandardMaterial({ color: 0x181d27, roughness: 0.55, metalness: 0.35 }));
    const coverMat = this.track(new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.85 }));
    this.seatMats = this.buildSeatMats();
    this.seats.clear();
    this.seatHitMeshes = [];

    let maxDelay = 0;
    for (let r = 1; r <= rows; r++) {
      const x = row1X - (r - 1) * spacing;
      SEAT_LETTERS.forEach((letter, colIndex) => {
        const key = `${r}${letter}`;
        const z = SEAT_Z[letter];
        const pax = this.passengerByKey.get(key) ?? null;
        const tone = this.toneFor(pax);
        const mats = this.seatMats![tone];
        const group = new THREE.Group();
        group.position.set(x, -0.9, z);

        const cushion = new THREE.Mesh(cushionGeo, mats.base);
        cushion.position.set(0.02, 0.44, 0);
        const backGroup = new THREE.Group();
        backGroup.position.set(-0.2, 0.5, 0);
        backGroup.rotation.z = 0.16;
        const back = new THREE.Mesh(backGeo, mats.base);
        back.position.set(0, 0.36, 0);
        const head = new THREE.Mesh(headGeo, mats.base);
        head.position.set(0, 0.82, 0);
        backGroup.add(back, head);
        if (pax) {
          const cover = new THREE.Mesh(coverGeo, coverMat);
          cover.position.set(0, 0.73, 0);
          backGroup.add(cover);
        }
        group.add(cushion, backGroup);

        const base = new THREE.Mesh(baseGeo, seatFrameMat);
        base.position.set(-0.05, 0.18, 0);
        group.add(base);
        for (const armSide of [1, -1]) {
          const arm = new THREE.Mesh(armGeo, seatFrameMat);
          arm.position.set(0, 0.63, armSide * 0.255);
          group.add(arm);
        }

        const colorParts = [cushion, back, head];
        for (const part of colorParts) {
          part.userData['seatKey'] = key;
          this.seatHitMeshes.push(part);
        }
        const delay = (r - 1) * 0.022 + colIndex * 0.006;
        maxDelay = Math.max(maxDelay, delay);
        this.seats.set(key, { row: r, letter, key, group, colorParts, tone, x, z, delay });
        scene.add(group);
      });
    }
    this.cabinAppearMax = maxDelay + 0.5;
    this.cabinAppearDone = false;

    // Selection + hover markers.
    const markerMat = this.track(new THREE.MeshBasicMaterial({ color: 0xff6a2b }));
    this.selectionMarker = new THREE.Group();
    this.selectionMarker.visible = false;
    this.selectionRing = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.36, 0.03, 10, 36)), markerMat);
    this.selectionRing.rotation.x = Math.PI / 2;
    this.selectionRing.position.y = 0.62;
    this.selectionCone = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.12, 0.28, 4)), markerMat);
    this.selectionCone.rotation.x = Math.PI;
    this.selectionCone.position.y = 2.25;
    this.selectionMarker.add(this.selectionRing, this.selectionCone);
    scene.add(this.selectionMarker);

    this.hoverMarker = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.34, 0.016, 8, 32)),
      this.track(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }))
    );
    this.hoverMarker.rotation.x = Math.PI / 2;
    this.hoverMarker.visible = false;
    scene.add(this.hoverMarker);

    // Cabin lighting.
    scene.add(new THREE.AmbientLight(0xdbe6ff, 0.8));
    scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x1a1420, 0.95));
    const keyLight = new THREE.DirectionalLight(0xfff2df, 1.2);
    keyLight.position.set(7, 10, 5);
    scene.add(keyLight);
    for (const fx of [row1X * 0.62, 0, -row1X * 0.62]) {
      const warm = new THREE.PointLight(0xffe2bd, 34, 20, 1.7);
      warm.position.set(fx, 2.3, 0);
      scene.add(warm);
    }
  }

  private buildExterior(): void {
    const scene = this.scene;
    const bg = new THREE.Color(0x070b14);
    scene.background = bg;
    scene.fog = new THREE.Fog(bg, 36, 105);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.orbit = {
      radius: 21,
      theta: 0.74,
      phi: 1.14,
      goalRadius: 21,
      goalTheta: 0.74,
      goalPhi: 1.14,
      target: new THREE.Vector3(0, 3.1, 0),
      goalTarget: new THREE.Vector3(0, 3.1, 0),
    };

    // ---- Lighting ----
    scene.add(new THREE.HemisphereLight(0x9db8ff, 0x0a0d12, 0.85));
    const key = new THREE.DirectionalLight(0xfff0dc, 2.6);
    key.position.set(9, 15, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 46;
    key.shadow.camera.left = -11;
    key.shadow.camera.right = 11;
    key.shadow.camera.top = 11;
    key.shadow.camera.bottom = -11;
    key.shadow.bias = -0.0004;
    scene.add(key);
    const rimOrange = new THREE.PointLight(0xff5a1f, 280, 48, 2);
    rimOrange.position.set(-10, 4, -8);
    scene.add(rimOrange);
    const rimBlue = new THREE.PointLight(0x4f9bff, 200, 48, 2);
    rimBlue.position.set(10, 5, 9);
    scene.add(rimBlue);

    // ---- Runway / ground ----
    const ground = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(240, 240)),
      this.track(new THREE.MeshStandardMaterial({ color: 0x0a0f18, roughness: 1 }))
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const runway = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(120, 0.06, 8.4)),
      this.track(new THREE.MeshStandardMaterial({ color: 0x1a212e, roughness: 0.95 }))
    );
    runway.position.y = 0.03;
    runway.receiveShadow = true;
    scene.add(runway);

    const dashMat = this.track(new THREE.MeshBasicMaterial({ color: 0xe8e2d2 }));
    const dashGeo = this.track(new THREE.BoxGeometry(2.2, 0.02, 0.14));
    for (let x = -52; x <= 52; x += 4.6) {
      if (Math.abs(x) < 9.5) continue;
      const dash = new THREE.Mesh(dashGeo, dashMat);
      dash.position.set(x, 0.07, 0);
      scene.add(dash);
    }

    const ringMaterial = this.track(
      new THREE.MeshBasicMaterial({ color: 0xff4d1c, transparent: true, opacity: 0.7 })
    );
    const stageRing = new THREE.Mesh(this.track(new THREE.RingGeometry(8.4, 8.5, 96)), ringMaterial);
    stageRing.rotation.x = -Math.PI / 2;
    stageRing.position.y = 0.066;
    scene.add(stageRing);
    const innerRing = new THREE.Mesh(
      this.track(new THREE.RingGeometry(7.7, 7.74, 96)),
      this.track(new THREE.MeshBasicMaterial({ color: 0xf2eee3, transparent: true, opacity: 0.28 }))
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.066;
    scene.add(innerRing);

    // Edge lights — pulse in the animation loop.
    const lightGeo = this.track(new THREE.SphereGeometry(0.1, 8, 8));
    const orangeLightMat = this.track(new THREE.MeshBasicMaterial({ color: 0xff7a2e }));
    const blueLightMat = this.track(new THREE.MeshBasicMaterial({ color: 0x5ab0ff }));
    const runwayLights: THREE.Mesh[] = [];
    let lightIndex = 0;
    for (let x = -45; x <= 45; x += 3.6) {
      for (const z of [-4.35, 4.35]) {
        const light = new THREE.Mesh(lightGeo, lightIndex % 2 === 0 ? orangeLightMat : blueLightMat);
        light.position.set(x, 0.12, z);
        light.userData['phase'] = (lightIndex % 7) * 0.9;
        runwayLights.push(light);
        scene.add(light);
      }
      lightIndex++;
    }

    // Stars.
    const starCount = 380;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const y = 12 + Math.random() * 84;
      const ringRadius = Math.sqrt(Math.max(1, 98 * 98 - y * y));
      starPositions[i * 3] = Math.cos(angle) * ringRadius;
      starPositions[i * 3 + 1] = y;
      starPositions[i * 3 + 2] = Math.sin(angle) * ringRadius;
    }
    const starGeo = this.track(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    scene.add(
      new THREE.Points(
        starGeo,
        this.track(
          new THREE.PointsMaterial({
            color: 0xcfe0ff,
            size: 0.55,
            sizeAttenuation: true,
            transparent: true,
            opacity: 0.85,
          })
        )
      )
    );

    // ---- Aircraft ----
    const plane = new THREE.Group();
    plane.position.set(0, 2.45, 0);
    scene.add(plane);

    const matWhite = this.track(new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.34, metalness: 0.35 }));
    const matWing = this.track(
      new THREE.MeshStandardMaterial({ color: 0xe3dfd5, roughness: 0.4, metalness: 0.35, side: THREE.DoubleSide })
    );
    const matInk = this.track(new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.45, metalness: 0.5 }));
    const matOrange = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xff4d1c,
        roughness: 0.36,
        metalness: 0.22,
        emissive: 0x3d1000,
        emissiveIntensity: 0.4,
        side: THREE.DoubleSide,
      })
    );
    const matGlass = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x0b1a2c,
        roughness: 0.1,
        metalness: 0.9,
        emissive: 0x2e7fb8,
        emissiveIntensity: 0.55,
      })
    );
    const matWindow = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xffe1a8,
        emissive: 0xffc56b,
        emissiveIntensity: 1.6,
        roughness: 0.4,
      })
    );
    const matTyre = this.track(new THREE.MeshStandardMaterial({ color: 0x0d0f13, roughness: 0.92 }));
    const matEngineDark = this.track(new THREE.MeshStandardMaterial({ color: 0x1b202b, roughness: 0.35, metalness: 0.7 }));
    const matEngineShell = this.track(
      new THREE.MeshStandardMaterial({ color: 0xe9e6dd, roughness: 0.35, metalness: 0.4, side: THREE.DoubleSide })
    );

    // Fuselage.
    const fuselage = new THREE.Mesh(this.track(new THREE.CapsuleGeometry(1.1, 12.4, 12, 30)), matWhite);
    fuselage.rotation.z = Math.PI / 2;
    plane.add(fuselage);

    for (const [bx, bw] of [
      [-5.25, 0.55],
      [4.95, 0.22],
    ] as const) {
      const band = new THREE.Mesh(this.track(new THREE.CylinderGeometry(1.115, 1.115, bw, 32, 1, true)), matOrange);
      band.rotation.z = Math.PI / 2;
      band.position.x = bx;
      plane.add(band);
    }

    // Passenger windows.
    const windowFrameGeo = this.track(new THREE.BoxGeometry(0.32, 0.36, 0.04));
    const windowPaneGeo = this.track(new THREE.BoxGeometry(0.26, 0.3, 0.05));
    const windowFrameMat = this.track(new THREE.MeshStandardMaterial({ color: 0x353b46, roughness: 0.5, metalness: 0.4 }));
    for (let x = -4.55; x <= 4.35; x += 0.6) {
      for (const side of [1, -1]) {
        const frame = new THREE.Mesh(windowFrameGeo, windowFrameMat);
        frame.position.set(x, 0.28, side * 1.075);
        const pane = new THREE.Mesh(windowPaneGeo, matWindow);
        pane.position.set(x, 0.28, side * 1.085);
        plane.add(frame, pane);
      }
    }

    // Cockpit glazing.
    const cockpitParts: Array<[number, number, number, number, number, number, number]> = [
      [5.95, 0.42, 0.74, 0.62, 0.28, 0.42, 0],
      [5.95, 0.42, -0.74, 0.62, 0.28, 0.42, 0],
      [6.5, 0.4, 0.66, 0.34, 0.26, 0.34, -0.3],
      [6.5, 0.4, -0.66, 0.34, 0.26, 0.34, 0.3],
      [6.55, 0.33, 0.34, 0.28, 0.3, 0.46, -0.5],
      [6.55, 0.33, -0.34, 0.28, 0.3, 0.46, 0.5],
    ];
    for (const [cx, cy, cz, sx, sy, sz, ry] of cockpitParts) {
      const pane = new THREE.Mesh(this.track(new THREE.BoxGeometry(sx, sy, sz)), matGlass);
      pane.position.set(cx, cy, cz);
      pane.rotation.y = ry;
      plane.add(pane);
    }

    // Wings + winglets.
    const wingShape = new THREE.Shape();
    wingShape.moveTo(2.3, 0);
    wingShape.lineTo(-2.4, 0);
    wingShape.lineTo(-3.75, 10);
    wingShape.lineTo(-2.0, 10);
    wingShape.closePath();
    const wingGeo = this.track(new THREE.ExtrudeGeometry(wingShape, { depth: 0.16, bevelEnabled: false }));
    const wingletGeo = this.track(new THREE.BoxGeometry(0.8, 1.05, 0.09));
    for (const side of [1, -1]) {
      const wing = new THREE.Mesh(wingGeo, matWing);
      wing.rotation.x = Math.PI / 2 - 0.06;
      wing.scale.y = side;
      wing.position.set(0, -0.18, 0);
      plane.add(wing);
      const winglet = new THREE.Mesh(wingletGeo, matOrange);
      winglet.position.set(-2.95, 0.95, side * 10.02);
      winglet.rotation.z = -0.32;
      plane.add(winglet);
    }

    // Tail fin + stabilisers.
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(-2.35, 0.05);
    finShape.lineTo(-2.85, 3.15);
    finShape.lineTo(-1.72, 3.15);
    finShape.closePath();
    const finGeo = this.track(new THREE.ExtrudeGeometry(finShape, { depth: 0.16, bevelEnabled: false }));
    finGeo.translate(0, 0, -0.08);
    const fin = new THREE.Mesh(finGeo, matOrange);
    fin.position.set(-5.05, 0.72, 0);
    plane.add(fin);
    for (const side of [1, -1]) {
      const stab = new THREE.Mesh(wingGeo, matWing);
      stab.rotation.x = Math.PI / 2 - 0.04;
      stab.scale.set(0.34, 0.34 * side, 0.34);
      stab.position.set(-6.35, 0.5, 0);
      plane.add(stab);
    }

    // Engines.
    const nacelleGeo = this.track(new THREE.CylinderGeometry(0.52, 0.46, 2.0, 24, 1, true));
    const lipGeo = this.track(new THREE.TorusGeometry(0.5, 0.075, 12, 28));
    const intakeGeo = this.track(new THREE.CircleGeometry(0.46, 24));
    const spinnerGeo = this.track(new THREE.ConeGeometry(0.14, 0.42, 12));
    const bandGeo = this.track(new THREE.CylinderGeometry(0.535, 0.535, 0.3, 24, 1, true));
    const nozzleGeo = this.track(new THREE.CylinderGeometry(0.32, 0.44, 0.55, 20, 1, true));
    const pylonGeo = this.track(new THREE.BoxGeometry(1.25, 0.5, 0.16));
    for (const side of [1, -1]) {
      const engine = new THREE.Group();
      engine.position.set(0.25, -0.96, side * 3.3);
      const nacelle = new THREE.Mesh(nacelleGeo, matEngineShell);
      nacelle.rotation.z = Math.PI / 2;
      const lip = new THREE.Mesh(lipGeo, matOrange);
      lip.rotation.y = Math.PI / 2;
      lip.position.x = 1.02;
      const intake = new THREE.Mesh(intakeGeo, matEngineDark);
      intake.rotation.y = Math.PI / 2;
      intake.position.x = 0.95;
      const spinner = new THREE.Mesh(spinnerGeo, matInk);
      spinner.rotation.z = -Math.PI / 2;
      spinner.position.x = 1.12;
      const band = new THREE.Mesh(bandGeo, matOrange);
      band.rotation.z = Math.PI / 2;
      band.position.x = 0.45;
      const nozzle = new THREE.Mesh(nozzleGeo, matEngineDark);
      nozzle.rotation.z = Math.PI / 2;
      nozzle.position.x = -1.15;
      const pylon = new THREE.Mesh(pylonGeo, matWing);
      pylon.position.set(0.1, 0.68, 0);
      engine.add(nacelle, lip, intake, spinner, band, nozzle, pylon);
      plane.add(engine);
    }

    // Landing gear.
    const strutGeo = this.track(new THREE.CylinderGeometry(0.07, 0.07, 1.25, 10));
    const noseWheelGeo = this.track(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 20));
    const mainWheelGeo = this.track(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 20));
    const noseStrut = new THREE.Mesh(strutGeo, matInk);
    noseStrut.position.set(5.35, -1.45, 0);
    plane.add(noseStrut);
    for (const side of [1, -1]) {
      const noseWheel = new THREE.Mesh(noseWheelGeo, matTyre);
      noseWheel.rotation.x = Math.PI / 2;
      noseWheel.position.set(5.35, -2.08, side * 0.16);
      plane.add(noseWheel);

      const mainStrut = new THREE.Mesh(strutGeo, matInk);
      mainStrut.position.set(-0.6, -1.32, side * 1.9);
      plane.add(mainStrut);
      const mainWheel = new THREE.Mesh(mainWheelGeo, matTyre);
      mainWheel.rotation.x = Math.PI / 2;
      mainWheel.position.set(-0.6, -2.08, side * 1.95);
      plane.add(mainWheel);
    }

    plane.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
      }
    });

    this.exterior = { plane, lights: runwayLights, ringMaterial };
  }

  private animateCabin(t: number, dt: number): void {
    const seats = this.seats;
    if (!this.cabinAppearDone) {
      for (const entry of seats.values()) {
        const progress = THREE.MathUtils.clamp((t - entry.delay) / 0.5, 0, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        entry.group.position.y = -0.9 * (1 - eased);
      }
      if (t > this.cabinAppearMax + 0.15) {
        this.cabinAppearDone = true;
      }
    }
    const lookK = 1 - Math.exp(-dt * 14);
    for (const entry of seats.values()) {
      const goal = entry.key === this.selectedKey ? 1.1 : entry.key === this.hoverKey ? 1.05 : 1;
      const current = entry.group.scale.x;
      if (Math.abs(goal - current) > 0.001) {
        entry.group.scale.setScalar(current + (goal - current) * lookK);
      }
    }
    if (this.selectionMarker?.visible) {
      const pulse = this.reducedMotion ? 1 : 1 + Math.sin(t * 5) * 0.07;
      this.selectionRing?.scale.setScalar(pulse);
      if (this.selectionCone) {
        this.selectionCone.position.y = 2.25 + (this.reducedMotion ? 0 : Math.sin(t * 3.2) * 0.08);
        this.selectionCone.rotation.y = t * 2.2;
      }
    }
  }

  private animateExterior(t: number): void {
    const ext = this.exterior;
    if (!ext) return;
    ext.plane.position.y = 2.45 + (this.reducedMotion ? 0 : Math.sin(t * 0.85) * 0.055);
    ext.plane.rotation.x = this.reducedMotion ? 0 : Math.sin(t * 0.55) * 0.012;
    for (const light of ext.lights) {
      const phase = (light.userData['phase'] as number) || 0;
      const s = 1 + (this.reducedMotion ? 0 : Math.sin(t * 2.6 + phase) * 0.35);
      light.scale.setScalar(s);
    }
    ext.ringMaterial.opacity = 0.55 + (this.reducedMotion ? 0 : Math.sin(t * 1.4) * 0.18);
  }
}
