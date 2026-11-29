import Phaser from 'phaser';

/**
 * Draws the small pictures (tokens, power cores, bombs, ...) once and saves
 * them as textures, so the game needs no image files.
 */
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    const make = (key, w, h, draw) => {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      draw(g);
      g.generateTexture(key, w, h);
      g.destroy();
    };

    make('token', 32, 32, g => {
      g.fillStyle(0xb8860b, 1);
      g.fillCircle(16, 16, 15);
      g.fillStyle(0xffd700, 1);
      g.fillCircle(16, 16, 12);
      g.fillStyle(0xfff1a0, 1);
      // A little star in the middle.
      const star = [];
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 8 : 3.5;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        star.push({ x: 16 + Math.cos(a) * r, y: 16 + Math.sin(a) * r });
      }
      g.fillPoints(star, true);
    });

    make('core', 40, 40, g => {
      g.fillStyle(0x7b2cff, 0.35);
      g.fillCircle(20, 20, 19);
      g.fillStyle(0x444466, 1);
      g.fillRect(8, 4, 24, 5);
      g.fillRect(8, 31, 24, 5);
      g.fillStyle(0x00f0ff, 1);
      g.fillCircle(20, 20, 11);
      g.fillStyle(0xe0ffff, 1);
      g.fillCircle(17, 17, 4);
    });

    // Pearls are what you collect on the island.
    make('pearl', 40, 40, g => {
      g.fillStyle(0xffd6f0, 0.35);
      g.fillCircle(20, 20, 19);
      g.fillStyle(0xe8e4f0, 1);
      g.fillCircle(20, 20, 12);
      g.fillStyle(0xfff6ff, 1);
      g.fillCircle(17, 16, 5);
      g.fillStyle(0xc9b8d8, 1);
      g.fillCircle(24, 25, 3);
    });

    // Golden idols are what you collect in the jungle.
    make('idol', 40, 44, g => {
      g.fillStyle(0xffe066, 0.3);
      g.fillCircle(20, 22, 20);
      g.fillStyle(0xb8860b, 1);
      g.fillRect(9, 36, 22, 6);
      g.fillStyle(0xe8b820, 1);
      g.fillRoundedRect(12, 18, 16, 19, 4);
      g.fillCircle(20, 13, 9);
      g.fillStyle(0xfff1a0, 1);
      g.fillCircle(17, 10, 3);
      g.fillStyle(0x7a5208, 1);
      g.fillRect(15, 12, 3, 3);
      g.fillRect(22, 12, 3, 3);
      g.fillRect(17, 17, 6, 2);
      g.fillRect(13, 24, 14, 2);
    });

    // Stars are what you collect up in the sky.
    make('star', 44, 44, g => {
      g.fillStyle(0xfff6a0, 0.35);
      g.fillCircle(22, 22, 21);
      const star = r => {
        const pts = [];
        for (let i = 0; i < 10; i++) {
          const k = i % 2 === 0 ? r : r * 0.45;
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          pts.push({ x: 22 + Math.cos(a) * k, y: 23 + Math.sin(a) * k });
        }
        return pts;
      };
      g.fillStyle(0xe8a810, 1);
      g.fillPoints(star(19), true);
      g.fillStyle(0xffd83a, 1);
      g.fillPoints(star(15), true);
      g.fillStyle(0xfff6c0, 1);
      g.fillCircle(18, 18, 3);
      // A happy little face.
      g.fillStyle(0x7a5208, 1);
      g.fillCircle(18, 23, 1.8);
      g.fillCircle(26, 23, 1.8);
      g.fillRect(19, 27, 6, 2);
    });

    // Glowing space crystals are what you collect in Outer Space.
    make('spacecrystal', 44, 48, g => {
      g.fillStyle(0xb48aff, 0.3);
      g.fillCircle(22, 24, 21);
      g.fillStyle(0x7a4ad8, 1);
      g.fillPoints(
        [
          { x: 22, y: 4 },
          { x: 34, y: 18 },
          { x: 28, y: 44 },
          { x: 16, y: 44 },
          { x: 10, y: 18 },
        ],
        true
      );
      g.fillStyle(0xc9a8ff, 1);
      g.fillPoints(
        [
          { x: 22, y: 4 },
          { x: 26, y: 18 },
          { x: 22, y: 44 },
          { x: 16, y: 44 },
          { x: 10, y: 18 },
        ],
        true
      );
      g.fillStyle(0xffffff, 0.9);
      g.fillTriangle(15, 18, 20, 9, 20, 22);
    });

    // Wrapped candies are what you collect in Candyland.
    make('candy', 52, 36, g => {
      g.fillStyle(0xffd6ec, 0.35);
      g.fillCircle(26, 18, 18);
      // The twisted wrapper ends.
      g.fillStyle(0xff6aa0, 1);
      g.fillTriangle(16, 18, 2, 6, 2, 30);
      g.fillTriangle(36, 18, 50, 6, 50, 30);
      g.fillStyle(0xffb0d0, 1);
      g.fillTriangle(16, 18, 6, 12, 6, 24);
      g.fillTriangle(36, 18, 46, 12, 46, 24);
      // The candy in the middle, with stripes.
      g.fillStyle(0xff3a7a, 1);
      g.fillCircle(26, 18, 12);
      g.lineStyle(4, 0xffffff, 1);
      g.lineBetween(19, 10, 23, 27);
      g.lineBetween(27, 7, 31, 28);
      g.fillStyle(0xffffff, 0.8);
      g.fillCircle(22, 13, 3);
    });

    // Glowing pumpkins are what you collect in the haunted house.
    make('pumpkin', 48, 48, g => {
      g.fillStyle(0xffb030, 0.3);
      g.fillCircle(24, 26, 22);
      // The stem and a curly leaf.
      g.fillStyle(0x4a7a2a, 1);
      g.fillRect(22, 4, 5, 9);
      g.fillStyle(0x6aaa3a, 1);
      g.fillEllipse(32, 9, 12, 6);
      // A round, ridged pumpkin.
      g.fillStyle(0xd8601a, 1);
      g.fillEllipse(15, 28, 18, 28);
      g.fillEllipse(33, 28, 18, 28);
      g.fillStyle(0xf07a22, 1);
      g.fillEllipse(24, 28, 22, 30);
      // A friendly glowing face.
      g.fillStyle(0xfff07a, 1);
      g.fillTriangle(14, 25, 20, 25, 17, 19);
      g.fillTriangle(28, 25, 34, 25, 31, 19);
      g.fillTriangle(13, 31, 35, 31, 24, 40);
      g.fillStyle(0xf07a22, 1);
      g.fillRect(19, 30, 4, 4);
      g.fillRect(26, 30, 4, 4);
    });

    // Golden eggs are what you collect in the kitchen.
    make('goldenegg', 40, 48, g => {
      g.fillStyle(0xffe066, 0.3);
      g.fillCircle(20, 26, 20);
      g.fillStyle(0xc08a10, 1);
      g.fillEllipse(20, 27, 30, 38);
      g.fillStyle(0xffd23a, 1);
      g.fillEllipse(20, 26, 26, 34);
      g.fillStyle(0xfff2a0, 0.9);
      g.fillEllipse(14, 18, 7, 12);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(27, 14, 2);
      g.fillCircle(30, 32, 1.5);
    });

    // Honey jars are what you collect in the forest.
    make('honey', 44, 48, g => {
      g.fillStyle(0xffc030, 0.3);
      g.fillCircle(22, 26, 21);
      // A round glass jar full of golden honey...
      g.fillStyle(0xd88a10, 1);
      g.fillRoundedRect(7, 14, 30, 30, 10);
      g.fillStyle(0xf4b020, 1);
      g.fillRoundedRect(10, 17, 24, 25, 8);
      g.fillStyle(0xffe08a, 0.9);
      g.fillRoundedRect(13, 20, 5, 15, 2);
      // ...with a cloth lid tied on with string...
      g.fillStyle(0xe8443a, 1);
      g.fillRoundedRect(5, 7, 34, 9, 4);
      g.fillStyle(0xffffff, 0.8);
      g.fillCircle(12, 11, 1.8);
      g.fillCircle(22, 10, 1.8);
      g.fillCircle(32, 11, 1.8);
      g.fillStyle(0x7a4a1a, 1);
      g.fillRect(7, 15, 30, 2);
      // ...and a drip of honey running down the side.
      g.fillStyle(0xf4b020, 1);
      g.fillRoundedRect(29, 13, 5, 10, 2);
      g.fillCircle(31.5, 23, 3);
    });

    // Chunks of amber, with a tiny bug stuck inside, are what you collect in
    // Dinosaur Valley.
    make('amber', 46, 46, g => {
      g.fillStyle(0xffb030, 0.3);
      g.fillCircle(23, 23, 22);
      // A chunky, glowing golden-orange gem...
      g.fillStyle(0xb85a0a, 1);
      g.fillPoints(
        [
          { x: 12, y: 6 },
          { x: 32, y: 4 },
          { x: 42, y: 18 },
          { x: 38, y: 38 },
          { x: 18, y: 42 },
          { x: 5, y: 28 },
        ],
        true
      );
      g.fillStyle(0xf09018, 1);
      g.fillPoints(
        [
          { x: 14, y: 9 },
          { x: 31, y: 7 },
          { x: 39, y: 19 },
          { x: 35, y: 35 },
          { x: 19, y: 39 },
          { x: 8, y: 27 },
        ],
        true
      );
      g.fillStyle(0xffd060, 0.8);
      g.fillTriangle(14, 9, 31, 7, 20, 18);
      // ...with a tiny bug inside: a little body, wings and legs.
      g.fillStyle(0x5a2a08, 0.85);
      g.fillEllipse(23, 25, 6, 12);
      g.fillCircle(23, 18, 3);
      g.lineStyle(1.5, 0x5a2a08, 0.85);
      g.lineBetween(20, 23, 15, 20);
      g.lineBetween(20, 27, 15, 30);
      g.lineBetween(26, 23, 31, 20);
      g.lineBetween(26, 27, 31, 30);
      g.fillStyle(0xfff0c0, 0.45);
      g.fillEllipse(18, 22, 8, 5);
      g.fillEllipse(28, 22, 8, 5);
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(33, 13, 2);
    });

    // Crown jewels are what you collect in the Castle: a sparkly red gem in a
    // little gold setting.
    make('jewel', 46, 46, g => {
      g.fillStyle(0xff4a6a, 0.25);
      g.fillCircle(23, 23, 22);
      g.fillStyle(0xd8a020, 1);
      g.fillPoints(
        [
          { x: 8, y: 16 },
          { x: 38, y: 16 },
          { x: 23, y: 42 },
        ],
        true
      );
      g.fillStyle(0xc81838, 1);
      g.fillPoints(
        [
          { x: 13, y: 8 },
          { x: 33, y: 8 },
          { x: 39, y: 17 },
          { x: 23, y: 38 },
          { x: 7, y: 17 },
        ],
        true
      );
      g.fillStyle(0xff5a7a, 1);
      g.fillTriangle(13, 8, 33, 8, 23, 17);
      g.fillStyle(0x8a0a20, 1);
      g.fillTriangle(23, 17, 39, 17, 23, 38);
      g.lineStyle(2, 0xffd860, 1);
      g.lineBetween(7, 17, 39, 17);
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(17, 12, 2.5);
      g.fillCircle(30, 22, 1.5);
    });

    // Microchips are what you'd collect inside the computer.
    make('microchip', 48, 40, g => {
      g.fillStyle(0x5affb0, 0.25);
      g.fillRoundedRect(2, 2, 44, 36, 10);
      // Shiny metal legs on both sides.
      g.fillStyle(0xd8dde4, 1);
      for (let i = 0; i < 4; i++) {
        g.fillRect(4, 9 + i * 7, 8, 3);
        g.fillRect(36, 9 + i * 7, 8, 3);
      }
      g.fillStyle(0x1a1f2a, 1);
      g.fillRoundedRect(10, 5, 28, 30, 4);
      g.fillStyle(0x3a4250, 1);
      g.fillRect(14, 9, 20, 4);
      g.fillStyle(0x5affb0, 1);
      g.fillCircle(16, 28, 3);
      g.fillStyle(0xffd040, 1);
      g.fillRect(22, 18, 10, 10);
    });

    // A square pixel, for little bursts of pixels inside the computer.
    make('pixel', 6, 6, g => {
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 6, 6);
    });

    // Gears and nuts, for bursts of robot bits when something gets smashed.
    make('gear', 16, 16, g => {
      g.fillStyle(0xffffff, 1);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.fillRect(8 + Math.cos(a) * 6 - 2, 8 + Math.sin(a) * 6 - 2, 4, 4);
      }
      g.fillCircle(8, 8, 5);
      g.fillStyle(0x000000, 1);
      g.fillCircle(8, 8, 2);
    });
    make('nut', 10, 10, g => {
      g.fillStyle(0xffffff, 1);
      const hex = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        hex.push({ x: 5 + Math.cos(a) * 5, y: 5 + Math.sin(a) * 5 });
      }
      g.fillPoints(hex, true);
      g.fillStyle(0x000000, 1);
      g.fillCircle(5, 5, 1.5);
    });

    make('chest', 44, 36, g => {
      g.fillStyle(0x6b3e1c, 1);
      g.fillRoundedRect(2, 4, 40, 30, 6);
      g.fillStyle(0x8f5a2c, 1);
      g.fillRect(4, 16, 36, 16);
      g.fillStyle(0xe0b030, 1);
      g.fillRect(2, 14, 40, 4);
      g.fillRect(19, 10, 6, 12);
      g.fillStyle(0x3a2410, 1);
      g.fillRect(21, 16, 2, 4);
    });

    make('bomb', 36, 40, g => {
      g.fillStyle(0x222222, 1);
      g.fillCircle(18, 24, 14);
      g.fillStyle(0x555555, 1);
      g.fillRect(14, 6, 8, 6);
      g.fillStyle(0xffffff, 0.5);
      g.fillCircle(13, 19, 4);
      g.lineStyle(3, 0xc8a060, 1);
      g.lineBetween(18, 6, 24, 1);
    });

    for (const [key, color] of [
      ['flag-off', 0xbb3333],
      ['flag-on', 0x33dd55],
    ]) {
      make(key, 48, 48, g => {
        g.fillStyle(0xdddddd, 1);
        g.fillRect(10, 4, 4, 44);
        g.fillStyle(color, 1);
        g.fillTriangle(14, 6, 42, 15, 14, 24);
      });
    }

    for (const [key, light] of [
      ['door-open', 0x33ff66],
      ['door-locked', 0xff3333],
    ]) {
      make(key, 48, 72, g => {
        g.fillStyle(0x333a48, 1);
        g.fillRoundedRect(2, 2, 44, 70, 8);
        g.fillStyle(0x1a1f2a, 1);
        g.fillRoundedRect(8, 14, 32, 58, 6);
        g.fillStyle(light, 1);
        g.fillCircle(24, 8, 4);
        g.lineStyle(3, light, 0.9);
        g.strokeRoundedRect(8, 14, 32, 58, 6);
      });
    }

    // White so it can be tinted red, blue or yellow.
    make('key', 40, 24, g => {
      g.fillStyle(0xffffff, 1);
      g.fillCircle(10, 12, 9);
      g.fillRect(16, 9, 22, 6);
      g.fillRect(28, 15, 4, 7);
      g.fillRect(34, 15, 4, 5);
      g.fillStyle(0x000000, 0.35);
      g.fillCircle(10, 12, 4);
    });

    // A soft round light, used to cut holes in the darkness of dark levels.
    make('light', 256, 256, g => {
      for (let r = 128; r > 0; r -= 4) {
        g.fillStyle(0xffffff, 0.05);
        g.fillCircle(128, 128, r);
      }
    });

    make('drop', 12, 12, g => {
      g.fillStyle(0x55e05a, 1);
      g.fillCircle(6, 6, 6);
    });

    make('spark', 8, 8, g => {
      g.fillStyle(0xffffff, 1);
      g.fillCircle(4, 4, 4);
    });

    this.scene.start('Title');
  }
}
