import { Scene } from 'phaser';
import { EventBus } from '../EventBus';

/** A quiet first-person capsule cockpit: the traveller faces the archive window. */
export class CapsuleCabin extends Scene {
    private stars: Phaser.GameObjects.Arc[] = [];
    private coordinate!: Phaser.GameObjects.Text;

    constructor() { super('CapsuleCabin'); }

    create() {
        const { width, height } = this.scale;
        this.cameras.main.setBackgroundColor('#101619');

        const cabin = this.add.graphics();
        cabin.fillGradientStyle(0x253438, 0x192427, 0x111719, 0x101619, 0.8, 0.72, 0.9, 1);
        cabin.fillRect(0, 0, width, height);

        // Wide, curved viewport and its engraved brass instrument rings.
        const cx = width * 0.77;
        const cy = height * 0.44;
        const window = this.add.graphics();
        window.fillStyle(0x111b20, 0.92);
        window.fillEllipse(cx, cy, 610, 560);
        window.lineStyle(18, 0x252c2a, 1);
        window.strokeEllipse(cx, cy, 638, 588);
        window.lineStyle(2, 0xc8ac78, 0.46);
        window.strokeEllipse(cx, cy, 610, 560);
        window.lineStyle(1, 0xe1d2b2, 0.16);
        window.strokeEllipse(cx, cy, 574, 524);

        const horizon = this.add.graphics();
        horizon.lineStyle(1, 0x9bb5b0, 0.25);
        horizon.lineBetween(cx - 278, cy + 70, cx + 278, cy + 70);
        horizon.lineStyle(1, 0x9bb5b0, 0.1);
        horizon.lineBetween(cx - 245, cy + 105, cx + 245, cy + 105);
        horizon.lineBetween(cx - 185, cy + 140, cx + 185, cy + 140);

        // A few quiet stars keep the window alive without competing with the controls.
        for (let i = 0; i < 34; i++) {
            const x = cx - 265 + ((i * 83) % 530);
            const y = cy - 225 + ((i * 47) % 245);
            const star = this.add.circle(x, y, i % 7 === 0 ? 2 : 1, 0xf1dfb6, 0.35);
            this.stars.push(star);
            this.tweens.add({ targets: star, alpha: 0.08, duration: 1700 + (i % 5) * 450, yoyo: true, repeat: -1, delay: i * 53 });
        }

        const instruments = this.add.graphics();
        instruments.fillStyle(0x0c1214, 0.76);
        instruments.fillRoundedRect(0, height * 0.79, width, height * 0.21, 28);
        instruments.lineStyle(1, 0xcab17d, 0.22);
        instruments.lineBetween(0, height * 0.79, width, height * 0.79);
        instruments.fillStyle(0x172124, 0.95);
        instruments.fillRoundedRect(width * 0.05, height * 0.83, width * 0.9, 90, 12);
        instruments.lineStyle(1, 0xcab17d, 0.18);
        instruments.strokeRoundedRect(width * 0.05, height * 0.83, width * 0.9, 90, 12);

        const mono = { fontFamily: 'monospace', fontSize: '12px', color: '#c8ad78', letterSpacing: 2 };
        this.add.text(width * 0.085, height * 0.855, 'CHRONOCAPSULE  /  TEMPORAL NAVIGATION', mono).setAlpha(0.76);
        this.coordinate = this.add.text(width * 0.085, height * 0.895, 'CURRENT COORDINATE  ·  PARIS 2026', {
            fontFamily: 'monospace', fontSize: '16px', color: '#e7e0d2', letterSpacing: 1
        });
        this.add.text(width * 0.91, height * 0.875, 'SYSTEMS  ●  NOMINAL', {
            ...mono, fontSize: '10px', color: '#a8b88b'
        }).setOrigin(1, 0.5);

        // Seated traveller silhouette and luminous field tablet, viewed from behind.
        const traveller = this.add.graphics();
        traveller.fillStyle(0x0b1012, 0.93);
        traveller.fillEllipse(cx + 15, height * 0.765, 176, 158);
        traveller.fillCircle(cx + 10, height * 0.65, 38);
        traveller.lineStyle(2, 0xc5a974, 0.38);
        traveller.strokeCircle(cx + 10, height * 0.65, 38);
        traveller.lineStyle(1, 0xe3cb91, 0.55);
        traveller.strokeRoundedRect(cx - 50, height * 0.765, 100, 63, 7);
        traveller.fillStyle(0xc6ae7e, 0.08);
        traveller.fillRoundedRect(cx - 50, height * 0.765, 100, 63, 7);
        traveller.lineStyle(1, 0xc6ae7e, 0.35);
        traveller.lineBetween(cx - 38, height * 0.785, cx + 38, height * 0.785);

        EventBus.emit('current-scene-ready', this);
    }

    beginTravel(year: number) {
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.coordinate.setText(`ARRIVAL COORDINATE  ·  ${year}`);
        this.cameras.main.flash(reducedMotion ? 80 : 450, 221, 196, 143);
        this.tweens.add({
            targets: this.cameras.main,
            zoom: reducedMotion ? 1.02 : 1.14,
            duration: reducedMotion ? 80 : 850,
            ease: 'Sine.easeInOut',
            onComplete: () => this.tweens.add({
                targets: this.cameras.main,
                zoom: 1,
                duration: reducedMotion ? 80 : 700,
                ease: 'Sine.easeInOut'
            })
        });
        this.tweens.add({ targets: this.stars, x: '+=240', alpha: 0.1, duration: reducedMotion ? 100 : 1450, ease: 'Sine.easeIn' });
    }
}
