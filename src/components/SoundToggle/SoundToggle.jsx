import { useEffect, useState } from 'react';
import { air, land, pop, setSound, soundOn, stopAir, tick, wantedSound } from '../../lib/sound.js';
import './SoundToggle.css';

// The sound switch in the nav: four little bars that dance when sound is on, lie flat when off.
// It also wires the site's sounds: tones on hovering anything clickable (pitched by where it is
// across the screen), a click, a soft landing as each card drops into the folder, and wind in the tunnel.
export default function SoundToggle() {
  const [on, setOn] = useState(false);
  const [asked] = useState(wantedSound); // remembered from a past visit: offered again, never auto-played

  useEffect(() => {
    const onChange = (e) => setOn(Boolean(e.detail));
    const clickable = 'a, button, [role="switch"], [data-cursor], .workfolder';
    const onOver = (e) => {
      if (!soundOn() || !(e.target instanceof Element)) return;
      const el = e.target.closest(clickable);
      if (!el || el.contains(e.relatedTarget)) return;
      tick(e.clientX / window.innerWidth);
    };
    const onDown = (e) => {
      if (soundOn() && e.target instanceof Element && e.target.closest(clickable)) pop();
    };
    const onLand = () => land();
    const onAir = (e) => air(e.detail);
    const onAirStop = () => stopAir();
    window.addEventListener('sound:change', onChange);
    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('sound:land', onLand);
    window.addEventListener('sound:air', onAir);
    window.addEventListener('sound:airstop', onAirStop);
    return () => {
      window.removeEventListener('sound:change', onChange);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('sound:land', onLand);
      window.removeEventListener('sound:air', onAir);
      window.removeEventListener('sound:airstop', onAirStop);
    };
  }, []);

  return (
    <button
      type="button"
      className={`soundtoggle${on ? ' soundtoggle-on' : ''}${asked && !on ? ' soundtoggle-asked' : ''}`}
      aria-pressed={on}
      aria-label={on ? 'Sound on — turn it off' : 'Sound off — turn it on'}
      data-cursor={on ? 'Mute' : 'Sound'}
      onClick={() => {
        setSound(!on);
        if (!on) setTimeout(() => tick(0.5), 60);
      }}
    >
      <span className="soundtoggle-bars" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
    </button>
  );
}
