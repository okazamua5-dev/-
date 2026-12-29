import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Game, HudState } from './game/engine';

type JoystickProps = {
  onChange: (x: number, z: number) => void;
};

function Joystick({ onChange }: JoystickProps) {
  const ref = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const changeRef = useRef(onChange);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  changeRef.current = onChange;

  const reset = () => {
    pointerId.current = null;
    setKnob({ x: 0, y: 0 });
    changeRef.current(0, 0);
  };

  useEffect(() => () => changeRef.current(0, 0), []);

  const update = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const radius = rect.width * 0.32;
    let dx = e.clientX - (rect.left + rect.width / 2);
    let dy = e.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(dx, dy);
    if (distance > radius) {
      dx = (dx / distance) * radius;
      dy = (dy / distance) * radius;
    }
    const x = dx / radius;
    const y = dy / radius;
    setKnob({ x, y });
    changeRef.current(x, -y);
  };

  const finish = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== e.pointerId) return;
    reset();
  };

  return (
    <div
      ref={ref}
      aria-label="移動スティック"
      className="relative h-24 w-24 touch-none rounded-full border-2 border-white/40 bg-black/35 shadow-lg backdrop-blur-sm"
      onPointerDown={(e) => {
        e.preventDefault();
        pointerId.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e);
      }}
      onPointerMove={(e) => {
        if (pointerId.current === e.pointerId) update(e);
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={() => {
        if (pointerId.current !== null) reset();
      }}
    >
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/30" />
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-11 w-11 rounded-full border border-white/60 bg-white/30 shadow-inner"
        style={{ transform: `translate(-50%, -50%) translate(${knob.x * 26}px, ${knob.y * 26}px)` }}
      />
    </div>
  );
}

type ControlButtonProps = {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  className?: string;
};

function ControlButton({ label, onClick, active = false, disabled = false, className = '' }: ControlButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-12 w-12 touch-none items-center justify-center rounded-xl border text-[11px] font-bold shadow-lg backdrop-blur-sm transition active:scale-95 disabled:opacity-40 ${active ? 'border-amber-300 bg-amber-500/70 text-slate-950' : 'border-white/40 bg-black/55 text-white'} ${className}`}
    >
      {label}
    </button>
  );
}

type MobileControlsProps = {
  game: Game | null;
  hud: HudState;
  onShop: () => void;
  onStore: () => void;
};

export default function MobileControls({ game, hud, onShop, onStore }: MobileControlsProps) {
  const [dash, setDash] = useState(false);

  useEffect(() => {
    game?.setTouchSprint(dash);
  }, [game, dash]);

  useEffect(() => () => game?.resetTouch(), [game]);

  if (!game?.player) return null;

  const move = (x: number, z: number) => game.setTouchMove(x, z);

  if (!hud.alive) {
    const changeSpectate = (direction: number) => {
      game.ghost.target += direction;
    };
    const toggleFree = () => {
      const g = game.ghost;
      g.free = !g.free;
      if (g.free) {
        const target = game.spectateTarget();
        if (target) g.pos.set(target.pos.x, target.pos.y + 4, target.pos.z);
      } else {
        g.yaw = game.camYaw;
      }
    };
    return (
      <div className="pointer-events-none absolute inset-0 z-20">
        <div className="pointer-events-auto absolute bottom-20 left-3">
          <Joystick onChange={move} />
        </div>
        <div className="pointer-events-auto absolute bottom-20 right-3 flex flex-col gap-2">
          <ControlButton label="前の観戦" onClick={() => changeSpectate(-1)} />
          <ControlButton label="次の観戦" onClick={() => changeSpectate(1)} />
          <ControlButton label={game.ghost.free ? '視点固定' : '自由カメラ'} onClick={toggleFree} active={game.ghost.free} />
        </div>
      </div>
    );
  }

  const attackDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    game.attackHeld = true;
  };
  const attackUp = () => {
    game.attackHeld = false;
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <div className="pointer-events-auto absolute bottom-20 left-3">
        <Joystick onChange={move} />
      </div>
      <div className="pointer-events-auto absolute bottom-20 right-3 grid grid-cols-3 gap-2">
        <ControlButton label="スキル" active={hud.skillReady} onClick={() => game.useSkill(game.player)} />
        <ControlButton
          label={dash ? '走ON' : 'ダッシュ'}
          active={dash}
          onClick={() => setDash((value) => !value)}
        />
        <ControlButton label="ジャンプ" onClick={() => game.touchJump()} />
        <ControlButton label="拾う" onClick={() => game.touchInteract()} />
        <ControlButton label="必殺" disabled={hud.phase !== 'main'} onClick={() => game.startAttack(game.player, true)} />
        <button
          type="button"
          aria-label="攻撃"
          className="flex h-12 w-12 touch-none items-center justify-center rounded-full border-2 border-rose-200 bg-rose-600/80 text-xs font-black text-white shadow-lg backdrop-blur-sm active:scale-95"
          onPointerDown={attackDown}
          onPointerUp={attackUp}
          onPointerCancel={attackUp}
          onLostPointerCapture={attackUp}
          onContextMenu={(e) => e.preventDefault()}
        >
          攻撃
        </button>
        <ControlButton label="店" onClick={onShop} />
        <ControlButton label="荷物" onClick={onStore} />
        <ControlButton label="素手" onClick={() => game.equip(game.player, -1)} />
      </div>
    </div>
  );
}
